//! Regole dei token creati con `jar_factory` (ADR 0001, ADR 0005): tassa, ripartizione,
//! metadati e link social. Tutto è validato on-chain con queste funzioni pure.

/// Tassa minima: l'1% per il buyback & burn di JAR, fisso per sempre.
pub const JAR_BURN_BPS: u16 = 100;
/// Tassa massima di un token JAR (10%).
pub const MAX_TOKEN_TAX_BPS: u16 = 1_000;
pub const BPS_DENOMINATOR: u16 = 10_000;

pub const MAX_NAME_LEN: usize = 32;
pub const MAX_SYMBOL_LEN: usize = 10;
pub const MAX_URI_LEN: usize = 200;
pub const MAX_WEBSITE_LEN: usize = 100;
pub const MAX_TELEGRAM_LEN: usize = 80;
pub const MAX_X_LEN: usize = 40;
pub const MAX_DECIMALS: u8 = 9;

/// Ripartizione della parte di tassa **sopra** l'1% JAR, in bps (somma = 10 000).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Split {
    /// Bruciata (token stesso).
    pub burn_bps: u16,
    /// Ai detentori, comprese le posizioni bloccate (ricompense a snapshot).
    pub rewards_bps: u16,
    /// Al creatore.
    pub creator_bps: u16,
    /// Auto-liquidità, con LP bruciati.
    pub liquidity_bps: u16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ParamError {
    TaxOutOfRange,
    SplitNotComplete,
    InvalidName,
    InvalidSymbol,
    InvalidUri,
    InvalidDecimals,
    ZeroSupply,
    InvalidWebsite,
    InvalidTelegram,
    InvalidX,
}

pub fn validate_tax(tax_bps: u16, split: &Split) -> Result<(), ParamError> {
    if !(JAR_BURN_BPS..=MAX_TOKEN_TAX_BPS).contains(&tax_bps) {
        return Err(ParamError::TaxOutOfRange);
    }
    let sum = split.burn_bps as u32
        + split.rewards_bps as u32
        + split.creator_bps as u32
        + split.liquidity_bps as u32;
    if sum != BPS_DENOMINATOR as u32 {
        return Err(ParamError::SplitNotComplete);
    }
    Ok(())
}

/// Caratteri ammessi in un URL (RFC 3986, senza spazi, virgolette né `<>\^`{|}`).
fn url_char(c: u8) -> bool {
    c.is_ascii_alphanumeric() || b"-._~:/?#[]@!$&'()*+,;=%".contains(&c)
}

fn url_ok(s: &str, prefixes: &[&str], max: usize) -> bool {
    s.len() <= max
        && prefixes
            .iter()
            .any(|p| s.len() > p.len() && s.starts_with(p))
        && s.bytes().all(url_char)
}

pub fn validate_metadata(
    name: &str,
    symbol: &str,
    uri: &str,
    decimals: u8,
    supply: u64,
) -> Result<(), ParamError> {
    if name.is_empty()
        || name.len() > MAX_NAME_LEN
        || name.chars().any(|c| c.is_control())
        || name.trim() != name
    {
        return Err(ParamError::InvalidName);
    }
    if symbol.is_empty()
        || symbol.len() > MAX_SYMBOL_LEN
        || !symbol
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'$')
    {
        return Err(ParamError::InvalidSymbol);
    }
    if !url_ok(uri, &["https://", "ipfs://", "ar://"], MAX_URI_LEN) {
        return Err(ParamError::InvalidUri);
    }
    if decimals > MAX_DECIMALS {
        return Err(ParamError::InvalidDecimals);
    }
    if supply == 0 {
        return Err(ParamError::ZeroSupply);
    }
    Ok(())
}

fn handle_ok(s: &str, min: usize, max: usize, extra: &[u8]) -> bool {
    (min..=max).contains(&s.len())
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_' || extra.contains(&c))
}

/// Link social: ogni campo può essere vuoto (nessun link).
/// - sito: `https://…`;
/// - Telegram: `https://t.me/<nome o invito>`;
/// - X: `https://x.com/<utente>` o `https://twitter.com/<utente>` (utente di 1–15 caratteri).
pub fn validate_links(website: &str, telegram: &str, x: &str) -> Result<(), ParamError> {
    if !website.is_empty() && !url_ok(website, &["https://"], MAX_WEBSITE_LEN) {
        return Err(ParamError::InvalidWebsite);
    }
    if !telegram.is_empty() {
        let ok = telegram.len() <= MAX_TELEGRAM_LEN
            && telegram
                .strip_prefix("https://t.me/")
                .is_some_and(|h| handle_ok(h, 1, 64, b"+-"));
        if !ok {
            return Err(ParamError::InvalidTelegram);
        }
    }
    if !x.is_empty() {
        let h = x
            .strip_prefix("https://x.com/")
            .or_else(|| x.strip_prefix("https://twitter.com/"));
        if !(x.len() <= MAX_X_LEN && h.is_some_and(|h| handle_ok(h, 1, 15, b""))) {
            return Err(ParamError::InvalidX);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    const S: Split = Split {
        burn_bps: 2_500,
        rewards_bps: 2_500,
        creator_bps: 2_500,
        liquidity_bps: 2_500,
    };

    #[test]
    fn tassa() {
        assert_eq!(validate_tax(99, &S), Err(ParamError::TaxOutOfRange));
        assert_eq!(validate_tax(1_001, &S), Err(ParamError::TaxOutOfRange));
        assert!(validate_tax(100, &S).is_ok());
        assert!(validate_tax(1_000, &S).is_ok());
        let mut bad = S;
        bad.creator_bps += 1;
        assert_eq!(validate_tax(500, &bad), Err(ParamError::SplitNotComplete));
        let all_burn = Split {
            burn_bps: 10_000,
            ..Default::default()
        };
        assert!(validate_tax(300, &all_burn).is_ok());
    }

    #[test]
    fn metadati() {
        assert!(validate_metadata("Jar Token", "JAR", "https://a.b/m.json", 6, 1).is_ok());
        assert!(validate_metadata("J", "$J", "ipfs://bafy", 0, 1).is_ok());
        assert_eq!(
            validate_metadata("", "J", "https://a", 6, 1),
            Err(ParamError::InvalidName)
        );
        assert_eq!(
            validate_metadata(" J", "J", "https://a", 6, 1),
            Err(ParamError::InvalidName)
        );
        assert_eq!(
            validate_metadata("J\n", "J", "https://a", 6, 1),
            Err(ParamError::InvalidName)
        );
        assert_eq!(
            validate_metadata(&"a".repeat(33), "J", "https://a", 6, 1),
            Err(ParamError::InvalidName)
        );
        assert_eq!(
            validate_metadata("J", "J J", "https://a", 6, 1),
            Err(ParamError::InvalidSymbol)
        );
        assert_eq!(
            validate_metadata("J", "ABCDEFGHIJK", "https://a", 6, 1),
            Err(ParamError::InvalidSymbol)
        );
        assert_eq!(
            validate_metadata("J", "J", "http://a", 6, 1),
            Err(ParamError::InvalidUri)
        );
        assert_eq!(
            validate_metadata("J", "J", "https://", 6, 1),
            Err(ParamError::InvalidUri)
        );
        assert_eq!(
            validate_metadata("J", "J", "https://a b", 6, 1),
            Err(ParamError::InvalidUri)
        );
        assert_eq!(
            validate_metadata("J", "J", "https://a", 10, 1),
            Err(ParamError::InvalidDecimals)
        );
        assert_eq!(
            validate_metadata("J", "J", "https://a", 6, 0),
            Err(ParamError::ZeroSupply)
        );
    }

    #[test]
    fn link() {
        assert!(validate_links("", "", "").is_ok());
        assert!(validate_links(
            "https://jar.fun",
            "https://t.me/jar_fun",
            "https://x.com/jar"
        )
        .is_ok());
        assert!(validate_links("", "https://t.me/+AbC-12", "https://twitter.com/a_1").is_ok());
        assert_eq!(
            validate_links("http://jar.fun", "", ""),
            Err(ParamError::InvalidWebsite)
        );
        assert_eq!(
            validate_links("javascript:alert(1)", "", ""),
            Err(ParamError::InvalidWebsite)
        );
        assert_eq!(
            validate_links("https://a\"onload=", "", ""),
            Err(ParamError::InvalidWebsite)
        );
        assert_eq!(
            validate_links("", "https://t.me/", ""),
            Err(ParamError::InvalidTelegram)
        );
        assert_eq!(
            validate_links("", "https://evil.com/t.me/x", ""),
            Err(ParamError::InvalidTelegram)
        );
        assert_eq!(
            validate_links("", "https://t.me/a/b", ""),
            Err(ParamError::InvalidTelegram)
        );
        assert_eq!(
            validate_links("", "", "https://x.com/abcdefghijklmnop"),
            Err(ParamError::InvalidX)
        );
        assert_eq!(
            validate_links("", "", "https://x.com.evil.io/a"),
            Err(ParamError::InvalidX)
        );
    }

    proptest! {
        #[test]
        fn link_validi_rispettano_i_limiti(w in ".{0,120}", t in ".{0,90}", x in ".{0,50}") {
            if validate_links(&w, &t, &x).is_ok() {
                prop_assert!(w.len() <= MAX_WEBSITE_LEN && t.len() <= MAX_TELEGRAM_LEN && x.len() <= MAX_X_LEN);
                prop_assert!(w.is_empty() || w.starts_with("https://"));
                prop_assert!(t.is_empty() || t.starts_with("https://t.me/"));
                prop_assert!(w.is_ascii() && t.is_ascii() && x.is_ascii());
            }
        }

        #[test]
        fn tassa_accettata_solo_nel_range(bps in any::<u16>(), a in 0u16..=10_000) {
            let s = Split { burn_bps: a, rewards_bps: 10_000 - a, ..Default::default() };
            prop_assert_eq!(validate_tax(bps, &s).is_ok(), (100..=1_000).contains(&bps));
        }
    }
}
