//! Campagna Trident 1 su `jar_vault` (F1-4).
//!
//! Ogni iterazione crea un mint Token-2022 (con transfer fee casuale), la custodia, quattro
//! utenti e l'account di pausa di jar_governance (scritto direttamente: il vault ne legge
//! solo i campi). Poi esegue una sequenza casuale di lock, ritiri, chiusure, burn, salti di
//! tempo e cambi di pausa, confrontando il programma con un modello di riferimento.
//!
//! Invarianti controllate dopo ogni transazione riuscita e alla fine dell'iterazione:
//! - I1  `saldo(lock_vault) ≥ total_locked == Σ (amount − withdrawn)` del modello;
//! - I2  un ritiro riuscito è firmato dal beneficiario e fa scendere il vault esattamente
//!       di `amount`; nessun'altra istruzione fa scendere il vault;
//! - I3  un ritiro riuscito non supera mai `vested − withdrawn`;
//! - I7  un ritiro valido riesce sempre, anche con la pausa attiva (liveness);
//! - T9  il lock accredita esattamente `amount − fee` (tassa Token-2022);
//! - un lock riuscito non avviene mai con la pausa attiva;
//! - BURN: l'offerta scende esattamente di `amount` e `BurnStats` torna col modello.

/// Come `assert!`, ma registra anche il motivo in `fuzz_failures.log` (in modalità parallela
/// Trident 0.12 non stampa il messaggio delle asserzioni fallite).
macro_rules! fail {
    ($($t:tt)*) => {{
        let msg = format!($($t)*);
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open("fuzz_failures.log") {
            use std::io::Write;
            let _ = writeln!(f, "{}:{}: {}", file!(), line!(), msg);
        }
        panic!("{}", msg)
    }};
}
macro_rules! check {
    ($c:expr) => { if !$c { fail!("{}", stringify!($c)) } };
    ($c:expr, $($t:tt)+) => { if !$c { fail!($($t)+) } };
}
macro_rules! check_eq {
    ($a:expr, $b:expr) => { check_eq!($a, $b, "") };
    ($a:expr, $b:expr, $($t:tt)+) => {{
        let (x, y) = (&$a, &$b);
        if x != y { fail!("{} ({:?} != {:?})", format!($($t)+), x, y) }
    }};
}

use fuzz_accounts::*;
use trident_fuzz::fuzzing::*;
mod fuzz_accounts;
mod types;
use types::jar_vault::*;
use types::{BurnStats, LockPosition, MintVault};

const DECIMALS: u8 = 6;
const TOKEN_2022: Pubkey = pubkey!("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ONE: u64 = 1_000_000;
const DAY: i64 = 86_400;
const USERS: usize = 4;
const START_BALANCE: u64 = 1_000_000 * ONE;
const GOVERNANCE: Pubkey = pubkey!("J4tZv7QuyP6LXC6Y3CkGu33BcoTyxnkBWnwUGUyAg9L4");
const PAUSE_DISCRIMINATOR: [u8; 8] = [21, 123, 173, 77, 60, 203, 197, 145];
const MAX_LOCK: i64 = 10 * 365 * DAY;

#[derive(Clone)]
struct Pos {
    addr: Pubkey,
    owner: usize,
    beneficiary: usize,
    amount: u64,
    withdrawn: u64,
    start: i64,
    cliff: i64,
    end: i64,
    closed: bool,
}

#[derive(Default)]
struct Model {
    ready: bool,
    mint: Pubkey,
    fee_bps: u16,
    max_fee: u64,
    users: Vec<Pubkey>,
    accounts: Vec<Pubkey>,
    mint_vault: Pubkey,
    lock_vault: Pubkey,
    authority: Pubkey,
    pause: Pubkey,
    pause_bump: u8,
    burn_stats: Pubkey,
    positions: Vec<Pos>,
    next_nonce: u64,
    burned: u64,
    burns: u64,
}

#[derive(FuzzTestMethods)]
struct FuzzTest {
    trident: Trident,
    fuzz_accounts: AccountAddresses,
    m: Model,
}

fn token_balance(t: &mut Trident, acc: &Pubkey) -> u64 {
    let a = t.get_account(acc);
    let d = a.data();
    u64::from_le_bytes(d[64..72].try_into().unwrap())
}

fn mint_supply(t: &mut Trident, mint: &Pubkey) -> u64 {
    let a = t.get_account(mint);
    u64::from_le_bytes(a.data()[36..44].try_into().unwrap())
}

fn vested(p: &Pos, now: i64) -> u64 {
    if now < p.cliff {
        return 0;
    }
    if now >= p.end {
        return p.amount;
    }
    ((p.amount as u128) * ((now - p.start) as u128) / ((p.end - p.start) as u128)) as u64
}

#[flow_executor]
impl FuzzTest {
    fn new() -> Self {
        Self {
            trident: Trident::default(),
            fuzz_accounts: AccountAddresses::default(),
            m: Model::default(),
        }
    }

    fn fee(&self, amount: u64) -> u64 {
        if self.m.fee_bps == 0 || amount == 0 {
            return 0;
        }
        let raw = (amount as u128 * self.m.fee_bps as u128).div_ceil(10_000) as u64;
        raw.min(self.m.max_fee)
    }

    fn now(&self) -> i64 {
        self.trident.get_current_timestamp()
    }

    fn set_pause(&mut self, paused_until: i64) {
        let mut data = PAUSE_DISCRIMINATOR.to_vec();
        data.push(0); // module = vault
        data.extend_from_slice(&paused_until.to_le_bytes());
        data.push(0); // consecutive
        data.push(self.m.pause_bump);
        let mut acc = AccountSharedData::new(10 * LAMPORTS_PER_SOL, data.len(), &GOVERNANCE);
        acc.set_data_from_slice(&data);
        let pause = self.m.pause;
        self.trident.set_account_custom(&pause, &acc);
    }

    fn paused(&mut self) -> bool {
        let a = self.trident.get_account(&self.m.pause);
        let until = i64::from_le_bytes(a.data()[9..17].try_into().unwrap());
        self.now() < until
    }

    #[init]
    fn start(&mut self) {
        self.m = Model::default();
        let payer = self.trident.payer().pubkey();
        let mint = self.fuzz_accounts.mint.insert(&mut self.trident, None);
        let mint_authority = self.fuzz_accounts.payer.insert(&mut self.trident, None);
        self.trident.airdrop(&mint_authority, 10 * LAMPORTS_PER_SOL);

        // Transfer fee casuale: spesso 0, a volte alta, a volte con tetto basso.
        let fee_bps: u16 = match self.trident.random_from_range(0..4u8) {
            0 => 0,
            1 => self.trident.random_from_range(1..100u16),
            2 => self.trident.random_from_range(100..1_001u16),
            _ => 10_000,
        };
        let max_fee: u64 = if self.trident.random_bool() {
            u64::MAX
        } else {
            self.trident.random_from_range(0..100 * ONE)
        };
        let ixs = self.trident.initialize_mint_2022(
            &payer,
            &mint,
            DECIMALS,
            &mint_authority,
            None,
            &[MintExtension::TransferFeeConfig {
                transfer_fee_config_authority: None,
                withdraw_withheld_authority: None,
                transfer_fee_basis_points: fee_bps,
                maximum_fee: max_fee,
            }],
        );
        check!(self.trident.process_transaction(&ixs, Some("setup_mint")).is_success());
        self.m.mint = mint;
        self.m.fee_bps = fee_bps;
        self.m.max_fee = max_fee;

        let pid = program_id();
        let (authority, _) = self.trident.find_program_address(&[b"vault_authority"], &pid);
        let (mint_vault, _) = self
            .trident
            .find_program_address(&[b"mint_vault", mint.as_ref()], &pid);
        let (lock_vault, _) = self
            .trident
            .find_program_address(&[b"lock_vault", mint.as_ref()], &pid);
        let (burn_stats, _) = self
            .trident
            .find_program_address(&[b"burn_stats", mint.as_ref()], &pid);
        let (pause, pause_bump) = self
            .trident
            .find_program_address(&[b"pause", &[0u8]], &GOVERNANCE);
        self.m.authority = authority;
        self.m.mint_vault = mint_vault;
        self.m.lock_vault = lock_vault;
        self.m.burn_stats = burn_stats;
        self.m.pause = pause;
        self.m.pause_bump = pause_bump;
        self.set_pause(0);

        let ix = InitMintVaultInstruction::data(InitMintVaultInstructionData::new())
            .accounts(InitMintVaultInstructionAccounts::new(
                payer,
                mint,
                mint_vault,
                authority,
                lock_vault,
                TOKEN_2022,
            ))
            .instruction();
        let r = self.trident.process_transaction(&[ix], Some("init_mint_vault"));
        check!(r.is_success(), "init_mint_vault: {}", r.logs());
        let ix = InitBurnStatsInstruction::data(InitBurnStatsInstructionData::new())
            .accounts(InitBurnStatsInstructionAccounts::new(payer, mint, burn_stats))
            .instruction();
        check!(self.trident.process_transaction(&[ix], Some("init_burn_stats")).is_success());

        for _ in 0..USERS {
            let u = self.fuzz_accounts.owner.insert(&mut self.trident, None);
            self.trident.airdrop(&u, 100 * LAMPORTS_PER_SOL);
            let acc = self.fuzz_accounts.source.insert(&mut self.trident, None);
            let mut ixs = self.trident.initialize_token_account_2022(&payer, &acc, &mint, &u, &[]);
            ixs.push(self.trident.mint_to_2022(&acc, &mint, &mint_authority, START_BALANCE));
            check!(self.trident.process_transaction(&ixs, Some("setup_user")).is_success());
            self.m.users.push(u);
            self.m.accounts.push(acc);
        }
        self.m.ready = true;
    }

    /// Lock con parametri casuali, inclusi quelli non validi.
    #[flow]
    fn flow_lock(&mut self) {
        let ui = self.trident.random_from_range(0..USERS);
        let bi = if self.trident.random_bool() {
            ui
        } else {
            self.trident.random_from_range(0..USERS)
        };
        let now = self.now();
        let src = self.m.accounts[ui];
        let bal = token_balance(&mut self.trident, &src);
        let amount: u64 = match self.trident.random_from_range(0..10u8) {
            0 => 0,
            1 => bal.saturating_add(self.trident.random_from_range(1..1_000u64)),
            2 => self.trident.random_from_range(1..100u64),
            _ => self.trident.random_from_range(1..(bal / 4).max(2)),
        };
        let end = match self.trident.random_from_range(0..10u8) {
            0 => now - self.trident.random_from_range(0..DAY),
            1 => now + MAX_LOCK + self.trident.random_from_range(0..DAY),
            _ => now + self.trident.random_from_range(1..400 * DAY),
        };
        let cliff = match self.trident.random_from_range(0..6u8) {
            0 => end,
            1 => now - 1,
            2 => end + 1,
            _ => now + self.trident.random_from_range(0..(end - now).max(1) + 1),
        };
        let nonce = self.m.next_nonce;
        self.m.next_nonce += 1;
        let owner = self.m.users[ui];
        let (pos, _) = self.trident.find_program_address(
            &[b"lock", owner.as_ref(), self.m.mint.as_ref(), &nonce.to_le_bytes()],
            &program_id(),
        );
        let paused = self.paused();
        let vault_before = token_balance(&mut self.trident, &self.m.lock_vault.clone());
        let ix = LockInstruction::data(LockInstructionData::new(
            nonce,
            amount,
            cliff,
            end,
            self.m.users[bi],
        ))
        .accounts(LockInstructionAccounts::new(
            owner,
            self.m.mint,
            self.m.mint_vault,
            self.m.lock_vault,
            src,
            pos,
            self.m.pause,
            TOKEN_2022,
        ))
        .instruction();
        let res = self.trident.process_transaction(&[ix], Some("lock"));
        let valid_schedule =
            end > now && cliff >= now && cliff <= end && end - now <= MAX_LOCK;
        let expected_credit = amount.saturating_sub(self.fee(amount));
        if res.is_success() {
            check!(!paused, "lock riuscito con la pausa attiva");
            check!(valid_schedule, "lock riuscito con calendario non valido {now} {cliff} {end}");
            check!(amount > 0 && amount <= bal, "lock riuscito con importo non valido");
            let p: LockPosition = self.trident.get_account_with_type(&pos, 8).unwrap();
            let vault_after = token_balance(&mut self.trident, &self.m.lock_vault.clone());
            check_eq!(p.amount, expected_credit, "T9: credito diverso da amount − fee");
            check_eq!(vault_after - vault_before, expected_credit, "T9: vault");
            check_eq!(p.beneficiary, self.m.users[bi]);
            check_eq!((p.start_ts, p.cliff_ts, p.unlock_ts), (now, cliff, end));
            self.m.positions.push(Pos {
                addr: pos,
                owner: ui,
                beneficiary: bi,
                amount: expected_credit,
                withdrawn: 0,
                start: now,
                cliff,
                end,
                closed: false,
            });
        } else if !paused && valid_schedule && amount > 0 && amount <= bal && expected_credit > 0 {
            fail!("lock valido rifiutato: {}", res.logs());
        }
        self.check_global();
    }

    /// Ritiro con firmatario, importo e destinazione casuali.
    #[flow]
    fn flow_withdraw(&mut self) {
        if self.m.positions.is_empty() {
            return;
        }
        let pi = self.trident.random_from_range(0..self.m.positions.len());
        let p = self.m.positions[pi].clone();
        let signer_i = if self.trident.random_from_range(0..4u8) == 0 {
            self.trident.random_from_range(0..USERS)
        } else {
            p.beneficiary
        };
        let now = self.now();
        let avail = vested(&p, now) - p.withdrawn;
        let amount: u64 = match self.trident.random_from_range(0..6u8) {
            0 => 0,
            1 => avail + self.trident.random_from_range(1..1_000u64),
            2 => avail,
            _ => self.trident.random_from_range(0..avail.max(1) + 1),
        };
        let dest = match self.trident.random_from_range(0..10u8) {
            0 => self.m.lock_vault,
            _ => self.m.accounts[self.trident.random_from_range(0..USERS)],
        };
        let vault_before = token_balance(&mut self.trident, &self.m.lock_vault.clone());
        let dest_before = token_balance(&mut self.trident, &dest);
        let ix = WithdrawInstruction::data(WithdrawInstructionData::new(amount))
            .accounts(WithdrawInstructionAccounts::new(
                self.m.users[signer_i],
                p.addr,
                self.m.mint,
                self.m.mint_vault,
                self.m.lock_vault,
                self.m.authority,
                dest,
                TOKEN_2022,
            ))
            .instruction();
        let res = self.trident.process_transaction(&[ix], Some("withdraw"));
        let valid = !p.closed
            && signer_i == p.beneficiary
            && amount > 0
            && amount <= avail
            && dest != self.m.lock_vault;
        if res.is_success() {
            check!(valid, "I2/I3: ritiro non valido riuscito (signer {signer_i}, amount {amount}, avail {avail})");
            let vault_after = token_balance(&mut self.trident, &self.m.lock_vault.clone());
            let dest_after = token_balance(&mut self.trident, &dest);
            check_eq!(vault_before - vault_after, amount, "I2: uscita diversa da amount");
            check_eq!(dest_after - dest_before, amount - self.fee(amount), "destinazione");
            self.m.positions[pi].withdrawn += amount;
        } else {
            check!(!valid, "I7: ritiro valido rifiutato (pausa: {}): {}", self.paused(), res.logs());
        }
        self.check_global();
    }

    #[flow]
    fn flow_close(&mut self) {
        if self.m.positions.is_empty() {
            return;
        }
        let pi = self.trident.random_from_range(0..self.m.positions.len());
        let p = self.m.positions[pi].clone();
        let signer_i = self.trident.random_from_range(0..USERS);
        let ix = ClosePositionInstruction::data(ClosePositionInstructionData::new())
            .accounts(ClosePositionInstructionAccounts::new(
                self.m.users[signer_i],
                self.m.users[p.owner],
                p.addr,
                self.m.mint_vault,
            ))
            .instruction();
        let vault_before = token_balance(&mut self.trident, &self.m.lock_vault.clone());
        let res = self.trident.process_transaction(&[ix], Some("close_position"));
        let valid = !p.closed
            && p.withdrawn == p.amount
            && (signer_i == p.owner || signer_i == p.beneficiary);
        if res.is_success() {
            check!(valid, "chiusura non valida riuscita");
            self.m.positions[pi].closed = true;
        } else {
            check!(!valid, "chiusura valida rifiutata: {}", res.logs());
        }
        check_eq!(
            token_balance(&mut self.trident, &self.m.lock_vault.clone()),
            vault_before,
            "I2: close ha mosso token"
        );
        self.check_global();
    }

    /// Burn, anche tentando di bruciare dal vault o dal conto di un altro.
    #[flow]
    fn flow_burn(&mut self) {
        let ui = self.trident.random_from_range(0..USERS);
        let src = match self.trident.random_from_range(0..8u8) {
            0 => self.m.lock_vault,
            1 => self.m.accounts[self.trident.random_from_range(0..USERS)],
            _ => self.m.accounts[ui],
        };
        let bal = token_balance(&mut self.trident, &src);
        let amount = self.trident.random_from_range(0..(bal / 10).max(1) + 1);
        let supply_before = mint_supply(&mut self.trident, &self.m.mint.clone());
        let vault_before = token_balance(&mut self.trident, &self.m.lock_vault.clone());
        let ix = BurnInstruction::data(BurnInstructionData::new(amount))
            .accounts(BurnInstructionAccounts::new(
                self.m.users[ui],
                self.m.mint,
                src,
                self.m.burn_stats,
                TOKEN_2022,
            ))
            .instruction();
        let res = self.trident.process_transaction(&[ix], Some("burn"));
        let valid = src == self.m.accounts[ui] && amount > 0 && amount <= bal;
        if res.is_success() {
            check!(valid, "burn non valido riuscito");
            check_eq!(supply_before - mint_supply(&mut self.trident, &self.m.mint.clone()), amount);
            self.m.burned += amount;
            self.m.burns += 1;
        } else {
            check!(!valid, "burn valido rifiutato: {}", res.logs());
        }
        check_eq!(
            token_balance(&mut self.trident, &self.m.lock_vault.clone()),
            vault_before,
            "I2: burn ha toccato il vault"
        );
        let s: BurnStats = self.trident.get_account_with_type(&self.m.burn_stats.clone(), 8).unwrap();
        check_eq!((s.total_burned, s.burn_count), (self.m.burned, self.m.burns));
    }

    #[flow]
    fn flow_time(&mut self) {
        let secs = match self.trident.random_from_range(0..4u8) {
            0 => self.trident.random_from_range(1..3_600i64),
            1 => self.trident.random_from_range(1..10 * DAY),
            _ => self.trident.random_from_range(1..120 * DAY),
        };
        self.trident.forward_in_time(secs);
    }

    /// Simula una pausa dei guardian (attiva o scaduta).
    #[flow]
    fn flow_pause(&mut self) {
        let now = self.now();
        let until = if self.trident.random_bool() {
            now + self.trident.random_from_range(1..72 * 3_600i64)
        } else {
            0
        };
        self.set_pause(until);
    }

    fn check_global(&mut self) {
        let mv: MintVault = self
            .trident
            .get_account_with_type(&self.m.mint_vault.clone(), 8)
            .unwrap();
        let bal = token_balance(&mut self.trident, &self.m.lock_vault.clone());
        let sum: u64 = self.m.positions.iter().map(|p| p.amount - p.withdrawn).sum();
        let open = self.m.positions.iter().filter(|p| !p.closed).count() as u64;
        check!(
            bal >= mv.total_locked + mv.jar_owed,
            "I1: saldo {bal} < total_locked {} + jar_owed {}",
            mv.total_locked,
            mv.jar_owed
        );
        // Questa campagna non usa lock_jar: nessuna quota JAR può comparire.
        check_eq!(mv.jar_owed, 0, "jar_owed senza lock_jar");
        check_eq!(mv.total_locked, sum, "total_locked diverso dal modello");
        check_eq!(mv.open_positions, open, "open_positions diverso dal modello");
    }

    #[end]
    fn end(&mut self) {
        if !self.m.ready {
            return;
        }
        self.check_global();
        for p in self.m.positions.clone() {
            let onchain: Option<LockPosition> = self.trident.get_account_with_type(&p.addr, 8);
            match (p.closed, onchain) {
                (true, Some(_)) => {
                    let a = self.trident.get_account(&p.addr);
                    check_eq!(a.lamports(), 0, "posizione chiusa ancora viva");
                }
                (false, Some(x)) => {
                    check_eq!((x.amount, x.withdrawn), (p.amount, p.withdrawn));
                }
                (false, None) => fail!("posizione aperta scomparsa"),
                (true, None) => {}
            }
        }
    }
}

fn main() {
    FuzzTest::fuzz(10_000, 80);
}
