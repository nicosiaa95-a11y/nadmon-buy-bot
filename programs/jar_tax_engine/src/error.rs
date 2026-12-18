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
    #[msg("Solo il pubblicatore delle ricompense registrato nella governance")]
    NotRewardPublisher,
    #[msg("Numero del periodo diverso dal successivo atteso")]
    WrongEpoch,
    #[msg("Periodo non valido: deve finire nel passato e durare almeno un giorno")]
    InvalidPeriod,
    #[msg("Il periodo precedente è ancora nella finestra di contestazione")]
    PreviousEpochInWindow,
    #[msg("Importo oltre la quota ricompense disponibile")]
    ExceedsRewards,
    #[msg("Importo nullo")]
    ZeroAmount,
    #[msg("Periodo annullato o chiuso")]
    EpochNotActive,
    #[msg("Finestra di contestazione in corso: i claim non sono ancora aperti")]
    ClaimNotOpen,
    #[msg("Periodo di claim terminato")]
    ClaimClosed,
    #[msg("Prova di Merkle non valida")]
    InvalidProof,
    #[msg("Il totale dei claim supererebbe il totale del periodo")]
    EpochOverClaimed,
    #[msg("Finestra di contestazione terminata: il periodo non si può più annullare")]
    ChallengeWindowOver,
    #[msg("Periodo di claim non ancora terminato")]
    ClaimPeriodNotOver,
    #[msg("Il token non ha ancora un pool: graduation non avvenuta")]
    NotGraduated,
    #[msg("Account del pool Raydium non valido")]
    InvalidPoolAccount,
    #[msg("Pool Raydium con depositi o scambi disattivati")]
    PoolDisabled,
    #[msg("Esecuzione troppo ravvicinata: attendere l'intervallo minimo")]
    TooSoon,
    #[msg("Quota troppo piccola per aggiungere liquidità")]
    NothingToAdd,
    #[msg("Token JAR non ancora fissato nella governance: la quota JAR resta accumulata")]
    JarNotSet,
    #[msg("Per il token JAR stesso la quota si brucia con burn_jar_share")]
    UseBurnJarShare,
    #[msg("Questo non è il token JAR")]
    NotJarToken,
    #[msg("Nessuna quota JAR da usare")]
    NothingToBuyBack,
    #[msg("Auto-liquidità e buyback in pausa dai guardian")]
    Paused,
    #[msg("Nessun SOL da usare nel tesoro del buyback")]
    NothingInTreasury,
    #[msg("Il periodo non è ancora chiuso")]
    EpochNotClosed,
    #[msg("La rent della ricevuta torna solo a chi ha riscosso")]
    WrongClaimant,
}
