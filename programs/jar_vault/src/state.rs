use anchor_lang::prelude::*;

pub const VAULT_AUTHORITY_SEED: &[u8] = b"vault_authority";
pub const MINT_VAULT_SEED: &[u8] = b"mint_vault";
pub const LOCK_VAULT_SEED: &[u8] = b"lock_vault";
pub const LOCK_SEED: &[u8] = b"lock";
pub const BURN_STATS_SEED: &[u8] = b"burn_stats";

/// Contabilità di custodia per un mint. Invariante I1:
/// `saldo(lock_vault) ≥ total_locked + jar_owed`, verificata on-chain alla fine di ogni
/// istruzione che muove token del vault.
#[account]
#[derive(InitSpace)]
pub struct MintVault {
    pub mint: Pubkey,
    pub token_program: Pubkey,
    pub lock_vault: Pubkey,
    /// Σ (amount − withdrawn) di tutte le posizioni di questo mint.
    pub total_locked: u64,
    /// Posizioni aperte (non ancora chiuse).
    pub open_positions: u64,
    pub bump: u8,
    pub lock_vault_bump: u8,
    /// Quota JAR dell'1% trattenuta dai `lock_jar` e non ancora versata al Tax Engine
    /// (`sweep_jar_owed`). Non appartiene a nessuna posizione.
    pub jar_owed: u64,
}

impl MintVault {
    /// Quanto il `lock_vault` deve contenere almeno (I1).
    pub fn required_balance(&self) -> Option<u64> {
        self.total_locked.checked_add(self.jar_owed)
    }
}

/// Una posizione LOCK. `owner` è chi ha depositato (e paga il rent), `beneficiary` è
/// l'unico che può ritirare. Il beneficiario è immutabile.
#[account]
#[derive(InitSpace)]
pub struct LockPosition {
    pub owner: Pubkey,
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    pub nonce: u64,
    /// Importo effettivamente ricevuto dal vault (al netto della transfer fee).
    pub amount: u64,
    pub withdrawn: u64,
    pub start_ts: i64,
    /// Con `cliff_ts == unlock_ts` è un lock semplice; altrimenti vesting lineare.
    pub cliff_ts: i64,
    pub unlock_ts: i64,
    /// Bonus di durata (jar_common::lock_bonus), fissato al deposito.
    pub multiplier_bps: u16,
    pub bump: u8,
}

impl LockPosition {
    pub fn unlocked(&self, now: i64) -> u64 {
        jar_common::vesting::vested(
            self.amount,
            self.start_ts,
            self.cliff_ts,
            self.unlock_ts,
            now,
        )
    }

    pub fn withdrawable(&self, now: i64) -> u64 {
        self.unlocked(now).saturating_sub(self.withdrawn)
    }

    pub fn remaining(&self) -> u64 {
        self.amount - self.withdrawn
    }
}

/// Statistiche pubbliche dei burn di un mint (usate anche dalla quota burn del Tax Engine).
#[account]
#[derive(InitSpace)]
pub struct BurnStats {
    pub mint: Pubkey,
    pub total_burned: u64,
    pub burn_count: u64,
    pub bump: u8,
}
