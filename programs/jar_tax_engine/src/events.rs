use anchor_lang::prelude::*;

#[event]
pub struct TaxStateCreated {
    pub mint: Pubkey,
    pub engine_vault: Pubkey,
    pub tax_bps: u16,
}

#[event]
pub struct Harvested {
    pub mint: Pubkey,
    pub accounts: u8,
}

#[event]
pub struct TaxDistributed {
    pub mint: Pubkey,
    pub amount: u64,
    pub jar: u64,
    pub burn: u64,
    pub rewards: u64,
    pub creator: u64,
    pub liquidity: u64,
}

#[event]
pub struct CreatorClaimed {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub amount: u64,
}

#[event]
pub struct FeeRefunded {
    pub mint: Pubkey,
    pub account: Pubkey,
    pub amount: u64,
}

#[event]
pub struct JarSweepReceived {
    pub mint: Pubkey,
    pub amount: u64,
    pub jar_pending: u64,
}

#[event]
pub struct RewardEpochPublished {
    pub mint: Pubkey,
    pub epoch: u64,
    pub root: [u8; 32],
    pub data_hash: [u8; 32],
    pub period_start_ts: i64,
    pub period_end_ts: i64,
    pub total: u64,
    pub claim_start_ts: i64,
    pub claim_end_ts: i64,
    pub publisher: Pubkey,
}

#[event]
pub struct RewardEpochCancelled {
    pub mint: Pubkey,
    pub epoch: u64,
    pub returned: u64,
    pub guardians: u8,
}

#[event]
pub struct RewardClaimed {
    pub mint: Pubkey,
    pub epoch: u64,
    pub index: u64,
    pub claimant: Pubkey,
    pub destination: Pubkey,
    pub amount: u64,
}

#[event]
pub struct RewardEpochClosed {
    pub mint: Pubkey,
    pub epoch: u64,
    pub claimed: u64,
    pub returned: u64,
}
