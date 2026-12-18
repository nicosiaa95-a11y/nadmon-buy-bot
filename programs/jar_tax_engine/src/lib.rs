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
//! - l'auto-liquidità (ADR 0010) è permissionless: dopo la graduation porta il secchio
//!   liquidità nel pool Raydium del token, a lotti piccoli e distanziati, e brucia gli LP.
//!
//! - il buyback & burn JAR (ADR 0010) è permissionless: vende a lotti piccoli la quota JAR
//!   sul pool del token, compra JAR sul pool di JAR e lo brucia nella stessa istruzione.
//!   Il token JAR è quello fissato una sola volta nella governance; finché non c'è, la
//!   quota resta accumulata e nessuno la può toccare.
//!
//! Stato delle quote: tutte operative (burn, creatore, ricompense, liquidità, JAR).

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::solana_program::program::invoke_signed;
use anchor_lang::system_program;
use anchor_spl::associated_token::{self as ata, get_associated_token_address, AssociatedToken};
use anchor_spl::token::{self, Token};
use anchor_spl::token_2022::{self, BurnChecked, Token2022, TransferChecked};
use anchor_spl::token_2022_extensions::{
    harvest_withheld_tokens_to_mint, withdraw_withheld_tokens_from_accounts,
    withdraw_withheld_tokens_from_mint, HarvestWithheldTokensToMint,
    WithdrawWithheldTokensFromAccounts, WithdrawWithheldTokensFromMint,
};
use anchor_spl::token_interface::{Mint, TokenAccount};
use jar_common::constants::MODULE_TAX;
use jar_common::merkle;
use jar_common::token_params::{split_tax, Split};
use jar_factory::state::{TokenRecord, RECORD_SEED};
use jar_governance::state::{Config, PauseState, CONFIG_SEED, PAUSE_SEED};

pub mod cpmm;
pub mod error;
pub mod events;
pub mod state;

use cpmm::*;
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

    /// Chiude la ricevuta di un claim quando il periodo è chiuso (M2-04). Permissionless: la
    /// rent torna sempre a chi ha riscosso. Un periodo chiuso non riapre mai e il suo numero
    /// non si ripubblica, quindi senza ricevuta la riga resta comunque non riscuotibile.
    pub fn close_claim_receipt(ctx: Context<CloseClaimReceipt>) -> Result<()> {
        require!(
            ctx.accounts.epoch.status == EPOCH_CLOSED,
            TaxError::EpochNotClosed
        );
        let r = &ctx.accounts.receipt;
        emit!(ClaimReceiptClosed {
            epoch: r.epoch,
            index: r.index,
            claimant: r.claimant,
        });
        Ok(())
    }

    /// Auto-liquidità (permissionless, ADR 0010). Dopo la graduation del token sul
    /// launchpad: preleva dal secchio liquidità un lotto (al massimo lo 0,2% della riserva
    /// di token del pool), ne vende metà per SOL sul pool, deposita token e SOL nel pool e
    /// **brucia tutti gli LP ricevuti**. Chi chiama paga solo l'affitto temporaneo di due
    /// conti, che gli torna alla chiusura. Al massimo una volta ogni 15 minuti per token.
    pub fn add_liquidity(ctx: Context<AddLiquidity>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let a = &ctx.accounts;
        require!(!a.pause.is_paused(now), TaxError::Paused);
        let t = &a.tax_state;
        require!(
            t.last_liquidity_ts == 0
                || now
                    >= t.last_liquidity_ts
                        .saturating_add(MIN_LIQUIDITY_INTERVAL_SECS),
            TaxError::TooSoon
        );
        let pool = {
            let d = a.pool_state.try_borrow_data()?;
            PoolView::parse(&d).ok_or(TaxError::InvalidPoolAccount)?
        };
        require!(
            pool.swap_enabled() && pool.deposit_enabled(),
            TaxError::PoolDisabled
        );
        let mint_key = a.mint.key();
        let x_is_0 = pool.token_0_mint == mint_key;
        require!(
            (x_is_0 && pool.token_1_mint == NATIVE_MINT)
                || (!x_is_0 && pool.token_0_mint == NATIVE_MINT && pool.token_1_mint == mint_key),
            TaxError::InvalidPoolAccount
        );
        require_keys_eq!(
            a.token_0_vault.key(),
            pool.token_0_vault,
            TaxError::InvalidPoolAccount
        );
        require_keys_eq!(
            a.token_1_vault.key(),
            pool.token_1_vault,
            TaxError::InvalidPoolAccount
        );
        require_keys_eq!(a.lp_mint.key(), pool.lp_mint, TaxError::InvalidPoolAccount);
        require_keys_eq!(
            a.observation.key(),
            pool.observation,
            TaxError::InvalidPoolAccount
        );
        let auth_key = a.withheld_authority.key();
        require_keys_eq!(
            a.wsol_account.key(),
            get_associated_token_address(&auth_key, &NATIVE_MINT),
            TaxError::InvalidPoolAccount
        );
        require_keys_eq!(
            a.lp_account.key(),
            get_associated_token_address(&auth_key, &pool.lp_mint),
            TaxError::InvalidPoolAccount
        );
        let (x_vault, w_vault) = if x_is_0 {
            (&a.token_0_vault, &a.token_1_vault)
        } else {
            (&a.token_1_vault, &a.token_0_vault)
        };
        // Riserve della liquidità: saldi dei vault meno le commissioni accumulate nel pool.
        let reserves = |pool_info: &AccountInfo| -> Result<(u64, u64, u64)> {
            let p = {
                let d = pool_info.try_borrow_data()?;
                PoolView::parse(&d).ok_or(TaxError::InvalidPoolAccount)?
            };
            let (fx, fw) = if x_is_0 {
                (p.fees_0, p.fees_1)
            } else {
                (p.fees_1, p.fees_0)
            };
            let rx = token_amount(x_vault).ok_or(TaxError::InvalidPoolAccount)?;
            let rw = token_amount(w_vault).ok_or(TaxError::InvalidPoolAccount)?;
            Ok((
                rx.checked_sub(fx).ok_or(TaxError::InvalidPoolAccount)?,
                rw.checked_sub(fw).ok_or(TaxError::InvalidPoolAccount)?,
                p.lp_supply,
            ))
        };
        let (rx, rw, _) = reserves(&a.pool_state)?;

        // Lotto: piccolo rispetto al pool (anti-sandwich), mai oltre il secchio.
        let cap = (rx as u128 * MAX_LOT_BPS as u128 / 10_000) as u64;
        let lot = t.liquidity_pending.min(cap);
        let half = lot / 2;
        require!(half > 0, TaxError::NothingToAdd);
        let fee_rate = {
            let d = a.amm_config.try_borrow_data()?;
            trade_fee_rate(&d).ok_or(TaxError::InvalidPoolAccount)?
        };
        let expected = quote_out(half, t.tax_bps, fee_rate, rx, rw);
        let min_out = (expected as u128 * (10_000 - SWAP_TOLERANCE_BPS) as u128 / 10_000) as u64;
        require!(min_out > 0, TaxError::NothingToAdd);

        let bump = [ctx.bumps.withheld_authority];
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &bump];
        let vault_before = a.engine_vault.amount;

        // Conti temporanei della PDA: WSOL e LP (affitto pagato da chi chiama, restituito).
        for (acc, m) in [
            (&a.wsol_account, a.wsol_mint.to_account_info()),
            (&a.lp_account, a.lp_mint.to_account_info()),
        ] {
            ata::create_idempotent(CpiContext::new(
                a.associated_token_program.key(),
                ata::Create {
                    payer: a.caller.to_account_info(),
                    associated_token: acc.to_account_info(),
                    authority: a.withheld_authority.to_account_info(),
                    mint: m,
                    system_program: a.system_program.to_account_info(),
                    token_program: a.token_program.to_account_info(),
                },
            ))?;
        }

        // 1. Metà del lotto venduta per SOL sul pool del token.
        let (x_prog, w_prog) = (a.token_2022_program.key(), a.token_program.key());
        let swap = swap_ix(
            auth_key,
            a.cpmm_authority.key(),
            a.pool_state.key(),
            a.engine_vault.key(),
            a.wsol_account.key(),
            x_vault.key(),
            w_vault.key(),
            x_prog,
            w_prog,
            mint_key,
            NATIVE_MINT,
            a.observation.key(),
            half,
            min_out,
        );
        let infos = [
            a.withheld_authority.to_account_info(),
            a.cpmm_authority.to_account_info(),
            a.amm_config.to_account_info(),
            a.pool_state.to_account_info(),
            a.engine_vault.to_account_info(),
            a.wsol_account.to_account_info(),
            a.token_0_vault.to_account_info(),
            a.token_1_vault.to_account_info(),
            a.token_program.to_account_info(),
            a.token_2022_program.to_account_info(),
            a.mint.to_account_info(),
            a.wsol_mint.to_account_info(),
            a.observation.to_account_info(),
            a.lp_mint.to_account_info(),
            a.lp_account.to_account_info(),
            a.cpmm_program.to_account_info(),
        ];
        invoke_signed(&swap, &infos, &[seeds])?;

        // 2. Deposito: LP calcolati dal lato SOL (il più scarso), token entro il resto del
        //    lotto, al netto della tassa del token.
        let sol = token_amount(&a.wsol_account).ok_or(TaxError::InvalidPoolAccount)?;
        let (rx, rw, supply) = reserves(&a.pool_state)?;
        let supply = supply as u128;
        let x_left = lot - half;
        let x_net = x_left
            .saturating_sub(token_tax(x_left, t.tax_bps))
            .saturating_sub(1);
        let lp =
            (sol as u128 * supply / rw as u128).min(x_net as u128 * supply / rx as u128) as u64;
        require!(lp > 0, TaxError::NothingToAdd);
        let (max0, max1, acc0, acc1, m0, m1) = if x_is_0 {
            (
                x_left,
                sol,
                a.engine_vault.key(),
                a.wsol_account.key(),
                mint_key,
                NATIVE_MINT,
            )
        } else {
            (
                sol,
                x_left,
                a.wsol_account.key(),
                a.engine_vault.key(),
                NATIVE_MINT,
                mint_key,
            )
        };
        let mut data = IX_DEPOSIT.to_vec();
        data.extend_from_slice(&lp.to_le_bytes());
        data.extend_from_slice(&max0.to_le_bytes());
        data.extend_from_slice(&max1.to_le_bytes());
        let deposit = Instruction {
            program_id: CPMM_PROGRAM,
            accounts: vec![
                AccountMeta::new_readonly(auth_key, true),
                AccountMeta::new_readonly(a.cpmm_authority.key(), false),
                AccountMeta::new(a.pool_state.key(), false),
                AccountMeta::new(a.lp_account.key(), false),
                AccountMeta::new(acc0, false),
                AccountMeta::new(acc1, false),
                AccountMeta::new(a.token_0_vault.key(), false),
                AccountMeta::new(a.token_1_vault.key(), false),
                AccountMeta::new_readonly(a.token_program.key(), false),
                AccountMeta::new_readonly(a.token_2022_program.key(), false),
                AccountMeta::new_readonly(m0, false),
                AccountMeta::new_readonly(m1, false),
                AccountMeta::new(a.lp_mint.key(), false),
            ],
            data,
        };
        invoke_signed(&deposit, &infos, &[seeds])?;

        // 3. Tutti gli LP sul conto bruciati (anche quelli che qualcuno vi avesse mandato
        //    prima: una donazione non può bloccare l'istruzione); conti temporanei chiusi.
        let lp_got = token_amount(&a.lp_account).ok_or(TaxError::InvalidPoolAccount)?;
        require!(lp_got >= lp, TaxError::AmountMismatch);
        token::burn(
            CpiContext::new_with_signer(
                a.token_program.key(),
                token::Burn {
                    mint: a.lp_mint.to_account_info(),
                    from: a.lp_account.to_account_info(),
                    authority: a.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            lp_got,
        )?;
        for acc in [&a.lp_account, &a.wsol_account] {
            token::close_account(CpiContext::new_with_signer(
                a.token_program.key(),
                token::CloseAccount {
                    account: acc.to_account_info(),
                    destination: a.caller.to_account_info(),
                    authority: a.withheld_authority.to_account_info(),
                },
                &[seeds],
            ))?;
        }

        // 4. Contabilità: escono dal secchio solo i token usati davvero.
        ctx.accounts.engine_vault.reload()?;
        let used = vault_before
            .checked_sub(ctx.accounts.engine_vault.amount)
            .ok_or(TaxError::Overflow)?;
        require!(used <= lot, TaxError::InvariantViolated);
        let t = &mut ctx.accounts.tax_state;
        t.liquidity_pending = t
            .liquidity_pending
            .checked_sub(used)
            .ok_or(TaxError::Overflow)?;
        t.total_liquidity_added = t
            .total_liquidity_added
            .checked_add(used)
            .ok_or(TaxError::Overflow)?;
        t.total_lp_burned = t
            .total_lp_burned
            .checked_add(lp_got)
            .ok_or(TaxError::Overflow)?;
        t.last_liquidity_ts = now;
        assert_solvent(&ctx.accounts.engine_vault, t)?;
        emit!(LiquidityAdded {
            mint: mint_key,
            pool: ctx.accounts.pool_state.key(),
            tokens_used: used,
            tokens_swapped: half,
            sol_deposited: sol,
            lp_burned: lp_got,
        });
        Ok(())
    }

    /// Buyback & burn JAR (permissionless, ADR 0010) per un token graduato diverso da JAR:
    /// vende un lotto del secchio JAR per SOL sul pool del token e con quei SOL compra JAR
    /// sul pool di JAR, poi **brucia tutti i JAR comprati**. Lotto ≤ 0,2% delle riserve di
    /// entrambi i pool; al massimo una volta ogni 15 minuti per token.
    pub fn buyback_jar(ctx: Context<BuybackJar>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let a = &ctx.accounts;
        require!(!a.pause.is_paused(now), TaxError::Paused);
        let t = &a.tax_state;
        require!(
            t.last_buyback_ts == 0
                || now
                    >= t.last_buyback_ts
                        .saturating_add(MIN_LIQUIDITY_INTERVAL_SECS),
            TaxError::TooSoon
        );
        let mint_key = a.mint.key();
        let jar_key = a.jar_mint.key();
        let x = pool_side(
            &a.pool_state,
            &a.token_0_vault,
            &a.token_1_vault,
            &a.observation,
            &mint_key,
        )
        .ok_or(TaxError::InvalidPoolAccount)?;
        let j = pool_side(
            &a.jar_pool_state,
            &a.jar_vault_0,
            &a.jar_vault_1,
            &a.jar_observation,
            &jar_key,
        )
        .ok_or(TaxError::InvalidPoolAccount)?;
        require!(
            x.view.swap_enabled() && j.view.swap_enabled(),
            TaxError::PoolDisabled
        );
        let auth_key = a.withheld_authority.key();
        require_keys_eq!(
            a.wsol_account.key(),
            get_associated_token_address(&auth_key, &NATIVE_MINT),
            TaxError::InvalidPoolAccount
        );

        // Lotto: ≤ 0,2% della riserva di token del pool del token e, convertito in SOL,
        // ≤ 0,2% della riserva SOL del pool di JAR.
        let cap_x = (x.r_token as u128 * MAX_LOT_BPS as u128 / 10_000) as u64;
        let sol_cap_j = j.r_wsol as u128 * MAX_LOT_BPS as u128 / 10_000;
        let cap_j = u64::try_from(sol_cap_j * x.r_token as u128 / (x.r_wsol as u128).max(1))
            .unwrap_or(u64::MAX);
        let lot = t.jar_pending.min(cap_x).min(cap_j);
        require!(lot > 0, TaxError::NothingToBuyBack);
        let fee_rate = {
            let d = a.amm_config.try_borrow_data()?;
            trade_fee_rate(&d).ok_or(TaxError::InvalidPoolAccount)?
        };
        let keep = 10_000 - SWAP_TOLERANCE_BPS as u128;
        let min_sol = (quote_out(lot, t.tax_bps, fee_rate, x.r_token, x.r_wsol) as u128 * keep
            / 10_000) as u64;
        require!(min_sol > 0, TaxError::NothingToBuyBack);

        let bump = [ctx.bumps.withheld_authority];
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &bump];
        let vault_before = a.engine_vault.amount;
        let jar_before = a.jar_engine_vault.amount;

        ata::create_idempotent(CpiContext::new(
            a.associated_token_program.key(),
            ata::Create {
                payer: a.caller.to_account_info(),
                associated_token: a.wsol_account.to_account_info(),
                authority: a.withheld_authority.to_account_info(),
                mint: a.wsol_mint.to_account_info(),
                system_program: a.system_program.to_account_info(),
                token_program: a.token_program.to_account_info(),
            },
        ))?;
        let infos = [
            a.withheld_authority.to_account_info(),
            a.cpmm_authority.to_account_info(),
            a.amm_config.to_account_info(),
            a.pool_state.to_account_info(),
            a.token_0_vault.to_account_info(),
            a.token_1_vault.to_account_info(),
            a.observation.to_account_info(),
            a.jar_pool_state.to_account_info(),
            a.jar_vault_0.to_account_info(),
            a.jar_vault_1.to_account_info(),
            a.jar_observation.to_account_info(),
            a.engine_vault.to_account_info(),
            a.jar_engine_vault.to_account_info(),
            a.wsol_account.to_account_info(),
            a.mint.to_account_info(),
            a.jar_mint.to_account_info(),
            a.wsol_mint.to_account_info(),
            a.token_program.to_account_info(),
            a.token_2022_program.to_account_info(),
            a.cpmm_program.to_account_info(),
        ];
        let (t2022, tspl) = (a.token_2022_program.key(), a.token_program.key());

        // 1. Token → SOL sul pool del token.
        let (xv_in, xv_out) = if x.token_is_0 {
            (a.token_0_vault.key(), a.token_1_vault.key())
        } else {
            (a.token_1_vault.key(), a.token_0_vault.key())
        };
        let swap1 = swap_ix(
            auth_key,
            a.cpmm_authority.key(),
            a.pool_state.key(),
            a.engine_vault.key(),
            a.wsol_account.key(),
            xv_in,
            xv_out,
            t2022,
            tspl,
            mint_key,
            NATIVE_MINT,
            a.observation.key(),
            lot,
            min_sol,
        );
        invoke_signed(&swap1, &infos, &[seeds])?;
        let sol = token_amount(&a.wsol_account).ok_or(TaxError::InvalidPoolAccount)?;

        // 2. SOL → JAR sul pool di JAR, verso il conto del motore per JAR; poi burn.
        let j_out = quote_out(sol, 0, fee_rate, j.r_wsol, j.r_token);
        let j_tax = mint_transfer_fee(&a.jar_mint.to_account_info(), j_out)
            .ok_or(TaxError::InvalidPoolAccount)?;
        let min_jar = (j_out.saturating_sub(j_tax) as u128 * keep / 10_000) as u64;
        require!(min_jar > 0, TaxError::NothingToBuyBack);
        let (jv_in, jv_out) = if j.token_is_0 {
            (a.jar_vault_1.key(), a.jar_vault_0.key())
        } else {
            (a.jar_vault_0.key(), a.jar_vault_1.key())
        };
        let swap2 = swap_ix(
            auth_key,
            a.cpmm_authority.key(),
            a.jar_pool_state.key(),
            a.wsol_account.key(),
            a.jar_engine_vault.key(),
            jv_in,
            jv_out,
            tspl,
            t2022,
            NATIVE_MINT,
            jar_key,
            a.jar_observation.key(),
            sol,
            min_jar,
        );
        invoke_signed(&swap2, &infos, &[seeds])?;

        let mut jar_vault = a.jar_engine_vault.clone();
        jar_vault.reload()?;
        let bought = jar_vault
            .amount
            .checked_sub(jar_before)
            .ok_or(TaxError::Overflow)?;
        require!(bought > 0, TaxError::AmountMismatch);
        token_2022::burn_checked(
            CpiContext::new_with_signer(
                t2022,
                BurnChecked {
                    mint: a.jar_mint.to_account_info(),
                    from: a.jar_engine_vault.to_account_info(),
                    authority: a.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            bought,
            a.jar_mint.decimals,
        )?;
        token::close_account(CpiContext::new_with_signer(
            tspl,
            token::CloseAccount {
                account: a.wsol_account.to_account_info(),
                destination: a.caller.to_account_info(),
                authority: a.withheld_authority.to_account_info(),
            },
            &[seeds],
        ))?;

        // 3. Contabilità: esce dal secchio JAR solo quanto venduto.
        ctx.accounts.engine_vault.reload()?;
        let used = vault_before
            .checked_sub(ctx.accounts.engine_vault.amount)
            .ok_or(TaxError::Overflow)?;
        require!(used <= lot, TaxError::InvariantViolated);
        let t = &mut ctx.accounts.tax_state;
        t.jar_pending = t.jar_pending.checked_sub(used).ok_or(TaxError::Overflow)?;
        t.total_jar_sold = t
            .total_jar_sold
            .checked_add(used)
            .ok_or(TaxError::Overflow)?;
        t.total_jar_burned = t
            .total_jar_burned
            .checked_add(bought)
            .ok_or(TaxError::Overflow)?;
        t.last_buyback_ts = now;
        assert_solvent(&ctx.accounts.engine_vault, t)?;
        ctx.accounts.jar_engine_vault.reload()?;
        require!(
            ctx.accounts.jar_engine_vault.amount == jar_before,
            TaxError::InvariantViolated
        );
        emit!(JarBuybackBurned {
            mint: mint_key,
            jar_mint: jar_key,
            tokens_sold: used,
            sol,
            jar_burned: bought,
        });
        Ok(())
    }

    /// Quota JAR del token JAR stesso: si brucia direttamente, senza scambi
    /// (permissionless).
    pub fn burn_jar_share(ctx: Context<BurnJarShare>) -> Result<()> {
        let amount = ctx.accounts.tax_state.jar_pending;
        require!(amount > 0, TaxError::NothingToBuyBack);
        let bump = [ctx.bumps.withheld_authority];
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &bump];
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
            amount,
            ctx.accounts.mint.decimals,
        )?;
        ctx.accounts.engine_vault.reload()?;
        let t = &mut ctx.accounts.tax_state;
        t.jar_pending = 0;
        t.total_jar_burned = t
            .total_jar_burned
            .checked_add(amount)
            .ok_or(TaxError::Overflow)?;
        assert_solvent(&ctx.accounts.engine_vault, t)?;
        emit!(JarShareBurned {
            jar_mint: t.mint,
            amount,
        });
        Ok(())
    }

    /// Crea il tesoro SOL del buyback JAR e i suoi contatori (permissionless, una volta
    /// sola, ADR 0011). Chi chiama versa l'affitto minimo del tesoro, così da subito può
    /// ricevere anche commissioni piccole.
    pub fn init_sol_buyback(ctx: Context<InitSolBuyback>) -> Result<()> {
        let min = Rent::get()?.minimum_balance(0);
        let have = ctx.accounts.sol_treasury.lamports();
        if have < min {
            system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    system_program::Transfer {
                        from: ctx.accounts.payer.to_account_info(),
                        to: ctx.accounts.sol_treasury.to_account_info(),
                    },
                ),
                min - have,
            )?;
        }
        let b = &mut ctx.accounts.sol_buyback;
        b.last_buyback_ts = 0;
        b.total_sol_spent = 0;
        b.total_jar_burned = 0;
        b.buybacks = 0;
        b.bump = ctx.bumps.sol_buyback;
        b.treasury_bump = ctx.bumps.sol_treasury;
        Ok(())
    }

    /// Buyback & burn JAR con i SOL del tesoro (permissionless, ADR 0011): compra JAR sul
    /// pool di JAR con al massimo lo 0,2% della sua riserva SOL e **brucia tutti i JAR
    /// comprati**. Al massimo una volta ogni 15 minuti; si ferma con la pausa del modulo
    /// Tax Engine.
    pub fn buyback_jar_with_sol(ctx: Context<BuybackJarWithSol>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let a = &ctx.accounts;
        require!(!a.pause.is_paused(now), TaxError::Paused);
        let b = &a.sol_buyback;
        require!(
            b.last_buyback_ts == 0
                || now
                    >= b.last_buyback_ts
                        .saturating_add(MIN_LIQUIDITY_INTERVAL_SECS),
            TaxError::TooSoon
        );
        let jar_key = a.jar_mint.key();
        let j = pool_side(
            &a.jar_pool_state,
            &a.jar_vault_0,
            &a.jar_vault_1,
            &a.jar_observation,
            &jar_key,
        )
        .ok_or(TaxError::InvalidPoolAccount)?;
        require!(j.view.swap_enabled(), TaxError::PoolDisabled);
        let auth_key = a.withheld_authority.key();
        require_keys_eq!(
            a.wsol_account.key(),
            get_associated_token_address(&auth_key, &NATIVE_MINT),
            TaxError::InvalidPoolAccount
        );

        // Lotto: SOL sopra l'affitto (del tesoro e del conto WSOL temporaneo), al massimo lo
        // 0,2% della riserva SOL del pool di JAR.
        let treasury = a.sol_treasury.to_account_info();
        let rent = Rent::get()?;
        let rent_min = rent.minimum_balance(0);
        let wsol_rent = rent.minimum_balance(165);
        let available = treasury
            .lamports()
            .saturating_sub(rent_min)
            .saturating_sub(wsol_rent);
        let cap = (j.r_wsol as u128 * MAX_LOT_BPS as u128 / 10_000) as u64;
        let lot = available.min(cap);
        require!(lot > 0, TaxError::NothingInTreasury);

        let bump = [ctx.bumps.withheld_authority];
        let seeds: &[&[u8]] = &[WITHHELD_AUTHORITY_SEED, &bump];
        let jar_before = a.jar_engine_vault.amount;
        // SOL dal tesoro all'indirizzo del conto WSOL (firma la PDA del tesoro); l'affitto
        // del conto viene dal tesoro e ci torna alla chiusura.
        let moved = lot.checked_add(wsol_rent).ok_or(TaxError::Overflow)?;
        let tb = [a.sol_buyback.treasury_bump];
        let treasury_seeds: &[&[u8]] = &[SOL_TREASURY_SEED, &tb];
        system_program::transfer(
            CpiContext::new_with_signer(
                a.system_program.key(),
                system_program::Transfer {
                    from: treasury.clone(),
                    to: a.wsol_account.to_account_info(),
                },
                &[treasury_seeds],
            ),
            moved,
        )?;
        ata::create_idempotent(CpiContext::new(
            a.associated_token_program.key(),
            ata::Create {
                payer: a.caller.to_account_info(),
                associated_token: a.wsol_account.to_account_info(),
                authority: a.withheld_authority.to_account_info(),
                mint: a.wsol_mint.to_account_info(),
                system_program: a.system_program.to_account_info(),
                token_program: a.token_program.to_account_info(),
            },
        ))?;
        token::sync_native(CpiContext::new(
            a.token_program.key(),
            token::SyncNative {
                account: a.wsol_account.to_account_info(),
            },
        ))?;
        let sol = token_amount(&a.wsol_account).ok_or(TaxError::InvalidPoolAccount)?;

        let fee_rate = {
            let d = a.amm_config.try_borrow_data()?;
            trade_fee_rate(&d).ok_or(TaxError::InvalidPoolAccount)?
        };
        let keep = 10_000 - SWAP_TOLERANCE_BPS as u128;
        let j_out = quote_out(sol, 0, fee_rate, j.r_wsol, j.r_token);
        let j_tax = mint_transfer_fee(&a.jar_mint.to_account_info(), j_out)
            .ok_or(TaxError::InvalidPoolAccount)?;
        let min_jar = (j_out.saturating_sub(j_tax) as u128 * keep / 10_000) as u64;
        require!(min_jar > 0, TaxError::NothingInTreasury);
        let (jv_in, jv_out) = if j.token_is_0 {
            (a.jar_vault_1.key(), a.jar_vault_0.key())
        } else {
            (a.jar_vault_0.key(), a.jar_vault_1.key())
        };
        let (t2022, tspl) = (a.token_2022_program.key(), a.token_program.key());
        let swap = swap_ix(
            auth_key,
            a.cpmm_authority.key(),
            a.jar_pool_state.key(),
            a.wsol_account.key(),
            a.jar_engine_vault.key(),
            jv_in,
            jv_out,
            tspl,
            t2022,
            NATIVE_MINT,
            jar_key,
            a.jar_observation.key(),
            sol,
            min_jar,
        );
        let infos = [
            a.withheld_authority.to_account_info(),
            a.cpmm_authority.to_account_info(),
            a.amm_config.to_account_info(),
            a.jar_pool_state.to_account_info(),
            a.jar_vault_0.to_account_info(),
            a.jar_vault_1.to_account_info(),
            a.jar_observation.to_account_info(),
            a.jar_engine_vault.to_account_info(),
            a.wsol_account.to_account_info(),
            a.jar_mint.to_account_info(),
            a.wsol_mint.to_account_info(),
            a.token_program.to_account_info(),
            a.token_2022_program.to_account_info(),
            a.cpmm_program.to_account_info(),
        ];
        invoke_signed(&swap, &infos, &[seeds])?;

        let mut jar_vault = a.jar_engine_vault.clone();
        jar_vault.reload()?;
        let bought = jar_vault
            .amount
            .checked_sub(jar_before)
            .ok_or(TaxError::Overflow)?;
        require!(bought > 0, TaxError::AmountMismatch);
        token_2022::burn_checked(
            CpiContext::new_with_signer(
                t2022,
                BurnChecked {
                    mint: a.jar_mint.to_account_info(),
                    from: a.jar_engine_vault.to_account_info(),
                    authority: a.withheld_authority.to_account_info(),
                },
                &[seeds],
            ),
            bought,
            a.jar_mint.decimals,
        )?;
        token::close_account(CpiContext::new_with_signer(
            tspl,
            token::CloseAccount {
                account: a.wsol_account.to_account_info(),
                destination: a.sol_treasury.to_account_info(),
                authority: a.withheld_authority.to_account_info(),
            },
            &[seeds],
        ))?;

        // Il tesoro resta esente da affitto; il conto JAR del motore torna com'era.
        require!(
            ctx.accounts.sol_treasury.lamports() >= rent_min,
            TaxError::InvariantViolated
        );
        ctx.accounts.jar_engine_vault.reload()?;
        require!(
            ctx.accounts.jar_engine_vault.amount == jar_before,
            TaxError::InvariantViolated
        );
        let b = &mut ctx.accounts.sol_buyback;
        b.last_buyback_ts = now;
        b.total_sol_spent = b
            .total_sol_spent
            .checked_add(lot)
            .ok_or(TaxError::Overflow)?;
        b.total_jar_burned = b
            .total_jar_burned
            .checked_add(bought)
            .ok_or(TaxError::Overflow)?;
        b.buybacks = b.buybacks.checked_add(1).ok_or(TaxError::Overflow)?;
        emit!(SolBuybackBurned {
            jar_mint: jar_key,
            sol: lot,
            jar_burned: bought,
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

#[derive(Accounts)]
pub struct CloseClaimReceipt<'info> {
    #[account(
        seeds = [REWARD_EPOCH_SEED, epoch.mint.as_ref(), &epoch.epoch.to_le_bytes()],
        bump = epoch.bump,
    )]
    pub epoch: Box<Account<'info, RewardEpoch>>,
    #[account(
        mut,
        seeds = [CLAIM_SEED, epoch.key().as_ref(), &receipt.index.to_le_bytes()],
        bump = receipt.bump,
        constraint = receipt.epoch == epoch.key() @ TaxError::EpochNotActive,
        close = claimant,
    )]
    pub receipt: Box<Account<'info, ClaimReceipt>>,
    /// CHECK: riceve la rent; deve essere chi ha riscosso (e pagato la ricevuta).
    #[account(mut, address = receipt.claimant @ TaxError::WrongClaimant)]
    pub claimant: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct AddLiquidity<'info> {
    /// Chiunque: paga l'affitto temporaneo di due conti, che gli torna alla fine.
    #[account(mut)]
    pub caller: Signer<'info>,
    #[account(mint::token_program = token_2022_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA senza dati, autorità del conto del motore.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// Lancio del token sul launchpad: deve essere graduato; indica il pool.
    #[account(
        seeds = [jar_launchpad::state::LAUNCH_SEED, mint.key().as_ref()],
        bump = launch.bump,
        seeds::program = jar_launchpad::ID,
        constraint = launch.mint == mint.key() @ TaxError::NotGraduated,
        constraint = launch.status == jar_launchpad::state::STATUS_GRADUATED @ TaxError::NotGraduated,
    )]
    pub launch: Box<Account<'info, jar_launchpad::state::Launch>>,
    /// CHECK: il pool registrato alla graduation, posseduto da Raydium.
    #[account(mut, address = launch.pool, owner = CPMM_PROGRAM)]
    pub pool_state: UncheckedAccount<'info>,
    /// CHECK: programma Raydium CPMM.
    #[account(address = CPMM_PROGRAM, executable)]
    pub cpmm_program: UncheckedAccount<'info>,
    /// CHECK: AmmConfig fissato nel codice e posseduto da Raydium.
    #[account(address = AMM_CONFIG, owner = CPMM_PROGRAM)]
    pub amm_config: UncheckedAccount<'info>,
    /// CHECK: autorità di Raydium, verificata da Raydium.
    pub cpmm_authority: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub token_0_vault: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub token_1_vault: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub observation: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub lp_mint: UncheckedAccount<'info>,
    /// CHECK: mint WSOL.
    #[account(address = NATIVE_MINT)]
    pub wsol_mint: UncheckedAccount<'info>,
    /// CHECK: ATA WSOL della PDA del motore, verificato nell'istruzione.
    #[account(mut)]
    pub wsol_account: UncheckedAccount<'info>,
    /// CHECK: ATA LP della PDA del motore, verificato nell'istruzione.
    #[account(mut)]
    pub lp_account: UncheckedAccount<'info>,
    /// Pausa del modulo Tax Engine (audit M3-02): ferma solo gli scambi sul pool.
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_TAX]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuybackJar<'info> {
    /// Chiunque: paga l'affitto temporaneo del conto WSOL, che gli torna alla fine.
    #[account(mut)]
    pub caller: Signer<'info>,
    #[account(
        mint::token_program = token_2022_program,
        constraint = mint.key() != config.jar_mint @ TaxError::UseBurnJarShare,
    )]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA senza dati, autorità dei conti del motore.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        seeds::program = jar_governance::ID,
        constraint = config.jar_mint != Pubkey::default() @ TaxError::JarNotSet,
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        seeds = [jar_launchpad::state::LAUNCH_SEED, mint.key().as_ref()],
        bump = launch.bump,
        seeds::program = jar_launchpad::ID,
        constraint = launch.status == jar_launchpad::state::STATUS_GRADUATED @ TaxError::NotGraduated,
    )]
    pub launch: Box<Account<'info, jar_launchpad::state::Launch>>,
    /// CHECK: pool del token registrato alla graduation, posseduto da Raydium.
    #[account(mut, address = launch.pool, owner = CPMM_PROGRAM)]
    pub pool_state: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub token_0_vault: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub token_1_vault: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool.
    #[account(mut)]
    pub observation: UncheckedAccount<'info>,
    #[account(mut, address = config.jar_mint, mint::token_program = token_2022_program)]
    pub jar_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        seeds = [jar_launchpad::state::LAUNCH_SEED, jar_mint.key().as_ref()],
        bump = jar_launch.bump,
        seeds::program = jar_launchpad::ID,
        constraint = jar_launch.status == jar_launchpad::state::STATUS_GRADUATED @ TaxError::NotGraduated,
    )]
    pub jar_launch: Box<Account<'info, jar_launchpad::state::Launch>>,
    /// CHECK: pool di JAR registrato alla sua graduation, posseduto da Raydium.
    #[account(mut, address = jar_launch.pool, owner = CPMM_PROGRAM)]
    pub jar_pool_state: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool di JAR.
    #[account(mut)]
    pub jar_vault_0: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool di JAR.
    #[account(mut)]
    pub jar_vault_1: UncheckedAccount<'info>,
    /// CHECK: confrontato con lo stato del pool di JAR.
    #[account(mut)]
    pub jar_observation: UncheckedAccount<'info>,
    /// Conto del motore per JAR: riceve i JAR comprati, che vengono bruciati subito.
    #[account(
        mut,
        seeds = [ENGINE_VAULT_SEED, jar_mint.key().as_ref()],
        bump,
        token::mint = jar_mint,
        token::authority = withheld_authority,
        token::token_program = token_2022_program,
    )]
    pub jar_engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// CHECK: mint WSOL.
    #[account(address = NATIVE_MINT)]
    pub wsol_mint: UncheckedAccount<'info>,
    /// CHECK: ATA WSOL della PDA del motore, verificato nell'istruzione.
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
    /// Pausa del modulo Tax Engine (audit M3-02): ferma solo gli scambi sul pool.
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_TAX]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BurnJarShare<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        seeds::program = jar_governance::ID,
        constraint = config.jar_mint != Pubkey::default() @ TaxError::JarNotSet,
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        mint::token_program = token_program,
        address = config.jar_mint @ TaxError::NotJarToken,
    )]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        seeds = [TAX_STATE_SEED, mint.key().as_ref()],
        bump = tax_state.bump,
        has_one = mint,
        has_one = engine_vault,
    )]
    pub tax_state: Box<Account<'info, TaxState>>,
    /// CHECK: PDA senza dati, autorità del conto del motore.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Program<'info, Token2022>,
}

#[derive(Accounts)]
pub struct InitSolBuyback<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + SolBuyback::INIT_SPACE,
        seeds = [SOL_BUYBACK_SEED],
        bump,
    )]
    pub sol_buyback: Account<'info, SolBuyback>,
    /// CHECK: tesoro SOL, PDA di sistema senza dati.
    #[account(mut, seeds = [SOL_TREASURY_SEED], bump)]
    pub sol_treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuybackJarWithSol<'info> {
    /// Chiunque: paga solo la transazione (l'affitto del conto WSOL temporaneo viene dal tesoro e ci torna).
    #[account(mut)]
    pub caller: Signer<'info>,
    #[account(mut, seeds = [SOL_BUYBACK_SEED], bump = sol_buyback.bump)]
    pub sol_buyback: Box<Account<'info, SolBuyback>>,
    #[account(mut, seeds = [SOL_TREASURY_SEED], bump = sol_buyback.treasury_bump)]
    pub sol_treasury: SystemAccount<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        seeds::program = jar_governance::ID,
        constraint = config.jar_mint != Pubkey::default() @ TaxError::JarNotSet,
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, address = config.jar_mint, mint::token_program = token_2022_program)]
    pub jar_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        seeds = [jar_launchpad::state::LAUNCH_SEED, jar_mint.key().as_ref()],
        bump = jar_launch.bump,
        seeds::program = jar_launchpad::ID,
        constraint = jar_launch.status == jar_launchpad::state::STATUS_GRADUATED @ TaxError::NotGraduated,
    )]
    pub jar_launch: Box<Account<'info, jar_launchpad::state::Launch>>,
    /// CHECK: pool di JAR registrato alla graduation, posseduto da Raydium.
    #[account(mut, address = jar_launch.pool, owner = CPMM_PROGRAM)]
    pub jar_pool_state: UncheckedAccount<'info>,
    /// CHECK: vault del pool, confrontati con lo stato del pool nell'istruzione.
    #[account(mut)]
    pub jar_vault_0: UncheckedAccount<'info>,
    /// CHECK: come sopra.
    #[account(mut)]
    pub jar_vault_1: UncheckedAccount<'info>,
    /// CHECK: observation del pool, confrontata con lo stato del pool.
    #[account(mut)]
    pub jar_observation: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [ENGINE_VAULT_SEED, jar_mint.key().as_ref()],
        bump,
        token::mint = jar_mint,
        token::authority = withheld_authority,
        token::token_program = token_2022_program,
    )]
    pub jar_engine_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// CHECK: PDA firmataria del motore.
    #[account(seeds = [WITHHELD_AUTHORITY_SEED], bump)]
    pub withheld_authority: UncheckedAccount<'info>,
    /// CHECK: mint WSOL.
    #[account(address = NATIVE_MINT)]
    pub wsol_mint: UncheckedAccount<'info>,
    /// CHECK: ATA WSOL della PDA del motore, verificato nell'istruzione.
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
    #[account(
        seeds = [PAUSE_SEED, &[MODULE_TAX]],
        bump = pause.bump,
        seeds::program = jar_governance::ID,
    )]
    pub pause: Box<Account<'info, PauseState>>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}
