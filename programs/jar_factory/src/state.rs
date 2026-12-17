use anchor_lang::prelude::*;
use jar_common::token_params::{Split, MAX_TELEGRAM_LEN, MAX_WEBSITE_LEN, MAX_X_LEN};

pub const MINT_AUTHORITY_SEED: &[u8] = b"mint_authority";
pub const RECORD_SEED: &[u8] = b"token";
pub const LINKS_SEED: &[u8] = b"links";

/// Ripartizione della tassa sopra l'1% JAR (bps, somma 10 000).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, PartialEq, Eq, InitSpace)]
pub struct SplitArgs {
    pub burn_bps: u16,
    pub rewards_bps: u16,
    pub creator_bps: u16,
    pub liquidity_bps: u16,
}

impl From<SplitArgs> for Split {
    fn from(s: SplitArgs) -> Split {
        Split {
            burn_bps: s.burn_bps,
            rewards_bps: s.rewards_bps,
            creator_bps: s.creator_bps,
            liquidity_bps: s.liquidity_bps,
        }
    }
}

/// Registro pubblico e **immutabile** di un token creato da JAR. La sua esistenza prova
/// che il token è nato dalla factory (esenzione dalla commissione del 3%, ADR 0001 §2).
#[account]
#[derive(InitSpace)]
pub struct TokenRecord {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub decimals: u8,
    pub supply: u64,
    /// Tassa totale, incluso l'1% JAR (100–1 000 bps).
    pub tax_bps: u16,
    pub split: SplitArgs,
    pub withheld_authority: Pubkey,
    pub created_at: i64,
    pub bump: u8,
}

/// Link social: l'unica parte modificabile, solo dal creatore.
#[account]
#[derive(InitSpace)]
pub struct TokenLinks {
    pub mint: Pubkey,
    pub creator: Pubkey,
    #[max_len(MAX_WEBSITE_LEN)]
    pub website: String,
    #[max_len(MAX_TELEGRAM_LEN)]
    pub telegram: String,
    #[max_len(MAX_X_LEN)]
    pub x: String,
    pub updated_at: i64,
    pub bump: u8,
}
