//! Mint e conti token **reali** (programmi SPL Token / Token-2022 inclusi in LiteSVM).

use anchor_lang::prelude::Pubkey;
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_signer::Signer;
use spl_token_2022_interface::{
    extension::{
        transfer_fee::{instruction as tf, TransferFeeAmount, TransferFeeConfig},
        BaseStateWithExtensions, ExtensionType, StateWithExtensions,
    },
    instruction as t22,
    state::{Account as T22Account, Mint as T22Mint},
};

use crate::{send, TOKEN, TOKEN_2022};

pub const DECIMALS: u8 = 6;

#[derive(Default, Clone)]
pub struct MintOpts {
    /// Transfer fee in bps (Token-2022).
    pub fee_bps: Option<u16>,
    /// La transfer fee ha una `transfer_fee_config_authority` (quindi è modificabile).
    pub mutable_fee: bool,
    pub permanent_delegate: bool,
    pub transfer_hook: bool,
    pub freeze_authority: bool,
    /// Mint SPL Token classico invece di Token-2022.
    pub legacy: bool,
}

pub struct TestMint {
    pub mint: Pubkey,
    pub program: Pubkey,
    pub authority: Keypair,
}

pub fn create_mint(svm: &mut LiteSVM, payer: &Keypair, o: MintOpts) -> TestMint {
    let mint = Keypair::new();
    let authority = Keypair::new();
    let freeze = if o.freeze_authority {
        Some(authority.pubkey())
    } else {
        None
    };
    let mut ixs = vec![];
    let program = if o.legacy { TOKEN } else { TOKEN_2022 };
    if o.legacy {
        let rent = svm.minimum_balance_for_rent_exemption(82);
        ixs.push(solana_system_interface::instruction::create_account(
            &payer.pubkey(),
            &mint.pubkey(),
            rent,
            82,
            &TOKEN,
        ));
        ixs.push(
            spl_token_interface::instruction::initialize_mint2(
                &TOKEN,
                &mint.pubkey(),
                &authority.pubkey(),
                freeze.as_ref(),
                DECIMALS,
            )
            .unwrap(),
        );
    } else {
        let mut exts = vec![];
        if o.fee_bps.is_some() {
            exts.push(ExtensionType::TransferFeeConfig);
        }
        if o.permanent_delegate {
            exts.push(ExtensionType::PermanentDelegate);
        }
        if o.transfer_hook {
            exts.push(ExtensionType::TransferHook);
        }
        let space = ExtensionType::try_calculate_account_len::<T22Mint>(&exts).unwrap();
        let rent = svm.minimum_balance_for_rent_exemption(space);
        ixs.push(solana_system_interface::instruction::create_account(
            &payer.pubkey(),
            &mint.pubkey(),
            rent,
            space as u64,
            &TOKEN_2022,
        ));
        if let Some(bps) = o.fee_bps {
            ixs.push(
                tf::initialize_transfer_fee_config(
                    &TOKEN_2022,
                    &mint.pubkey(),
                    o.mutable_fee.then(|| authority.pubkey()).as_ref(),
                    Some(&authority.pubkey()),
                    bps,
                    u64::MAX,
                )
                .unwrap(),
            );
        }
        if o.permanent_delegate {
            ixs.push(
                t22::initialize_permanent_delegate(
                    &TOKEN_2022,
                    &mint.pubkey(),
                    &authority.pubkey(),
                )
                .unwrap(),
            );
        }
        if o.transfer_hook {
            ixs.push(
                spl_token_2022_interface::extension::transfer_hook::instruction::initialize(
                    &TOKEN_2022,
                    &mint.pubkey(),
                    None,
                    Some(Pubkey::new_unique()),
                )
                .unwrap(),
            );
        }
        ixs.push(
            t22::initialize_mint2(
                &TOKEN_2022,
                &mint.pubkey(),
                &authority.pubkey(),
                freeze.as_ref(),
                DECIMALS,
            )
            .unwrap(),
        );
    }
    send(svm, payer, &ixs, &[&mint]).unwrap();
    TestMint {
        mint: mint.pubkey(),
        program,
        authority,
    }
}

/// Crea un conto token (keypair, non ATA) del proprietario indicato.
pub fn create_account(svm: &mut LiteSVM, payer: &Keypair, m: &TestMint, owner: &Pubkey) -> Pubkey {
    let acc = Keypair::new();
    let (space, init) = if m.program == TOKEN_2022 {
        let data = svm.get_account(&m.mint).unwrap().data;
        let st = StateWithExtensions::<T22Mint>::unpack(&data).unwrap();
        let req: Vec<ExtensionType> = st
            .get_extension_types()
            .unwrap()
            .into_iter()
            .filter_map(|e| match e {
                ExtensionType::TransferFeeConfig => Some(ExtensionType::TransferFeeAmount),
                ExtensionType::TransferHook => Some(ExtensionType::TransferHookAccount),
                _ => None,
            })
            .collect();
        (
            ExtensionType::try_calculate_account_len::<T22Account>(&req).unwrap(),
            t22::initialize_account3(&TOKEN_2022, &acc.pubkey(), &m.mint, owner).unwrap(),
        )
    } else {
        (
            165,
            spl_token_interface::instruction::initialize_account3(
                &TOKEN,
                &acc.pubkey(),
                &m.mint,
                owner,
            )
            .unwrap(),
        )
    };
    let rent = svm.minimum_balance_for_rent_exemption(space);
    let ixs = vec![
        solana_system_interface::instruction::create_account(
            &payer.pubkey(),
            &acc.pubkey(),
            rent,
            space as u64,
            &m.program,
        ),
        init,
    ];
    send(svm, payer, &ixs, &[&acc]).unwrap();
    acc.pubkey()
}

pub fn mint_to(svm: &mut LiteSVM, payer: &Keypair, m: &TestMint, dest: &Pubkey, amount: u64) {
    let ix = if m.program == TOKEN_2022 {
        t22::mint_to_checked(
            &TOKEN_2022,
            &m.mint,
            dest,
            &m.authority.pubkey(),
            &[],
            amount,
            DECIMALS,
        )
        .unwrap()
    } else {
        spl_token_interface::instruction::mint_to_checked(
            &TOKEN,
            &m.mint,
            dest,
            &m.authority.pubkey(),
            &[],
            amount,
            DECIMALS,
        )
        .unwrap()
    };
    send(svm, payer, &[ix], &[&m.authority]).unwrap();
}

/// Saldo disponibile di un conto token (SPL o Token-2022).
pub fn balance(svm: &LiteSVM, acc: &Pubkey) -> u64 {
    let a = svm.get_account(acc).unwrap();
    u64::from_le_bytes(a.data[64..72].try_into().unwrap())
}

/// Tassa trattenuta su un conto Token-2022 (0 se assente).
pub fn withheld(svm: &LiteSVM, acc: &Pubkey) -> u64 {
    let a = svm.get_account(acc).unwrap();
    if a.owner != TOKEN_2022 {
        return 0;
    }
    let st = StateWithExtensions::<T22Account>::unpack(&a.data).unwrap();
    st.get_extension::<TransferFeeAmount>()
        .map(|x| u64::from(x.withheld_amount))
        .unwrap_or(0)
}

pub fn supply(svm: &LiteSVM, mint: &Pubkey) -> u64 {
    u64::from_le_bytes(
        svm.get_account(mint).unwrap().data[36..44]
            .try_into()
            .unwrap(),
    )
}

/// Tassa che Token-2022 applicherebbe ora a un trasferimento di `amount`.
pub fn fee_for(svm: &LiteSVM, m: &TestMint, amount: u64) -> u64 {
    if m.program != TOKEN_2022 {
        return 0;
    }
    let data = svm.get_account(&m.mint).unwrap().data;
    let st = StateWithExtensions::<T22Mint>::unpack(&data).unwrap();
    let epoch = svm.get_sysvar::<solana_clock::Clock>().epoch;
    st.get_extension::<TransferFeeConfig>()
        .map(|c| c.calculate_epoch_fee(epoch, amount).unwrap())
        .unwrap_or(0)
}
