//! Setup e chiamate di jar_vault per i test.

use anchor_lang::prelude::Pubkey;
use jar_vault::{accounts as acc, instruction as ins, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;

use crate::governance::{pause_pda, read, Gov};
use crate::tokens::*;
use crate::*;

pub const VAULT: Pubkey = jar_vault::ID;
pub const SYSTEM: Pubkey = anchor_lang::pubkey!("11111111111111111111111111111111");

pub fn authority_pda() -> Pubkey {
    Pubkey::find_program_address(&[VAULT_AUTHORITY_SEED], &VAULT).0
}
pub fn mint_vault_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[MINT_VAULT_SEED, mint.as_ref()], &VAULT).0
}
pub fn lock_vault_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[LOCK_VAULT_SEED, mint.as_ref()], &VAULT).0
}
pub fn position_pda(owner: &Pubkey, mint: &Pubkey, nonce: u64) -> Pubkey {
    Pubkey::find_program_address(
        &[
            LOCK_SEED,
            owner.as_ref(),
            mint.as_ref(),
            &nonce.to_le_bytes(),
        ],
        &VAULT,
    )
    .0
}
pub fn burn_stats_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[BURN_STATS_SEED, mint.as_ref()], &VAULT).0
}

/// Ambiente completo: governance reale + vault reale + un mint.
pub struct Env {
    pub svm: LiteSVM,
    pub gov: Gov,
    pub payer: Keypair,
    pub m: TestMint,
}

pub struct User {
    pub kp: Keypair,
    pub acc: Pubkey,
}

impl Env {
    pub fn new(opts: MintOpts) -> Env {
        let mut svm = LiteSVM::new();
        let gov = Gov::setup(&mut svm);
        let payer = funded(&mut svm);
        load_program(&mut svm, VAULT, "jar_vault.so", &payer.pubkey());
        let m = create_mint(&mut svm, &payer, opts);
        Env { svm, gov, payer, m }
    }

    /// Come `new`, con la custodia del mint già creata.
    pub fn ready(opts: MintOpts) -> Env {
        let mut e = Env::new(opts);
        e.init_mint_vault().unwrap();
        e
    }

    pub fn mint(&self) -> Pubkey {
        self.m.mint
    }

    pub fn init_mint_vault(&mut self) -> Result<Vec<String>, String> {
        self.init_mint_vault_for(self.m.mint, self.m.program)
    }

    pub fn init_mint_vault_for(
        &mut self,
        mint: Pubkey,
        program: Pubkey,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            acc::InitMintVault {
                payer: self.payer.pubkey(),
                mint,
                mint_vault: mint_vault_pda(&mint),
                vault_authority: authority_pda(),
                lock_vault: lock_vault_pda(&mint),
                token_program: program,
                system_program: SYSTEM,
            },
            ins::InitMintVault {},
        );
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    /// Nuovo utente con `amount` token sul proprio conto.
    pub fn user(&mut self, amount: u64) -> User {
        let kp = funded(&mut self.svm);
        let p = self.payer.insecure_clone();
        let acc = create_account(&mut self.svm, &p, &self.m, &kp.pubkey());
        if amount > 0 {
            mint_to(&mut self.svm, &p, &self.m, &acc, amount);
        }
        User { kp, acc }
    }

    pub fn lock_accounts(&self, owner: &Pubkey, source: &Pubkey, nonce: u64) -> acc::Lock {
        acc::Lock {
            owner: *owner,
            mint: self.m.mint,
            mint_vault: mint_vault_pda(&self.m.mint),
            lock_vault: lock_vault_pda(&self.m.mint),
            source: *source,
            position: position_pda(owner, &self.m.mint, nonce),
            pause: pause_pda(jar_common::constants::MODULE_VAULT),
            token_program: self.m.program,
            system_program: SYSTEM,
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn lock(
        &mut self,
        u: &User,
        nonce: u64,
        amount: u64,
        cliff_ts: i64,
        unlock_ts: i64,
        beneficiary: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            self.lock_accounts(&u.kp.pubkey(), &u.acc, nonce),
            ins::Lock {
                nonce,
                amount,
                cliff_ts,
                unlock_ts,
                beneficiary: *beneficiary,
            },
        );
        send(&mut self.svm, &u.kp, &[i], &[])
    }

    /// Lock semplice di `secs` secondi a favore di sé stesso.
    pub fn lock_for(
        &mut self,
        u: &User,
        nonce: u64,
        amount: u64,
        secs: i64,
    ) -> Result<Vec<String>, String> {
        let t = now(&self.svm) + secs;
        let b = u.kp.pubkey();
        self.lock(u, nonce, amount, t, t, &b)
    }

    pub fn withdraw_accounts(
        &self,
        beneficiary: &Pubkey,
        position: &Pubkey,
        destination: &Pubkey,
    ) -> acc::Withdraw {
        acc::Withdraw {
            beneficiary: *beneficiary,
            position: *position,
            mint: self.m.mint,
            mint_vault: mint_vault_pda(&self.m.mint),
            lock_vault: lock_vault_pda(&self.m.mint),
            vault_authority: authority_pda(),
            destination: *destination,
            token_program: self.m.program,
        }
    }

    pub fn withdraw(
        &mut self,
        signer: &Keypair,
        position: &Pubkey,
        destination: &Pubkey,
        amount: u64,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            self.withdraw_accounts(&signer.pubkey(), position, destination),
            ins::Withdraw { amount },
        );
        send(&mut self.svm, signer, &[i], &[])
    }

    pub fn close(&mut self, signer: &Keypair, position: &Pubkey) -> Result<Vec<String>, String> {
        let p: LockPosition = self.position(position);
        let i = ix(
            VAULT,
            acc::ClosePosition {
                signer: signer.pubkey(),
                owner: p.owner,
                position: *position,
                mint_vault: mint_vault_pda(&p.mint),
            },
            ins::ClosePosition {},
        );
        send(&mut self.svm, signer, &[i], &[])
    }

    pub fn init_burn_stats(&mut self) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            acc::InitBurnStats {
                payer: self.payer.pubkey(),
                mint: self.m.mint,
                burn_stats: burn_stats_pda(&self.m.mint),
                system_program: SYSTEM,
            },
            ins::InitBurnStats {},
        );
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    pub fn burn(
        &mut self,
        signer: &Keypair,
        source: &Pubkey,
        amount: u64,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            acc::Burn {
                owner: signer.pubkey(),
                mint: self.m.mint,
                source: *source,
                burn_stats: burn_stats_pda(&self.m.mint),
                token_program: self.m.program,
            },
            ins::Burn { amount },
        );
        send(&mut self.svm, signer, &[i], &[])
    }

    pub fn position(&self, addr: &Pubkey) -> LockPosition {
        read(&self.svm, addr)
    }

    pub fn mint_vault(&self) -> MintVault {
        read(&self.svm, &mint_vault_pda(&self.m.mint))
    }

    pub fn vault_balance(&self) -> u64 {
        balance(&self.svm, &lock_vault_pda(&self.m.mint))
    }

    /// I1: saldo del vault ≥ total_locked + jar_owed.
    pub fn assert_i1(&self) {
        let mv = self.mint_vault();
        assert!(
            self.vault_balance() >= mv.total_locked + mv.jar_owed,
            "I1 violata: saldo {} < total_locked {} + jar_owed {}",
            self.vault_balance(),
            mv.total_locked,
            mv.jar_owed
        );
    }
}
