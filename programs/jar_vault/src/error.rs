use anchor_lang::prelude::*;

#[error_code]
pub enum VaultError {
    #[msg("Modulo vault in pausa: nuovi lock sospesi (i ritiri restano possibili)")]
    Paused,
    #[msg("Dati del mint non validi")]
    InvalidMint,
    #[msg("Il mint ha una freeze authority: non ammesso nel vault")]
    FreezeAuthorityNotAllowed,
    #[msg("Il mint ha un'estensione Token-2022 non ammessa")]
    ExtensionNotAllowed,
    #[msg("Transfer fee modificabile da un'autorità esterna: non ammessa nel vault")]
    MutableTransferFee,
    #[msg("Importo nullo")]
    ZeroAmount,
    #[msg("Il vault non ha ricevuto token")]
    NothingReceived,
    #[msg("La fine del lock deve essere nel futuro")]
    EndNotInFuture,
    #[msg("Il cliff deve essere tra l'inizio e la fine")]
    CliffOutOfRange,
    #[msg("Durata del lock oltre il massimo")]
    LockTooLong,
    #[msg("Importo oltre la quota sbloccata e non ancora ritirata")]
    ExceedsUnlocked,
    #[msg("La destinazione non può essere il vault")]
    DestinationIsVault,
    #[msg("Beneficiario non valido")]
    InvalidBeneficiary,
    #[msg("Posizione non ancora interamente ritirata")]
    PositionNotEmpty,
    #[msg("Overflow aritmetico")]
    Overflow,
    #[msg("Nessuna quota JAR da versare")]
    NothingToSweep,
    #[msg("Invariante violata: saldo del vault inferiore al totale bloccato più la quota JAR")]
    InvariantViolated,
}
