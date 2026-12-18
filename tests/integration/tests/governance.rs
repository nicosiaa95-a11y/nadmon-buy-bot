//! Test di jar_governance sul programma reale (target/deploy/jar_governance.so).
//! Minacce coperte: T12 (abuso dei guardian), T13 (takeover dell'admin), T10 (mint pericolosi),
//! invariante I7 (la pausa scade e non intrappola).

use jar_common::constants::*;
use jar_governance::state::*;
use jar_integration_tests::{governance::*, tokens::*, *};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;

fn setup() -> (LiteSVM, Gov) {
    let mut svm = LiteSVM::new();
    let g = Gov::setup(&mut svm);
    (svm, g)
}

// ----------------------------------------------------------------- inizializzazione

#[test]
fn inizializzazione_corretta() {
    let (svm, g) = setup();
    let c: Config = read(&svm, &config_pda());
    assert_eq!(c.admin, g.admin.pubkey());
    assert_eq!(c.guardian_count, 3);
    assert_eq!(c.guardian_threshold, 2);
    assert_eq!(c.timelock_secs, 2 * DAY);
    for m in 0..MODULE_COUNT {
        let p: PauseState = read(&svm, &pause_pda(m));
        assert_eq!(p.module, m);
        assert!(!p.is_paused(now(&svm)));
    }
}

#[test]
fn attacco_front_run_initialize_rifiutato() {
    let mut svm = LiteSVM::new();
    let deployer = funded(&mut svm);
    load_program(&mut svm, GOV, "jar_governance.so", &deployer.pubkey());
    let attacker = funded(&mut svm);
    let g = Gov {
        deployer,
        admin: Keypair::new(),
        guardians: vec![],
        publisher: Keypair::new(),
        fee_receiver: Keypair::new(),
        threshold: 1,
        timelock: DAY,
    };
    let i = g.init_ix(&attacker.pubkey(), vec![attacker.pubkey()], 1, DAY);
    assert_err(send(&mut svm, &attacker, &[i], &[]), "NotUpgradeAuthority");
}

#[test]
fn parametri_iniziali_non_validi_rifiutati() {
    let cases: Vec<(Vec<usize>, u8, i64, &str)> = vec![
        (vec![0, 0], 1, DAY, "DuplicateGuardian"),
        (vec![0, 1], 0, DAY, "InvalidThreshold"),
        (vec![0, 1], 3, DAY, "InvalidThreshold"),
        (vec![0, 1], 1, MIN_TIMELOCK_SECS - 1, "InvalidTimelock"),
        (vec![0, 1], 1, MAX_TIMELOCK_SECS + 1, "InvalidTimelock"),
        (vec![], 1, DAY, "InvalidGuardians"),
    ];
    for (idx, th, tl, expected) in cases {
        let mut svm = LiteSVM::new();
        let deployer = funded(&mut svm);
        load_program(&mut svm, GOV, "jar_governance.so", &deployer.pubkey());
        let keys: Vec<Keypair> = (0..2).map(|_| Keypair::new()).collect();
        let g = Gov {
            deployer,
            admin: Keypair::new(),
            guardians: vec![],
            publisher: Keypair::new(),
            fee_receiver: Keypair::new(),
            threshold: th,
            timelock: tl,
        };
        let list = idx.iter().map(|i| keys[*i].pubkey()).collect();
        let i = g.init_ix(&g.deployer.pubkey(), list, th, tl);
        assert_err(send(&mut svm, &g.deployer, &[i], &[]), expected);
    }
}

#[test]
fn doppia_inizializzazione_rifiutata() {
    let (mut svm, g) = setup();
    let i = g.init_ix(&g.deployer.pubkey(), vec![g.g(0).pubkey()], 1, DAY);
    assert!(send(&mut svm, &g.deployer, &[i], &[]).is_err());
}

// ----------------------------------------------------------------- timelock (T13)

#[test]
fn modifica_eseguibile_solo_dopo_il_timelock() {
    let (mut svm, g) = setup();
    let new_admin = Keypair::new();
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::SetAdmin {
                new_admin: new_admin.pubkey(),
            },
        )
        .unwrap();
    let p: PendingChange = read(&svm, &change_pda(id));
    assert_eq!(
        p.eta,
        now(&svm) + 2 * DAY,
        "la modifica è pubblica con la sua data di esecuzione"
    );

    assert_err(g.execute(&mut svm, id, None), "TimelockNotElapsed");
    warp(&mut svm, 2 * DAY - 10);
    assert_err(g.execute(&mut svm, id, None), "TimelockNotElapsed");
    warp(&mut svm, 10);
    g.execute(&mut svm, id, None).unwrap();
    assert_eq!(
        read::<Config>(&svm, &config_pda()).admin,
        new_admin.pubkey()
    );
    assert!(
        svm.get_account(&change_pda(id))
            .is_none_or(|a| a.lamports == 0),
        "PendingChange chiusa"
    );
    // Non rieseguibile.
    assert!(g.execute(&mut svm, id, None).is_err());
}

#[test]
fn solo_l_admin_propone_modifiche() {
    let (mut svm, g) = setup();
    let attacker = funded(&mut svm);
    assert_err(
        g.queue(
            &mut svm,
            &attacker,
            Change::SetAdmin {
                new_admin: attacker.pubkey(),
            },
        )
        .map(|_| vec![]),
        "NotAdmin",
    );
    // Neanche un guardian può proporre.
    let guard = g.g(0).insecure_clone();
    assert_err(
        g.queue(
            &mut svm,
            &guard,
            Change::SetTimelock {
                secs: MIN_TIMELOCK_SECS,
            },
        )
        .map(|_| vec![]),
        "NotAdmin",
    );
}

#[test]
fn modifiche_fuori_dai_limiti_rifiutate_gia_in_coda() {
    let (mut svm, g) = setup();
    assert_err(
        g.queue(&mut svm, &g.admin, Change::SetTimelock { secs: 60 })
            .map(|_| vec![]),
        "InvalidTimelock",
    );
    assert_err(
        g.queue(
            &mut svm,
            &g.admin,
            Change::SetAdmin {
                new_admin: Default::default(),
            },
        )
        .map(|_| vec![]),
        "InvalidAdmin",
    );
    let mut gs = [anchor_lang::prelude::Pubkey::default(); MAX_GUARDIANS];
    gs[0] = g.g(0).pubkey();
    gs[1] = g.g(0).pubkey();
    assert_err(
        g.queue(
            &mut svm,
            &g.admin,
            Change::SetGuardians {
                guardians: gs,
                count: 2,
                threshold: 1,
            },
        )
        .map(|_| vec![]),
        "DuplicateGuardian",
    );
}

#[test]
fn cambio_guardian_con_timelock() {
    let (mut svm, g) = setup();
    let nuovi: Vec<Keypair> = (0..2).map(|_| Keypair::new()).collect();
    let mut gs = [anchor_lang::prelude::Pubkey::default(); MAX_GUARDIANS];
    gs[0] = nuovi[0].pubkey();
    gs[1] = nuovi[1].pubkey();
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::SetGuardians {
                guardians: gs,
                count: 2,
                threshold: 2,
            },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute(&mut svm, id, None).unwrap();
    let c: Config = read(&svm, &config_pda());
    assert_eq!(
        c.active_guardians(),
        &[nuovi[0].pubkey(), nuovi[1].pubkey()]
    );
    // I vecchi guardian non hanno più poteri.
    let (a, b) = (g.g(0).insecure_clone(), g.g(1).insecure_clone());
    assert_err(
        g.pause(&mut svm, MODULE_VAULT, 3600, &[&a, &b]),
        "NotGuardian",
    );
}

// ----------------------------------------------------------------- veto

#[test]
fn veto_dei_guardian_annulla_la_modifica() {
    let (mut svm, g) = setup();
    let attacker = Keypair::new();
    // Scenario: admin compromesso propone di cambiare admin.
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::SetAdmin {
                new_admin: attacker.pubkey(),
            },
        )
        .unwrap();
    let (a, b) = (g.g(0).insecure_clone(), g.g(1).insecure_clone());
    assert_err(g.veto(&mut svm, id, &[&a]), "GuardianThresholdNotMet");
    g.veto(&mut svm, id, &[&a, &b]).unwrap();
    warp(&mut svm, 3 * DAY);
    assert!(
        g.execute(&mut svm, id, None).is_err(),
        "una modifica annullata non è eseguibile"
    );
    assert_eq!(read::<Config>(&svm, &config_pda()).admin, g.admin.pubkey());
}

#[test]
fn veto_con_firme_duplicate_o_estranee_rifiutato() {
    let (mut svm, g) = setup();
    let id = g
        .queue(&mut svm, &g.admin, Change::SetTimelock { secs: 3 * DAY })
        .unwrap();
    let a = g.g(0).insecure_clone();
    assert_err(g.veto(&mut svm, id, &[&a, &a]), "DuplicateGuardian");
    let outsider = funded(&mut svm);
    assert_err(g.veto(&mut svm, id, &[&a, &outsider]), "NotGuardian");
}

// ----------------------------------------------------------------- pausa (T12, I7)

#[test]
fn pausa_con_soglia_scade_da_sola() {
    let (mut svm, g) = setup();
    let (a, b) = (g.g(0).insecure_clone(), g.g(1).insecure_clone());
    assert_err(
        g.pause(&mut svm, MODULE_VAULT, 3600, &[&a]),
        "GuardianThresholdNotMet",
    );
    g.pause(&mut svm, MODULE_VAULT, 3600, &[&a, &b]).unwrap();
    assert!(read::<PauseState>(&svm, &pause_pda(MODULE_VAULT)).is_paused(now(&svm)));
    warp(&mut svm, 3600);
    assert!(
        !read::<PauseState>(&svm, &pause_pda(MODULE_VAULT)).is_paused(now(&svm)),
        "I7: la pausa scade da sola"
    );
}

#[test]
fn attacco_pausa_infinita_rifiutato() {
    let (mut svm, g) = setup();
    let (a, b) = (g.g(0).insecure_clone(), g.g(1).insecure_clone());
    assert_err(
        g.pause(&mut svm, MODULE_VAULT, MAX_PAUSE_SECS + 1, &[&a, &b]),
        "InvalidPauseDuration",
    );
    for _ in 0..MAX_CONSECUTIVE_PAUSES {
        g.pause(&mut svm, MODULE_VAULT, MAX_PAUSE_SECS, &[&a, &b])
            .unwrap();
        warp(&mut svm, MAX_PAUSE_SECS);
    }
    assert_err(
        g.pause(&mut svm, MODULE_VAULT, MAX_PAUSE_SECS, &[&a, &b]),
        "TooManyConsecutivePauses",
    );

    // Solo l'admin, con timelock (e sotto veto dei guardian), può azzerare il contatore.
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::ResetPauseCounter {
                module: MODULE_VAULT,
            },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute(&mut svm, id, Some(MODULE_VAULT)).unwrap();
    g.pause(&mut svm, MODULE_VAULT, 60, &[&a, &b]).unwrap();
}

#[test]
fn estraneo_non_puo_mettere_in_pausa() {
    let (mut svm, g) = setup();
    let x = funded(&mut svm);
    let y = funded(&mut svm);
    assert_err(
        g.pause(&mut svm, MODULE_VAULT, 60, &[&x, &y]),
        "NotGuardian",
    );
}

#[test]
fn sblocco_anticipato_solo_dalla_soglia_dei_guardian() {
    let (mut svm, g) = setup();
    let (a, b) = (g.g(0).insecure_clone(), g.g(1).insecure_clone());
    g.pause(&mut svm, MODULE_LAUNCHPAD, 3600, &[&a, &b])
        .unwrap();
    // M1-02: l'admin non può revocare la pausa dei guardian.
    let admin = g.admin.insecure_clone();
    assert_err(
        g.unpause(&mut svm, MODULE_LAUNCHPAD, &admin, &[]),
        "NotGuardian",
    );
    // Un solo guardian non basta (soglia 2).
    assert_err(
        g.unpause(&mut svm, MODULE_LAUNCHPAD, &a, &[]),
        "GuardianThresholdNotMet",
    );
    assert!(read::<PauseState>(&svm, &pause_pda(MODULE_LAUNCHPAD)).is_paused(now(&svm)));
    let x = funded(&mut svm);
    assert_err(
        g.unpause(&mut svm, MODULE_LAUNCHPAD, &x, &[]),
        "NotGuardian",
    );
    g.unpause(&mut svm, MODULE_LAUNCHPAD, &a, &[&b]).unwrap();
    assert!(!read::<PauseState>(&svm, &pause_pda(MODULE_LAUNCHPAD)).is_paused(now(&svm)));
}

// ----------------------------------------------------------------- registro asset (T10)

#[test]
fn registro_asset_accetta_mint_sicuri_e_segnala_freeze() {
    let (mut svm, g) = setup();
    let payer = funded(&mut svm);
    let fee_mint = create_mint(
        &mut svm,
        &payer,
        MintOpts {
            fee_bps: Some(100),
            mutable_fee: true,
            ..Default::default()
        },
    );
    let stable = create_mint(
        &mut svm,
        &payer,
        MintOpts {
            legacy: true,
            freeze_authority: true,
            ..Default::default()
        },
    );

    let id1 = g
        .queue(
            &mut svm,
            &g.admin,
            Change::AddQuoteAsset {
                mint: fee_mint.mint,
                kind: QUOTE_KIND_TOKENIZED_ASSET,
            },
        )
        .unwrap();
    let id2 = g
        .queue(
            &mut svm,
            &g.admin,
            Change::AddQuoteAsset {
                mint: stable.mint,
                kind: QUOTE_KIND_STABLE,
            },
        )
        .unwrap();
    assert_err(
        g.execute_add_quote(&mut svm, id1, &fee_mint.mint),
        "TimelockNotElapsed",
    );
    warp(&mut svm, 2 * DAY);
    g.execute_add_quote(&mut svm, id1, &fee_mint.mint).unwrap();
    g.execute_add_quote(&mut svm, id2, &stable.mint).unwrap();

    let q: QuoteAsset = read(&svm, &quote_pda(&fee_mint.mint));
    assert!(q.has_transfer_fee && q.has_mutable_transfer_fee && !q.has_freeze_authority);
    let s: QuoteAsset = read(&svm, &quote_pda(&stable.mint));
    assert!(
        s.has_freeze_authority,
        "la freeze authority è tollerata ma segnalata per la dashboard"
    );

    let id3 = g
        .queue(
            &mut svm,
            &g.admin,
            Change::RemoveQuoteAsset { mint: stable.mint },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute_remove_quote(&mut svm, id3, &stable.mint).unwrap();
    assert!(svm
        .get_account(&quote_pda(&stable.mint))
        .is_none_or(|a| a.lamports == 0));
}

#[test]
fn registro_asset_rifiuta_permanent_delegate_e_transfer_hook() {
    for opts in [
        MintOpts {
            permanent_delegate: true,
            ..Default::default()
        },
        MintOpts {
            transfer_hook: true,
            ..Default::default()
        },
    ] {
        let (mut svm, g) = setup();
        let payer = funded(&mut svm);
        let m = create_mint(&mut svm, &payer, opts);
        let id = g
            .queue(
                &mut svm,
                &g.admin,
                Change::AddQuoteAsset {
                    mint: m.mint,
                    kind: QUOTE_KIND_TOKENIZED_ASSET,
                },
            )
            .unwrap();
        warp(&mut svm, 2 * DAY);
        assert_err(g.execute_add_quote(&mut svm, id, &m.mint), "MintNotAllowed");
    }
}

#[test]
fn registro_asset_rifiuta_mint_sostituito() {
    // L'esecutore passa un mint diverso da quello approvato.
    let (mut svm, g) = setup();
    let payer = funded(&mut svm);
    let ok = create_mint(&mut svm, &payer, MintOpts::default());
    let other = create_mint(&mut svm, &payer, MintOpts::default());
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::AddQuoteAsset {
                mint: ok.mint,
                kind: QUOTE_KIND_STABLE,
            },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    assert!(g.execute_add_quote(&mut svm, id, &other.mint).is_err());
}

#[test]
fn modifica_asset_non_eseguibile_con_istruzione_generica() {
    let (mut svm, g) = setup();
    let payer = funded(&mut svm);
    let m = create_mint(&mut svm, &payer, MintOpts::default());
    let id = g
        .queue(
            &mut svm,
            &g.admin,
            Change::AddQuoteAsset {
                mint: m.mint,
                kind: QUOTE_KIND_STABLE,
            },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    assert_err(g.execute(&mut svm, id, None), "WrongInstructionForChange");
}

// ----------------------------------------------------------------- audit M1

/// M1-03: se la chiave dell'admin finisce in mani sbagliate e l'admin viene sostituito,
/// le modifiche messe in coda prima della sostituzione non sono più eseguibili.
#[test]
fn m1_03_rotazione_admin_invalida_le_modifiche_in_coda() {
    let (mut svm, g) = setup();
    let attacker = Keypair::new();
    let new_admin = Keypair::new();
    let malicious = g
        .queue(
            &mut svm,
            &g.admin,
            Change::SetFeeReceiver {
                receiver: attacker.pubkey(),
            },
        )
        .unwrap();
    let rotation = g
        .queue(
            &mut svm,
            &g.admin,
            Change::SetAdmin {
                new_admin: new_admin.pubkey(),
            },
        )
        .unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute(&mut svm, rotation, None).unwrap();
    assert_err(g.execute(&mut svm, malicious, None), "StaleAdminEpoch");
    assert_ne!(
        read::<Config>(&svm, &config_pda()).fee_receiver,
        attacker.pubkey()
    );

    // Il nuovo admin propone ed esegue normalmente.
    svm.airdrop(&new_admin.pubkey(), 1_000_000_000).unwrap();
    let ok = g
        .queue(&mut svm, &new_admin, Change::SetTimelock { secs: 3 * DAY })
        .unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute(&mut svm, ok, None).unwrap();
    assert_eq!(read::<Config>(&svm, &config_pda()).timelock_secs, 3 * DAY);
}

/// M1-05: un asset già nel registro viene rifiutato già in coda.
#[test]
fn m1_05_asset_duplicato_rifiutato_in_coda() {
    let (mut svm, g) = setup();
    let payer = funded(&mut svm);
    let m = create_mint(&mut svm, &payer, MintOpts::default());
    let change = Change::AddQuoteAsset {
        mint: m.mint,
        kind: QUOTE_KIND_STABLE,
    };
    let id = g.queue(&mut svm, &g.admin, change.clone()).unwrap();
    warp(&mut svm, 2 * DAY);
    g.execute_add_quote(&mut svm, id, &m.mint).unwrap();
    assert_err(
        g.queue(&mut svm, &g.admin, change.clone()).map(|_| vec![]),
        "QuoteAssetAlreadyRegistered",
    );
    // Senza il conto del registro la richiesta non passa.
    assert_err(
        g.queue_without_accounts(&mut svm, &g.admin, change)
            .map(|_| vec![]),
        "MissingAccount",
    );
}
