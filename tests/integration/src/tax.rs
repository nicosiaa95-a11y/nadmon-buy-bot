//! Setup e chiamate di jar_tax_engine (e della modalità JAR di jar_vault) per i test.

use anchor_lang::prelude::Pubkey;
use jar_factory::CreateTokenArgs;
use jar_tax_engine::{accounts as acc, instruction as ins, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;
use spl_token_2022_interface::instruction as t22;

use crate::factory::*;
use crate::governance::{pause_pda, read, Gov};
use crate::tokens::*;
use crate::vault::*;
use crate::*;

pub const TAX: Pubkey = jar_tax_engine::ID;

pub fn withheld_authority_pda() -> Pubkey {
    Pubkey::find_program_address(&[WITHHELD_AUTHORITY_SEED], &TAX).0
}
pub fn tax_state_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[TAX_STATE_SEED, mint.as_ref()], &TAX).0
}
pub fn engine_vault_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[ENGINE_VAULT_SEED, mint.as_ref()], &TAX).0
}

/// Ambiente con governance, vault, factory e tax engine reali e un token della factory
/// (creatore e destinatario dell'offerta: `payer`). Custodia e contabilità già create.
pub fn jar_env(args: CreateTokenArgs) -> Env {
    let mut svm = LiteSVM::new();
    let gov = Gov::setup(&mut svm);
    let payer = funded(&mut svm);
    load_factory(&mut svm, &payer.pubkey());
    load_program(&mut svm, VAULT, "jar_vault.so", &payer.pubkey());
    load_program(&mut svm, TAX, "jar_tax_engine.so", &payer.pubkey());
    let mint = create_token(&mut svm, &payer, &payer.pubkey(), args).unwrap();
    let m = TestMint {
        mint: mint.pubkey(),
        program: TOKEN_2022,
        authority: Keypair::new(),
    };
    let mut e = Env { svm, gov, payer, m };
    e.init_mint_vault().unwrap();
    e.init_tax_state().unwrap();
    e
}

impl Env {
    pub fn creator_ata(&self) -> Pubkey {
        ata(&self.payer.pubkey(), &self.m.mint)
    }

    pub fn init_tax_state(&mut self) -> Result<Vec<String>, String> {
        let mint = self.m.mint;
        let i = ix(
            TAX,
            acc::InitTaxState {
                payer: self.payer.pubkey(),
                mint,
                record: record_pda(&mint),
                withheld_authority: withheld_authority_pda(),
                tax_state: tax_state_pda(&mint),
                engine_vault: engine_vault_pda(&mint),
                token_program: TOKEN_2022,
                system_program: SYSTEM,
            },
            ins::InitTaxState {},
        );
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    /// Trasferimento ordinario (paga la tassa).
    pub fn transfer(&mut self, signer: &Keypair, from: &Pubkey, to: &Pubkey, amount: u64) {
        let i = t22::transfer_checked(
            &TOKEN_2022,
            from,
            &self.m.mint,
            to,
            &signer.pubkey(),
            &[],
            amount,
            DECIMALS,
        )
        .unwrap();
        send(&mut self.svm, signer, &[i], &[]).unwrap();
    }

    /// Nuovo utente con `amount` token ricevuti (netti) dal creatore.
    pub fn jar_user(&mut self, gross: u64) -> User {
        let kp = funded(&mut self.svm);
        let p = self.payer.insecure_clone();
        let acc = create_account(&mut self.svm, &p, &self.m, &kp.pubkey());
        if gross > 0 {
            let from = self.creator_ata();
            self.transfer(&p, &from, &acc, gross);
        }
        User { kp, acc }
    }

    pub fn harvest(&mut self, accounts: &[Pubkey]) -> Result<Vec<String>, String> {
        let i = ix_with_remaining(
            TAX,
            acc::Harvest {
                mint: self.m.mint,
                token_program: TOKEN_2022,
            },
            ins::Harvest {},
            accounts
                .iter()
                .map(|a| AccountMeta::new(*a, false))
                .collect(),
        );
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    pub fn distribute(&mut self) -> Result<Vec<String>, String> {
        let mint = self.m.mint;
        let i = ix(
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
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    pub fn claim_creator(
        &mut self,
        signer: &Keypair,
        destination: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let mint = self.m.mint;
        let i = ix(
            TAX,
            acc::ClaimCreator {
                creator: signer.pubkey(),
                mint,
                tax_state: tax_state_pda(&mint),
                withheld_authority: withheld_authority_pda(),
                engine_vault: engine_vault_pda(&mint),
                destination: *destination,
                token_program: TOKEN_2022,
            },
            ins::ClaimCreator {},
        );
        send(&mut self.svm, signer, &[i], &[])
    }

    pub fn tax_state(&self) -> TaxState {
        read(&self.svm, &tax_state_pda(&self.m.mint))
    }

    pub fn engine_balance(&self) -> u64 {
        balance(&self.svm, &engine_vault_pda(&self.m.mint))
    }

    /// Invariante di solvibilità del Tax Engine: saldo ≥ Σ secchi.
    pub fn assert_solvent(&self) {
        let t = self.tax_state();
        assert!(
            self.engine_balance() >= t.buckets().unwrap(),
            "Tax Engine insolvente: saldo {} < secchi {}",
            self.engine_balance(),
            t.buckets().unwrap()
        );
    }

    pub fn lock_jar_accounts(
        &self,
        owner: &Pubkey,
        source: &Pubkey,
        nonce: u64,
    ) -> jar_vault::accounts::LockJar {
        lock_jar_accounts(&self.m.mint, owner, source, nonce)
    }

    pub fn lock_jar(
        &mut self,
        u: &User,
        nonce: u64,
        amount: u64,
        secs: i64,
    ) -> Result<Vec<String>, String> {
        let t = now(&self.svm) + secs;
        let i = ix(
            VAULT,
            self.lock_jar_accounts(&u.kp.pubkey(), &u.acc, nonce),
            jar_vault::instruction::LockJar {
                nonce,
                amount,
                cliff_ts: t,
                unlock_ts: t,
                beneficiary: u.kp.pubkey(),
            },
        );
        send(&mut self.svm, &u.kp, &[compute_budget(400_000), i], &[])
    }

    pub fn withdraw_jar_accounts(
        &self,
        beneficiary: &Pubkey,
        position: &Pubkey,
        destination: &Pubkey,
    ) -> jar_vault::accounts::WithdrawJar {
        withdraw_jar_accounts(&self.m.mint, beneficiary, position, destination)
    }

    pub fn withdraw_jar(
        &mut self,
        signer: &Keypair,
        position: &Pubkey,
        destination: &Pubkey,
        amount: u64,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            VAULT,
            self.withdraw_jar_accounts(&signer.pubkey(), position, destination),
            jar_vault::instruction::WithdrawJar { amount },
        );
        send(&mut self.svm, signer, &[compute_budget(400_000), i], &[])
    }

    pub fn sweep_jar_owed(&mut self) -> Result<Vec<String>, String> {
        let mint = self.m.mint;
        let i = ix(
            VAULT,
            jar_vault::accounts::SweepJarOwed {
                mint,
                mint_vault: mint_vault_pda(&mint),
                lock_vault: lock_vault_pda(&mint),
                vault_authority: authority_pda(),
                tax_state: tax_state_pda(&mint),
                withheld_authority: withheld_authority_pda(),
                engine_vault: engine_vault_pda(&mint),
                tax_engine_program: TAX,
                token_program: TOKEN_2022,
            },
            jar_vault::instruction::SweepJarOwed {},
        );
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[compute_budget(400_000), i], &[])
    }
}

/// Account di `lock_jar` per un token qualsiasi.
pub fn lock_jar_accounts(
    mint: &Pubkey,
    owner: &Pubkey,
    source: &Pubkey,
    nonce: u64,
) -> jar_vault::accounts::LockJar {
    let mint = *mint;
    jar_vault::accounts::LockJar {
        owner: *owner,
        mint,
        mint_vault: mint_vault_pda(&mint),
        lock_vault: lock_vault_pda(&mint),
        source: *source,
        position: position_pda(owner, &mint, nonce),
        pause: pause_pda(jar_common::constants::MODULE_VAULT),
        vault_authority: authority_pda(),
        tax_state: tax_state_pda(&mint),
        withheld_authority: withheld_authority_pda(),
        tax_engine_program: TAX,
        token_program: TOKEN_2022,
        system_program: SYSTEM,
    }
}

/// Account di `withdraw_jar` per un token qualsiasi.
pub fn withdraw_jar_accounts(
    mint: &Pubkey,
    beneficiary: &Pubkey,
    position: &Pubkey,
    destination: &Pubkey,
) -> jar_vault::accounts::WithdrawJar {
    let mint = *mint;
    jar_vault::accounts::WithdrawJar {
        beneficiary: *beneficiary,
        position: *position,
        mint,
        mint_vault: mint_vault_pda(&mint),
        lock_vault: lock_vault_pda(&mint),
        vault_authority: authority_pda(),
        destination: *destination,
        tax_state: tax_state_pda(&mint),
        withheld_authority: withheld_authority_pda(),
        tax_engine_program: TAX,
        token_program: TOKEN_2022,
    }
}

/// `publish_reward_epoch` per un token qualsiasi.
pub fn publish_ix(
    publisher: &Pubkey,
    mint: &Pubkey,
    epoch: u64,
    root: [u8; 32],
    period_end_ts: i64,
    total: u64,
) -> Instruction {
    ix(
        TAX,
        acc::PublishRewardEpoch {
            publisher: *publisher,
            config: crate::governance::config_pda(),
            tax_state: tax_state_pda(mint),
            engine_vault: engine_vault_pda(mint),
            epoch: epoch_pda(mint, epoch),
            system_program: SYSTEM,
        },
        ins::PublishRewardEpoch {
            args: jar_tax_engine::PublishEpochArgs {
                epoch,
                root,
                data_hash: [7; 32],
                period_end_ts,
                total,
            },
        },
    )
}

/// `claim_reward` per un token qualsiasi.
#[allow(clippy::too_many_arguments)]
pub fn claim_ix(
    claimant: &Pubkey,
    mint: &Pubkey,
    epoch: u64,
    index: u64,
    amount: u64,
    proof: Vec<[u8; 32]>,
    destination: &Pubkey,
) -> Instruction {
    let mint = *mint;
    let ep = epoch_pda(&mint, epoch);
    ix(
        TAX,
        acc::ClaimReward {
            claimant: *claimant,
            mint,
            tax_state: tax_state_pda(&mint),
            epoch: ep,
            receipt: receipt_pda(&ep, index),
            withheld_authority: withheld_authority_pda(),
            engine_vault: engine_vault_pda(&mint),
            destination: *destination,
            token_program: TOKEN_2022,
            system_program: SYSTEM,
        },
        ins::ClaimReward {
            index,
            amount,
            proof,
        },
    )
}

/// `close_reward_epoch` per un token qualsiasi.
pub fn close_epoch_ix(mint: &Pubkey, epoch: u64) -> Instruction {
    ix(
        TAX,
        acc::CloseRewardEpoch {
            tax_state: tax_state_pda(mint),
            epoch: epoch_pda(mint, epoch),
        },
        ins::CloseRewardEpoch {},
    )
}

/// `close_claim_receipt` per un token qualsiasi (M2-04).
pub fn close_receipt_ix(mint: &Pubkey, epoch: u64, index: u64, claimant: &Pubkey) -> Instruction {
    let ep = epoch_pda(mint, epoch);
    ix(
        TAX,
        acc::CloseClaimReceipt {
            epoch: ep,
            receipt: receipt_pda(&ep, index),
            claimant: *claimant,
        },
        ins::CloseClaimReceipt {},
    )
}

// ----- Ricompense a snapshot (ADR 0008) -----

pub fn epoch_pda(mint: &Pubkey, epoch: u64) -> Pubkey {
    Pubkey::find_program_address(
        &[REWARD_EPOCH_SEED, mint.as_ref(), &epoch.to_le_bytes()],
        &TAX,
    )
    .0
}
pub fn receipt_pda(epoch: &Pubkey, index: u64) -> Pubkey {
    Pubkey::find_program_address(&[CLAIM_SEED, epoch.as_ref(), &index.to_le_bytes()], &TAX).0
}

/// Calcola con il tool reale `jar-snapshot` le quote di un periodo in cui i wallet hanno
/// avuto saldi costanti.
pub fn snapshot(
    mint: &Pubkey,
    epoch: u64,
    start: i64,
    end: i64,
    total: u64,
    balances: &[(Pubkey, u64)],
) -> jar_snapshot::Output {
    let input = jar_snapshot::Input {
        mint: mint.to_string(),
        epoch,
        period_start: start,
        period_end: end,
        total,
        excluded_wallets: vec![],
        holders: balances
            .iter()
            .map(|(w, b)| jar_snapshot::HolderInput {
                wallet: w.to_string(),
                balance: jar_snapshot::Timeline {
                    initial: *b,
                    changes: vec![],
                },
            })
            .collect(),
        locks: vec![],
        lock_check: None,
    };
    let raw = serde_json::to_vec(&input).unwrap();
    jar_snapshot::compute(&input, &raw).unwrap()
}

pub fn hex32(s: &str) -> [u8; 32] {
    jar_snapshot::parse_hex32(s).unwrap()
}

impl Env {
    pub fn publish(
        &mut self,
        publisher: &Keypair,
        epoch: u64,
        root: [u8; 32],
        period_end_ts: i64,
        total: u64,
    ) -> Result<Vec<String>, String> {
        let i = publish_ix(
            &publisher.pubkey(),
            &self.m.mint,
            epoch,
            root,
            period_end_ts,
            total,
        );
        send(&mut self.svm, publisher, &[i], &[])
    }

    pub fn publish_output(&mut self, out: &jar_snapshot::Output) -> Result<Vec<String>, String> {
        let p = self.gov.publisher.insecure_clone();
        self.publish(&p, out.epoch, hex32(&out.root), out.period_end, out.total)
    }

    pub fn cancel_epoch(
        &mut self,
        epoch: u64,
        signers: &[&Keypair],
    ) -> Result<Vec<String>, String> {
        let mint = self.m.mint;
        let i = ix_with_remaining(
            TAX,
            acc::CancelRewardEpoch {
                config: crate::governance::config_pda(),
                tax_state: tax_state_pda(&mint),
                epoch: epoch_pda(&mint, epoch),
            },
            ins::CancelRewardEpoch {},
            Gov::signer_metas(signers),
        );
        let payer = funded(&mut self.svm);
        send(&mut self.svm, &payer, &[i], signers)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn claim(
        &mut self,
        claimant: &Keypair,
        epoch: u64,
        index: u64,
        amount: u64,
        proof: Vec<[u8; 32]>,
        destination: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let i = claim_ix(
            &claimant.pubkey(),
            &self.m.mint,
            epoch,
            index,
            amount,
            proof,
            destination,
        );
        send(&mut self.svm, claimant, &[compute_budget(400_000), i], &[])
    }

    /// Claim della riga di `out` che appartiene a `claimant`.
    pub fn claim_row(
        &mut self,
        out: &jar_snapshot::Output,
        claimant: &Keypair,
        destination: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let c = out
            .claims
            .iter()
            .find(|c| c.wallet == claimant.pubkey().to_string())
            .expect("riga del wallet")
            .clone();
        let proof = c.proof.iter().map(|p| hex32(p)).collect();
        self.claim(claimant, out.epoch, c.index, c.amount, proof, destination)
    }

    pub fn close_epoch(&mut self, epoch: u64) -> Result<Vec<String>, String> {
        let i = close_epoch_ix(&self.m.mint, epoch);
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    /// M2-04: chiunque chiude la ricevuta di un periodo chiuso; la rent torna a chi l'ha pagata.
    pub fn close_receipt(
        &mut self,
        epoch: u64,
        index: u64,
        claimant: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let i = close_receipt_ix(&self.m.mint, epoch, index, claimant);
        let p = self.payer.insecure_clone();
        send(&mut self.svm, &p, &[i], &[])
    }

    pub fn reward_epoch(&self, epoch: u64) -> RewardEpoch {
        read(&self.svm, &epoch_pda(&self.m.mint, epoch))
    }
}
