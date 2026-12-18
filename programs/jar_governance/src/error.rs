use anchor_lang::prelude::*;

#[error_code]
pub enum GovError {
    #[msg("Solo l'upgrade authority del programma può inizializzare")]
    NotUpgradeAuthority,
    #[msg("Solo l'admin")]
    NotAdmin,
    #[msg("Admin non valido")]
    InvalidAdmin,
    #[msg("Pubblicatore delle ricompense non valido")]
    InvalidRewardPublisher,
    #[msg("Destinatario delle commissioni non valido")]
    InvalidFeeReceiver,
    #[msg("Elenco dei guardian non valido")]
    InvalidGuardians,
    #[msg("Soglia dei guardian non valida")]
    InvalidThreshold,
    #[msg("Guardian duplicato")]
    DuplicateGuardian,
    #[msg("Il firmatario non è un guardian")]
    NotGuardian,
    #[msg("Ogni guardian passato deve firmare")]
    GuardianMustSign,
    #[msg("Soglia dei guardian non raggiunta")]
    GuardianThresholdNotMet,
    #[msg("Timelock fuori dai limiti")]
    InvalidTimelock,
    #[msg("Timelock non ancora trascorso")]
    TimelockNotElapsed,
    #[msg("Durata della pausa non valida (massimo 72 h)")]
    InvalidPauseDuration,
    #[msg("Troppe pause consecutive: serve l'admin con timelock")]
    TooManyConsecutivePauses,
    #[msg("Modulo errato")]
    WrongModule,
    #[msg("Questa modifica richiede un'altra istruzione di esecuzione")]
    WrongInstructionForChange,
    #[msg("Account mancante")]
    MissingAccount,
    #[msg("Mint errato")]
    WrongMint,
    #[msg("Mint non ammesso (estensioni vietate)")]
    MintNotAllowed,
    #[msg("Tipo di asset non valido")]
    InvalidQuoteKind,
    #[msg("Destinatario della rent errato")]
    WrongRentReceiver,
    #[msg("Overflow aritmetico")]
    Overflow,
    #[msg("Modifica proposta da un amministratore poi sostituito: non è più eseguibile")]
    StaleAdminEpoch,
    #[msg("Asset già presente nel registro")]
    QuoteAssetAlreadyRegistered,
    #[msg("Il token JAR è già stato fissato e non si può cambiare")]
    JarMintAlreadySet,
    #[msg("Il token JAR deve essere già graduato sul launchpad JAR")]
    JarNotGraduated,
}
