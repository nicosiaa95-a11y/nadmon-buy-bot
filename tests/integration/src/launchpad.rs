//! Setup e chiamate di jar_launchpad per i test: token reale della factory con l'intera
//! offerta consegnata alla curva, nella stessa transazione di `create_launch`.

use anchor_lang::prelude::Pubkey;
use jar_common::constants::MODULE_LAUNCHPAD;
use jar_common::curve::{LAUNCH_DECIMALS, LAUNCH_SUPPLY};
use jar_factory::CreateTokenArgs;
use jar_launchpad::{accounts as acc, instruction as ins, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;
use spl_token_2022_interface::instruction as t22;

use crate::factory::*;
use crate::governance::{config_pda, pause_pda, read, Gov};
use crate::tokens::*;
use crate::vault::SYSTEM;
use crate::*;

pub const LAUNCHPAD: Pubkey = jar_launchpad::ID;
pub const SOL: u64 = 1_000_000_000;

pub fn launch_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[LAUNCH_SEED, mint.as_ref()], &LAUNCHPAD).0
}
pub fn launch_signer_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[SIGNER_SEED, mint.as_ref()], &LAUNCHPAD).0
}
pub fn curve_vault(mint: &Pubkey) -> Pubkey {
    ata(&launch_signer_pda(mint), mint)
}

/// Parametri validi per un lancio (offerta e decimali fissi del launchpad).
pub fn launch_args(tax_bps: u16) -> CreateTokenArgs {
    let mut a = default_args();
    a.supply = LAUNCH_SUPPLY;
    a.decimals = LAUNCH_DECIMALS;
    a.tax_bps = tax_bps;
    a
}

pub struct Lp {
    pub svm: LiteSVM,
    pub gov: Gov,
    pub creator: Keypair,
    pub mint: Pubkey,
}

pub struct Trader {
    pub kp: Keypair,
    pub acc: Pubkey,
}

pub fn create_launch_ix(creator: &Pubkey, mint: &Pubkey) -> Instruction {
    ix(
        LAUNCHPAD,
        acc::CreateLaunch {
            creator: *creator,
            mint: *mint,
            record: record_pda(mint),
            launch: launch_pda(mint),
            launch_signer: launch_signer_pda(mint),
            curve_vault: curve_vault(mint),
            pause: pause_pda(MODULE_LAUNCHPAD),
            token_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
        },
        ins::CreateLaunch {},
    )
}

/// Tesoro SOL del buyback JAR (PDA di sistema di jar_tax_engine, ADR 0011).
pub fn sol_treasury_pda() -> Pubkey {
    Pubkey::find_program_address(&[SOL_TREASURY_SEED], &crate::tax::TAX).0
}

/// Contatori del buyback con i SOL.
pub fn sol_buyback_pda() -> Pubkey {
    Pubkey::find_program_address(&[jar_tax_engine::state::SOL_BUYBACK_SEED], &crate::tax::TAX).0
}

/// Crea il tesoro del buyback (permissionless, una volta).
pub fn init_sol_buyback(svm: &mut LiteSVM, payer: &Keypair) {
    let i = ix(
        crate::tax::TAX,
        jar_tax_engine::accounts::InitSolBuyback {
            payer: payer.pubkey(),
            sol_buyback: sol_buyback_pda(),
            sol_treasury: sol_treasury_pda(),
            system_program: SYSTEM,
        },
        jar_tax_engine::instruction::InitSolBuyback {},
    );
    send(svm, payer, &[i], &[]).unwrap();
}

/// Ambiente base: governance, factory, launchpad e tax engine reali (con il tesoro del
/// buyback); `fee_receiver` già esistente.
pub fn base() -> (LiteSVM, Gov, Keypair) {
    let mut svm = LiteSVM::new();
    let gov = Gov::setup(&mut svm);
    svm.airdrop(&gov.fee_receiver.pubkey(), SOL).unwrap();
    let creator = funded(&mut svm);
    load_factory(&mut svm, &creator.pubkey());
    load_program(&mut svm, LAUNCHPAD, "jar_launchpad.so", &creator.pubkey());
    load_program(
        &mut svm,
        crate::tax::TAX,
        "jar_tax_engine.so",
        &creator.pubkey(),
    );
    init_sol_buyback(&mut svm, &creator);
    (svm, gov, creator)
}

/// Salta oltre la finestra anti-sniper (30 minuti dall'apertura).
pub fn after_sniper_window(svm: &mut LiteSVM) {
    warp(svm, jar_common::curve::SNIPER_WINDOW_SECS);
}

/// Crea token + lancio in una sola transazione.
pub fn create_with_launch(
    svm: &mut LiteSVM,
    creator: &Keypair,
    args: CreateTokenArgs,
) -> Result<Pubkey, String> {
    let mint = Keypair::new();
    let m = mint.pubkey();
    let signer = launch_signer_pda(&m);
    let ixs = [
        compute_budget(400_000),
        create_token_ix(&creator.pubkey(), &m, &signer, args),
        create_launch_ix(&creator.pubkey(), &m),
    ];
    send(svm, creator, &ixs, &[&mint]).map(|_| m)
}

pub fn lp(tax_bps: u16) -> Lp {
    let (mut svm, gov, creator) = base();
    let mint = create_with_launch(&mut svm, &creator, launch_args(tax_bps)).unwrap();
    after_sniper_window(&mut svm);
    Lp {
        svm,
        gov,
        creator,
        mint,
    }
}

impl Lp {
    pub fn test_mint(&self) -> TestMint {
        TestMint {
            mint: self.mint,
            program: TOKEN_2022,
            authority: Keypair::new(),
        }
    }

    pub fn launch(&self) -> Launch {
        read(&self.svm, &launch_pda(&self.mint))
    }

    pub fn lamports(&self, a: &Pubkey) -> u64 {
        self.svm.get_account(a).map(|x| x.lamports).unwrap_or(0)
    }

    pub fn fee_receiver(&self) -> Pubkey {
        self.gov.fee_receiver.pubkey()
    }

    pub fn trader(&mut self, sol: u64) -> Trader {
        let kp = Keypair::new();
        self.svm.airdrop(&kp.pubkey(), sol).unwrap();
        let p = self.creator.insecure_clone();
        let m = self.test_mint();
        let acc = create_account(&mut self.svm, &p, &m, &kp.pubkey());
        Trader { kp, acc }
    }

    pub fn buy_ix(
        &self,
        buyer: &Pubkey,
        dest: &Pubkey,
        fee_receiver: &Pubkey,
        sol_in: u64,
        min_out: u64,
    ) -> Instruction {
        ix(
            LAUNCHPAD,
            acc::Buy {
                buyer: *buyer,
                launch: launch_pda(&self.mint),
                mint: self.mint,
                launch_signer: launch_signer_pda(&self.mint),
                curve_vault: curve_vault(&self.mint),
                destination: *dest,
                config: config_pda(),
                fee_receiver: *fee_receiver,
                buyback_treasury: sol_treasury_pda(),
                pause: pause_pda(MODULE_LAUNCHPAD),
                token_program: TOKEN_2022,
                system_program: SYSTEM,
            },
            ins::Buy {
                sol_in,
                min_tokens_out: min_out,
            },
        )
    }

    pub fn sell_ix(
        &self,
        seller: &Pubkey,
        source: &Pubkey,
        fee_receiver: &Pubkey,
        tokens_in: u64,
        min_out: u64,
    ) -> Instruction {
        ix(
            LAUNCHPAD,
            acc::Sell {
                seller: *seller,
                launch: launch_pda(&self.mint),
                mint: self.mint,
                launch_signer: launch_signer_pda(&self.mint),
                curve_vault: curve_vault(&self.mint),
                source: *source,
                config: config_pda(),
                fee_receiver: *fee_receiver,
                buyback_treasury: sol_treasury_pda(),
                token_program: TOKEN_2022,
                system_program: SYSTEM,
            },
            ins::Sell {
                tokens_in,
                min_sol_out: min_out,
            },
        )
    }

    pub fn buy(&mut self, t: &Trader, sol_in: u64, min_out: u64) -> Result<Vec<String>, String> {
        let i = self.buy_ix(
            &t.kp.pubkey(),
            &t.acc,
            &self.fee_receiver(),
            sol_in,
            min_out,
        );
        send(&mut self.svm, &t.kp, &[i], &[])
    }

    pub fn sell(&mut self, t: &Trader, tokens: u64, min_out: u64) -> Result<Vec<String>, String> {
        let i = self.sell_ix(
            &t.kp.pubkey(),
            &t.acc,
            &self.fee_receiver(),
            tokens,
            min_out,
        );
        send(&mut self.svm, &t.kp, &[i], &[])
    }

    /// Trasferimento ordinario tra utenti (paga la tassa del token).
    pub fn transfer(
        &mut self,
        from: &Trader,
        to: &Pubkey,
        amount: u64,
    ) -> Result<Vec<String>, String> {
        let i = t22::transfer_checked(
            &TOKEN_2022,
            &from.acc,
            &self.mint,
            to,
            &from.kp.pubkey(),
            &[],
            amount,
            LAUNCH_DECIMALS,
        )
        .unwrap();
        send(&mut self.svm, &from.kp, &[i], &[])
    }

    /// I10 osservata dall'esterno.
    pub fn assert_custody(&self) {
        let l = self.launch();
        let rent = self.svm.minimum_balance_for_rent_exemption(0);
        assert!(self.lamports(&launch_signer_pda(&self.mint)) >= rent + l.real_sol);
        assert!(
            balance(&self.svm, &curve_vault(&self.mint))
                >= l.real_token + jar_common::curve::LP_TOKENS
        );
    }
}

// ---------------------------------------------------------------------------------------
// Graduation su Raydium CPMM (programma reale di devnet, fixture della Fase 0).

use jar_launchpad::raydium::{self as ray, AMM_CONFIG, CPMM_PROGRAM, CREATE_POOL_FEE, NATIVE_MINT};

pub const TOKEN_CLASSIC: Pubkey =
    anchor_lang::pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
pub const RENT_SYSVAR: Pubkey = anchor_lang::pubkey!("SysvarRent111111111111111111111111111111111");
const FIXTURES: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../spikes/fixtures/raydium-cpmm-devnet"
);

pub fn ata_of(owner: &Pubkey, mint: &Pubkey, program: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[owner.as_ref(), program.as_ref(), mint.as_ref()],
        &ATA_PROGRAM,
    )
    .0
}

fn load_fixture(svm: &mut LiteSVM, addr: &Pubkey) {
    use base64::Engine;
    let v: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{FIXTURES}/{addr}.json")).unwrap())
            .unwrap();
    let a = &v["account"];
    let data = base64::engine::general_purpose::STANDARD
        .decode(a["data"][0].as_str().unwrap())
        .unwrap();
    svm.set_account(
        *addr,
        solana_account::Account {
            lamports: a["lamports"].as_u64().unwrap(),
            data,
            owner: a["owner"].as_str().unwrap().parse().unwrap(),
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
}

/// Carica Raydium CPMM, la sua configurazione e il mint WSOL.
pub fn load_raydium(svm: &mut LiteSVM) {
    svm.add_program_from_file(CPMM_PROGRAM, format!("{FIXTURES}/cpmm.so"))
        .unwrap();
    load_fixture(svm, &AMM_CONFIG);
    load_fixture(svm, &CREATE_POOL_FEE);
    if svm.get_account(&NATIVE_MINT).is_none() {
        let mut data = vec![0u8; 82];
        data[44] = 9; // decimali
        data[45] = 1; // inizializzato
        svm.set_account(
            NATIVE_MINT,
            solana_account::Account {
                lamports: svm.minimum_balance_for_rent_exemption(82),
                data,
                owner: TOKEN_CLASSIC,
                executable: false,
                rent_epoch: 0,
            },
        )
        .unwrap();
    }
}

pub struct PoolAddrs {
    pub state: Pubkey,
    pub authority: Pubkey,
    pub lp_mint: Pubkey,
    pub creator_lp: Pubkey,
    pub mint0: Pubkey,
    pub mint1: Pubkey,
    pub vault0: Pubkey,
    pub vault1: Pubkey,
    pub observation: Pubkey,
    pub wsol_account: Pubkey,
}

impl PoolAddrs {
    pub fn token_vault(&self, mint: &Pubkey) -> Pubkey {
        if *mint == self.mint0 {
            self.vault0
        } else {
            self.vault1
        }
    }
    pub fn wsol_vault(&self) -> Pubkey {
        self.token_vault(&NATIVE_MINT)
    }
}

pub fn pool_addrs(mint: &Pubkey) -> PoolAddrs {
    let state = Pubkey::find_program_address(&[POOL_SEED, mint.as_ref()], &LAUNCHPAD).0;
    let signer = launch_signer_pda(mint);
    let lp_mint = ray::pda(&[ray::LP_MINT_SEED, state.as_ref()]);
    let (mint0, mint1) = if NATIVE_MINT < *mint {
        (NATIVE_MINT, *mint)
    } else {
        (*mint, NATIVE_MINT)
    };
    PoolAddrs {
        state,
        authority: ray::pda(&[ray::AUTH_SEED]),
        lp_mint,
        creator_lp: ata_of(&signer, &lp_mint, &TOKEN_CLASSIC),
        mint0,
        mint1,
        vault0: ray::pda(&[ray::POOL_VAULT_SEED, state.as_ref(), mint0.as_ref()]),
        vault1: ray::pda(&[ray::POOL_VAULT_SEED, state.as_ref(), mint1.as_ref()]),
        observation: ray::pda(&[ray::OBSERVATION_SEED, state.as_ref()]),
        wsol_account: ata_of(&signer, &NATIVE_MINT, &TOKEN_CLASSIC),
    }
}

impl Lp {
    pub fn graduate_accounts(&self, caller: &Pubkey) -> acc::Graduate {
        let p = pool_addrs(&self.mint);
        acc::Graduate {
            caller: *caller,
            launch: launch_pda(&self.mint),
            mint: self.mint,
            launch_signer: launch_signer_pda(&self.mint),
            curve_vault: curve_vault(&self.mint),
            config: config_pda(),
            fee_receiver: self.fee_receiver(),
            buyback_treasury: sol_treasury_pda(),
            wsol_mint: NATIVE_MINT,
            wsol_account: p.wsol_account,
            cpmm_program: CPMM_PROGRAM,
            amm_config: AMM_CONFIG,
            cpmm_authority: p.authority,
            pool_state: p.state,
            lp_mint: p.lp_mint,
            creator_lp: p.creator_lp,
            token_0_vault: p.vault0,
            token_1_vault: p.vault1,
            create_pool_fee: CREATE_POOL_FEE,
            observation: p.observation,
            token_program: TOKEN_CLASSIC,
            token_2022_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
            rent: RENT_SYSVAR,
        }
    }

    pub fn graduate_with(
        &mut self,
        caller: &Keypair,
        a: acc::Graduate,
    ) -> Result<Vec<String>, String> {
        let i = ix(LAUNCHPAD, a, ins::Graduate {});
        send(&mut self.svm, caller, &[compute_budget(1_400_000), i], &[])
    }

    pub fn graduate(&mut self, caller: &Keypair) -> Result<Vec<String>, String> {
        let a = self.graduate_accounts(&caller.pubkey());
        self.graduate_with(caller, a)
    }

    /// Compra tutti i token rimasti sulla curva.
    pub fn fill_curve(&mut self) -> Trader {
        let whale = self.trader(200 * SOL);
        self.buy(&whale, 150 * SOL, 0).unwrap();
        assert_eq!(self.launch().status, STATUS_COMPLETE);
        whale
    }
}

/// Lancio con Raydium caricato.
pub fn lp_ray(tax_bps: u16) -> Lp {
    let mut e = lp(tax_bps);
    load_raydium(&mut e.svm);
    e
}
