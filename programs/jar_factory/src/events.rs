use anchor_lang::prelude::*;

use crate::state::SplitArgs;

#[event]
pub struct TokenCreated {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub recipient: Pubkey,
    pub name: String,
    pub symbol: String,
    pub uri: String,
    pub decimals: u8,
    pub supply: u64,
    pub tax_bps: u16,
    pub split: SplitArgs,
}

#[event]
pub struct LinksUpdated {
    pub mint: Pubkey,
    pub website: String,
    pub telegram: String,
    pub x: String,
}
