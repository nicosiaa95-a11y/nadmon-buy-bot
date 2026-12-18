// Preparazione di un periodo di ricompense, usata dal publisher (`scripts/rewards.ts`) e dai
// test: dati ricostruiti dalla blockchain → `jar-snapshot` (Rust) → file delle righe.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Address, type Rpc, type SolanaRpcApi, getAddressEncoder, getU64Encoder } from '@solana/kit';
import { fetchMaybeRewardEpoch, fetchTaxState } from '@/clients/jar_tax_engine/index.ts';
import { TAX, pda, taxStatePda } from '@/lib/jar.ts';
import { type ClaimFile, parseClaimFile, toHex } from '@/lib/rewards.ts';
import { type SnapshotInput, buildSnapshotInput } from '@/lib/snapshot.ts';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SNAPSHOT_BIN = process.env.JAR_SNAPSHOT_BIN ?? path.join(ROOT, 'target/debug/jar-snapshot');
export const MIN_EPOCH_SECS = 86_400n;

/** Compila `jar-snapshot` se manca (solo dipendenze già nel Cargo.lock del workspace). */
export function ensureSnapshotBin() {
  execFileSync('cargo', ['build', '-q', '-p', 'jar-snapshot', '--bin', 'jar-snapshot'], { cwd: ROOT, stdio: 'inherit' });
}

/**
 * Calcola il prossimo periodo del token: dall'ultima fine pubblicata a `periodEnd`, per tutta
 * la quota ricompense in attesa. Scrive `<dir>/<mint>/<epoch>-dati.json` (da pubblicare: è il
 * file di cui la blockchain conserva l'hash) e `<dir>/<mint>/<epoch>.json` (le righe).
 */
export async function prepareEpoch(rpc: Rpc<SolanaRpcApi>, mint: Address, periodEnd: bigint, dir: string) {
  const t = (await fetchTaxState(rpc, await taxStatePda(mint), { commitment: 'confirmed' })).data;
  if (periodEnd - t.lastEpochEndTs < MIN_EPOCH_SECS) throw new Error('Il periodo deve durare almeno 24 ore');
  if (t.rewardsPending === 0n) throw new Error('Nessuna ricompensa da distribuire: raccogli prima le tasse');
  const input = await buildSnapshotInput(rpc, {
    mint,
    epoch: t.nextEpoch,
    periodStart: t.lastEpochEndTs,
    periodEnd,
    total: t.rewardsPending,
  });
  const out = path.join(dir, mint);
  mkdirSync(out, { recursive: true });
  const dataPath = path.join(out, `${t.nextEpoch}-dati.json`);
  const rowsPath = path.join(out, `${t.nextEpoch}.json`);
  writeFileSync(dataPath, serializeInput(input));
  execFileSync(SNAPSHOT_BIN, [dataPath, rowsPath], { stdio: 'pipe' });
  const file: ClaimFile = parseClaimFile(JSON.parse(readFileSync(rowsPath, 'utf8')));
  return { input, file, dataPath, rowsPath };
}

/** Formato del file di dati: lo stesso byte per byte per chi lo scrive e per chi lo verifica. */
export const serializeInput = (input: SnapshotInput) => JSON.stringify(input, null, 1);

/**
 * Verifica indipendente di un periodo pubblicato (audit M2-01). Chiunque, in particolare i
 * guardian durante le 24 ore di contestazione, ricostruisce i dati dalla blockchain e
 * ricalcola le quote con `jar-snapshot`. Restituisce l'elenco dei problemi: vuoto se la
 * radice pubblicata è quella giusta. Con problemi, i guardian annullano il periodo.
 */
export async function verifyEpoch(rpc: Rpc<SolanaRpcApi>, mint: Address, epoch: bigint, data: Uint8Array): Promise<string[]> {
  const addr = await pda(TAX, ['reward_epoch', getAddressEncoder().encode(mint) as Uint8Array, getU64Encoder().encode(epoch) as Uint8Array]);
  const acc = await fetchMaybeRewardEpoch(rpc, addr, { commitment: 'confirmed' });
  if (!acc.exists) return [`Il periodo ${epoch} non è stato pubblicato`];
  const e = acc.data;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(data)));
  if (toHex(hash) !== toHex(new Uint8Array(e.dataHash))) {
    return ['Il file dei dati non è quello pubblicato: il suo hash è diverso dal data_hash on-chain'];
  }
  const problems: string[] = [];
  const published = JSON.parse(new TextDecoder().decode(data)) as SnapshotInput;
  if (published.mint !== mint || BigInt(published.epoch) !== epoch) problems.push('Il file dei dati è di un altro token o di un altro periodo');
  if (BigInt(published.period_start) !== e.periodStartTs || BigInt(published.period_end) !== e.periodEndTs) {
    problems.push('Le date del periodo nel file non sono quelle registrate on-chain');
  }
  // I dati ricostruiti dalla blockchain devono essere identici a quelli pubblicati.
  const rebuilt = await buildSnapshotInput(rpc, {
    mint,
    epoch,
    periodStart: e.periodStartTs,
    periodEnd: e.periodEndTs,
    total: BigInt(published.total),
  });
  if (serializeInput(rebuilt) !== new TextDecoder().decode(data)) {
    const show = (x: unknown) => JSON.stringify(x);
    const mine = new Map(rebuilt.holders.map((h) => [h.wallet, show(h.balance)]));
    const theirs = new Map(published.holders.map((h) => [h.wallet, show(h.balance)]));
    for (const w of new Set([...mine.keys(), ...theirs.keys()])) {
      if (mine.get(w) !== theirs.get(w)) problems.push(`Saldi del wallet ${w} diversi dalla blockchain`);
    }
    if (show(rebuilt.locks) !== show(published.locks)) problems.push('Lock diversi dalla blockchain');
    if (show(rebuilt.excluded_wallets) !== show(published.excluded_wallets)) problems.push('Elenco dei conti esclusi diverso');
    if (show(rebuilt.lock_check) !== show(published.lock_check)) problems.push('Controllo del vault dei lock diverso');
    if (problems.length === 0) problems.push('Il file dei dati non coincide con quello ricostruito dalla blockchain');
  }
  // Quote ricalcolate dal file (verificato sopra) con il tool pubblico.
  const dir = mkdtempSync(path.join(tmpdir(), 'jar-verifica-'));
  try {
    const dataPath = path.join(dir, 'dati.json');
    const rowsPath = path.join(dir, 'righe.json');
    writeFileSync(dataPath, data);
    execFileSync(SNAPSHOT_BIN, [dataPath, rowsPath], { stdio: 'pipe' });
    const file = parseClaimFile(JSON.parse(readFileSync(rowsPath, 'utf8')));
    if (toHex(file.root) !== toHex(new Uint8Array(e.root))) problems.push('La radice pubblicata non è quella calcolata dai dati');
    if (file.total !== e.total) problems.push(`Totale pubblicato ${e.total}, calcolato ${file.total}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return problems;
}
