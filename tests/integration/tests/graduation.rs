//! Test della graduation (F3-2) sul programma reale Raydium CPMM di devnet in LiteSVM:
//! pool creato all'indirizzo PDA del lancio, 100% degli LP bruciati, commissione 1,5%,
//! resistenza alla creazione anticipata (T14) e al pre-finanziamento degli indirizzi,
//! scambi sul pool dopo la graduation.

use anchor_lang::prelude::Pubkey;
use jar_common::constants::MODULE_LAUNCHPAD;
use jar_common::curve::{fee, split_fee, GRADUATION_FEE_BPS, LP_TOKENS};
use jar_integration_tests::factory::*;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::*;
use jar_launchpad::raydium::{CPMM_PROGRAM, NATIVE_MINT};
use jar_launchpad::state::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

const RAYDIUM_FEE: u64 = 150_000_000;

fn spl_supply(e: &Lp, mint: &Pubkey) -> u64 {
    u64::from_le_bytes(
        e.svm.get_account(mint).unwrap().data[36..44]
            .try_into()
            .unwrap(),
    )
}

#[test]
fn graduation_crea_il_pool_e_brucia_gli_lp() {
    let mut e = lp_ray(300);
    let _whale = e.fill_curve();
    let real_sol = e.launch().real_sol;
    let fr0 = e.lamports(&e.fee_receiver());
    let tr0 = e.lamports(&sol_treasury_pda());
    let supply0 = supply(&e.svm, &e.mint);
    let tax = fee_for(&e.svm, &e.test_mint(), LP_TOKENS);

    // Chiunque può chiamarla: qui un wallet qualsiasi.
    let anyone = funded(&mut e.svm);
    let logs = e.graduate(&anyone).unwrap();
    let cu: Vec<_> = logs.iter().filter(|l| l.contains("consumed")).collect();
    println!("{}", cu.last().unwrap());

    let p = pool_addrs(&e.mint);
    let l = e.launch();
    assert_eq!(l.status, STATUS_GRADUATED);
    assert_eq!(l.pool, p.state);
    // Il pool è di Raydium, all'indirizzo PDA del lancio.
    assert_eq!(e.svm.get_account(&p.state).unwrap().owner, CPMM_PROGRAM);

    let grad_fee = fee(real_sol, GRADUATION_FEE_BPS);
    // Stesso calcolo di `raydium::rent_reserve`, con l'affitto del cluster simulato.
    let reserve = jar_launchpad::raydium::POOL_ACCOUNT_SIZES
        .iter()
        .map(|&s| e.svm.minimum_balance_for_rent_exemption(s))
        .sum::<u64>()
        + jar_launchpad::raydium::RENT_SLACK;
    let sol_to_pool = real_sol - grad_fee - RAYDIUM_FEE - reserve;
    // I13: nessun LP in circolazione; il conto LP temporaneo è chiuso.
    assert_eq!(spl_supply(&e, &p.lp_mint), 0);
    assert!(e.svm.get_account(&p.creator_lp).is_none());
    assert!(e.svm.get_account(&p.wsol_account).is_none());
    // Il pool contiene i SOL raccolti (meno commissioni) e i token riservati (meno tassa).
    assert_eq!(balance(&e.svm, &p.wsol_vault()), sol_to_pool);
    assert_eq!(balance(&e.svm, &p.token_vault(&e.mint)), LP_TOKENS - tax);
    // Curva svuotata, PDA del lancio a zero, nessun token bruciato oltre alla curva.
    assert_eq!(balance(&e.svm, &curve_vault(&e.mint)), 0);
    assert_eq!(e.lamports(&launch_signer_pda(&e.mint)), 0);
    assert_eq!(supply(&e.svm, &e.mint), supply0);
    // 1,5%: metà al tesoro del buyback JAR, metà (+ margine non speso) a fee_receiver.
    let (to_receiver, to_buyback) = split_fee(grad_fee, grad_fee);
    assert_eq!(e.lamports(&sol_treasury_pda()) - tr0, to_buyback);
    let got = e.lamports(&e.fee_receiver()) - fr0;
    let leftover = got - to_receiver;
    println!("margine non speso: {leftover} lamport");
    assert!(leftover < reserve);
    assert!(leftover < 12_000_000, "margine troppo alto: {leftover}");
    assert_eq!(l.total_fees, fee(real_sol, 100) + grad_fee);

    // Il prezzo del pool è vicino al prezzo finale della curva (entro il 6%).
    let curve_price = l.virtual_sol as f64 / l.virtual_token as f64;
    let pool_price = sol_to_pool as f64 / (LP_TOKENS - tax) as f64;
    let diff = (pool_price / curve_price - 1.0).abs();
    println!("prezzo curva {curve_price:e}, pool {pool_price:e}, diff {diff:.4}");
    assert!(diff < 0.06);
}

#[test]
fn graduation_solo_a_curva_esaurita_e_una_volta() {
    let mut e = lp_ray(100);
    let t = e.trader(10 * SOL);
    e.buy(&t, SOL, 0).unwrap();
    let anyone = funded(&mut e.svm);
    assert_err(e.graduate(&anyone), "NotComplete");
    let _w = e.fill_curve();
    e.graduate(&anyone).unwrap();
    assert_err(e.graduate(&anyone), "NotComplete");
    // Dopo la graduation la curva non compra né vende più.
    assert_err(e.buy(&t, SOL, 0), "NotActive");
    assert_err(e.sell(&t, ONE, 0), "NotActive");
}

#[test]
fn t14_indirizzi_prefinanziati_non_bloccano_la_graduation() {
    // Un attaccante manda lamport agli indirizzi che Raydium dovrà creare.
    let mut e = lp_ray(100);
    let _w = e.fill_curve();
    let p = pool_addrs(&e.mint);
    for a in [
        p.state,
        p.observation,
        p.lp_mint,
        p.vault0,
        p.vault1,
        p.creator_lp,
        p.wsol_account,
    ] {
        e.svm.airdrop(&a, 1_000_000).unwrap();
    }
    let anyone = funded(&mut e.svm);
    e.graduate(&anyone).unwrap();
    assert_eq!(e.launch().status, STATUS_GRADUATED);
    assert_eq!(spl_supply(&e, &p.lp_mint), 0);
}

#[test]
fn t14_pool_su_indirizzo_diverso_rifiutato() {
    let mut e = lp_ray(100);
    let _w = e.fill_curve();
    let anyone = funded(&mut e.svm);
    // Indirizzo canonico di Raydium al posto della PDA del lancio.
    let mut a = e.graduate_accounts(&anyone.pubkey());
    let (m0, m1) = (pool_addrs(&e.mint).mint0, pool_addrs(&e.mint).mint1);
    a.pool_state = jar_launchpad::raydium::pda(&[
        b"pool",
        jar_launchpad::raydium::AMM_CONFIG.as_ref(),
        m0.as_ref(),
        m1.as_ref(),
    ]);
    assert_err(e.graduate_with(&anyone, a), "ConstraintSeeds");
}

#[test]
fn account_della_graduation_vincolati() {
    let mut e = lp_ray(100);
    let _w = e.fill_curve();
    let anyone = funded(&mut e.svm);
    let thief = Keypair::new().pubkey();

    let mut a = e.graduate_accounts(&anyone.pubkey());
    a.fee_receiver = thief;
    assert_err(e.graduate_with(&anyone, a), "ConstraintAddress");

    let mut a = e.graduate_accounts(&anyone.pubkey());
    a.amm_config = Keypair::new().pubkey();
    assert!(e.graduate_with(&anyone, a).is_err());

    let mut a = e.graduate_accounts(&anyone.pubkey());
    a.cpmm_program = jar_factory::ID;
    assert!(e.graduate_with(&anyone, a).is_err());

    // Conto LP di qualcun altro: gli LP non possono finire fuori dalla PDA del lancio.
    let mut a = e.graduate_accounts(&anyone.pubkey());
    a.creator_lp = ata_of(&thief, &pool_addrs(&e.mint).lp_mint, &TOKEN_CLASSIC);
    assert_err(e.graduate_with(&anyone, a), "InvalidPoolAccount");

    let mut a = e.graduate_accounts(&anyone.pubkey());
    a.wsol_account = ata_of(&thief, &NATIVE_MINT, &TOKEN_CLASSIC);
    assert_err(e.graduate_with(&anyone, a), "InvalidPoolAccount");

    e.graduate(&anyone).unwrap();
}

#[test]
fn i7_la_pausa_non_blocca_la_graduation() {
    let mut e = lp_ray(100);
    let _w = e.fill_curve();
    let (g0, g1) = (e.gov.g(0).insecure_clone(), e.gov.g(1).insecure_clone());
    e.gov
        .pause(&mut e.svm, MODULE_LAUNCHPAD, DAY, &[&g0, &g1])
        .unwrap();
    let anyone = funded(&mut e.svm);
    e.graduate(&anyone).unwrap();
}

#[test]
fn token_donati_alla_curva_bruciati() {
    let mut e = lp_ray(100);
    let t = e.trader(10 * SOL);
    e.buy(&t, SOL, 0).unwrap();
    let gift = balance(&e.svm, &t.acc) / 2;
    let cv = curve_vault(&e.mint);
    e.transfer(&t, &cv, gift).unwrap();
    let _w = e.fill_curve();
    let s0 = supply(&e.svm, &e.mint);
    let in_curve = balance(&e.svm, &cv) - LP_TOKENS;
    assert!(in_curve > 0);
    let anyone = funded(&mut e.svm);
    e.graduate(&anyone).unwrap();
    assert_eq!(balance(&e.svm, &cv), 0);
    assert_eq!(supply(&e.svm, &e.mint), s0 - in_curve);
}

/// Dopo la graduation il token si scambia su Raydium (con la tassa del token).
#[test]
fn scambi_sul_pool_dopo_la_graduation() {
    let mut e = lp_ray(300);
    let whale = e.fill_curve();
    let anyone = funded(&mut e.svm);
    e.graduate(&anyone).unwrap();
    let p = pool_addrs(&e.mint);
    // Raydium apre il pool un secondo dopo la creazione.
    warp(&mut e.svm, 5);

    // Il compratore della curva vende 1 milione di token sul pool per WSOL.
    let wsol = ata_of(&whale.kp.pubkey(), &NATIVE_MINT, &TOKEN_CLASSIC);
    let create = Instruction {
        program_id: ATA_PROGRAM,
        accounts: vec![
            AccountMeta::new(whale.kp.pubkey(), true),
            AccountMeta::new(wsol, false),
            AccountMeta::new_readonly(whale.kp.pubkey(), false),
            AccountMeta::new_readonly(NATIVE_MINT, false),
            AccountMeta::new_readonly(jar_integration_tests::vault::SYSTEM, false),
            AccountMeta::new_readonly(TOKEN_CLASSIC, false),
        ],
        data: vec![1],
    };
    let amount = 1_000_000 * ONE;
    let (in_vault, out_vault, in_prog, out_prog) = if p.mint0 == e.mint {
        (p.vault0, p.vault1, TOKEN_2022, TOKEN_CLASSIC)
    } else {
        (p.vault1, p.vault0, TOKEN_2022, TOKEN_CLASSIC)
    };
    let mut data = vec![143, 190, 90, 218, 196, 30, 51, 222];
    data.extend_from_slice(&amount.to_le_bytes());
    data.extend_from_slice(&1u64.to_le_bytes());
    let swap = Instruction {
        program_id: CPMM_PROGRAM,
        accounts: vec![
            AccountMeta::new_readonly(whale.kp.pubkey(), true),
            AccountMeta::new_readonly(p.authority, false),
            AccountMeta::new_readonly(jar_launchpad::raydium::AMM_CONFIG, false),
            AccountMeta::new(p.state, false),
            AccountMeta::new(whale.acc, false),
            AccountMeta::new(wsol, false),
            AccountMeta::new(in_vault, false),
            AccountMeta::new(out_vault, false),
            AccountMeta::new_readonly(in_prog, false),
            AccountMeta::new_readonly(out_prog, false),
            AccountMeta::new_readonly(e.mint, false),
            AccountMeta::new_readonly(NATIVE_MINT, false),
            AccountMeta::new(p.observation, false),
        ],
        data,
    };
    let before = balance(&e.svm, &whale.acc);
    let w = whale.kp.insecure_clone();
    send(&mut e.svm, &w, &[create, swap], &[]).unwrap();
    assert_eq!(before - balance(&e.svm, &whale.acc), amount);
    assert!(balance(&e.svm, &wsol) > 0);
    // La tassa del token è trattenuta anche sul vault del pool.
    assert!(withheld(&e.svm, &in_vault) > 0);
}

fn set_create_pool_disabled(e: &mut Lp, disabled: bool) {
    let cfg = jar_launchpad::raydium::AMM_CONFIG;
    let mut a = e.svm.get_account(&cfg).unwrap();
    a.data[9] = disabled as u8;
    e.svm.set_account(cfg, a).unwrap();
}

/// Raydium disattiva la creazione di pool: la graduation è rifiutata e, passati 7 giorni,
/// le vendite sulla curva si riaprono da sole. Riattivata, la curva gradua normalmente.
#[test]
fn valvola_di_sicurezza_se_raydium_blocca_i_pool() {
    let mut e = lp_ray(100);
    let whale = e.fill_curve();
    set_create_pool_disabled(&mut e, true);
    let anyone = funded(&mut e.svm);
    assert_err(e.graduate(&anyone), "PoolCreationDisabled");
    // Prima del termine la curva resta chiusa.
    warp(&mut e.svm, GRADUATION_GRACE - 60);
    assert_err(e.sell(&whale, ONE, 0), "NotActive");
    warp(&mut e.svm, 60);
    let half = balance(&e.svm, &whale.acc) / 2;
    e.sell(&whale, half, 0).unwrap();
    let l = e.launch();
    assert_eq!(l.status, STATUS_ACTIVE);
    assert!(l.real_token > 0);
    e.assert_custody();
    // Raydium riattiva i pool: la curva si esaurisce di nuovo e gradua.
    set_create_pool_disabled(&mut e, false);
    let _w2 = e.fill_curve();
    e.graduate(&anyone).unwrap();
    assert_eq!(e.launch().status, STATUS_GRADUATED);
}
