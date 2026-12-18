// Indirizzi e PDA dei programmi JAR e di Raydium CPMM. Tutti derivati come nei programmi
// (stessi seed); nessun indirizzo "di comodo".
import {
  type Address,
  address,
  getAddressEncoder,
  getProgramDerivedAddress,
  getU64Encoder,
} from '@solana/kit';
import { JAR_GOVERNANCE_PROGRAM_ADDRESS } from '@/clients/jar_governance/index.ts';
import { JAR_VAULT_PROGRAM_ADDRESS } from '@/clients/jar_vault/index.ts';
import { JAR_FACTORY_PROGRAM_ADDRESS } from '@/clients/jar_factory/index.ts';
import { JAR_TAX_ENGINE_PROGRAM_ADDRESS } from '@/clients/jar_tax_engine/index.ts';
import { JAR_LAUNCHPAD_PROGRAM_ADDRESS } from '@/clients/jar_launchpad/index.ts';

export const GOVERNANCE = JAR_GOVERNANCE_PROGRAM_ADDRESS;
export const VAULT = JAR_VAULT_PROGRAM_ADDRESS;
export const FACTORY = JAR_FACTORY_PROGRAM_ADDRESS;
export const TAX = JAR_TAX_ENGINE_PROGRAM_ADDRESS;
export const LAUNCHPAD = JAR_LAUNCHPAD_PROGRAM_ADDRESS;

export const TOKEN_2022 = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
export const TOKEN_CLASSIC = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const ATA_PROGRAM = address('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
export const NATIVE_MINT = address('So11111111111111111111111111111111111111112');

// Raydium CPMM (devnet). Gli indirizzi mainnet vanno verificati prima del mainnet (M3-01).
export const CPMM_PROGRAM = address('DRaycpLY18LhpbydsBWbVJtxpNv9oXPgjRSfpF2bWpYb');
export const AMM_CONFIG = address('5MxLgy9oPdTC3YgkiePHqr3EoCRD9uLVYRQS2ANAs7wy');
export const CREATE_POOL_FEE = address('3oE58BKVt8KuYkGxx8zBojugnymWmBiyafWgMrnb6eYy');

export const MODULE_VAULT = 0;
export const MODULE_LAUNCHPAD = 1;
export const MODULE_TAX = 2;

const enc = getAddressEncoder();
const text = (s: string) => new TextEncoder().encode(s);

export async function pda(program: Address, seeds: (string | Uint8Array)[]): Promise<Address> {
  const bytes = seeds.map((s) => (typeof s === 'string' ? text(s) : s));
  return (await getProgramDerivedAddress({ programAddress: program, seeds: bytes }))[0];
}

/** Seed da indirizzo (32 byte); le stringhe sono sempre seed testuali. */
const a = (x: Address) => enc.encode(x) as Uint8Array;

export const configPda = () => pda(GOVERNANCE, ['config']);
export const changePda = (id: bigint) => pda(GOVERNANCE, ['change', getU64Encoder().encode(id) as Uint8Array]);
export const pausePda = (module: number) => pda(GOVERNANCE, ['pause', new Uint8Array([module])]);
export const recordPda = (mint: Address) => pda(FACTORY, ['token', a(mint)]);
export const linksPda = (mint: Address) => pda(FACTORY, ['links', a(mint)]);
export const launchPda = (mint: Address) => pda(LAUNCHPAD, ['launch', a(mint)]);
export const launchSignerPda = (mint: Address) => pda(LAUNCHPAD, ['launch_signer', a(mint)]);
export const poolPda = (mint: Address) => pda(LAUNCHPAD, ['pool', a(mint)]);
export const taxStatePda = (mint: Address) => pda(TAX, ['tax_state', a(mint)]);
export const engineVaultPda = (mint: Address) => pda(TAX, ['engine_vault', a(mint)]);
export const withheldAuthorityPda = () => pda(TAX, ['withheld_authority']);
export const mintVaultPda = (mint: Address) => pda(VAULT, ['mint_vault', a(mint)]);
export const lockVaultPda = (mint: Address) => pda(VAULT, ['lock_vault', a(mint)]);
export const burnStatsPda = (mint: Address) => pda(VAULT, ['burn_stats', a(mint)]);
export const positionPda = (owner: Address, mint: Address, nonce: bigint) =>
  pda(VAULT, ['lock', a(owner), a(mint), getU64Encoder().encode(nonce) as Uint8Array]);
export const rewardEpochPda = (mint: Address, epoch: bigint) =>
  pda(TAX, ['reward_epoch', a(mint), getU64Encoder().encode(epoch) as Uint8Array]);

export const ata = (owner: Address, mint: Address, tokenProgram: Address = TOKEN_2022) =>
  pda(ATA_PROGRAM, [a(owner), a(tokenProgram), a(mint)]);

/** Conto della curva: ATA Token-2022 della PDA firmataria del lancio. */
export const curveVault = async (mint: Address) => ata(await launchSignerPda(mint), mint);

const ray = (seeds: (string | Uint8Array)[]) => pda(CPMM_PROGRAM, seeds);

/** Indirizzi del pool Raydium creato dalla graduation (come `pool_addrs` nei test Rust). */
export async function poolAddresses(mint: Address) {
  const state = await poolPda(mint);
  const signer = await launchSignerPda(mint);
  const lpMint = await ray(['pool_lp_mint', a(state)]);
  const [mint0, mint1] = compareAddresses(NATIVE_MINT, mint) < 0 ? [NATIVE_MINT, mint] : [mint, NATIVE_MINT];
  const vault0 = await ray(['pool_vault', a(state), a(mint0)]);
  const vault1 = await ray(['pool_vault', a(state), a(mint1)]);
  return {
    state,
    authority: await ray(['vault_and_lp_mint_auth_seed']),
    lpMint,
    creatorLp: await ata(signer, lpMint, TOKEN_CLASSIC),
    mint0,
    mint1,
    vault0,
    vault1,
    tokenVault: mint0 === mint ? vault0 : vault1,
    wsolVault: mint0 === mint ? vault1 : vault0,
    observation: await ray(['observation', a(state)]),
    wsolAccount: await ata(signer, NATIVE_MINT, TOKEN_CLASSIC),
  };
}

/** Ordine dei mint come in Raydium (byte per byte). */
export function compareAddresses(x: Address, y: Address): number {
  const bx = enc.encode(x);
  const by = enc.encode(y);
  for (let i = 0; i < 32; i++) if (bx[i] !== by[i]) return bx[i] - by[i];
  return 0;
}
