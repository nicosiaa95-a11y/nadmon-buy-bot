//! # jar_factory
//!
//! Crea in **una sola transazione** un token Token-2022 i cui parametri non potranno mai
//! più cambiare (ADR 0005):
//! - transfer fee dall'1% al 10% con `transfer_fee_config_authority = None` (immutabile);
//!   le tasse trattenute si raccolgono solo con la PDA di `jar_tax_engine`;
//! - nome, simbolo e URI nei metadati Token-2022 con `update_authority = None`;
//! - offerta intera coniata subito, poi `mint_authority = None`;
//! - nessuna freeze authority, nessuna estensione pericolosa;
//! - `TokenRecord` con tassa e ripartizione, senza istruzioni di modifica.
//!
//! L'unica cosa modificabile sono i link social (`TokenLinks`), solo dal creatore.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{create_account, CreateAccount};
use anchor_spl::associated_token::{self, AssociatedToken};
use anchor_spl::token_2022::{
    self,
    spl_token_2022::{
        extension::ExtensionType, instruction::AuthorityType, state::Mint as MintState,
    },
    InitializeMint2, MintTo, SetAuthority, Token2022,
};
use anchor_spl::token_2022_extensions::{
    metadata_pointer_initialize, spl_pod::optional_keys::OptionalNonZeroPubkey,
    spl_token_metadata_interface::state::TokenMetadata, token_metadata_initialize,
    token_metadata_update_authority, transfer_fee_initialize, MetadataPointerInitialize,
    TokenMetadataInitialize, TokenMetadataUpdateAuthority, TransferFeeInitialize,
};
use jar_common::token_params::{
    validate_links, validate_metadata, validate_tax, ParamError, Split,
};

pub mod error;
pub mod events;
pub mod state;

use error::FactoryError;
use events::*;
use state::*;

declare_id!("2muRa6C6Nopf5GLQug6JwWMm2pJ8ujE7Usn7Jxo6zFtr");

/// Programma `jar_tax_engine`: la sua PDA `["withheld_authority"]` è l'unica che può
/// raccogliere le tasse trattenute dei token JAR.
pub const TAX_ENGINE_ID: Pubkey = pubkey!("9w92FXrSk7cE6hTmfJzaZxKLdQRXXgXGyf5SYan4VuPm");
pub const WITHHELD_AUTHORITY_SEED: &[u8] = b"withheld_authority";

pub fn withheld_authority() -> Pubkey {
    Pubkey::find_program_address(&[WITHHELD_AUTHORITY_SEED], &TAX_ENGINE_ID).0
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug)]
pub struct CreateTokenArgs {
    pub name: String,
    pub symbol: String,
    pub uri: String,
    pub decimals: u8,
    pub supply: u64,
    pub tax_bps: u16,
    pub split: SplitArgs,
    pub website: String,
    pub telegram: String,
    pub x: String,
}

#[program]
pub mod jar_factory {
    use super::*;

    /// Crea il token, conia l'intera offerta all'ATA di `recipient` e rende tutto immutabile.
    pub fn create_token(ctx: Context<CreateToken>, args: CreateTokenArgs) -> Result<()> {
        validate_metadata(
            &args.name,
            &args.symbol,
            &args.uri,
            args.decimals,
            args.supply,
        )
        .map_err(param_err)?;
        let split: Split = args.split.clone().into();
        validate_tax(args.tax_bps, &split).map_err(param_err)?;
        validate_links(&args.website, &args.telegram, &args.x).map_err(param_err)?;

        let a = &ctx.accounts;
        let mint_key = a.mint.key();
        let auth_seeds: &[&[u8]] = &[MINT_AUTHORITY_SEED, &[ctx.bumps.mint_authority]];
        let signer = &[auth_seeds];
        let tp = a.token_program.to_account_info();

        // 1. Account del mint: spazio per le estensioni fisse, rent anche per i metadati
        //    (Token-2022 rialloca da solo quando inizializza i metadati).
        let base_len = ExtensionType::try_calculate_account_len::<MintState>(&[
            ExtensionType::TransferFeeConfig,
            ExtensionType::MetadataPointer,
        ])
        .map_err(|_| FactoryError::Overflow)?;
        let meta = TokenMetadata {
            update_authority: OptionalNonZeroPubkey(a.mint_authority.key()),
            mint: mint_key,
            name: args.name.clone(),
            symbol: args.symbol.clone(),
            uri: args.uri.clone(),
            additional_metadata: vec![],
        };
        let meta_len = meta.tlv_size_of().map_err(|_| FactoryError::Overflow)?;
        let lamports = Rent::get()?.minimum_balance(base_len + meta_len);
        create_account(
            CpiContext::new(
                a.system_program.key(),
                CreateAccount {
                    from: a.creator.to_account_info(),
                    to: a.mint.to_account_info(),
                },
            ),
            lamports,
            base_len as u64,
            &a.token_program.key(),
        )?;

        // 2. Estensioni: tassa immutabile, puntatore ai metadati senza autorità.
        let wa = withheld_authority();
        transfer_fee_initialize(
            CpiContext::new(
                a.token_program.key(),
                TransferFeeInitialize {
                    token_program_id: tp.clone(),
                    mint: a.mint.to_account_info(),
                },
            ),
            None,
            Some(&wa),
            args.tax_bps,
            u64::MAX,
        )?;
        metadata_pointer_initialize(
            CpiContext::new(
                a.token_program.key(),
                MetadataPointerInitialize {
                    token_program_id: tp.clone(),
                    mint: a.mint.to_account_info(),
                },
            ),
            None,
            Some(mint_key),
        )?;

        // 3. Mint senza freeze authority; mint authority temporanea = PDA della factory.
        token_2022::initialize_mint2(
            CpiContext::new(
                a.token_program.key(),
                InitializeMint2 {
                    mint: a.mint.to_account_info(),
                },
            ),
            args.decimals,
            &a.mint_authority.key(),
            None,
        )?;

        // 4. Metadati.
        token_metadata_initialize(
            CpiContext::new_with_signer(
                a.token_program.key(),
                TokenMetadataInitialize {
                    program_id: tp.clone(),
                    metadata: a.mint.to_account_info(),
                    update_authority: a.mint_authority.to_account_info(),
                    mint_authority: a.mint_authority.to_account_info(),
                    mint: a.mint.to_account_info(),
                },
                signer,
            ),
            args.name.clone(),
            args.symbol.clone(),
            args.uri.clone(),
        )?;

        // 5. Offerta intera all'ATA del destinatario.
        associated_token::create(CpiContext::new(
            a.associated_token_program.key(),
            associated_token::Create {
                payer: a.creator.to_account_info(),
                associated_token: a.recipient_ata.to_account_info(),
                authority: a.recipient.to_account_info(),
                mint: a.mint.to_account_info(),
                system_program: a.system_program.to_account_info(),
                token_program: tp.clone(),
            },
        ))?;
        token_2022::mint_to(
            CpiContext::new_with_signer(
                a.token_program.key(),
                MintTo {
                    mint: a.mint.to_account_info(),
                    to: a.recipient_ata.to_account_info(),
                    authority: a.mint_authority.to_account_info(),
                },
                signer,
            ),
            args.supply,
        )?;

        // 6. Immutabilità: niente più conio, niente più modifica dei metadati.
        token_2022::set_authority(
            CpiContext::new_with_signer(
                a.token_program.key(),
                SetAuthority {
                    current_authority: a.mint_authority.to_account_info(),
                    account_or_mint: a.mint.to_account_info(),
                },
                signer,
            ),
            AuthorityType::MintTokens,
            None,
        )?;
        token_metadata_update_authority(
            CpiContext::new_with_signer(
                a.token_program.key(),
                TokenMetadataUpdateAuthority {
                    program_id: tp.clone(),
                    metadata: a.mint.to_account_info(),
                    current_authority: a.mint_authority.to_account_info(),
                    new_authority: a.mint_authority.to_account_info(),
                },
                signer,
            ),
            OptionalNonZeroPubkey::default(),
        )?;

        // 7. Registro pubblico e link.
        let now = Clock::get()?.unix_timestamp;
        let r = &mut ctx.accounts.record;
        r.mint = mint_key;
        r.creator = ctx.accounts.creator.key();
        r.decimals = args.decimals;
        r.supply = args.supply;
        r.tax_bps = args.tax_bps;
        r.split = args.split.clone();
        r.withheld_authority = wa;
        r.created_at = now;
        r.bump = ctx.bumps.record;
        let l = &mut ctx.accounts.links;
        l.mint = mint_key;
        l.creator = r.creator;
        l.website = args.website.clone();
        l.telegram = args.telegram.clone();
        l.x = args.x.clone();
        l.updated_at = now;
        l.bump = ctx.bumps.links;

        emit!(TokenCreated {
            mint: mint_key,
            creator: r.creator,
            recipient: ctx.accounts.recipient.key(),
            name: args.name,
            symbol: args.symbol,
            uri: args.uri,
            decimals: args.decimals,
            supply: args.supply,
            tax_bps: args.tax_bps,
            split: args.split,
        });
        emit!(LinksUpdated {
            mint: mint_key,
            website: args.website,
            telegram: args.telegram,
            x: args.x,
        });
        Ok(())
    }

    /// Il creatore aggiorna i link social. È l'unica modifica possibile su un token JAR.
    pub fn set_links(
        ctx: Context<SetLinks>,
        website: String,
        telegram: String,
        x: String,
    ) -> Result<()> {
        validate_links(&website, &telegram, &x).map_err(param_err)?;
        let l = &mut ctx.accounts.links;
        l.website = website.clone();
        l.telegram = telegram.clone();
        l.x = x.clone();
        l.updated_at = Clock::get()?.unix_timestamp;
        emit!(LinksUpdated {
            mint: l.mint,
            website,
            telegram,
            x,
        });
        Ok(())
    }
}

fn param_err(e: ParamError) -> Error {
    match e {
        ParamError::TaxOutOfRange => error!(FactoryError::TaxOutOfRange),
        ParamError::SplitNotComplete => error!(FactoryError::SplitNotComplete),
        ParamError::InvalidName => error!(FactoryError::InvalidName),
        ParamError::InvalidSymbol => error!(FactoryError::InvalidSymbol),
        ParamError::InvalidUri => error!(FactoryError::InvalidUri),
        ParamError::InvalidDecimals => error!(FactoryError::InvalidDecimals),
        ParamError::ZeroSupply => error!(FactoryError::ZeroSupply),
        ParamError::InvalidWebsite => error!(FactoryError::InvalidWebsite),
        ParamError::InvalidTelegram => error!(FactoryError::InvalidTelegram),
        ParamError::InvalidX => error!(FactoryError::InvalidX),
    }
}

#[derive(Accounts)]
pub struct CreateToken<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    /// Nuovo mint: keypair fresca che firma la propria creazione.
    #[account(mut)]
    pub mint: Signer<'info>,
    /// CHECK: PDA senza dati, autorità temporanea del mint e dei metadati (revocata
    /// nella stessa istruzione).
    #[account(seeds = [MINT_AUTHORITY_SEED], bump)]
    pub mint_authority: UncheckedAccount<'info>,
    /// CHECK: chi riceve l'offerta iniziale (in Fase 3 la curva del launchpad).
    pub recipient: UncheckedAccount<'info>,
    /// CHECK: creato qui come ATA di `recipient` (indirizzo verificato dal programma ATA).
    #[account(mut)]
    pub recipient_ata: UncheckedAccount<'info>,
    #[account(
        init,
        payer = creator,
        space = 8 + TokenRecord::INIT_SPACE,
        seeds = [RECORD_SEED, mint.key().as_ref()],
        bump,
    )]
    pub record: Account<'info, TokenRecord>,
    #[account(
        init,
        payer = creator,
        space = 8 + TokenLinks::INIT_SPACE,
        seeds = [LINKS_SEED, mint.key().as_ref()],
        bump,
    )]
    pub links: Account<'info, TokenLinks>,
    pub token_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetLinks<'info> {
    pub creator: Signer<'info>,
    #[account(
        mut,
        seeds = [LINKS_SEED, links.mint.as_ref()],
        bump = links.bump,
        has_one = creator @ FactoryError::NotCreator,
    )]
    pub links: Account<'info, TokenLinks>,
}
