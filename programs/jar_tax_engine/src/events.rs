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

/// Ricevuta di claim chiusa a periodo chiuso: la rent torna a chi ha riscosso (M2-04).
#[event]
pub struct ClaimReceiptClosed {
    pub epoch: Pubkey,
    pub index: u64,
    pub claimant: Pubkey,
}

#[event]
pub struct LiquidityAdded {
    pub mint: Pubkey,
    pub pool: Pubkey,
    /// Token del secchio liquidità usati (lordi: comprendono la tassa del token).
    pub tokens_used: u64,
    /// Token venduti per SOL nello swap.
    pub tokens_swapped: u64,
    /// SOL ricevuti dallo swap e depositati.
    pub sol_deposited: u64,
    /// LP ricevuti e bruciati nella stessa istruzione.
    pub lp_burned: u64,
}

#[event]
pub struct JarBuybackBurned {
    pub mint: Pubkey,
    pub jar_mint: Pubkey,
    /// Token del secchio JAR venduti (lordi).
    pub tokens_sold: u64,
    /// SOL ottenuti e usati per comprare JAR.
    pub sol: u64,
    /// JAR comprati e bruciati.
    pub jar_burned: u64,
}

/// Quota JAR del token JAR stesso, bruciata direttamente.
#[event]
pub struct JarShareBurned {
    pub jar_mint: Pubkey,
    pub amount: u64,
}

/// Buyback & burn JAR con i SOL delle commissioni del launchpad (ADR 0011).
#[event]
pub struct SolBuybackBurned {
    pub jar_mint: Pubkey,
    pub sol: u64,
    pub jar_burned: u64,
}
