//! Bonus di durata dei lock (ADR 0002 §5): moltiplicatore **costante e pubblico** sul peso
//! delle posizioni bloccate, usato dalle ricompense a snapshot.
//!
//! | Durata del lock | Moltiplicatore |
//! |---|---|
//! | < 30 giorni | 1,00× |
//! | ≥ 30 giorni | 1,25× |
//! | ≥ 90 giorni | 1,50× |
//! | ≥ 180 giorni | 2,00× |

pub const BPS_ONE: u16 = 10_000;
const DAY: i64 = 86_400;

/// Tabella (durata minima in secondi, moltiplicatore in bps), in ordine decrescente.
pub const BONUS_TABLE: [(i64, u16); 3] =
    [(180 * DAY, 20_000), (90 * DAY, 15_000), (30 * DAY, 12_500)];

/// Moltiplicatore in bps per una durata di lock (`unlock_ts − start_ts`).
pub fn duration_multiplier_bps(duration_secs: i64) -> u16 {
    for (min, bps) in BONUS_TABLE {
        if duration_secs >= min {
            return bps;
        }
    }
    BPS_ONE
}

/// Peso di una posizione: `importo bloccato × moltiplicatore / 10 000` (per difetto).
pub fn weight(locked: u64, multiplier_bps: u16) -> u128 {
    (locked as u128) * (multiplier_bps as u128) / (BPS_ONE as u128)
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn soglie() {
        assert_eq!(duration_multiplier_bps(0), 10_000);
        assert_eq!(duration_multiplier_bps(30 * DAY - 1), 10_000);
        assert_eq!(duration_multiplier_bps(30 * DAY), 12_500);
        assert_eq!(duration_multiplier_bps(90 * DAY), 15_000);
        assert_eq!(duration_multiplier_bps(180 * DAY), 20_000);
        assert_eq!(duration_multiplier_bps(10 * 365 * DAY), 20_000);
        assert_eq!(duration_multiplier_bps(-5), 10_000);
    }

    proptest! {
        #[test]
        fn monotono_e_limitato(a in 0i64..400 * DAY, b in 0i64..400 * DAY) {
            let (lo, hi) = if a <= b { (a, b) } else { (b, a) };
            prop_assert!(duration_multiplier_bps(lo) <= duration_multiplier_bps(hi));
            prop_assert!((10_000..=20_000).contains(&duration_multiplier_bps(hi)));
        }

        #[test]
        fn peso_senza_overflow(x in any::<u64>(), d in 0i64..4000 * DAY) {
            let w = weight(x, duration_multiplier_bps(d));
            prop_assert!(w >= x as u128 && w <= 2 * x as u128);
        }
    }
}
