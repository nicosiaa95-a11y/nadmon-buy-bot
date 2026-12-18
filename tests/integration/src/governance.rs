//! Setup e chiamate di jar_governance per i test.

use anchor_lang::prelude::{AccountMeta, Pubkey};
use jar_governance::{accounts as acc, instruction as ins, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;

use crate::*;

pub const GOV: Pubkey = jar_governance::ID;

pub struct Gov {
    pub deployer: Keypair,
    pub admin: Keypair,
    pub guardians: Vec<Keypair>,
    pub publisher: Keypair,
    pub fee_receiver: Keypair,
    pub threshold: u8,
    pub timelock: i64,
}

pub fn config_pda() -> Pubkey {
    Pubkey::find_program_address(&[CONFIG_SEED], &GOV).0
}
pub fn pause_pda(module: u8) -> Pubkey {
    Pubkey::find_program_address(&[PAUSE_SEED, &[module]], &GOV).0
}
pub fn change_pda(id: u64) -> Pubkey {
    Pubkey::find_program_address(&[CHANGE_SEED, &id.to_le_bytes()], &GOV).0
}
pub fn quote_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[QUOTE_ASSET_SEED, mint.as_ref()], &GOV).0
}

pub fn read<T: anchor_lang::AccountDeserialize>(svm: &LiteSVM, addr: &Pubkey) -> T {
    let a = svm.get_account(addr).expect("account inesistente");
    T::try_deserialize(&mut a.data.as_slice()).unwrap()
}

impl Gov {
    /// Carica jar_governance e lo inizializza con 3 guardian, soglia 2, timelock 48 h.
    pub fn setup(svm: &mut LiteSVM) -> Gov {
        let deployer = funded(svm);
        load_program(svm, GOV, "jar_governance.so", &deployer.pubkey());
        let g = Gov {
            admin: funded(svm),
            guardians: (0..3).map(|_| funded(svm)).collect(),
            publisher: funded(svm),
            fee_receiver: Keypair::new(),
            threshold: 2,
            timelock: 2 * DAY,
            deployer,
        };
        let ix = g.init_ix(
            &g.deployer.pubkey(),
            g.guardians.iter().map(|k| k.pubkey()).collect(),
            g.threshold,
            g.timelock,
        );
        send(svm, &g.deployer, &[ix], &[]).unwrap();
        g
    }

    pub fn init_ix(
        &self,
        authority: &Pubkey,
        guardians: Vec<Pubkey>,
        threshold: u8,
        timelock: i64,
    ) -> Instruction {
        ix(
            GOV,
            acc::Initialize {
                authority: *authority,
                program: GOV,
                program_data: program_data(&GOV),
                config: config_pda(),
                pause_vault: pause_pda(0),
                pause_launchpad: pause_pda(1),
                pause_tax: pause_pda(2),
                system_program: anchor_lang::system_program::ID,
            },
            ins::Initialize {
                admin: self.admin.pubkey(),
                guardians,
                threshold,
                timelock_secs: timelock,
                reward_publisher: self.publisher.pubkey(),
                fee_receiver: self.fee_receiver.pubkey(),
            },
        )
    }

    pub fn next_id(&self, svm: &LiteSVM) -> u64 {
        read::<Config>(svm, &config_pda()).next_change_id
    }

    /// Mette in coda; per `AddQuoteAsset` passa il conto del registro (M1-05).
    pub fn queue(&self, svm: &mut LiteSVM, by: &Keypair, change: Change) -> Result<u64, String> {
        let extra = match &change {
            Change::AddQuoteAsset { mint, .. } => {
                vec![AccountMeta::new_readonly(quote_pda(mint), false)]
            }
            _ => vec![],
        };
        self.queue_with(svm, by, change, extra)
    }

    pub fn queue_without_accounts(
        &self,
        svm: &mut LiteSVM,
        by: &Keypair,
        change: Change,
    ) -> Result<u64, String> {
        self.queue_with(svm, by, change, vec![])
    }

    fn queue_with(
        &self,
        svm: &mut LiteSVM,
        by: &Keypair,
        change: Change,
        extra: Vec<AccountMeta>,
    ) -> Result<u64, String> {
        let id = self.next_id(svm);
        let mut i = ix(
            GOV,
            acc::QueueChange {
                admin: by.pubkey(),
                config: config_pda(),
                pending: change_pda(id),
                system_program: anchor_lang::system_program::ID,
            },
            ins::QueueChange { change },
        );
        i.accounts.extend(extra);
        send(svm, by, &[i], &[]).map(|_| id)
    }

    pub fn execute(
        &self,
        svm: &mut LiteSVM,
        id: u64,
        pause_module: Option<u8>,
    ) -> Result<Vec<String>, String> {
        let i = ix(
            GOV,
            acc::ExecuteChange {
                config: config_pda(),
                pending: change_pda(id),
                rent_receiver: rent_payer(svm, id),
                pause: pause_module.map(pause_pda),
            },
            ins::ExecuteChange {},
        );
        let payer = funded(svm);
        send(svm, &payer, &[i], &[])
    }

    pub fn execute_add_quote(
        &self,
        svm: &mut LiteSVM,
        id: u64,
        mint: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let payer = funded(svm);
        let i = ix(
            GOV,
            acc::ExecuteAddQuoteAsset {
                payer: payer.pubkey(),
                config: config_pda(),
                pending: change_pda(id),
                rent_receiver: self.admin.pubkey(),
                mint: *mint,
                quote_asset: quote_pda(mint),
                system_program: anchor_lang::system_program::ID,
            },
            ins::ExecuteAddQuoteAsset {},
        );
        send(svm, &payer, &[i], &[])
    }

    pub fn execute_remove_quote(
        &self,
        svm: &mut LiteSVM,
        id: u64,
        mint: &Pubkey,
    ) -> Result<Vec<String>, String> {
        let payer = funded(svm);
        let i = ix(
            GOV,
            acc::ExecuteRemoveQuoteAsset {
                config: config_pda(),
                pending: change_pda(id),
                rent_receiver: self.admin.pubkey(),
                quote_asset: quote_pda(mint),
            },
            ins::ExecuteRemoveQuoteAsset {},
        );
        send(svm, &payer, &[i], &[])
    }

    pub fn signer_metas(signers: &[&Keypair]) -> Vec<AccountMeta> {
        signers
            .iter()
            .map(|k| AccountMeta::new_readonly(k.pubkey(), true))
            .collect()
    }

    pub fn veto(
        &self,
        svm: &mut LiteSVM,
        id: u64,
        signers: &[&Keypair],
    ) -> Result<Vec<String>, String> {
        let i = ix_with_remaining(
            GOV,
            acc::VetoChange {
                config: config_pda(),
                pending: change_pda(id),
                rent_receiver: self.admin.pubkey(),
            },
            ins::VetoChange {},
            Self::signer_metas(signers),
        );
        let payer = funded(svm);
        send(svm, &payer, &[i], signers)
    }

    pub fn pause(
        &self,
        svm: &mut LiteSVM,
        module: u8,
        duration: i64,
        signers: &[&Keypair],
    ) -> Result<Vec<String>, String> {
        let i = ix_with_remaining(
            GOV,
            acc::SetPause {
                config: config_pda(),
                pause: pause_pda(module),
            },
            ins::Pause { module, duration },
            Self::signer_metas(signers),
        );
        let payer = funded(svm);
        send(svm, &payer, &[i], signers)
    }

    pub fn unpause(
        &self,
        svm: &mut LiteSVM,
        module: u8,
        signer: &Keypair,
        others: &[&Keypair],
    ) -> Result<Vec<String>, String> {
        let i = ix_with_remaining(
            GOV,
            acc::Unpause {
                signer: signer.pubkey(),
                config: config_pda(),
                pause: pause_pda(module),
            },
            ins::Unpause { module },
            Self::signer_metas(others),
        );
        let mut all = vec![signer];
        all.extend_from_slice(others);
        let payer = funded(svm);
        send(svm, &payer, &[i], &all)
    }

    pub fn g(&self, i: usize) -> &Keypair {
        &self.guardians[i]
    }
}

/// Chi ha pagato la rent della modifica in coda: la riceve indietro all'esecuzione.
/// Se la modifica non esiste (già eseguita), l'admin iniziale: l'esecuzione fallirà comunque.
fn rent_payer(svm: &LiteSVM, id: u64) -> Pubkey {
    match svm.get_account(&change_pda(id)) {
        Some(a) if a.lamports > 0 => {
            <PendingChange as anchor_lang::AccountDeserialize>::try_deserialize(
                &mut a.data.as_slice(),
            )
            .map(|p| p.rent_payer)
            .unwrap_or_default()
        }
        _ => Pubkey::default(),
    }
}
