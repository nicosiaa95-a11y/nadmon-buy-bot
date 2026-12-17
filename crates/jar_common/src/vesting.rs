//! Calcolo dello sblocco di una posizione LOCK (lock semplice o vesting lineare con cliff).

use crate::constants::MAX_LOCK_DURATION_SECS;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ScheduleError {
    /// Il cliff è prima dell'inizio o dopo la fine.
    CliffOutOfRange,
    /// La fine non è nel futuro.
    EndNotInFuture,
    /// Durata oltre il massimo consentito.
    TooLong,
}

/// Valida i parametri di una nuova posizione. `start` è sempre l'istante del deposito.
pub fn validate_schedule(start: i64, cliff: i64, end: i64) -> Result<(), ScheduleError> {
    if end <= start {
        return Err(ScheduleError::EndNotInFuture);
    }
    if cliff < start || cliff > end {
        return Err(ScheduleError::CliffOutOfRange);
    }
    if end - start > MAX_LOCK_DURATION_SECS {
        return Err(ScheduleError::TooLong);
    }
    Ok(())
}

/// Quantità sbloccata all'istante `now`.
///
/// - prima del `cliff`: 0;
/// - da `end` in poi: tutto;
/// - in mezzo: lineare da `start` a `end` (arrotondato per difetto, a favore del vault).
///
/// Con `cliff == end` è un lock semplice: tutto si sblocca a `end`.
pub fn vested(amount: u64, start: i64, cliff: i64, end: i64, now: i64) -> u64 {
    if now < cliff {
        return 0;
    }
    if now >= end || end <= start {
        return amount;
    }
    let elapsed = (now - start) as u128; // now >= cliff >= start
    let total = (end - start) as u128;
    // amount * elapsed / total < amount perché elapsed < total: entra sempre in u64.
    ((amount as u128 * elapsed) / total) as u64
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn lock_semplice() {
        assert_eq!(vested(1000, 0, 100, 100, 99), 0);
        assert_eq!(vested(1000, 0, 100, 100, 100), 1000);
    }

    #[test]
    fn vesting_lineare_con_cliff() {
        assert_eq!(vested(1000, 0, 25, 100, 24), 0);
        assert_eq!(vested(1000, 0, 25, 100, 25), 250);
        assert_eq!(vested(1000, 0, 25, 100, 50), 500);
        assert_eq!(vested(1000, 0, 25, 100, 1_000), 1000);
    }

    #[test]
    fn validazione() {
        assert_eq!(
            validate_schedule(10, 10, 10),
            Err(ScheduleError::EndNotInFuture)
        );
        assert_eq!(
            validate_schedule(10, 9, 20),
            Err(ScheduleError::CliffOutOfRange)
        );
        assert_eq!(
            validate_schedule(10, 21, 20),
            Err(ScheduleError::CliffOutOfRange)
        );
        assert_eq!(
            validate_schedule(0, 0, MAX_LOCK_DURATION_SECS + 1),
            Err(ScheduleError::TooLong)
        );
        assert!(validate_schedule(0, 0, MAX_LOCK_DURATION_SECS).is_ok());
    }

    fn schedule() -> impl Strategy<Value = (u64, i64, i64, i64)> {
        (
            any::<u64>(),
            0i64..1_000_000_000,
            1i64..MAX_LOCK_DURATION_SECS,
        )
            .prop_flat_map(|(a, s, d)| {
                let e = s + d;
                (Just(a), Just(s), s..=e, Just(e))
            })
    }

    proptest! {
        /// I3: mai più dell'importo, mai qualcosa prima del cliff.
        #[test]
        fn mai_oltre_importo_e_niente_prima_del_cliff((a, s, c, e) in schedule(), now in -1_000i64..2_000_000_000) {
            let v = vested(a, s, c, e, now);
            prop_assert!(v <= a);
            if now < c { prop_assert_eq!(v, 0); }
            if now >= e { prop_assert_eq!(v, a); }
        }

        /// Monotonia nel tempo: lo sbloccato non diminuisce mai.
        #[test]
        fn monotono((a, s, c, e) in schedule(), t1 in 0i64..2_000_000_000, dt in 0i64..1_000_000_000) {
            prop_assert!(vested(a, s, c, e, t1) <= vested(a, s, c, e, t1 + dt));
        }

        /// Ogni schedule generata è valida.
        #[test]
        fn schedule_valide((_a, s, c, e) in schedule()) {
            prop_assert!(validate_schedule(s, c, e).is_ok());
        }
    }
}
