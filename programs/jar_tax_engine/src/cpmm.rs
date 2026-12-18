//! Lettura dello stato dei pool Raydium CPMM e costruzione delle istruzioni `swap_base_input`
//! e `deposit`, usate da auto-liquidità e buyback.
//!
//! Formato verificato sul sorgente raydium-cp-swap `3d691227` (`PoolState` è
//! `#[repr(C, packed)]`) e sul programma di devnet in LiteSVM.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
pub use jar_launchpad::raydium::{AMM_CONFIG, CPMM_PROGRAM, NATIVE_MINT};

pub const IX_SWAP_BASE_INPUT: [u8; 8] = [143, 190, 90, 218, 196, 30, 51, 222];
pub const IX_DEPOSIT: [u8; 8] = [242, 35, 198, 137, 82, 225, 242, 182];

/// Bit di `PoolState.status`: deposito (0) e swap (2) disattivati.
const STATUS_DEPOSIT_OFF: u8 = 1;
const STATUS_SWAP_OFF: u8 = 4;

pub struct PoolView {
    pub token_0_vault: Pubkey,
    pub token_1_vault: Pubkey,
    pub lp_mint: Pubkey,
    pub token_0_mint: Pubkey,
    pub token_1_mint: Pubkey,
    pub observation: Pubkey,
    pub status: u8,
    pub lp_supply: u64,
    /// Commissioni accumulate nei vault che non appartengono alla liquidità.
    pub fees_0: u64,
    pub fees_1: u64,
}

fn key_at(d: &[u8], o: usize) -> Option<Pubkey> {
    Some(Pubkey::new_from_array(d.get(o..o + 32)?.try_into().ok()?))
}
fn u64_at(d: &[u8], o: usize) -> Option<u64> {
    Some(u64::from_le_bytes(d.get(o..o + 8)?.try_into().ok()?))
}

impl PoolView {
    pub fn parse(d: &[u8]) -> Option<PoolView> {
        let fee = |a: usize, b: usize, c: usize| -> Option<u64> {
            u64_at(d, a)?
                .checked_add(u64_at(d, b)?)?
                .checked_add(u64_at(d, c).unwrap_or(0))
        };
        Some(PoolView {
            token_0_vault: key_at(d, 72)?,
            token_1_vault: key_at(d, 104)?,
            lp_mint: key_at(d, 136)?,
            token_0_mint: key_at(d, 168)?,
            token_1_mint: key_at(d, 200)?,
            observation: key_at(d, 296)?,
            status: *d.get(329)?,
            lp_supply: u64_at(d, 333)?,
            // protocollo + fondo + creatore (assente nelle versioni precedenti: zeri).
            fees_0: fee(341, 357, 397)?,
            fees_1: fee(349, 365, 405)?,
        })
    }

    pub fn swap_enabled(&self) -> bool {
        self.status & STATUS_SWAP_OFF == 0
    }
    pub fn deposit_enabled(&self) -> bool {
        self.status & STATUS_DEPOSIT_OFF == 0
    }
}

/// Saldo di un conto token (SPL o Token-2022: stessa posizione).
pub fn token_amount(info: &AccountInfo) -> Option<u64> {
    let d = info.try_borrow_data().ok()?;
    u64_at(&d, 64)
}

/// Tasso di commissione di scambio dell'AmmConfig (parti per milione).
pub fn trade_fee_rate(amm_config: &[u8]) -> Option<u64> {
    u64_at(amm_config, 12)
}

/// Tassa Token-2022 (arrotondata per eccesso, come il programma Token-2022).
pub fn token_tax(amount: u64, bps: u16) -> u64 {
    ((amount as u128 * bps as u128).div_ceil(10_000)) as u64
}

/// Uscita attesa di uno swap a prodotto costante, al netto della tassa del token in entrata
/// e della commissione di scambio.
pub fn quote_out(amount_in: u64, tax_bps: u16, fee_rate: u64, r_in: u64, r_out: u64) -> u64 {
    let net = amount_in.saturating_sub(token_tax(amount_in, tax_bps)) as u128;
    let fee = (net * fee_rate as u128).div_ceil(1_000_000);
    let x = net.saturating_sub(fee);
    if r_in == 0 && x == 0 {
        return 0;
    }
    (r_out as u128 * x / (r_in as u128 + x)) as u64
}

#[allow(clippy::too_many_arguments)]
pub fn swap_ix(
    payer: Pubkey,
    authority: Pubkey,
    pool: Pubkey,
    input: Pubkey,
    output: Pubkey,
    in_vault: Pubkey,
    out_vault: Pubkey,
    in_prog: Pubkey,
    out_prog: Pubkey,
    in_mint: Pubkey,
    out_mint: Pubkey,
    observation: Pubkey,
    amount_in: u64,
    min_out: u64,
) -> Instruction {
    let mut data = IX_SWAP_BASE_INPUT.to_vec();
    data.extend_from_slice(&amount_in.to_le_bytes());
    data.extend_from_slice(&min_out.to_le_bytes());
    Instruction {
        program_id: CPMM_PROGRAM,
        accounts: vec![
            AccountMeta::new_readonly(payer, true),
            AccountMeta::new_readonly(authority, false),
            AccountMeta::new_readonly(AMM_CONFIG, false),
            AccountMeta::new(pool, false),
            AccountMeta::new(input, false),
            AccountMeta::new(output, false),
            AccountMeta::new(in_vault, false),
            AccountMeta::new(out_vault, false),
            AccountMeta::new_readonly(in_prog, false),
            AccountMeta::new_readonly(out_prog, false),
            AccountMeta::new_readonly(in_mint, false),
            AccountMeta::new_readonly(out_mint, false),
            AccountMeta::new(observation, false),
        ],
        data,
    }
}

/// Lato di un pool token/WSOL: riserve della liquidità (saldi dei vault meno commissioni
/// accumulate), dopo aver verificato vault, osservazioni e coppia di mint.
pub struct Side {
    pub token_is_0: bool,
    pub r_token: u64,
    pub r_wsol: u64,
    pub view: PoolView,
}

pub fn pool_side(
    pool: &AccountInfo,
    vault_0: &AccountInfo,
    vault_1: &AccountInfo,
    observation: &AccountInfo,
    token: &Pubkey,
) -> Option<Side> {
    let view = {
        let d = pool.try_borrow_data().ok()?;
        PoolView::parse(&d)?
    };
    if *vault_0.key != view.token_0_vault
        || *vault_1.key != view.token_1_vault
        || *observation.key != view.observation
    {
        return None;
    }
    let token_is_0 = view.token_0_mint == *token && view.token_1_mint == NATIVE_MINT;
    if !token_is_0 && !(view.token_0_mint == NATIVE_MINT && view.token_1_mint == *token) {
        return None;
    }
    let r0 = token_amount(vault_0)?.checked_sub(view.fees_0)?;
    let r1 = token_amount(vault_1)?.checked_sub(view.fees_1)?;
    let (r_token, r_wsol) = if token_is_0 { (r0, r1) } else { (r1, r0) };
    Some(Side {
        token_is_0,
        r_token,
        r_wsol,
        view,
    })
}

/// Tassa Token-2022 di un mint per un importo (0 se il mint non ha la Transfer Fee).
pub fn mint_transfer_fee(mint: &AccountInfo, amount: u64) -> Option<u64> {
    use anchor_spl::token_2022::spl_token_2022::extension::{
        transfer_fee::TransferFeeConfig, BaseStateWithExtensions, StateWithExtensions,
    };
    use anchor_spl::token_2022::spl_token_2022::state::Mint as MintState;
    let d = mint.try_borrow_data().ok()?;
    let m = StateWithExtensions::<MintState>::unpack(&d).ok()?;
    match m.get_extension::<TransferFeeConfig>() {
        Ok(cfg) => cfg.calculate_epoch_fee(Clock::get().ok()?.epoch, amount),
        Err(_) => Some(0),
    }
}
