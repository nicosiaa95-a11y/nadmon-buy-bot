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
