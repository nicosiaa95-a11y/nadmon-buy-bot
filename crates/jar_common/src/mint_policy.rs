//! Regola T10: quali mint JAR accetta.
//!
//! Approccio ad **allowlist**: ogni estensione Token-2022 non elencata è rifiutata, comprese
//! quelle che verranno aggiunte in futuro a Token-2022.

use spl_token_2022_interface::{
    extension::{
        transfer_fee::TransferFeeConfig, BaseStateWithExtensions, ExtensionType,
        StateWithExtensions,
    },
    state::Mint,
};

/// Contesto in cui il mint viene usato.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MintUse {
    /// Token custoditi da `jar_vault` (LOCK). Regola più severa: niente freeze authority.
    Vault,
    /// Valuta di coppia o di ricompensa (registro degli asset). La freeze authority è
    /// tollerata (es. stablecoin) ma segnalata.
    QuoteAsset,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum MintRejection {
    /// Dati del mint non validi.
    Invalid,
    /// Il mint ha una freeze authority (vietata per il vault).
    FreezeAuthority,
    /// Estensione non in allowlist.
    Extension(ExtensionType),
    /// Transfer fee modificabile da un'autorità esterna (vietata per il vault: l'autorità
    /// potrebbe alzare la tassa fino al 100% mentre i token sono bloccati e incassarla al
    /// ritiro). Nella Fase 2 sarà ammessa solo l'autorità del Tax Engine JAR, con tetto.
    MutableTransferFee,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MintInfo {
    pub decimals: u8,
    pub has_transfer_fee: bool,
    pub has_freeze_authority: bool,
    /// La transfer fee ha una `transfer_fee_config_authority` (può cambiare).
    pub has_mutable_transfer_fee: bool,
}

fn allowed(ext: ExtensionType, usage: MintUse) -> bool {
    use ExtensionType::*;
    match ext {
        TransferFeeConfig | MetadataPointer | TokenMetadata | GroupPointer | TokenGroup
        | GroupMemberPointer | TokenGroupMember => true,
        // Supportate da Raydium CPMM: ammesse solo come valuta di coppia, non nel vault.
        InterestBearingConfig | ScaledUiAmount => usage == MintUse::QuoteAsset,
        // Tutto il resto (PermanentDelegate, TransferHook, Pausable, DefaultAccountState,
        // MintCloseAuthority, NonTransferable, ConfidentialTransfer*, ...) è rifiutato.
        _ => false,
    }
}

/// Controlla i dati grezzi di un mint (SPL Token o Token-2022).
pub fn check_mint(data: &[u8], usage: MintUse) -> Result<MintInfo, MintRejection> {
    let st = StateWithExtensions::<Mint>::unpack(data).map_err(|_| MintRejection::Invalid)?;
    let exts = st
        .get_extension_types()
        .map_err(|_| MintRejection::Invalid)?;
    for e in &exts {
        if !allowed(*e, usage) {
            return Err(MintRejection::Extension(*e));
        }
    }
    let has_freeze_authority = st.base.freeze_authority.is_some();
    if has_freeze_authority && usage == MintUse::Vault {
        return Err(MintRejection::FreezeAuthority);
    }
    let has_mutable_transfer_fee = match st.get_extension::<TransferFeeConfig>() {
        // OptionalNonZeroPubkey: tutti zeri = nessuna autorità.
        Ok(cfg) => cfg
            .transfer_fee_config_authority
            .0
            .as_ref()
            .iter()
            .any(|b| *b != 0),
        Err(_) => false,
    };
    if has_mutable_transfer_fee && usage == MintUse::Vault {
        return Err(MintRejection::MutableTransferFee);
    }
    Ok(MintInfo {
        decimals: st.base.decimals,
        has_transfer_fee: exts.contains(&ExtensionType::TransferFeeConfig),
        has_freeze_authority,
        has_mutable_transfer_fee,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use solana_program_option::COption;
    use solana_program_pack::Pack;
    use solana_pubkey::Pubkey;
    use spl_token_2022_interface::extension::{
        default_account_state::DefaultAccountState, mint_close_authority::MintCloseAuthority,
        non_transferable::NonTransferable, pausable::PausableConfig,
        permanent_delegate::PermanentDelegate, transfer_fee::TransferFeeConfig,
        transfer_hook::TransferHook, BaseStateWithExtensionsMut, StateWithExtensionsMut,
    };

    /// Costruisce i byte di un mint Token-2022 con le estensioni date (solo layout, per i test).
    fn mint_bytes(exts: &[ExtensionType], freeze: bool) -> Vec<u8> {
        let len = ExtensionType::try_calculate_account_len::<Mint>(exts).unwrap();
        let mut data = vec![0u8; len];
        let mut st = StateWithExtensionsMut::<Mint>::unpack_uninitialized(&mut data).unwrap();
        for e in exts {
            match e {
                ExtensionType::TransferFeeConfig => {
                    st.init_extension::<TransferFeeConfig>(true).unwrap();
                }
                ExtensionType::PermanentDelegate => {
                    st.init_extension::<PermanentDelegate>(true).unwrap();
                }
                ExtensionType::TransferHook => {
                    st.init_extension::<TransferHook>(true).unwrap();
                }
                ExtensionType::MintCloseAuthority => {
                    st.init_extension::<MintCloseAuthority>(true).unwrap();
                }
                ExtensionType::DefaultAccountState => {
                    st.init_extension::<DefaultAccountState>(true).unwrap();
                }
                ExtensionType::NonTransferable => {
                    st.init_extension::<NonTransferable>(true).unwrap();
                }
                ExtensionType::Pausable => {
                    st.init_extension::<PausableConfig>(true).unwrap();
                }
                other => panic!("estensione non gestita dal builder di test: {other:?}"),
            }
        }
        st.base = Mint {
            decimals: 6,
            is_initialized: true,
            freeze_authority: if freeze {
                COption::Some(Pubkey::new_from_array([7u8; 32]))
            } else {
                COption::None
            },
            ..Mint::default()
        };
        st.pack_base();
        st.init_account_type().unwrap();
        data
    }

    #[test]
    fn mint_spl_classico_senza_freeze_ammesso() {
        let mut data = vec![0u8; Mint::LEN];
        let m = Mint {
            decimals: 9,
            is_initialized: true,
            ..Mint::default()
        };
        Mint::pack(m, &mut data).unwrap();
        let info = check_mint(&data, MintUse::Vault).unwrap();
        assert_eq!(info.decimals, 9);
        assert!(!info.has_transfer_fee);
    }

    #[test]
    fn transfer_fee_ammessa() {
        let d = mint_bytes(&[ExtensionType::TransferFeeConfig], false);
        let info = check_mint(&d, MintUse::Vault).unwrap();
        assert!(info.has_transfer_fee && !info.has_mutable_transfer_fee);
    }

    #[test]
    fn transfer_fee_modificabile_vietata_nel_vault() {
        let mut d = mint_bytes(&[ExtensionType::TransferFeeConfig], false);
        {
            let mut st = StateWithExtensionsMut::<Mint>::unpack(&mut d).unwrap();
            let cfg = st.get_extension_mut::<TransferFeeConfig>().unwrap();
            cfg.transfer_fee_config_authority = Some(Pubkey::new_unique()).try_into().unwrap();
        }
        assert_eq!(
            check_mint(&d, MintUse::Vault),
            Err(MintRejection::MutableTransferFee)
        );
        assert!(
            check_mint(&d, MintUse::QuoteAsset)
                .unwrap()
                .has_mutable_transfer_fee
        );
    }

    #[test]
    fn freeze_authority_vietata_nel_vault_tollerata_come_quote() {
        let d = mint_bytes(&[], true);
        assert_eq!(
            check_mint(&d, MintUse::Vault),
            Err(MintRejection::FreezeAuthority)
        );
        assert!(
            check_mint(&d, MintUse::QuoteAsset)
                .unwrap()
                .has_freeze_authority
        );
    }

    #[test]
    fn estensioni_pericolose_rifiutate() {
        for e in [
            ExtensionType::PermanentDelegate,
            ExtensionType::TransferHook,
            ExtensionType::MintCloseAuthority,
            ExtensionType::DefaultAccountState,
            ExtensionType::NonTransferable,
            ExtensionType::Pausable,
        ] {
            let d = mint_bytes(&[ExtensionType::TransferFeeConfig, e], false);
            assert_eq!(
                check_mint(&d, MintUse::Vault),
                Err(MintRejection::Extension(e)),
                "{e:?}"
            );
            assert_eq!(
                check_mint(&d, MintUse::QuoteAsset),
                Err(MintRejection::Extension(e)),
                "{e:?}"
            );
        }
    }

    #[test]
    fn dati_non_validi() {
        assert_eq!(
            check_mint(&[1, 2, 3], MintUse::Vault),
            Err(MintRejection::Invalid)
        );
    }
}
