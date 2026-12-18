//! Indirizzi e formato di Raydium CPMM usati dalla graduation.
//!
//! Verificati sul programma reale di devnet (fixture in
//! `tests/spikes/fixtures/raydium-cpmm-devnet`, sorgente raydium-cp-swap `3d691227`).
//! Gli indirizzi mainnet **non** sono inclusi: vanno verificati e aggiunti solo prima di un
//! deploy su mainnet, che richiede l'approvazione esplicita del proprietario.

use anchor_lang::prelude::*;

#[cfg(feature = "mainnet")]
compile_error!("Indirizzi Raydium CPMM mainnet non ancora verificati (ADR 0009)");

/// Programma Raydium CPMM (devnet).
pub const CPMM_PROGRAM: Pubkey = pubkey!("DRaycpLY18LhpbydsBWbVJtxpNv9oXPgjRSfpF2bWpYb");
/// AmmConfig indice 0 (commissione di scambio 0,25%).
pub const AMM_CONFIG: Pubkey = pubkey!("5MxLgy9oPdTC3YgkiePHqr3EoCRD9uLVYRQS2ANAs7wy");
/// Conto WSOL di Raydium che incassa il costo di creazione del pool.
pub const CREATE_POOL_FEE: Pubkey = pubkey!("3oE58BKVt8KuYkGxx8zBojugnymWmBiyafWgMrnb6eYy");
pub const NATIVE_MINT: Pubkey = pubkey!("So11111111111111111111111111111111111111112");

/// `sha256("global:initialize")[..8]`.
pub const IX_INITIALIZE: [u8; 8] = [175, 175, 109, 31, 13, 152, 155, 237];

pub const AUTH_SEED: &[u8] = b"vault_and_lp_mint_auth_seed";
pub const POOL_VAULT_SEED: &[u8] = b"pool_vault";
pub const LP_MINT_SEED: &[u8] = b"pool_lp_mint";
pub const OBSERVATION_SEED: &[u8] = b"observation";

/// Dimensioni in byte degli account pagati dalla PDA del lancio alla graduation: stato del
/// pool, osservazioni, mint LP, vault WSOL, vault del token (Token-2022 con estensioni:
/// fino a 512 byte), conto LP e conto WSOL temporanei (questi due si chiudono e rendono
/// l'affitto). Misurati sul programma di devnet.
pub const POOL_ACCOUNT_SIZES: [usize; 7] = [637, 4075, 82, 165, 512, 165, 165];

/// Margine fisso oltre agli affitti calcolati (0,005 SOL), per piccole variazioni di Raydium.
pub const RENT_SLACK: u64 = 5_000_000;

/// Lamport trattenuti per gli account di Raydium, calcolati con l'affitto **del cluster**
/// (sysvar `Rent`): ≈ 0,0516 SOL con l'affitto attuale di mainnet e devnet. Un margine fisso
/// tarato su LiteSVM, che usa un affitto più basso, non bastava su un validatore reale
/// (test on-chain dell'app). Quanto non viene speso va a `fee_receiver`.
pub fn rent_reserve(rent: &Rent) -> u64 {
    POOL_ACCOUNT_SIZES
        .iter()
        .map(|&s| rent.minimum_balance(s))
        .fold(RENT_SLACK, u64::saturating_add)
}

/// Campi letti dall'AmmConfig: `disable_create_pool` (byte 9) e `create_pool_fee`
/// (u64 al byte 36), dopo discriminatore, bump, flag, indice e tre tassi u64.
pub fn read_amm_config(data: &[u8]) -> Option<(bool, u64)> {
    let disabled = *data.get(9)? != 0;
    let fee = u64::from_le_bytes(data.get(36..44)?.try_into().ok()?);
    Some((disabled, fee))
}

pub fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &CPMM_PROGRAM).0
}
