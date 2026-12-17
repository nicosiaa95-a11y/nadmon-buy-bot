use anchor_lang::prelude::*;

#[event]
pub struct MintVaultCreated {
    pub mint: Pubkey,
    pub lock_vault: Pubkey,
    pub token_program: Pubkey,
}

#[event]
pub struct Locked {
    pub position: Pubkey,
    pub owner: Pubkey,
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    /// Importo inviato dall'utente.
    pub sent: u64,
    /// Importo accreditato (ricevuto dal vault, al netto della transfer fee).
    pub credited: u64,
    pub start_ts: i64,
    pub cliff_ts: i64,
    pub unlock_ts: i64,
    pub multiplier_bps: u16,
}

#[event]
pub struct Withdrawn {
    pub position: Pubkey,
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub withdrawn_total: u64,
    pub remaining: u64,
}

#[event]
pub struct PositionClosed {
    pub position: Pubkey,
    pub owner: Pubkey,
}

#[event]
pub struct Burned {
    pub mint: Pubkey,
    pub burner: Pubkey,
    pub amount: u64,
    pub total_burned: u64,
    pub supply_after: u64,
}

/// Un `lock_jar`: tassa rimborsata e quota JAR dell'1% messa da parte.
#[event]
pub struct JarLockFee {
    pub position: Pubkey,
    pub mint: Pubkey,
    pub sent: u64,
    pub jar_cut: u64,
    pub jar_owed: u64,
}

/// Versamento al Tax Engine della quota JAR accumulata.
#[event]
pub struct JarOwedSwept {
    pub mint: Pubkey,
    pub amount: u64,
}
