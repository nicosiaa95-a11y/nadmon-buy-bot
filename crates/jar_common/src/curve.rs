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
const _: () = assert!(CURVE_TOKENS + LP_TOKENS == LAUNCH_SUPPLY);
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
}
