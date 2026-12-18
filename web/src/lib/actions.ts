// Istruzioni delle azioni dell'app. Ogni funzione restituisce le istruzioni **reali** dei
// programmi JAR (client generati da Codama): l'interfaccia e i test on-chain usano le stesse.
// Nessun importo viene deciso qui: il programma ricalcola e verifica tutto on-chain.
import {
  type Address,
  type Instruction,
  type TransactionSigner,
  AccountRole,
} from '@solana/kit';
import { getSetComputeUnitLimitInstruction } from '@solana-program/compute-budget';
import { getCreateAssociatedTokenIdempotentInstruction } from '@solana-program/token-2022';
import { getCreateTokenInstructionAsync, getSetLinksInstruction } from '@/clients/jar_factory/index.ts';
import {
  getBuyInstructionAsync,
  getCreateLaunchInstructionAsync,
  getGraduateInstructionAsync,
  getSellInstructionAsync,
} from '@/clients/jar_launchpad/index.ts';
import {
  getBuybackJarWithSolInstructionAsync,
  getClaimCreatorInstructionAsync,
  getClaimRewardInstructionAsync,
  getPublishRewardEpochInstructionAsync,
  getDistributeInstructionAsync,
  getHarvestInstruction,
  getInitSolBuybackInstructionAsync,
  getInitTaxStateInstructionAsync,
} from '@/clients/jar_tax_engine/index.ts';
import {
  getBurnInstructionAsync,
  getInitBurnStatsInstructionAsync,
  getInitMintVaultInstructionAsync,
  getLockJarInstructionAsync,
  getWithdrawJarInstructionAsync,
} from '@/clients/jar_vault/index.ts';
import { LAUNCH_DECIMALS, LAUNCH_SUPPLY } from './curve.ts';
import {
  MODULE_LAUNCHPAD,
  MODULE_TAX,
  NATIVE_MINT,
  TOKEN_CLASSIC,
  MODULE_VAULT,
  TOKEN_2022,
  ata,
  curveVault,
  engineVaultPda,
  launchSignerPda,
  linksPda,
  lockVaultPda,
  pausePda,
  poolAddresses,
  rewardEpochPda,
  taxStatePda,
  withheldAuthorityPda,
} from './jar.ts';

export type Split = { burnBps: number; rewardsBps: number; creatorBps: number; liquidityBps: number };

export type NewTokenParams = {
  name: string;
  symbol: string;
  uri: string;
  /** Tassa totale sui trasferimenti, 100–1000 bps (1–10%); l'1% va sempre al buyback JAR. */
  taxBps: number;
  /** Ripartizione della parte sopra l'1% (somma 10 000). */
  split: Split;
  website: string;
  telegram: string;
  x: string;
};

const cu = (units: number) => getSetComputeUnitLimitInstruction({ units });

/** Conto Token-2022 del proprietario per il mint, creato se manca. */
async function ensureAta(payer: TransactionSigner, owner: Address, mint: Address) {
  const account = await ata(owner, mint);
  const ix = getCreateAssociatedTokenIdempotentInstruction({
    payer,
    ata: account,
    owner,
    mint,
    tokenProgram: TOKEN_2022,
  });
  return { account, ix };
}

/**
 * Crea il token (immutabile, ADR 0005) e il lancio sulla curva nella stessa transazione:
 * l'intera offerta va direttamente al conto della curva, il creatore non riceve token.
 */
export async function createLaunchIxs(
  creator: TransactionSigner,
  mint: TransactionSigner,
  p: NewTokenParams,
): Promise<Instruction[]> {
  const signer = await launchSignerPda(mint.address);
  const create = await getCreateTokenInstructionAsync({
    creator,
    mint,
    recipient: signer,
    recipientAta: await curveVault(mint.address),
    name: p.name,
    symbol: p.symbol,
    uri: p.uri,
    decimals: LAUNCH_DECIMALS,
    supply: LAUNCH_SUPPLY,
    taxBps: p.taxBps,
    split: p.split,
    website: p.website,
    telegram: p.telegram,
    x: p.x,
  });
  const launch = await getCreateLaunchInstructionAsync({
    creator,
    mint: mint.address,
    pause: await pausePda(MODULE_LAUNCHPAD),
  });
  return [cu(400_000), create, launch];
}

/** Conti permissionless del token: contabilità tasse, custodia dei lock, statistiche burn. */
export async function prepareTokenIxs(payer: TransactionSigner, mint: Address): Promise<Instruction[]> {
  return [
    await getInitTaxStateInstructionAsync({ payer, mint }),
    await getInitMintVaultInstructionAsync({ payer, mint, lockVault: await lockVaultPda(mint), tokenProgram: TOKEN_2022 }),
    await getInitBurnStatsInstructionAsync({ payer, mint }),
  ];
}

export async function buyIxs(
  buyer: TransactionSigner,
  mint: Address,
  feeReceiver: Address,
  solIn: bigint,
  minTokensOut: bigint,
): Promise<Instruction[]> {
  const dest = await ensureAta(buyer, buyer.address, mint);
  const buy = await getBuyInstructionAsync({
    buyer,
    mint,
    destination: dest.account,
    feeReceiver,
    pause: await pausePda(MODULE_LAUNCHPAD),
    solIn,
    minTokensOut,
  });
  return [dest.ix, buy];
}

export async function sellIxs(
  seller: TransactionSigner,
  mint: Address,
  feeReceiver: Address,
  tokensIn: bigint,
  minSolOut: bigint,
): Promise<Instruction[]> {
  const sell = await getSellInstructionAsync({
    seller,
    mint,
    source: await ata(seller.address, mint),
    feeReceiver,
    tokensIn,
    minSolOut,
  });
  return [sell];
}

/** Graduation permissionless su Raydium CPMM (LP bruciati nella stessa istruzione). */
export async function graduateIxs(
  caller: TransactionSigner,
  mint: Address,
  feeReceiver: Address,
): Promise<Instruction[]> {
  const p = await poolAddresses(mint);
  const ix = await getGraduateInstructionAsync({
    caller,
    mint,
    feeReceiver,
    wsolAccount: p.wsolAccount,
    cpmmAuthority: p.authority,
    poolState: p.state,
    lpMint: p.lpMint,
    creatorLp: p.creatorLp,
    token0Vault: p.vault0,
    token1Vault: p.vault1,
    observation: p.observation,
  });
  return [cu(1_400_000), ix];
}

/** Lock senza tassa (modalità JAR) con beneficiario: i premi del lock vanno al beneficiario. */
export async function lockIxs(
  owner: TransactionSigner,
  mint: Address,
  a: { nonce: bigint; amount: bigint; cliffTs: bigint; unlockTs: bigint; beneficiary: Address },
): Promise<Instruction[]> {
  const ix = await getLockJarInstructionAsync({
    owner,
    mint,
    lockVault: await lockVaultPda(mint),
    source: await ata(owner.address, mint),
    pause: await pausePda(MODULE_VAULT),
    ...a,
  });
  return [cu(400_000), ix];
}

export async function withdrawIxs(
  beneficiary: TransactionSigner,
  mint: Address,
  position: Address,
  amount: bigint,
): Promise<Instruction[]> {
  const dest = await ensureAta(beneficiary, beneficiary.address, mint);
  const ix = await getWithdrawJarInstructionAsync({
    beneficiary,
    position,
    mint,
    lockVault: await lockVaultPda(mint),
    destination: dest.account,
    amount,
  });
  return [cu(400_000), dest.ix, ix];
}

export async function burnIxs(owner: TransactionSigner, mint: Address, amount: bigint) {
  return [await getBurnInstructionAsync({ owner, mint, source: await ata(owner.address, mint), amount, tokenProgram: TOKEN_2022 })];
}

/** Raccolta delle tasse trattenute sui conti indicati e ripartizione nei secchi (permissionless). */
export async function collectTaxesIxs(mint: Address, accounts: Address[]): Promise<Instruction[]> {
  const harvest = getHarvestInstruction({ mint });
  const withAccounts: Instruction = {
    ...harvest,
    accounts: [
      ...(harvest.accounts ?? []),
      ...accounts.map((address) => ({ address, role: AccountRole.WRITABLE })),
    ],
  };
  const distribute = await getDistributeInstructionAsync({ mint, engineVault: await engineVaultPda(mint) });
  return [withAccounts, distribute];
}

export async function claimCreatorIxs(creator: TransactionSigner, mint: Address): Promise<Instruction[]> {
  const dest = await ensureAta(creator, creator.address, mint);
  const ix = await getClaimCreatorInstructionAsync({
    creator,
    mint,
    engineVault: await engineVaultPda(mint),
    destination: dest.account,
  });
  return [dest.ix, ix];
}

/** Riscossione di una riga della radice Merkle pubblicata (prova dal file dello snapshot). */
export async function claimRewardIxs(
  claimant: TransactionSigner,
  mint: Address,
  r: { epoch: bigint; index: bigint; amount: bigint; proof: Uint8Array[] },
): Promise<Instruction[]> {
  const dest = await ensureAta(claimant, claimant.address, mint);
  const ix = await getClaimRewardInstructionAsync({
    claimant,
    mint,
    epoch: await rewardEpochPda(mint, r.epoch),
    engineVault: await engineVaultPda(mint),
    destination: dest.account,
    index: r.index,
    amount: r.amount,
    proof: r.proof,
  });
  return [cu(400_000), dest.ix, ix];
}

/**
 * Il pubblicatore registrato nella governance pubblica la radice di un periodo. I claim si
 * aprono 24 ore dopo; in quella finestra la soglia dei guardian può annullarla.
 */
export async function publishRewardEpochIxs(
  publisher: TransactionSigner,
  mint: Address,
  f: { epoch: bigint; root: Uint8Array; dataHash: Uint8Array; periodEnd: bigint; total: bigint },
): Promise<Instruction[]> {
  return [
    await getPublishRewardEpochInstructionAsync({
      publisher,
      taxState: await taxStatePda(mint),
      engineVault: await engineVaultPda(mint),
      epoch: await rewardEpochPda(mint, f.epoch),
      epochArg: f.epoch,
      root: f.root,
      dataHash: f.dataHash,
      periodEndTs: f.periodEnd,
      total: f.total,
    }),
  ];
}

/** Crea una volta sola il tesoro SOL del buyback JAR (permissionless, ADR 0011). */
export async function initSolBuybackIxs(payer: TransactionSigner): Promise<Instruction[]> {
  return [await getInitSolBuybackInstructionAsync({ payer })];
}

/**
 * Buyback & burn di JAR con i SOL del tesoro (permissionless, ADR 0011): compra JAR sul suo
 * pool Raydium con al massimo lo 0,2% della riserva SOL e brucia tutto quello che compra.
 */
export async function buybackJarWithSolIxs(caller: TransactionSigner, jarMint: Address): Promise<Instruction[]> {
  const p = await poolAddresses(jarMint);
  const ix = await getBuybackJarWithSolInstructionAsync({
    caller,
    jarMint,
    jarPoolState: p.state,
    jarVault0: p.vault0,
    jarVault1: p.vault1,
    jarObservation: p.observation,
    wsolAccount: await ata(await withheldAuthorityPda(), NATIVE_MINT, TOKEN_CLASSIC),
    cpmmAuthority: p.authority,
    pause: await pausePda(MODULE_TAX),
  });
  return [cu(400_000), ix];
}

/** Unica modifica possibile dopo la creazione: i link (ADR 0005). Solo il creatore. */
export async function setLinksIxs(
  creator: TransactionSigner,
  mint: Address,
  l: { website: string; telegram: string; x: string },
): Promise<Instruction[]> {
  return [getSetLinksInstruction({ creator, links: await linksPda(mint), ...l })];
}
