//! # jar_launchpad
//!
//! Lanci con curva fissa (ADR 0009), come pump.fun: nessuna scadenza, si compra e si
//! vende sulla curva finché i suoi 793,1 milioni di token non sono esauriti, poi la
//! graduation porta la liquidità su Raydium CPMM e brucia il 100% degli LP.
//!
//! Garanzie:
//! - la curva è identica per tutti e fissata nel codice (`jar_common::curve`);
//! - i token passano solo da qui: il creatore non ha allocazioni né poteri sul lancio;
//! - SOL e token della curva sono custoditi dalla PDA `["launch_signer", mint]`, che
//!   firma solo dentro le istruzioni di questo programma; nessun admin può prelevarli;
//! - dopo ogni operazione: `lamport(signer) ≥ rent + real_sol` e
//!   `token(curve_vault) ≥ real_token + LP_TOKENS` (I10);
//! - commissioni del protocollo in SOL, dichiarate e fissate nel codice: 1% su acquisti e
//!   vendite (`CURVE_FEE_BPS`), 1,5% alla graduation; metà a `Config.fee_receiver` e metà
//!   al tesoro del buyback JAR (ADR 0011);
//! - anti-sniper (ADR 0011): nei primi 30 minuti la commissione d'acquisto parte dal 50% e
//!   scende in linea retta fino all'1%, e un acquisto non supera 1 milione di token;
//!   l'extra va tutto al buyback JAR;
//! - la tassa del token (Token-2022) si applica anche sulla curva: chi compra riceve i
//!   token al netto della tassa; chi vende viene pagato su quanto la curva riceve (T9);
//! - la pausa dei guardian blocca nuovi lanci e acquisti, mai le vendite (I7).

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::solana_program::program::invoke_signed;
use anchor_lang::system_program::{self, Transfer as SolTransfer};
use anchor_spl::associated_token::{self as ata, get_associated_token_address, AssociatedToken};
use anchor_spl::token::{self, Token};
use anchor_spl::token_2022::{self, Token2022, TransferChecked};
use anchor_spl::token_interface::{Mint, TokenAccount};
use jar_common::constants::MODULE_LAUNCHPAD;
use jar_common::curve::{
    buy_fee_bps, fee, in_sniper_window, split_fee, Curve, CURVE_FEE_BPS, GRADUATION_FEE_BPS,
    LAUNCH_DECIMALS, LAUNCH_SUPPLY, LP_TOKENS, SNIPER_MAX_TOKENS,
};
use jar_common::mint_policy::{check_mint, MintUse};
use jar_factory::state::{TokenRecord, RECORD_SEED};
use jar_governance::state::{Config, PauseState, CONFIG_SEED, PAUSE_SEED};

pub mod error;
pub mod events;
pub mod raydium;
pub mod state;

use error::LaunchError;
use events::*;
use raydium::*;
use state::*;

declare_id!("3dx7iC77ve7tF1FCditjbH2yCXhaocP6kLz673kC2bpq");

#[program]
pub mod jar_launchpad {
    use super::*;

    /// Avvia il lancio di un token appena creato con `jar_factory` con i parametri fissi
    /// del launchpad e con l'intera offerta consegnata alla PDA del lancio. Solo il
    /// creatore del token. Va chiamato nella stessa transazione della creazione.
    pub fn create_launch(ctx: Context<CreateLaunch>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(!ctx.accounts.pause.is_paused(now), LaunchError::Paused);
        let r = &ctx.accounts.record;
        require!(
            r.supply == LAUNCH_SUPPLY && r.decimals == LAUNCH_DECIMALS,
            LaunchError::WrongTokenParams
        );
        require!(
            ctx.accounts.curve_vault.amount == LAUNCH_SUPPLY,
            LaunchError::SupplyNotInCurve
        );
        {
            let data = ctx.accounts.mint.to_account_info();
            let data = data.try_borrow_data()?;
            check_mint(&data, MintUse::Vault).map_err(|_| error!(LaunchError::InvalidMint))?;
        }
        // La PDA dei SOL deve esistere ed essere esente da rent prima del primo acquisto.
        let min = Rent::get()?.minimum_balance(0);
        let have = ctx.accounts.launch_signer.lamports();
        if have < min {
            system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    SolTransfer {
                        from: ctx.accounts.creator.to_account_info(),
                        to: ctx.accounts.launch_signer.to_account_info(),
                    },
                ),
                min - have,
            )?;
        }
        let c = Curve::default();
        let l = &mut ctx.accounts.launch;
        l.mint = ctx.accounts.mint.key();
        l.creator = ctx.accounts.creator.key();
        l.set_curve(&c);
        l.status = STATUS_ACTIVE;
        l.created_at = now;
        l.completed_at = 0;
        l.graduated_at = 0;
        l.pool = Pubkey::default();
        l.total_fees = 0;
        l.trades = 0;
        l.bump = ctx.bumps.launch;
        l.signer_bump = ctx.bumps.launch_signer;
        emit!(LaunchCreated {
            mint: l.mint,
            creator: l.creator,
            curve_vault: ctx.accounts.curve_vault.key(),
        });
        Ok(())
    }

    /// Compra con al massimo `sol_in` lamport (commissione compresa) almeno
    /// `min_tokens_out` token (prima della tassa del token). L'ultimo acquisto compra
    /// solo i token rimasti e paga solo i SOL necessari.
    pub fn buy(ctx: Context<Buy>, sol_in: u64, min_tokens_out: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(!ctx.accounts.pause.is_paused(now), LaunchError::Paused);
        require!(
            ctx.accounts.launch.status == STATUS_ACTIVE,
            LaunchError::NotActive
        );
        let elapsed = now.saturating_sub(ctx.accounts.launch.created_at);
        let fee_bps = buy_fee_bps(elapsed);
        let gross_fee = fee(sol_in, fee_bps);
        let net = sol_in.checked_sub(gross_fee).ok_or(LaunchError::Overflow)?;
        let mut c = ctx.accounts.launch.curve();
        let (tokens, used) = c.quote_buy(net).map_err(LaunchError::from)?;
        require!(tokens >= min_tokens_out, LaunchError::Slippage);
        if in_sniper_window(elapsed) {
            require!(tokens <= SNIPER_MAX_TOKENS, LaunchError::SniperCap);
        }
        let fee_paid = fee(used, fee_bps);
        let (to_receiver, to_buyback) = split_fee(fee_paid, fee(used, CURVE_FEE_BPS));
        c.apply_buy(tokens, used).map_err(LaunchError::from)?;

        let buyer = ctx.accounts.buyer.to_account_info();
        sol_transfer(
            &ctx.accounts.system_program,
            &buyer,
            &ctx.accounts.launch_signer,
            used,
            None,
        )?;
        for (to, amount) in [
            (ctx.accounts.fee_receiver.to_account_info(), to_receiver),
            (ctx.accounts.buyback_treasury.to_account_info(), to_buyback),
        ] {
            if amount > 0 {
                sol_transfer(&ctx.accounts.system_program, &buyer, &to, amount, None)?;
            }
        }
        let mint_key = ctx.accounts.mint.key();
        let seeds: &[&[u8]] = &[
            SIGNER_SEED,
            mint_key.as_ref(),
            &[ctx.accounts.launch.signer_bump],
        ];
        token_2022::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.curve_vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: ctx.accounts.launch_signer.to_account_info(),
                },
                &[seeds],
            ),
            tokens,
            LAUNCH_DECIMALS,
        )?;

        let l = &mut ctx.accounts.launch;
        l.set_curve(&c);
        l.total_fees = l
            .total_fees
            .checked_add(fee_paid)
            .ok_or(LaunchError::Overflow)?;
        l.trades = l.trades.checked_add(1).ok_or(LaunchError::Overflow)?;
        if c.is_complete() {
            l.status = STATUS_COMPLETE;
            l.completed_at = now;
            emit!(LaunchCompleted {
                mint: l.mint,
                real_sol: l.real_sol
            });
        }
        ctx.accounts.curve_vault.reload()?;
        assert_custody(
            &ctx.accounts.launch,
            &ctx.accounts.launch_signer,
            &ctx.accounts.curve_vault,
        )?;
        emit!(CurveTrade {
            mint: mint_key,
            trader: ctx.accounts.buyer.key(),
            is_buy: true,
            tokens,
            sol: used,
            fee: fee_paid,
            buyback_fee: to_buyback,
            fee_bps: fee_bps as u16,
            virtual_sol: c.virtual_sol,
            virtual_token: c.virtual_token,
            real_sol: c.real_sol,
            real_token: c.real_token,
        });
        Ok(())
    }

    /// Vende `tokens_in` token per almeno `min_sol_out` lamport netti. La curva paga in
    /// base ai token che riceve davvero (al netto della tassa del token). **Non legge la
    /// pausa** (I7). Se la curva è esaurita ma la graduation non avviene entro
    /// `GRADUATION_GRACE` (es. Raydium ha disattivato la creazione di pool), la vendita torna
    /// possibile e riapre la curva: i fondi non restano mai bloccati.
    pub fn sell(ctx: Context<Sell>, tokens_in: u64, min_sol_out: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(ctx.accounts.launch.can_sell(now), LaunchError::NotActive);
        require!(tokens_in > 0, LaunchError::ZeroAmount);
        let before = ctx.accounts.curve_vault.amount;
        token_2022::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.source.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.curve_vault.to_account_info(),
                    authority: ctx.accounts.seller.to_account_info(),
                },
            ),
            tokens_in,
            LAUNCH_DECIMALS,
        )?;
        ctx.accounts.curve_vault.reload()?;
        let received = ctx
            .accounts
            .curve_vault
            .amount
            .checked_sub(before)
            .ok_or(LaunchError::Overflow)?;
        let mut c = ctx.accounts.launch.curve();
        let sol = c.quote_sell(received).map_err(LaunchError::from)?;
        let fee_paid = fee(sol, CURVE_FEE_BPS);
        let (to_receiver, to_buyback) = split_fee(fee_paid, fee_paid);
        let out = sol.checked_sub(fee_paid).ok_or(LaunchError::Overflow)?;
        require!(out >= min_sol_out, LaunchError::Slippage);
        c.apply_sell(received, sol).map_err(LaunchError::from)?;

        let mint_key = ctx.accounts.mint.key();
        let bump = ctx.accounts.launch.signer_bump;
        let seeds: &[&[u8]] = &[SIGNER_SEED, mint_key.as_ref(), &[bump]];
        let from = ctx.accounts.launch_signer.to_account_info();
        sol_transfer(
            &ctx.accounts.system_program,
            &from,
            &ctx.accounts.seller.to_account_info(),
            out,
            Some(seeds),
        )?;
        for (to, amount) in [
            (ctx.accounts.fee_receiver.to_account_info(), to_receiver),
            (ctx.accounts.buyback_treasury.to_account_info(), to_buyback),
        ] {
            if amount > 0 {
                sol_transfer(
                    &ctx.accounts.system_program,
                    &from,
                    &to,
                    amount,
                    Some(seeds),
                )?;
            }
        }

        let l = &mut ctx.accounts.launch;
        l.set_curve(&c);
        l.total_fees = l
            .total_fees
            .checked_add(fee_paid)
            .ok_or(LaunchError::Overflow)?;
        l.trades = l.trades.checked_add(1).ok_or(LaunchError::Overflow)?;
        if l.status == STATUS_COMPLETE {
            // Valvola di sicurezza: graduation non avvenuta entro il termine; la curva
            // torna aperta e potrà esaurirsi e graduare di nuovo.
            l.status = STATUS_ACTIVE;
            l.completed_at = 0;
            emit!(LaunchReopened { mint: l.mint });
        }
        assert_custody(
            &ctx.accounts.launch,
            &ctx.accounts.launch_signer,
            &ctx.accounts.curve_vault,
        )?;
        emit!(CurveTrade {
            mint: mint_key,
            trader: ctx.accounts.seller.key(),
            is_buy: false,
            tokens: received,
            sol,
            fee: fee_paid,
            buyback_fee: to_buyback,
            fee_bps: CURVE_FEE_BPS as u16,
            virtual_sol: c.virtual_sol,
            virtual_token: c.virtual_token,
            real_sol: c.real_sol,
            real_token: c.real_token,
        });
        Ok(())
    }

    /// Porta la liquidità su Raydium CPMM quando la curva è esaurita. **Chiunque** può
    /// chiamarla e non decide nulla: importi, pool e destinazioni sono fissati qui.
    ///
    /// Nella stessa istruzione: commissione dell'1,5% a `fee_receiver`; SOL in WSOL;
    /// creazione del pool all'indirizzo PDA `["pool", mint]` (nessuno può crearlo prima,
    /// T14) con i SOL raccolti e i 206,9 milioni di token riservati; **burn del 100% degli
    /// LP** (I13); burn dei token rimasti sulla curva; il margine non speso a `fee_receiver`.
    /// Non legge la pausa: i fondi della curva non restano mai bloccati (I7).
    pub fn graduate(ctx: Context<Graduate>) -> Result<()> {
        let a = &ctx.accounts;
        require!(a.launch.status == STATUS_COMPLETE, LaunchError::NotComplete);
        let (disabled, raydium_fee) = {
            let data = a.amm_config.try_borrow_data()?;
            read_amm_config(&data).ok_or(LaunchError::InvalidPoolAccount)?
        };
        require!(!disabled, LaunchError::PoolCreationDisabled);

        let real_sol = a.launch.real_sol;
        let grad_fee = fee(real_sol, GRADUATION_FEE_BPS);
        let reserve = rent_reserve(&Rent::get()?);
        let sol_to_pool = real_sol
            .checked_sub(grad_fee)
            .and_then(|x| x.checked_sub(raydium_fee))
            .and_then(|x| x.checked_sub(reserve))
            .ok_or(LaunchError::InsufficientForPool)?;

        let mint_key = a.mint.key();
        let signer_key = a.launch_signer.key();
        let pool_key = a.pool_state.key();
        require_keys_eq!(
            a.wsol_account.key(),
            get_associated_token_address(&signer_key, &NATIVE_MINT),
            LaunchError::InvalidPoolAccount
        );
        let lp_mint = pda(&[LP_MINT_SEED, pool_key.as_ref()]);
        require_keys_eq!(a.lp_mint.key(), lp_mint, LaunchError::InvalidPoolAccount);
        require_keys_eq!(
            a.creator_lp.key(),
            get_associated_token_address(&signer_key, &lp_mint),
            LaunchError::InvalidPoolAccount
        );

        let sb = [a.launch.signer_bump];
        let signer_seeds: &[&[u8]] = &[SIGNER_SEED, mint_key.as_ref(), &sb];
        let pb = [ctx.bumps.pool_state];
        let pool_seeds: &[&[u8]] = &[POOL_SEED, mint_key.as_ref(), &pb];
        let signer_info = a.launch_signer.to_account_info();

        // 1. Commissione di graduation: metà a fee_receiver, metà al buyback JAR.
        let (to_receiver, to_buyback) = split_fee(grad_fee, grad_fee);
        for (to, amount) in [
            (a.fee_receiver.to_account_info(), to_receiver),
            (a.buyback_treasury.to_account_info(), to_buyback),
        ] {
            if amount > 0 {
                sol_transfer(
                    &a.system_program,
                    &signer_info,
                    &to,
                    amount,
                    Some(signer_seeds),
                )?;
            }
        }

        // 2. SOL → WSOL sul conto della PDA del lancio.
        ata::create_idempotent(CpiContext::new_with_signer(
            a.associated_token_program.key(),
            ata::Create {
                payer: signer_info.clone(),
                associated_token: a.wsol_account.to_account_info(),
                authority: signer_info.clone(),
                mint: a.wsol_mint.to_account_info(),
                system_program: a.system_program.to_account_info(),
                token_program: a.token_program.to_account_info(),
            },
            &[signer_seeds],
        ))?;
        sol_transfer(
            &a.system_program,
            &signer_info,
            &a.wsol_account.to_account_info(),
            sol_to_pool,
            Some(signer_seeds),
        )?;
        token::sync_native(CpiContext::new(
            a.token_program.key(),
            token::SyncNative {
                account: a.wsol_account.to_account_info(),
            },
        ))?;

        // 3. Creazione del pool Raydium: firma la PDA del lancio (creatore) e la PDA del
        //    pool (indirizzo dello stato del pool).
        let wsol_first = NATIVE_MINT < mint_key;
        let (m0, m1, c0, c1, p0, p1, a0, a1) = if wsol_first {
            (
                a.wsol_mint.to_account_info(),
                a.mint.to_account_info(),
                a.wsol_account.to_account_info(),
                a.curve_vault.to_account_info(),
                a.token_program.to_account_info(),
                a.token_2022_program.to_account_info(),
                sol_to_pool,
                LP_TOKENS,
            )
        } else {
            (
                a.mint.to_account_info(),
                a.wsol_mint.to_account_info(),
                a.curve_vault.to_account_info(),
                a.wsol_account.to_account_info(),
                a.token_2022_program.to_account_info(),
                a.token_program.to_account_info(),
                LP_TOKENS,
                sol_to_pool,
            )
        };
        let infos = vec![
            signer_info.clone(),
            a.amm_config.to_account_info(),
            a.cpmm_authority.to_account_info(),
            a.pool_state.to_account_info(),
            m0,
            m1,
            a.lp_mint.to_account_info(),
            c0,
            c1,
            a.creator_lp.to_account_info(),
            a.token_0_vault.to_account_info(),
            a.token_1_vault.to_account_info(),
            a.create_pool_fee.to_account_info(),
            a.observation.to_account_info(),
            a.token_program.to_account_info(),
            p0,
            p1,
            a.associated_token_program.to_account_info(),
            a.system_program.to_account_info(),
            a.rent.to_account_info(),
        ];
        let writable = [
            true, false, false, true, false, false, true, true, true, true, true, true, true, true,
            false, false, false, false, false, false,
        ];
        let metas = infos
            .iter()
            .zip(writable)
            .enumerate()
            .map(|(i, (info, w))| {
                let signer = i == 0 || i == 3;
                if w {
                    AccountMeta::new(info.key(), signer)
                } else {
                    AccountMeta::new_readonly(info.key(), signer)
                }
            })
            .collect();
        let mut data = IX_INITIALIZE.to_vec();
        data.extend_from_slice(&a0.to_le_bytes());
        data.extend_from_slice(&a1.to_le_bytes());
        data.extend_from_slice(&0u64.to_le_bytes()); // apertura: subito
        let ix = Instruction {
            program_id: CPMM_PROGRAM,
            accounts: metas,
            data,
        };
        invoke_signed(&ix, &infos, &[signer_seeds, pool_seeds])?;

        // 4. Burn del 100% degli LP e chiusura dei conti temporanei.
        let lp_amount = token_amount(&a.creator_lp)?;
        require!(lp_amount > 0, LaunchError::InvalidPoolAccount);
        token::burn(
            CpiContext::new_with_signer(
                a.token_program.key(),
                token::Burn {
                    mint: a.lp_mint.to_account_info(),
                    from: a.creator_lp.to_account_info(),
                    authority: signer_info.clone(),
                },
                &[signer_seeds],
            ),
            lp_amount,
        )?;
        require!(
            token_amount(&a.creator_lp)? == 0,
            LaunchError::InvariantViolated
        );
        for acc in [&a.creator_lp, &a.wsol_account] {
            token::close_account(CpiContext::new_with_signer(
                a.token_program.key(),
                token::CloseAccount {
                    account: acc.to_account_info(),
                    destination: signer_info.clone(),
                    authority: signer_info.clone(),
                },
                &[signer_seeds],
            ))?;
        }

        // 5. Token rimasti sulla curva (donazioni): bruciati, nessuno li trattiene.
        let mut vault = a.curve_vault.clone();
        vault.reload()?;
        let rest = vault.amount;
        if rest > 0 {
            token_2022::burn(
                CpiContext::new_with_signer(
                    a.token_2022_program.key(),
                    token_2022::Burn {
                        mint: a.mint.to_account_info(),
                        from: a.curve_vault.to_account_info(),
                        authority: signer_info.clone(),
                    },
                    &[signer_seeds],
                ),
                rest,
            )?;
        }

        // 6. Margine non speso → fee_receiver. La PDA resta a zero.
        let leftover = signer_info.lamports();
        sol_transfer(
            &a.system_program,
            &signer_info,
            &a.fee_receiver,
            leftover,
            Some(signer_seeds),
        )?;

        let now = Clock::get()?.unix_timestamp;
        let l = &mut ctx.accounts.launch;
        l.status = STATUS_GRADUATED;
        l.graduated_at = now;
        l.pool = pool_key;
        l.total_fees = l
            .total_fees
            .checked_add(grad_fee)
            .ok_or(LaunchError::Overflow)?;
        emit!(Graduated {
            mint: mint_key,
            pool: pool_key,
            lp_mint,
            sol_to_pool,
            tokens_to_pool: LP_TOKENS,
            fee: grad_fee,
            raydium_fee,
            lp_burned: lp_amount,
            tokens_burned: rest,
            reserve_leftover: leftover,
        });
        Ok(())
    }
}

/// Saldo di un conto SPL Token (classico), letto dai dati grezzi.
fn token_amount(acc: &AccountInfo) -> Result<u64> {
    require_keys_eq!(*acc.owner, token::ID, LaunchError::InvalidPoolAccount);
    let data = acc.try_borrow_data()?;
    let bytes = data.get(64..72).ok_or(LaunchError::InvalidPoolAccount)?;
    Ok(u64::from_le_bytes(
        bytes
            .try_into()
            .map_err(|_| LaunchError::InvalidPoolAccount)?,
    ))
}

fn sol_transfer<'info>(
    system: &Program<'info, System>,
    from: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    amount: u64,
    seeds: Option<&[&[u8]]>,
) -> Result<()> {
    let accounts = SolTransfer {
        from: from.clone(),
        to: to.clone(),
    };
    match seeds {
        Some(s) => system_program::transfer(
            CpiContext::new_with_signer(system.key(), accounts, &[s]),
            amount,
        ),
        None => system_program::transfer(CpiContext::new(system.key(), accounts), amount),
    }
}

/// I10: la custodia copre sempre SOL raccolti e token dovuti.
fn assert_custody(l: &Launch, signer: &AccountInfo, vault: &TokenAccount) -> Result<()> {
    let min = Rent::get()?.minimum_balance(0);
    let need_sol = min.checked_add(l.real_sol).ok_or(LaunchError::Overflow)?;
    require!(
        signer.lamports() >= need_sol,
        LaunchError::InvariantViolated
    );
    let need_tok = l
        .real_token
        .checked_add(LP_TOKENS)
        .ok_or(LaunchError::Overflow)?;
    require!(vault.amount >= need_tok, LaunchError::InvariantViolated);
    Ok(())
}

#[derive(Accounts)]
pub struct CreateLaunch<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        seeds = [RECORD_SEED, mint.key().as_ref()],
        bump = record.bump,
        seeds::program = jar_factory::ID,
        has_one = mint,
        constraint = record.creator == creator.key() @ LaunchError::NotCreator,
    )]
    pub record: Box<Account<'info, TokenRecord>>,
    #[account(
        init,
        payer = creator,
        space = 8 + Launch::INIT_SPACE,
        seeds = [LAUNCH_SEED, mint.key().as_ref()],
        bump,
    )]
    pub launch: Box<Account<'info, Launch>>,
    /// CHECK: PDA di sistema senza dati (SOL della curva e autorità del conto token).
    #[account(mut, seeds = [SIGNER_SEED, mint.key().as_ref()], bump)]
    pub launch_signer: UncheckedAccount<'info>,
    #[account(
        associated_token::mint = mint,
        associated_token::authority = launch_signer,
        associated_token::token_program = token_program,
    )]
    pub curve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_LAUNCHPAD]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    pub token_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Buy<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(
        mut,
        seeds = [LAUNCH_SEED, mint.key().as_ref()],
        bump = launch.bump,
        has_one = mint,
    )]
    pub launch: Box<Account<'info, Launch>>,
    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    /// CHECK: PDA di sistema del lancio.
    #[account(mut, seeds = [SIGNER_SEED, mint.key().as_ref()], bump = launch.signer_bump)]
    pub launch_signer: UncheckedAccount<'info>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = launch_signer,
        associated_token::token_program = token_program,
    )]
    pub curve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::token_program = token_program)]
    pub destination: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, seeds::program = jar_governance::ID)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: vincolato a `config.fee_receiver`; riceve solo lamport.
    #[account(mut, address = config.fee_receiver)]
    pub fee_receiver: UncheckedAccount<'info>,
    /// Tesoro del buyback JAR: PDA di sistema di `jar_tax_engine`; riceve solo lamport.
    #[account(mut, seeds = [SOL_TREASURY_SEED], bump, seeds::program = TAX_ENGINE_ID)]
    pub buyback_treasury: SystemAccount<'info>,
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_LAUNCHPAD]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Sell<'info> {
    #[account(mut)]
    pub seller: Signer<'info>,
    #[account(
        mut,
        seeds = [LAUNCH_SEED, mint.key().as_ref()],
        bump = launch.bump,
        has_one = mint,
    )]
    pub launch: Box<Account<'info, Launch>>,
    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    /// CHECK: PDA di sistema del lancio.
    #[account(mut, seeds = [SIGNER_SEED, mint.key().as_ref()], bump = launch.signer_bump)]
    pub launch_signer: UncheckedAccount<'info>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = launch_signer,
        associated_token::token_program = token_program,
    )]
    pub curve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        mut,
        token::mint = mint,
        token::authority = seller,
        token::token_program = token_program,
    )]
    pub source: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, seeds::program = jar_governance::ID)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: vincolato a `config.fee_receiver`; riceve solo lamport.
    #[account(mut, address = config.fee_receiver)]
    pub fee_receiver: UncheckedAccount<'info>,
    /// Tesoro del buyback JAR: PDA di sistema di `jar_tax_engine`; riceve solo lamport.
    #[account(mut, seeds = [SOL_TREASURY_SEED], bump, seeds::program = TAX_ENGINE_ID)]
    pub buyback_treasury: SystemAccount<'info>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Graduate<'info> {
    /// Chiunque: paga solo la transazione, non sceglie nulla.
    pub caller: Signer<'info>,
    #[account(
        mut,
        seeds = [LAUNCH_SEED, mint.key().as_ref()],
        bump = launch.bump,
        has_one = mint,
    )]
    pub launch: Box<Account<'info, Launch>>,
    #[account(mut, mint::token_program = token_2022_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    /// CHECK: PDA di sistema del lancio (creatore del pool su Raydium).
    #[account(mut, seeds = [SIGNER_SEED, mint.key().as_ref()], bump = launch.signer_bump)]
    pub launch_signer: UncheckedAccount<'info>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = launch_signer,
        associated_token::token_program = token_2022_program,
    )]
    pub curve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, seeds::program = jar_governance::ID)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: vincolato a `config.fee_receiver`; riceve solo lamport.
    #[account(mut, address = config.fee_receiver)]
    pub fee_receiver: UncheckedAccount<'info>,
    /// Tesoro del buyback JAR: PDA di sistema di `jar_tax_engine`; riceve solo lamport.
    #[account(mut, seeds = [SOL_TREASURY_SEED], bump, seeds::program = TAX_ENGINE_ID)]
    pub buyback_treasury: SystemAccount<'info>,
    /// CHECK: mint WSOL.
    #[account(address = NATIVE_MINT)]
    pub wsol_mint: UncheckedAccount<'info>,
    /// CHECK: ATA WSOL della PDA del lancio, indirizzo verificato nell'istruzione.
    #[account(mut)]
    pub wsol_account: UncheckedAccount<'info>,
    /// CHECK: programma Raydium CPMM.
    #[account(address = CPMM_PROGRAM, executable)]
    pub cpmm_program: UncheckedAccount<'info>,
    /// CHECK: AmmConfig fissato nel codice e posseduto da Raydium.
    #[account(address = AMM_CONFIG, owner = CPMM_PROGRAM)]
    pub amm_config: UncheckedAccount<'info>,
    /// CHECK: autorità di Raydium, verificata da Raydium.
    pub cpmm_authority: UncheckedAccount<'info>,
    /// CHECK: indirizzo del pool: PDA di questo programma, creato da Raydium.
    #[account(mut, seeds = [POOL_SEED, mint.key().as_ref()], bump)]
    pub pool_state: UncheckedAccount<'info>,
    /// CHECK: mint LP, indirizzo verificato nell'istruzione e da Raydium.
    #[account(mut)]
    pub lp_mint: UncheckedAccount<'info>,
    /// CHECK: ATA LP della PDA del lancio, verificato nell'istruzione e creato da Raydium.
    #[account(mut)]
    pub creator_lp: UncheckedAccount<'info>,
    /// CHECK: vault del pool, verificati da Raydium (seed sul pool e sul mint).
    #[account(mut)]
    pub token_0_vault: UncheckedAccount<'info>,
    /// CHECK: come sopra.
    #[account(mut)]
    pub token_1_vault: UncheckedAccount<'info>,
    /// CHECK: conto di Raydium per il costo di creazione.
    #[account(mut, address = CREATE_POOL_FEE)]
    pub create_pool_fee: UncheckedAccount<'info>,
    /// CHECK: osservazioni del pool, verificate da Raydium.
    #[account(mut)]
    pub observation: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
    /// Sysvar Rent richiesto da Raydium.
    pub rent: Sysvar<'info, Rent>,
}
