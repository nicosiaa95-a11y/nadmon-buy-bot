//! # jar-snapshot
//!
//! Calcolo **deterministico** delle ricompense di un periodo (ADR 0008). Chiunque, con
//! lo stesso file di dati, ottiene la stessa radice: così la radice pubblicata on-chain
//! si può verificare durante la finestra di contestazione.
//!
//! Regole:
//! - **peso** di un wallet = saldo medio nel periodo `[period_start, period_end)` (T20:
//!   chi compra un attimo prima della fine pesa quasi zero), sommando tutti i suoi conti;
//! - le posizioni bloccate in `jar_vault` contano per il **beneficiario**, con il bonus
//!   di durata (`multiplier_bps`); il `lock_vault` e gli altri conti dei programmi sono
//!   esclusi (`excluded_wallets`, I11);
//! - quota = `⌊total × peso / Σ pesi⌋`; il resto dell'arrotondamento non viene
//!   assegnato e resta nella quota ricompense;
//! - righe ordinate per wallet (byte), indici consecutivi, righe a zero escluse.
//!
//! Il file di dati (`Input`) contiene la storia dei saldi ricostruita dalle transazioni
//! del mint: lo produce `web/src/lib/snapshot.ts` (`npm run rewards -- prepara`), verificato
//! end-to-end su Surfpool da `web/tests/chain/rewards-pipeline.test.ts`.

use std::collections::BTreeMap;

use jar_common::merkle::{self, Hash32};
use serde::{Deserialize, Serialize};
use solana_sha256_hasher::hashv;

pub const BPS: u128 = 10_000;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Timeline {
    /// Valore all'inizio del periodo.
    pub initial: u64,
    /// `(istante, nuovo valore)` in ordine di tempo non decrescente.
    #[serde(default)]
    pub changes: Vec<(i64, u64)>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct HolderInput {
    /// Proprietario del conto token (base58).
    pub wallet: String,
    pub balance: Timeline,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LockInput {
    /// Indirizzo della `LockPosition` (base58), solo per tracciabilità.
    pub position: String,
    pub beneficiary: String,
    pub multiplier_bps: u16,
    /// `amount − withdrawn` nel tempo.
    pub remaining: Timeline,
}

/// Controllo di coerenza I11 alla fine del periodo.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LockCheck {
    pub lock_vault_balance: u64,
    pub jar_owed: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Input {
    pub mint: String,
    pub epoch: u64,
    pub period_start: i64,
    pub period_end: i64,
    /// Quota da distribuire (≤ `rewards_pending` on-chain).
    pub total: u64,
    #[serde(default)]
    pub excluded_wallets: Vec<String>,
    pub holders: Vec<HolderInput>,
    #[serde(default)]
    pub locks: Vec<LockInput>,
    pub lock_check: Option<LockCheck>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Claim {
    pub index: u64,
    pub wallet: String,
    pub amount: u64,
    /// Fratelli della prova di Merkle, in esadecimale.
    pub proof: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Output {
    pub mint: String,
    pub epoch: u64,
    pub period_start: i64,
    pub period_end: i64,
    /// Somma delle quote assegnate: è il `total` da pubblicare on-chain.
    pub total: u64,
    pub root: String,
    /// SHA-256 del file di dati: da pubblicare on-chain come `data_hash`.
    pub data_hash: String,
    pub claims: Vec<Claim>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SnapshotError {
    InvalidPeriod,
    InvalidAddress(String),
    UnsortedTimeline(String),
    InvalidMultiplier(String),
    LockCheckFailed { expected: u128, found: u128 },
    MissingLockCheck,
    Json(String),
}

impl std::fmt::Display for SnapshotError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{self:?}")
    }
}

impl std::error::Error for SnapshotError {}

pub fn decode_address(s: &str) -> Result<Hash32, SnapshotError> {
    let v = bs58::decode(s)
        .into_vec()
        .map_err(|_| SnapshotError::InvalidAddress(s.into()))?;
    v.try_into()
        .map_err(|_| SnapshotError::InvalidAddress(s.into()))
}

pub fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

pub fn sha256(data: &[u8]) -> Hash32 {
    hashv(&[data]).to_bytes()
}

/// `∫ valore dt` su `[start, end)`.
pub fn integral(t: &Timeline, start: i64, end: i64) -> Result<u128, String> {
    let mut value = t.initial as u128;
    let mut cursor = start;
    let mut acc: u128 = 0;
    let mut last_ts = i64::MIN;
    for &(ts, v) in &t.changes {
        if ts < last_ts {
            return Err(format!("istante {ts} dopo {last_ts}"));
        }
        last_ts = ts;
        if ts >= end {
            break;
        }
        if ts > cursor {
            acc += value * (ts - cursor) as u128;
            cursor = ts;
        }
        value = v as u128;
    }
    if end > cursor {
        acc += value * (end - cursor) as u128;
    }
    Ok(acc)
}

/// Valore alla fine del periodo (ultimo cambiamento prima di `end`).
pub fn value_at_end(t: &Timeline, end: i64) -> u64 {
    t.changes
        .iter()
        .take_while(|(ts, _)| *ts < end)
        .last()
        .map(|(_, v)| *v)
        .unwrap_or(t.initial)
}

/// `⌊a × b / c⌋` senza overflow (prodotto a 256 bit). `c > 0`.
pub fn mul_div(a: u128, b: u128, c: u128) -> u128 {
    assert!(c > 0);
    // a × b in (hi, lo), ciascuno a 128 bit.
    let (a1, a0) = (a >> 64, a & u64::MAX as u128);
    let (b1, b0) = (b >> 64, b & u64::MAX as u128);
    let p00 = a0 * b0;
    let p01 = a0 * b1;
    let p10 = a1 * b0;
    let p11 = a1 * b1;
    let mid = (p00 >> 64) + (p01 & u64::MAX as u128) + (p10 & u64::MAX as u128);
    let lo = (p00 & u64::MAX as u128) | (mid << 64);
    let hi = p11 + (p01 >> 64) + (p10 >> 64) + (mid >> 64);
    // Divisione lunga bit per bit.
    let mut q: u128 = 0;
    let mut r: u128 = 0;
    for i in (0..256).rev() {
        let bit = if i >= 128 {
            (hi >> (i - 128)) & 1
        } else {
            (lo >> i) & 1
        };
        let overflow = r >> 127;
        r = (r << 1) | bit;
        if overflow == 1 || r >= c {
            r = r.wrapping_sub(c);
            if i < 128 {
                q |= 1 << i;
            }
        }
    }
    q
}

/// Pesi per wallet: saldo medio (in unità di token × 10 000 per il bonus dei lock).
pub fn weights(input: &Input) -> Result<BTreeMap<Hash32, u128>, SnapshotError> {
    let (start, end) = (input.period_start, input.period_end);
    if end <= start {
        return Err(SnapshotError::InvalidPeriod);
    }
    let excluded: Vec<Hash32> = input
        .excluded_wallets
        .iter()
        .map(|w| decode_address(w))
        .collect::<Result<_, _>>()?;
    let mut acc: BTreeMap<Hash32, u128> = BTreeMap::new();
    for h in &input.holders {
        let w = decode_address(&h.wallet)?;
        let i = integral(&h.balance, start, end).map_err(SnapshotError::UnsortedTimeline)?;
        if excluded.contains(&w) {
            continue;
        }
        *acc.entry(w).or_default() += i * BPS;
    }
    let mut locked_at_end: u128 = 0;
    for l in &input.locks {
        let b = decode_address(&l.beneficiary)?;
        if !(10_000..=20_000).contains(&l.multiplier_bps) {
            return Err(SnapshotError::InvalidMultiplier(l.position.clone()));
        }
        // Ogni cronologia viene validata, anche quelle dei wallet esclusi.
        let i = integral(&l.remaining, start, end).map_err(SnapshotError::UnsortedTimeline)?;
        locked_at_end += value_at_end(&l.remaining, end) as u128;
        if excluded.contains(&b) {
            continue;
        }
        *acc.entry(b).or_default() += i * l.multiplier_bps as u128;
    }
    // I11: con posizioni bloccate il controllo di coerenza è obbligatorio (ADR 0002).
    if !input.locks.is_empty() && input.lock_check.is_none() {
        return Err(SnapshotError::MissingLockCheck);
    }
    if let Some(c) = &input.lock_check {
        let expected = c.lock_vault_balance as u128;
        let found = locked_at_end + c.jar_owed as u128;
        if expected != found {
            return Err(SnapshotError::LockCheckFailed { expected, found });
        }
    }
    let secs = (end - start) as u128;
    Ok(acc.into_iter().map(|(k, v)| (k, v / secs)).collect())
}

/// Ripartisce `total` in proporzione ai pesi; righe ordinate per wallet, zeri esclusi.
pub fn allocate(total: u64, weights: &BTreeMap<Hash32, u128>) -> Vec<(Hash32, u64)> {
    let sum: u128 = weights.values().sum();
    if sum == 0 {
        return vec![];
    }
    weights
        .iter()
        .map(|(w, x)| (*w, mul_div(total as u128, *x, sum) as u64))
        .filter(|(_, a)| *a > 0)
        .collect()
}

/// Calcola righe, radice e prove. `raw` sono i byte esatti del file di dati.
pub fn compute(input: &Input, raw: &[u8]) -> Result<Output, SnapshotError> {
    let mint = decode_address(&input.mint)?;
    let rows = allocate(input.total, &weights(input)?);
    let leaves: Vec<Hash32> = rows
        .iter()
        .enumerate()
        .map(|(i, (w, a))| merkle::leaf(&mint, input.epoch, i as u64, w, *a))
        .collect();
    let root = merkle::root(&leaves);
    let claims = rows
        .iter()
        .enumerate()
        .map(|(i, (w, a))| Claim {
            index: i as u64,
            wallet: bs58::encode(w).into_string(),
            amount: *a,
            proof: merkle::proof(&leaves, i).iter().map(|p| hex(p)).collect(),
        })
        .collect();
    Ok(Output {
        mint: input.mint.clone(),
        epoch: input.epoch,
        period_start: input.period_start,
        period_end: input.period_end,
        total: rows.iter().map(|(_, a)| *a).sum(),
        root: hex(&root),
        data_hash: hex(&sha256(raw)),
        claims,
    })
}

pub fn compute_from_json(raw: &[u8]) -> Result<Output, SnapshotError> {
    let input: Input =
        serde_json::from_slice(raw).map_err(|e| SnapshotError::Json(e.to_string()))?;
    compute(&input, raw)
}

pub fn parse_hex32(s: &str) -> Option<Hash32> {
    if s.len() != 64 {
        return None;
    }
    let mut out = [0u8; 32];
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&s[2 * i..2 * i + 2], 16).ok()?;
    }
    Some(out)
}
