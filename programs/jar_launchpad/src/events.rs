use anchor_lang::prelude::*;

#[event]
pub struct LaunchCreated {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub curve_vault: Pubkey,
}

#[event]
pub struct CurveTrade {
    pub mint: Pubkey,
    pub trader: Pubkey,
    pub is_buy: bool,
    /// Token usciti dalla curva (acquisto) o entrati nella curva (vendita, al netto della
    /// tassa del token).
    pub tokens: u64,
    /// Lamport entrati (acquisto) o usciti lordi (vendita) dalla curva.
    pub sol: u64,
    pub fee: u64,
    pub virtual_sol: u64,
    pub virtual_token: u64,
    pub real_sol: u64,
    pub real_token: u64,
}

#[event]
pub struct LaunchCompleted {
    pub mint: Pubkey,
    pub real_sol: u64,
}
