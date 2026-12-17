//! Test di integrazione e di attacco di jar_factory (ADR 0005: token immutabili, link
//! modificabili solo dal creatore), eseguiti sul `.so` reale in LiteSVM.

use anchor_lang::prelude::Pubkey;
use anchor_spl::token_2022::spl_token_2022::{
    extension::{
        metadata_pointer::MetadataPointer, transfer_fee::TransferFeeConfig,
        BaseStateWithExtensions, StateWithExtensions,
    },
    state::Mint,
};
use anchor_spl::token_2022_extensions::spl_token_metadata_interface::{
    instruction as md_ix,
    state::{Field, TokenMetadata},
};
use jar_common::mint_policy::{check_mint, MintUse};
use jar_factory::state::{TokenLinks, TokenRecord};
use jar_integration_tests::factory::*;
use jar_integration_tests::governance::{read, Gov};
use jar_integration_tests::tokens::*;
use jar_integration_tests::vault::*;
use jar_integration_tests::*;
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;
use spl_token_2022_interface::{extension::transfer_fee::instruction as tf, instruction as t22};

type Mutation = Box<dyn Fn(&mut jar_factory::CreateTokenArgs)>;

fn setup() -> (LiteSVM, Keypair) {
    let mut svm = LiteSVM::new();
    let deployer = funded(&mut svm);
    load_factory(&mut svm, &deployer.pubkey());
    let creator = funded(&mut svm);
    (svm, creator)
}

fn mint_data(svm: &LiteSVM, mint: &Pubkey) -> Vec<u8> {
    svm.get_account(mint).unwrap().data
}

#[test]
fn crea_token_con_parametri_immutabili() {
    let (mut svm, creator) = setup();
    let args = default_args();
    let mint = create_token(&mut svm, &creator, &creator.pubkey(), args.clone()).unwrap();
    let m = mint.pubkey();

    let data = mint_data(&svm, &m);
    let st = StateWithExtensions::<Mint>::unpack(&data).unwrap();
    assert_eq!(st.base.supply, args.supply);
    assert_eq!(st.base.decimals, 6);
    assert!(
        st.base.mint_authority.is_none(),
        "mint authority deve essere None"
    );
    assert!(st.base.freeze_authority.is_none());

    let fee = st.get_extension::<TransferFeeConfig>().unwrap();
    assert_eq!(
        Option::<Pubkey>::from(fee.transfer_fee_config_authority),
        None,
        "tassa modificabile"
    );
    assert_eq!(
        Option::<Pubkey>::from(fee.withdraw_withheld_authority),
        Some(jar_factory::withheld_authority())
    );
    assert_eq!(
        u16::from(fee.newer_transfer_fee.transfer_fee_basis_points),
        500
    );
    assert_eq!(
        u16::from(fee.older_transfer_fee.transfer_fee_basis_points),
        500
    );

    let ptr = st.get_extension::<MetadataPointer>().unwrap();
    assert_eq!(Option::<Pubkey>::from(ptr.authority), None);
    assert_eq!(Option::<Pubkey>::from(ptr.metadata_address), Some(m));
    let md = st.get_variable_len_extension::<TokenMetadata>().unwrap();
    assert_eq!(
        (md.name.as_str(), md.symbol.as_str()),
        ("Jar Test", "JTEST")
    );
    assert_eq!(md.uri, args.uri);
    assert_eq!(Option::<Pubkey>::from(md.update_authority), None);

    // Il token rispetta la regola del vault (T10 + M1-01).
    assert!(check_mint(&data, MintUse::Vault).is_ok());

    assert_eq!(balance(&svm, &ata(&creator.pubkey(), &m)), args.supply);
    let r: TokenRecord = read(&svm, &record_pda(&m));
    assert_eq!(
        (r.creator, r.tax_bps, r.supply),
        (creator.pubkey(), 500, args.supply)
    );
    assert_eq!(r.split, args.split);
    let l: TokenLinks = read(&svm, &links_pda(&m));
    assert_eq!(
        (l.website, l.telegram, l.x),
        (args.website, args.telegram, args.x)
    );
}

#[test]
fn la_tassa_si_applica_ai_trasferimenti() {
    let (mut svm, creator) = setup();
    let mint = create_token(&mut svm, &creator, &creator.pubkey(), default_args()).unwrap();
    let m = TestMint {
        mint: mint.pubkey(),
        program: TOKEN_2022,
        authority: Keypair::new(),
    };
    let dest = create_account(&mut svm, &creator, &m, &Keypair::new().pubkey());
    let i = t22::transfer_checked(
        &TOKEN_2022,
        &ata(&creator.pubkey(), &m.mint),
        &m.mint,
        &dest,
        &creator.pubkey(),
        &[],
        1_000 * ONE,
        6,
    )
    .unwrap();
    send(&mut svm, &creator, &[i], &[]).unwrap();
    assert_eq!(balance(&svm, &dest), 950 * ONE);
    assert_eq!(withheld(&svm, &dest), 50 * ONE);
}

/// ADR 0005: nessuno può cambiare tassa, offerta o metadati dopo la creazione,
/// nemmeno il creatore o chi possiede la keypair del mint.
#[test]
fn nessuno_puo_modificare_il_token() {
    let (mut svm, creator) = setup();
    let mint = create_token(&mut svm, &creator, &creator.pubkey(), default_args()).unwrap();
    let m = mint.pubkey();
    let creator_ata = ata(&creator.pubkey(), &m);
    for who in [&creator, &mint] {
        let set_fee =
            tf::set_transfer_fee(&TOKEN_2022, &m, &who.pubkey(), &[], 1_000, u64::MAX).unwrap();
        assert!(
            send(&mut svm, &creator, &[set_fee], &[who]).is_err(),
            "tassa modificata"
        );
        let mint_more = t22::mint_to(&TOKEN_2022, &m, &creator_ata, &who.pubkey(), &[], 1).unwrap();
        assert!(
            send(&mut svm, &creator, &[mint_more], &[who]).is_err(),
            "offerta aumentata"
        );
        let rename =
            md_ix::update_field(&TOKEN_2022, &m, &who.pubkey(), Field::Name, "SCAM".into());
        assert!(
            send(&mut svm, &creator, &[rename], &[who]).is_err(),
            "nome modificato"
        );
        let freeze = t22::set_authority(
            &TOKEN_2022,
            &m,
            Some(&who.pubkey()),
            t22::AuthorityType::FreezeAccount,
            &who.pubkey(),
            &[],
        )
        .unwrap();
        assert!(
            send(&mut svm, &creator, &[freeze], &[who]).is_err(),
            "freeze aggiunto"
        );
    }
    // Nemmeno la PDA della factory ha più poteri: non esiste un'istruzione per usarla.
    let st_data = mint_data(&svm, &m);
    let st = StateWithExtensions::<Mint>::unpack(&st_data).unwrap();
    assert_eq!(st.base.supply, default_args().supply);
    let md = st.get_variable_len_extension::<TokenMetadata>().unwrap();
    assert_eq!(md.name, "Jar Test");
    // L'IDL della factory non contiene istruzioni di modifica oltre ai link.
    let idl = std::fs::read_to_string(format!(
        "{}/../../target/idl/jar_factory.json",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap();
    let v: Vec<&str> = idl
        .split("\"name\": \"")
        .skip(1)
        .map(|s| s.split('"').next().unwrap())
        .collect();
    for forbidden in [
        "set_tax",
        "update_tax",
        "set_split",
        "update_metadata",
        "mint_more",
        "set_authority",
    ] {
        assert!(!v.contains(&forbidden), "istruzione vietata {forbidden}");
    }
}

#[test]
fn parametri_validati() {
    let (mut svm, creator) = setup();
    let me = creator.pubkey();
    let cases: Vec<(Mutation, &str)> = vec![
        (Box::new(|a| a.tax_bps = 99), "TaxOutOfRange"),
        (Box::new(|a| a.tax_bps = 1_001), "TaxOutOfRange"),
        (Box::new(|a| a.split.creator_bps += 1), "SplitNotComplete"),
        (Box::new(|a| a.name = String::new()), "InvalidName"),
        (Box::new(|a| a.symbol = "A B".into()), "InvalidSymbol"),
        (Box::new(|a| a.uri = "http://x.io/a".into()), "InvalidUri"),
        (Box::new(|a| a.decimals = 10), "InvalidDecimals"),
        (Box::new(|a| a.supply = 0), "ZeroSupply"),
        (
            Box::new(|a| a.website = "javascript:alert(1)".into()),
            "InvalidWebsite",
        ),
        (
            Box::new(|a| a.telegram = "https://evil.io/t.me/a".into()),
            "InvalidTelegram",
        ),
        (
            Box::new(|a| a.x = "https://x.com.evil.io/a".into()),
            "InvalidX",
        ),
    ];
    for (f, err) in cases {
        let mut a = default_args();
        f(&mut a);
        assert_err(
            create_token(&mut svm, &creator, &me, a).map(|_| vec![]),
            err,
        );
    }
    // Estremi validi.
    for bps in [100, 1_000] {
        let mut a = default_args();
        a.tax_bps = bps;
        create_token(&mut svm, &creator, &me, a).unwrap();
    }
}

#[test]
fn link_modificabili_solo_dal_creatore() {
    let (mut svm, creator) = setup();
    let mint = create_token(&mut svm, &creator, &creator.pubkey(), default_args()).unwrap();
    let m = mint.pubkey();
    let i = set_links_ix(
        &creator.pubkey(),
        &m,
        "https://nuovo.io",
        "",
        "https://x.com/nuovo",
    );
    send(&mut svm, &creator, &[i], &[]).unwrap();
    let l: TokenLinks = read(&svm, &links_pda(&m));
    assert_eq!(
        (l.website.as_str(), l.telegram.as_str(), l.x.as_str()),
        ("https://nuovo.io", "", "https://x.com/nuovo")
    );

    let estraneo = funded(&mut svm);
    let i = set_links_ix(&estraneo.pubkey(), &m, "https://phishing.io", "", "");
    assert_err(send(&mut svm, &estraneo, &[i], &[]), "NotCreator");
    let i = set_links_ix(&creator.pubkey(), &m, "http://insicuro.io", "", "");
    assert_err(send(&mut svm, &creator, &[i], &[]), "InvalidWebsite");
    let l: TokenLinks = read(&svm, &links_pda(&m));
    assert_eq!(l.website, "https://nuovo.io");
}

#[test]
fn attacchi_alla_creazione() {
    let (mut svm, creator) = setup();
    let me = creator.pubkey();
    // T7: stesso mint due volte.
    let mint = Keypair::new();
    let i = create_token_ix(&me, &mint.pubkey(), &me, default_args());
    send(
        &mut svm,
        &creator,
        &[compute_budget(400_000), i.clone()],
        &[&mint],
    )
    .unwrap();
    assert!(send(&mut svm, &creator, &[compute_budget(400_000), i], &[&mint]).is_err());

    // ATA del destinatario falsa (un conto controllato dall'attaccante).
    let mint = Keypair::new();
    let mut i = create_token_ix(&me, &mint.pubkey(), &me, default_args());
    let fake = Keypair::new();
    for meta in i.accounts.iter_mut() {
        if meta.pubkey == ata(&me, &mint.pubkey()) {
            meta.pubkey = fake.pubkey();
        }
    }
    assert!(send(&mut svm, &creator, &[compute_budget(400_000), i], &[&mint]).is_err());

    // Mint senza firma (indirizzo altrui): rifiutato.
    let mint = Keypair::new();
    let mut i = create_token_ix(&me, &mint.pubkey(), &me, default_args());
    for meta in i.accounts.iter_mut() {
        if meta.pubkey == mint.pubkey() {
            meta.is_signer = false;
        }
    }
    assert!(send(&mut svm, &creator, &[compute_budget(400_000), i], &[]).is_err());
}

/// I token della factory si possono bloccare nel vault: la tassa del deposito è
/// contabilizzata (T9) e il ritiro funziona.
#[test]
fn token_della_factory_nel_vault() {
    let mut svm = LiteSVM::new();
    let gov = Gov::setup(&mut svm);
    let payer = funded(&mut svm);
    load_factory(&mut svm, &payer.pubkey());
    load_program(&mut svm, VAULT, "jar_vault.so", &payer.pubkey());
    let mint = create_token(&mut svm, &payer, &payer.pubkey(), default_args()).unwrap();
    let m = TestMint {
        mint: mint.pubkey(),
        program: TOKEN_2022,
        authority: Keypair::new(),
    };
    let mut e = Env { svm, gov, payer, m };
    e.init_mint_vault().unwrap();
    let u = User {
        kp: e.payer.insecure_clone(),
        acc: ata(&e.payer.pubkey(), &e.m.mint),
    };
    e.lock_for(&u, 1, 1_000 * ONE, 30 * DAY).unwrap();
    let pos = position_pda(&u.kp.pubkey(), &e.mint(), 1);
    assert_eq!(e.position(&pos).amount, 950 * ONE);
    assert_eq!(e.position(&pos).multiplier_bps, 12_500);
    warp(&mut e.svm, 30 * DAY);
    let kp = u.kp.insecure_clone();
    e.withdraw(&kp, &pos, &u.acc, 950 * ONE).unwrap();
    e.assert_i1();
}
