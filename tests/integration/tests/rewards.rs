//! Ricompense a snapshot (ADR 0008) sui programmi reali in LiteSVM, con radici calcolate
//! dal tool reale `jar-snapshot`. Copre I4, T19, T21 e i vincoli di pubblicazione.

use jar_governance::state::Change;
use jar_integration_tests::tax::*;
use jar_integration_tests::tokens::*;
use jar_integration_tests::vault::*;
use jar_integration_tests::*;
use solana_signer::Signer;

struct R {
    e: Env,
    users: Vec<User>,
    start: i64,
}

/// Token al 5%, tre detentori; tasse raccolte e ripartite; passati 2 giorni.
fn setup() -> R {
    let mut e = jar_env(jar_integration_tests::factory::default_args());
    let users: Vec<User> = [10_000, 5_000, 1_000]
        .iter()
        .map(|g| e.jar_user(g * ONE))
        .collect();
    let accs: Vec<_> = users.iter().map(|u| u.acc).collect();
    e.harvest(&accs).unwrap();
    e.distribute().unwrap();
    let start = e.tax_state().last_epoch_end_ts;
    warp(&mut e.svm, 2 * DAY);
    R { e, users, start }
}

impl R {
    fn snap(&self, epoch: u64, total: u64) -> jar_snapshot::Output {
        let balances: Vec<_> = self
            .users
            .iter()
            .map(|u| (u.kp.pubkey(), balance(&self.e.svm, &u.acc)))
            .collect();
        let end = now(&self.e.svm) - 60;
        snapshot(&self.e.mint(), epoch, self.start, end, total, &balances)
    }
}

#[test]
fn flusso_completo_e_claim_senza_tassa() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    assert_eq!(pending, 320 * ONE);
    let out = r.snap(0, pending);
    assert_eq!(out.claims.len(), 3);
    r.e.publish_output(&out).unwrap();

    let t = r.e.tax_state();
    assert_eq!(t.rewards_reserved, out.total);
    assert_eq!(t.rewards_pending, pending - out.total);
    assert_eq!(t.next_epoch, 1);
    let ep = r.e.reward_epoch(0);
    assert_eq!(ep.period_start_ts, r.start);
    assert_eq!(ep.total, out.total);
    r.e.assert_solvent();

    // Finestra di contestazione: claim non ancora aperti.
    let u0 = r.users[0].kp.insecure_clone();
    let d0 = r.users[0].acc;
    assert_err(r.e.claim_row(&out, &u0, &d0), "ClaimNotOpen");
    warp(&mut r.e.svm, DAY);

    for u in &r.users {
        let kp = u.kp.insecure_clone();
        let before = balance(&r.e.svm, &u.acc);
        r.e.claim_row(&out, &kp, &u.acc).unwrap();
        let row = out
            .claims
            .iter()
            .find(|c| c.wallet == kp.pubkey().to_string())
            .unwrap();
        // Importo pieno: nessuna tassa sul claim.
        assert_eq!(balance(&r.e.svm, &u.acc) - before, row.amount);
        assert_eq!(withheld(&r.e.svm, &u.acc), 0);
        r.e.assert_solvent();
    }
    let ep = r.e.reward_epoch(0);
    assert_eq!((ep.claimed, ep.claims), (out.total, 3));
    assert_eq!(r.e.tax_state().rewards_reserved, 0);
    assert_eq!(r.e.tax_state().total_rewards_claimed, out.total);
    // Il saldo del motore copre sempre le quote rimanenti (I4).
    assert!(r.e.engine_balance() >= r.e.tax_state().buckets().unwrap());
}

/// T21: niente doppio claim, niente claim con la riga altrui, niente importi gonfiati.
#[test]
fn t21_claim_unico_e_legato_al_wallet() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    r.e.publish_output(&out).unwrap();
    warp(&mut r.e.svm, DAY);

    let u0 = r.users[0].kp.insecure_clone();
    let d0 = r.users[0].acc;
    r.e.claim_row(&out, &u0, &d0).unwrap();
    // Secondo claim della stessa riga: la ricevuta esiste già.
    assert_err(r.e.claim_row(&out, &u0, &d0), "already in use");

    // Il ladro usa riga e prova di un altro wallet.
    let thief = funded(&mut r.e.svm);
    let p = r.e.payer.insecure_clone();
    let thief_acc = create_account(&mut r.e.svm, &p, &r.e.m, &thief.pubkey());
    let c1 = out
        .claims
        .iter()
        .find(|c| c.wallet == r.users[1].kp.pubkey().to_string())
        .unwrap()
        .clone();
    let proof: Vec<[u8; 32]> = c1.proof.iter().map(|x| hex32(x)).collect();
    assert_err(
        r.e.claim(&thief, 0, c1.index, c1.amount, proof.clone(), &thief_acc),
        "InvalidProof",
    );
    // Il legittimo proprietario chiede più del dovuto.
    let u1 = r.users[1].kp.insecure_clone();
    let d1 = r.users[1].acc;
    assert_err(
        r.e.claim(&u1, 0, c1.index, c1.amount + 1, proof.clone(), &d1),
        "InvalidProof",
    );
    // Prova di un periodo che non esiste.
    assert!(r
        .e
        .claim(&u1, 1, c1.index, c1.amount, proof.clone(), &d1)
        .is_err());
    // Prova troppo lunga.
    assert_err(
        r.e.claim(&u1, 0, c1.index, c1.amount, vec![[0; 32]; 33], &d1),
        "InvalidProof",
    );
    r.e.claim(&u1, 0, c1.index, c1.amount, proof, &d1).unwrap();
    r.e.assert_solvent();
}

/// T19: solo il pubblicatore registrato pubblica; il totale non supera la quota
/// ricompense; periodi consecutivi e completi.
#[test]
fn t19_vincoli_di_pubblicazione() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    let root = hex32(&out.root);
    let end = out.period_end;

    // Chiunque altro, compresi admin e creatore, viene rifiutato.
    for k in [
        r.e.gov.admin.insecure_clone(),
        r.e.payer.insecure_clone(),
        r.e.gov.g(0).insecure_clone(),
    ] {
        assert_err(
            r.e.publish(&k, 0, root, end, out.total),
            "NotRewardPublisher",
        );
    }
    let p = r.e.gov.publisher.insecure_clone();
    assert_err(r.e.publish(&p, 0, root, end, pending + 1), "ExceedsRewards");
    assert_err(r.e.publish(&p, 0, root, end, 0), "ZeroAmount");
    assert_err(r.e.publish(&p, 1, root, end, out.total), "WrongEpoch");
    let n = now(&r.e.svm);
    assert_err(r.e.publish(&p, 0, root, n + 10, out.total), "InvalidPeriod");
    assert_err(
        r.e.publish(&p, 0, root, r.start + DAY - 1, out.total),
        "InvalidPeriod",
    );
    r.e.publish(&p, 0, root, end, out.total).unwrap();
    // Un altro periodo non si pubblica durante la finestra del precedente.
    warp(&mut r.e.svm, 12 * 3600);
    let n = now(&r.e.svm);
    assert_err(r.e.publish(&p, 1, root, n - 10, 1), "PreviousEpochInWindow");
}

/// Annullamento: solo la soglia dei guardian, solo nella finestra; nessun token si muove
/// e il periodo si può ripubblicare.
#[test]
fn t19_annullamento_dei_guardian() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    r.e.publish_output(&out).unwrap();
    let engine = r.e.engine_balance();

    let admin = r.e.gov.admin.insecure_clone();
    let g0 = r.e.gov.g(0).insecure_clone();
    let g1 = r.e.gov.g(1).insecure_clone();
    let publisher = r.e.gov.publisher.insecure_clone();
    assert_err(r.e.cancel_epoch(0, &[&admin]), "NotGuardian");
    assert_err(r.e.cancel_epoch(0, &[&publisher]), "NotGuardian");
    assert_err(r.e.cancel_epoch(0, &[&g0]), "GuardianThresholdNotMet");
    r.e.cancel_epoch(0, &[&g0, &g1]).unwrap();

    let t = r.e.tax_state();
    assert_eq!(t.rewards_pending, pending);
    assert_eq!(t.rewards_reserved, 0);
    assert_eq!(t.last_epoch_end_ts, r.start);
    assert_eq!(
        r.e.engine_balance(),
        engine,
        "l'annullamento non sposta token"
    );
    assert_err(r.e.cancel_epoch(0, &[&g0, &g1]), "EpochNotActive");
    warp(&mut r.e.svm, DAY);
    let u0 = r.users[0].kp.insecure_clone();
    let d0 = r.users[0].acc;
    assert_err(r.e.claim_row(&out, &u0, &d0), "EpochNotActive");

    // Si ripubblica lo stesso intervallo come periodo 1.
    let out1 = r.snap(1, pending);
    r.e.publish_output(&out1).unwrap();
    assert_eq!(r.e.reward_epoch(1).period_start_ts, r.start);
    // Passata la finestra, nemmeno i guardian possono più annullare.
    warp(&mut r.e.svm, DAY);
    assert_err(r.e.cancel_epoch(1, &[&g0, &g1]), "ChallengeWindowOver");
    r.e.claim_row(&out1, &u0, &d0).unwrap();
}

/// Le quote non riscosse entro 30 giorni tornano alla quota ricompense.
#[test]
fn quote_non_riscosse_tornano_indietro() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    r.e.publish_output(&out).unwrap();
    warp(&mut r.e.svm, DAY);
    let u0 = r.users[0].kp.insecure_clone();
    let d0 = r.users[0].acc;
    r.e.claim_row(&out, &u0, &d0).unwrap();
    let claimed = r.e.reward_epoch(0).claimed;

    assert_err(r.e.close_epoch(0), "ClaimPeriodNotOver");
    warp(&mut r.e.svm, 30 * DAY);
    let u1 = r.users[1].kp.insecure_clone();
    let d1 = r.users[1].acc;
    assert_err(r.e.claim_row(&out, &u1, &d1), "ClaimClosed");
    r.e.close_epoch(0).unwrap();
    let t = r.e.tax_state();
    assert_eq!(t.rewards_reserved, 0);
    assert_eq!(t.rewards_pending, pending - claimed);
    assert_err(r.e.close_epoch(0), "EpochNotActive");
    r.e.assert_solvent();

    // Il periodo successivo parte dalla fine del precedente e può ridistribuirle.
    let start1 = r.e.tax_state().last_epoch_end_ts;
    let balances: Vec<_> = r
        .users
        .iter()
        .map(|u| (u.kp.pubkey(), balance(&r.e.svm, &u.acc)))
        .collect();
    let end = now(&r.e.svm) - 60;
    let out1 = snapshot(&r.e.mint(), 1, start1, end, pending - claimed, &balances);
    r.e.publish_output(&out1).unwrap();
    assert_eq!(r.e.reward_epoch(1).period_start_ts, out.period_end);
}

/// Il pubblicatore si cambia solo con timelock (e quindi con possibilità di veto).
#[test]
fn cambio_pubblicatore_con_timelock() {
    let mut r = setup();
    let new_pub = funded(&mut r.e.svm);
    let admin = r.e.gov.admin.insecure_clone();
    let id =
        r.e.gov
            .queue(
                &mut r.e.svm,
                &admin,
                Change::SetRewardPublisher {
                    publisher: new_pub.pubkey(),
                },
            )
            .unwrap();
    assert_err(
        r.e.gov.execute(&mut r.e.svm, id, None),
        "TimelockNotElapsed",
    );
    warp(&mut r.e.svm, r.e.gov.timelock);
    r.e.gov.execute(&mut r.e.svm, id, None).unwrap();

    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    let old = r.e.gov.publisher.insecure_clone();
    let (root, end) = (hex32(&out.root), out.period_end);
    assert_err(
        r.e.publish(&old, 0, root, end, out.total),
        "NotRewardPublisher",
    );
    r.e.publish(&new_pub, 0, root, end, out.total).unwrap();
    // L'indirizzo nullo non è ammesso.
    assert_err(
        r.e.gov
            .queue(
                &mut r.e.svm,
                &admin,
                Change::SetRewardPublisher {
                    publisher: Default::default(),
                },
            )
            .map(|_| vec![]),
        "InvalidRewardPublisher",
    );
}

/// ADR 0002 + I11 end-to-end: posizioni lette dalla catena, lock_vault escluso, controllo
/// di coerenza con il saldo reale del vault; chi ha bloccato riscuote con il bonus.
#[test]
fn i11_lock_dalla_catena_al_claim() {
    let mut r = setup();
    // L'utente 2 blocca 900 per 180 giorni (bonus 2×) con lock_jar.
    let u2 = r.users[2].kp.insecure_clone();
    let locker = User {
        kp: u2.insecure_clone(),
        acc: r.users[2].acc,
    };
    // Il lock avviene prima della fine del periodo: la storia lo registra a quell'istante.
    let lock_ts = now(&r.e.svm);
    r.e.lock_jar(&locker, 1, 900 * ONE, 180 * DAY).unwrap();
    warp(&mut r.e.svm, DAY);

    let mint = r.e.mint();
    let pos = r.e.position(&position_pda(&u2.pubkey(), &mint, 1));
    assert_eq!(pos.multiplier_bps, 20_000);
    let mv = r.e.mint_vault();
    let end = now(&r.e.svm) - 60;
    let vault_owner = authority_pda();
    let mut holders: Vec<jar_snapshot::HolderInput> = r
        .users
        .iter()
        .map(|u| jar_snapshot::HolderInput {
            wallet: u.kp.pubkey().to_string(),
            balance: jar_snapshot::Timeline {
                initial: balance(&r.e.svm, &u.acc)
                    + if u.acc == locker.acc { 900 * ONE } else { 0 },
                changes: if u.acc == locker.acc {
                    vec![(lock_ts, balance(&r.e.svm, &u.acc))]
                } else {
                    vec![]
                },
            },
        })
        .collect();
    holders.push(jar_snapshot::HolderInput {
        wallet: vault_owner.to_string(),
        balance: jar_snapshot::Timeline {
            initial: 0,
            changes: vec![(lock_ts, r.e.vault_balance())],
        },
    });
    let input = jar_snapshot::Input {
        mint: mint.to_string(),
        epoch: 0,
        period_start: r.start,
        period_end: end,
        total: r.e.tax_state().rewards_pending,
        excluded_wallets: vec![vault_owner.to_string()],
        holders,
        locks: vec![jar_snapshot::LockInput {
            position: position_pda(&u2.pubkey(), &mint, 1).to_string(),
            beneficiary: pos.beneficiary.to_string(),
            multiplier_bps: pos.multiplier_bps,
            remaining: jar_snapshot::Timeline {
                initial: 0,
                changes: vec![(lock_ts, pos.amount - pos.withdrawn)],
            },
        }],
        lock_check: Some(jar_snapshot::LockCheck {
            lock_vault_balance: r.e.vault_balance(),
            jar_owed: mv.jar_owed,
        }),
    };
    let raw = serde_json::to_vec(&input).unwrap();
    let out = jar_snapshot::compute(&input, &raw).unwrap();
    assert!(!out
        .claims
        .iter()
        .any(|c| c.wallet == vault_owner.to_string()));

    // Con un saldo del vault falso lo snapshot viene rifiutato.
    let mut bad = input.clone();
    bad.lock_check = Some(jar_snapshot::LockCheck {
        lock_vault_balance: r.e.vault_balance() + 1,
        jar_owed: mv.jar_owed,
    });
    assert!(jar_snapshot::compute(&bad, &raw).is_err());

    // Il bonus del lock alza la quota rispetto allo stesso saldo tenuto libero.
    let free_only = {
        let mut i = input.clone();
        i.locks[0].multiplier_bps = 10_000;
        jar_snapshot::compute(&i, &raw).unwrap()
    };
    let amt = |o: &jar_snapshot::Output| {
        o.claims
            .iter()
            .find(|c| c.wallet == u2.pubkey().to_string())
            .unwrap()
            .amount
    };
    assert!(amt(&out) > amt(&free_only));

    r.e.publish_output(&out).unwrap();
    warp(&mut r.e.svm, DAY);
    let before = balance(&r.e.svm, &locker.acc);
    r.e.claim_row(&out, &u2, &locker.acc).unwrap();
    assert_eq!(balance(&r.e.svm, &locker.acc) - before, amt(&out));
    // Il lock resta intatto: si riscuote senza ritirare.
    assert_eq!(
        r.e.position(&position_pda(&u2.pubkey(), &mint, 1))
            .withdrawn,
        0
    );
    r.e.assert_i1();
    r.e.assert_solvent();
}

/// T23 sul claim: la tassa già trattenuta sul conto di destinazione (di altri
/// trasferimenti) non viene "rimborsata" con il claim, ma raccolta nel mint.
#[test]
fn t23_claim_non_incassa_tasse_altrui() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    r.e.publish_output(&out).unwrap();
    warp(&mut r.e.svm, DAY);

    // Il conto dell'utente 0 riceve un trasferimento: 5% trattenuto su di esso.
    let p = r.e.payer.insecure_clone();
    let from = r.e.creator_ata();
    let d0 = r.users[0].acc;
    r.e.transfer(&p, &from, &d0, 2_000 * ONE);
    assert_eq!(withheld(&r.e.svm, &d0), 100 * ONE);

    let u0 = r.users[0].kp.insecure_clone();
    let before = balance(&r.e.svm, &d0);
    r.e.claim_row(&out, &u0, &d0).unwrap();
    let row = out
        .claims
        .iter()
        .find(|c| c.wallet == u0.pubkey().to_string())
        .unwrap();
    assert_eq!(balance(&r.e.svm, &d0) - before, row.amount);
    assert_eq!(withheld(&r.e.svm, &d0), 0);
    // I 100 trattenuti prima sono nel mint, pronti per `distribute`.
    r.e.distribute().unwrap();
    assert_eq!(r.e.tax_state().total_collected, 800 * ONE + 100 * ONE);
}

/// M2-04: la rent della ricevuta torna a chi ha riscosso, ma solo a periodo chiuso, così un
/// secondo claim della stessa riga resta impossibile.
#[test]
fn m2_04_rent_delle_ricevute_restituita_a_periodo_chiuso() {
    let mut r = setup();
    let pending = r.e.tax_state().rewards_pending;
    let out = r.snap(0, pending);
    r.e.publish_output(&out).unwrap();
    warp(&mut r.e.svm, DAY);
    let u0 = r.users[0].kp.insecure_clone();
    let d0 = r.users[0].acc;
    r.e.claim_row(&out, &u0, &d0).unwrap();
    let row = out
        .claims
        .iter()
        .find(|c| c.wallet == u0.pubkey().to_string())
        .unwrap()
        .index;
    let ep = epoch_pda(&r.e.mint(), 0);
    let receipt = receipt_pda(&ep, row);
    let rent = r.e.svm.get_account(&receipt).unwrap().lamports;

    // Periodo ancora aperto: la ricevuta non si chiude.
    assert_err(r.e.close_receipt(0, row, &u0.pubkey()), "EpochNotClosed");
    warp(&mut r.e.svm, 30 * DAY);
    r.e.close_epoch(0).unwrap();
    // La rent va solo a chi ha riscosso.
    let stranger = solana_keypair::Keypair::new().pubkey();
    assert_err(r.e.close_receipt(0, row, &stranger), "WrongClaimant");
    let before = r.e.svm.get_balance(&u0.pubkey()).unwrap_or(0);
    r.e.close_receipt(0, row, &u0.pubkey()).unwrap();
    assert_eq!(r.e.svm.get_balance(&u0.pubkey()).unwrap() - before, rent);
    assert!(r
        .e
        .svm
        .get_account(&receipt)
        .is_none_or(|a| a.lamports == 0));
    // Nessun secondo claim: il periodo è chiuso per sempre.
    assert_err(r.e.claim_row(&out, &u0, &d0), "EpochNotActive");
}
