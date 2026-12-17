//! Spike S0-4 — "lock senza tassa" (ADR 0002 §1.1).
//!
//! Verifica empiricamente, contro il vero programma Token-2022 (v11.0.0 incluso in
//! LiteSVM 0.18.4), i comportamenti su cui si basa il design:
//!  1. la transfer fee resta trattenuta (withheld) nell'account di destinazione;
//!  2. la `withdraw_withheld_authority` può riportare il withheld del vault nel vault
//!     stesso senza la firma del proprietario del vault, e senza nuova tassa;
//!  3. la stessa autorità NON può toccare il saldo disponibile, solo il withheld;
//!  4. `harvest_withheld_tokens_to_mint` è permissionless (chiunque può chiamarla);
//!  5. trasferimento + recupero nella stessa transazione non lasciano residui;
//!  6. rimborso all'uscita: harvest preventivo dell'account utente, poi trasferimento,
//!     poi recupero: viene rimborsata SOLO la tassa di quel trasferimento;
//!  7. una modifica della tassa diventa effettiva solo dopo 2 epoch.
//!
//! Le chiavi sono generate al volo e non hanno valore. Il ruolo di "Tax Engine PDA"
//! e di "Vault PDA" è interpretato qui da keypair: la firma tramite PDA (CPI con
//! seed) verrà verificata nei test dei programmi in Fase 1–2.

use litesvm::LiteSVM;
use solana_address::Address;
use solana_instruction::Instruction;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;
use spl_token_2022_interface::{
    extension::{
        transfer_fee::{instruction as tf, TransferFeeAmount, TransferFeeConfig},
        BaseStateWithExtensions, ExtensionType, StateWithExtensions,
    },
    instruction as ti,
    state::{Account, Mint},
    ID as TOKEN_2022,
};

const DECIMALS: u8 = 6;
const ONE: u64 = 1_000_000; // 1 token
const FEE_BPS: u16 = 600; // 6% (1% JAR + 5% personalizzabile)
const MAX_FEE: u64 = u64::MAX;

struct Env {
    svm: LiteSVM,
    payer: Keypair,
    mint: Keypair,
    mint_auth: Keypair,
    fee_cfg_auth: Keypair,  // in produzione: PDA del Tax Engine
    withdraw_auth: Keypair, // in produzione: PDA del Tax Engine
}

fn send(
    svm: &mut LiteSVM,
    payer: &Keypair,
    ixs: &[Instruction],
    signers: &[&Keypair],
) -> Result<(), String> {
    let msg = Message::new(ixs, Some(&payer.pubkey()));
    let mut all: Vec<&Keypair> = vec![payer];
    all.extend_from_slice(signers);
    let tx = Transaction::new(&all, msg, svm.latest_blockhash());
    svm.send_transaction(tx)
        .map(|_| ())
        .map_err(|e| format!("{:?} {:?}", e.err, e.meta.logs))
}

fn setup() -> Env {
    let mut svm = LiteSVM::new();
    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 100_000_000_000).unwrap();
    let mint = Keypair::new();
    let mint_auth = Keypair::new();
    let fee_cfg_auth = Keypair::new();
    let withdraw_auth = Keypair::new();

    let space =
        ExtensionType::try_calculate_account_len::<Mint>(&[ExtensionType::TransferFeeConfig])
            .unwrap();
    let rent = svm.minimum_balance_for_rent_exemption(space);
    let ixs = vec![
        solana_system_interface::instruction::create_account(
            &payer.pubkey(),
            &mint.pubkey(),
            rent,
            space as u64,
            &TOKEN_2022,
        ),
        tf::initialize_transfer_fee_config(
            &TOKEN_2022,
            &mint.pubkey(),
            Some(&fee_cfg_auth.pubkey()),
            Some(&withdraw_auth.pubkey()),
            FEE_BPS,
            MAX_FEE,
        )
        .unwrap(),
        // Nessuna freeze authority: regola T10.
        ti::initialize_mint2(
            &TOKEN_2022,
            &mint.pubkey(),
            &mint_auth.pubkey(),
            None,
            DECIMALS,
        )
        .unwrap(),
    ];
    send(&mut svm, &payer, &ixs, &[&mint]).unwrap();
    Env {
        svm,
        payer,
        mint,
        mint_auth,
        fee_cfg_auth,
        withdraw_auth,
    }
}

fn new_token_account(env: &mut Env, owner: &Address) -> Address {
    let acc = Keypair::new();
    let space =
        ExtensionType::try_calculate_account_len::<Account>(&[ExtensionType::TransferFeeAmount])
            .unwrap();
    let rent = env.svm.minimum_balance_for_rent_exemption(space);
    let ixs = vec![
        solana_system_interface::instruction::create_account(
            &env.payer.pubkey(),
            &acc.pubkey(),
            rent,
            space as u64,
            &TOKEN_2022,
        ),
        ti::initialize_account3(&TOKEN_2022, &acc.pubkey(), &env.mint.pubkey(), owner).unwrap(),
    ];
    let payer = env.payer.insecure_clone();
    send(&mut env.svm, &payer, &ixs, &[&acc]).unwrap();
    acc.pubkey()
}

fn mint_to(env: &mut Env, dest: &Address, amount: u64) {
    let ix = ti::mint_to_checked(
        &TOKEN_2022,
        &env.mint.pubkey(),
        dest,
        &env.mint_auth.pubkey(),
        &[],
        amount,
        DECIMALS,
    )
    .unwrap();
    let (payer, ma) = (env.payer.insecure_clone(), env.mint_auth.insecure_clone());
    send(&mut env.svm, &payer, &[ix], &[&ma]).unwrap();
}

/// (saldo disponibile, withheld) di un token account.
fn bal(env: &Env, acc: &Address) -> (u64, u64) {
    let data = env.svm.get_account(acc).unwrap().data;
    let st = StateWithExtensions::<Account>::unpack(&data).unwrap();
    let w: u64 = st
        .get_extension::<TransferFeeAmount>()
        .unwrap()
        .withheld_amount
        .into();
    (st.base.amount, w)
}

fn mint_withheld(env: &Env) -> u64 {
    let data = env.svm.get_account(&env.mint.pubkey()).unwrap().data;
    let st = StateWithExtensions::<Mint>::unpack(&data).unwrap();
    st.get_extension::<TransferFeeConfig>()
        .unwrap()
        .withheld_amount
        .into()
}

fn current_fee(env: &Env, amount: u64) -> u64 {
    let data = env.svm.get_account(&env.mint.pubkey()).unwrap().data;
    let st = StateWithExtensions::<Mint>::unpack(&data).unwrap();
    let epoch = env.svm.get_sysvar::<solana_clock::Clock>().epoch;
    st.get_extension::<TransferFeeConfig>()
        .unwrap()
        .calculate_epoch_fee(epoch, amount)
        .unwrap()
}

fn transfer(env: &mut Env, from: &Address, owner: &Keypair, to: &Address, amount: u64) -> u64 {
    let fee = current_fee(env, amount);
    let ix = tf::transfer_checked_with_fee(
        &TOKEN_2022,
        from,
        &env.mint.pubkey(),
        to,
        &owner.pubkey(),
        &[],
        amount,
        DECIMALS,
        fee,
    )
    .unwrap();
    let payer = env.payer.insecure_clone();
    send(&mut env.svm, &payer, &[ix], &[owner]).unwrap();
    fee
}

#[test]
fn t1_la_tassa_resta_trattenuta_nel_destinatario() {
    let mut env = setup();
    let user = Keypair::new();
    let vault_owner = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let va = new_token_account(&mut env, &vault_owner.pubkey());
    mint_to(&mut env, &ua, 1_000 * ONE);
    let fee = transfer(&mut env, &ua, &user, &va, 1_000 * ONE);
    assert_eq!(fee, 60 * ONE, "6% di 1000");
    assert_eq!(bal(&env, &va), (940 * ONE, 60 * ONE));
    assert_eq!(bal(&env, &ua), (0, 0));
}

#[test]
fn t2_recupero_del_withheld_nel_vault_senza_firma_del_vault_e_senza_nuova_tassa() {
    let mut env = setup();
    let user = Keypair::new();
    let vault_owner = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let va = new_token_account(&mut env, &vault_owner.pubkey());
    mint_to(&mut env, &ua, 1_000 * ONE);
    transfer(&mut env, &ua, &user, &va, 1_000 * ONE);

    let ix = tf::withdraw_withheld_tokens_from_accounts(
        &TOKEN_2022,
        &env.mint.pubkey(),
        &va,
        &env.withdraw_auth.pubkey(),
        &[],
        &[&va],
    )
    .unwrap();
    let (p, w) = (
        env.payer.insecure_clone(),
        env.withdraw_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &[ix], &[&w]).unwrap(); // vault_owner NON firma
    assert_eq!(
        bal(&env, &va),
        (1_000 * ONE, 0),
        "il vault riceve l'intero importo depositato"
    );
}

#[test]
fn t3_l_autorita_withdraw_non_puo_toccare_il_saldo_disponibile() {
    let mut env = setup();
    let user = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let wa = env.withdraw_auth.pubkey();
    let attacker_dest = new_token_account(&mut env, &wa);
    mint_to(&mut env, &ua, 500 * ONE); // mint_to non genera tassa: withheld = 0
    let ix = tf::withdraw_withheld_tokens_from_accounts(
        &TOKEN_2022,
        &env.mint.pubkey(),
        &attacker_dest,
        &env.withdraw_auth.pubkey(),
        &[],
        &[&ua],
    )
    .unwrap();
    let (p, w) = (
        env.payer.insecure_clone(),
        env.withdraw_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &[ix], &[&w]).unwrap();
    assert_eq!(bal(&env, &ua), (500 * ONE, 0), "saldo dell'utente intatto");
    assert_eq!(bal(&env, &attacker_dest), (0, 0), "nessun token sottratto");

    // E non può trasferire dal conto dell'utente: la transfer richiede la firma del proprietario.
    let ix = tf::transfer_checked_with_fee(
        &TOKEN_2022,
        &ua,
        &env.mint.pubkey(),
        &attacker_dest,
        &env.withdraw_auth.pubkey(),
        &[],
        ONE,
        DECIMALS,
        current_fee(&env, ONE),
    )
    .unwrap();
    assert!(send(&mut env.svm, &p, &[ix], &[&w]).is_err());
}

#[test]
fn t4_harvest_e_permissionless() {
    let mut env = setup();
    let user = Keypair::new();
    let other = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let oa = new_token_account(&mut env, &other.pubkey());
    mint_to(&mut env, &ua, 1_000 * ONE);
    transfer(&mut env, &ua, &user, &oa, 1_000 * ONE);
    // Un estraneo qualsiasi (il payer) esegue l'harvest senza altre firme.
    let ix = tf::harvest_withheld_tokens_to_mint(&TOKEN_2022, &env.mint.pubkey(), &[&oa]).unwrap();
    let p = env.payer.insecure_clone();
    send(&mut env.svm, &p, &[ix], &[]).unwrap();
    assert_eq!(bal(&env, &oa), (940 * ONE, 0));
    assert_eq!(mint_withheld(&env), 60 * ONE);
}

#[test]
fn t5_deposito_e_recupero_atomici_non_lasciano_residui() {
    let mut env = setup();
    let user = Keypair::new();
    let vault_owner = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let va = new_token_account(&mut env, &vault_owner.pubkey());
    mint_to(&mut env, &ua, 1_000 * ONE);
    let fee = current_fee(&env, 1_000 * ONE);
    let ixs = vec![
        tf::transfer_checked_with_fee(
            &TOKEN_2022,
            &ua,
            &env.mint.pubkey(),
            &va,
            &user.pubkey(),
            &[],
            1_000 * ONE,
            DECIMALS,
            fee,
        )
        .unwrap(),
        tf::withdraw_withheld_tokens_from_accounts(
            &TOKEN_2022,
            &env.mint.pubkey(),
            &va,
            &env.withdraw_auth.pubkey(),
            &[],
            &[&va],
        )
        .unwrap(),
    ];
    let (p, w) = (
        env.payer.insecure_clone(),
        env.withdraw_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &ixs, &[&user, &w]).unwrap();
    assert_eq!(bal(&env, &va), (1_000 * ONE, 0));
    // La quota JAR dell'1% (10 token) resta contabilizzata come dovuta: la registrerà jar_vault.
}

#[test]
fn t6_rimborso_in_uscita_rimborsa_solo_la_tassa_di_quel_trasferimento() {
    let mut env = setup();
    let user = Keypair::new();
    let vault_owner = Keypair::new();
    let third = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let va = new_token_account(&mut env, &vault_owner.pubkey());
    let ta = new_token_account(&mut env, &third.pubkey());
    mint_to(&mut env, &va, 1_000 * ONE);
    mint_to(&mut env, &ta, 1_000 * ONE);
    // L'utente ha già ricevuto un trasferimento tassato da terzi: 30 token di withheld "veri".
    transfer(&mut env, &ta, &third, &ua, 500 * ONE);
    assert_eq!(bal(&env, &ua), (470 * ONE, 30 * ONE));

    // Uscita dal vault: harvest preventivo (permissionless) + trasferimento + recupero, atomici.
    let fee = current_fee(&env, 100 * ONE);
    let ixs = vec![
        tf::harvest_withheld_tokens_to_mint(&TOKEN_2022, &env.mint.pubkey(), &[&ua]).unwrap(),
        tf::transfer_checked_with_fee(
            &TOKEN_2022,
            &va,
            &env.mint.pubkey(),
            &ua,
            &vault_owner.pubkey(),
            &[],
            100 * ONE,
            DECIMALS,
            fee,
        )
        .unwrap(),
        tf::withdraw_withheld_tokens_from_accounts(
            &TOKEN_2022,
            &env.mint.pubkey(),
            &ua,
            &env.withdraw_auth.pubkey(),
            &[],
            &[&ua],
        )
        .unwrap(),
    ];
    let (p, w) = (
        env.payer.insecure_clone(),
        env.withdraw_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &ixs, &[&vault_owner, &w]).unwrap();
    assert_eq!(
        bal(&env, &ua),
        (570 * ONE, 0),
        "riceve 100 pieni, i 30 di tasse altrui non vengono rimborsati"
    );
    assert_eq!(
        mint_withheld(&env),
        30 * ONE,
        "la tassa dei terzi resta al Tax Engine"
    );
}

#[test]
fn t6b_senza_harvest_preventivo_il_rimborso_includerebbe_tasse_altrui() {
    // Dimostra perché l'harvest preventivo è OBBLIGATORIO nel design.
    let mut env = setup();
    let user = Keypair::new();
    let vault_owner = Keypair::new();
    let third = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let va = new_token_account(&mut env, &vault_owner.pubkey());
    let ta = new_token_account(&mut env, &third.pubkey());
    mint_to(&mut env, &va, 1_000 * ONE);
    mint_to(&mut env, &ta, 1_000 * ONE);
    transfer(&mut env, &ta, &third, &ua, 500 * ONE);
    let fee = current_fee(&env, 100 * ONE);
    let ixs = vec![
        tf::transfer_checked_with_fee(
            &TOKEN_2022,
            &va,
            &env.mint.pubkey(),
            &ua,
            &vault_owner.pubkey(),
            &[],
            100 * ONE,
            DECIMALS,
            fee,
        )
        .unwrap(),
        tf::withdraw_withheld_tokens_from_accounts(
            &TOKEN_2022,
            &env.mint.pubkey(),
            &ua,
            &env.withdraw_auth.pubkey(),
            &[],
            &[&ua],
        )
        .unwrap(),
    ];
    let (p, w) = (
        env.payer.insecure_clone(),
        env.withdraw_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &ixs, &[&vault_owner, &w]).unwrap();
    assert_eq!(
        bal(&env, &ua),
        (600 * ONE, 0),
        "l'utente incasserebbe anche 30 token di tasse non sue"
    );
}

#[test]
fn t7_la_nuova_tassa_vale_solo_dopo_due_epoch() {
    let mut env = setup();
    let ix = tf::set_transfer_fee(
        &TOKEN_2022,
        &env.mint.pubkey(),
        &env.fee_cfg_auth.pubkey(),
        &[],
        1_000,
        MAX_FEE,
    )
    .unwrap();
    let (p, a) = (
        env.payer.insecure_clone(),
        env.fee_cfg_auth.insecure_clone(),
    );
    send(&mut env.svm, &p, &[ix], &[&a]).unwrap();

    let start = env.svm.get_sysvar::<solana_clock::Clock>();
    let at = |env: &mut Env, epoch_offset: u64| {
        let mut c = start.clone();
        c.epoch = start.epoch + epoch_offset;
        env.svm.set_sysvar(&c);
        current_fee(env, 1_000 * ONE)
    };
    assert_eq!(at(&mut env, 0), 60 * ONE, "epoch corrente: ancora 6%");
    assert_eq!(at(&mut env, 1), 60 * ONE, "epoch +1: ancora 6%");
    assert_eq!(at(&mut env, 2), 100 * ONE, "epoch +2: 10%");

    // Verifica sul trasferimento reale (non solo sul calcolo) all'epoch +1 e +2.
    let user = Keypair::new();
    let other = Keypair::new();
    let ua = new_token_account(&mut env, &user.pubkey());
    let oa = new_token_account(&mut env, &other.pubkey());
    mint_to(&mut env, &ua, 2_000 * ONE);
    let mut c = start.clone();
    c.epoch = start.epoch + 1;
    env.svm.set_sysvar(&c);
    let wrong = tf::transfer_checked_with_fee(
        &TOKEN_2022,
        &ua,
        &env.mint.pubkey(),
        &oa,
        &user.pubkey(),
        &[],
        1_000 * ONE,
        DECIMALS,
        100 * ONE,
    )
    .unwrap();
    let err = send(&mut env.svm, &p, &[wrong], &[&user])
        .expect_err("a epoch +1 la tassa al 10% deve essere rifiutata");
    assert!(
        err.contains("Calculated fee does not match expected fee"),
        "motivo atteso: fee mismatch, ottenuto: {err}"
    );
    c.epoch = start.epoch + 2;
    env.svm.set_sysvar(&c);
    env.svm.expire_blockhash();
    transfer(&mut env, &ua, &user, &oa, 1_000 * ONE);
    assert_eq!(bal(&env, &oa), (900 * ONE, 100 * ONE));
}
