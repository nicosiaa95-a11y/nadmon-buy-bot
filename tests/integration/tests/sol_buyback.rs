//! Buyback & burn JAR con i SOL delle commissioni del launchpad (ADR 0011): il tesoro
//! riceve metà delle commissioni e l'extra anti-sniper; chiunque può avviare il buyback,
//! nessuno può prelevare i SOL in altro modo.

use jar_common::constants::MODULE_TAX;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::liquidity::*;
use jar_integration_tests::tax::engine_vault_pda;
use jar_integration_tests::tokens::*;
use jar_integration_tests::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

/// Token X e token JAR graduati; JAR fissato nella governance; il tesoro ha i SOL delle
/// commissioni di due curve e due graduation.
fn setup() -> (Grad, anchor_lang::prelude::Pubkey) {
    let mut g = graduated(300);
    let (jar, _w) = g.graduate_another(200);
    g.set_jar_mint(jar);
    (g, jar)
}

#[test]
fn il_tesoro_compra_jar_e_lo_brucia() {
    let (mut g, jar) = setup();
    let avail0 = g.treasury_available();
    assert!(avail0 > 0, "tesoro vuoto");
    let supply0 = supply(&g.e.svm, &jar);
    let jv0 = balance(&g.e.svm, &engine_vault_pda(&jar));
    let pj = pool_addrs(&jar);
    let rw = balance(&g.e.svm, &pj.wsol_vault());
    let caller = funded(g.svm());
    let lam0 = g.e.lamports(&caller.pubkey());

    let logs = g.sol_buyback(&caller, &jar).unwrap();
    println!("{}", logs.iter().rfind(|l| l.contains("consumed")).unwrap());

    let s = g.sol_buyback_state();
    let spent = avail0 - g.treasury_available();
    assert_eq!(s.total_sol_spent, spent);
    assert!(
        spent > 0 && spent <= rw * 20 / 10_000,
        "lotto oltre lo 0,2%"
    );
    assert!(s.total_jar_burned > 0);
    assert_eq!(supply(&g.e.svm, &jar), supply0 - s.total_jar_burned);
    assert_eq!(balance(&g.e.svm, &engine_vault_pda(&jar)), jv0);
    assert_eq!(s.buybacks, 1);
    // Chi chiama non ci perde (salvo la transazione) e non guadagna i SOL del tesoro.
    let lam1 = g.e.lamports(&caller.pubkey());
    assert!(lam1 + 20_000 >= lam0 && lam1 <= lam0);
}

#[test]
fn senza_token_jar_i_sol_restano_nel_tesoro() {
    let mut g = graduated(300);
    let (jar, _w) = g.graduate_another(200);
    let avail = g.treasury_available();
    let caller = funded(g.svm());
    assert_err(g.sol_buyback(&caller, &jar), "JarNotSet");
    assert_eq!(g.treasury_available(), avail);
}

#[test]
fn intervallo_pausa_e_tesoro_vuoto() {
    let (mut g, jar) = setup();
    let caller = funded(g.svm());
    // Pausa dei guardian.
    let (a, b) = (g.e.gov.g(0).insecure_clone(), g.e.gov.g(1).insecure_clone());
    g.e.gov
        .pause(&mut g.e.svm, MODULE_TAX, 3600, &[&a, &b])
        .unwrap();
    assert_err(g.sol_buyback(&caller, &jar), "Paused");
    warp(g.svm(), 3600);
    g.sol_buyback(&caller, &jar).unwrap();
    // Intervallo minimo.
    warp(g.svm(), 60);
    assert_err(g.sol_buyback(&caller, &jar), "TooSoon");
    warp(g.svm(), 15 * 60);
    g.sol_buyback(&caller, &jar).unwrap();
    // Esecuzioni ripetute: il tesoro si svuota fino all'affitto, poi NothingInTreasury.
    let mut runs = 2;
    // Sotto l'affitto del conto WSOL temporaneo il tesoro non può più comprare.
    let wsol_rent = g.e.svm.minimum_balance_for_rent_exemption(165);
    while g.treasury_available() > wsol_rent {
        warp(g.svm(), 15 * 60);
        g.sol_buyback(&caller, &jar).unwrap();
        runs += 1;
        assert!(runs < 500, "il tesoro non si svuota");
    }
    warp(g.svm(), 15 * 60);
    assert_err(g.sol_buyback(&caller, &jar), "NothingInTreasury");
    let s = g.sol_buyback_state();
    assert_eq!(s.buybacks, runs);
    println!(
        "{runs} buyback, {} lamport, {} JAR bruciati",
        s.total_sol_spent, s.total_jar_burned
    );
}

type Tamper = Box<dyn Fn(&mut jar_tax_engine::accounts::BuybackJarWithSol)>;

#[test]
fn account_vincolati() {
    let (mut g, jar) = setup();
    let x = g.e.mint;
    let caller = funded(g.svm());
    let px = pool_addrs(&x);
    let user = Keypair::new();
    let cases: Vec<(&str, Tamper)> = vec![
        (
            "pool di un altro token",
            Box::new(move |a| a.jar_pool_state = px.state),
        ),
        ("mint non JAR", Box::new(move |a| a.jar_mint = x)),
        (
            "conto JAR di destinazione",
            Box::new(move |a| a.jar_engine_vault = engine_vault_pda(&x)),
        ),
        (
            "conto WSOL dell'utente",
            Box::new(move |a| {
                a.wsol_account = ata_of(
                    &user.pubkey(),
                    &jar_launchpad::raydium::NATIVE_MINT,
                    &TOKEN_CLASSIC,
                )
            }),
        ),
        (
            "contatori falsi",
            Box::new(move |a| a.sol_buyback = launch_pda(&x)),
        ),
        (
            "tesoro falso",
            Box::new(move |a| a.sol_treasury = launch_pda(&x)),
        ),
    ];
    let avail = g.treasury_available();
    for (name, f) in cases {
        let mut a = g.sol_buyback_accounts(&caller.pubkey(), &jar);
        f(&mut a);
        assert!(g.sol_buyback_with(&caller, a).is_err(), "{name}: accettato");
    }
    assert_eq!(g.treasury_available(), avail);
}

#[test]
fn il_tesoro_si_crea_una_volta_sola() {
    let mut e = lp(100);
    let c = e.creator.insecure_clone();
    let i = ix(
        jar_integration_tests::tax::TAX,
        jar_tax_engine::accounts::InitSolBuyback {
            payer: c.pubkey(),
            sol_buyback: sol_buyback_pda(),
            sol_treasury: sol_treasury_pda(),
            system_program: jar_integration_tests::vault::SYSTEM,
        },
        jar_tax_engine::instruction::InitSolBuyback {},
    );
    assert!(send(&mut e.svm, &c, &[i], &[]).is_err());
}

/// Le commissioni arrivano davvero al tesoro: metà dell'1% di ogni scambio e metà
/// dell'1,5% della graduation.
#[test]
fn le_commissioni_finanziano_il_tesoro() {
    let mut e = lp_ray(100);
    let t0 = e.lamports(&sol_treasury_pda());
    let fr = e.fee_receiver();
    let f0 = e.lamports(&fr);
    let _w = e.fill_curve();
    let curve_b = e.lamports(&sol_treasury_pda()) - t0;
    let curve_r = e.lamports(&fr) - f0;
    assert!(curve_b == curve_r || curve_b == curve_r + 1);
    let real_sol = e.launch().real_sol;
    let anyone = funded(&mut e.svm);
    let t1 = e.lamports(&sol_treasury_pda());
    e.graduate(&anyone).unwrap();
    let grad_fee = jar_common::curve::fee(real_sol, jar_common::curve::GRADUATION_FEE_BPS);
    assert_eq!(
        e.lamports(&sol_treasury_pda()) - t1,
        grad_fee - grad_fee / 2
    );
}
