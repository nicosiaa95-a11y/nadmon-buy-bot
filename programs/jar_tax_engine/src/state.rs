use anchor_lang::prelude::*;

pub const WITHHELD_AUTHORITY_SEED: &[u8] = b"withheld_authority";
pub const TAX_STATE_SEED: &[u8] = b"tax_state";
pub const ENGINE_VAULT_SEED: &[u8] = b"engine_vault";

/// `jar_vault`: solo la sua PDA `["vault_authority"]` può chiedere rimborsi (T24).
pub const JAR_VAULT_ID: Pubkey = pubkey!("6YZHpcFpTn1cwCysxuUfAeD4qZWRnEsJdGUdEiXva9S9");
pub const VAULT_AUTHORITY_SEED: &[u8] = b"vault_authority";

/// Contabilità delle tasse di un token JAR. I token stanno tutti in un solo conto
/// (`engine_vault`), così le quote non pagano la tassa passando da un conto all'altro;
/// i "secchi" sono contatori. Invariante: `saldo(engine_vault) ≥ Σ secchi`.
#[account]
#[derive(InitSpace)]
pub struct TaxState {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub engine_vault: Pubkey,
    pub tax_bps: u16,
    pub burn_bps: u16,
    pub rewards_bps: u16,
    pub creator_bps: u16,
    pub liquidity_bps: u16,

    /// Quota dell'1% per il buyback & burn di JAR (riserva: nessuna uscita salvo lo
    /// swap verso JAR, che arriva con il pool di JAR).
    pub jar_pending: u64,
    /// Per le ricompense a snapshot (F2-3).
    pub rewards_pending: u64,
    /// Del creatore, ritirabile solo da lui (`claim_creator`).
    pub creator_pending: u64,
    /// Per l'auto-liquidità (Fase 3, quando il token ha il suo pool).
    pub liquidity_pending: u64,

    /// Totali storici (dashboard).
    pub total_collected: u64,
    pub total_burned: u64,
    pub total_jar: u64,
    pub total_rewards: u64,
    pub total_creator: u64,
    pub total_liquidity: u64,
    pub total_creator_claimed: u64,
    pub total_refunded: u64,
    pub distributions: u64,
    pub bump: u8,
}

impl TaxState {
    pub fn buckets(&self) -> Option<u64> {
        self.jar_pending
            .checked_add(self.rewards_pending)?
            .checked_add(self.creator_pending)?
            .checked_add(self.liquidity_pending)
    }
}
