// Ricompense dei detentori (ADR 0008): file delle righe prodotto da `tools/snapshot`, prove di
// Merkle e lettura dei periodi pubblicati. L'app non si fida del file: ricalcola la radice da
// tutte le righe e la confronta con quella pubblicata on-chain prima di proporre un claim.
// Albero identico a `jar_common::merkle`:
// - foglia `sha256(0x00 ‖ mint ‖ epoch ‖ index ‖ wallet ‖ amount)`, interi little-endian;
// - nodo `sha256(0x01 ‖ min(a, b) ‖ max(a, b))`; con un numero dispari di nodi l'ultimo sale.
import {
  type Address,
  type Rpc,
  type SolanaRpcApi,
  address,
  getAddressEncoder,
  getBase64Decoder,
  getU64Encoder,
  isAddress,
  parseBase64RpcAccount,
} from '@solana/kit';
import {
  REWARD_EPOCH_DISCRIMINATOR,
  type RewardEpoch,
  decodeRewardEpoch,
  fetchMaybeClaimReceipt,
} from '@/clients/jar_tax_engine/index.ts';
import { TAX, pda } from './jar.ts';

export const MAX_PROOF_LEN = 32;
export const EPOCH_ACTIVE = 0;
export const EPOCH_CLOSED = 2;

export type ClaimRow = { index: bigint; wallet: Address; amount: bigint; proof: Uint8Array[] };
export type ClaimFile = {
  mint: Address;
  epoch: bigint;
  periodStart: bigint;
  periodEnd: bigint;
  total: bigint;
  root: Uint8Array;
  dataHash: Uint8Array;
  claims: ClaimRow[];
};

const u64 = (n: bigint) => getU64Encoder().encode(n) as Uint8Array;
const addr = (a: Address) => getAddressEncoder().encode(a) as Uint8Array;

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource));
}

function compare(a: Uint8Array, b: Uint8Array): number {
  for (let i = 0; i < 32; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

export const equalBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && compare(a, b) === 0;

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function fromHex32(s: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/i.test(s)) throw new Error(`valore esadecimale di 32 byte non valido: ${s.slice(0, 20)}`);
  return Uint8Array.from({ length: 32 }, (_, i) => parseInt(s.slice(2 * i, 2 * i + 2), 16));
}

export function leafHash(mint: Address, epoch: bigint, index: bigint, wallet: Address, amount: bigint) {
  return sha256(concat([new Uint8Array([0]), addr(mint), u64(epoch), u64(index), addr(wallet), u64(amount)]));
}

export function nodeHash(a: Uint8Array, b: Uint8Array) {
  const [lo, hi] = compare(a, b) <= 0 ? [a, b] : [b, a];
  return sha256(concat([new Uint8Array([1]), lo, hi]));
}

export async function verifyProof(proof: Uint8Array[], root: Uint8Array, leaf: Uint8Array): Promise<boolean> {
  if (proof.length > MAX_PROOF_LEN) return false;
  let h = leaf;
  for (const p of proof) h = await nodeHash(h, p);
  return equalBytes(h, root);
}

async function nextLevel(level: Uint8Array[]): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (let i = 0; i < level.length; i += 2) out.push(i + 1 < level.length ? await nodeHash(level[i], level[i + 1]) : level[i]);
  return out;
}

export async function merkleRoot(leaves: Uint8Array[]): Promise<Uint8Array> {
  if (leaves.length === 0) return new Uint8Array(32);
  let level = leaves;
  while (level.length > 1) level = await nextLevel(level);
  return level[0];
}

export async function merkleProof(leaves: Uint8Array[], index: number): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  let level = leaves;
  while (level.length > 1) {
    const sibling = index ^ 1;
    if (sibling < level.length) out.push(level[sibling]);
    level = await nextLevel(level);
    index = Math.floor(index / 2);
  }
  return out;
}

function int(v: unknown, what: string): bigint {
  if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) return BigInt(v);
  if (typeof v === 'string' && /^\d+$/.test(v)) return BigInt(v);
  throw new Error(`${what} non è un intero valido`);
}

function addressOf(v: unknown, what: string): Address {
  if (typeof v !== 'string' || !isAddress(v)) throw new Error(`${what} non è un indirizzo Solana`);
  return address(v);
}

/** Legge il file prodotto da `jar-snapshot` (stesso formato di `Output`). */
export function parseClaimFile(json: unknown): ClaimFile {
  const o = json as Record<string, unknown>;
  if (!o || typeof o !== 'object' || !Array.isArray(o.claims)) throw new Error('Il file non è un file di ricompense JAR');
  return {
    mint: addressOf(o.mint, 'mint'),
    epoch: int(o.epoch, 'epoch'),
    periodStart: BigInt(Number(o.period_start)),
    periodEnd: BigInt(Number(o.period_end)),
    total: int(o.total, 'total'),
    root: fromHex32(String(o.root)),
    dataHash: fromHex32(String(o.data_hash)),
    claims: (o.claims as Record<string, unknown>[]).map((c, i) => ({
      index: int(c.index, `riga ${i}: index`),
      wallet: addressOf(c.wallet, `riga ${i}: wallet`),
      amount: int(c.amount, `riga ${i}: amount`),
      proof: (Array.isArray(c.proof) ? c.proof : []).map((p) => fromHex32(String(p))),
    })),
  };
}

/** File delle righe con radice e prove, come lo calcola `jar-snapshot` (righe già decise). */
export async function buildClaimFile(
  base: { mint: Address; epoch: bigint; periodStart: bigint; periodEnd: bigint; dataHash: Uint8Array },
  rows: { wallet: Address; amount: bigint }[],
): Promise<ClaimFile> {
  const leaves = await Promise.all(rows.map((r, i) => leafHash(base.mint, base.epoch, BigInt(i), r.wallet, r.amount)));
  const claims = await Promise.all(
    rows.map(async (r, i) => ({ index: BigInt(i), wallet: r.wallet, amount: r.amount, proof: await merkleProof(leaves, i) })),
  );
  return { ...base, total: rows.reduce((s, r) => s + r.amount, 0n), root: await merkleRoot(leaves), claims };
}

export function serializeClaimFile(f: ClaimFile): string {
  return JSON.stringify(
    {
      mint: f.mint,
      epoch: Number(f.epoch),
      period_start: Number(f.periodStart),
      period_end: Number(f.periodEnd),
      total: Number(f.total),
      root: toHex(f.root),
      data_hash: toHex(f.dataHash),
      claims: f.claims.map((c) => ({ index: Number(c.index), wallet: c.wallet, amount: Number(c.amount), proof: c.proof.map(toHex) })),
    },
    null,
    2,
  );
}

/**
 * Controlla il file contro il periodo pubblicato on-chain. Ricalcola la radice da tutte le
 * righe (indici consecutivi da 0), quindi un file alterato in qualsiasi riga viene rifiutato.
 * Restituisce l'elenco dei problemi: vuoto se il file è quello pubblicato.
 */
export async function checkClaimFile(f: ClaimFile, mint: Address, epoch: RewardEpoch): Promise<string[]> {
  const problems: string[] = [];
  if (f.mint !== mint) problems.push('Il file è di un altro token');
  if (f.epoch !== epoch.epoch) problems.push(`Il file è del periodo ${f.epoch}, non del ${epoch.epoch}`);
  if (!f.claims.every((c, i) => c.index === BigInt(i))) problems.push('Le righe non hanno indici consecutivi');
  const sum = f.claims.reduce((s, c) => s + c.amount, 0n);
  if (sum !== f.total || f.total !== epoch.total) problems.push('Il totale del file non coincide con quello pubblicato');
  if (!equalBytes(f.dataHash, new Uint8Array(epoch.dataHash))) problems.push('Il file dei dati indicato non coincide con quello pubblicato');
  const leaves = await Promise.all(f.claims.map((c) => leafHash(f.mint, f.epoch, c.index, c.wallet, c.amount)));
  const root = await merkleRoot(leaves);
  if (!equalBytes(root, new Uint8Array(epoch.root))) problems.push('La radice ricalcolata non è quella pubblicata on-chain');
  return problems;
}

/** Riga del wallet con la prova verificata contro la radice on-chain, se c'è. */
export async function claimOf(f: ClaimFile, wallet: Address, root: Uint8Array): Promise<ClaimRow | null> {
  const row = f.claims.find((c) => c.wallet === wallet);
  if (!row) return null;
  const leaf = await leafHash(f.mint, f.epoch, row.index, row.wallet, row.amount);
  return (await verifyProof(row.proof, root, leaf)) ? row : null;
}

export const claimReceiptPda = (epoch: Address, index: bigint) => pda(TAX, ['claim', addr(epoch), u64(index)]);

export type EpochRow = { address: Address; epoch: RewardEpoch };

/** Periodi di ricompensa pubblicati per un token (offset 8: mint), dal più recente. */
export async function fetchEpochs(rpc: Rpc<SolanaRpcApi>, mint: Address): Promise<EpochRow[]> {
  const accounts = await rpc
    .getProgramAccounts(TAX, {
      commitment: 'confirmed',
      encoding: 'base64',
      filters: [
        { memcmp: { offset: 0n, bytes: getBase64Decoder().decode(REWARD_EPOCH_DISCRIMINATOR) as never, encoding: 'base64' } },
        { memcmp: { offset: 8n, bytes: mint as never, encoding: 'base58' } },
      ],
    })
    .send();
  return accounts
    .map((a) => ({ address: a.pubkey, epoch: decodeRewardEpoch(parseBase64RpcAccount(a.pubkey, a.account)).data }))
    .sort((x, y) => Number(y.epoch.epoch - x.epoch.epoch));
}

export async function isClaimed(rpc: Rpc<SolanaRpcApi>, epoch: Address, index: bigint): Promise<boolean> {
  return (await fetchMaybeClaimReceipt(rpc, await claimReceiptPda(epoch, index), { commitment: 'confirmed' })).exists;
}

export type EpochPhase = 'contestabile' | 'aperto' | 'chiuso' | 'annullato';

export function epochPhase(e: RewardEpoch, now: bigint): EpochPhase {
  if (e.status === EPOCH_CLOSED) return 'chiuso';
  if (e.status !== EPOCH_ACTIVE) return 'annullato';
  if (now < e.claimStartTs) return 'contestabile';
  if (now < e.claimEndTs) return 'aperto';
  return 'chiuso';
}
