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
//! - le ricompense ai detentori si pagano per periodi (ADR 0008): la radice di Merkle la
//!   pubblica solo il pubblicatore registrato nella governance, entro la quota ricompense;
//!   la soglia dei guardian può annullarla per 24 h; poi ognuno riscuote con la prova.
//!
//! Stato delle quote: burn, creatore e ricompense sono operativi; JAR e liquidità sono
//! accumulate on-chain in contatori verificabili e verranno usate da buyback (pool di
//! JAR) e auto-liquidità (Fase 3).

use anchor_lang::prelude::*;
use anchor_spl::token_2022::{self, BurnChecked, Token2022, TransferChecked};
use anchor_spl::token_2022_extensions::{
    harvest_withheld_tokens_to_mint, withdraw_withheld_tokens_from_accounts,
    withdraw_withheld_tokens_from_mint, HarvestWithheldTokensToMint,
    WithdrawWithheldTokensFromAccounts, WithdrawWithheldTokensFromMint,
};
use anchor_spl::token_interface::{Mint, TokenAccount};
use jar_common::merkle;
use jar_common::token_params::{split_tax, Split};
use jar_factory::state::{TokenRecord, RECORD_SEED};
use jar_governance::state::{Config, CONFIG_SEED};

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
        t.last_epoch_end_ts = r.created_at;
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

    /// Il pubblicatore registrato nella governance pubblica la radice di un periodo
    /// `[fine del precedente, period_end_ts]`. Il totale viene tolto subito dalla quota
    /// ricompense del token (verificato on-chain). I claim si aprono dopo 24 h.
    pub fn publish_reward_epoch(
        ctx: Context<PublishRewardEpoch>,
        args: PublishEpochArgs,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let t = &mut ctx.accounts.tax_state;
        require_eq!(args.epoch, t.next_epoch, TaxError::WrongEpoch);
        require!(
            now >= t.last_claim_start_ts,
            TaxError::PreviousEpochInWindow
        );
        let start = t.last_epoch_end_ts;
        require!(
            args.period_end_ts <= now
                && args
                    .period_end_ts
                    .checked_sub(start)
                    .ok_or(TaxError::Overflow)?
                    >= MIN_EPOCH_SECS,
            TaxError::InvalidPeriod
        );
        require!(args.total > 0, TaxError::ZeroAmount);
        require!(args.total <= t.rewards_pending, TaxError::ExceedsRewards);
        t.rewards_pending -= args.total;
        t.rewards_reserved = t
            .rewards_reserved
            .checked_add(args.total)
            .ok_or(TaxError::Overflow)?;
        t.next_epoch = t.next_epoch.checked_add(1).ok_or(TaxError::Overflow)?;
        t.last_epoch_end_ts = args.period_end_ts;
        let claim_start = now
            .checked_add(CHALLENGE_WINDOW_SECS)
            .ok_or(TaxError::Overflow)?;
        let claim_end = claim_start
            .checked_add(CLAIM_PERIOD_SECS)
            .ok_or(TaxError::Overflow)?;
        t.last_claim_start_ts = claim_start;

        let e = &mut ctx.accounts.epoch;
        e.mint = t.mint;
        e.epoch = args.epoch;
        e.root = args.root;
        e.data_hash = args.data_hash;
        e.period_start_ts = start;
        e.period_end_ts = args.period_end_ts;
        e.total = args.total;
        e.claimed = 0;
        e.claims = 0;
        e.published_at = now;
        e.claim_start_ts = claim_start;
        e.claim_end_ts = claim_end;
        e.status = EPOCH_ACTIVE;
        e.publisher = ctx.accounts.publisher.key();
        e.bump = ctx.bumps.epoch;
        assert_solvent(&ctx.accounts.engine_vault, t)?;
        emit!(RewardEpochPublished {
            mint: e.mint,
            epoch: e.epoch,
            root: e.root,
            data_hash: e.data_hash,
            period_start_ts: start,
            period_end_ts: e.period_end_ts,
            total: e.total,
            claim_start_ts: claim_start,
            claim_end_ts: claim_end,
            publisher: e.publisher,
        });
        Ok(())
    }

    /// La soglia dei guardian annulla una radice durante la finestra di contestazione.
    /// Non sposta token: il totale torna nella quota ricompense e il periodo potrà essere
    /// ripubblicato. `remaining_accounts`: i guardian firmatari.
    pub fn cancel_reward_epoch<'info>(ctx: Context<'info, CancelRewardEpoch<'info>>) -> Result<()> {
        let guardians = ctx
            .accounts
            .config
            .count_guardian_signers(ctx.remaining_accounts)?;
        let now = Clock::get()?.unix_timestamp;
        let e = &mut ctx.accounts.epoch;
        require!(e.status == EPOCH_ACTIVE, TaxError::EpochNotActive);
        require!(now < e.claim_start_ts, TaxError::ChallengeWindowOver);
        e.status = EPOCH_CANCELLED;
        let t = &mut ctx.accounts.tax_state;
        t.rewards_reserved = t
            .rewards_reserved
            .checked_sub(e.total)
            .ok_or(TaxError::Overflow)?;
        t.rewards_pending = t
            .rewards_pending
            .checked_add(e.total)
            .ok_or(TaxError::Overflow)?;
        // È per forza l'ultimo periodo (non se ne pubblica un altro durante la finestra):
        // il prossimo ricoprirà lo stesso intervallo.
        t.last_epoch_end_ts = e.period_start_ts;
        t.last_claim_start_ts = now;
        emit!(RewardEpochCancelled {
            mint: e.mint,
            epoch: e.epoch,
            returned: e.total,
            guardians,
        });
        Ok(())
    }

    /// Il wallet della riga `index` riscuote `amount` con la prova di Merkle, verso un
    /// conto del token a sua scelta, senza pagare la tassa. Una sola volta per riga.
    pub fn claim_reward(
        ctx: Context<ClaimReward>,
        index: u64,
        amount: u64,
        proof: Vec<[u8; 32]>,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let e = &ctx.accounts.epoch;
        require!(e.status == EPOCH_ACTIVE, TaxError::EpochNotActive);
        require!(now >= e.claim_start_ts, TaxError::ClaimNotOpen);
        require!(now < e.claim_end_ts, TaxError::ClaimClosed);
        require!(amount > 0, TaxError::ZeroAmount);
        let leaf = merkle::leaf(
            &e.mint.to_bytes(),
            e.epoch,
            index,
            &ctx.accounts.claimant.key().to_bytes(),
            amount,
        );
        require!(
            merkle::verify(&proof, &e.root, &leaf),
            TaxError::InvalidProof
        );

        let e = &mut ctx.accounts.epoch;
        e.claimed = e.claimed.checked_add(amount).ok_or(TaxError::Overflow)?;
        require!(e.claimed <= e.total, TaxError::EpochOverClaimed);
        e.claims = e.claims.checked_add(1).ok_or(TaxError::Overflow)?;
        let t = &mut ctx.accounts.tax_state;
        t.rewards_reserved = t
            .rewards_reserved
            .checked_sub(amount)
            .ok_or(TaxError::Overflow)?;
        t.total_rewards_claimed = t
            .total_rewards_claimed
            .checked_add(amount)
            .ok_or(TaxError::Overflow)?;
        let r = &mut ctx.accounts.receipt;
        r.epoch = e.key();
        r.index = index;
        r.claimant = ctx.accounts.claimant.key();
        r.amount = amount;
        r.bump = ctx.bumps.receipt;

        // Senza tassa: harvest preventivo della destinazione (T23), trasferimento e
        // recupero della tassa appena trattenuta, tutto qui.
        let token_program = ctx.accounts.token_program.to_account_info();
        let mint = ctx.accounts.mint.to_account_info();
        let dest = ctx.accounts.destination.to_account_info();
        let authority = ctx.accounts.withheld_authority.to_account_info();
        harvest_withheld_tokens_to_mint(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                HarvestWithheldTokensToMint {
                    token_program_id: token_program.clone(),
                    mint: mint.clone(),
                },
            ),
            vec![dest.clone()],
        )?;
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &[ctx.bumps.withheld_authority]];
        token_2022::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.engine_vault.to_account_info(),
                    mint: mint.clone(),
                    to: dest.clone(),
                    authority: authority.clone(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
        withdraw_withheld_tokens_from_accounts(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                WithdrawWithheldTokensFromAccounts {
                    token_program_id: token_program,
                    mint,
                    destination: dest.clone(),
                    authority,
                },
                &[seeds],
            ),
            vec![dest],
        )?;
        ctx.accounts.engine_vault.reload()?;
        assert_solvent(&ctx.accounts.engine_vault, &ctx.accounts.tax_state)?;
        emit!(RewardClaimed {
            mint: ctx.accounts.mint.key(),
            epoch: ctx.accounts.epoch.epoch,
            index,
            claimant: ctx.accounts.claimant.key(),
            destination: ctx.accounts.destination.key(),
            amount,
        });
        Ok(())
    }

    /// Finito il periodo di claim (permissionless), le quote non riscosse tornano nella
    /// quota ricompense per i periodi successivi.
    pub fn close_reward_epoch(ctx: Context<CloseRewardEpoch>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let e = &mut ctx.accounts.epoch;
        require!(e.status == EPOCH_ACTIVE, TaxError::EpochNotActive);
        require!(now >= e.claim_end_ts, TaxError::ClaimPeriodNotOver);
        e.status = EPOCH_CLOSED;
        let returned = e.total.checked_sub(e.claimed).ok_or(TaxError::Overflow)?;
        let t = &mut ctx.accounts.tax_state;
        t.rewards_reserved = t
            .rewards_reserved
            .checked_sub(returned)
            .ok_or(TaxError::Overflow)?;
        t.rewards_pending = t
            .rewards_pending
            .checked_add(returned)
            .ok_or(TaxError::Overflow)?;
        emit!(RewardEpochClosed {
            mint: e.mint,
            epoch: e.epoch,
            claimed: e.claimed,
            returned,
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

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct PublishEpochArgs {
    pub epoch: u64,
    pub root: [u8; 32],
    pub data_hash: [u8; 32],
    pub period_end_ts: i64,
    pub total: u64,
}

#[derive(Accounts)]
#[instruction(args: PublishEpochArgs)]
pub struct PublishRewardEpoch<'info> {
    #[account(mut)]
    pub publisher: Signer<'info>,
    /// Configurazione della governance: fissa chi è il pubblicatore.
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        seeds::program = jar_governance::ID,
        constraint = config.reward_publisher == publisher.key() @ TaxError::NotRewardPublisher,
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, tax_state.mint.as_ref()],
        bump = tax_state.bump,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init,
        payer = publisher,
        space = 8 + RewardEpoch::INIT_SPACE,
        seeds = [REWARD_EPOCH_SEED, tax_state.mint.as_ref(), &args.epoch.to_le_bytes()],
        bump,
    )]
    pub epoch: Box<Account<'info, RewardEpoch>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CancelRewardEpoch<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump, seeds::program = jar_governance::ID)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, tax_state.mint.as_ref()],
        bump = tax_state.bump,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    #[account(
        mut,
        seeds = [REWARD_EPOCH_SEED, tax_state.mint.as_ref(), &epoch.epoch.to_le_bytes()],
        bump = epoch.bump,
        constraint = epoch.mint == tax_state.mint @ TaxError::NotJarMint,
    )]
    pub epoch: Box<Account<'info, RewardEpoch>>,
}

#[derive(Accounts)]
#[instruction(index: u64)]
pub struct ClaimReward<'info> {
    #[account(mut)]
    pub claimant: Signer<'info>,
    #[account(mut, mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    #[account(
        mut,
        seeds = [REWARD_EPOCH_SEED, mint.key().as_ref(), &epoch.epoch.to_le_bytes()],
        bump = epoch.bump,
        has_one = mint,
    )]
    pub epoch: Box<Account<'info, RewardEpoch>>,
    /// T21: esiste una volta sola per riga; un secondo claim fallisce all'`init`.
    #[account(
        init,
        payer = claimant,
        space = 8 + ClaimReceipt::INIT_SPACE,
        seeds = [CLAIM_SEED, epoch.key().as_ref(), &index.to_le_bytes()],
        bump,
    )]
    pub receipt: Box<Account<'info, ClaimReceipt>>,
    /// CHECK: PDA senza dati.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::token_program = token_program)]
    pub destination: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CloseRewardEpoch<'info> {
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, tax_state.mint.as_ref()],
        bump = tax_state.bump,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    #[account(
        mut,
        seeds = [REWARD_EPOCH_SEED, tax_state.mint.as_ref(), &epoch.epoch.to_le_bytes()],
        bump = epoch.bump,
        constraint = epoch.mint == tax_state.mint @ TaxError::NotJarMint,
    )]
    pub epoch: Box<Account<'info, RewardEpoch>>,
}
