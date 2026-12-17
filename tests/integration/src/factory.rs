//! Setup e chiamate di jar_factory per i test.

use anchor_lang::prelude::Pubkey;
use jar_factory::{accounts as acc, instruction as ins, state::*, CreateTokenArgs};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;

use crate::*;

pub const FACTORY: Pubkey = jar_factory::ID;
pub const ATA_PROGRAM: Pubkey =
    anchor_lang::pubkey!("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSTEM: Pubkey = anchor_lang::pubkey!("11111111111111111111111111111111");

pub fn ata(owner: &Pubkey, mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[owner.as_ref(), TOKEN_2022.as_ref(), mint.as_ref()],
        &ATA_PROGRAM,
    )
    .0
}
pub fn mint_authority_pda() -> Pubkey {
    Pubkey::find_program_address(&[MINT_AUTHORITY_SEED], &FACTORY).0
}
pub fn record_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[RECORD_SEED, mint.as_ref()], &FACTORY).0
}
pub fn links_pda(mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[LINKS_SEED, mint.as_ref()], &FACTORY).0
}

pub fn load_factory(svm: &mut LiteSVM, deployer: &Pubkey) {
    load_program(svm, FACTORY, "jar_factory.so", deployer);
}

pub fn default_args() -> CreateTokenArgs {
    CreateTokenArgs {
        name: "Jar Test".into(),
        symbol: "JTEST".into(),
        uri: "https://example.com/jtest.json".into(),
        decimals: 6,
        supply: 1_000_000_000 * ONE,
        tax_bps: 500,
        split: SplitArgs {
            burn_bps: 2_000,
            rewards_bps: 5_000,
            creator_bps: 2_000,
            liquidity_bps: 1_000,
        },
        website: "https://example.com".into(),
        telegram: "https://t.me/jartest".into(),
        x: "https://x.com/jartest".into(),
    }
}

pub fn create_token_ix(
    creator: &Pubkey,
    mint: &Pubkey,
    recipient: &Pubkey,
    args: CreateTokenArgs,
) -> Instruction {
    ix(
        FACTORY,
        acc::CreateToken {
            creator: *creator,
            mint: *mint,
            mint_authority: mint_authority_pda(),
            recipient: *recipient,
            recipient_ata: ata(recipient, mint),
            record: record_pda(mint),
            links: links_pda(mint),
            token_program: TOKEN_2022,
            associated_token_program: ATA_PROGRAM,
            system_program: SYSTEM,
        },
        ins::CreateToken { args },
    )
}

/// Crea un token; restituisce il keypair del mint.
pub fn create_token(
    svm: &mut LiteSVM,
    creator: &Keypair,
    recipient: &Pubkey,
    args: CreateTokenArgs,
) -> Result<Keypair, String> {
    let mint = Keypair::new();
    let i = create_token_ix(&creator.pubkey(), &mint.pubkey(), recipient, args);
    let cu = compute_budget(400_000);
    send(svm, creator, &[cu, i], &[&mint]).map(|_| mint)
}

pub fn set_links_ix(creator: &Pubkey, mint: &Pubkey, w: &str, t: &str, x: &str) -> Instruction {
    ix(
        FACTORY,
        acc::SetLinks {
            creator: *creator,
            links: links_pda(mint),
        },
        ins::SetLinks {
            website: w.into(),
            telegram: t.into(),
            x: x.into(),
        },
    )
}

/// Istruzione ComputeBudget::SetComputeUnitLimit.
pub fn compute_budget(units: u32) -> Instruction {
    let mut data = vec![2u8];
    data.extend_from_slice(&units.to_le_bytes());
    Instruction {
        program_id: anchor_lang::pubkey!("ComputeBudget111111111111111111111111111111"),
        accounts: vec![],
        data,
    }
}
