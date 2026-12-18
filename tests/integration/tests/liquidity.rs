//! Auto-liquidità (F3-3, ADR 0010) sul programma reale Raydium CPMM: lotti limitati,
//! intervallo minimo, LP bruciati, contabilità del secchio liquidità.

use jar_common::constants::MODULE_TAX;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::liquidity::*;
use jar_integration_tests::tax::{engine_vault_pda, tax_state_pda};
use jar_integration_tests::*;
use jar_tax_engine::state::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

#[test]
fn auto_liquidita_aggiunge_al_pool_e_brucia_gli_lp() {
    let mut g = graduated(300);
    g.collect_launch_taxes();
    let t0 = g.tax_state();
    assert!(t0.liquidity_pending > 0, "nessuna quota liquidità");
    let (rx0, rw0) = g.pool_reserves();
    let pool_lp0 = g.pool_lp_supply();
    let caller = funded(g.svm());
    let lam0 = g.e.lamports(&caller.pubkey());

    let logs = g.add_liquidity(&caller).unwrap();
    println!("{}", logs.iter().rfind(|l| l.contains("consumed")).unwrap());

    let t1 = g.tax_state();
    let used = t0.liquidity_pending - t1.liquidity_pending;
    let cap = rx0 * MAX_LOT_BPS / 10_000;
    println!(
        "secchio {} → {}, usati {used}, tetto {cap}",
        t0.liquidity_pending, t1.liquidity_pending
    );
    assert!(used > 0 && used <= cap.min(t0.liquidity_pending));
    assert_eq!(t1.total_liquidity_added, used);
    assert!(t1.total_lp_burned > 0);
    // Gli LP nuovi sono tutti bruciati: nessun LP in circolazione (I13).
    assert_eq!(g.lp_supply(), 0);
    // Il pool registra più liquidità e ha più token e più SOL di prima... i SOL tornano
    // al pool dopo essere usciti nello swap, quindi la riserva WSOL resta circa uguale.
    assert!(g.pool_lp_supply() > pool_lp0);
    let (rx1, rw1) = g.pool_reserves();
    assert!(rx1 > rx0);
    assert!(rw1 + 1_000 >= rw0);
    // Il chiamante recupera l'affitto dei conti temporanei (paga solo la transazione).
    assert!(g.e.lamports(&caller.pubkey()) + 20_000 >= lam0);
    g.assert_solvent();
    assert_eq!(t1.jar_pending, t0.jar_pending);
    assert_eq!(t1.rewards_pending, t0.rewards_pending);
    assert_eq!(t1.creator_pending, t0.creator_pending);
}

#[test]
fn intervallo_minimo_tra_esecuzioni() {
    let mut g = graduated(300);
    g.collect_launch_taxes();
    let caller = funded(g.svm());
    g.add_liquidity(&caller).unwrap();
    assert_err(g.add_liquidity(&caller), "TooSoon");
    warp(g.svm(), MIN_LIQUIDITY_INTERVAL_SECS - 10);
    assert_err(g.add_liquidity(&caller), "TooSoon");
    warp(g.svm(), 10);
    g.add_liquidity(&caller).unwrap();
}

#[test]
fn senza_graduation_niente_auto_liquidita() {
    // Secondo token lanciato nello stesso ambiente ma non graduato.
    let mut g = graduated(300);
    let c = g.e.creator.insecure_clone();
    let m2 = create_with_launch(g.svm(), &c, launch_args(300)).unwrap();
    init_tax(g.svm(), &c, m2);
    let caller = funded(g.svm());
    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.mint = m2;
    a.tax_state = tax_state_pda(&m2);
    a.engine_vault = engine_vault_pda(&m2);
    a.launch = launch_pda(&m2);
    assert_err(g.add_liquidity_with(&caller, a), "NotGraduated");
    // Il lancio di un altro token non vale: i seed legano il lancio al mint.
    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.launch = launch_pda(&m2);
    assert_err(g.add_liquidity_with(&caller, a), "ConstraintSeeds");
}

#[test]
fn account_del_pool_vincolati() {
    let mut g = graduated(300);
    g.collect_launch_taxes();
    let caller = funded(g.svm());
    let fake = Keypair::new().pubkey();

    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.pool_state = fake;
    assert!(g.add_liquidity_with(&caller, a).is_err());

    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    std::mem::swap(&mut a.token_0_vault, &mut a.token_1_vault);
    assert_err(g.add_liquidity_with(&caller, a), "InvalidPoolAccount");

    // Conto LP di qualcun altro: gli LP non possono finire fuori dal motore.
    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.lp_account = fake;
    assert_err(g.add_liquidity_with(&caller, a), "InvalidPoolAccount");

    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.wsol_account = fake;
    assert_err(g.add_liquidity_with(&caller, a), "InvalidPoolAccount");

    let mut a = g.add_liquidity_accounts(&caller.pubkey());
    a.cpmm_program = jar_factory::ID;
    assert!(g.add_liquidity_with(&caller, a).is_err());

    g.add_liquidity(&caller).unwrap();
}

#[test]
fn secchio_vuoto() {
    let mut g = graduated(300);
    let caller = funded(g.svm());
    assert_eq!(g.tax_state().liquidity_pending, 0);
    assert_err(g.add_liquidity(&caller), "NothingToAdd");
}

/// Molte esecuzioni distanziate: il secchio cala, gli LP restano a zero, il motore resta
/// solvibile e le altre quote non cambiano.
#[test]
fn esecuzioni_ripetute_svuotano_il_secchio() {
    let mut g = graduated(1_000);
    g.collect_launch_taxes();
    let caller = funded(g.svm());
    let t0 = g.tax_state();
    let mut runs = 0;
    // Fino a 1 token intero: sotto, mezzo lotto vale meno di 1 lamport e il programma rifiuta
    // giustamente la polvere (`NothingToAdd`).
    while g.tax_state().liquidity_pending > 1_000_000 && runs < 30 {
        let pend = g.tax_state().liquidity_pending;
        g.add_liquidity(&caller)
            .unwrap_or_else(|e| panic!("run {runs} pending {pend}: {e}"));
        warp(g.svm(), MIN_LIQUIDITY_INTERVAL_SECS);
        g.assert_solvent();
        assert_eq!(g.lp_supply(), 0);
        runs += 1;
    }
    let t1 = g.tax_state();
    println!(
        "esecuzioni {runs}, secchio {} → {}",
        t0.liquidity_pending, t1.liquidity_pending
    );
    assert!(t1.liquidity_pending < t0.liquidity_pending / 2);
    assert_eq!(t1.jar_pending, t0.jar_pending);
    assert_eq!(t1.creator_pending, t0.creator_pending);
}

/// Qualcuno manda LP al conto LP del motore prima dell'esecuzione: non blocca nulla e
/// quegli LP vengono bruciati con gli altri.
#[test]
fn lp_donati_al_motore_non_bloccano() {
    use jar_integration_tests::launchpad::{ata_of, pool_addrs, TOKEN_CLASSIC};
    let mut g = graduated(300);
    g.collect_launch_taxes();
    let p = pool_addrs(&g.e.mint);
    let auth = jar_integration_tests::tax::withheld_authority_pda();
    let lp_acc = ata_of(&auth, &p.lp_mint, &TOKEN_CLASSIC);
    // Conto LP già esistente con 1 000 LP "donati" (e offerta del mint LP coerente).
    let gift: u64 = 1_000;
    let mut data = vec![0u8; 165];
    data[0..32].copy_from_slice(p.lp_mint.as_ref());
    data[32..64].copy_from_slice(auth.as_ref());
    data[64..72].copy_from_slice(&gift.to_le_bytes());
    data[108] = 1; // inizializzato
    let rent = g.e.svm.minimum_balance_for_rent_exemption(165);
    g.svm()
        .set_account(
            lp_acc,
            solana_account::Account {
                lamports: rent,
                data,
                owner: TOKEN_CLASSIC,
                executable: false,
                rent_epoch: 0,
            },
        )
        .unwrap();
    let mut m = g.e.svm.get_account(&p.lp_mint).unwrap();
    let s0 = u64::from_le_bytes(m.data[36..44].try_into().unwrap());
    m.data[36..44].copy_from_slice(&(s0 + gift).to_le_bytes());
    g.svm().set_account(p.lp_mint, m).unwrap();

    let caller = funded(g.svm());
    g.add_liquidity(&caller).unwrap();
    assert_eq!(g.lp_supply(), 0);
    assert!(g.e.svm.get_account(&lp_acc).is_none());
}

/// Audit M3-02: la soglia dei guardian può fermare l'auto-liquidità in emergenza (non sono
/// fondi degli utenti: I7 non si applica). Scaduta la pausa riparte da sola.
#[test]
fn pausa_dei_guardian_ferma_l_auto_liquidita() {
    let mut g = graduated(300);
    g.collect_launch_taxes();
    let (a, b) = (g.e.gov.g(0).insecure_clone(), g.e.gov.g(1).insecure_clone());
    g.e.gov
        .pause(&mut g.e.svm, MODULE_TAX, 3600, &[&a, &b])
        .unwrap();
    let caller = funded(g.svm());
    assert_err(g.add_liquidity(&caller), "Paused");
    assert_eq!(g.tax_state().total_liquidity_added, 0);
    warp(g.svm(), 3600);
    g.add_liquidity(&caller).unwrap();
    assert!(g.tax_state().total_liquidity_added > 0);
}
