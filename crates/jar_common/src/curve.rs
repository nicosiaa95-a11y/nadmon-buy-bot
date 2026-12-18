//! Curva del launchpad (ADR 0009): prodotto costante su riserve virtuali, uguale per
//! tutti i lanci e fissata nel codice.
//!
//! - Offerta di ogni lancio: 1 miliardo di token, 6 decimali.
//! - Sulla curva: 793,1 milioni; per il pool di Raydium alla graduation: 206,9 milioni.
//! - Riserve virtuali iniziali: 30 SOL e 1,073 miliardi di token. Venduti tutti i token
//!   della curva, la curva ha raccolto circa 85 SOL e il lancio è pronto per la graduation.
//! - Arrotondamenti sempre a favore della curva (I10/solvibilità: la curva può sempre
//!   ripagare chi rivende tutti i token in circolazione).
//! - Commissioni del protocollo in SOL: 1% su acquisti e vendite, 1,5% alla graduation.

pub const LAUNCH_DECIMALS: u8 = 6;
const UNIT: u64 = 1_000_000;
pub const LAUNCH_SUPPLY: u64 = 1_000_000_000 * UNIT;
pub const CURVE_TOKENS: u64 = 793_100_000 * UNIT;
pub const LP_TOKENS: u64 = LAUNCH_SUPPLY - CURVE_TOKENS;
pub const VIRTUAL_TOKEN_INIT: u64 = 1_073_000_000 * UNIT;
pub const VIRTUAL_SOL_INIT: u64 = 30 * 1_000_000_000;

pub const CURVE_FEE_BPS: u64 = 100;
pub const GRADUATION_FEE_BPS: u64 = 150;
const BPS: u64 = 10_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Curve {
    pub virtual_sol: u64,
    pub virtual_token: u64,
    /// SOL davvero raccolti (lamport).
    pub real_sol: u64,
    /// Token ancora in vendita sulla curva.
    pub real_token: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CurveError {
    ZeroAmount,
    SoldOut,
    TooManyTokens,
    Overflow,
}

impl Default for Curve {
    fn default() -> Self {
        Curve {
            virtual_sol: VIRTUAL_SOL_INIT,
            virtual_token: VIRTUAL_TOKEN_INIT,
            real_sol: 0,
            real_token: CURVE_TOKENS,
        }
    }
}

/// Commissione per difetto.
pub fn fee(amount: u64, bps: u64) -> u64 {
    ((amount as u128 * bps as u128) / BPS as u128) as u64
}

impl Curve {
    pub fn is_complete(&self) -> bool {
        self.real_token == 0
    }

    /// Acquisto con `sol_in` lamport (già al netto della commissione). Restituisce
    /// `(token, sol_usati)`: con l'ultimo acquisto si comprano solo i token rimasti e si
    /// usano solo i SOL necessari (arrotondati per eccesso).
    pub fn quote_buy(&self, sol_in: u64) -> Result<(u64, u64), CurveError> {
        if sol_in == 0 {
            return Err(CurveError::ZeroAmount);
        }
        if self.real_token == 0 {
            return Err(CurveError::SoldOut);
        }
        let vs = self.virtual_sol as u128;
        let vt = self.virtual_token as u128;
        let s = sol_in as u128;
        let out = vt * s / (vs + s);
        if out >= self.real_token as u128 {
            let t = self.real_token as u128;
            // Prezzo esatto dei token rimasti, per eccesso.
            let used = (vs * t).div_ceil(vt - t);
            return Ok((t as u64, used.min(s) as u64));
        }
        if out == 0 {
            return Err(CurveError::ZeroAmount);
        }
        Ok((out as u64, sol_in))
    }

    pub fn apply_buy(&mut self, tokens: u64, sol_used: u64) -> Result<(), CurveError> {
        self.virtual_sol = self
            .virtual_sol
            .checked_add(sol_used)
            .ok_or(CurveError::Overflow)?;
        self.real_sol = self
            .real_sol
            .checked_add(sol_used)
            .ok_or(CurveError::Overflow)?;
        self.virtual_token = self
            .virtual_token
            .checked_sub(tokens)
            .ok_or(CurveError::Overflow)?;
        self.real_token = self
            .real_token
            .checked_sub(tokens)
            .ok_or(CurveError::Overflow)?;
        Ok(())
    }

    /// Vendita di `tokens` (quelli effettivamente ricevuti dalla curva). Restituisce i
    /// lamport lordi (prima della commissione), per difetto.
    pub fn quote_sell(&self, tokens: u64) -> Result<u64, CurveError> {
        if tokens == 0 {
            return Err(CurveError::ZeroAmount);
        }
        let back = (self.real_token as u128) + tokens as u128;
        if back > CURVE_TOKENS as u128 {
            return Err(CurveError::TooManyTokens);
        }
        let vs = self.virtual_sol as u128;
        let vt = self.virtual_token as u128;
        let t = tokens as u128;
        let out = (vs * t / (vt + t)) as u64;
        if out == 0 {
            return Err(CurveError::ZeroAmount);
        }
        // Mai oltre quanto raccolto (vale per costruzione; difesa in profondità).
        Ok(out.min(self.real_sol))
    }

    pub fn apply_sell(&mut self, tokens: u64, sol_out: u64) -> Result<(), CurveError> {
        self.virtual_sol = self
            .virtual_sol
            .checked_sub(sol_out)
            .ok_or(CurveError::Overflow)?;
        self.real_sol = self
            .real_sol
            .checked_sub(sol_out)
            .ok_or(CurveError::Overflow)?;
        self.virtual_token = self
            .virtual_token
            .checked_add(tokens)
            .ok_or(CurveError::Overflow)?;
        self.real_token = self
            .real_token
            .checked_add(tokens)
            .ok_or(CurveError::Overflow)?;
        Ok(())
    }

    #[cfg(test)]
    fn k(&self) -> u128 {
        self.virtual_sol as u128 * self.virtual_token as u128
    }
}

// Verificate in compilazione: la curva non può vendere più dell'offerta né esaurire le
// sue riserve virtuali.
// ---------------------------------------------------------------------------------------
// Anti-sniper e ripartizione delle commissioni (ADR 0011).

/// Durata della protezione anti-sniper dall'apertura del lancio.
pub const SNIPER_WINDOW_SECS: i64 = 30 * 60;
/// Commissione d'acquisto al primo secondo: scende in linea retta fino a `CURVE_FEE_BPS`.
pub const SNIPER_START_FEE_BPS: u64 = 5_000;
/// Massimo di token per singolo acquisto durante la finestra (0,1% dell'offerta).
pub const SNIPER_MAX_TOKENS: u64 = 1_000_000 * UNIT;
/// Parte delle commissioni normali che va al buyback & burn di JAR (il resto a
/// `fee_receiver`). La commissione extra anti-sniper va tutta al buyback.
pub const BUYBACK_SHARE_BPS: u64 = 5_000;

/// Commissione d'acquisto in bps dopo `elapsed` secondi dall'apertura del lancio.
pub fn buy_fee_bps(elapsed: i64) -> u64 {
    if elapsed >= SNIPER_WINDOW_SECS {
        return CURVE_FEE_BPS;
    }
    let left = (SNIPER_WINDOW_SECS - elapsed.max(0)) as u64;
    CURVE_FEE_BPS + (SNIPER_START_FEE_BPS - CURVE_FEE_BPS) * left / SNIPER_WINDOW_SECS as u64
}

/// `true` se l'acquisto rientra nella finestra anti-sniper.
pub fn in_sniper_window(elapsed: i64) -> bool {
    elapsed < SNIPER_WINDOW_SECS
}

/// Divide una commissione `total` di cui `base` è la parte normale: (a `fee_receiver`,
/// al buyback JAR). Al buyback vanno `BUYBACK_SHARE_BPS` della parte normale (per eccesso)
/// e tutto l'extra. La somma è sempre esattamente `total`.
pub fn split_fee(total: u64, base: u64) -> (u64, u64) {
    let base = base.min(total);
    let to_receiver =
        base - (base as u128 * BUYBACK_SHARE_BPS as u128).div_ceil(BPS as u128) as u64;
    (to_receiver, total - to_receiver)
}

const _: () = assert!(CURVE_TOKENS + LP_TOKENS == LAUNCH_SUPPLY);
const _: () = assert!(SNIPER_START_FEE_BPS > CURVE_FEE_BPS && SNIPER_START_FEE_BPS < BPS);
const _: () = assert!(BUYBACK_SHARE_BPS <= BPS);
const _: () = assert!(VIRTUAL_TOKEN_INIT > CURVE_TOKENS);

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    const SOL: u64 = 1_000_000_000;

    /// Venduti tutti i token della curva, si sono raccolti circa 85 SOL.
    #[test]
    fn obiettivo_circa_85_sol() {
        let mut c = Curve::default();
        let (t, used) = c.quote_buy(1_000 * SOL).unwrap();
        assert_eq!(t, CURVE_TOKENS);
        c.apply_buy(t, used).unwrap();
        assert!(c.is_complete());
        assert!(
            c.real_sol > 84 * SOL && c.real_sol < 86 * SOL,
            "{}",
            c.real_sol
        );
        assert_eq!(c.quote_buy(SOL), Err(CurveError::SoldOut));
    }

    #[test]
    fn non_si_vende_piu_del_venduto() {
        let c = Curve::default();
        assert_eq!(c.quote_sell(1), Err(CurveError::TooManyTokens));
        assert_eq!(fee(1_000, CURVE_FEE_BPS), 10);
        assert_eq!(fee(99, CURVE_FEE_BPS), 0);
    }

    #[derive(Debug, Clone)]
    enum Op {
        Buy(u64),
        Sell(u64),
    }

    fn ops() -> impl Strategy<Value = Vec<Op>> {
        proptest::collection::vec(
            prop_oneof![
                (1u64..200 * SOL).prop_map(Op::Buy),
                (1u64..=CURVE_TOKENS).prop_map(Op::Sell),
            ],
            1..60,
        )
    }

    proptest! {
        /// Comprare e rivendere subito non fa mai guadagnare SOL.
        #[test]
        fn compra_e_rivendi_non_guadagna(pre in 0u64..80 * SOL, s in 1u64..100 * SOL) {
            let mut c = Curve::default();
            if pre > 0 {
                if let Ok((t, u)) = c.quote_buy(pre) { c.apply_buy(t, u).unwrap(); }
            }
            if let Ok((t, used)) = c.quote_buy(s) {
                c.apply_buy(t, used).unwrap();
                let back = c.quote_sell(t).unwrap_or(0);
                prop_assert!(back <= used);
            }
        }

        /// Su qualsiasi sequenza: k non decresce, real_sol = virtual_sol − 30 SOL, e la
        /// curva può sempre ripagare la vendita di tutti i token in circolazione.
        #[test]
        fn solvibilita_su_sequenze(seq in ops()) {
            let mut c = Curve::default();
            let mut sold: u64 = 0; // token in circolazione usciti dalla curva
            for op in seq {
                let k = c.k();
                match op {
                    Op::Buy(s) => {
                        if let Ok((t, u)) = c.quote_buy(s) {
                            prop_assert!(u <= s);
                            c.apply_buy(t, u).unwrap();
                            sold += t;
                        }
                    }
                    Op::Sell(x) => {
                        let x = x.min(sold);
                        if let Ok(o) = c.quote_sell(x) {
                            c.apply_sell(x, o).unwrap();
                            sold -= x;
                        }
                    }
                }
                prop_assert!(c.k() >= k);
                prop_assert_eq!(c.real_sol, c.virtual_sol - VIRTUAL_SOL_INIT);
                prop_assert_eq!(c.real_token + sold, CURVE_TOKENS);
                if sold > 0 {
                    let all = (c.virtual_sol as u128 * sold as u128
                        / (c.virtual_token as u128 + sold as u128)) as u64;
                    prop_assert!(all <= c.real_sol, "insolvente: {all} > {}", c.real_sol);
                }
            }
        }
    }

    #[test]
    fn commissione_anti_sniper_scende_fino_all_1_percento() {
        assert_eq!(buy_fee_bps(0), SNIPER_START_FEE_BPS);
        assert_eq!(buy_fee_bps(-5), SNIPER_START_FEE_BPS);
        assert_eq!(buy_fee_bps(SNIPER_WINDOW_SECS / 2), 100 + 4_900 / 2);
        assert_eq!(buy_fee_bps(SNIPER_WINDOW_SECS - 1), 100 + 4_900 / 1_800);
        assert_eq!(buy_fee_bps(SNIPER_WINDOW_SECS), CURVE_FEE_BPS);
        assert_eq!(buy_fee_bps(i64::MAX), CURVE_FEE_BPS);
        let mut prev = u64::MAX;
        for t in 0..=SNIPER_WINDOW_SECS {
            let f = buy_fee_bps(t);
            assert!(f <= prev);
            prev = f;
        }
    }

    #[test]
    fn ripartizione_commissioni() {
        assert_eq!(split_fee(100, 100), (50, 50));
        assert_eq!(split_fee(101, 101), (50, 51));
        assert_eq!(split_fee(5_000, 100), (50, 4_950));
        assert_eq!(split_fee(0, 0), (0, 0));
        assert_eq!(split_fee(1, 1), (0, 1));
        assert_eq!(split_fee(10, 20), (5, 5));
    }

    proptest::proptest! {
        #[test]
        fn ripartizione_esatta(total in 0u64..u64::MAX / 2, base in 0u64..u64::MAX / 2) {
            let (r, b) = split_fee(total, base);
            proptest::prop_assert_eq!(r + b, total);
            proptest::prop_assert!(r <= base.min(total) / 2);
        }
    }
}
