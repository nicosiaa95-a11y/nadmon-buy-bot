//! Test di integrazione e di attacco di jar_vault sui programmi reali (.so) in LiteSVM.
//! Copertura: I1, I2, I3, I7 e minacce T1–T10 (docs/02-modello-sicurezza.md).

use anchor_lang::prelude::Pubkey;
use jar_common::constants::{MAX_LOCK_DURATION_SECS, MODULE_VAULT};
use jar_integration_tests::governance::read;
use jar_integration_tests::tokens::*;
use jar_integration_tests::vault::*;
use jar_integration_tests::*;
use jar_vault::state::{BurnStats, LockPosition, MintVault};
use solana_signer::Signer;

fn t22() -> MintOpts {
    MintOpts::default()
}
fn taxed(bps: u16) -> MintOpts {
    MintOpts {
        fee_bps: Some(bps),
        ..Default::default()
    }
}

// ---------------------------------------------------------------- funzionamento

#[test]
fn lock_semplice_e_ritiro_dopo_lo_sblocco() {
    for opts in [
        t22(),
        MintOpts {
            legacy: true,
            ..Default::default()
        },
    ] {
        let mut e = Env::ready(opts);
        let u = e.user(1_000 * ONE);
        e.lock_for(&u, 1, 400 * ONE, 10 * DAY).unwrap();
        let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
        assert_eq!(balance(&e.svm, &u.acc), 600 * ONE);
        assert_eq!(e.vault_balance(), 400 * ONE);
        let p = e.position(&pos);
        assert_eq!(
            (p.amount, p.withdrawn, p.multiplier_bps),
            (400 * ONE, 0, 10_000)
        );
        assert_eq!(e.mint_vault().total_locked, 400 * ONE);

        warp(&mut e.svm, 10 * DAY);
        e.withdraw(&u.kp, &pos, &u.acc, 400 * ONE).unwrap();
        assert_eq!(balance(&e.svm, &u.acc), 1_000 * ONE);
        assert_eq!(e.vault_balance(), 0);
        assert_eq!(e.mint_vault().total_locked, 0);
        e.assert_i1();
    }
}

#[test]
fn bonus_di_durata_registrato() {
    let mut e = Env::ready(t22());
    let u = e.user(1_000 * ONE);
    for (nonce, days, bps) in [
        (1, 29, 10_000),
        (2, 30, 12_500),
        (3, 90, 15_000),
        (4, 365, 20_000),
    ] {
        e.lock_for(&u, nonce, ONE, days * DAY).unwrap();
        let p = e.position(&position_pda(&u.kp.pubkey(), &e.mint(), nonce));
        assert_eq!(p.multiplier_bps, bps, "{days} giorni");
    }
}

#[test]
fn vesting_lineare_con_cliff() {
    let mut e = Env::ready(t22());
    let u = e.user(1_000 * ONE);
    let t0 = now(&e.svm);
    // 1000 token, cliff a 25 giorni, fine a 100 giorni.
    e.lock(
        &u,
        7,
        1_000 * ONE,
        t0 + 25 * DAY,
        t0 + 100 * DAY,
        &u.kp.pubkey(),
    )
    .unwrap();
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 7);

    warp(&mut e.svm, 24 * DAY);
    assert_err(e.withdraw(&u.kp, &pos, &u.acc, 1), "ExceedsUnlocked");

    warp(&mut e.svm, DAY); // giorno 25: 25% sbloccato
    assert_err(
        e.withdraw(&u.kp, &pos, &u.acc, 250 * ONE + 1),
        "ExceedsUnlocked",
    );
    e.withdraw(&u.kp, &pos, &u.acc, 250 * ONE).unwrap();
    assert_err(e.withdraw(&u.kp, &pos, &u.acc, 1), "ExceedsUnlocked");

    warp(&mut e.svm, 25 * DAY); // giorno 50: 50%
    e.withdraw(&u.kp, &pos, &u.acc, 250 * ONE).unwrap();
    warp(&mut e.svm, 100 * DAY);
    e.withdraw(&u.kp, &pos, &u.acc, 500 * ONE).unwrap();
    assert_err(e.withdraw(&u.kp, &pos, &u.acc, 1), "ExceedsUnlocked");
    assert_eq!(balance(&e.svm, &u.acc), 1_000 * ONE);
    e.assert_i1();
}

#[test]
fn beneficiario_diverso_dal_depositante() {
    let mut e = Env::ready(t22());
    let u = e.user(100 * ONE);
    let b = e.user(0);
    let t = now(&e.svm) + DAY;
    e.lock(&u, 1, 100 * ONE, t, t, &b.kp.pubkey()).unwrap();
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    warp(&mut e.svm, DAY);
    // T1: il depositante non è il beneficiario e non può ritirare.
    assert_err(e.withdraw(&u.kp, &pos, &u.acc, ONE), "ConstraintHasOne");
    e.withdraw(&b.kp, &pos, &b.acc, 100 * ONE).unwrap();
    assert_eq!(balance(&e.svm, &b.acc), 100 * ONE);
}

#[test]
fn chiusura_posizione_restituisce_il_rent_al_proprietario() {
    let mut e = Env::ready(t22());
    let u = e.user(10 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    assert_err(e.close(&u.kp, &pos), "PositionNotEmpty");
    warp(&mut e.svm, DAY);
    e.withdraw(&u.kp, &pos, &u.acc, 10 * ONE).unwrap();
    let estraneo = funded(&mut e.svm);
    assert_err(e.close(&estraneo, &pos), "InvalidBeneficiary");
    let before = e.svm.get_balance(&u.kp.pubkey()).unwrap();
    e.close(&u.kp, &pos).unwrap();
    assert!(e.svm.get_balance(&u.kp.pubkey()).unwrap() > before);
    assert!(e.svm.get_account(&pos).is_none_or(|a| a.lamports == 0));
    assert_eq!(e.mint_vault().open_positions, 0);
}

#[test]
fn burn_aggiorna_statistiche_e_offerta() {
    let mut e = Env::ready(taxed(300));
    e.init_burn_stats().unwrap();
    let u = e.user(1_000 * ONE);
    let s0 = supply(&e.svm, &e.mint());
    e.burn(&u.kp, &u.acc, 100 * ONE).unwrap();
    e.burn(&u.kp, &u.acc, 50 * ONE).unwrap();
    let s: BurnStats = read(&e.svm, &burn_stats_pda(&e.mint()));
    assert_eq!((s.total_burned, s.burn_count), (150 * ONE, 2));
    assert_eq!(supply(&e.svm, &e.mint()), s0 - 150 * ONE);
    assert_eq!(balance(&e.svm, &u.acc), 850 * ONE);
    // Nessuno può bruciare i token di un altro.
    let a = e.user(0);
    assert_err(e.burn(&a.kp, &u.acc, ONE), "ConstraintTokenOwner");
    assert_err(e.burn(&u.kp, &u.acc, 0), "ZeroAmount");
}

// ---------------------------------------------------------------- validazione

#[test]
fn parametri_del_lock_validati() {
    let mut e = Env::ready(t22());
    let u = e.user(100 * ONE);
    let t = now(&e.svm);
    let me = u.kp.pubkey();
    assert_err(e.lock(&u, 1, 0, t + DAY, t + DAY, &me), "ZeroAmount");
    assert_err(e.lock(&u, 1, ONE, t, t, &me), "EndNotInFuture");
    assert_err(e.lock(&u, 1, ONE, t - 1, t - 1, &me), "EndNotInFuture");
    assert_err(
        e.lock(&u, 1, ONE, t + 2 * DAY, t + DAY, &me),
        "CliffOutOfRange",
    );
    assert_err(e.lock(&u, 1, ONE, t - 1, t + DAY, &me), "CliffOutOfRange");
    let lungo = t + MAX_LOCK_DURATION_SECS + 1;
    assert_err(e.lock(&u, 1, ONE, lungo, lungo, &me), "LockTooLong");
    assert_err(
        e.lock(&u, 1, ONE, t + DAY, t + DAY, &Pubkey::default()),
        "InvalidBeneficiary",
    );
    assert_err(
        e.lock(&u, 1, 101 * ONE, t + DAY, t + DAY, &me),
        "insufficient funds",
    );
    assert_err(
        e.withdraw(&u.kp, &position_pda(&me, &e.mint(), 1), &u.acc, 0),
        "AccountNotInitialized",
    );
}

// ---------------------------------------------------------------- attacchi

/// T9: token con tassa al 5%: si accredita solo quanto ricevuto davvero.
#[test]
fn t9_si_accredita_l_importo_ricevuto() {
    let mut e = Env::ready(taxed(500));
    let u = e.user(1_000 * ONE);
    let fee = fee_for(&e.svm, &e.m, 200 * ONE);
    assert_eq!(fee, 10 * ONE);
    e.lock_for(&u, 1, 200 * ONE, DAY).unwrap();
    let p = e.position(&position_pda(&u.kp.pubkey(), &e.mint(), 1));
    assert_eq!(p.amount, 190 * ONE);
    assert_eq!(e.mint_vault().total_locked, 190 * ONE);
    assert_eq!(e.vault_balance(), 190 * ONE);
    assert_eq!(withheld(&e.svm, &lock_vault_pda(&e.mint())), 10 * ONE);
    e.assert_i1();
    // Il ritiro di più del credito fallisce anche dopo lo sblocco.
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    assert_err(
        e.withdraw(&u.kp, &pos, &u.acc, 190 * ONE + 1),
        "ExceedsUnlocked",
    );
    e.withdraw(&u.kp, &pos, &u.acc, 190 * ONE).unwrap();
    assert_eq!(e.mint_vault().total_locked, 0);
    e.assert_i1();
}

/// I7 / T12: la pausa dei guardian blocca i nuovi lock ma mai i ritiri.
#[test]
fn i7_la_pausa_non_intrappola() {
    let mut e = Env::ready(t22());
    let u = e.user(100 * ONE);
    e.lock_for(&u, 1, 50 * ONE, DAY).unwrap();
    let signers = [e.gov.g(0).insecure_clone(), e.gov.g(1).insecure_clone()];
    e.gov
        .pause(
            &mut e.svm,
            MODULE_VAULT,
            72 * 3600,
            &[&signers[0], &signers[1]],
        )
        .unwrap();
    assert_err(e.lock_for(&u, 2, ONE, 10 * DAY), "Paused");
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    e.withdraw(&u.kp, &pos, &u.acc, 50 * ONE).unwrap();
    // La pausa scade da sola.
    warp(&mut e.svm, 2 * DAY);
    e.lock_for(&u, 2, ONE, DAY).unwrap();
}

/// T10: mint con freeze authority o estensioni pericolose rifiutati.
#[test]
fn t10_mint_pericolosi_rifiutati() {
    for (opts, err) in [
        (
            MintOpts {
                freeze_authority: true,
                ..Default::default()
            },
            "FreezeAuthorityNotAllowed",
        ),
        (
            MintOpts {
                permanent_delegate: true,
                ..Default::default()
            },
            "ExtensionNotAllowed",
        ),
        (
            MintOpts {
                transfer_hook: true,
                ..Default::default()
            },
            "ExtensionNotAllowed",
        ),
        // M1-01: tassa modificabile da un'autorità esterna.
        (
            MintOpts {
                fee_bps: Some(100),
                mutable_fee: true,
                ..Default::default()
            },
            "MutableTransferFee",
        ),
    ] {
        let mut e = Env::new(opts);
        assert_err(e.init_mint_vault(), err);
    }
}

/// T7: niente reinizializzazione di custodia o posizioni.
#[test]
fn t7_niente_reinizializzazione() {
    let mut e = Env::ready(t22());
    assert_err(e.init_mint_vault(), "already in use");
    let u = e.user(100 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    assert_err(e.lock_for(&u, 1, 10 * ONE, 365 * DAY), "already in use");
    let p = e.position(&position_pda(&u.kp.pubkey(), &e.mint(), 1));
    assert_eq!(p.unlock_ts - p.start_ts, DAY);
}

/// T8: destinazione uguale al vault rifiutata (vincolo `dup` di Anchor 1.x, più il
/// controllo esplicito `DestinationIsVault` come seconda linea).
#[test]
fn t8_destinazione_vault_rifiutata() {
    let mut e = Env::ready(t22());
    let u = e.user(10 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let lv = lock_vault_pda(&e.mint());
    assert_err(
        e.withdraw(&u.kp, &pos, &lv, ONE),
        "ConstraintDuplicateMutableAccount",
    );
    assert_eq!(e.vault_balance(), 10 * ONE);
}

/// T2/T3: il vault di un altro mint non può essere usato per ritirare.
#[test]
fn t2_custodia_di_un_altro_mint() {
    let mut e = Env::ready(t22());
    let u = e.user(100 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    // Secondo mint con custodia piena di token altrui.
    let p = e.payer.insecure_clone();
    let m2 = create_mint(&mut e.svm, &p, t22());
    e.init_mint_vault_for(m2.mint, m2.program).unwrap();
    let a2 = create_account(&mut e.svm, &p, &m2, &u.kp.pubkey());
    mint_to(&mut e.svm, &p, &m2, &lock_vault_pda(&m2.mint), 1_000 * ONE);
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let mut accs = e.withdraw_accounts(&u.kp.pubkey(), &pos, &a2);
    accs.lock_vault = lock_vault_pda(&m2.mint);
    accs.mint = m2.mint;
    accs.mint_vault = mint_vault_pda(&m2.mint);
    let i = ix(
        VAULT,
        accs,
        jar_vault::instruction::Withdraw { amount: 10 * ONE },
    );
    assert!(send(&mut e.svm, &u.kp, &[i], &[]).is_err());
    // Solo il vault del mint della posizione con quello della custodia giusta.
    let mut accs = e.withdraw_accounts(&u.kp.pubkey(), &pos, &u.acc);
    accs.lock_vault = lock_vault_pda(&m2.mint);
    let i = ix(
        VAULT,
        accs,
        jar_vault::instruction::Withdraw { amount: ONE },
    );
    assert_err(send(&mut e.svm, &u.kp, &[i], &[]), "ConstraintHasOne");
    assert_eq!(balance(&e.svm, &lock_vault_pda(&m2.mint)), 1_000 * ONE);
}

/// T2: un account di pausa falso (non di jar_governance) viene rifiutato,
/// così un attaccante non può aggirare né imporre una pausa.
#[test]
fn t2_pausa_falsa_rifiutata() {
    let mut e = Env::ready(t22());
    let u = e.user(10 * ONE);
    let t = now(&e.svm) + DAY;
    let mut accs = e.lock_accounts(&u.kp.pubkey(), &u.acc, 1);
    accs.pause = Pubkey::new_unique();
    let i = ix(
        VAULT,
        accs,
        jar_vault::instruction::Lock {
            nonce: 1,
            amount: ONE,
            cliff_ts: t,
            unlock_ts: t,
            beneficiary: u.kp.pubkey(),
        },
    );
    assert!(send(&mut e.svm, &u.kp, &[i], &[]).is_err());
}

/// T4: type cosplay, una `MintVault` passata come `LockPosition`.
#[test]
fn t4_type_cosplay() {
    let mut e = Env::ready(t22());
    let u = e.user(10 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    warp(&mut e.svm, DAY);
    let mv = mint_vault_pda(&e.mint());
    let kp = u.kp.insecure_clone();
    assert!(e.withdraw(&kp, &mv, &u.acc, ONE).is_err());
}

/// T1 / I2: nessuno tranne il beneficiario può far uscire token, nemmeno l'upgrade
/// authority, l'admin o i guardian; e non esistono altre istruzioni di uscita.
#[test]
fn i2_nessuna_uscita_non_autorizzata() {
    let mut e = Env::ready(t22());
    let u = e.user(100 * ONE);
    e.lock_for(&u, 1, 100 * ONE, DAY).unwrap();
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let attaccanti = vec![
        e.payer.insecure_clone(),
        e.gov.admin.insecure_clone(),
        e.gov.g(0).insecure_clone(),
        e.gov.deployer.insecure_clone(),
    ];
    for a in &attaccanti {
        let p = e.payer.insecure_clone();
        let dest = create_account(&mut e.svm, &p, &e.m, &a.pubkey());
        assert_err(e.withdraw(a, &pos, &dest, ONE), "ConstraintHasOne");
        // Bruciare dal vault: il vault non appartiene all'attaccante.
        e.init_burn_stats().ok();
        assert_err(
            e.burn(a, &lock_vault_pda(&e.mint()), ONE),
            "ConstraintTokenOwner",
        );
    }
    // Un beneficiario falso con la firma su una posizione altrui: rifiutato.
    let altro = e.user(10 * ONE);
    e.lock_for(&altro, 9, 10 * ONE, DAY).unwrap();
    assert_err(
        e.withdraw(&altro.kp, &pos, &altro.acc, ONE),
        "ConstraintHasOne",
    );
    assert_eq!(e.vault_balance(), 110 * ONE);
    // L'IDL non contiene istruzioni di uscita diverse da `withdraw`.
    let idl = std::fs::read_to_string(format!(
        "{}/../../target/idl/jar_vault.json",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap();
    let names: Vec<&str> = idl
        .split("\"name\": \"")
        .skip(1)
        .map(|s| s.split('"').next().unwrap())
        .collect();
    for forbidden in [
        "admin_withdraw",
        "emergency_withdraw",
        "sweep",
        "rescue",
        "set_beneficiary",
    ] {
        assert!(
            !names.contains(&forbidden),
            "istruzione vietata {forbidden}"
        );
    }
}

/// I1: donazioni dirette al vault non rompono la contabilità e non sono reclamabili.
#[test]
fn i1_donazione_al_vault() {
    let mut e = Env::ready(t22());
    let u = e.user(10 * ONE);
    e.lock_for(&u, 1, 10 * ONE, DAY).unwrap();
    let p = e.payer.insecure_clone();
    let lv = lock_vault_pda(&e.mint());
    let tm = TestMint {
        mint: e.m.mint,
        program: e.m.program,
        authority: e.m.authority.insecure_clone(),
    };
    mint_to(&mut e.svm, &p, &tm, &lv, 5 * ONE);
    e.assert_i1();
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    assert_err(
        e.withdraw(&u.kp, &pos, &u.acc, 10 * ONE + 1),
        "ExceedsUnlocked",
    );
    e.withdraw(&u.kp, &pos, &u.acc, 10 * ONE).unwrap();
    assert_eq!(e.vault_balance(), 5 * ONE);
}

// ---------------------------------------------------------------- invarianti

/// Sequenza pseudo-casuale (deterministica) di lock, ritiri e salti di tempo su un token
/// tassato: dopo ogni passo vale I1 e `total_locked == Σ (amount − withdrawn)`.
#[test]
fn invarianti_su_sequenza_casuale() {
    let mut e = Env::ready(taxed(250));
    let mut rng = 0x9E37_79B9_7F4A_7C15u64;
    let mut next = move |n: u64| {
        rng ^= rng << 13;
        rng ^= rng >> 7;
        rng ^= rng << 17;
        rng % n
    };
    let users: Vec<User> = (0..4).map(|_| e.user(10_000 * ONE)).collect();
    let mut positions: Vec<(usize, Pubkey)> = vec![];
    let mut nonce = 0u64;
    for _ in 0..60 {
        match next(3) {
            0 => {
                let ui = next(4) as usize;
                nonce += 1;
                let t0 = now(&e.svm);
                let end = t0 + 1 + next(60) as i64 * DAY;
                let cliff = t0 + (next((end - t0) as u64 + 1) as i64);
                let amt = 1 + next(500 * ONE);
                let b = users[ui].kp.pubkey();
                e.lock(&users[ui], nonce, amt, cliff, end, &b).unwrap();
                positions.push((ui, position_pda(&b, &e.mint(), nonce)));
            }
            1 if !positions.is_empty() => {
                let (ui, pos) = positions[next(positions.len() as u64) as usize];
                let p: LockPosition = e.position(&pos);
                let avail = jar_common::vesting::vested(
                    p.amount,
                    p.start_ts,
                    p.cliff_ts,
                    p.unlock_ts,
                    now(&e.svm),
                ) - p.withdrawn;
                let kp = users[ui].kp.insecure_clone();
                let dest = users[ui].acc;
                if avail > 0 {
                    let amt = 1 + next(avail);
                    e.withdraw(&kp, &pos, &dest, amt).unwrap();
                }
                assert_err(e.withdraw(&kp, &pos, &dest, avail + 1), "ExceedsUnlocked");
            }
            _ => warp(&mut e.svm, next(10 * DAY as u64) as i64),
        }
        e.assert_i1();
        let sum: u64 = positions
            .iter()
            .map(|(_, p)| {
                let x = e.position(p);
                x.amount - x.withdrawn
            })
            .sum();
        let mv: MintVault = e.mint_vault();
        assert_eq!(mv.total_locked, sum);
        assert_eq!(mv.open_positions, positions.len() as u64);
    }
}
