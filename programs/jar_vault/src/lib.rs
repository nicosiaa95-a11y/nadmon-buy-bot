//! # jar_vault
//!
//! Custodia dei token bloccati (LOCK) e burn con statistiche pubbliche (BURN).
//!
//! Garanzie (vedi `docs/02-modello-sicurezza.md`):
//! - **I1** `saldo(lock_vault) ≥ total_locked`, verificata on-chain alla fine di ogni
//!   istruzione che muove token del vault;
//! - **I2** l'unica istruzione che fa uscire token dal vault è `withdraw`, firmata dal
//!   beneficiario della posizione; non esiste alcuna istruzione admin di uscita;
//! - **I3** `withdraw` oltre la quota sbloccata fallisce sempre;
//! - **I7** la pausa dei guardian blocca solo i nuovi `lock`: `withdraw` non legge la pausa;
//! - **T9** si accredita l'importo effettivamente ricevuto (saldo dopo − prima);
//! - **T10** solo mint senza freeze authority, con estensioni in allowlist e con transfer
//!   fee non modificabile (audit M1, finding M1-01).
//!
//! Questo programma non ha admin, configurazione né autorità: nessuno, nemmeno il team JAR,
//! ha istruzioni privilegiate su di esso. Il rischio residuo è l'upgrade authority
//! (vedi modello di sicurezza, §2).

use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    self, BurnChecked, Mint, TokenAccount, TokenInterface, TransferChecked,
};
use jar_common::constants::{MAX_LOCK_DURATION_SECS, MODULE_VAULT};
use jar_common::mint_policy::{check_mint, MintRejection, MintUse};
use jar_common::vesting::{validate_schedule, ScheduleError};
use jar_governance::state::{PauseState, PAUSE_SEED};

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
        require!(!ctx.accounts.pause.is_paused(now), VaultError::Paused);
        require!(amount > 0, VaultError::ZeroAmount);
        require!(
            beneficiary != Pubkey::default(),
            VaultError::InvalidBeneficiary
        );
        validate_schedule(now, cliff_ts, unlock_ts).map_err(|e| match e {
            ScheduleError::EndNotInFuture => VaultError::EndNotInFuture,
            ScheduleError::CliffOutOfRange => VaultError::CliffOutOfRange,
            ScheduleError::TooLong => VaultError::LockTooLong,
        })?;
        debug_assert!(unlock_ts - now <= MAX_LOCK_DURATION_SECS);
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
        let credited = ctx
            .accounts
            .lock_vault
            .amount
            .checked_sub(before)
            .ok_or(VaultError::Overflow)?;
        require!(credited > 0, VaultError::NothingReceived);

        let multiplier_bps = jar_common::lock_bonus::duration_multiplier_bps(unlock_ts - now);
        let p = &mut ctx.accounts.position;
        p.owner = ctx.accounts.owner.key();
        p.beneficiary = beneficiary;
        p.mint = ctx.accounts.mint.key();
        p.nonce = nonce;
        p.amount = credited;
        p.withdrawn = 0;
        p.start_ts = now;
        p.cliff_ts = cliff_ts;
        p.unlock_ts = unlock_ts;
        p.multiplier_bps = multiplier_bps;
        p.bump = ctx.bumps.position;

        let mv = &mut ctx.accounts.mint_vault;
        mv.total_locked = mv
            .total_locked
            .checked_add(credited)
            .ok_or(VaultError::Overflow)?;
        mv.open_positions = mv
            .open_positions
            .checked_add(1)
            .ok_or(VaultError::Overflow)?;
        assert_conservation(&ctx.accounts.lock_vault, mv)?;

        emit!(Locked {
            position: p.key(),
            owner: p.owner,
            beneficiary,
            mint: p.mint,
            sent: amount,
            credited,
            start_ts: now,
            cliff_ts,
            unlock_ts,
            multiplier_bps,
        });
        Ok(())
    }

    /// Il beneficiario ritira fino alla quota sbloccata non ancora ritirata.
    /// **Non legge la pausa** (I7): i ritiri sono sempre possibili.
    ///
    /// Nota: per i token con transfer fee la tassa si applica anche in uscita; il rimborso
    /// della tassa sui lock (ADR 0003) arriva con `jar_tax_engine` nella Fase 2.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let now = Clock::get()?.unix_timestamp;
        let p = &mut ctx.accounts.position;
        require!(amount <= p.withdrawable(now), VaultError::ExceedsUnlocked);
        p.withdrawn = p
            .withdrawn
            .checked_add(amount)
            .ok_or(VaultError::Overflow)?;
        let mv = &mut ctx.accounts.mint_vault;
        mv.total_locked = mv
            .total_locked
            .checked_sub(amount)
            .ok_or(VaultError::Overflow)?;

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

        let p = &ctx.accounts.position;
        emit!(Withdrawn {
            position: p.key(),
            beneficiary: p.beneficiary,
            mint: p.mint,
            amount,
            withdrawn_total: p.withdrawn,
            remaining: p.remaining(),
        });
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
    require!(
        lock_vault.amount >= mv.total_locked,
        VaultError::InvariantViolated
    );
    Ok(())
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
