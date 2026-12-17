use trident_fuzz::fuzzing::*;

/// Storage for all account addresses used in fuzz testing.
///
/// This struct serves as a centralized repository for account addresses,
/// enabling their reuse across different instruction flows and test scenarios.
///
/// Docs: https://ackee.xyz/trident/docs/latest/trident-api-macro/trident-types/fuzz-accounts/
#[derive(Default)]
pub struct AccountAddresses {
    pub owner: AddressStorage,

    pub mint: AddressStorage,

    pub source: AddressStorage,

    pub burn_stats: AddressStorage,

    pub token_program: AddressStorage,

    pub signer: AddressStorage,

    pub position: AddressStorage,

    pub mint_vault: AddressStorage,

    pub payer: AddressStorage,

    pub system_program: AddressStorage,

    pub vault_authority: AddressStorage,

    pub lock_vault: AddressStorage,

    pub pause: AddressStorage,

    pub beneficiary: AddressStorage,

    pub destination: AddressStorage,
}
