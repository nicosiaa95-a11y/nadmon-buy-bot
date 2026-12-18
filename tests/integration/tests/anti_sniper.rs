//! Anti-sniper e ripartizione delle commissioni (ADR 0011): nei primi 30 minuti la
//! commissione d'acquisto scende dal 50% all'1% e un acquisto non supera 1 milione di
//! token; metà delle commissioni normali e tutto l'extra vanno al tesoro del buyback JAR.

use jar_common::curve::*;
use jar_integration_tests::factory::*;
use jar_integration_tests::launchpad::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::*;
use jar_launchpad::state::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

const ONE: u64 = 1_000_000;

/// Data realistica (dicembre 2025): la finestra deve partire dalla creazione del lancio,
/// non dall'inizio dell'orologio.
const LAUNCH_TS: i64 = 1_765_000_000;

/// Lancio appena aperto (dentro la finestra anti-sniper).
fn fresh(tax_bps: u16) -> Lp {
    let (mut svm, gov, creator) = base();
    let mut c = svm.get_sysvar::<solana_clock::Clock>();
    c.unix_timestamp = LAUNCH_TS;
    svm.set_sysvar(&c);
    let mint = create_with_launch(&mut svm, &creator, launch_args(tax_bps)).unwrap();
    Lp {
        svm,
        gov,
        creator,
        mint,
    }
}

/// Esito atteso di un acquisto con la commissione `bps`: (token, usati, a fee_receiver,
/// al buyback).
fn expected(e: &Lp, sol_in: u64, bps: u64) -> (u64, u64, u64, u64) {
    let l = e.launch();
    let (tokens, used) = l.curve().quote_buy(sol_in - fee(sol_in, bps)).unwrap();
    let paid = fee(used, bps);
    let (r, b) = split_fee(paid, fee(used, CURVE_FEE_BPS));
    (tokens, used, r, b)
}

fn buy_and_check(e: &mut Lp, t: &Trader, sol_in: u64, bps: u64) {
    let (tokens, used, r, b) = expected(e, sol_in, bps);
    let fr = e.fee_receiver();
    let (fr0, tr0, sig0) = (
        e.lamports(&fr),
        e.lamports(&sol_treasury_pda()),
        e.lamports(&launch_signer_pda(&e.mint)),
    );
    let bal0 = balance(&e.svm, &t.acc);
    e.buy(t, sol_in, 0).unwrap();
    assert_eq!(e.lamports(&fr) - fr0, r, "quota fee_receiver");
    assert_eq!(e.lamports(&sol_treasury_pda()) - tr0, b, "quota buyback");
    assert_eq!(e.lamports(&launch_signer_pda(&e.mint)) - sig0, used);
    let m = e.test_mint();
    let tax = fee_for(&e.svm, &m, tokens);
    assert_eq!(balance(&e.svm, &t.acc) - bal0, tokens - tax);
    e.assert_custody();
}

#[test]
fn al_primo_secondo_la_commissione_e_del_50_percento() {
    let mut e = fresh(100);
    assert_eq!(e.launch().created_at, LAUNCH_TS);
    let t = e.trader(10 * SOL);
    assert_eq!(buy_fee_bps(0), 5_000);
    buy_and_check(&mut e, &t, SOL / 50, 5_000);
}

#[test]
fn la_commissione_scende_col_tempo_fino_all_1_percento() {
    let mut e = fresh(100);
    let t = e.trader(10 * SOL);
    warp(&mut e.svm, SNIPER_WINDOW_SECS / 2);
    buy_and_check(&mut e, &t, SOL / 100, buy_fee_bps(SNIPER_WINDOW_SECS / 2));
    warp(&mut e.svm, SNIPER_WINDOW_SECS / 2);
    buy_and_check(&mut e, &t, SOL, CURVE_FEE_BPS);
}

#[test]
fn nella_finestra_massimo_un_milione_di_token_per_acquisto() {
    let mut e = fresh(100);
    let t = e.trader(100 * SOL);
    assert_err(e.buy(&t, SOL, 0), "SniperCap");
    assert_eq!(balance(&e.svm, &t.acc), 0);
    // Poco meno di 1 milione: accettato.
    let l = e.launch();
    let (tok, _) = l
        .curve()
        .quote_buy(SOL / 20 - fee(SOL / 20, 5_000))
        .unwrap();
    assert!(tok <= SNIPER_MAX_TOKENS);
    e.buy(&t, SOL / 20, 0).unwrap();
    // Dopo 30 minuti il tetto non c'è più.
    warp(&mut e.svm, SNIPER_WINDOW_SECS);
    e.buy(&t, 10 * SOL, 0).unwrap();
    assert!(balance(&e.svm, &t.acc) > 100 * SNIPER_MAX_TOKENS);
}

/// Il creatore che compra nella stessa transazione del lancio paga il 50% come tutti.
#[test]
fn il_creatore_che_compra_subito_paga_il_50_percento() {
    let (svm, gov, creator) = base();
    let mint = Keypair::new();
    let m = mint.pubkey();
    let tr0 = svm.get_account(&sol_treasury_pda()).unwrap().lamports;
    let dest = ata(&creator.pubkey(), &m);
    let e = Lp {
        svm,
        gov,
        creator: creator.insecure_clone(),
        mint: m,
    };
    let create_ata = anchor_lang::solana_program::instruction::Instruction {
        program_id: ATA_PROGRAM,
        accounts: vec![
            AccountMeta::new(creator.pubkey(), true),
            AccountMeta::new(dest, false),
            AccountMeta::new_readonly(creator.pubkey(), false),
            AccountMeta::new_readonly(m, false),
            AccountMeta::new_readonly(jar_integration_tests::vault::SYSTEM, false),
            AccountMeta::new_readonly(TOKEN_2022, false),
        ],
        data: vec![1],
    };
    let sol_in = SOL / 50;
    let ixs = [
        compute_budget(600_000),
        create_token_ix(
            &creator.pubkey(),
            &m,
            &launch_signer_pda(&m),
            launch_args(100),
        ),
        create_launch_ix(&creator.pubkey(), &m),
        create_ata,
        e.buy_ix(&creator.pubkey(), &dest, &e.fee_receiver(), sol_in, 0),
    ];
    let mut svm = e.svm;
    send(&mut svm, &creator, &ixs, &[&mint]).unwrap();
    let l: Launch = jar_integration_tests::governance::read(&svm, &launch_pda(&m));
    let used = l.real_sol;
    let (_, b) = split_fee(fee(used, 5_000), fee(used, CURVE_FEE_BPS));
    assert_eq!(
        svm.get_account(&sol_treasury_pda()).unwrap().lamports - tr0,
        b
    );
    assert!(b > fee(used, 4_000));
}

#[test]
fn la_vendita_paga_solo_l_1_percento_diviso_a_meta() {
    let mut e = fresh(100);
    let t = e.trader(10 * SOL);
    e.buy(&t, SOL / 50, 0).unwrap();
    let half = balance(&e.svm, &t.acc) / 2;
    let fr = e.fee_receiver();
    let (fr0, tr0) = (e.lamports(&fr), e.lamports(&sol_treasury_pda()));
    let logs = e.sell(&t, half, 0).unwrap();
    let paid_r = e.lamports(&fr) - fr0;
    let paid_b = e.lamports(&sol_treasury_pda()) - tr0;
    // 1% del lordo, metà e metà (al buyback l'eventuale lamport dispari).
    assert!(
        paid_b == paid_r || paid_b == paid_r + 1,
        "{paid_r} {paid_b} {logs:?}"
    );
    assert!(paid_r > 0);
}

#[test]
fn il_tesoro_del_buyback_non_si_sostituisce() {
    let mut e = lp(100);
    let t = e.trader(10 * SOL);
    let thief = Keypair::new();
    e.svm.airdrop(&thief.pubkey(), SOL).unwrap();
    let mut i = e.buy_ix(&t.kp.pubkey(), &t.acc, &e.fee_receiver(), SOL, 0);
    let pos = i
        .accounts
        .iter()
        .position(|a| a.pubkey == sol_treasury_pda())
        .unwrap();
    i.accounts[pos].pubkey = thief.pubkey();
    let r = send(&mut e.svm, &t.kp, &[i], &[]);
    assert!(r.is_err());
    // Neanche un conto qualsiasi del programma con indirizzo sbagliato.
    e.buy(&t, SOL, 0).unwrap();
    let mut i = e.sell_ix(&t.kp.pubkey(), &t.acc, &e.fee_receiver(), ONE, 0);
    let pos = i
        .accounts
        .iter()
        .position(|a| a.pubkey == sol_treasury_pda())
        .unwrap();
    i.accounts[pos].pubkey = launch_pda(&e.mint);
    assert!(send(&mut e.svm, &t.kp, &[i], &[]).is_err());
}

#[test]
fn l_id_del_tax_engine_coincide() {
    assert_eq!(TAX_ENGINE_ID, jar_tax_engine::ID);
}
