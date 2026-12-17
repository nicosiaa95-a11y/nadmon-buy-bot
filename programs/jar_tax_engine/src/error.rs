use anchor_lang::prelude::*;

#[error_code]
pub enum TaxError {
    #[msg("Il mint non usa la PDA del Tax Engine come autorità di raccolta")]
    NotJarMint,
    #[msg("Nessuna tassa da distribuire")]
    NothingToDistribute,
    #[msg("Nessuna quota del creatore da ritirare")]
    NothingToClaim,
    #[msg("Troppi account in un solo harvest")]
    TooManyAccounts,
    #[msg("Account non valido per l'harvest")]
    InvalidHarvestAccount,
    #[msg("Importo ricevuto diverso dall'atteso")]
    AmountMismatch,
    #[msg("Overflow aritmetico")]
    Overflow,
    #[msg("Invariante violata: saldo del conto del motore inferiore alle quote")]
    InvariantViolated,
}
