//! jar_tax_engine e modalità JAR di jar_vault (ADR 0003), sui programmi reali in LiteSVM.

use anchor_lang::prelude::Pubkey;
use jar_common::constants::MODULE_VAULT;
use jar_common::token_params::{split_tax, Split};
use jar_factory::state::SplitArgs;
use jar_integration_tests::factory::*;
use jar_integration_tests::tax::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::vault::*;
use jar_integration_tests::*;
use jar_tax_engine::{accounts as tacc, instruction as tins};
use solana_signer::Signer;
use spl_token_2022_interface::extension::transfer_fee::TransferFeeConfig;
use spl_token_2022_interface::extension::{BaseStateWithExtensions, StateWithExtensions};
use spl_token_2022_interface::state::Mint as T22Mint;

fn env() -> Env {
    jar_env(default_args())
}

/// Token con tassa 6% (esempio di ADR 0003).
fn env6() -> Env {
    let mut a = default_args();
    a.tax_bps = 600;
    jar_env(a)
}

fn mint_withheld(e: &Env) -> u64 {
    let data = e.svm.get_account(&e.mint()).unwrap().data;
    let st = StateWithExtensions::<T22Mint>::unpack(&data).unwrap();
    u64::from(
        st.get_extension::<TransferFeeConfig>()
            .unwrap()
            .withheld_amount,
    )
}

/// I6: la tassa raccolta è ripartita esattamente secondo il TokenRecord; la quota burn
/// riduce subito l'offerta; il conto del motore copre tutti i secchi.
#[test]
fn distribuzione_rispetta_la_ripartizione() {
    let mut e = env();
    let u = e.jar_user(10_000 * ONE);
    assert_eq!(withheld(&e.svm, &u.acc), 500 * ONE);
    let supply0 = supply(&e.svm, &e.mint());

    e.harvest(&[u.acc]).unwrap();
    assert_eq!(withheld(&e.svm, &u.acc), 0);
    e.distribute().unwrap();

    // 5%: 1% (100) a JAR; i 400 restanti 20/50/20/10.
    let t = e.tax_state();
    assert_eq!(t.jar_pending, 100 * ONE);
    assert_eq!(t.rewards_pending, 200 * ONE);
    assert_eq!(t.creator_pending, 80 * ONE);
    assert_eq!(t.liquidity_pending, 40 * ONE);
    assert_eq!(t.total_burned, 80 * ONE);
    assert_eq!(t.total_collected, 500 * ONE);
    assert_eq!(t.distributions, 1);
    assert_eq!(supply0 - supply(&e.svm, &e.mint()), 80 * ONE);
    assert_eq!(e.engine_balance(), 420 * ONE);
    let expected = split_tax(
        500 * ONE,
        500,
        &Split {
            burn_bps: 2_000,
            rewards_bps: 5_000,
            creator_bps: 2_000,
            liquidity_bps: 1_000,
        },
    );
    assert_eq!(expected.total(), 500 * ONE as u128);
    e.assert_solvent();

    // Senza nuove tasse non c'è nulla da ripartire.
    assert_err(e.distribute(), "NothingToDistribute");
}

/// La ripartizione è quella del token (copiata dal TokenRecord immutabile), anche con
/// importi che non si dividono esattamente: il resto va al burn, nulla si perde.
#[test]
fn ripartizione_con_resti() {
    let mut a = default_args();
    a.tax_bps = 300;
    a.split = SplitArgs {
        burn_bps: 3_333,
        rewards_bps: 3_333,
        creator_bps: 3_334,
        liquidity_bps: 0,
    };
    let mut e = jar_env(a);
    let u = e.jar_user(12_345_677);
    let w = withheld(&e.svm, &u.acc);
    e.harvest(&[u.acc]).unwrap();
    e.distribute().unwrap();
    let t = e.tax_state();
    assert_eq!(t.total_collected, w);
    assert_eq!(
        t.total_jar + t.total_burned + t.total_rewards + t.total_creator + t.total_liquidity,
        w
    );
    assert_eq!(t.total_jar, w * 100 / 300);
    e.assert_solvent();
}

/// La quota del creatore la ritira solo il creatore; una volta sola.
#[test]
fn solo_il_creatore_ritira_la_sua_quota() {
    let mut e = env();
    let u = e.jar_user(10_000 * ONE);
    e.harvest(&[u.acc]).unwrap();
    e.distribute().unwrap();

    let thief = funded(&mut e.svm);
    let p = e.payer.insecure_clone();
    let thief_acc = create_account(&mut e.svm, &p, &e.m, &thief.pubkey());
    assert_err(e.claim_creator(&thief, &thief_acc), "ConstraintHasOne");

    let dest = create_account(&mut e.svm, &p, &e.m, &p.pubkey());
    e.claim_creator(&p, &dest).unwrap();
    // Il ritiro è un trasferimento: paga la tassa del token (5% di 80).
    assert_eq!(balance(&e.svm, &dest), 76 * ONE);
    let t = e.tax_state();
    assert_eq!(t.creator_pending, 0);
    assert_eq!(t.total_creator_claimed, 80 * ONE);
    assert_eq!(e.engine_balance(), 340 * ONE);
    e.assert_solvent();
    assert_err(e.claim_creator(&p, &dest), "NothingToClaim");
}

/// T24: i rimborsi della tassa si possono chiedere solo con la firma della PDA di
/// jar_vault. Un wallet che chiama direttamente il Tax Engine fallisce.
#[test]
fn t24_rimborso_solo_dal_vault() {
    let mut e = env();
    let u = e.jar_user(10_000 * ONE);
    let mint = e.mint();
    let thief = funded(&mut e.svm);

    // 1. Il ladro firma al posto della PDA del vault.
    let i = ix(
        TAX,
        tacc::RefundWithheld {
            vault_authority: thief.pubkey(),
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: withheld_authority_pda(),
            account: u.acc,
            token_program: TOKEN_2022,
        },
        tins::RefundWithheld {},
    );
    assert_err(send(&mut e.svm, &thief, &[i], &[]), "ConstraintSeeds");

    // 2. Passa l'indirizzo giusto della PDA ma non può firmare per lei.
    let mut i = ix(
        TAX,
        tacc::RefundWithheld {
            vault_authority: authority_pda(),
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: withheld_authority_pda(),
            account: u.acc,
            token_program: TOKEN_2022,
        },
        tins::RefundWithheld {},
    );
    i.accounts[0].is_signer = false;
    assert_err(send(&mut e.svm, &thief, &[i], &[]), "AccountNotSigner");

    // 3. Stesso controllo per l'accredito della quota JAR.
    let mut i = ix(
        TAX,
        tacc::ReceiveJarSweep {
            vault_authority: authority_pda(),
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: withheld_authority_pda(),
            engine_vault: engine_vault_pda(&mint),
            token_program: TOKEN_2022,
        },
        tins::ReceiveJarSweep { amount: 1 },
    );
    i.accounts[0].is_signer = false;
    assert_err(send(&mut e.svm, &thief, &[i], &[]), "AccountNotSigner");

    // La tassa è ancora lì.
    assert_eq!(withheld(&e.svm, &u.acc), 500 * ONE);
    assert_eq!(e.tax_state().total_refunded, 0);
}

/// T15: harvest con un numero di conti limitato e solo conti Token-2022.
#[test]
fn harvest_limiti() {
    let mut e = env();
    assert_err(e.harvest(&[]), "TooManyAccounts");
    let many: Vec<Pubkey> = (0..26).map(|_| Pubkey::new_unique()).collect();
    assert_err(e.harvest(&many), "TooManyAccounts");
    let not_token = e.payer.pubkey();
    assert_err(e.harvest(&[not_token]), "InvalidHarvestAccount");
}

/// La contabilità delle tasse esiste solo per i token della factory, una volta sola.
#[test]
fn init_tax_state_solo_per_token_jar() {
    let mut e = env();
    assert!(e.init_tax_state().is_err(), "doppia inizializzazione");

    // Un mint Token-2022 qualsiasi, anche con transfer fee, non ha TokenRecord.
    let p = e.payer.insecure_clone();
    let other = create_mint(
        &mut e.svm,
        &p,
        MintOpts {
            fee_bps: Some(500),
            ..Default::default()
        },
    );
    e.m = other;
    assert_err(e.init_tax_state(), "AccountNotInitialized");
}

/// ADR 0003: un lock di token JAR non paga la tassa; resta solo l'1% per JAR.
/// Tassa 6%: 1000 inviati, 990 accreditati, 10 dovuti a JAR.
#[test]
fn lock_jar_senza_tassa() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    let before = balance(&e.svm, &u.acc);
    e.lock_jar(&u, 1, 1_000 * ONE, 30 * DAY).unwrap();

    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let p = e.position(&pos);
    assert_eq!(p.amount, 990 * ONE);
    assert_eq!(p.multiplier_bps, 12_500);
    assert_eq!(before - balance(&e.svm, &u.acc), 1_000 * ONE);
    assert_eq!(e.vault_balance(), 1_000 * ONE);
    assert_eq!(withheld(&e.svm, &lock_vault_pda(&e.mint())), 0);
    let mv = e.mint_vault();
    assert_eq!(mv.total_locked, 990 * ONE);
    assert_eq!(mv.jar_owed, 10 * ONE);
    assert_eq!(e.tax_state().total_refunded, 60 * ONE);
    e.assert_i1();
}

/// Il ritiro JAR consegna l'importo pieno; la tassa già trattenuta sul conto di
/// destinazione (di altri trasferimenti) non viene rimborsata ma raccolta (T23).
#[test]
fn withdraw_jar_importo_pieno() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    // Il conto dell'utente ha già 600 di tassa trattenuta dal trasferimento iniziale.
    assert_eq!(withheld(&e.svm, &u.acc), 600 * ONE);
    e.lock_jar(&u, 1, 1_000 * ONE, DAY).unwrap();
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let before = balance(&e.svm, &u.acc);
    let kp = u.kp.insecure_clone();
    e.withdraw_jar(&kp, &pos, &u.acc, 990 * ONE).unwrap();
    assert_eq!(balance(&e.svm, &u.acc) - before, 990 * ONE);
    assert_eq!(withheld(&e.svm, &u.acc), 0);
    // I 600 preesistenti sono finiti nel mint, pronti per `distribute`.
    assert_eq!(mint_withheld(&e), 600 * ONE);
    let t = e.tax_state();
    assert_eq!(t.total_refunded, 60 * ONE + 59_400_000);
    let mv = e.mint_vault();
    assert_eq!(mv.total_locked, 0);
    assert_eq!(e.vault_balance(), mv.jar_owed);
    e.assert_i1();
    assert_err(e.withdraw_jar(&kp, &pos, &u.acc, 1), "ExceedsUnlocked");
}

/// T23: la tassa già trattenuta sul lock_vault (da un `lock` classico) non viene
/// "rimborsata" al lock successivo: il preventivo harvest la manda al mint.
#[test]
fn t23_harvest_preventivo_sul_vault() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    e.lock_for(&u, 1, 1_000 * ONE, DAY).unwrap();
    let lv = lock_vault_pda(&e.mint());
    assert_eq!(withheld(&e.svm, &lv), 60 * ONE);
    assert_eq!(
        e.position(&position_pda(&u.kp.pubkey(), &e.mint(), 1))
            .amount,
        940 * ONE
    );

    e.lock_jar(&u, 2, 1_000 * ONE, DAY).unwrap();
    let p2 = e.position(&position_pda(&u.kp.pubkey(), &e.mint(), 2));
    assert_eq!(p2.amount, 990 * ONE);
    assert_eq!(withheld(&e.svm, &lv), 0);
    // Tassa del primo lock (60) + quella iniziale dell'utente restano tasse.
    assert_eq!(mint_withheld(&e), 60 * ONE);
    assert_eq!(e.tax_state().total_refunded, 60 * ONE);
    e.assert_i1();
}

/// La quota JAR dei lock viene versata per intero al secchio JAR del motore.
#[test]
fn sweep_versa_la_quota_jar() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    e.lock_jar(&u, 1, 1_000 * ONE, DAY).unwrap();
    e.lock_jar(&u, 2, 500 * ONE, DAY).unwrap();
    assert_eq!(e.mint_vault().jar_owed, 15 * ONE);

    e.sweep_jar_owed().unwrap();
    let mv = e.mint_vault();
    assert_eq!(mv.jar_owed, 0);
    assert_eq!(e.vault_balance(), mv.total_locked);
    let t = e.tax_state();
    assert_eq!(t.jar_pending, 15 * ONE);
    assert_eq!(t.total_jar, 15 * ONE);
    assert_eq!(e.engine_balance(), 15 * ONE);
    assert_eq!(withheld(&e.svm, &engine_vault_pda(&e.mint())), 0);
    e.assert_solvent();
    e.assert_i1();
    assert_err(e.sweep_jar_owed(), "NothingToSweep");

    // Le posizioni restano intatte e ritirabili per intero.
    warp(&mut e.svm, DAY);
    let kp = u.kp.insecure_clone();
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 2);
    e.withdraw_jar(&kp, &pos, &u.acc, 495 * ONE).unwrap();
    e.assert_i1();
}

/// I7: anche con il Tax Engine in mezzo, il ritiro classico resta disponibile e la pausa
/// blocca solo i nuovi lock.
#[test]
fn i7_ritiri_jar_sempre_possibili() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    e.lock_jar(&u, 1, 1_000 * ONE, DAY).unwrap();
    e.lock_jar(&u, 2, 1_000 * ONE, DAY).unwrap();
    let signers = [e.gov.g(0).insecure_clone(), e.gov.g(1).insecure_clone()];
    e.gov
        .pause(
            &mut e.svm,
            MODULE_VAULT,
            72 * 3600,
            &[&signers[0], &signers[1]],
        )
        .unwrap();
    assert_err(e.lock_jar(&u, 3, ONE, DAY), "Paused");
    warp(&mut e.svm, DAY);
    let kp = u.kp.insecure_clone();
    let p1 = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    let p2 = position_pda(&u.kp.pubkey(), &e.mint(), 2);
    e.withdraw_jar(&kp, &p1, &u.acc, 990 * ONE).unwrap();
    // Uscita classica (paga la tassa) per una posizione aperta con lock_jar.
    let dest = create_account(&mut e.svm, &e.payer.insecure_clone(), &e.m, &kp.pubkey());
    e.withdraw(&kp, &p2, &dest, 990 * ONE).unwrap();
    assert_eq!(balance(&e.svm, &dest), 930_600_000);
    e.assert_i1();
    e.sweep_jar_owed().unwrap();
    assert_eq!(e.vault_balance(), 0);
}

/// Attacchi alla modalità JAR: mint non JAR, contabilità di un altro token, ritiro altrui,
/// sweep verso un conto falso.
#[test]
fn attacchi_modalita_jar() {
    let mut e = env6();
    let u = e.jar_user(10_000 * ONE);
    let jar_mint = e.mint();

    // Un mint Token-2022 con fee ma fuori dalla factory, con la sua custodia.
    let p = e.payer.insecure_clone();
    let other = create_mint(
        &mut e.svm,
        &p,
        MintOpts {
            fee_bps: Some(600),
            ..Default::default()
        },
    );
    e.init_mint_vault_for(other.mint, TOKEN_2022).unwrap();
    let ou = {
        let acc = create_account(&mut e.svm, &p, &other, &u.kp.pubkey());
        mint_to(&mut e.svm, &p, &other, &acc, 1_000 * ONE);
        acc
    };
    let mk = |e: &Env, tax_state: Pubkey| {
        let mut a = e.lock_jar_accounts(&u.kp.pubkey(), &ou, 1);
        a.mint = other.mint;
        a.mint_vault = mint_vault_pda(&other.mint);
        a.lock_vault = lock_vault_pda(&other.mint);
        a.position = position_pda(&u.kp.pubkey(), &other.mint, 1);
        a.tax_state = tax_state;
        ix(
            VAULT,
            a,
            jar_vault::instruction::LockJar {
                nonce: 1,
                amount: 100 * ONE,
                cliff_ts: now(&e.svm) + DAY,
                unlock_ts: now(&e.svm) + DAY,
                beneficiary: u.kp.pubkey(),
            },
        )
    };
    // Senza contabilità: non è un token JAR.
    let i = mk(&e, tax_state_pda(&other.mint));
    assert_err(send(&mut e.svm, &u.kp, &[i], &[]), "AccountNotInitialized");
    // Con la contabilità di un token JAR: i seed non corrispondono.
    let i = mk(&e, tax_state_pda(&jar_mint));
    assert_err(send(&mut e.svm, &u.kp, &[i], &[]), "ConstraintSeeds");

    // Ritiro di una posizione altrui.
    e.lock_jar(&u, 1, 1_000 * ONE, DAY).unwrap();
    warp(&mut e.svm, DAY);
    let pos = position_pda(&u.kp.pubkey(), &jar_mint, 1);
    let thief = funded(&mut e.svm);
    let thief_acc = create_account(&mut e.svm, &p, &e.m, &thief.pubkey());
    assert_err(
        e.withdraw_jar(&thief, &pos, &thief_acc, 990 * ONE),
        "ConstraintHasOne",
    );
    // Destinazione = vault (Anchor lo blocca già come conto mutabile duplicato).
    let kp = u.kp.insecure_clone();
    assert_err(
        e.withdraw_jar(&kp, &pos, &lock_vault_pda(&jar_mint), 990 * ONE),
        "ConstraintDuplicateMutableAccount",
    );

    // Sweep verso un conto che non è l'engine_vault.
    let mut a = jar_vault::accounts::SweepJarOwed {
        mint: jar_mint,
        mint_vault: mint_vault_pda(&jar_mint),
        lock_vault: lock_vault_pda(&jar_mint),
        vault_authority: authority_pda(),
        tax_state: tax_state_pda(&jar_mint),
        withheld_authority: withheld_authority_pda(),
        engine_vault: thief_acc,
        tax_engine_program: TAX,
        token_program: TOKEN_2022,
    };
    let i = ix(VAULT, a, jar_vault::instruction::SweepJarOwed {});
    assert!(send(&mut e.svm, &thief, &[i], &[]).is_err());
    // Programma del Tax Engine falso.
    a.engine_vault = engine_vault_pda(&jar_mint);
    a.tax_engine_program = Pubkey::new_unique();
    let i = ix(VAULT, a, jar_vault::instruction::SweepJarOwed {});
    assert!(send(&mut e.svm, &thief, &[i], &[]).is_err());
    assert_eq!(e.mint_vault().jar_owed, 10 * ONE);
    e.assert_i1();
}

/// Invariante di sistema su uno scenario con più utenti: nessun token creato o perso.
/// offerta = Σ saldi + Σ trattenute (conti e mint); I1 e solvibilità a ogni passo.
#[test]
fn conservazione_scenario_multi_utente() {
    let mut e = env6();
    let users: Vec<User> = (0..4)
        .map(|i| e.jar_user((1_000 + i * 777) * ONE))
        .collect();
    let mut accounts: Vec<Pubkey> = users.iter().map(|u| u.acc).collect();
    accounts.push(e.creator_ata());
    accounts.push(lock_vault_pda(&e.mint()));
    accounts.push(engine_vault_pda(&e.mint()));

    let check = |e: &Env| {
        let held: u64 = accounts
            .iter()
            .map(|a| balance(&e.svm, a) + withheld(&e.svm, a))
            .sum();
        assert_eq!(held + mint_withheld(e), supply(&e.svm, &e.mint()));
        e.assert_i1();
        e.assert_solvent();
    };
    check(&e);
    for (i, u) in users.iter().enumerate() {
        e.lock_jar(u, 1, (100 + i as u64 * 33) * ONE + 7, DAY * (1 + i as i64))
            .unwrap();
        check(&e);
    }
    e.harvest(&accounts[..4]).unwrap();
    e.distribute().unwrap();
    check(&e);
    e.sweep_jar_owed().unwrap();
    check(&e);
    warp(&mut e.svm, 4 * DAY);
    for u in &users {
        let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
        let amt = e.position(&pos).amount;
        let kp = u.kp.insecure_clone();
        e.withdraw_jar(&kp, &pos, &u.acc, amt).unwrap();
        check(&e);
    }
    let mv = e.mint_vault();
    assert_eq!((mv.total_locked, mv.jar_owed), (0, 0));
    assert_eq!(e.vault_balance(), 0);
    let p = e.payer.insecure_clone();
    let d = e.creator_ata();
    e.claim_creator(&p, &d).unwrap();
    check(&e);
}
