//! Logica pura condivisa dai programmi JAR. Nessun accesso ad account: solo funzioni
//! deterministiche, testate in modo esaustivo (unit test + proptest) sull'host.

pub mod curve;
pub mod lock_bonus;
pub mod merkle;
pub mod mint_policy;
pub mod pause;
pub mod token_params;
pub mod vesting;

/// Costanti di protocollo. Sono **costanti del codice**, non parametri: cambiarle richiede
/// un upgrade del programma (visibile on-chain), non una transazione di governance.
pub mod constants {
    /// Durata massima di una singola pausa decisa dai guardian (72 h).
    pub const MAX_PAUSE_SECS: i64 = 72 * 3600;
    /// Finestra entro cui una nuova pausa conta come "consecutiva" alla precedente (24 h).
    pub const PAUSE_COOLDOWN_SECS: i64 = 24 * 3600;
    /// Numero massimo di pause consecutive senza intervento dell'admin con timelock.
    pub const MAX_CONSECUTIVE_PAUSES: u8 = 3;
    /// Timelock minimo per qualsiasi modifica di governance (24 h).
    pub const MIN_TIMELOCK_SECS: i64 = 24 * 3600;
    /// Timelock massimo (30 giorni): evita di bloccare la governance per sempre.
    pub const MAX_TIMELOCK_SECS: i64 = 30 * 24 * 3600;
    /// Numero massimo di guardian.
    pub const MAX_GUARDIANS: usize = 7;
    /// Durata massima di un lock (10 anni).
    pub const MAX_LOCK_DURATION_SECS: i64 = 10 * 365 * 24 * 3600;
    /// Identificativi dei moduli pausabili.
    pub const MODULE_VAULT: u8 = 0;
    pub const MODULE_LAUNCHPAD: u8 = 1;
    pub const MODULE_TAX: u8 = 2;
    pub const MODULE_COUNT: u8 = 3;
}
