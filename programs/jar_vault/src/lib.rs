//! # jar_vault
//!
//! Custodia dei token bloccati (LOCK) e burn con statistiche pubbliche (BURN).
//!
//! Garanzie (vedi `docs/02-modello-sicurezza.md`):
//! - **I1** `saldo(lock_vault) ≥ total_locked + jar_owed`, verificata on-chain alla fine di ogni
//!   istruzione che muove token del vault;
//! - **I2** i token delle posizioni escono solo con `withdraw`/`withdraw_jar`, firmate dal
//!   beneficiario; l'unica altra uscita è `sweep_jar_owed`, che versa al Tax Engine solo
//!   la quota JAR (`jar_owed`, mai le posizioni); non esiste alcuna istruzione admin;
//! - **I3** `withdraw` oltre la quota sbloccata fallisce sempre;
//! - **I7** la pausa dei guardian blocca solo i nuovi lock: i ritiri non leggono la pausa;
//! - **T9** si accredita l'importo effettivamente ricevuto (saldo dopo − prima);
//! - **T10** solo mint senza freeze authority, con estensioni in allowlist e con transfer
//!   fee non modificabile (audit M1, finding M1-01).
//!
//! Modalità JAR (ADR 0003): per i token creati da `jar_factory` `lock_jar` e `withdraw_jar`
//! rimborsano la tassa del trasferimento (harvest preventivo, trasferimento e rimborso
//! nella stessa istruzione: T23) e il lock trattiene solo l'1% per JAR. `withdraw` resta
//! sempre disponibile come uscita che non dipende dal Tax Engine.
//!
//! Questo programma non ha admin, configurazione né autorità: nessuno, nemmeno il team JAR,
//! ha istruzioni privilegiate su di esso. Il rischio residuo è l'upgrade authority
//! (vedi modello di sicurezza, §2).

use anchor_lang::prelude::*;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_2022_extensions::{
    harvest_withheld_tokens_to_mint, HarvestWithheldTokensToMint,
};
use anchor_spl::token_interface::{
    self, BurnChecked, Mint, TokenAccount, TokenInterface, TransferChecked,
};
use jar_common::constants::{MAX_LOCK_DURATION_SECS, MODULE_VAULT};
use jar_common::mint_policy::{check_mint, MintRejection, MintUse};
use jar_common::vesting::{validate_schedule, ScheduleError};
use jar_governance::state::{PauseState, PAUSE_SEED};
use jar_tax_engine::program::JarTaxEngine;
use jar_tax_engine::state::{TaxState, ENGINE_VAULT_SEED, TAX_STATE_SEED, WITHHELD_AUTHORITY_SEED};

pub mod error;
pub mod events;
pub mod state;

use error::VaultError;
use events::*;
use state::*;

declare_id!("6YZHpcFpTn1cwCysxuUfAeD4qZWRnEsJdGUdEiXva9S9");

#[program]
pub mod jar_vault {
    use super::*;

    /// Crea (permissionless) la custodia di un mint. Il mint deve rispettare la regola T10
    /// (`MintUse::Vault`): nessuna freeze authority, solo estensioni in allowlist.
    pub fn init_mint_vault(ctx: Context<InitMintVault>) -> Result<()> {
        check_vault_mint(&ctx.accounts.mint.to_account_info())?;
        let mv = &mut ctx.accounts.mint_vault;
        mv.mint = ctx.accounts.mint.key();
        mv.token_program = ctx.accounts.token_program.key();
        mv.lock_vault = ctx.accounts.lock_vault.key();
        mv.total_locked = 0;
        mv.open_positions = 0;
        mv.bump = ctx.bumps.mint_vault;
        mv.lock_vault_bump = ctx.bumps.lock_vault;
        mv.jar_owed = 0;
        emit!(MintVaultCreated {
            mint: mv.mint,
            lock_vault: mv.lock_vault,
            token_program: mv.token_program,
        });
        Ok(())
    }

    /// Blocca `amount` token del firmatario fino a `unlock_ts`, con vesting lineare da
    /// `cliff_ts` (uguale a `unlock_ts` per un lock semplice). `start_ts` è l'istante
    /// del deposito. Il beneficiario è immutabile.
    pub fn lock(
        ctx: Context<Lock>,
        nonce: u64,
        amount: u64,
        cliff_ts: i64,
        unlock_ts: i64,
        beneficiary: Pubkey,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        validate_lock(
            &ctx.accounts.pause,
            now,
            amount,
            cliff_ts,
            unlock_ts,
            &beneficiary,
        )?;
        // Difesa in profondità: il mint è già stato controllato alla creazione del vault.
        check_vault_mint(&ctx.accounts.mint.to_account_info())?;

        let before = ctx.accounts.lock_vault.amount;
        token_interface::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.source.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.lock_vault.to_account_info(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.lock_vault.reload()?;
        let credited = received(&ctx.accounts.lock_vault, before)?;

        let a = &mut *ctx.accounts;
        open_position(
            &mut a.position,
            &mut a.mint_vault,
            OpenArgs {
                owner: a.owner.key(),
                beneficiary,
                mint: a.mint.key(),
                nonce,
                credited,
                now,
                cliff_ts,
                unlock_ts,
                bump: ctx.bumps.position,
            },
        )?;
        assert_conservation(&a.lock_vault, &a.mint_vault)?;
        emit_locked(&a.position, amount);
        Ok(())
    }

    /// Lock di un token JAR (creato da `jar_factory`) senza tassa: il vault fa l'harvest
    /// preventivo del proprio conto, riceve i token e si fa rimborsare dal Tax Engine la
    /// tassa appena trattenuta, tutto in questa istruzione. Trattiene solo l'1% per JAR
    /// (`jar_cut`), versato poi con `sweep_jar_owed`. Esempio con tassa 6%: 1000 inviati,
    /// 990 accreditati.
    pub fn lock_jar(
        ctx: Context<LockJar>,
        nonce: u64,
        amount: u64,
        cliff_ts: i64,
        unlock_ts: i64,
        beneficiary: Pubkey,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        validate_lock(
            &ctx.accounts.pause,
            now,
            amount,
            cliff_ts,
            unlock_ts,
            &beneficiary,
        )?;
        check_vault_mint(&ctx.accounts.mint.to_account_info())?;

        // T23: senza harvest preventivo il rimborso includerebbe tasse altrui.
        harvest_one(
            &ctx.accounts.token_program,
            &ctx.accounts.mint.to_account_info(),
            ctx.accounts.lock_vault.to_account_info(),
        )?;
        let before = ctx.accounts.lock_vault.amount;
        token_interface::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.source.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.lock_vault.to_account_info(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        refund(
            &ctx.accounts.tax_engine_program,
            &ctx.accounts.vault_authority,
            ctx.bumps.vault_authority,
            &ctx.accounts.mint.to_account_info(),
            &ctx.accounts.tax_state.to_account_info(),
            &ctx.accounts.withheld_authority,
            &ctx.accounts.lock_vault.to_account_info(),
            &ctx.accounts.token_program,
        )?;
        ctx.accounts.lock_vault.reload()?;
        // T9: si parte da ciò che è arrivato davvero, non da ciò che è stato inviato.
        let got = received(&ctx.accounts.lock_vault, before)?;
        let cut = jar_cut(amount).min(got);
        let credited = got - cut;
        require!(credited > 0, VaultError::NothingReceived);

        let a = &mut *ctx.accounts;
        a.mint_vault.jar_owed = a
            .mint_vault
            .jar_owed
            .checked_add(cut)
            .ok_or(VaultError::Overflow)?;
        open_position(
            &mut a.position,
            &mut a.mint_vault,
            OpenArgs {
                owner: a.owner.key(),
                beneficiary,
                mint: a.mint.key(),
                nonce,
                credited,
                now,
                cliff_ts,
                unlock_ts,
                bump: ctx.bumps.position,
            },
        )?;
        assert_conservation(&a.lock_vault, &a.mint_vault)?;
        emit_locked(&a.position, amount);
        emit!(JarLockFee {
            position: a.position.key(),
            mint: a.mint.key(),
            sent: amount,
            jar_cut: cut,
            jar_owed: a.mint_vault.jar_owed,
        });
        Ok(())
    }

    /// Versa (permissionless) al Tax Engine la quota JAR accumulata dai `lock_jar`. Esce
    /// solo `jar_owed`, mai i token delle posizioni; la tassa del versamento viene
    /// rimborsata dal Tax Engine, che accredita l'importo pieno nel secchio JAR.
    pub fn sweep_jar_owed(ctx: Context<SweepJarOwed>) -> Result<()> {
        let amount = ctx.accounts.mint_vault.jar_owed;
        require!(amount > 0, VaultError::NothingToSweep);
        ctx.accounts.mint_vault.jar_owed = 0;

        harvest_one(
            &ctx.accounts.token_program,
            &ctx.accounts.mint.to_account_info(),
            ctx.accounts.engine_vault.to_account_info(),
        )?;
        let bump = ctx.bumps.vault_authority;
        let seeds: &[&[u8]] = &[VAULT_AUTHORITY_SEED, &[bump]];
        token_interface::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.lock_vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.engine_vault.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        jar_tax_engine::cpi::receive_jar_sweep(
            CpiContext::new_with_signer(
                ctx.accounts.tax_engine_program.key(),
                jar_tax_engine::cpi::accounts::ReceiveJarSweep {
                    vault_authority: ctx.accounts.vault_authority.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    tax_state: ctx.accounts.tax_state.to_account_info(),
                    withheld_authority: ctx.accounts.withheld_authority.to_account_info(),
                    engine_vault: ctx.accounts.engine_vault.to_account_info(),
                    token_program: ctx.accounts.token_program.to_account_info(),
                },
                &[seeds],
            ),
            amount,
        )?;
        ctx.accounts.lock_vault.reload()?;
        assert_conservation(&ctx.accounts.lock_vault, &ctx.accounts.mint_vault)?;
        emit!(JarOwedSwept {
            mint: ctx.accounts.mint.key(),
            amount,
        });
        Ok(())
    }

    /// Il beneficiario ritira fino alla quota sbloccata non ancora ritirata.
    /// **Non legge la pausa** (I7): i ritiri sono sempre possibili.
    ///
    /// Per i token con transfer fee la tassa si applica anche in uscita; per i token JAR
    /// `withdraw_jar` la rimborsa. `withdraw` resta l'uscita che non dipende da altri
    /// programmi.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        consume_withdraw(
            &mut ctx.accounts.position,
            &mut ctx.accounts.mint_vault,
            amount,
            now,
        )?;
        let seeds: &[&[u8]] = &[VAULT_AUTHORITY_SEED, &[ctx.bumps.vault_authority]];
        token_interface::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.lock_vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.lock_vault.reload()?;
        assert_conservation(&ctx.accounts.lock_vault, &ctx.accounts.mint_vault)?;
        emit_withdrawn(&ctx.accounts.position, amount);
        Ok(())
    }

    /// Ritiro di un token JAR senza tassa: harvest preventivo della destinazione,
    /// trasferimento e rimborso della tassa sulla destinazione, in questa istruzione.
    /// Il beneficiario riceve l'importo pieno. Non legge la pausa (I7).
    pub fn withdraw_jar(ctx: Context<WithdrawJar>, amount: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        consume_withdraw(
            &mut ctx.accounts.position,
            &mut ctx.accounts.mint_vault,
            amount,
            now,
        )?;
        // T23: il rimborso deve riguardare solo la tassa di questo trasferimento.
        harvest_one(
            &ctx.accounts.token_program,
            &ctx.accounts.mint.to_account_info(),
            ctx.accounts.destination.to_account_info(),
        )?;
        let bump = ctx.bumps.vault_authority;
        let seeds: &[&[u8]] = &[VAULT_AUTHORITY_SEED, &[bump]];
        token_interface::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.lock_vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        refund(
            &ctx.accounts.tax_engine_program,
            &ctx.accounts.vault_authority,
            bump,
            &ctx.accounts.mint.to_account_info(),
            &ctx.accounts.tax_state.to_account_info(),
            &ctx.accounts.withheld_authority,
            &ctx.accounts.destination.to_account_info(),
            &ctx.accounts.token_program,
        )?;
        ctx.accounts.lock_vault.reload()?;
        assert_conservation(&ctx.accounts.lock_vault, &ctx.accounts.mint_vault)?;
        emit_withdrawn(&ctx.accounts.position, amount);
        Ok(())
    }

    /// Chiude una posizione interamente ritirata e restituisce il rent a chi l'ha pagato.
    /// Firmabile dal proprietario o dal beneficiario; il rent va sempre al proprietario.
    pub fn close_position(ctx: Context<ClosePosition>) -> Result<()> {
        let p = &ctx.accounts.position;
        require!(p.withdrawn == p.amount, VaultError::PositionNotEmpty);
        let mv = &mut ctx.accounts.mint_vault;
        mv.open_positions = mv
            .open_positions
            .checked_sub(1)
            .ok_or(VaultError::Overflow)?;
        emit!(PositionClosed {
            position: p.key(),
            owner: p.owner,
        });
        Ok(())
    }

    /// Crea (permissionless) le statistiche di burn di un mint.
    pub fn init_burn_stats(ctx: Context<InitBurnStats>) -> Result<()> {
        let s = &mut ctx.accounts.burn_stats;
        s.mint = ctx.accounts.mint.key();
        s.total_burned = 0;
        s.burn_count = 0;
        s.bump = ctx.bumps.burn_stats;
        Ok(())
    }

    /// L'utente brucia i propri token (firma lui, nessuna custodia) e il burn viene
    /// registrato in `BurnStats`.
    pub fn burn(ctx: Context<Burn>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let supply_before = ctx.accounts.mint.supply;
        token_interface::burn_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                BurnChecked {
                    mint: ctx.accounts.mint.to_account_info(),
                    from: ctx.accounts.source.to_account_info(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.mint.reload()?;
        let supply_after = ctx.accounts.mint.supply;
        // L'offerta deve essere scesa esattamente di `amount`.
        require!(
            supply_before.checked_sub(supply_after) == Some(amount),
            VaultError::InvariantViolated
        );
        let s = &mut ctx.accounts.burn_stats;
        s.total_burned = s
            .total_burned
            .checked_add(amount)
            .ok_or(VaultError::Overflow)?;
        s.burn_count = s.burn_count.checked_add(1).ok_or(VaultError::Overflow)?;
        emit!(Burned {
            mint: s.mint,
            burner: ctx.accounts.owner.key(),
            amount,
            total_burned: s.total_burned,
            supply_after,
        });
        Ok(())
    }
}

fn check_vault_mint(mint: &AccountInfo) -> Result<()> {
    let data = mint.try_borrow_data()?;
    check_mint(&data, MintUse::Vault).map_err(|e| match e {
        MintRejection::Invalid => error!(VaultError::InvalidMint),
        MintRejection::FreezeAuthority => error!(VaultError::FreezeAuthorityNotAllowed),
        MintRejection::Extension(_) => error!(VaultError::ExtensionNotAllowed),
        MintRejection::MutableTransferFee => error!(VaultError::MutableTransferFee),
    })?;
    Ok(())
}

/// Invariante I1, verificata on-chain.
fn assert_conservation(lock_vault: &TokenAccount, mv: &MintVault) -> Result<()> {
    let need = mv.required_balance().ok_or(VaultError::Overflow)?;
    require!(lock_vault.amount >= need, VaultError::InvariantViolated);
    Ok(())
}

fn validate_lock(
    pause: &PauseState,
    now: i64,
    amount: u64,
    cliff_ts: i64,
    unlock_ts: i64,
    beneficiary: &Pubkey,
) -> Result<()> {
    require!(!pause.is_paused(now), VaultError::Paused);
    require!(amount > 0, VaultError::ZeroAmount);
    require!(
        *beneficiary != Pubkey::default(),
        VaultError::InvalidBeneficiary
    );
    validate_schedule(now, cliff_ts, unlock_ts).map_err(|e| match e {
        ScheduleError::EndNotInFuture => VaultError::EndNotInFuture,
        ScheduleError::CliffOutOfRange => VaultError::CliffOutOfRange,
        ScheduleError::TooLong => VaultError::LockTooLong,
    })?;
    debug_assert!(unlock_ts - now <= MAX_LOCK_DURATION_SECS);
    Ok(())
}

/// T9: quanto è arrivato davvero sul conto.
fn received(acc: &TokenAccount, before: u64) -> Result<u64> {
    let got = acc.amount.checked_sub(before).ok_or(VaultError::Overflow)?;
    require!(got > 0, VaultError::NothingReceived);
    Ok(got)
}

struct OpenArgs {
    owner: Pubkey,
    beneficiary: Pubkey,
    mint: Pubkey,
    nonce: u64,
    credited: u64,
    now: i64,
    cliff_ts: i64,
    unlock_ts: i64,
    bump: u8,
}

fn open_position(p: &mut LockPosition, mv: &mut MintVault, a: OpenArgs) -> Result<()> {
    p.owner = a.owner;
    p.beneficiary = a.beneficiary;
    p.mint = a.mint;
    p.nonce = a.nonce;
    p.amount = a.credited;
    p.withdrawn = 0;
    p.start_ts = a.now;
    p.cliff_ts = a.cliff_ts;
    p.unlock_ts = a.unlock_ts;
    p.multiplier_bps = jar_common::lock_bonus::duration_multiplier_bps(a.unlock_ts - a.now);
    p.bump = a.bump;
    mv.total_locked = mv
        .total_locked
        .checked_add(a.credited)
        .ok_or(VaultError::Overflow)?;
    mv.open_positions = mv
        .open_positions
        .checked_add(1)
        .ok_or(VaultError::Overflow)?;
    Ok(())
}

fn emit_locked(p: &Account<LockPosition>, sent: u64) {
    emit!(Locked {
        position: p.key(),
        owner: p.owner,
        beneficiary: p.beneficiary,
        mint: p.mint,
        sent,
        credited: p.amount,
        start_ts: p.start_ts,
        cliff_ts: p.cliff_ts,
        unlock_ts: p.unlock_ts,
        multiplier_bps: p.multiplier_bps,
    });
}

/// I3: mai oltre la quota sbloccata e non ancora ritirata.
fn consume_withdraw(p: &mut LockPosition, mv: &mut MintVault, amount: u64, now: i64) -> Result<()> {
    require!(amount > 0, VaultError::ZeroAmount);
    require!(amount <= p.withdrawable(now), VaultError::ExceedsUnlocked);
    p.withdrawn = p
        .withdrawn
        .checked_add(amount)
        .ok_or(VaultError::Overflow)?;
    mv.total_locked = mv
        .total_locked
        .checked_sub(amount)
        .ok_or(VaultError::Overflow)?;
    Ok(())
}

fn emit_withdrawn(p: &Account<LockPosition>, amount: u64) {
    emit!(Withdrawn {
        position: p.key(),
        beneficiary: p.beneficiary,
        mint: p.mint,
        amount,
        withdrawn_total: p.withdrawn,
        remaining: p.remaining(),
    });
}

/// 1% per JAR, per difetto (stessa regola di `jar_common::token_params::jar_cut`).
fn jar_cut(amount: u64) -> u64 {
    jar_common::token_params::jar_cut(amount)
}

/// Sposta nel mint le tasse trattenute su un conto (permissionless in Token-2022).
fn harvest_one<'info>(
    token_program: &Program<'info, Token2022>,
    mint: &AccountInfo<'info>,
    account: AccountInfo<'info>,
) -> Result<()> {
    harvest_withheld_tokens_to_mint(
        CpiContext::new(
            token_program.key(),
            HarvestWithheldTokensToMint {
                token_program_id: token_program.to_account_info(),
                mint: mint.clone(),
            },
        ),
        vec![account],
    )
}

/// Chiede al Tax Engine il rimborso della tassa trattenuta su `account` (firma della PDA
/// del vault: T24).
#[allow(clippy::too_many_arguments)]
fn refund<'info>(
    tax_engine: &Program<'info, JarTaxEngine>,
    vault_authority: &UncheckedAccount<'info>,
    bump: u8,
    mint: &AccountInfo<'info>,
    tax_state: &AccountInfo<'info>,
    withheld_authority: &UncheckedAccount<'info>,
    account: &AccountInfo<'info>,
    token_program: &Program<'info, Token2022>,
) -> Result<()> {
    let seeds: &[&[u8]] = &[VAULT_AUTHORITY_SEED, &[bump]];
    jar_tax_engine::cpi::refund_withheld(CpiContext::new_with_signer(
        tax_engine.key(),
        jar_tax_engine::cpi::accounts::RefundWithheld {
            vault_authority: vault_authority.to_account_info(),
            mint: mint.clone(),
            tax_state: tax_state.clone(),
            withheld_authority: withheld_authority.to_account_info(),
            account: account.clone(),
            token_program: token_program.to_account_info(),
        },
        &[seeds],
    ))
}

#[derive(Accounts)]
pub struct InitMintVault<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        init,
        payer = payer,
        space = 8 + MintVault::INIT_SPACE,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump,
    )]
    pub mint_vault: Account<'info, MintVault>,
    /// CHECK: PDA senza dati, solo autorità di firma del vault.
    #[account(seeds = [VAULT_AUTHORITY_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        seeds = [LOCK_VAULT_SEED, mint.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = vault_authority,
        token::token_program = token_program,
    )]
    pub lock_vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct Lock<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump = mint_vault.bump,
        has_one = mint,
        has_one = lock_vault,
        has_one = token_program,
    )]
    pub mint_vault: Account<'info, MintVault>,
    #[account(mut)]
    pub lock_vault: InterfaceAccount<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = mint,
        token::authority = owner,
        token::token_program = token_program,
    )]
    pub source: InterfaceAccount<'info, TokenAccount>,
    #[account(
        init,
        payer = owner,
        space = 8 + LockPosition::INIT_SPACE,
        seeds = [LOCK_SEED, owner.key().as_ref(), mint.key().as_ref(), &nonce.to_le_bytes()],
        bump,
    )]
    pub position: Account<'info, LockPosition>,
    /// Pausa del modulo vault, letta da jar_governance (account e program owner verificati).
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_VAULT]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Account<'info, PauseState>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub beneficiary: Signer<'info>,
    #[account(
        mut,
        has_one = beneficiary,
        has_one = mint,
        seeds = [LOCK_SEED, position.owner.as_ref(), mint.key().as_ref(), &position.nonce.to_le_bytes()],
        bump = position.bump,
    )]
    pub position: Account<'info, LockPosition>,
    #[account(mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump = mint_vault.bump,
        has_one = mint,
        has_one = lock_vault,
        has_one = token_program,
    )]
    pub mint_vault: Account<'info, MintVault>,
    #[account(mut)]
    pub lock_vault: InterfaceAccount<'info, TokenAccount>,
    /// CHECK: PDA senza dati, solo autorità di firma del vault.
    #[account(seeds = [VAULT_AUTHORITY_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    /// Qualsiasi conto del mint scelto dal beneficiario, tranne il vault stesso.
    #[account(
        mut,
        token::mint = mint,
        token::token_program = token_program,
        constraint = destination.key() != lock_vault.key() @ VaultError::DestinationIsVault,
    )]
    pub destination: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(Accounts)]
pub struct ClosePosition<'info> {
    #[account(
        constraint = signer.key() == position.owner || signer.key() == position.beneficiary
            @ VaultError::InvalidBeneficiary
    )]
    pub signer: Signer<'info>,
    /// CHECK: riceve il rent; vincolato a `position.owner`.
    #[account(mut, address = position.owner)]
    pub owner: UncheckedAccount<'info>,
    #[account(
        mut,
        close = owner,
        seeds = [LOCK_SEED, position.owner.as_ref(), position.mint.as_ref(), &position.nonce.to_le_bytes()],
        bump = position.bump,
    )]
    pub position: Account<'info, LockPosition>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, position.mint.as_ref()],
        bump = mint_vault.bump,
    )]
    pub mint_vault: Account<'info, MintVault>,
}

#[derive(Accounts)]
pub struct InitBurnStats<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        init,
        payer = payer,
        space = 8 + BurnStats::INIT_SPACE,
        seeds = [BURN_STATS_SEED, mint.key().as_ref()],
        bump,
    )]
    pub burn_stats: Account<'info, BurnStats>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Burn<'info> {
    pub owner: Signer<'info>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        token::mint = mint,
        token::authority = owner,
        token::token_program = token_program,
    )]
    pub source: InterfaceAccount<'info, TokenAccount>,
    #[account(
        mut,
        seeds = [BURN_STATS_SEED, mint.key().as_ref()],
        bump = burn_stats.bump,
        has_one = mint,
    )]
    pub burn_stats: Account<'info, BurnStats>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct LockJar<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump = mint_vault.bump,
        has_one = mint,
        has_one = lock_vault,
        has_one = token_program,
    )]
    pub mint_vault: Box<Account<'info, MintVault>>,
    #[account(mut)]
    pub lock_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        mut,
        token::mint = mint,
        token::authority = owner,
        token::token_program = token_program,
    )]
    pub source: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init,
        payer = owner,
        space = 8 + LockPosition::INIT_SPACE,
        seeds = [LOCK_SEED, owner.key().as_ref(), mint.key().as_ref(), &nonce.to_le_bytes()],
        bump,
    )]
    pub position: Box<Account<'info, LockPosition>>,
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_VAULT]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    /// CHECK: PDA senza dati: firma la richiesta di rimborso al Tax Engine.
    #[account(seeds = [VAULT_AUTHORITY_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    /// Prova che il mint è un token JAR: esiste solo per i mint della factory.
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        seeds::program = jar_tax_engine::ID,
        has_one = mint,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA del Tax Engine, verificata qui e dal Tax Engine.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump, seeds::program = jar_tax_engine::ID)]
    pub withheld_authority: UncheckedAccount<'info>,
    pub tax_engine_program: Program<'info, JarTaxEngine>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WithdrawJar<'info> {
    pub beneficiary: Signer<'info>,
    #[account(
        mut,
        has_one = beneficiary,
        has_one = mint,
        seeds = [LOCK_SEED, position.owner.as_ref(), mint.key().as_ref(), &position.nonce.to_le_bytes()],
        bump = position.bump,
    )]
    pub position: Box<Account<'info, LockPosition>>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump = mint_vault.bump,
        has_one = mint,
        has_one = lock_vault,
        has_one = token_program,
    )]
    pub mint_vault: Box<Account<'info, MintVault>>,
    #[account(mut)]
    pub lock_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// CHECK: PDA senza dati, autorità del vault.
    #[account(seeds = [VAULT_AUTHORITY_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        token::mint = mint,
        token::token_program = token_program,
        constraint = destination.key() != lock_vault.key() @ VaultError::DestinationIsVault,
    )]
    pub destination: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        seeds::program = jar_tax_engine::ID,
        has_one = mint,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA del Tax Engine.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump, seeds::program = jar_tax_engine::ID)]
    pub withheld_authority: UncheckedAccount<'info>,
    pub tax_engine_program: Program<'info, JarTaxEngine>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct SweepJarOwed<'info> {
    #[account(mut, mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [MINT_VAULT_SEED, mint.key().as_ref()],
        bump = mint_vault.bump,
        has_one = mint,
        has_one = lock_vault,
        has_one = token_program,
    )]
    pub mint_vault: Box<Account<'info, MintVault>>,
    #[account(mut)]
    pub lock_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// CHECK: PDA senza dati, autorità del vault.
    #[account(seeds = [VAULT_AUTHORITY_SEED], bump)]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        seeds::program = jar_tax_engine::ID,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA del Tax Engine.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump, seeds::program = jar_tax_engine::ID)]
    pub withheld_authority: UncheckedAccount<'info>,
    /// Conto del Tax Engine (vincolato da `tax_state.engine_vault`).
    #[account(mut, seeds = [ENGINE_VAULT_SEED, mint.key().as_ref()], bump, seeds::program = jar_tax_engine::ID)]
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub tax_engine_program: Program<'info, JarTaxEngine>,
    pub token_program: Program<'info, Token2022>,
}
