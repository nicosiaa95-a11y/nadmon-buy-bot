use anchor_lang::prelude::*;

use crate::state::Change;

#[event]
pub struct Initialized {
    pub admin: Pubkey,
    pub threshold: u8,
    pub guardians: u8,
    pub timelock_secs: i64,
    pub reward_publisher: Pubkey,
    pub fee_receiver: Pubkey,
}

#[event]
pub struct ChangeQueued {
    pub id: u64,
    pub change: Change,
    pub eta: i64,
}

#[event]
pub struct ChangeExecuted {
    pub id: u64,
    pub change: Change,
}

#[event]
pub struct ChangeVetoed {
    pub id: u64,
    pub guardians: u8,
}

#[event]
pub struct QuoteAssetAdded {
    pub id: u64,
    pub mint: Pubkey,
    pub kind: u8,
    pub has_freeze_authority: bool,
}

#[event]
pub struct QuoteAssetRemoved {
    pub id: u64,
    pub mint: Pubkey,
}

#[event]
pub struct Paused {
    pub module: u8,
    pub until: i64,
    pub consecutive: u8,
    pub guardians: u8,
}

#[event]
pub struct Unpaused {
    pub module: u8,
    pub guardians: u8,
}
