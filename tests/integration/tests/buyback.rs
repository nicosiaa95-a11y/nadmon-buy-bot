//! Buyback & burn JAR (F3-3, ADR 0010) sul programma reale Raydium CPMM: token JAR fissato
//! una sola volta dalla governance, due scambi e burn nella stessa istruzione.

use jar_common::constants::MODULE_TAX;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::liquidity::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::*;
use jar_tax_engine::state::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

/// Token X graduato con tasse raccolte + token JAR graduato e fissato nella governance.
fn setup() -> (Grad, anchor_lang::prelude::Pubkey) {
    let mut g = graduated(300);
    let (jar, _w) = g.graduate_another(200);
    g.collect_launch_taxes();
    g.set_jar_mint(jar);
    (g, jar)
}

#[test]
fn buyback_compra_jar_e_lo_brucia() {
    let (mut g, jar) = setup();
    let t0 = g.tax_state();
    assert!(t0.jar_pending > 0);
    let jar_supply0 = supply(&g.e.svm, &jar);
    let jar_engine0 = balance(
        &g.e.svm,
        &jar_integration_tests::tax::engine_vault_pda(&jar),
    );
    let caller = funded(g.svm());
    let lam0 = g.e.lamports(&caller.pubkey());

    let logs = g.buyback(&caller, &jar).unwrap();
    println!("{}", logs.iter().rfind(|l| l.contains("consumed")).unwrap());

    let t1 = g.tax_state();
    let sold = t0.jar_pending - t1.jar_pending;
    println!("venduti {sold}, JAR bruciati {}", t1.total_jar_burned);
    assert!(sold > 0);
    assert_eq!(t1.total_jar_sold, sold);
    assert!(t1.total_jar_burned > 0);
    // L'offerta di JAR cala esattamente dei JAR bruciati; il conto del motore per JAR
    // torna al saldo di prima (nessun JAR trattenuto).
    assert_eq!(supply(&g.e.svm, &jar), jar_supply0 - t1.total_jar_burned);
    assert_eq!(
        balance(
            &g.e.svm,
            &jar_integration_tests::tax::engine_vault_pda(&jar)
        ),
        jar_engine0
    );
    // Le altre quote non cambiano; il motore resta solvibile.
    assert_eq!(t1.liquidity_pending, t0.liquidity_pending);
    assert_eq!(t1.creator_pending, t0.creator_pending);
    assert_eq!(t1.rewards_pending, t0.rewards_pending);
    g.assert_solvent();
    // Chi chiama recupera l'affitto del conto WSOL temporaneo.
    assert!(g.e.lamports(&caller.pubkey()) + 20_000 >= lam0);
}

#[test]
fn senza_token_jar_la_quota_resta_ferma() {
    let mut g = graduated(300);
    let (jar, _w) = g.graduate_another(200);
    g.collect_launch_taxes();
    let caller = funded(g.svm());
    assert_err(g.buyback(&caller, &jar), "JarNotSet");
    assert_err(g.burn_jar_share(&jar), "JarNotSet");
}

#[test]
fn token_jar_fissato_una_sola_volta_e_solo_se_graduato() {
    let mut g = graduated(300);
    let c = g.e.creator.insecure_clone();
    // Un token lanciato ma non graduato non può diventare JAR.
    let not_grad = create_with_launch(g.svm(), &c, launch_args(200)).unwrap();
    let id = g.queue_jar_mint(not_grad).unwrap();
    let tl = g.e.gov.timelock;
    warp(g.svm(), tl);
    assert_err(
        g.execute_jar_mint(id, launch_pda(&not_grad)),
        "JarNotGraduated",
    );
    // Nemmeno passando il lancio di un altro token graduato.
    let x = g.e.mint;
    assert_err(g.execute_jar_mint(id, launch_pda(&x)), "JarNotGraduated");
    // Prima del timelock non si esegue.
    let (jar, _w) = g.graduate_another(200);
    let id = g.queue_jar_mint(jar).unwrap();
    assert_err(
        g.execute_jar_mint(id, launch_pda(&jar)),
        "TimelockNotElapsed",
    );
    let tl = g.e.gov.timelock;
    warp(g.svm(), tl);
    g.execute_jar_mint(id, launch_pda(&jar)).unwrap();
    // Una volta fissato non si cambia più, nemmeno con il timelock.
    assert_err(g.queue_jar_mint(x).map(|_| vec![]), "JarMintAlreadySet");
}

#[test]
fn il_token_jar_brucia_direttamente_la_sua_quota() {
    let (mut g, jar) = setup();
    // Tasse del token JAR stesso: compratore della curva e vault del pool di JAR.
    let pj = pool_addrs(&jar);
    let jar_whale_accounts: Vec<_> = vec![pj.token_vault(&jar)];
    g.collect_for(jar, &jar_whale_accounts);
    let tj = g.tax_state_of(&jar);
    assert!(tj.jar_pending > 0);
    let s0 = supply(&g.e.svm, &jar);
    g.burn_jar_share(&jar).unwrap();
    let tj1 = g.tax_state_of(&jar);
    assert_eq!(tj1.jar_pending, 0);
    assert_eq!(tj1.total_jar_burned, tj.jar_pending);
    assert_eq!(supply(&g.e.svm, &jar), s0 - tj.jar_pending);
    // Il token JAR non usa il buyback su sé stesso; altri token non usano burn_jar_share.
    let caller = funded(g.svm());
    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    a.mint = jar;
    a.tax_state = jar_integration_tests::tax::tax_state_pda(&jar);
    a.engine_vault = jar_integration_tests::tax::engine_vault_pda(&jar);
    a.launch = launch_pda(&jar);
    // Rifiutato (il conto del motore di JAR comparirebbe due volte).
    assert!(g.buyback_with(&caller, a).is_err());
    let x = g.e.mint;
    assert_err(g.burn_jar_share(&x), "NotJarToken");
}

#[test]
fn intervallo_e_lotti_limitati() {
    let (mut g, jar) = setup();
    let caller = funded(g.svm());
    let t0 = g.tax_state();
    let (rx, _) = g.pool_reserves();
    g.buyback(&caller, &jar).unwrap();
    let sold = t0.jar_pending - g.tax_state().jar_pending;
    assert!(sold <= rx * MAX_LOT_BPS / 10_000);
    assert_err(g.buyback(&caller, &jar), "TooSoon");
    warp(g.svm(), MIN_LIQUIDITY_INTERVAL_SECS);
    g.buyback(&caller, &jar).unwrap();
}

#[test]
fn account_del_buyback_vincolati() {
    let (mut g, jar) = setup();
    let caller = funded(g.svm());
    let fake = Keypair::new().pubkey();

    // Pool di JAR sostituito con il pool del token: rifiutato.
    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    a.jar_pool_state = pool_addrs(&g.e.mint).state;
    assert!(g.buyback_with(&caller, a).is_err());

    // Un altro token al posto di JAR: deve essere quello della governance.
    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    a.jar_mint = g.e.mint;
    assert!(g.buyback_with(&caller, a).is_err());

    // I JAR comprati non possono finire in un conto diverso da quello del motore.
    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    a.jar_engine_vault = fake;
    assert!(g.buyback_with(&caller, a).is_err());

    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    a.wsol_account = fake;
    assert_err(g.buyback_with(&caller, a), "InvalidPoolAccount");

    let mut a = g.buyback_accounts(&caller.pubkey(), &jar);
    std::mem::swap(&mut a.jar_vault_0, &mut a.jar_vault_1);
    assert_err(g.buyback_with(&caller, a), "InvalidPoolAccount");

    g.buyback(&caller, &jar).unwrap();
}

#[test]
fn buyback_ripetuti_svuotano_il_secchio() {
    let (mut g, jar) = setup();
    let caller = funded(g.svm());
    let t0 = g.tax_state();
    let mut runs = 0;
    while g.tax_state().jar_pending > 1_000 && runs < 30 {
        g.buyback(&caller, &jar).unwrap();
        warp(g.svm(), MIN_LIQUIDITY_INTERVAL_SECS);
        g.assert_solvent();
        runs += 1;
    }
    let t1 = g.tax_state();
    println!(
        "esecuzioni {runs}, secchio JAR {} → {}",
        t0.jar_pending, t1.jar_pending
    );
    assert!(t1.jar_pending < t0.jar_pending / 2);
    assert_eq!(t1.liquidity_pending, t0.liquidity_pending);
}

/// Audit M3-02: la pausa dei guardian ferma anche il buyback; il burn diretto della quota
/// del token JAR (nessuno scambio, nessun rischio esterno) resta possibile.
#[test]
fn pausa_dei_guardian_ferma_il_buyback() {
    let (mut g, jar) = setup();
    let (a, b) = (g.e.gov.g(0).insecure_clone(), g.e.gov.g(1).insecure_clone());
    g.e.gov
        .pause(&mut g.e.svm, MODULE_TAX, 3600, &[&a, &b])
        .unwrap();
    let caller = funded(g.svm());
    assert_err(g.buyback(&caller, &jar), "Paused");
    assert_eq!(g.tax_state().total_jar_sold, 0);
    warp(g.svm(), 3600);
    g.buyback(&caller, &jar).unwrap();
    assert!(g.tax_state().total_jar_sold > 0);
}
