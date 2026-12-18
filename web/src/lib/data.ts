// Lettura dei dati on-chain mostrati dall'app. Nessun backend e nessun dato inventato: ogni
// valore viene da un account dei programmi JAR, di Token-2022 o di Raydium.
import {
  type Address,
  type Rpc,
  type SolanaRpcApi,
  getBase64Decoder,
  getProgramDerivedAddress,
  isSome,
  parseBase64RpcAccount,
} from '@solana/kit';
import { fetchMint } from '@solana-program/token-2022';
import { fetchMaybeTokenLinks, fetchMaybeTokenRecord } from '@/clients/jar_factory/index.ts';
import { fetchConfig, fetchPauseState } from '@/clients/jar_governance/index.ts';
import { LAUNCH_DISCRIMINATOR, type Launch, decodeLaunch, fetchMaybeLaunch } from '@/clients/jar_launchpad/index.ts';
import { fetchMaybeSolBuyback, fetchMaybeTaxState } from '@/clients/jar_tax_engine/index.ts';
import { LOCK_POSITION_DISCRIMINATOR, type LockPosition, decodeLockPosition } from '@/clients/jar_vault/index.ts';
import { type Curve, buyFeeBps, inSniperWindow, progressBps, spotPrice } from './curve.ts';
import {
  LAUNCHPAD,
  MODULE_LAUNCHPAD,
  MODULE_TAX,
  MODULE_VAULT,
  configPda,
  launchPda,
  linksPda,
  pausePda,
  recordPda,
  taxStatePda,
  TAX,
  TOKEN_2022,
  VAULT,
} from './jar.ts';

type AppRpc = Rpc<SolanaRpcApi>;

export const STATUS_LABEL = ['Sulla curva', 'Pronto per Raydium', 'Su Raydium'] as const;

export const curveOf = (l: Pick<Launch, 'virtualSol' | 'virtualToken' | 'realSol' | 'realToken'>): Curve => ({
  virtualSol: l.virtualSol,
  virtualToken: l.virtualToken,
  realSol: l.realSol,
  realToken: l.realToken,
});

export type TokenMeta = { name: string; symbol: string; uri: string; supply: bigint };

/** Nome, simbolo e offerta dal mint Token-2022 (metadati nell'estensione del mint). */
export async function fetchTokenMeta(rpc: AppRpc, mint: Address): Promise<TokenMeta> {
  const m = (await fetchMint(rpc, mint, { commitment: 'confirmed' })).data;
  const exts = isSome(m.extensions) ? m.extensions.value : [];
  const meta = exts.find((e) => e.__kind === 'TokenMetadata');
  return {
    name: meta?.__kind === 'TokenMetadata' ? meta.name : '',
    symbol: meta?.__kind === 'TokenMetadata' ? meta.symbol : '',
    uri: meta?.__kind === 'TokenMetadata' ? meta.uri : '',
    supply: m.supply,
  };
}

export type LaunchRow = { address: Address; launch: Launch; meta: TokenMeta; progressBps: bigint; priceLamports: bigint };

/** Tutti i lanci del launchpad, i più recenti per primi. */
export async function fetchLaunches(rpc: AppRpc): Promise<LaunchRow[]> {
  const disc = getBase64Decoder().decode(LAUNCH_DISCRIMINATOR);
  const accounts = await rpc
    .getProgramAccounts(LAUNCHPAD, {
      commitment: 'confirmed',
      encoding: 'base64',
      filters: [{ memcmp: { offset: 0n, bytes: disc as never, encoding: 'base64' } }],
    })
    .send();
  const launches = accounts.map((a) => decodeLaunch(parseBase64RpcAccount(a.pubkey, a.account)).data);
  const rows = await Promise.all(
    launches.map(async (l) => ({
      address: await launchPda(l.mint),
      launch: l,
      meta: await fetchTokenMeta(rpc, l.mint),
      progressBps: progressBps(curveOf(l)),
      priceLamports: spotPrice(curveOf(l)),
    })),
  );
  return rows.sort((x, y) => Number(y.launch.createdAt - x.launch.createdAt));
}

/** Ora del cluster (quella che usano i programmi), non l'orologio del computer. */
export async function clusterTime(rpc: AppRpc): Promise<bigint> {
  const slot = await rpc.getSlot({ commitment: 'confirmed' }).send();
  return (await rpc.getBlockTime(slot).send()) ?? BigInt(Math.floor(Date.now() / 1000));
}

export async function fetchToken(rpc: AppRpc, mint: Address) {
  const [launch, record, links, tax, meta, now, config] = await Promise.all([
    fetchMaybeLaunch(rpc, await launchPda(mint), { commitment: 'confirmed' }),
    fetchMaybeTokenRecord(rpc, await recordPda(mint), { commitment: 'confirmed' }),
    fetchMaybeTokenLinks(rpc, await linksPda(mint), { commitment: 'confirmed' }),
    fetchMaybeTaxState(rpc, await taxStatePda(mint), { commitment: 'confirmed' }),
    fetchTokenMeta(rpc, mint),
    clusterTime(rpc),
    fetchConfig(rpc, await configPda(), { commitment: 'confirmed' }),
  ]);
  const l = launch.exists ? launch.data : null;
  const elapsed = l ? now - l.createdAt : 0n;
  return {
    mint,
    meta,
    launch: l,
    record: record.exists ? record.data : null,
    links: links.exists ? links.data : null,
    tax: tax.exists ? tax.data : null,
    feeReceiver: config.data.feeReceiver,
    now,
    elapsed,
    sniper: l !== null && l.status === 0 && inSniperWindow(elapsed),
    buyFeeBps: buyFeeBps(elapsed),
  };
}

export type TokenView = Awaited<ReturnType<typeof fetchToken>>;

export async function solTreasuryPda(): Promise<Address> {
  return (await getProgramDerivedAddress({ programAddress: TAX, seeds: [new TextEncoder().encode('sol_treasury')] }))[0];
}

/** Autorità, commissioni, pause e tesoro del buyback: tutto quello che la governance può fare. */
export async function fetchTransparency(rpc: AppRpc) {
  const [config, pauses, treasuryAddress, sb, now] = await Promise.all([
    fetchConfig(rpc, await configPda(), { commitment: 'confirmed' }),
    Promise.all(
      [MODULE_VAULT, MODULE_LAUNCHPAD, MODULE_TAX].map(async (m) => (await fetchPauseState(rpc, await pausePda(m))).data),
    ),
    solTreasuryPda(),
    (async () =>
      fetchMaybeSolBuyback(
        rpc,
        (await getProgramDerivedAddress({ programAddress: TAX, seeds: [new TextEncoder().encode('sol_buyback')] }))[0],
      ))(),
    clusterTime(rpc),
  ]);
  const treasury = (await rpc.getBalance(treasuryAddress, { commitment: 'confirmed' }).send()).value;
  return {
    config: config.data,
    pauses,
    treasuryAddress,
    treasury,
    buyback: sb.exists ? sb.data : null,
    now,
  };
}

/** Quantità sbloccata di una posizione all'istante `now` (come `jar_common::vesting::vested`). */
export function vested(amount: bigint, start: bigint, cliff: bigint, end: bigint, now: bigint): bigint {
  if (now < cliff) return 0n;
  if (now >= end || end <= start) return amount;
  return (amount * (now - start)) / (end - start);
}

export type PositionRow = { address: Address; position: LockPosition; withdrawable: bigint };

/** Posizioni di lock di un token di cui `who` è beneficiario (offset: 8 disc + 32 owner). */
export async function fetchPositions(rpc: AppRpc, mint: Address, who: Address, now: bigint): Promise<PositionRow[]> {
  const accounts = await rpc
    .getProgramAccounts(VAULT, {
      commitment: 'confirmed',
      encoding: 'base64',
      filters: [
        { memcmp: { offset: 0n, bytes: getBase64Decoder().decode(LOCK_POSITION_DISCRIMINATOR) as never, encoding: 'base64' } },
        { memcmp: { offset: 40n, bytes: who as never, encoding: 'base58' } },
        { memcmp: { offset: 72n, bytes: mint as never, encoding: 'base58' } },
      ],
    })
    .send();
  return accounts
    .map((a) => {
      const p = decodeLockPosition(parseBase64RpcAccount(a.pubkey, a.account)).data;
      return {
        address: a.pubkey,
        position: p,
        withdrawable: vested(p.amount, p.startTs, p.cliffTs, p.unlockTs, now) - p.withdrawn,
      };
    })
    .filter((r) => r.position.amount > r.position.withdrawn)
    .sort((x, y) => Number(x.position.unlockTs - y.position.unlockTs));
}

/** Conti del token con tasse trattenute da raccogliere (al massimo `limit`, i più carichi). */
export async function fetchWithheldAccounts(rpc: AppRpc, mint: Address, limit = 20): Promise<Address[]> {
  const accounts = await rpc
    .getProgramAccounts(TOKEN_2022, {
      commitment: 'confirmed',
      encoding: 'jsonParsed',
      filters: [{ memcmp: { offset: 0n, bytes: mint as never, encoding: 'base58' } }],
    })
    .send();
  const rows = accounts.flatMap((a) => {
    const data = a.account.data as unknown as {
      parsed?: { type?: string; info?: { extensions?: { extension: string; state?: { withheldAmount?: number | string } }[] } };
    };
    if (data.parsed?.type !== 'account') return [];
    const ext = data.parsed.info?.extensions?.find((e) => e.extension === 'transferFeeAmount');
    const w = BigInt(ext?.state?.withheldAmount ?? 0);
    return w > 0n ? [{ address: a.pubkey, withheld: w }] : [];
  });
  return rows
    .sort((x, y) => (y.withheld > x.withheld ? 1 : -1))
    .slice(0, limit)
    .map((r) => r.address);
}
