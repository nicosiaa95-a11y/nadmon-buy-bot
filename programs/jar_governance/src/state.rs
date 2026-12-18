use anchor_lang::prelude::*;
use jar_common::constants::{MAX_GUARDIANS, MODULE_COUNT};

use crate::error::GovError;

pub const CONFIG_SEED: &[u8] = b"config";
pub const PAUSE_SEED: &[u8] = b"pause";
pub const CHANGE_SEED: &[u8] = b"change";
pub const QUOTE_ASSET_SEED: &[u8] = b"quote_asset";

pub const TOKEN_PROGRAM_ID: Pubkey = pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
pub const TOKEN_2022_PROGRAM_ID: Pubkey = pubkey!("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

/// Tipi di asset ammessi nel registro.
pub const QUOTE_KIND_NATIVE: u8 = 0; // SOL / WSOL
pub const QUOTE_KIND_STABLE: u8 = 1;
pub const QUOTE_KIND_TOKENIZED_ASSET: u8 = 2;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub timelock_secs: i64,
    pub guardians: [Pubkey; MAX_GUARDIANS],
    pub guardian_count: u8,
    pub guardian_threshold: u8,
    pub next_change_id: u64,
    pub bump: u8,
    /// Unico indirizzo che può pubblicare le radici delle ricompense a snapshot (ADR 0008).
    /// Non ha alcun potere sui fondi; si cambia solo con timelock e veto dei guardian.
    pub reward_publisher: Pubkey,
    /// Conto che riceve le commissioni in SOL del launchpad (ADR 0009). Riceve soltanto:
    /// nessuna istruzione gli dà poteri. Si cambia solo con timelock e veto dei guardian.
    pub fee_receiver: Pubkey,
    /// Token JAR, oggetto del buyback & burn (ADR 0010). Si fissa **una sola volta**, con
    /// timelock e veto dei guardian, e solo per un token già graduato sul launchpad JAR.
    /// Finché è vuoto la quota JAR si accumula e nessuno la può toccare.
    pub jar_mint: Pubkey,
    /// Cresce a ogni sostituzione dell'admin (M1-03): le modifiche proposte prima della
    /// sostituzione non sono più eseguibili.
    pub admin_epoch: u64,
}

/// Programma del launchpad JAR e formato del suo `Launch` (verificati da test): serve solo
/// a controllare che il token JAR sia graduato prima di fissarlo.
pub const LAUNCHPAD_ID: Pubkey = pubkey!("3dx7iC77ve7tF1FCditjbH2yCXhaocP6kLz673kC2bpq");
pub const LAUNCH_SEED: &[u8] = b"launch";
pub const LAUNCH_STATUS_OFFSET: usize = 104;
pub const LAUNCH_STATUS_GRADUATED: u8 = 2;

impl Config {
    pub fn set_guardians(&mut self, list: &[Pubkey], threshold: u8) {
        self.guardians = [Pubkey::default(); MAX_GUARDIANS];
        self.guardians[..list.len()].copy_from_slice(list);
        self.guardian_count = list.len() as u8;
        self.guardian_threshold = threshold;
    }

    pub fn active_guardians(&self) -> &[Pubkey] {
        &self.guardians[..self.guardian_count as usize]
    }

    /// Conta i guardian distinti che hanno firmato tra `accounts` e richiede la soglia.
    /// Qualsiasi account non firmatario o non guardian fa fallire la chiamata
    /// (niente account "di riempimento" ignorati in silenzio).
    pub fn count_guardian_signers(&self, accounts: &[AccountInfo]) -> Result<u8> {
        let set = self.active_guardians();
        let mut seen: Vec<Pubkey> = Vec::with_capacity(accounts.len());
        for a in accounts {
            require!(a.is_signer, GovError::GuardianMustSign);
            require!(set.contains(a.key), GovError::NotGuardian);
            require!(!seen.contains(a.key), GovError::DuplicateGuardian);
            seen.push(*a.key);
        }
        require!(
            seen.len() >= self.guardian_threshold as usize,
            GovError::GuardianThresholdNotMet
        );
        Ok(seen.len() as u8)
    }
}

#[account]
#[derive(InitSpace)]
pub struct PauseState {
    pub module: u8,
    /// Le nuove entrate del modulo sono bloccate finché `now < paused_until`.
    pub paused_until: i64,
    pub consecutive: u8,
    pub bump: u8,
}

impl PauseState {
    pub fn view(&self) -> jar_common::pause::PauseView {
        jar_common::pause::PauseView {
            paused_until: self.paused_until,
            consecutive: self.consecutive,
        }
    }

    pub fn is_paused(&self, now: i64) -> bool {
        self.view().is_paused(now)
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, PartialEq, Eq, InitSpace)]
pub enum Change {
    SetAdmin {
        new_admin: Pubkey,
    },
    SetGuardians {
        guardians: [Pubkey; MAX_GUARDIANS],
        count: u8,
        threshold: u8,
    },
    SetTimelock {
        secs: i64,
    },
    ResetPauseCounter {
        module: u8,
    },
    AddQuoteAsset {
        mint: Pubkey,
        kind: u8,
    },
    RemoveQuoteAsset {
        mint: Pubkey,
    },
    SetRewardPublisher {
        publisher: Pubkey,
    },
    SetFeeReceiver {
        receiver: Pubkey,
    },
    /// Una sola volta: richiede in esecuzione il `Launch` graduato del token.
    SetJarMint {
        mint: Pubkey,
    },
}

impl Change {
    pub fn validate(&self) -> Result<()> {
        match self {
            Change::SetAdmin { new_admin } => {
                require!(*new_admin != Pubkey::default(), GovError::InvalidAdmin)
            }
            Change::SetGuardians {
                guardians,
                count,
                threshold,
            } => {
                require!(
                    (*count as usize) <= MAX_GUARDIANS,
                    GovError::InvalidGuardians
                );
                crate::validate_guardians(&guardians[..*count as usize], *threshold)?;
            }
            Change::SetTimelock { secs } => crate::validate_timelock(*secs)?,
            Change::ResetPauseCounter { module } => {
                require!(*module < MODULE_COUNT, GovError::WrongModule)
            }
            Change::AddQuoteAsset { kind, .. } => require!(
                *kind <= QUOTE_KIND_TOKENIZED_ASSET,
                GovError::InvalidQuoteKind
            ),
            Change::RemoveQuoteAsset { .. } => {}
            Change::SetFeeReceiver { receiver } => {
                require!(*receiver != Pubkey::default(), GovError::InvalidFeeReceiver)
            }
            Change::SetJarMint { mint } => {
                require!(*mint != Pubkey::default(), GovError::WrongMint)
            }
            Change::SetRewardPublisher { publisher } => {
                require!(
                    *publisher != Pubkey::default(),
                    GovError::InvalidRewardPublisher
                )
            }
        }
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct PendingChange {
    pub id: u64,
    pub change: Change,
    pub created_at: i64,
    /// Eseguibile da questo istante in poi.
    pub eta: i64,
    pub rent_payer: Pubkey,
    pub bump: u8,
    /// `Config::admin_epoch` al momento della proposta (M1-03).
    pub admin_epoch: u64,
}

#[account]
#[derive(InitSpace)]
pub struct QuoteAsset {
    pub mint: Pubkey,
    pub kind: u8,
    pub decimals: u8,
    pub has_freeze_authority: bool,
    pub has_transfer_fee: bool,
    /// La transfer fee può essere cambiata dalla sua autorità (rischio da mostrare in UI).
    pub has_mutable_transfer_fee: bool,
    pub added_at: i64,
    pub bump: u8,
}
