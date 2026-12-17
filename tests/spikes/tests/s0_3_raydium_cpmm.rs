//! Spike S0-3 — compatibilità di Raydium CPMM con i mint Token-2022 di JAR.
//!
//! Usa il **programma reale** Raydium CPMM pubblicato su devnet
//! (`DRaycpLY18LhpbydsBWbVJtxpNv9oXPgjRSfpF2bWpYb`) e i suoi account di configurazione,
//! scaricati da devnet in `fixtures/raydium-cpmm-devnet/` (vedi il README lì) ed
//! eseguiti in locale con LiteSVM. Nessun fondo reale, nessuna transazione su devnet.
//!
//! Verifica:
//!  1. creazione del pool con un mint Token-2022 con Transfer Fee (6%) + un mint SPL;
//!  2. burn del 100% degli LP ricevuti dal creatore (decisione ADR 0001 §3);
//!  3. swap in entrambe le direzioni, con la tassa applicata dal Token-2022 sui
//!     trasferimenti da e verso il pool;
//!  4. rifiuto dei mint con estensioni non supportate (TransferHook, PermanentDelegate),
//!     a conferma della decisione di non usarle (architettura §5.3).

use base64::Engine;
use litesvm::LiteSVM;
use solana_account::Account as SolAccount;
use solana_address::Address;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;
use spl_token_2022_interface::{
    extension::{
        transfer_fee::{instruction as tf, TransferFeeAmount, TransferFeeConfig},
        BaseStateWithExtensions, ExtensionType, StateWithExtensions,
    },
    instruction as t22,
    state::{Account as T22Account, Mint as T22Mint},
    ID as TOKEN_2022,
};

const CPMM: Address = Address::from_str_const("DRaycpLY18LhpbydsBWbVJtxpNv9oXPgjRSfpF2bWpYb");
const AMM_CONFIG: Address = Address::from_str_const("5MxLgy9oPdTC3YgkiePHqr3EoCRD9uLVYRQS2ANAs7wy");
const CREATE_POOL_FEE: Address =
    Address::from_str_const("3oE58BKVt8KuYkGxx8zBojugnymWmBiyafWgMrnb6eYy");
const ATA_PROGRAM: Address =
    Address::from_str_const("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSVAR_RENT: Address = Address::from_str_const("SysvarRent111111111111111111111111111111111");
const TOKEN: Address = spl_token_interface::ID;
const SYSTEM: Address = solana_system_interface::program::ID;

const IX_INITIALIZE: [u8; 8] = [175, 175, 109, 31, 13, 152, 155, 237]; // sha256("global:initialize")[..8]
const IX_SWAP_BASE_INPUT: [u8; 8] = [143, 190, 90, 218, 196, 30, 51, 222]; // sha256("global:swap_base_input")[..8]

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/raydium-cpmm-devnet");
const ONE: u64 = 1_000_000;
const FEE_BPS: u16 = 600;

fn send(
    svm: &mut LiteSVM,
    payer: &Keypair,
    ixs: &[Instruction],
    signers: &[&Keypair],
) -> Result<Vec<String>, String> {
    let msg = Message::new(ixs, Some(&payer.pubkey()));
    let mut all: Vec<&Keypair> = vec![payer];
    all.extend_from_slice(signers);
    let tx = Transaction::new(&all, msg, svm.latest_blockhash());
    svm.send_transaction(tx)
        .map(|m| m.logs)
        .map_err(|e| format!("{:?} {:?}", e.err, e.meta.logs))
}

fn load_fixture(svm: &mut LiteSVM, addr: &Address) {
    let v: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{FIXTURES}/{addr}.json")).unwrap())
            .unwrap();
    let a = &v["account"];
    let data = base64::engine::general_purpose::STANDARD
        .decode(a["data"][0].as_str().unwrap())
        .unwrap();
    svm.set_account(
        *addr,
        SolAccount {
            lamports: a["lamports"].as_u64().unwrap(),
            data,
            owner: a["owner"].as_str().unwrap().parse().unwrap(),
            executable: a["executable"].as_bool().unwrap(),
            rent_epoch: 0,
        },
    )
    .unwrap();
}

fn pda(seeds: &[&[u8]], program: &Address) -> Address {
    Address::find_program_address(seeds, program).0
}

struct Env {
    svm: LiteSVM,
    payer: Keypair,
}

fn setup() -> Env {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(CPMM, format!("{FIXTURES}/cpmm.so"))
        .unwrap();
    load_fixture(&mut svm, &AMM_CONFIG);
    load_fixture(&mut svm, &CREATE_POOL_FEE);
    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 100_000_000_000).unwrap();
    Env { svm, payer }
}

/// Crea un mint Token-2022 con le estensioni indicate (Transfer Fee sempre inclusa se `fee`).
fn create_t22_mint(
    env: &mut Env,
    mint_auth: &Address,
    exts: &[ExtensionType],
    fee: bool,
) -> Address {
    let mint = Keypair::new();
    let mut all = exts.to_vec();
    if fee {
        all.push(ExtensionType::TransferFeeConfig);
    }
    let space = ExtensionType::try_calculate_account_len::<T22Mint>(&all).unwrap();
    let rent = env.svm.minimum_balance_for_rent_exemption(space);
    let mut ixs = vec![solana_system_interface::instruction::create_account(
        &env.payer.pubkey(),
        &mint.pubkey(),
        rent,
        space as u64,
        &TOKEN_2022,
    )];
    if fee {
        ixs.push(
            tf::initialize_transfer_fee_config(
                &TOKEN_2022,
                &mint.pubkey(),
                None,
                Some(mint_auth),
                FEE_BPS,
                u64::MAX,
            )
            .unwrap(),
        );
    }
    for e in exts {
        match e {
            ExtensionType::TransferHook => ixs.push(
                spl_token_2022_interface::extension::transfer_hook::instruction::initialize(
                    &TOKEN_2022,
                    &mint.pubkey(),
                    None,
                    Some(Address::new_unique()),
                )
                .unwrap(),
            ),
            ExtensionType::PermanentDelegate => ixs.push(
                t22::initialize_permanent_delegate(&TOKEN_2022, &mint.pubkey(), mint_auth).unwrap(),
            ),
            _ => unreachable!(),
        }
    }
    ixs.push(t22::initialize_mint2(&TOKEN_2022, &mint.pubkey(), mint_auth, None, 6).unwrap());
    let p = env.payer.insecure_clone();
    send(&mut env.svm, &p, &ixs, &[&mint]).unwrap();
    mint.pubkey()
}

fn create_spl_mint(env: &mut Env, mint_auth: &Address) -> Address {
    let mint = Keypair::new();
    let space = 82usize;
    let rent = env.svm.minimum_balance_for_rent_exemption(space);
    let ixs = vec![
        solana_system_interface::instruction::create_account(
            &env.payer.pubkey(),
            &mint.pubkey(),
            rent,
            space as u64,
            &TOKEN,
        ),
        spl_token_interface::instruction::initialize_mint2(
            &TOKEN,
            &mint.pubkey(),
            mint_auth,
            None,
            6,
        )
        .unwrap(),
    ];
    let p = env.payer.insecure_clone();
    send(&mut env.svm, &p, &ixs, &[&mint]).unwrap();
    mint.pubkey()
}

fn create_token_account(
    env: &mut Env,
    mint: &Address,
    owner: &Address,
    program: &Address,
) -> Address {
    let acc = Keypair::new();
    let (space, init) = if *program == TOKEN_2022 {
        let mdata = env.svm.get_account(mint).unwrap().data;
        let m = StateWithExtensions::<T22Mint>::unpack(&mdata).unwrap();
        // Estensioni di account richieste dalle estensioni di mint usate in questo spike.
        let req: Vec<ExtensionType> = m
            .get_extension_types()
            .unwrap()
            .into_iter()
            .filter_map(|e| match e {
                ExtensionType::TransferFeeConfig => Some(ExtensionType::TransferFeeAmount),
                ExtensionType::TransferHook => Some(ExtensionType::TransferHookAccount),
                _ => None,
            })
            .collect();
        (
            ExtensionType::try_calculate_account_len::<T22Account>(&req).unwrap(),
            t22::initialize_account3(&TOKEN_2022, &acc.pubkey(), mint, owner).unwrap(),
        )
    } else {
        (
            165,
            spl_token_interface::instruction::initialize_account3(
                &TOKEN,
                &acc.pubkey(),
                mint,
                owner,
            )
            .unwrap(),
        )
    };
    let rent = env.svm.minimum_balance_for_rent_exemption(space);
    let ixs = vec![
        solana_system_interface::instruction::create_account(
            &env.payer.pubkey(),
            &acc.pubkey(),
            rent,
            space as u64,
            program,
        ),
        init,
    ];
    let p = env.payer.insecure_clone();
    send(&mut env.svm, &p, &ixs, &[&acc]).unwrap();
    acc.pubkey()
}

fn mint_to(
    env: &mut Env,
    mint: &Address,
    dest: &Address,
    auth: &Keypair,
    amount: u64,
    program: &Address,
) {
    let ix = if *program == TOKEN_2022 {
        t22::mint_to_checked(&TOKEN_2022, mint, dest, &auth.pubkey(), &[], amount, 6).unwrap()
    } else {
        spl_token_interface::instruction::mint_to_checked(
            &TOKEN,
            mint,
            dest,
            &auth.pubkey(),
            &[],
            amount,
            6,
        )
        .unwrap()
    };
    let p = env.payer.insecure_clone();
    send(&mut env.svm, &p, &[ix], &[auth]).unwrap();
}

/// (saldo, withheld) — withheld = 0 per i conti SPL.
fn bal(env: &Env, acc: &Address) -> (u64, u64) {
    let a = env.svm.get_account(acc).unwrap();
    if a.owner == TOKEN_2022 {
        let st = StateWithExtensions::<T22Account>::unpack(&a.data).unwrap();
        let w = st
            .get_extension::<TransferFeeAmount>()
            .map(|x| u64::from(x.withheld_amount))
            .unwrap_or(0);
        (st.base.amount, w)
    } else {
        (u64::from_le_bytes(a.data[64..72].try_into().unwrap()), 0)
    }
}

fn spl_supply(env: &Env, mint: &Address) -> u64 {
    u64::from_le_bytes(
        env.svm.get_account(mint).unwrap().data[36..44]
            .try_into()
            .unwrap(),
    )
}

struct Pool {
    state: Address,
    authority: Address,
    mint0: Address,
    mint1: Address,
    prog0: Address,
    prog1: Address,
    vault0: Address,
    vault1: Address,
    lp_mint: Address,
    observation: Address,
}

fn pool_addrs(m_a: (Address, Address), m_b: (Address, Address)) -> Pool {
    let ((mint0, prog0), (mint1, prog1)) = if m_a.0 < m_b.0 {
        (m_a, m_b)
    } else {
        (m_b, m_a)
    };
    let state = pda(
        &[b"pool", AMM_CONFIG.as_ref(), mint0.as_ref(), mint1.as_ref()],
        &CPMM,
    );
    Pool {
        state,
        authority: pda(&[b"vault_and_lp_mint_auth_seed"], &CPMM),
        mint0,
        mint1,
        prog0,
        prog1,
        vault0: pda(&[b"pool_vault", state.as_ref(), mint0.as_ref()], &CPMM),
        vault1: pda(&[b"pool_vault", state.as_ref(), mint1.as_ref()], &CPMM),
        lp_mint: pda(&[b"pool_lp_mint", state.as_ref()], &CPMM),
        observation: pda(&[b"observation", state.as_ref()], &CPMM),
    }
}

fn ix_initialize(
    p: &Pool,
    creator: &Address,
    c0: &Address,
    c1: &Address,
    creator_lp: &Address,
    a0: u64,
    a1: u64,
) -> Instruction {
    let mut data = IX_INITIALIZE.to_vec();
    data.extend_from_slice(&a0.to_le_bytes());
    data.extend_from_slice(&a1.to_le_bytes());
    data.extend_from_slice(&0u64.to_le_bytes()); // open_time: subito
    Instruction {
        program_id: CPMM,
        accounts: vec![
            AccountMeta::new(*creator, true),
            AccountMeta::new_readonly(AMM_CONFIG, false),
            AccountMeta::new_readonly(p.authority, false),
            AccountMeta::new(p.state, false),
            AccountMeta::new_readonly(p.mint0, false),
            AccountMeta::new_readonly(p.mint1, false),
            AccountMeta::new(p.lp_mint, false),
            AccountMeta::new(*c0, false),
            AccountMeta::new(*c1, false),
            AccountMeta::new(*creator_lp, false),
            AccountMeta::new(p.vault0, false),
            AccountMeta::new(p.vault1, false),
            AccountMeta::new(CREATE_POOL_FEE, false),
            AccountMeta::new(p.observation, false),
            AccountMeta::new_readonly(TOKEN, false),
            AccountMeta::new_readonly(p.prog0, false),
            AccountMeta::new_readonly(p.prog1, false),
            AccountMeta::new_readonly(ATA_PROGRAM, false),
            AccountMeta::new_readonly(SYSTEM, false),
            AccountMeta::new_readonly(SYSVAR_RENT, false),
        ],
        data,
    }
}

#[allow(clippy::too_many_arguments)]
fn ix_swap(
    p: &Pool,
    payer: &Address,
    input: &Address,
    output: &Address,
    in_mint: &Address,
    amount_in: u64,
    min_out: u64,
) -> Instruction {
    let zero_in = *in_mint == p.mint0;
    let (in_vault, out_vault, in_prog, out_prog, out_mint) = if zero_in {
        (p.vault0, p.vault1, p.prog0, p.prog1, p.mint1)
    } else {
        (p.vault1, p.vault0, p.prog1, p.prog0, p.mint0)
    };
    let mut data = IX_SWAP_BASE_INPUT.to_vec();
    data.extend_from_slice(&amount_in.to_le_bytes());
    data.extend_from_slice(&min_out.to_le_bytes());
    Instruction {
        program_id: CPMM,
        accounts: vec![
            AccountMeta::new_readonly(*payer, true),
            AccountMeta::new_readonly(p.authority, false),
            AccountMeta::new_readonly(AMM_CONFIG, false),
            AccountMeta::new(p.state, false),
            AccountMeta::new(*input, false),
            AccountMeta::new(*output, false),
            AccountMeta::new(in_vault, false),
            AccountMeta::new(out_vault, false),
            AccountMeta::new_readonly(in_prog, false),
            AccountMeta::new_readonly(out_prog, false),
            AccountMeta::new_readonly(*in_mint, false),
            AccountMeta::new_readonly(out_mint, false),
            AccountMeta::new(p.observation, false),
        ],
        data,
    }
}

fn ata(owner: &Address, mint: &Address, program: &Address) -> Address {
    pda(
        &[owner.as_ref(), program.as_ref(), mint.as_ref()],
        &ATA_PROGRAM,
    )
}

#[test]
fn cpmm_pool_con_token_tassato_lp_bruciati_e_swap() {
    let mut env = setup();
    let creator = Keypair::new();
    env.svm.airdrop(&creator.pubkey(), 10_000_000_000).unwrap();
    let auth = Keypair::new();

    let jar_token = create_t22_mint(&mut env, &auth.pubkey(), &[], true); // tassa 6%
    let quote = create_spl_mint(&mut env, &auth.pubkey()); // al posto di WSOL
    let p = pool_addrs((jar_token, TOKEN_2022), (quote, TOKEN));

    let c_jar = create_token_account(&mut env, &jar_token, &creator.pubkey(), &TOKEN_2022);
    let c_quote = create_token_account(&mut env, &quote, &creator.pubkey(), &TOKEN);
    mint_to(
        &mut env,
        &jar_token,
        &c_jar,
        &auth,
        1_000_000 * ONE,
        &TOKEN_2022,
    );
    mint_to(&mut env, &quote, &c_quote, &auth, 1_000 * ONE, &TOKEN);
    let (c0, c1, a0, a1) = if p.mint0 == jar_token {
        (c_jar, c_quote, 1_000_000 * ONE, 1_000 * ONE)
    } else {
        (c_quote, c_jar, 1_000 * ONE, 1_000_000 * ONE)
    };
    let creator_lp = ata(&creator.pubkey(), &p.lp_mint, &TOKEN);

    // 1. Creazione del pool con mint Token-2022 tassato: accettata.
    let ix = ix_initialize(&p, &creator.pubkey(), &c0, &c1, &creator_lp, a0, a1);
    let pay = env.payer.insecure_clone();
    let logs = send(&mut env.svm, &pay, &[ix], &[&creator])
        .expect("initialize deve riuscire con Transfer Fee");
    let liq_line = logs
        .iter()
        .find(|l| l.contains("liquidity:"))
        .cloned()
        .unwrap_or_default();
    println!("{liq_line}");

    let jar_vault = if p.mint0 == jar_token {
        p.vault0
    } else {
        p.vault1
    };
    let (vj, wj) = bal(&env, &jar_vault);
    assert_eq!(
        vj + wj,
        1_000_000 * ONE,
        "il vault del pool riceve il deposito con la tassa trattenuta"
    );
    assert_eq!(wj, 60_000 * ONE, "6% trattenuto sul vault del pool");

    // 2. Burn del 100% degli LP del creatore.
    let (lp_creator, _) = bal(&env, &creator_lp);
    assert!(lp_creator > 0);
    let supply_before = spl_supply(&env, &p.lp_mint);
    let burn = spl_token_interface::instruction::burn(
        &TOKEN,
        &creator_lp,
        &p.lp_mint,
        &creator.pubkey(),
        &[],
        lp_creator,
    )
    .unwrap();
    send(&mut env.svm, &pay, &[burn], &[&creator]).unwrap();
    assert_eq!(
        bal(&env, &creator_lp).0,
        0,
        "il creatore non detiene più LP"
    );
    assert_eq!(
        spl_supply(&env, &p.lp_mint),
        supply_before - lp_creator,
        "LP distrutti, non trasferiti"
    );
    // Le uniche unità LP residue sono quelle che Raydium blocca per sempre alla creazione.
    println!(
        "LP supply residua (bloccata da Raydium): {}",
        spl_supply(&env, &p.lp_mint)
    );

    // 3a. Swap: un trader vende il token tassato per la quote.
    let mut clock = env.svm.get_sysvar::<solana_clock::Clock>();
    clock.unix_timestamp += 10;
    env.svm.set_sysvar(&clock);
    let trader = Keypair::new();
    env.svm.airdrop(&trader.pubkey(), 1_000_000_000).unwrap();
    let t_jar = create_token_account(&mut env, &jar_token, &trader.pubkey(), &TOKEN_2022);
    let t_quote = create_token_account(&mut env, &quote, &trader.pubkey(), &TOKEN);
    mint_to(
        &mut env,
        &jar_token,
        &t_jar,
        &auth,
        10_000 * ONE,
        &TOKEN_2022,
    );
    let w_before = bal(&env, &jar_vault).1;
    let sell = ix_swap(
        &p,
        &trader.pubkey(),
        &t_jar,
        &t_quote,
        &jar_token,
        10_000 * ONE,
        1,
    );
    send(&mut env.svm, &pay, &[sell], &[&trader]).expect("swap token tassato -> quote");
    let got_quote = bal(&env, &t_quote).0;
    assert!(got_quote > 0);
    assert_eq!(
        bal(&env, &jar_vault).1 - w_before,
        600 * ONE,
        "la tassa del 6% si applica anche in vendita"
    );

    // 3b. Swap inverso: compra il token tassato; la tassa resta trattenuta sul conto del trader.
    let buy = ix_swap(
        &p,
        &trader.pubkey(),
        &t_quote,
        &t_jar,
        &quote,
        got_quote / 2,
        1,
    );
    send(&mut env.svm, &pay, &[buy], &[&trader]).expect("swap quote -> token tassato");
    let (t_bal, t_withheld) = bal(&env, &t_jar);
    assert!(
        t_bal > 0 && t_withheld > 0,
        "in acquisto la tassa è trattenuta sul conto dell'acquirente"
    );
    println!("acquisto: ricevuti {t_bal} (netti), trattenuti {t_withheld}");

    // 3c. Il min_out firmato dall'utente viene rispettato (protezione usata da jar_sell).
    let too_greedy = ix_swap(
        &p,
        &trader.pubkey(),
        &t_jar,
        &t_quote,
        &jar_token,
        ONE,
        u64::MAX,
    );
    assert!(send(&mut env.svm, &pay, &[too_greedy], &[&trader]).is_err());

    // Il withheld del pool è recuperabile dalla withdraw authority (Tax Engine) come per ogni conto.
    let data = env.svm.get_account(&jar_token).unwrap().data;
    let cfg = *StateWithExtensions::<T22Mint>::unpack(&data)
        .unwrap()
        .get_extension::<TransferFeeConfig>()
        .unwrap();
    assert_eq!(
        Option::<Address>::from(cfg.withdraw_withheld_authority),
        Some(auth.pubkey())
    );
}

#[test]
fn cpmm_rifiuta_transfer_hook_e_permanent_delegate() {
    for ext in [
        ExtensionType::TransferHook,
        ExtensionType::PermanentDelegate,
    ] {
        let mut env = setup();
        let creator = Keypair::new();
        env.svm.airdrop(&creator.pubkey(), 10_000_000_000).unwrap();
        let auth = Keypair::new();
        let bad = create_t22_mint(&mut env, &auth.pubkey(), &[ext], true);
        let quote = create_spl_mint(&mut env, &auth.pubkey());
        let p = pool_addrs((bad, TOKEN_2022), (quote, TOKEN));
        let c_bad = create_token_account(&mut env, &bad, &creator.pubkey(), &TOKEN_2022);
        let c_quote = create_token_account(&mut env, &quote, &creator.pubkey(), &TOKEN);
        // Con TransferHook verso un programma inesistente il mint_to funziona (l'hook scatta solo sui transfer).
        mint_to(&mut env, &bad, &c_bad, &auth, 1_000 * ONE, &TOKEN_2022);
        mint_to(&mut env, &quote, &c_quote, &auth, 1_000 * ONE, &TOKEN);
        let (c0, c1) = if p.mint0 == bad {
            (c_bad, c_quote)
        } else {
            (c_quote, c_bad)
        };
        let creator_lp = ata(&creator.pubkey(), &p.lp_mint, &TOKEN);
        let ix = ix_initialize(
            &p,
            &creator.pubkey(),
            &c0,
            &c1,
            &creator_lp,
            100 * ONE,
            100 * ONE,
        );
        let pay = env.payer.insecure_clone();
        let err = send(&mut env.svm, &pay, &[ix], &[&creator])
            .expect_err("il mint deve essere rifiutato");
        assert!(
            err.contains("NotSupportMint") || err.contains("Not support token_2022 mint extension"),
            "{ext:?}: {err}"
        );
    }
}
