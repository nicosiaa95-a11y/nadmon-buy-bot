use anchor_lang::prelude::*;

#[error_code]
pub enum LaunchError {
    #[msg(
        "Modulo launchpad in pausa: nuovi lanci e acquisti sospesi (le vendite restano possibili)"
    )]
    Paused,
    #[msg("Solo il creatore del token può avviare il lancio")]
    NotCreator,
    #[msg("Il token non ha i parametri fissi del launchpad (offerta 1 miliardo, 6 decimali)")]
    WrongTokenParams,
    #[msg("Il conto della curva deve contenere l'intera offerta")]
    SupplyNotInCurve,
    #[msg("Lancio non attivo")]
    NotActive,
    #[msg("Importo nullo o troppo piccolo")]
    ZeroAmount,
    #[msg("Token della curva esauriti")]
    SoldOut,
    #[msg("Più token di quanti ne siano usciti dalla curva")]
    TooManyTokens,
    #[msg("Risultato sotto il minimo richiesto (slippage)")]
    Slippage,
    #[msg("Overflow aritmetico")]
    Overflow,
    #[msg("Invariante violata: la curva non copre SOL o token dovuti")]
    InvariantViolated,
    #[msg("Il lancio non è pronto per la graduation")]
    NotComplete,
    #[msg("Mint non ammesso")]
    InvalidMint,
    #[msg("Raydium ha disattivato la creazione di pool con questa configurazione")]
    PoolCreationDisabled,
    #[msg("SOL raccolti insufficienti per creare il pool")]
    InsufficientForPool,
    #[msg("Account Raydium non valido")]
    InvalidPoolAccount,
    #[msg("Anti-sniper: nei primi 30 minuti un acquisto non può superare 1 milione di token")]
    SniperCap,
}

impl From<jar_common::curve::CurveError> for LaunchError {
    fn from(e: jar_common::curve::CurveError) -> Self {
        use jar_common::curve::CurveError::*;
        match e {
            ZeroAmount => LaunchError::ZeroAmount,
            SoldOut => LaunchError::SoldOut,
            TooManyTokens => LaunchError::TooManyTokens,
            Overflow => LaunchError::Overflow,
        }
    }
}
