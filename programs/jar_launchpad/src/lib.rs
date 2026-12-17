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
//! - commissioni del protocollo in SOL, costanti e dichiarate: 1% su acquisti e vendite
//!   (`CURVE_FEE_BPS`), 1,5% alla graduation, verso `Config.fee_receiver`;
//! - la tassa del token (Token-2022) si applica anche sulla curva: chi compra riceve i
//!   token al netto della tassa; chi vende viene pagato su quanto la curva riceve (T9);
//! - la pausa dei guardian blocca nuovi lanci e acquisti, mai le vendite (I7).

use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer as SolTransfer};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_2022::{self, Token2022, TransferChecked};
use anchor_spl::token_interface::{Mint, TokenAccount};
use jar_common::constants::MODULE_LAUNCHPAD;
use jar_common::curve::{fee, Curve, CURVE_FEE_BPS, LAUNCH_DECIMALS, LAUNCH_SUPPLY, LP_TOKENS};
use jar_common::mint_policy::{check_mint, MintUse};
use jar_factory::state::{TokenRecord, RECORD_SEED};
use jar_governance::state::{Config, PauseState, CONFIG_SEED, PAUSE_SEED};

pub mod error;
pub mod events;
pub mod state;

use error::LaunchError;
use events::*;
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
        let gross_fee = fee(sol_in, CURVE_FEE_BPS);
        let net = sol_in.checked_sub(gross_fee).ok_or(LaunchError::Overflow)?;
        let mut c = ctx.accounts.launch.curve();
        let (tokens, used) = c.quote_buy(net).map_err(LaunchError::from)?;
        require!(tokens >= min_tokens_out, LaunchError::Slippage);
        let fee_paid = fee(used, CURVE_FEE_BPS);
        c.apply_buy(tokens, used).map_err(LaunchError::from)?;

        let buyer = ctx.accounts.buyer.to_account_info();
        sol_transfer(
            &ctx.accounts.system_program,
            &buyer,
            &ctx.accounts.launch_signer,
            used,
            None,
        )?;
        if fee_paid > 0 {
            sol_transfer(
                &ctx.accounts.system_program,
                &buyer,
                &ctx.accounts.fee_receiver,
                fee_paid,
                None,
            )?;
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
            virtual_sol: c.virtual_sol,
            virtual_token: c.virtual_token,
            real_sol: c.real_sol,
            real_token: c.real_token,
        });
        Ok(())
    }

    /// Vende `tokens_in` token per almeno `min_sol_out` lamport netti. La curva paga in
    /// base ai token che riceve davvero (al netto della tassa del token). **Non legge la
    /// pausa** (I7).
    pub fn sell(ctx: Context<Sell>, tokens_in: u64, min_sol_out: u64) -> Result<()> {
        require!(
            ctx.accounts.launch.status == STATUS_ACTIVE,
            LaunchError::NotActive
        );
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
        if fee_paid > 0 {
            sol_transfer(
                &ctx.accounts.system_program,
                &from,
                &ctx.accounts.fee_receiver,
                fee_paid,
                Some(seeds),
            )?;
        }

        let l = &mut ctx.accounts.launch;
        l.set_curve(&c);
        l.total_fees = l
            .total_fees
            .checked_add(fee_paid)
            .ok_or(LaunchError::Overflow)?;
        l.trades = l.trades.checked_add(1).ok_or(LaunchError::Overflow)?;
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
            virtual_sol: c.virtual_sol,
            virtual_token: c.virtual_token,
            real_sol: c.real_sol,
            real_token: c.real_token,
        });
        Ok(())
    }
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
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}
