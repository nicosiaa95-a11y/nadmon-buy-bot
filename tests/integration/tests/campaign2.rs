//! Campagna 2 (F3-3): fuzzing a stati su più programmi insieme.
//!
//! Ogni caso crea governance, factory, launchpad, tax engine, vault e il programma **reale** Raydium
//! CPMM di devnet, lancia due token (X e il futuro token JAR) e quattro utenti. Poi esegue
//! una sequenza casuale di operazioni: acquisti e vendite sulla curva, trasferimenti,
//! esaurimento della curva, graduation, scambi sul pool, raccolta delle tasse,
//! auto-liquidità, buyback JAR, burn della quota JAR, scelta del token JAR, pause, salti di
//! tempo, lock e ritiri in modalità JAR (`jar_vault`), periodi di ricompensa (pubblicazione,
//! claim, chiusura, chiusura delle ricevute) e tentativi di attacco con account sostituiti.
//!
//! Gira sui `.so` SBPFv3 che vanno su devnet (Trident 0.12 carica solo SBPFv0, vedi M1),
//! con gli stessi helper dei test di integrazione. Numero di casi: `CAMPAIGN_CASES`
//! (default 8 in `cargo test`; la campagna completa ne usa di più, vedi docs/audit/M3).
//!
//! Invarianti controllate dopo **ogni** operazione:
//! - I10 custodia della curva (lancio non graduato): lamport ≥ affitto + `real_sol`,
//!   token ≥ `real_token` + riserva per il pool;
//! - I13 nessun LP in circolazione per i token graduati; curva vuota dopo la graduation;
//! - solvibilità del Tax Engine: saldo del motore ≥ somma dei secchi, per ogni token;
//! - offerta dei token mai in aumento; commissioni del protocollo mai in calo;
//! - `GRADUATED` è definitivo e il pool registrato non cambia;
//! - **nessuno sposta i fondi degli utenti**: un'operazione non firmata da un utente non
//!   cambia i suoi saldi in token;
//! - il token JAR si fissa una sola volta e solo se graduato;
//! - il tesoro del buyback JAR cala solo con `buyback_jar_with_sol`, che brucia i JAR
//!   comprati; anti-sniper: nella finestra un acquisto oltre 1 milione di token fallisce;
//! - liveness (I7): una vendita valida sulla curva riesce sempre, anche in pausa; un
//!   acquisto valido riesce sempre se la curva è attiva e non in pausa;
//! - I1 dei lock JAR: saldo del `lock_vault` ≥ `total_locked` + `jar_owed`, e
//!   `total_locked` = Σ (amount − withdrawn) delle posizioni aperte;
//! - un lock non si ritira prima dello sblocco; dopo, il ritiro riesce sempre (anche in pausa);
//! - ricompense: `claimed ≤ total` (I4), `claimed` = somma delle righe riscosse,
//!   `rewards_reserved` = Σ (total − claimed) dei periodi attivi; una riga si riscuote per
//!   intero una sola volta e solo nella finestra; il claim riesce sempre nella finestra;
//!   la ricevuta si chiude solo a periodo chiuso e la rent torna a chi ha riscosso;
//! - gli attacchi con account sostituiti falliscono sempre e non cambiano nulla.

use anchor_lang::prelude::Pubkey;
use jar_common::constants::{MODULE_LAUNCHPAD, MODULE_TAX, MODULE_VAULT};
use jar_governance::state::PauseState;
use jar_integration_tests::factory::{compute_budget, ATA_PROGRAM};
use jar_integration_tests::governance::{config_pda, pause_pda, read};
use jar_integration_tests::launchpad::*;
use jar_integration_tests::liquidity::*;
use jar_integration_tests::tax::{
    claim_ix, close_epoch_ix, close_receipt_ix, engine_vault_pda, epoch_pda, lock_jar_accounts,
    publish_ix, receipt_pda, snapshot, tax_state_pda, withdraw_jar_accounts,
    withheld_authority_pda, TAX,
};
use jar_integration_tests::tokens::*;
use jar_integration_tests::vault::{authority_pda, lock_vault_pda, mint_vault_pda, SYSTEM, VAULT};
use jar_integration_tests::*;
use jar_launchpad::raydium::{AMM_CONFIG, CPMM_PROGRAM, NATIVE_MINT};
use jar_launchpad::state::*;
use jar_tax_engine::state::TaxState;
use jar_tax_engine::state::{RewardEpoch, EPOCH_ACTIVE, EPOCH_CLOSED};
use jar_vault::state::{LockPosition, MintVault};
use proptest::prelude::*;
use solana_keypair::Keypair;
use solana_signer::Signer;

const USERS: usize = 4;
const ONE: u64 = 1_000_000;

#[derive(Clone, Debug)]
enum Op {
    Buy {
        u: usize,
        j: bool,
        sol: u64,
    },
    Sell {
        u: usize,
        j: bool,
        pct: u8,
    },
    Transfer {
        from: usize,
        to: usize,
        j: bool,
        pct: u8,
    },
    Fill {
        j: bool,
    },
    Graduate {
        j: bool,
    },
    PoolSell {
        u: usize,
        j: bool,
        pct: u8,
    },
    Collect {
        j: bool,
    },
    AddLiquidity {
        j: bool,
    },
    Buyback,
    SolBuyback,
    BurnJarShare,
    SetJar,
    Pause {
        tax: bool,
    },
    Warp {
        secs: i64,
    },
    LockJar {
        u: usize,
        j: bool,
        pct: u8,
        days: i64,
    },
    WithdrawJar {
        k: usize,
    },
    Sweep {
        j: bool,
    },
    Publish {
        j: bool,
    },
    Claim {
        u: usize,
        j: bool,
    },
    CloseEpoch {
        j: bool,
    },
    CloseReceipt {
        u: usize,
        j: bool,
    },
    Attack {
        kind: u8,
        u: usize,
        j: bool,
    },
}

fn op() -> impl Strategy<Value = Op> {
    let u = 0..USERS;
    prop_oneof![
        6 => (u.clone(), any::<bool>(), 1_000_000u64..40 * SOL).prop_map(|(u, j, sol)| Op::Buy { u, j, sol }),
        5 => (u.clone(), any::<bool>(), 1u8..=100).prop_map(|(u, j, pct)| Op::Sell { u, j, pct }),
        3 => (u.clone(), u.clone(), any::<bool>(), 1u8..=100)
            .prop_map(|(from, to, j, pct)| Op::Transfer { from, to, j, pct }),
        3 => any::<bool>().prop_map(|j| Op::Fill { j }),
        4 => any::<bool>().prop_map(|j| Op::Graduate { j }),
        3 => (u.clone(), any::<bool>(), 1u8..=50).prop_map(|(u, j, pct)| Op::PoolSell { u, j, pct }),
        3 => any::<bool>().prop_map(|j| Op::Collect { j }),
        3 => any::<bool>().prop_map(|j| Op::AddLiquidity { j }),
        3 => Just(Op::Buyback),
        3 => Just(Op::SolBuyback),
        1 => Just(Op::BurnJarShare),
        2 => Just(Op::SetJar),
        1 => any::<bool>().prop_map(|tax| Op::Pause { tax }),
        5 => prop_oneof![Just(5i64), Just(60), Just(16 * 60), Just(3600), Just(DAY), Just(2 * DAY), Just(8 * DAY), Just(31 * DAY)]
            .prop_map(|secs| Op::Warp { secs }),
        3 => (u.clone(), any::<bool>(), 1u8..=100, 1i64..=20)
            .prop_map(|(u, j, pct, days)| Op::LockJar { u, j, pct, days }),
        3 => (0usize..64).prop_map(|k| Op::WithdrawJar { k }),
        1 => any::<bool>().prop_map(|j| Op::Sweep { j }),
        2 => any::<bool>().prop_map(|j| Op::Publish { j }),
        6 => (u.clone(), any::<bool>()).prop_map(|(u, j)| Op::Claim { u, j }),
        3 => any::<bool>().prop_map(|j| Op::CloseEpoch { j }),
        4 => (u.clone(), any::<bool>()).prop_map(|(u, j)| Op::CloseReceipt { u, j }),
        4 => (0u8..9, u, any::<bool>()).prop_map(|(kind, u, j)| Op::Attack { kind, u, j }),
    ]
}

struct User {
    kp: Keypair,
    acc: [Pubkey; 2],
}

struct World {
    g: Grad,
    mints: [Pubkey; 2],
    users: Vec<User>,
    attacker: Keypair,
    jar_set: bool,
    // Stato osservato in precedenza.
    supply: [u64; 2],
    fees: u64,
    treasury: u64,
    pools: [Option<Pubkey>; 2],
    locks: Vec<LockRec>,
    nonce: u64,
    epochs: Vec<EpochRec>,
    stats: Stats,
}

/// Lock in modalità JAR aperto da un utente (sempre a proprio favore).
struct LockRec {
    u: usize,
    j: bool,
    pos: Pubkey,
    unlock: i64,
}

/// Periodo di ricompensa pubblicato, con le righe calcolate dal tool `jar-snapshot`.
struct EpochRec {
    j: bool,
    n: u64,
    out: jar_snapshot::Output,
    /// Per riga: riscossa / ricevuta chiusa.
    claimed: Vec<bool>,
    receipt_closed: Vec<bool>,
}

#[derive(Default, Debug)]
struct Stats {
    ok: std::collections::BTreeMap<&'static str, u32>,
}

impl World {
    fn new(tax_x: u16, tax_j: u16, sniper: bool) -> World {
        let mut e = lp_ray(tax_x);
        let c = e.creator.insecure_clone();
        let x = e.mint;
        init_tax(&mut e.svm, &c, x);
        let jar = create_with_launch(&mut e.svm, &c, launch_args(tax_j)).unwrap();
        init_tax(&mut e.svm, &c, jar);
        // Con `sniper` la sequenza parte dentro la finestra anti-sniper (ADR 0011).
        if !sniper {
            after_sniper_window(&mut e.svm);
        }
        let mints = [x, jar];
        let mut users = Vec::new();
        for _ in 0..USERS {
            let kp = Keypair::new();
            e.svm.airdrop(&kp.pubkey(), 500 * SOL).unwrap();
            let acc = mints.map(|m| {
                let tm = TestMint {
                    mint: m,
                    program: TOKEN_2022,
                    authority: Keypair::new(),
                };
                create_account(&mut e.svm, &c, &tm, &kp.pubkey())
            });
            users.push(User { kp, acc });
        }
        // Custodia dei lock (jar_vault) per i due token.
        load_program(&mut e.svm, VAULT, "jar_vault.so", &c.pubkey());
        for m in mints {
            let i = ix(
                VAULT,
                jar_vault::accounts::InitMintVault {
                    payer: c.pubkey(),
                    mint: m,
                    mint_vault: mint_vault_pda(&m),
                    vault_authority: authority_pda(),
                    lock_vault: lock_vault_pda(&m),
                    token_program: TOKEN_2022,
                    system_program: SYSTEM,
                },
                jar_vault::instruction::InitMintVault {},
            );
            send(&mut e.svm, &c, &[i], &[]).unwrap();
        }
        let attacker = funded(&mut e.svm);
        e.svm.airdrop(&attacker.pubkey(), 500 * SOL).unwrap();
        let whale = Trader {
            kp: Keypair::new(),
            acc: users[0].acc[0],
        };
        let fees = e.lamports(&e.fee_receiver());
        let supply = mints.map(|m| supply(&e.svm, &m));
        World {
            g: Grad { e, whale },
            mints,
            users,
            attacker,
            jar_set: false,
            supply,
            fees,
            treasury: 0,
            pools: [None, None],
            locks: Vec::new(),
            nonce: 0,
            epochs: Vec::new(),
            stats: Stats::default(),
        }
    }

    fn m(&self, j: bool) -> Pubkey {
        self.mints[j as usize]
    }
    fn launch(&self, j: bool) -> Launch {
        read(&self.g.e.svm, &launch_pda(&self.m(j)))
    }
    fn now(&self) -> i64 {
        now(&self.g.e.svm)
    }
    fn paused(&self) -> bool {
        self.paused_module(MODULE_LAUNCHPAD)
    }
    fn paused_module(&self, module: u8) -> bool {
        let p: PauseState = read(&self.g.e.svm, &pause_pda(module));
        self.now() < p.paused_until
    }
    fn bal(&self, a: &Pubkey) -> u64 {
        balance(&self.g.e.svm, a)
    }
    fn ok(&mut self, name: &'static str) {
        *self.stats.ok.entry(name).or_default() += 1;
    }
    fn user_balances(&self) -> Vec<[u64; 2]> {
        self.users
            .iter()
            .map(|u| [self.bal(&u.acc[0]), self.bal(&u.acc[1])])
            .collect()
    }

    /// Esegue un'operazione nel contesto del token indicato (gli helper usano `e.mint`).
    fn on<T>(&mut self, j: bool, f: impl FnOnce(&mut Grad) -> T) -> T {
        let original = self.g.e.mint;
        self.g.e.mint = self.m(j);
        let r = f(&mut self.g);
        self.g.e.mint = original;
        r
    }

    fn user(&self, u: usize, j: bool) -> Trader {
        Trader {
            kp: self.users[u].kp.insecure_clone(),
            acc: self.users[u].acc[j as usize],
        }
    }

    fn run(&mut self, op: &Op) {
        let before = self.user_balances();
        // Utente che firma l'operazione (gli altri non devono perdere nulla).
        let mut signer: Option<usize> = None;
        match *op {
            Op::Buy { u, j, sol } => {
                signer = Some(u);
                let l = self.launch(j);
                // Anti-sniper: nella finestra un acquisto oltre 1 milione di token è rifiutato.
                let elapsed = self.now() - l.created_at;
                let bps = jar_common::curve::buy_fee_bps(elapsed);
                let over_cap = jar_common::curve::in_sniper_window(elapsed)
                    && l.status == STATUS_ACTIVE
                    && l.curve()
                        .quote_buy(sol - jar_common::curve::fee(sol, bps))
                        .map(|(t, _)| t > jar_common::curve::SNIPER_MAX_TOKENS)
                        .unwrap_or(false);
                let expect = l.status == STATUS_ACTIVE && !self.paused() && !over_cap;
                let t = self.user(u, j);
                let r = self.on(j, |g| g.e.buy(&t, sol, 0));
                if expect {
                    assert!(r.is_ok(), "acquisto valido rifiutato (liveness): {r:?}");
                    self.ok("buy");
                } else {
                    assert!(
                        r.is_err(),
                        "acquisto accettato su curva non attiva o in pausa"
                    );
                }
            }
            Op::Sell { u, j, pct } => {
                signer = Some(u);
                let t = self.user(u, j);
                let amount = (self.bal(&t.acc) as u128 * pct as u128 / 100) as u64;
                let l = self.launch(j);
                let can = l.can_sell(self.now());
                let r = self.on(j, |g| g.e.sell(&t, amount, 0));
                if can && amount >= ONE {
                    // I7: anche in pausa.
                    assert!(r.is_ok(), "vendita valida rifiutata (I7): {r:?}");
                    self.ok("sell");
                } else if !can {
                    assert!(r.is_err(), "vendita accettata su curva chiusa");
                }
            }
            Op::Transfer { from, to, j, pct } => {
                signer = Some(from);
                let t = self.user(from, j);
                let amount = (self.bal(&t.acc) as u128 * pct as u128 / 100) as u64;
                let dest = self.users[to].acc[j as usize];
                if amount > 0 && from != to {
                    let r = self.on(j, |g| g.e.transfer(&t, &dest, amount));
                    assert!(r.is_ok(), "trasferimento rifiutato: {r:?}");
                    self.ok("transfer");
                    // Il trasferimento può accreditare `to`: non conta come perdita.
                    let after = self.user_balances();
                    assert!(after[to][j as usize] >= before[to][j as usize]);
                    signer = Some(usize::MAX); // controllo personalizzato sotto
                    for (i, (a, b)) in after.iter().zip(&before).enumerate() {
                        if i != from && i != to {
                            assert_eq!(a, b, "trasferimento ha toccato un terzo");
                        }
                    }
                }
            }
            Op::Fill { j } => {
                let l = self.launch(j);
                let window = jar_common::curve::in_sniper_window(self.now() - l.created_at);
                if l.status == STATUS_ACTIVE && !self.paused() && !window {
                    let w = Keypair::new();
                    self.g.e.svm.airdrop(&w.pubkey(), 200 * SOL).unwrap();
                    let c = self.g.e.creator.insecure_clone();
                    let tm = TestMint {
                        mint: self.m(j),
                        program: TOKEN_2022,
                        authority: Keypair::new(),
                    };
                    let acc = create_account(&mut self.g.e.svm, &c, &tm, &w.pubkey());
                    let t = Trader { kp: w, acc };
                    self.on(j, |g| g.e.buy(&t, 150 * SOL, 0)).unwrap();
                    assert_eq!(self.launch(j).status, STATUS_COMPLETE);
                    self.ok("fill");
                }
            }
            Op::Graduate { j } => {
                let complete = self.launch(j).status == STATUS_COMPLETE;
                let caller = funded(&mut self.g.e.svm);
                let r = self.on(j, |g| g.e.graduate(&caller));
                if complete {
                    // Non legge la pausa (I7): con la curva esaurita riesce sempre.
                    assert!(r.is_ok(), "graduation rifiutata: {r:?}");
                    warp(&mut self.g.e.svm, 5);
                    self.ok("graduate");
                } else {
                    assert!(r.is_err(), "graduation di una curva non esaurita");
                }
            }
            Op::PoolSell { u, j, pct } => {
                if self.launch(j).status == STATUS_GRADUATED {
                    signer = Some(u);
                    let t = self.user(u, j);
                    let amount = (self.bal(&t.acc) as u128 * pct as u128 / 100) as u64;
                    if amount >= ONE {
                        let m = self.m(j);
                        let r = pool_sell(&mut self.g.e.svm, &t, &m, amount);
                        assert!(r.is_ok(), "scambio sul pool rifiutato: {r:?}");
                        self.ok("pool_sell");
                    }
                }
            }
            Op::Collect { j } => {
                let mut accs: Vec<Pubkey> = self.users.iter().map(|u| u.acc[j as usize]).collect();
                accs.push(curve_vault(&self.m(j)));
                // Anche il conto dei lock: chiunque può raccoglierne le tasse trattenute.
                accs.push(lock_vault_pda(&self.m(j)));
                if self.launch(j).status == STATUS_GRADUATED {
                    accs.push(pool_addrs(&self.m(j)).token_vault(&self.m(j)));
                }
                let m = self.m(j);
                if collect(&mut self.g, m, &accs).is_ok() {
                    self.ok("collect");
                }
            }
            Op::AddLiquidity { j } => {
                let t0 = self.tax(j);
                let blocked =
                    self.paused_module(MODULE_TAX) || self.launch(j).status != STATUS_GRADUATED;
                let caller = funded(&mut self.g.e.svm);
                let r = self.on(j, |g| g.add_liquidity(&caller));
                if blocked {
                    assert!(r.is_err(), "auto-liquidità in pausa o senza pool");
                }
                if r.is_ok() {
                    let t1 = self.tax(j);
                    assert!(t1.liquidity_pending < t0.liquidity_pending);
                    assert_eq!(t1.jar_pending, t0.jar_pending);
                    assert_eq!(t1.creator_pending, t0.creator_pending);
                    assert_eq!(t1.rewards_pending, t0.rewards_pending);
                    self.ok("add_liquidity");
                }
            }
            Op::SolBuyback => {
                let jar = self.mints[1];
                let s0 = supply(&self.g.e.svm, &jar);
                let st0 = self.g.sol_buyback_state();
                let t0 = self.g.e.lamports(&sol_treasury_pda());
                let caller = funded(&mut self.g.e.svm);
                let r = self.g.sol_buyback(&caller, &jar);
                if !self.jar_set || self.paused_module(MODULE_TAX) {
                    assert!(r.is_err(), "buyback SOL senza JAR o in pausa");
                }
                if r.is_ok() {
                    let st1 = self.g.sol_buyback_state();
                    let burned = st1.total_jar_burned - st0.total_jar_burned;
                    let spent = st1.total_sol_spent - st0.total_sol_spent;
                    assert!(burned > 0);
                    assert_eq!(supply(&self.g.e.svm, &jar), s0 - burned);
                    // Il tesoro perde esattamente il lotto (affitto e polvere WSOL tornano).
                    assert!(t0 - self.g.e.lamports(&sol_treasury_pda()) <= spent);
                    // Autorizzato: il controllo in `check` non deve segnalare il calo.
                    self.treasury = self.g.e.lamports(&sol_treasury_pda());
                    self.ok("sol_buyback");
                }
            }
            Op::Buyback => {
                let jar = self.mints[1];
                let t0 = self.tax(false);
                let s0 = supply(&self.g.e.svm, &jar);
                let v0 = self.bal(&engine_vault_pda(&jar));
                let caller = funded(&mut self.g.e.svm);
                let r = self.g.buyback(&caller, &jar);
                if !self.jar_set || self.paused_module(MODULE_TAX) {
                    assert!(r.is_err(), "buyback senza token JAR fissato");
                }
                if r.is_ok() {
                    let t1 = self.tax(false);
                    let burned = t1.total_jar_burned - t0.total_jar_burned;
                    assert!(burned > 0);
                    assert!(t1.jar_pending < t0.jar_pending);
                    assert_eq!(supply(&self.g.e.svm, &jar), s0 - burned);
                    assert_eq!(self.bal(&engine_vault_pda(&jar)), v0);
                    assert_eq!(t1.liquidity_pending, t0.liquidity_pending);
                    self.ok("buyback");
                }
            }
            Op::BurnJarShare => {
                let jar = self.mints[1];
                let t0 = self.tax(true);
                let s0 = supply(&self.g.e.svm, &jar);
                let r = self.g.burn_jar_share(&jar);
                if !self.jar_set {
                    assert!(r.is_err());
                }
                if r.is_ok() {
                    assert_eq!(self.tax(true).jar_pending, 0);
                    assert_eq!(supply(&self.g.e.svm, &jar), s0 - t0.jar_pending);
                    self.ok("burn_jar_share");
                }
            }
            Op::SetJar => {
                let jar = self.mints[1];
                let graduated = self.launch(true).status == STATUS_GRADUATED;
                match self.g.queue_jar_mint(jar) {
                    Err(_) => assert!(self.jar_set, "proposta rifiutata senza motivo"),
                    Ok(id) => {
                        assert!(
                            !self.jar_set,
                            "proposta accettata con token JAR già fissato"
                        );
                        let tl = self.g.e.gov.timelock;
                        warp(&mut self.g.e.svm, tl);
                        let r = self.g.execute_jar_mint(id, launch_pda(&jar));
                        assert_eq!(r.is_ok(), graduated, "SetJarMint: {r:?}");
                        if r.is_ok() {
                            self.jar_set = true;
                            self.ok("set_jar");
                        }
                    }
                }
                let cfg: jar_governance::state::Config = read(&self.g.e.svm, &config_pda());
                assert_eq!(cfg.jar_mint != Pubkey::default(), self.jar_set);
            }
            Op::Pause { tax } => {
                let gov = &self.g.e.gov;
                let (a, b) = (gov.g(0).insecure_clone(), gov.g(1).insecure_clone());
                let module = if tax { MODULE_TAX } else { MODULE_LAUNCHPAD };
                let r = gov.pause(&mut self.g.e.svm, module, 3600, &[&a, &b]);
                if r.is_ok() {
                    self.ok("pause");
                }
            }
            Op::Warp { secs } => warp(&mut self.g.e.svm, secs),
            Op::LockJar { u, j, pct, days } => {
                signer = Some(u);
                self.lock_jar(u, j, pct, days);
            }
            Op::WithdrawJar { k } => {
                if !self.locks.is_empty() {
                    let k = k % self.locks.len();
                    signer = Some(self.locks[k].u);
                    self.withdraw_jar(k);
                }
            }
            Op::Sweep { j } => {
                let m = self.m(j);
                let i = ix(
                    VAULT,
                    jar_vault::accounts::SweepJarOwed {
                        mint: m,
                        mint_vault: mint_vault_pda(&m),
                        lock_vault: lock_vault_pda(&m),
                        vault_authority: authority_pda(),
                        tax_state: tax_state_pda(&m),
                        withheld_authority: withheld_authority_pda(),
                        engine_vault: engine_vault_pda(&m),
                        tax_engine_program: TAX,
                        token_program: TOKEN_2022,
                    },
                    jar_vault::instruction::SweepJarOwed {},
                );
                let caller = funded(&mut self.g.e.svm);
                let owed = self.mint_vault(j).jar_owed;
                let r = send(
                    &mut self.g.e.svm,
                    &caller,
                    &[compute_budget(400_000), i],
                    &[],
                );
                if r.is_ok() {
                    assert_eq!(self.mint_vault(j).jar_owed, 0);
                    if owed > 0 {
                        self.ok("sweep");
                    }
                }
            }
            Op::Publish { j } => self.publish(j),
            Op::Claim { u, j } => {
                signer = Some(u);
                self.claim(u, j);
            }
            Op::CloseEpoch { j } => self.close_epoch(j),
            Op::CloseReceipt { u, j } => self.close_receipt(u, j),
            Op::Attack { kind, u, j } => self.attack(kind, u, j),
        }
        if signer != Some(usize::MAX) {
            let after = self.user_balances();
            for (i, (a, b)) in after.iter().zip(&before).enumerate() {
                if Some(i) != signer {
                    assert_eq!(a, b, "{op:?} ha cambiato i saldi dell'utente {i}");
                }
            }
        }
        self.check();
    }

    fn mint_vault(&self, j: bool) -> MintVault {
        read(&self.g.e.svm, &mint_vault_pda(&self.m(j)))
    }

    fn lock_jar(&mut self, u: usize, j: bool, pct: u8, days: i64) {
        let t = self.user(u, j);
        let amount = (self.bal(&t.acc) as u128 * pct as u128 / 100) as u64;
        if amount == 0 {
            return;
        }
        let m = self.m(j);
        let nonce = self.nonce;
        self.nonce += 1;
        let unlock = self.now() + days * DAY;
        let owner = t.kp.pubkey();
        let i = ix(
            VAULT,
            lock_jar_accounts(&m, &owner, &t.acc, nonce),
            jar_vault::instruction::LockJar {
                nonce,
                amount,
                cliff_ts: unlock,
                unlock_ts: unlock,
                beneficiary: owner,
            },
        );
        let before = self.bal(&t.acc);
        let r = send(&mut self.g.e.svm, &t.kp, &[compute_budget(400_000), i], &[]);
        if r.is_err() {
            // Le nuove entrate si fermano solo con la pausa del vault o del motore (rimborso).
            assert!(
                self.paused_module(MODULE_TAX) || self.paused_module(MODULE_VAULT),
                "lock valido rifiutato: {r:?}"
            );
            return;
        }
        assert_eq!(
            before - self.bal(&t.acc),
            amount,
            "il lock preleva esattamente l'importo"
        );
        let pos = jar_integration_tests::vault::position_pda(&owner, &m, nonce);
        let p: LockPosition = read(&self.g.e.svm, &pos);
        assert_eq!(p.owner, owner);
        assert_eq!(p.beneficiary, owner);
        assert!(p.amount > 0 && p.amount <= amount);
        self.locks.push(LockRec { u, j, pos, unlock });
        self.ok("lock_jar");
    }

    fn withdraw_jar(&mut self, k: usize) {
        let (u, j, pos, unlock) = {
            let l = &self.locks[k];
            (l.u, l.j, l.pos, l.unlock)
        };
        let p: LockPosition = read(&self.g.e.svm, &pos);
        let left = p.amount - p.withdrawn;
        if left == 0 {
            return;
        }
        let t = self.user(u, j);
        let m = self.m(j);
        let mk = |amount: u64| {
            ix(
                VAULT,
                withdraw_jar_accounts(&m, &t.kp.pubkey(), &pos, &t.acc),
                jar_vault::instruction::WithdrawJar { amount },
            )
        };
        let before = self.bal(&t.acc);
        if self.now() < unlock {
            let r = send(
                &mut self.g.e.svm,
                &t.kp,
                &[compute_budget(400_000), mk(1)],
                &[],
            );
            assert!(r.is_err(), "ritiro prima dello sblocco");
            assert_eq!(self.bal(&t.acc), before);
            return;
        }
        // Liveness: dopo lo sblocco il ritiro riesce sempre, anche in pausa.
        let r = send(
            &mut self.g.e.svm,
            &t.kp,
            &[compute_budget(400_000), mk(left)],
            &[],
        );
        assert!(r.is_ok(), "ritiro dopo lo sblocco rifiutato: {r:?}");
        assert_eq!(self.bal(&t.acc) - before, left, "il ritiro non paga tasse");
        let p: LockPosition = read(&self.g.e.svm, &pos);
        assert_eq!(p.withdrawn, p.amount);
        self.ok("withdraw_jar");
    }

    fn epoch(&self, j: bool, n: u64) -> RewardEpoch {
        read(&self.g.e.svm, &epoch_pda(&self.m(j), n))
    }

    fn publish(&mut self, j: bool) {
        let m = self.m(j);
        let t = self.tax(j);
        let now = self.now();
        let total = t.rewards_pending / 2;
        let holders: Vec<(Pubkey, u64)> = self
            .users
            .iter()
            .map(|u| (u.kp.pubkey(), self.bal(&u.acc[j as usize])))
            .filter(|(_, b)| *b > 0)
            .collect();
        // Un periodo di durata zero non ha un file di dati: il tool lo rifiuta (InvalidPeriod).
        if total == 0 || holders.is_empty() || now <= t.last_epoch_end_ts {
            return;
        }
        let n = t.next_epoch;
        let out = snapshot(&m, n, t.last_epoch_end_ts, now, total, &holders);
        let root = jar_integration_tests::tax::hex32(&out.root);
        let publisher = self.g.e.gov.publisher.insecure_clone();
        let i = publish_ix(&publisher.pubkey(), &m, n, root, now, out.total);
        let r = send(&mut self.g.e.svm, &publisher, &[i], &[]);
        let allowed = now >= t.last_claim_start_ts
            && now - t.last_epoch_end_ts >= jar_tax_engine::state::MIN_EPOCH_SECS;
        assert_eq!(r.is_ok(), allowed, "pubblicazione: {r:?}");
        if r.is_ok() {
            let t1 = self.tax(j);
            assert_eq!(t1.rewards_pending, t.rewards_pending - out.total);
            assert_eq!(t1.rewards_reserved, t.rewards_reserved + out.total);
            let rows = out.claims.len();
            self.epochs.push(EpochRec {
                j,
                n,
                out,
                claimed: vec![false; rows],
                receipt_closed: vec![false; rows],
            });
            self.ok("publish");
        }
    }

    /// Riga dell'utente (riscossa o no, ricevuta ancora aperta). Preferisce i periodi in cui
    /// l'operazione dovrebbe riuscire (finestra aperta per il claim, periodo chiuso per la
    /// ricevuta); altrimenti il più recente, per provare anche i rifiuti.
    fn row_of(&self, u: usize, j: bool, claimed: bool) -> Option<(usize, usize)> {
        let w = self.users[u].kp.pubkey().to_string();
        let now = self.now();
        let rows: Vec<(usize, usize)> = self
            .epochs
            .iter()
            .enumerate()
            .rev()
            .filter_map(|(k, e)| {
                if e.j != j {
                    return None;
                }
                let r = e.out.claims.iter().position(|c| c.wallet == w)?;
                (e.claimed[r] == claimed && !e.receipt_closed[r]).then_some((k, r))
            })
            .collect();
        let good = |&(k, _): &(usize, usize)| {
            let e = self.epoch(j, self.epochs[k].n);
            if claimed {
                e.status == EPOCH_CLOSED
            } else {
                e.status == EPOCH_ACTIVE && now >= e.claim_start_ts && now < e.claim_end_ts
            }
        };
        rows.iter().copied().find(good).or(rows.first().copied())
    }

    fn claim(&mut self, u: usize, j: bool) {
        let Some((k, r)) = self.row_of(u, j, false) else {
            return;
        };
        let (n, c) = (self.epochs[k].n, self.epochs[k].out.claims[r].clone());
        let e = self.epoch(j, n);
        let now = self.now();
        let open = e.status == EPOCH_ACTIVE && now >= e.claim_start_ts && now < e.claim_end_ts;
        let t = self.user(u, j);
        let proof: Vec<[u8; 32]> = c
            .proof
            .iter()
            .map(|p| jar_integration_tests::tax::hex32(p))
            .collect();
        let i = claim_ix(
            &t.kp.pubkey(),
            &self.m(j),
            n,
            c.index,
            c.amount,
            proof,
            &t.acc,
        );
        let before = self.bal(&t.acc);
        let res = send(
            &mut self.g.e.svm,
            &t.kp,
            &[compute_budget(400_000), i.clone()],
            &[],
        );
        // Liveness: nella finestra il claim riesce sempre (la pausa non lo ferma).
        assert_eq!(res.is_ok(), open, "claim: {res:?}");
        if res.is_ok() {
            assert_eq!(
                self.bal(&t.acc) - before,
                c.amount,
                "la riga si riscuote per intero"
            );
            self.epochs[k].claimed[r] = true;
            // Una sola volta.
            warp(&mut self.g.e.svm, 1);
            let again = send(&mut self.g.e.svm, &t.kp, &[compute_budget(400_000), i], &[]);
            assert!(again.is_err(), "doppio claim");
            self.ok("claim");
        }
    }

    fn close_epoch(&mut self, j: bool) {
        let Some(k) = self
            .epochs
            .iter()
            .position(|e| e.j == j && self.epoch(j, e.n).status == EPOCH_ACTIVE)
        else {
            return;
        };
        let n = self.epochs[k].n;
        let e = self.epoch(j, n);
        let t0 = self.tax(j);
        let caller = funded(&mut self.g.e.svm);
        let close = close_epoch_ix(&self.m(j), n);
        let r = send(&mut self.g.e.svm, &caller, &[close], &[]);
        assert_eq!(
            r.is_ok(),
            self.now() >= e.claim_end_ts,
            "chiusura del periodo: {r:?}"
        );
        if r.is_ok() {
            let t1 = self.tax(j);
            assert_eq!(
                t1.rewards_pending,
                t0.rewards_pending + (e.total - e.claimed)
            );
            self.ok("close_epoch");
        }
    }

    fn close_receipt(&mut self, u: usize, j: bool) {
        let Some((k, r)) = self.row_of(u, j, true) else {
            return;
        };
        let n = self.epochs[k].n;
        let index = self.epochs[k].out.claims[r].index;
        let who = self.users[u].kp.pubkey();
        let m = self.m(j);
        let receipt = receipt_pda(&epoch_pda(&m, n), index);
        let rent = self.g.e.lamports(&receipt);
        let closed = self.epoch(j, n).status == EPOCH_CLOSED;
        // Chiunque può chiamarla: un estraneo che prova a farsi dare la rent fallisce.
        let atk = self.attacker.insecure_clone();
        let stolen = send(
            &mut self.g.e.svm,
            &atk,
            &[close_receipt_ix(&m, n, index, &atk.pubkey())],
            &[],
        );
        assert!(stolen.is_err(), "rent della ricevuta dirottata");
        let caller = funded(&mut self.g.e.svm);
        let before = self.g.e.lamports(&who);
        let res = send(
            &mut self.g.e.svm,
            &caller,
            &[close_receipt_ix(&m, n, index, &who)],
            &[],
        );
        assert_eq!(res.is_ok(), closed, "chiusura della ricevuta: {res:?}");
        if res.is_ok() {
            assert_eq!(self.g.e.lamports(&who) - before, rent);
            self.epochs[k].receipt_closed[r] = true;
            self.ok("close_receipt");
        }
    }

    fn tax(&self, j: bool) -> TaxState {
        read(&self.g.e.svm, &tax_state_pda(&self.m(j)))
    }

    /// Tentativi con account sostituiti: devono fallire tutti senza effetti.
    fn attack(&mut self, kind: u8, u: usize, j: bool) {
        let victim = self.user(u, j);
        let atk = self.attacker.insecure_clone();
        let m = self.m(j);
        let snap = (
            self.bal(&victim.acc),
            self.g.e.lamports(&launch_signer_pda(&m)),
            self.tax(j),
        );
        let r = match kind {
            // Vendere i token di un altro utente.
            0 => {
                let fr = self.g.e.fee_receiver();
                let i = self.on(j, |g| g.e.sell_ix(&atk.pubkey(), &victim.acc, &fr, ONE, 0));
                send(&mut self.g.e.svm, &atk, &[i], &[])
            }
            // Dirottare la commissione dell'acquisto.
            1 => {
                let i = self.on(j, |g| {
                    g.e.buy_ix(&atk.pubkey(), &victim.acc, &atk.pubkey(), SOL, 0)
                });
                send(&mut self.g.e.svm, &atk, &[i], &[])
            }
            // Dirottare la commissione e il margine della graduation.
            2 => {
                let mut a = self.on(j, |g| g.e.graduate_accounts(&atk.pubkey()));
                a.fee_receiver = atk.pubkey();
                self.on(j, |g| g.e.graduate_with(&atk, a))
            }
            // Auto-liquidità verso il conto di un utente invece che verso il motore.
            3 => {
                let mut a = self.on(j, |g| g.add_liquidity_accounts(&atk.pubkey()));
                a.engine_vault = victim.acc;
                self.on(j, |g| g.add_liquidity_with(&atk, a))
            }
            // Commissione destinata al buyback dirottata verso l'attaccante.
            5 => {
                let mut i = self.on(j, |g| {
                    g.e.buy_ix(&atk.pubkey(), &victim.acc, &g.e.fee_receiver(), SOL, 0)
                });
                for a in i.accounts.iter_mut() {
                    if a.pubkey == sol_treasury_pda() {
                        a.pubkey = atk.pubkey();
                    }
                }
                send(&mut self.g.e.svm, &atk, &[i], &[])
            }
            // Buyback con i SOL del tesoro che consegna i JAR all'attaccante.
            6 => {
                let jar = self.mints[1];
                let mut a = self.g.sol_buyback_accounts(&atk.pubkey(), &jar);
                a.jar_engine_vault = self.users[u].acc[1];
                self.g.sol_buyback_with(&atk, a)
            }
            // Ritirare il lock di un altro utente verso il proprio conto.
            7 => {
                let pos = self
                    .locks
                    .iter()
                    .find(|l| l.u == u && l.j == j)
                    .map(|l| l.pos)
                    .unwrap_or_else(|| {
                        jar_integration_tests::vault::position_pda(&victim.kp.pubkey(), &m, 0)
                    });
                let mut a = withdraw_jar_accounts(&m, &atk.pubkey(), &pos, &victim.acc);
                a.beneficiary = atk.pubkey();
                let i = ix(VAULT, a, jar_vault::instruction::WithdrawJar { amount: 1 });
                send(&mut self.g.e.svm, &atk, &[compute_budget(400_000), i], &[])
            }
            // Riscuotere la riga di ricompensa di un altro utente.
            8 => {
                let w = victim.kp.pubkey().to_string();
                let row = self.epochs.iter().rev().filter(|e| e.j == j).find_map(|e| {
                    e.out
                        .claims
                        .iter()
                        .find(|c| c.wallet == w)
                        .map(|c| (e.n, c.clone()))
                });
                match row {
                    Some((n, c)) => {
                        let proof = c
                            .proof
                            .iter()
                            .map(|p| jar_integration_tests::tax::hex32(p))
                            .collect();
                        let i =
                            claim_ix(&atk.pubkey(), &m, n, c.index, c.amount, proof, &victim.acc);
                        send(&mut self.g.e.svm, &atk, &[compute_budget(400_000), i], &[])
                    }
                    None => Err("nessuna riga".into()),
                }
            }
            // Buyback che consegna i JAR all'attaccante invece di bruciarli.
            _ => {
                let jar = self.mints[1];
                let mut a = self.g.buyback_accounts(&atk.pubkey(), &jar);
                a.jar_engine_vault = self.users[u].acc[1];
                self.g.buyback_with(&atk, a)
            }
        };
        assert!(r.is_err(), "attacco {kind} riuscito");
        assert_eq!(self.bal(&victim.acc), snap.0);
        assert_eq!(self.g.e.lamports(&launch_signer_pda(&m)), snap.1);
        let t = self.tax(j);
        assert_eq!(t.buckets().unwrap(), snap.2.buckets().unwrap());
        self.ok("attack_blocked");
    }

    fn check(&mut self) {
        let rent = self.g.e.svm.minimum_balance_for_rent_exemption(0);
        for j in [false, true] {
            let m = self.m(j);
            let l = self.launch(j);
            let k = j as usize;
            if l.status == STATUS_GRADUATED {
                // GRADUATED è definitivo e il pool non cambia.
                match self.pools[k] {
                    None => self.pools[k] = Some(l.pool),
                    Some(p) => assert_eq!(p, l.pool),
                }
                let p = pool_addrs(&m);
                assert_eq!(l.pool, p.state);
                // I13: nessun LP in circolazione.
                let lp = self.g.e.svm.get_account(&p.lp_mint).unwrap();
                assert_eq!(u64::from_le_bytes(lp.data[36..44].try_into().unwrap()), 0);
                assert_eq!(self.bal(&curve_vault(&m)), 0);
            } else {
                assert!(
                    self.pools[k].is_none(),
                    "lancio tornato indietro da GRADUATED"
                );
                // I10.
                assert!(self.g.e.lamports(&launch_signer_pda(&m)) >= rent + l.real_sol);
                assert!(self.bal(&curve_vault(&m)) >= l.real_token + jar_common::curve::LP_TOKENS);
            }
            // Solvibilità del Tax Engine.
            let t = self.tax(j);
            assert!(self.bal(&engine_vault_pda(&m)) >= t.buckets().unwrap());
            // I1 dei lock JAR.
            let mv = self.mint_vault(j);
            assert!(
                self.bal(&lock_vault_pda(&m)) >= mv.required_balance().unwrap(),
                "I1 violata sul token {k}"
            );
            let outstanding: u64 = self
                .locks
                .iter()
                .filter(|l| l.j == j)
                .map(|l| {
                    let p: LockPosition = read(&self.g.e.svm, &l.pos);
                    p.amount - p.withdrawn
                })
                .sum();
            assert_eq!(mv.total_locked, outstanding);
            // Ricompense: I4 e contabilità dei periodi.
            let mut reserved = 0u64;
            for e in self.epochs.iter().filter(|e| e.j == j) {
                let on: RewardEpoch = read(&self.g.e.svm, &epoch_pda(&m, e.n));
                assert!(on.claimed <= on.total, "I4 violata");
                let paid: u64 = e
                    .out
                    .claims
                    .iter()
                    .zip(&e.claimed)
                    .filter(|(_, c)| **c)
                    .map(|(c, _)| c.amount)
                    .sum();
                assert_eq!(on.claimed, paid);
                if on.status == EPOCH_ACTIVE {
                    reserved += on.total - on.claimed;
                }
            }
            assert_eq!(t.rewards_reserved, reserved, "rewards_reserved");
            // Offerta mai in aumento.
            let s = supply(&self.g.e.svm, &m);
            assert!(s <= self.supply[k], "offerta aumentata");
            self.supply[k] = s;
        }
        let f = self.g.e.lamports(&self.g.e.fee_receiver());
        assert!(f >= self.fees, "commissioni del protocollo diminuite");
        self.fees = f;
        // Il tesoro del buyback cala solo con `buyback_jar_with_sol` (aggiornato lì).
        let t = self.g.e.lamports(&sol_treasury_pda());
        assert!(t >= self.treasury, "tesoro del buyback diminuito");
        self.treasury = t;
    }
}

/// Harvest + distribute che restituisce l'esito (gli errori sono ammessi: es. niente da
/// raccogliere).
fn collect(g: &mut Grad, mint: Pubkey, accounts: &[Pubkey]) -> Result<Vec<String>, String> {
    use jar_tax_engine::{accounts as acc, instruction as ins};
    let h = ix_with_remaining(
        TAX,
        acc::Harvest {
            mint,
            token_program: TOKEN_2022,
        },
        ins::Harvest {},
        accounts
            .iter()
            .map(|a| AccountMeta::new(*a, false))
            .collect(),
    );
    let d = ix(
        TAX,
        acc::Distribute {
            mint,
            tax_state: tax_state_pda(&mint),
            withheld_authority: withheld_authority_pda(),
            engine_vault: engine_vault_pda(&mint),
            token_program: TOKEN_2022,
        },
        ins::Distribute {},
    );
    let c = g.e.creator.insecure_clone();
    send(&mut g.e.svm, &c, &[h, d], &[])
}

/// Vende token per WSOL sul pool Raydium del token graduato.
fn pool_sell(
    svm: &mut litesvm::LiteSVM,
    t: &Trader,
    mint: &Pubkey,
    amount: u64,
) -> Result<Vec<String>, String> {
    let p = pool_addrs(mint);
    let owner = t.kp.pubkey();
    let wsol = ata_of(&owner, &NATIVE_MINT, &TOKEN_CLASSIC);
    let create = Instruction {
        program_id: ATA_PROGRAM,
        accounts: vec![
            AccountMeta::new(owner, true),
            AccountMeta::new(wsol, false),
            AccountMeta::new_readonly(owner, false),
            AccountMeta::new_readonly(NATIVE_MINT, false),
            AccountMeta::new_readonly(jar_integration_tests::vault::SYSTEM, false),
            AccountMeta::new_readonly(TOKEN_CLASSIC, false),
        ],
        data: vec![1],
    };
    let in_vault = p.token_vault(mint);
    let out_vault = p.wsol_vault();
    let mut data = jar_tax_engine::cpmm::IX_SWAP_BASE_INPUT.to_vec();
    data.extend_from_slice(&amount.to_le_bytes());
    data.extend_from_slice(&0u64.to_le_bytes());
    let swap = Instruction {
        program_id: CPMM_PROGRAM,
        accounts: vec![
            AccountMeta::new_readonly(owner, true),
            AccountMeta::new_readonly(p.authority, false),
            AccountMeta::new_readonly(AMM_CONFIG, false),
            AccountMeta::new(p.state, false),
            AccountMeta::new(t.acc, false),
            AccountMeta::new(wsol, false),
            AccountMeta::new(in_vault, false),
            AccountMeta::new(out_vault, false),
            AccountMeta::new_readonly(TOKEN_2022, false),
            AccountMeta::new_readonly(TOKEN_CLASSIC, false),
            AccountMeta::new_readonly(*mint, false),
            AccountMeta::new_readonly(NATIVE_MINT, false),
            AccountMeta::new(p.observation, false),
        ],
        data,
    };
    let kp = t.kp.insecure_clone();
    send(svm, &kp, &[create, swap], &[])
}

fn cases() -> u32 {
    std::env::var("CAMPAIGN_CASES")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8)
}

proptest! {
    #![proptest_config(ProptestConfig {
        cases: cases(),
        max_shrink_iters: 64,
        failure_persistence: None,
        ..ProptestConfig::default()
    })]

    #[test]
    fn campagna_multi_programma(
        tax_x in 100u16..=1000,
        tax_j in 100u16..=1000,
        sniper in any::<bool>(),
        ops in proptest::collection::vec(op(), 40..120),
    ) {
        let mut w = World::new(tax_x, tax_j, sniper);
        w.check();
        for o in &ops {
            w.run(o);
        }
        if std::env::var("CAMPAIGN_STATS").is_ok() {
            eprintln!("{:?}", w.stats.ok);
        }
    }
}

/// Scenario guidato che attraversa l'intero ciclo di vita, per garantire che la campagna
/// copra graduation, auto-liquidità e buyback anche con pochi casi casuali.
#[test]
fn campagna_ciclo_completo() {
    let mut w = World::new(300, 200, false);
    let mut seq = vec![
        Op::Buy {
            u: 0,
            j: false,
            sol: 5 * SOL,
        },
        Op::Buy {
            u: 1,
            j: true,
            sol: 5 * SOL,
        },
        Op::Transfer {
            from: 0,
            to: 2,
            j: false,
            pct: 30,
        },
        Op::Sell {
            u: 1,
            j: true,
            pct: 50,
        },
        Op::Pause { tax: false },
        Op::Sell {
            u: 0,
            j: false,
            pct: 10,
        },
        Op::Buy {
            u: 3,
            j: false,
            sol: SOL,
        },
        Op::Warp { secs: 3600 },
        Op::Fill { j: false },
        Op::Fill { j: true },
        Op::Attack {
            kind: 2,
            u: 0,
            j: false,
        },
        Op::Graduate { j: false },
        Op::Graduate { j: true },
        Op::SetJar,
        Op::SetJar,
        Op::PoolSell {
            u: 0,
            j: false,
            pct: 20,
        },
        Op::PoolSell {
            u: 1,
            j: true,
            pct: 20,
        },
        Op::Collect { j: false },
        Op::Collect { j: true },
    ];
    for k in 0..7u8 {
        seq.push(Op::Attack {
            kind: k,
            u: 2,
            j: false,
        });
    }
    seq.extend([
        Op::Pause { tax: true },
        Op::AddLiquidity { j: false },
        Op::Buyback,
        Op::Warp { secs: 3600 },
    ]);
    for _ in 0..3 {
        seq.extend([
            Op::AddLiquidity { j: false },
            Op::AddLiquidity { j: true },
            Op::Buyback,
            Op::SolBuyback,
            Op::BurnJarShare,
            Op::Warp { secs: 16 * 60 },
        ]);
    }
    // Lock JAR e ricompense: lock, periodo, claim, attacchi, chiusure, ritiro.
    seq.extend([
        Op::Collect { j: false },
        Op::Collect { j: true },
        Op::LockJar {
            u: 2,
            j: false,
            pct: 50,
            days: 3,
        },
        Op::LockJar {
            u: 1,
            j: true,
            pct: 30,
            days: 1,
        },
        Op::WithdrawJar { k: 0 },
        Op::Warp { secs: DAY },
        Op::Publish { j: false },
        Op::Publish { j: true },
        Op::Claim { u: 0, j: false },
        Op::Warp { secs: DAY + 60 },
    ]);
    for u in 0..USERS {
        seq.extend([
            Op::Attack {
                kind: 8,
                u,
                j: false,
            },
            Op::Claim { u, j: false },
            Op::Claim { u, j: true },
        ]);
    }
    seq.extend([
        Op::Attack {
            kind: 7,
            u: 2,
            j: false,
        },
        Op::CloseReceipt { u: 0, j: false },
        Op::CloseEpoch { j: false },
        Op::WithdrawJar { k: 0 },
        Op::WithdrawJar { k: 1 },
        Op::Sweep { j: false },
        Op::Sweep { j: true },
    ]);
    for _ in 0..4 {
        seq.push(Op::Warp { secs: 8 * DAY });
    }
    seq.extend([
        Op::CloseEpoch { j: false },
        Op::CloseEpoch { j: true },
        Op::CloseReceipt { u: 0, j: false },
        Op::CloseReceipt { u: 1, j: true },
        Op::Publish { j: false },
    ]);
    w.check();
    for o in &seq {
        w.run(o);
    }
    eprintln!("{:?}", w.stats.ok);
    for k in [
        "buy",
        "sell",
        "fill",
        "graduate",
        "set_jar",
        "pool_sell",
        "collect",
        "add_liquidity",
        "buyback",
        "sol_buyback",
        "burn_jar_share",
        "attack_blocked",
        "lock_jar",
        "withdraw_jar",
        "sweep",
        "publish",
        "claim",
        "close_epoch",
        "close_receipt",
    ] {
        assert!(w.stats.ok.contains_key(k), "operazione mai riuscita: {k}");
    }
}
