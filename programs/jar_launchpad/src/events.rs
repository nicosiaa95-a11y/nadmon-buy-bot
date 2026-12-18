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
    /// Commissione totale pagata; `buyback_fee` è la parte andata al buyback JAR.
    pub fee: u64,
    pub buyback_fee: u64,
    /// Commissione applicata in bps (anti-sniper nei primi 30 minuti, poi 100).
    pub fee_bps: u16,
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

#[event]
pub struct Graduated {
    pub mint: Pubkey,
    /// Stato del pool Raydium (PDA `["pool", mint]` di questo programma).
    pub pool: Pubkey,
    pub lp_mint: Pubkey,
    pub sol_to_pool: u64,
    pub tokens_to_pool: u64,
    /// Commissione di graduation (1,5% dei SOL raccolti).
    pub fee: u64,
    /// Costo di creazione del pool pagato a Raydium.
    pub raydium_fee: u64,
    /// LP bruciati: tutti quelli ricevuti.
    pub lp_burned: u64,
    /// Token rimasti sulla curva (es. donazioni) bruciati.
    pub tokens_burned: u64,
    /// Lamport del margine per gli account non spesi, inviati a `fee_receiver`.
    pub reserve_leftover: u64,
}

/// La curva esaurita torna aperta perché la graduation non è avvenuta entro il termine.
#[event]
pub struct LaunchReopened {
    pub mint: Pubkey,
}
