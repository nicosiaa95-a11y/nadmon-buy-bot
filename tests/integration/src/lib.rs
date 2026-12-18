//! Utilità comuni per i test di integrazione: caricamento dei programmi reali, invio di
//! transazioni, controllo del tempo, creazione di mint Token-2022 reali.

use anchor_lang::{prelude::Pubkey, InstructionData, ToAccountMetas};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;

pub use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};

pub const BPF_UPGRADEABLE: Pubkey =
    anchor_lang::pubkey!("BPFLoaderUpgradeab1e11111111111111111111111");
pub const TOKEN: Pubkey = anchor_lang::pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
pub const TOKEN_2022: Pubkey = anchor_lang::pubkey!("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
pub const ONE: u64 = 1_000_000;
pub const DAY: i64 = 86_400;

pub fn deploy_dir() -> String {
    format!("{}/../../target/deploy", env!("CARGO_MANIFEST_DIR"))
}

/// Carica un programma reale con l'upgradeable loader e imposta `upgrade_authority`.
pub fn load_program(svm: &mut LiteSVM, id: Pubkey, so: &str, upgrade_authority: &Pubkey) {
    let path = format!("{}/{so}", deploy_dir());
    let bytes = std::fs::read(&path).unwrap_or_else(|_| {
        panic!("{path} mancante: eseguire `anchor build --tools-version v1.54`")
    });
    svm.add_program(id, &bytes).unwrap();
    let (pd, _) = Pubkey::find_program_address(&[id.as_ref()], &BPF_UPGRADEABLE);
    let mut acc = svm.get_account(&pd).unwrap();
    // UpgradeableLoaderState::ProgramData { slot: u64, upgrade_authority_address: Option<Pubkey> }
    // layout: tag u32 (3) | slot u64 | option tag u8 | pubkey [32]
    acc.data[12] = 1;
    acc.data[13..45].copy_from_slice(upgrade_authority.as_ref());
    svm.set_account(pd, acc).unwrap();
}

pub fn program_data(id: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[id.as_ref()], &BPF_UPGRADEABLE).0
}

pub fn ix<A: ToAccountMetas, D: InstructionData>(
    program_id: Pubkey,
    accounts: A,
    data: D,
) -> Instruction {
    Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: data.data(),
    }
}

pub fn ix_with_remaining<A: ToAccountMetas, D: InstructionData>(
    program_id: Pubkey,
    accounts: A,
    data: D,
    remaining: Vec<AccountMeta>,
) -> Instruction {
    let mut metas = accounts.to_account_metas(None);
    metas.extend(remaining);
    Instruction {
        program_id,
        accounts: metas,
        data: data.data(),
    }
}

/// Invia una transazione; in caso di errore restituisce errore + log (per le asserzioni).
pub fn send(
    svm: &mut LiteSVM,
    payer: &Keypair,
    ixs: &[Instruction],
    signers: &[&Keypair],
) -> Result<Vec<String>, String> {
    svm.expire_blockhash();
    let msg = Message::new(ixs, Some(&payer.pubkey()));
    let mut all: Vec<&Keypair> = vec![payer];
    for s in signers {
        if s.pubkey() != payer.pubkey() {
            all.push(s);
        }
    }
    let tx = Transaction::new(&all, msg, svm.latest_blockhash());
    svm.send_transaction(tx)
        .map(|m| m.logs)
        .map_err(|e| format!("{:?} {}", e.err, e.meta.logs.join("\n")))
}

pub fn now(svm: &LiteSVM) -> i64 {
    svm.get_sysvar::<solana_clock::Clock>().unix_timestamp
}

/// Avanza l'orologio di `secs` secondi.
pub fn warp(svm: &mut LiteSVM, secs: i64) {
    let mut c = svm.get_sysvar::<solana_clock::Clock>();
    c.unix_timestamp += secs;
    c.slot += (secs.max(0) as u64) * 2 + 1;
    svm.set_sysvar(&c);
}

pub fn funded(svm: &mut LiteSVM) -> Keypair {
    let k = Keypair::new();
    svm.airdrop(&k.pubkey(), 50_000_000_000).unwrap();
    k
}

/// Asserisce che l'errore contenga il nome dell'errore Anchor atteso.
pub fn assert_err(res: Result<Vec<String>, String>, expected: &str) {
    match res {
        Ok(_) => panic!("atteso errore `{expected}`, la transazione è riuscita"),
        Err(e) => assert!(e.contains(expected), "atteso `{expected}`, ottenuto:\n{e}"),
    }
}

pub mod factory;
pub mod governance;
pub mod launchpad;
pub mod liquidity;
pub mod tax;
pub mod tokens;
pub mod vault;
