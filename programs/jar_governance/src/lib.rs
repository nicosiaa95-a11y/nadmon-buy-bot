//! # jar_governance
//!
//! Configurazione del protocollo JAR con poteri **limitati e verificabili**:
//! - l'admin può solo *proporre* modifiche, che diventano eseguibili dopo un timelock
//!   (minimo 24 h, costante del codice) e che chiunque può leggere prima;
//! - i guardian (soglia M-di-N) possono mettere in pausa le **nuove entrate** di un modulo
//!   per al massimo 72 h, che scadono da sole, e porre il veto alle modifiche in coda;
//! - nessuna istruzione di questo programma muove token o SOL degli utenti.

use anchor_lang::prelude::*;
use jar_common::constants::*;

pub mod error;
pub mod events;
pub mod state;

use error::GovError;
use events::*;
use state::*;

declare_id!("J4tZv7QuyP6LXC6Y3CkGu33BcoTyxnkBWnwUGUyAg9L4");

#[program]
pub mod jar_governance {
    use super::*;

    /// Inizializza la governance. Solo l'upgrade authority del programma può farlo
    /// (impedisce che un estraneo inizializzi per primo e si nomini admin).
    pub fn initialize(
        ctx: Context<Initialize>,
        admin: Pubkey,
        guardians: Vec<Pubkey>,
        threshold: u8,
        timelock_secs: i64,
        reward_publisher: Pubkey,
        fee_receiver: Pubkey,
    ) -> Result<()> {
        validate_guardians(&guardians, threshold)?;
        validate_timelock(timelock_secs)?;
        require!(
            reward_publisher != Pubkey::default(),
            GovError::InvalidRewardPublisher
        );
        let c = &mut ctx.accounts.config;
        c.admin = admin;
        c.reward_publisher = reward_publisher;
        require!(
            fee_receiver != Pubkey::default(),
            GovError::InvalidFeeReceiver
        );
        c.fee_receiver = fee_receiver;
        c.timelock_secs = timelock_secs;
        c.set_guardians(&guardians, threshold);
        c.next_change_id = 0;
        c.bump = ctx.bumps.config;
        for (i, p) in [
            &mut ctx.accounts.pause_vault,
            &mut ctx.accounts.pause_launchpad,
            &mut ctx.accounts.pause_tax,
        ]
        .into_iter()
        .enumerate()
        {
            p.module = i as u8;
            p.paused_until = 0;
            p.consecutive = 0;
        }
        ctx.accounts.pause_vault.bump = ctx.bumps.pause_vault;
        ctx.accounts.pause_launchpad.bump = ctx.bumps.pause_launchpad;
        ctx.accounts.pause_tax.bump = ctx.bumps.pause_tax;
        emit!(Initialized {
            admin,
            threshold,
            guardians: guardians.len() as u8,
            timelock_secs,
            reward_publisher,
            fee_receiver,
        });
        Ok(())
    }

    /// L'admin mette in coda una modifica. Diventa eseguibile a `now + timelock`.
    pub fn queue_change(ctx: Context<QueueChange>, change: Change) -> Result<()> {
        change.validate()?;
        if matches!(change, Change::SetJarMint { .. }) {
            require_keys_eq!(
                ctx.accounts.config.jar_mint,
                Pubkey::default(),
                GovError::JarMintAlreadySet
            );
        }
        // M1-05: un asset già registrato si rifiuta subito, non all'esecuzione.
        if let Change::AddQuoteAsset { mint, .. } = &change {
            let q = ctx
                .remaining_accounts
                .first()
                .ok_or(GovError::MissingAccount)?;
            let expected =
                Pubkey::find_program_address(&[QUOTE_ASSET_SEED, mint.as_ref()], &crate::ID).0;
            require_keys_eq!(q.key(), expected, GovError::MissingAccount);
            require!(
                q.lamports() == 0 && q.data_is_empty(),
                GovError::QuoteAssetAlreadyRegistered
            );
        }
        let now = Clock::get()?.unix_timestamp;
        let c = &mut ctx.accounts.config;
        let p = &mut ctx.accounts.pending;
        p.id = c.next_change_id;
        p.change = change.clone();
        p.created_at = now;
        p.eta = now.checked_add(c.timelock_secs).ok_or(GovError::Overflow)?;
        p.rent_payer = ctx.accounts.admin.key();
        p.bump = ctx.bumps.pending;
        p.admin_epoch = c.admin_epoch;
        c.next_change_id = c.next_change_id.checked_add(1).ok_or(GovError::Overflow)?;
        emit!(ChangeQueued {
            id: p.id,
            change,
            eta: p.eta
        });
        Ok(())
    }

    /// Esegue una modifica di configurazione scaduto il timelock. Permissionless.
    pub fn execute_change(ctx: Context<ExecuteChange>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let p = &ctx.accounts.pending;
        require!(now >= p.eta, GovError::TimelockNotElapsed);
        require_eq!(
            p.admin_epoch,
            ctx.accounts.config.admin_epoch,
            GovError::StaleAdminEpoch
        );
        let change = p.change.clone();
        change.validate()?;
        let c = &mut ctx.accounts.config;
        match &change {
            Change::SetAdmin { new_admin } => {
                c.admin = *new_admin;
                c.admin_epoch = c.admin_epoch.checked_add(1).ok_or(GovError::Overflow)?;
            }
            Change::SetGuardians {
                guardians,
                count,
                threshold,
            } => {
                let list = &guardians[..*count as usize];
                c.set_guardians(list, *threshold);
            }
            Change::SetTimelock { secs } => c.timelock_secs = *secs,
            Change::SetRewardPublisher { publisher } => c.reward_publisher = *publisher,
            Change::SetFeeReceiver { receiver } => c.fee_receiver = *receiver,
            Change::SetJarMint { mint } => {
                require_keys_eq!(c.jar_mint, Pubkey::default(), GovError::JarMintAlreadySet);
                let launch = ctx
                    .remaining_accounts
                    .first()
                    .ok_or(GovError::MissingAccount)?;
                let expected =
                    Pubkey::find_program_address(&[LAUNCH_SEED, mint.as_ref()], &LAUNCHPAD_ID).0;
                require_keys_eq!(launch.key(), expected, GovError::JarNotGraduated);
                require_keys_eq!(*launch.owner, LAUNCHPAD_ID, GovError::JarNotGraduated);
                let data = launch.try_borrow_data()?;
                require!(
                    data.get(LAUNCH_STATUS_OFFSET) == Some(&LAUNCH_STATUS_GRADUATED),
                    GovError::JarNotGraduated
                );
                c.jar_mint = *mint;
            }
            Change::ResetPauseCounter { module } => {
                let pause = ctx
                    .accounts
                    .pause
                    .as_mut()
                    .ok_or(GovError::MissingAccount)?;
                require_eq!(pause.module, *module, GovError::WrongModule);
                pause.consecutive = 0;
            }
            Change::AddQuoteAsset { .. } | Change::RemoveQuoteAsset { .. } => {
                return err!(GovError::WrongInstructionForChange)
            }
        }
        emit!(ChangeExecuted { id: p.id, change });
        Ok(())
    }

    /// Esegue l'aggiunta di un asset di coppia/ricompensa scaduto il timelock. Permissionless.
    /// Il mint viene controllato on-chain (regola T10).
    pub fn execute_add_quote_asset(ctx: Context<ExecuteAddQuoteAsset>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let p = &ctx.accounts.pending;
        require!(now >= p.eta, GovError::TimelockNotElapsed);
        require_eq!(
            p.admin_epoch,
            ctx.accounts.config.admin_epoch,
            GovError::StaleAdminEpoch
        );
        let Change::AddQuoteAsset { mint, kind } = p.change else {
            return err!(GovError::WrongInstructionForChange);
        };
        require_keys_eq!(mint, ctx.accounts.mint.key(), GovError::WrongMint);
        let info = {
            let data = ctx.accounts.mint.try_borrow_data()?;
            jar_common::mint_policy::check_mint(&data, jar_common::mint_policy::MintUse::QuoteAsset)
                .map_err(|_| error!(GovError::MintNotAllowed))?
        };
        let q = &mut ctx.accounts.quote_asset;
        q.mint = mint;
        q.kind = kind;
        q.decimals = info.decimals;
        q.has_freeze_authority = info.has_freeze_authority;
        q.has_transfer_fee = info.has_transfer_fee;
        q.has_mutable_transfer_fee = info.has_mutable_transfer_fee;
        q.added_at = now;
        q.bump = ctx.bumps.quote_asset;
        emit!(QuoteAssetAdded {
            id: p.id,
            mint,
            kind,
            has_freeze_authority: info.has_freeze_authority
        });
        Ok(())
    }

    /// Esegue la rimozione di un asset dal registro scaduto il timelock. Permissionless.
    pub fn execute_remove_quote_asset(ctx: Context<ExecuteRemoveQuoteAsset>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let p = &ctx.accounts.pending;
        require!(now >= p.eta, GovError::TimelockNotElapsed);
        require_eq!(
            p.admin_epoch,
            ctx.accounts.config.admin_epoch,
            GovError::StaleAdminEpoch
        );
        let Change::RemoveQuoteAsset { mint } = p.change else {
            return err!(GovError::WrongInstructionForChange);
        };
        require_keys_eq!(mint, ctx.accounts.quote_asset.mint, GovError::WrongMint);
        emit!(QuoteAssetRemoved { id: p.id, mint });
        Ok(())
    }

    /// I guardian (soglia M-di-N, firmatari in `remaining_accounts`) annullano una modifica in coda.
    pub fn veto_change<'info>(ctx: Context<'info, VetoChange<'info>>) -> Result<()> {
        let signers = ctx
            .accounts
            .config
            .count_guardian_signers(ctx.remaining_accounts)?;
        emit!(ChangeVetoed {
            id: ctx.accounts.pending.id,
            guardians: signers
        });
        Ok(())
    }

    /// I guardian mettono in pausa le nuove entrate di un modulo per `duration` secondi (max 72 h).
    pub fn pause<'info>(
        ctx: Context<'info, SetPause<'info>>,
        module: u8,
        duration: i64,
    ) -> Result<()> {
        let signers = ctx
            .accounts
            .config
            .count_guardian_signers(ctx.remaining_accounts)?;
        let now = Clock::get()?.unix_timestamp;
        let p = &mut ctx.accounts.pause;
        let next =
            jar_common::pause::apply_pause(p.view(), now, duration).map_err(|e| match e {
                jar_common::pause::PauseError::InvalidDuration => {
                    error!(GovError::InvalidPauseDuration)
                }
                jar_common::pause::PauseError::TooManyConsecutive => {
                    error!(GovError::TooManyConsecutivePauses)
                }
            })?;
        p.paused_until = next.paused_until;
        p.consecutive = next.consecutive;
        emit!(Paused {
            module,
            until: next.paused_until,
            consecutive: next.consecutive,
            guardians: signers
        });
        Ok(())
    }

    /// Fine anticipata della pausa: solo la soglia dei guardian.
    ///
    /// L'admin non può revocare una pausa (audit M1, finding M1-02): un admin compromesso
    /// potrebbe altrimenti annullare ogni pausa e far esaurire ai guardian il limite di
    /// pause consecutive.
    pub fn unpause<'info>(ctx: Context<'info, Unpause<'info>>, module: u8) -> Result<()> {
        let c = &ctx.accounts.config;
        // Il firmatario principale conta come uno dei guardian.
        let mut all = vec![ctx.accounts.signer.to_account_info()];
        all.extend(ctx.remaining_accounts.iter().cloned());
        let guardians = c.count_guardian_signers(&all)?;
        let now = Clock::get()?.unix_timestamp;
        let p = &mut ctx.accounts.pause;
        if p.paused_until > now {
            p.paused_until = now;
        }
        emit!(Unpaused { module, guardians });
        Ok(())
    }
}

pub fn validate_guardians(guardians: &[Pubkey], threshold: u8) -> Result<()> {
    require!(
        !guardians.is_empty() && guardians.len() <= MAX_GUARDIANS,
        GovError::InvalidGuardians
    );
    require!(
        threshold >= 1 && threshold as usize <= guardians.len(),
        GovError::InvalidThreshold
    );
    for (i, g) in guardians.iter().enumerate() {
        require!(*g != Pubkey::default(), GovError::InvalidGuardians);
        require!(!guardians[..i].contains(g), GovError::DuplicateGuardian);
    }
    Ok(())
}

pub fn validate_timelock(secs: i64) -> Result<()> {
    require!(
        (MIN_TIMELOCK_SECS..=MAX_TIMELOCK_SECS).contains(&secs),
        GovError::InvalidTimelock
    );
    Ok(())
}

// ---------------------------------------------------------------------------------------
// Account contexts
// ---------------------------------------------------------------------------------------

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(
        constraint = program.programdata_address()? == Some(program_data.key()) @ GovError::NotUpgradeAuthority
    )]
    pub program: Program<'info, crate::program::JarGovernance>,
    #[account(
        constraint = program_data.upgrade_authority_address == Some(authority.key()) @ GovError::NotUpgradeAuthority
    )]
    pub program_data: Account<'info, ProgramData>,
    #[account(init, payer = authority, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    #[account(init, payer = authority, space = 8 + PauseState::INIT_SPACE, seeds = [PAUSE_SEED, &[MODULE_VAULT]], bump)]
    pub pause_vault: Account<'info, PauseState>,
    #[account(init, payer = authority, space = 8 + PauseState::INIT_SPACE, seeds = [PAUSE_SEED, &[MODULE_LAUNCHPAD]], bump)]
    pub pause_launchpad: Account<'info, PauseState>,
    #[account(init, payer = authority, space = 8 + PauseState::INIT_SPACE, seeds = [PAUSE_SEED, &[MODULE_TAX]], bump)]
    pub pause_tax: Account<'info, PauseState>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct QueueChange<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ GovError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        space = 8 + PendingChange::INIT_SPACE,
        seeds = [CHANGE_SEED, &config.next_change_id.to_le_bytes()],
        bump
    )]
    pub pending: Account<'info, PendingChange>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ExecuteChange<'info> {
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [CHANGE_SEED, &pending.id.to_le_bytes()],
        bump = pending.bump,
        close = rent_receiver
    )]
    pub pending: Account<'info, PendingChange>,
    /// CHECK: riceve la rent della PendingChange chiusa; deve essere chi l'ha pagata.
    #[account(mut, address = pending.rent_payer @ GovError::WrongRentReceiver)]
    pub rent_receiver: UncheckedAccount<'info>,
    /// Richiesto solo per `ResetPauseCounter`.
    #[account(mut, seeds = [PAUSE_SEED, &[pause.module]], bump = pause.bump)]
    pub pause: Option<Account<'info, PauseState>>,
}

#[derive(Accounts)]
pub struct ExecuteAddQuoteAsset<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [CHANGE_SEED, &pending.id.to_le_bytes()],
        bump = pending.bump,
        close = rent_receiver
    )]
    pub pending: Account<'info, PendingChange>,
    /// CHECK: vedi ExecuteChange.
    #[account(mut, address = pending.rent_payer @ GovError::WrongRentReceiver)]
    pub rent_receiver: UncheckedAccount<'info>,
    /// CHECK: mint SPL Token o Token-2022, verificato da `check_mint` e dall'owner.
    #[account(
        constraint = mint.owner == &TOKEN_PROGRAM_ID || mint.owner == &TOKEN_2022_PROGRAM_ID @ GovError::MintNotAllowed
    )]
    pub mint: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + QuoteAsset::INIT_SPACE,
        seeds = [QUOTE_ASSET_SEED, mint.key().as_ref()],
        bump
    )]
    pub quote_asset: Account<'info, QuoteAsset>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ExecuteRemoveQuoteAsset<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [CHANGE_SEED, &pending.id.to_le_bytes()],
        bump = pending.bump,
        close = rent_receiver
    )]
    pub pending: Account<'info, PendingChange>,
    /// CHECK: vedi ExecuteChange; riceve anche la rent del QuoteAsset chiuso.
    #[account(mut, address = pending.rent_payer @ GovError::WrongRentReceiver)]
    pub rent_receiver: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [QUOTE_ASSET_SEED, quote_asset.mint.as_ref()],
        bump = quote_asset.bump,
        close = rent_receiver
    )]
    pub quote_asset: Account<'info, QuoteAsset>,
}

#[derive(Accounts)]
pub struct VetoChange<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [CHANGE_SEED, &pending.id.to_le_bytes()],
        bump = pending.bump,
        close = rent_receiver
    )]
    pub pending: Account<'info, PendingChange>,
    /// CHECK: vedi ExecuteChange.
    #[account(mut, address = pending.rent_payer @ GovError::WrongRentReceiver)]
    pub rent_receiver: UncheckedAccount<'info>,
}

#[derive(Accounts)]
#[instruction(module: u8)]
pub struct SetPause<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [PAUSE_SEED, &[module]], bump = pause.bump)]
    pub pause: Account<'info, PauseState>,
}

#[derive(Accounts)]
#[instruction(module: u8)]
pub struct Unpause<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [PAUSE_SEED, &[module]], bump = pause.bump)]
    pub pause: Account<'info, PauseState>,
}
