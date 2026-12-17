//! # jar_tax_engine
//!
//! Raccoglie e ripartisce le tasse dei token creati con `jar_factory`. Poteri limitati:
//! - la sua PDA `["withheld_authority"]` può **solo** prelevare le tasse già trattenute
//!   (Token-2022 non le permette di toccare i saldi dei detentori);
//! - `harvest` e `distribute` sono permissionless e la ripartizione è quella fissata alla
//!   creazione del token (immutabile, ADR 0005);
//! - la quota del creatore si ritira solo con la sua firma (pull);
//! - i rimborsi della tassa sui lock si possono chiedere solo con la firma della PDA di
//!   `jar_vault` (T24);
//! - nessun admin.
//!
//! Stato delle quote: burn e creatore sono operativi; JAR, ricompense e liquidità sono
//! accumulate on-chain in contatori verificabili e verranno usate da buyback (pool di
//! JAR), ricompense a snapshot (F2-3) e auto-liquidità (Fase 3).

use anchor_lang::prelude::*;
use anchor_spl::token_2022::{self, BurnChecked, Token2022, TransferChecked};
use anchor_spl::token_2022_extensions::{
    harvest_withheld_tokens_to_mint, withdraw_withheld_tokens_from_accounts,
    withdraw_withheld_tokens_from_mint, HarvestWithheldTokensToMint,
    WithdrawWithheldTokensFromAccounts, WithdrawWithheldTokensFromMint,
};
use anchor_spl::token_interface::{Mint, TokenAccount};
use jar_common::token_params::{split_tax, Split};
use jar_factory::state::{TokenRecord, RECORD_SEED};

pub mod error;
pub mod events;
pub mod state;

use error::TaxError;
use events::*;
use state::*;

declare_id!("9w92FXrSk7cE6hTmfJzaZxKLdQRXXgXGyf5SYan4VuPm");

/// Limite di account per `harvest` (T15).
pub const MAX_HARVEST_ACCOUNTS: usize = 25;

#[program]
pub mod jar_tax_engine {
    use super::*;

    /// Crea (permissionless) la contabilità delle tasse di un token JAR, copiando la
    /// ripartizione dal `TokenRecord` immutabile della factory.
    pub fn init_tax_state(ctx: Context<InitTaxState>) -> Result<()> {
        let r = &ctx.accounts.record;
        require_keys_eq!(
            r.withheld_authority,
            ctx.accounts.withheld_authority.key(),
            TaxError::NotJarMint
        );
        let t = &mut ctx.accounts.tax_state;
        t.mint = r.mint;
        t.creator = r.creator;
        t.engine_vault = ctx.accounts.engine_vault.key();
        t.tax_bps = r.tax_bps;
        t.burn_bps = r.split.burn_bps;
        t.rewards_bps = r.split.rewards_bps;
        t.creator_bps = r.split.creator_bps;
        t.liquidity_bps = r.split.liquidity_bps;
        t.bump = ctx.bumps.tax_state;
        emit!(TaxStateCreated {
            mint: t.mint,
            engine_vault: t.engine_vault,
            tax_bps: t.tax_bps,
        });
        Ok(())
    }

    /// Sposta nel mint le tasse trattenute sui conti passati in `remaining_accounts`.
    /// Permissionless (come in Token-2022); qui solo con un limite di account.
    pub fn harvest<'info>(ctx: Context<'info, Harvest<'info>>) -> Result<()> {
        let n = ctx.remaining_accounts.len();
        require!(
            n > 0 && n <= MAX_HARVEST_ACCOUNTS,
            TaxError::TooManyAccounts
        );
        for a in ctx.remaining_accounts {
            require_keys_eq!(*a.owner, token_2022::ID, TaxError::InvalidHarvestAccount);
        }
        harvest_withheld_tokens_to_mint(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                HarvestWithheldTokensToMint {
                    token_program_id: ctx.accounts.token_program.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                },
            ),
            ctx.remaining_accounts.to_vec(),
        )?;
        emit!(Harvested {
            mint: ctx.accounts.mint.key(),
            accounts: n as u8,
        });
        Ok(())
    }

    /// Preleva le tasse raccolte nel mint e le ripartisce (permissionless). Il burn
    /// avviene subito; le altre quote vanno nei secchi del `TaxState`.
    pub fn distribute(ctx: Context<Distribute>) -> Result<()> {
        let before = ctx.accounts.engine_vault.amount;
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &[ctx.bumps.withheld_authority]];
        withdraw_withheld_tokens_from_mint(CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            WithdrawWithheldTokensFromMint {
                token_program_id: ctx.accounts.token_program.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                destination: ctx.accounts.engine_vault.to_account_info(),
                authority: ctx.accounts.withheld_authority.to_account_info(),
            },
            &[seeds],
        ))?;
        ctx.accounts.engine_vault.reload()?;
        let amount = ctx
            .accounts
            .engine_vault
            .amount
            .checked_sub(before)
            .ok_or(TaxError::Overflow)?;
        require!(amount > 0, TaxError::NothingToDistribute);

        let t = &ctx.accounts.tax_state;
        let parts = split_tax(
            amount,
            t.tax_bps,
            &Split {
                burn_bps: t.burn_bps,
                rewards_bps: t.rewards_bps,
                creator_bps: t.creator_bps,
                liquidity_bps: t.liquidity_bps,
            },
        );
        require!(parts.total() == amount as u128, TaxError::InvariantViolated);

        if parts.burn > 0 {
            token_2022::burn_checked(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.key(),
                    BurnChecked {
                        mint: ctx.accounts.mint.to_account_info(),
                        from: ctx.accounts.engine_vault.to_account_info(),
                        authority: ctx.accounts.withheld_authority.to_account_info(),
                    },
                    &[seeds],
                ),
                parts.burn,
                ctx.accounts.mint.decimals,
            )?;
            ctx.accounts.engine_vault.reload()?;
        }

        let t = &mut ctx.accounts.tax_state;
        let add = |a: u64, b: u64| a.checked_add(b).ok_or(TaxError::Overflow);
        t.jar_pending = add(t.jar_pending, parts.jar)?;
        t.rewards_pending = add(t.rewards_pending, parts.rewards)?;
        t.creator_pending = add(t.creator_pending, parts.creator)?;
        t.liquidity_pending = add(t.liquidity_pending, parts.liquidity)?;
        t.total_collected = add(t.total_collected, amount)?;
        t.total_burned = add(t.total_burned, parts.burn)?;
        t.total_jar = add(t.total_jar, parts.jar)?;
        t.total_rewards = add(t.total_rewards, parts.rewards)?;
        t.total_creator = add(t.total_creator, parts.creator)?;
        t.total_liquidity = add(t.total_liquidity, parts.liquidity)?;
        t.distributions = add(t.distributions, 1)?;
        assert_solvent(&ctx.accounts.engine_vault, t)?;

        emit!(TaxDistributed {
            mint: t.mint,
            amount,
            jar: parts.jar,
            burn: parts.burn,
            rewards: parts.rewards,
            creator: parts.creator,
            liquidity: parts.liquidity,
        });
        Ok(())
    }

    /// Il creatore ritira la sua quota verso un conto a sua scelta. Il trasferimento paga
    /// la tassa del token (che rientra nel ciclo di raccolta).
    pub fn claim_creator(ctx: Context<ClaimCreator>) -> Result<()> {
        let amount = ctx.accounts.tax_state.creator_pending;
        require!(amount > 0, TaxError::NothingToClaim);
        let t = &mut ctx.accounts.tax_state;
        t.creator_pending = 0;
        t.total_creator_claimed = t
            .total_creator_claimed
            .checked_add(amount)
            .ok_or(TaxError::Overflow)?;
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &[ctx.bumps.withheld_authority]];
        token_2022::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.engine_vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: ctx.accounts.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.engine_vault.reload()?;
        assert_solvent(&ctx.accounts.engine_vault, &ctx.accounts.tax_state)?;
        emit!(CreatorClaimed {
            mint: ctx.accounts.mint.key(),
            creator: ctx.accounts.creator.key(),
            amount,
        });
        Ok(())
    }

    /// Restituisce a `account` la tassa trattenuta su di esso. Solo `jar_vault` può
    /// chiederlo (firma della sua PDA), subito dopo aver fatto l'harvest preventivo del
    /// conto e il trasferimento, nella stessa istruzione (ADR 0003, T23/T24).
    pub fn refund_withheld(ctx: Context<RefundWithheld>) -> Result<()> {
        let before = ctx.accounts.account.amount;
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &[ctx.bumps.withheld_authority]];
        let acc = ctx.accounts.account.to_account_info();
        withdraw_withheld_tokens_from_accounts(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                WithdrawWithheldTokensFromAccounts {
                    token_program_id: ctx.accounts.token_program.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    destination: acc.clone(),
                    authority: ctx.accounts.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            vec![acc],
        )?;
        ctx.accounts.account.reload()?;
        let amount = ctx.accounts.account.amount.saturating_sub(before);
        let t = &mut ctx.accounts.tax_state;
        t.total_refunded = t
            .total_refunded
            .checked_add(amount)
            .ok_or(TaxError::Overflow)?;
        emit!(FeeRefunded {
            mint: ctx.accounts.mint.key(),
            account: ctx.accounts.account.key(),
            amount,
        });
        Ok(())
    }

    /// Riceve da `jar_vault` la quota JAR dell'1% maturata sui lock. Il vault ha già fatto
    /// l'harvest preventivo di `engine_vault` e il trasferimento di `amount`; qui si
    /// recupera la tassa di quel trasferimento, così la riserva riceve l'importo pieno.
    pub fn receive_jar_sweep(ctx: Context<ReceiveJarSweep>, amount: u64) -> Result<()> {
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &[ctx.bumps.withheld_authority]];
        let acc = ctx.accounts.engine_vault.to_account_info();
        withdraw_withheld_tokens_from_accounts(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                WithdrawWithheldTokensFromAccounts {
                    token_program_id: ctx.accounts.token_program.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    destination: acc.clone(),
                    authority: ctx.accounts.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            vec![acc],
        )?;
        ctx.accounts.engine_vault.reload()?;
        let t = &mut ctx.accounts.tax_state;
        t.jar_pending = t
            .jar_pending
            .checked_add(amount)
            .ok_or(TaxError::Overflow)?;
        t.total_jar = t.total_jar.checked_add(amount).ok_or(TaxError::Overflow)?;
        // Il conto deve coprire tutte le quote, compresa quella appena accreditata.
        assert_solvent(&ctx.accounts.engine_vault, t)?;
        emit!(JarSweepReceived {
            mint: t.mint,
            amount,
            jar_pending: t.jar_pending,
        });
        Ok(())
    }
}

fn assert_solvent(vault: &TokenAccount, t: &TaxState) -> Result<()> {
    let need = t.buckets().ok_or(TaxError::Overflow)?;
    require!(vault.amount >= need, TaxError::InvariantViolated);
    Ok(())
}

#[derive(Accounts)]
pub struct InitTaxState<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        seeds = [RECORD_SEED, mint.key().as_ref()],
        bump = record.bump,
        seeds::program = jar_factory::ID,
    )]
    pub record: Account<'info, TokenRecord>,
    /// CHECK: PDA senza dati: autorità di raccolta delle tasse e del conto del motore.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + TaxState::INIT_SPACE,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump,
    )]
    pub tax_state: Account<'info, TaxState>,
    #[account(
        init,
        payer = payer,
        seeds = [ENGINE_VAULT_SEED, mint.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = withheld_authority,
        token::token_program = token_program,
    )]
    pub engine_vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Harvest<'info> {
    #[account(mut, mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct Distribute<'info> {
    #[account(mut, mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Account<'info, TaxState>,
    /// CHECK: PDA senza dati.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct ClaimCreator<'info> {
    pub creator: Signer<'info>,
    #[account(mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
        has_one = creator,
    )]
    pub tax_state: Account<'info, TaxState>,
    /// CHECK: PDA senza dati.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::token_program = token_program)]
    pub destination: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct RefundWithheld<'info> {
    /// T24: firma possibile solo a `jar_vault` (PDA di un altro programma).
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump,
        seeds::program = JAR_VAULT_ID,
    )]
    pub vault_authority: Signer<'info>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
    )]
    pub tax_state: Account<'info, TaxState>,
    /// CHECK: PDA senza dati.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut, token::mint = mint, token::token_program = token_program)]
    pub account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct ReceiveJarSweep<'info> {
    /// T24: firma possibile solo a `jar_vault`.
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump,
        seeds::program = JAR_VAULT_ID,
    )]
    pub vault_authority: Signer<'info>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Account<'info, TaxState>,
    /// CHECK: PDA senza dati.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Program<'info, Token2022>,
}
