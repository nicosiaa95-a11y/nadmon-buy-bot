use anchor_lang::prelude::*;

pub const WITHHELD_AUTHORITY_SEED: &[u8] = b"withheld_authority";
pub const TAX_STATE_SEED: &[u8] = b"tax_state";
pub const ENGINE_VAULT_SEED: &[u8] = b"engine_vault";
pub const REWARD_EPOCH_SEED: &[u8] = b"reward_epoch";
pub const CLAIM_SEED: &[u8] = b"claim";
/// Tesoro SOL del buyback JAR (ADR 0011): PDA **di sistema** (senza dati) di questo
/// programma; riceve dal launchpad metà delle commissioni e l'extra anti-sniper. I SOL
/// escono solo con `buyback_jar_with_sol`, firmato dalla PDA, per comprare JAR e bruciarlo.
pub const SOL_TREASURY_SEED: &[u8] = b"sol_treasury";
/// Contatori del buyback con i SOL (`SolBuyback`).
pub const SOL_BUYBACK_SEED: &[u8] = b"sol_buyback";

/// Finestra di contestazione: i guardian possono annullare una radice per 24 h.
pub const CHALLENGE_WINDOW_SECS: i64 = 24 * 3600;
/// Periodo di claim dopo la finestra; poi le quote non riscosse tornano alle ricompense.
pub const CLAIM_PERIOD_SECS: i64 = 30 * 24 * 3600;
/// Durata minima di un periodo di ricompensa.
pub const MIN_EPOCH_SECS: i64 = 24 * 3600;

/// Auto-liquidità: lotto massimo per esecuzione, in bps della riserva di token del pool.
/// Con lotti così piccoli un sandwich costa all'attaccante più di quanto rende (commissione
/// del pool 0,25% e tassa del token ≥ 1% su entrambe le gambe; ADR 0010).
pub const MAX_LOT_BPS: u64 = 20;
/// Intervallo minimo tra due esecuzioni per lo stesso token (impedisce di sommare lotti
/// nello stesso blocco).
pub const MIN_LIQUIDITY_INTERVAL_SECS: i64 = 15 * 60;
/// Tolleranza dello swap rispetto alla quotazione calcolata on-chain (bps).
pub const SWAP_TOLERANCE_BPS: u64 = 200;

pub const EPOCH_ACTIVE: u8 = 0;
pub const EPOCH_CANCELLED: u8 = 1;
pub const EPOCH_CLOSED: u8 = 2;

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

    /// Ricompense già assegnate a periodi pubblicati e non ancora riscosse né restituite.
    pub rewards_reserved: u64,
    /// Numero del prossimo periodo da pubblicare.
    pub next_epoch: u64,
    /// Fine dell'ultimo periodo valido: il prossimo inizia da qui (alla creazione: la
    /// nascita del token).
    pub last_epoch_end_ts: i64,
    /// Fine della finestra di contestazione dell'ultimo periodo pubblicato.
    pub last_claim_start_ts: i64,
    pub total_rewards_claimed: u64,

    /// Auto-liquidità (ADR 0010): ultima esecuzione, token del secchio usati, LP bruciati.
    pub last_liquidity_ts: i64,
    pub total_liquidity_added: u64,
    pub total_lp_burned: u64,

    /// Buyback & burn JAR (ADR 0010): ultima esecuzione, token del secchio JAR venduti,
    /// JAR comprati e bruciati (per il token JAR stesso: bruciati direttamente).
    pub last_buyback_ts: i64,
    pub total_jar_sold: u64,
    pub total_jar_burned: u64,
}

impl TaxState {
    pub fn buckets(&self) -> Option<u64> {
        self.jar_pending
            .checked_add(self.rewards_pending)?
            .checked_add(self.creator_pending)?
            .checked_add(self.liquidity_pending)?
            .checked_add(self.rewards_reserved)
    }
}

/// Un periodo di ricompensa: radice di Merkle delle quote `(index, wallet, amount)`
/// calcolate dal tool pubblico `tools/snapshot` (saldo medio nel periodo, lock attribuiti
/// ai beneficiari). Invariante I4: `claimed ≤ total`.
#[account]
#[derive(InitSpace)]
pub struct RewardEpoch {
    pub mint: Pubkey,
    pub epoch: u64,
    pub root: [u8; 32],
    /// SHA-256 del file di dati pubblicato da cui è stata calcolata la radice.
    pub data_hash: [u8; 32],
    pub period_start_ts: i64,
    pub period_end_ts: i64,
    pub total: u64,
    pub claimed: u64,
    pub claims: u64,
    pub published_at: i64,
    pub claim_start_ts: i64,
    pub claim_end_ts: i64,
    pub status: u8,
    pub publisher: Pubkey,
    pub bump: u8,
}

/// Ricevuta di un claim: esiste una sola volta per riga (T21).
#[account]
#[derive(InitSpace)]
pub struct ClaimReceipt {
    pub epoch: Pubkey,
    pub index: u64,
    pub claimant: Pubkey,
    pub amount: u64,
    pub bump: u8,
}

/// Stato del buyback JAR con i SOL del tesoro (`SOL_TREASURY_SEED`). Nessuna autorità
/// può prelevare quei SOL: escono solo con `buyback_jar_with_sol`.
#[account]
#[derive(InitSpace)]
pub struct SolBuyback {
    pub last_buyback_ts: i64,
    /// Lamport spesi per comprare JAR.
    pub total_sol_spent: u64,
    /// JAR comprati e bruciati.
    pub total_jar_burned: u64,
    pub buybacks: u64,
    pub bump: u8,
    pub treasury_bump: u8,
}
