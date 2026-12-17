use anchor_lang::prelude::*;

#[error_code]
pub enum FactoryError {
    #[msg("Tassa fuori dal range 1%–10%")]
    TaxOutOfRange,
    #[msg("La ripartizione della tassa deve sommare a 10 000 bps")]
    SplitNotComplete,
    #[msg("Nome non valido (1–32 byte, senza caratteri di controllo né spazi ai bordi)")]
    InvalidName,
    #[msg("Simbolo non valido (1–10 caratteri alfanumerici o $)")]
    InvalidSymbol,
    #[msg("URI non valido (https://, ipfs:// o ar://, max 200)")]
    InvalidUri,
    #[msg("Decimali oltre 9")]
    InvalidDecimals,
    #[msg("Offerta nulla")]
    ZeroSupply,
    #[msg("Sito non valido (https://, max 100)")]
    InvalidWebsite,
    #[msg("Link Telegram non valido (https://t.me/...)")]
    InvalidTelegram,
    #[msg("Link X non valido (https://x.com/utente)")]
    InvalidX,
    #[msg("Solo il creatore può modificare i link")]
    NotCreator,
    #[msg("Overflow nel calcolo delle dimensioni")]
    Overflow,
}
