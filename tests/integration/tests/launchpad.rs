//! Test di jar_launchpad (F3-1): creazione del lancio, acquisto e vendita sulla curva fissa,
//! commissioni, tassa del token, pausa (I7), custodia (I10) e tentativi di attacco.

use jar_common::constants::MODULE_LAUNCHPAD;
use jar_common::curve::{fee, Curve, CURVE_FEE_BPS, CURVE_TOKENS, LAUNCH_SUPPLY, LP_TOKENS};
use jar_integration_tests::factory::*;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::*;
use jar_launchpad::state::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

#[test]
fn crea_lancio_con_curva_fissa() {
    let e = lp(300);
    let l = e.launch();
    let c = Curve::default();
    assert_eq!(l.status, STATUS_ACTIVE);
    assert_eq!(l.creator, e.creator.pubkey());
    assert_eq!(
        (l.virtual_sol, l.virtual_token),
        (c.virtual_sol, c.virtual_token)
    );
    assert_eq!((l.real_sol, l.real_token), (0, CURVE_TOKENS));
    assert_eq!(balance(&e.svm, &curve_vault(&e.mint)), LAUNCH_SUPPLY);
    // Il creatore non ha nessun token: tutto è sulla curva.
    assert!(e
        .svm
        .get_account(&ata(&e.creator.pubkey(), &e.mint))
        .is_none());
    e.assert_custody();
}

#[test]
fn acquisto_paga_commissione_e_tassa() {
    let mut e = lp(300);
    let t = e.trader(10 * SOL);
    let fr0 = e.lamports(&e.fee_receiver());
    let b0 = e.lamports(&t.kp.pubkey());
    let sol_in = SOL;
    let (tokens, used) = Curve::default()
        .quote_buy(sol_in - fee(sol_in, CURVE_FEE_BPS))
        .unwrap();
    e.buy(&t, sol_in, tokens).unwrap();
    let f = fee(used, CURVE_FEE_BPS);
    // Metà a fee_receiver, metà (con l'eventuale lamport dispari) al buyback JAR.
    assert_eq!(e.lamports(&e.fee_receiver()) - fr0, f / 2);
    // Il compratore paga SOL usati + commissione (+ costo della transazione).
    let spent = b0 - e.lamports(&t.kp.pubkey());
    assert!(spent >= used + f && spent <= used + f + 10_000);
    // Riceve i token al netto della tassa del token (3%).
    let tax = fee_for(&e.svm, &e.test_mint(), tokens);
    assert!(tax > 0);
    assert_eq!(balance(&e.svm, &t.acc), tokens - tax);
    let l = e.launch();
    assert_eq!(l.real_sol, used);
    assert_eq!(l.real_token, CURVE_TOKENS - tokens);
    assert_eq!(l.total_fees, f);
    e.assert_custody();
}

#[test]
fn vendita_restituisce_sol_meno_commissione() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    e.buy(&t, SOL, 0).unwrap();
    let held = balance(&e.svm, &t.acc);
    let c = e.launch();
    let mut curve = jar_common::curve::Curve {
        virtual_sol: c.virtual_sol,
        virtual_token: c.virtual_token,
        real_sol: c.real_sol,
        real_token: c.real_token,
    };
    // La curva riceve i token al netto della tassa dell'1% e paga solo quelli (T9).
    let received = held - fee_for(&e.svm, &e.test_mint(), held);
    let sol = curve.quote_sell(received).unwrap();
    curve.apply_sell(received, sol).unwrap();
    let out = sol - fee(sol, CURVE_FEE_BPS);
    let b0 = e.lamports(&t.kp.pubkey());
    let fr0 = e.lamports(&e.fee_receiver());
    e.sell(&t, held, out).unwrap();
    assert_eq!(balance(&e.svm, &t.acc), 0);
    assert!(e.lamports(&t.kp.pubkey()) + 10_000 >= b0 + out);
    assert_eq!(
        e.lamports(&e.fee_receiver()) - fr0,
        fee(sol, CURVE_FEE_BPS) / 2
    );
    let l = e.launch();
    assert_eq!(l.real_token, curve.real_token);
    // Comprare e rivendere subito non è mai in guadagno: resta qualche lamport in curva.
    assert_eq!(l.real_sol, curve.real_sol);
    assert_eq!(l.trades, 2);
    e.assert_custody();
}

#[test]
fn slippage_su_acquisto_e_vendita() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    assert_err(e.buy(&t, SOL, u64::MAX), "Slippage");
    e.buy(&t, SOL, 0).unwrap();
    let held = balance(&e.svm, &t.acc);
    assert_err(e.sell(&t, held, SOL), "Slippage");
}

#[test]
fn t9_vendita_accredita_solo_quanto_ricevuto() {
    // Con la tassa del 10% la curva riceve il 90% dei token venduti e paga solo quelli.
    let mut e = lp(1_000);
    let t = e.trader(10 * SOL);
    e.buy(&t, 2 * SOL, 0).unwrap();
    let held = balance(&e.svm, &t.acc);
    let l0 = e.launch();
    let tax = fee_for(&e.svm, &e.test_mint(), held);
    e.sell(&t, held, 0).unwrap();
    let l1 = e.launch();
    assert_eq!(l1.real_token - l0.real_token, held - tax);
    // La tassa trattenuta resta sul conto della curva, fuori dai conti della curva.
    assert_eq!(withheld(&e.svm, &curve_vault(&e.mint)), tax);
    e.assert_custody();
}

#[test]
fn ultimo_acquisto_compra_il_resto_e_completa() {
    let mut e = lp(100);
    let whale = e.trader(200 * SOL);
    let b0 = e.lamports(&whale.kp.pubkey());
    warp(&mut e.svm, DAY);
    e.buy(&whale, 150 * SOL, 0).unwrap();
    let l = e.launch();
    assert_eq!(l.status, STATUS_COMPLETE);
    assert_eq!(l.real_token, 0);
    assert_eq!(l.completed_at, now(&e.svm));
    assert!(l.completed_at > l.created_at);
    let tax = fee_for(&e.svm, &e.test_mint(), CURVE_TOKENS);
    assert_eq!(balance(&e.svm, &whale.acc), CURVE_TOKENS - tax);
    assert_eq!(balance(&e.svm, &curve_vault(&e.mint)), LP_TOKENS);
    // Paga solo il necessario (~85 SOL + 1%), non 150.
    let spent = b0 - e.lamports(&whale.kp.pubkey());
    assert!(spent > 84 * SOL && spent < 87 * SOL, "speso {spent}");
    assert!(l.real_sol > 84 * SOL && l.real_sol < 86 * SOL);
    e.assert_custody();
    // Curva chiusa: niente più acquisti né vendite, si attende la graduation.
    let t = e.trader(10 * SOL);
    assert_err(e.buy(&t, SOL, 0), "NotActive");
    assert_err(e.sell(&whale, ONE, 0), "NotActive");
}

#[test]
fn i7_pausa_blocca_acquisti_e_lanci_non_vendite() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    e.buy(&t, SOL, 0).unwrap();
    let (g0, g1) = (e.gov.g(0).insecure_clone(), e.gov.g(1).insecure_clone());
    e.gov
        .pause(&mut e.svm, MODULE_LAUNCHPAD, DAY, &[&g0, &g1])
        .unwrap();
    assert_err(e.buy(&t, SOL, 0), "Paused");
    let c = e.creator.insecure_clone();
    assert_err(
        create_with_launch(&mut e.svm, &c, launch_args(100)).map(|_| vec![]),
        "Paused",
    );
    let held = balance(&e.svm, &t.acc);
    e.sell(&t, held, 0).unwrap();
    assert_eq!(balance(&e.svm, &t.acc), 0);
}

#[test]
fn solo_il_creatore_avvia_il_lancio() {
    let (mut svm, _gov, creator) = base();
    let attacker = funded(&mut svm);
    let mint = Keypair::new();
    let m = mint.pubkey();
    let signer = launch_signer_pda(&m);
    let ixs = [
        compute_budget(400_000),
        create_token_ix(&creator.pubkey(), &m, &signer, launch_args(100)),
        create_launch_ix(&attacker.pubkey(), &m),
    ];
    assert_err(
        send(&mut svm, &creator, &ixs, &[&mint, &attacker]),
        "NotCreator",
    );
}

#[test]
fn parametri_del_token_obbligatori() {
    let (mut svm, _gov, creator) = base();
    let mut a = launch_args(100);
    a.supply = LAUNCH_SUPPLY / 2;
    assert_err(
        create_with_launch(&mut svm, &creator, a).map(|_| vec![]),
        "WrongTokenParams",
    );
}

#[test]
fn offerta_non_consegnata_alla_curva() {
    // Il creatore tiene l'offerta per sé: il conto della curva non esiste.
    let (mut svm, _gov, creator) = base();
    let mint = Keypair::new();
    let m = mint.pubkey();
    let ixs = [
        compute_budget(400_000),
        create_token_ix(&creator.pubkey(), &m, &creator.pubkey(), launch_args(100)),
        create_launch_ix(&creator.pubkey(), &m),
    ];
    assert!(send(&mut svm, &creator, &ixs, &[&mint]).is_err());
}

#[test]
fn lancio_non_duplicabile() {
    let mut e = lp(100);
    let c = e.creator.insecure_clone();
    let i = create_launch_ix(&c.pubkey(), &e.mint);
    assert!(send(&mut e.svm, &c, &[i], &[]).is_err());
}

#[test]
fn commissione_solo_al_destinatario_della_governance() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    let thief = Keypair::new().pubkey();
    let i = e.buy_ix(&t.kp.pubkey(), &t.acc, &thief, SOL, 0);
    assert_err(send(&mut e.svm, &t.kp, &[i], &[]), "ConstraintAddress");
    e.buy(&t, SOL, 0).unwrap();
    let i = e.sell_ix(&t.kp.pubkey(), &t.acc, &thief, ONE, 0);
    assert_err(send(&mut e.svm, &t.kp, &[i], &[]), "ConstraintAddress");
}

#[test]
fn nessuno_spende_i_token_altrui_o_della_curva() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    let thief = e.trader(10 * SOL);
    e.buy(&t, SOL, 0).unwrap();
    // Vendere dal conto di un altro: il venditore deve esserne il proprietario.
    let i = e.sell_ix(&thief.kp.pubkey(), &t.acc, &e.fee_receiver(), ONE, 0);
    assert_err(
        send(&mut e.svm, &thief.kp, &[i], &[]),
        "ConstraintTokenOwner",
    );
    // Comprare verso il conto della curva stessa: conti duplicati.
    let i = e.buy_ix(
        &thief.kp.pubkey(),
        &curve_vault(&e.mint),
        &e.fee_receiver(),
        SOL,
        0,
    );
    assert!(send(&mut e.svm, &thief.kp, &[i], &[]).is_err());
    e.assert_custody();
}

#[test]
fn trasferimenti_tra_utenti_e_rivendita() {
    let mut e = lp(500);
    let a = e.trader(10 * SOL);
    let b = e.trader(10 * SOL);
    e.buy(&a, 3 * SOL, 0).unwrap();
    let half = balance(&e.svm, &a.acc) / 2;
    e.transfer(&a, &b.acc, half).unwrap();
    for t in [&a, &b] {
        let h = balance(&e.svm, &t.acc);
        e.sell(t, h, 0).unwrap();
    }
    e.assert_custody();
    assert_eq!(e.launch().status, STATUS_ACTIVE);
}

#[test]
fn molte_operazioni_mantengono_la_custodia() {
    let mut e = lp(250);
    let traders: Vec<Trader> = (0..4).map(|_| e.trader(40 * SOL)).collect();
    let mut seed: u64 = 7;
    for _ in 0..40 {
        seed = seed
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        let t = &traders[(seed >> 33) as usize % traders.len()];
        let held = balance(&e.svm, &t.acc);
        if seed & 1 == 0 || held == 0 {
            let amt = SOL / 10 + (seed >> 20) % (3 * SOL);
            let _ = e.buy(t, amt, 0);
        } else {
            let amt = 1 + (seed >> 7) % held;
            e.sell(t, amt, 0).unwrap();
        }
        e.assert_custody();
    }
}

#[test]
fn destinatario_commissioni_cambia_solo_con_timelock() {
    use jar_governance::state::Change;
    let mut e = lp(100);
    let admin = e.gov.admin.insecure_clone();
    assert_err(
        e.gov
            .queue(
                &mut e.svm,
                &admin,
                Change::SetFeeReceiver {
                    receiver: Default::default(),
                },
            )
            .map(|_| vec![]),
        "InvalidFeeReceiver",
    );
    let new = Keypair::new();
    e.svm.airdrop(&new.pubkey(), SOL).unwrap();
    let id = e
        .gov
        .queue(
            &mut e.svm,
            &admin,
            Change::SetFeeReceiver {
                receiver: new.pubkey(),
            },
        )
        .unwrap();
    assert_err(e.gov.execute(&mut e.svm, id, None), "TimelockNotElapsed");
    // Durante l'attesa le commissioni vanno ancora al vecchio indirizzo.
    let t = e.trader(10 * SOL);
    let i = e.buy_ix(&t.kp.pubkey(), &t.acc, &new.pubkey(), SOL, 0);
    assert_err(send(&mut e.svm, &t.kp, &[i], &[]), "ConstraintAddress");
    warp(&mut e.svm, e.gov.timelock);
    e.gov.execute(&mut e.svm, id, None).unwrap();
    let before = e.lamports(&new.pubkey());
    let i = e.buy_ix(&t.kp.pubkey(), &t.acc, &new.pubkey(), SOL, 0);
    send(&mut e.svm, &t.kp, &[i], &[]).unwrap();
    assert!(e.lamports(&new.pubkey()) > before);
}
