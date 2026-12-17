//! Regole della pausa dei guardian: durata limitata, scadenza automatica, limite di pause consecutive.

use crate::constants::{MAX_CONSECUTIVE_PAUSES, MAX_PAUSE_SECS, PAUSE_COOLDOWN_SECS};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PauseError {
    /// Durata nulla o oltre `MAX_PAUSE_SECS`.
    InvalidDuration,
    /// Troppe pause consecutive: serve l'admin con timelock per azzerare il contatore.
    TooManyConsecutive,
}

/// Stato rilevante di un modulo.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct PauseView {
    pub paused_until: i64,
    pub consecutive: u8,
}

impl PauseView {
    pub fn is_paused(&self, now: i64) -> bool {
        now < self.paused_until
    }
}

/// Calcola il nuovo stato dopo una pausa richiesta dai guardian all'istante `now`.
/// Una pausa iniziata entro `PAUSE_COOLDOWN_SECS` dalla fine della precedente è "consecutiva".
pub fn apply_pause(cur: PauseView, now: i64, duration: i64) -> Result<PauseView, PauseError> {
    if duration <= 0 || duration > MAX_PAUSE_SECS {
        return Err(PauseError::InvalidDuration);
    }
    let consecutive =
        if cur.paused_until > 0 && now < cur.paused_until.saturating_add(PAUSE_COOLDOWN_SECS) {
            cur.consecutive.saturating_add(1)
        } else {
            1
        };
    if consecutive > MAX_CONSECUTIVE_PAUSES {
        return Err(PauseError::TooManyConsecutive);
    }
    Ok(PauseView {
        paused_until: now + duration,
        consecutive,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn durata_limitata() {
        let s = PauseView::default();
        assert_eq!(apply_pause(s, 0, 0), Err(PauseError::InvalidDuration));
        assert_eq!(
            apply_pause(s, 0, MAX_PAUSE_SECS + 1),
            Err(PauseError::InvalidDuration)
        );
        let p = apply_pause(s, 100, MAX_PAUSE_SECS).unwrap();
        assert!(p.is_paused(100));
        assert!(!p.is_paused(100 + MAX_PAUSE_SECS), "la pausa scade da sola");
    }

    #[test]
    fn massimo_tre_pause_consecutive() {
        let mut s = PauseView::default();
        let mut now = 0;
        for i in 1..=MAX_CONSECUTIVE_PAUSES {
            s = apply_pause(s, now, MAX_PAUSE_SECS).unwrap();
            assert_eq!(s.consecutive, i);
            now = s.paused_until; // ripausa appena scade
        }
        assert_eq!(apply_pause(s, now, 10), Err(PauseError::TooManyConsecutive));
        // Dopo il cooldown il contatore riparte.
        let later = s.paused_until + PAUSE_COOLDOWN_SECS;
        assert_eq!(apply_pause(s, later, 10).unwrap().consecutive, 1);
    }

    proptest! {
        /// Con qualsiasi sequenza di pause, un modulo non resta mai in pausa più di
        /// MAX_CONSECUTIVE_PAUSES * MAX_PAUSE_SECS + ritardi tra una pausa e l'altra.
        #[test]
        fn nessuna_pausa_infinita(steps in proptest::collection::vec((0i64..PAUSE_COOLDOWN_SECS, 1i64..=MAX_PAUSE_SECS), 1..50)) {
            let mut s = PauseView::default();
            let mut now = 0i64;
            let mut streak_start: Option<i64> = None;
            for (gap, dur) in steps {
                now += gap;
                if let Ok(n) = apply_pause(s, now, dur) {
                    if n.consecutive == 1 { streak_start = Some(now); }
                    s = n;
                    let start = streak_start.unwrap();
                    prop_assert!(s.paused_until - start <= (MAX_CONSECUTIVE_PAUSES as i64) * (MAX_PAUSE_SECS + PAUSE_COOLDOWN_SECS));
                }
            }
        }
    }
}
