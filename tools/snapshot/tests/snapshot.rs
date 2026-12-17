//! Test del calcolo delle ricompense (determinismo, T20, I11, prove di Merkle).

use jar_common::merkle;
use jar_snapshot::*;
use proptest::prelude::*;

const DAY: i64 = 86_400;

fn addr(n: u8) -> String {
    bs58::encode([n; 32]).into_string()
}

fn tl(initial: u64, changes: &[(i64, u64)]) -> Timeline {
    Timeline {
        initial,
        changes: changes.to_vec(),
    }
}

fn holder(n: u8, t: Timeline) -> HolderInput {
    HolderInput {
        wallet: addr(n),
        balance: t,
    }
}

fn base(total: u64, holders: Vec<HolderInput>) -> Input {
    Input {
        mint: addr(200),
        epoch: 0,
        period_start: 0,
        period_end: 10 * DAY,
        total,
        excluded_wallets: vec![],
        holders,
        locks: vec![],
        lock_check: None,
    }
}

fn amount_of(out: &Output, n: u8) -> u64 {
    out.claims
        .iter()
        .find(|c| c.wallet == addr(n))
        .map(|c| c.amount)
        .unwrap_or(0)
}

fn run(i: &Input) -> Output {
    let raw = serde_json::to_vec(i).unwrap();
    compute(i, &raw).unwrap()
}

#[test]
fn integrale_del_saldo() {
    let t = tl(100, &[(5, 300), (8, 0)]);
    assert_eq!(integral(&t, 0, 10).unwrap(), 100 * 5 + 300 * 3);
    // Cambiamenti prima dell'inizio e dopo la fine.
    let t = tl(7, &[(-5, 10), (20, 999)]);
    assert_eq!(integral(&t, 0, 10).unwrap(), 100);
    assert!(integral(&tl(0, &[(5, 1), (3, 2)]), 0, 10).is_err());
}

/// T20: chi compra moltissimo un attimo prima della fine pesa quasi zero.
#[test]
fn t20_comprare_alla_fine_non_conviene() {
    let i = base(
        1_000_000,
        vec![
            holder(1, tl(1_000, &[])),
            holder(2, tl(0, &[(10 * DAY - 60, 1_000_000)])),
        ],
    );
    let out = run(&i);
    assert!(amount_of(&out, 1) > 10 * amount_of(&out, 2));
}

/// ADR 0002 / I11: il lock conta per il beneficiario con il bonus; il lock_vault non
/// conta; la somma delle posizioni più jar_owed deve tornare con il saldo del vault.
#[test]
fn i11_lock_attribuiti_ai_beneficiari() {
    let mut i = base(
        3_000,
        vec![
            holder(1, tl(1_000, &[])),
            // Il lock_vault (proprietario = PDA del vault) va escluso.
            holder(9, tl(1_010, &[])),
        ],
    );
    i.excluded_wallets = vec![addr(9)];
    i.locks = vec![LockInput {
        position: addr(50),
        beneficiary: addr(2),
        multiplier_bps: 20_000,
        remaining: tl(1_000, &[]),
    }];
    i.lock_check = Some(LockCheck {
        lock_vault_balance: 1_010,
        jar_owed: 10,
    });
    let out = run(&i);
    assert_eq!(amount_of(&out, 9), 0);
    // Stesso saldo, ma bloccato con bonus 2×: il doppio.
    assert_eq!(amount_of(&out, 1), 1_000);
    assert_eq!(amount_of(&out, 2), 2_000);

    i.lock_check = Some(LockCheck {
        lock_vault_balance: 999,
        jar_owed: 10,
    });
    let raw = serde_json::to_vec(&i).unwrap();
    assert!(matches!(
        compute(&i, &raw),
        Err(SnapshotError::LockCheckFailed { .. })
    ));
    // Senza controllo di coerenza lo snapshot con lock viene rifiutato.
    i.lock_check = None;
    assert_eq!(
        compute(&i, &raw).unwrap_err(),
        SnapshotError::MissingLockCheck
    );
    // Cronologia fuori ordine anche se il beneficiario è escluso.
    let mut j = i.clone();
    j.excluded_wallets.push(addr(2));
    j.locks[0].remaining = tl(0, &[(5, 1), (3, 2)]);
    j.lock_check = Some(LockCheck {
        lock_vault_balance: 1,
        jar_owed: 0,
    });
    assert!(matches!(
        compute(&j, &raw),
        Err(SnapshotError::UnsortedTimeline(_))
    ));
    i.lock_check = Some(LockCheck {
        lock_vault_balance: 1_010,
        jar_owed: 10,
    });
    i.locks[0].multiplier_bps = 30_000;
    assert!(matches!(
        compute(&i, &raw),
        Err(SnapshotError::InvalidMultiplier(_))
    ));
}

/// Più conti dello stesso wallet si sommano.
#[test]
fn conti_dello_stesso_wallet_sommati() {
    let out = run(&base(
        900,
        vec![
            holder(1, tl(100, &[])),
            holder(1, tl(200, &[])),
            holder(2, tl(600, &[])),
        ],
    ));
    assert_eq!(out.claims.len(), 2);
    assert_eq!(amount_of(&out, 1), 300);
    assert_eq!(amount_of(&out, 2), 600);
}

/// Stessi dati → stesso risultato; l'ordine delle righe nel file non cambia la radice.
#[test]
fn deterministico() {
    let hs = vec![
        holder(3, tl(5, &[(DAY, 50)])),
        holder(1, tl(1_000, &[])),
        holder(2, tl(0, &[(2 * DAY, 77)])),
    ];
    let a = run(&base(12_345, hs.clone()));
    let b = run(&base(12_345, hs.clone()));
    assert_eq!(a, b);
    let mut rev = hs;
    rev.reverse();
    let c = run(&base(12_345, rev));
    assert_eq!(a.root, c.root);
    assert_eq!(a.claims, c.claims);
    assert_ne!(a.data_hash, c.data_hash, "l'hash è quello del file");
}

/// Ogni riga ha una prova che si verifica contro la radice (come on-chain).
#[test]
fn prove_verificabili() {
    let hs: Vec<HolderInput> = (1..=37)
        .map(|n| holder(n, tl(n as u64 * 11, &[])))
        .collect();
    let out = run(&base(1_000_000, hs));
    let root = parse_hex32(&out.root).unwrap();
    let mint = decode_address(&out.mint).unwrap();
    for c in &out.claims {
        let proof: Vec<[u8; 32]> = c.proof.iter().map(|p| parse_hex32(p).unwrap()).collect();
        let w = decode_address(&c.wallet).unwrap();
        let leaf = merkle::leaf(&mint, out.epoch, c.index, &w, c.amount);
        assert!(merkle::verify(&proof, &root, &leaf));
        let forged = merkle::leaf(&mint, out.epoch, c.index, &w, c.amount + 1);
        assert!(!merkle::verify(&proof, &root, &forged));
    }
    assert!(out.total <= 1_000_000);
}

#[test]
fn dati_non_validi() {
    let mut i = base(10, vec![holder(1, tl(1, &[]))]);
    i.period_end = 0;
    assert_eq!(compute(&i, b"").unwrap_err(), SnapshotError::InvalidPeriod);
    let mut i = base(10, vec![holder(1, tl(1, &[]))]);
    i.holders[0].wallet = "non-base58!".into();
    assert!(matches!(
        compute(&i, b""),
        Err(SnapshotError::InvalidAddress(_))
    ));
    assert!(matches!(
        compute_from_json(b"{"),
        Err(SnapshotError::Json(_))
    ));
}

proptest! {
    #[test]
    fn mul_div_corretto(a in any::<u64>(), b in any::<u64>(), c in 1u64..) {
        let exact = (a as u128 * b as u128) / c as u128;
        prop_assert_eq!(mul_div(a as u128, b as u128, c as u128), exact);
    }

    /// Con valori enormi: confronto con la formula a pezzi.
    #[test]
    fn mul_div_grandi(a in any::<u128>(), b in any::<u128>(), c in 1u128..) {
        let q = mul_div(a, b, c);
        // q·c ≤ a·b < (q+1)·c, verificato con prodotti a 256 bit come coppie.
        let prod = |x: u128, y: u128| {
            let (x1, x0) = (x >> 64, x & u64::MAX as u128);
            let (y1, y0) = (y >> 64, y & u64::MAX as u128);
            let p00 = x0 * y0; let p01 = x0 * y1; let p10 = x1 * y0; let p11 = x1 * y1;
            let mid = (p00 >> 64) + (p01 & u64::MAX as u128) + (p10 & u64::MAX as u128);
            (p11 + (p01 >> 64) + (p10 >> 64) + (mid >> 64), (p00 & u64::MAX as u128) | (mid << 64))
        };
        if b == 0 || a == 0 { prop_assert_eq!(q, 0); }
        else if prod(a, b).0 < c {
            let lhs = prod(q, c);
            let ab = prod(a, b);
            prop_assert!(lhs <= ab);
            let q1 = prod(q + 1, c);
            prop_assert!(q1 > ab);
        }
    }

    /// La somma delle quote non supera mai il totale e ne perde meno di una unità per riga.
    #[test]
    fn ripartizione_mai_oltre_il_totale(
        total in any::<u64>(),
        bals in proptest::collection::vec(0u64..=u64::MAX / 64, 1..40),
    ) {
        let hs = bals.iter().enumerate().map(|(i, b)| holder(i as u8 + 1, tl(*b, &[]))).collect();
        let i = base(total, hs);
        let w = weights(&i).unwrap();
        let rows = allocate(total, &w);
        let sum: u128 = rows.iter().map(|(_, a)| *a as u128).sum();
        prop_assert!(sum <= total as u128);
        if w.values().any(|x| *x > 0) {
            prop_assert!(total as u128 - sum < bals.len() as u128 + 1);
        }
    }
}
