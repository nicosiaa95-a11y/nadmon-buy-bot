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

/// Ambiente base: governance, factory e launchpad reali; `fee_receiver` già esistente.
pub fn base() -> (LiteSVM, Gov, Keypair) {
    let mut svm = LiteSVM::new();
    let gov = Gov::setup(&mut svm);
    svm.airdrop(&gov.fee_receiver.pubkey(), SOL).unwrap();
    let creator = funded(&mut svm);
    load_factory(&mut svm, &creator.pubkey());
    load_program(&mut svm, LAUNCHPAD, "jar_launchpad.so", &creator.pubkey());
    (svm, gov, creator)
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
