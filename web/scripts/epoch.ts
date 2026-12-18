// Preparazione di un periodo di ricompense, usata dal publisher (`scripts/rewards.ts`) e dai
// test: dati ricostruiti dalla blockchain → `jar-snapshot` (Rust) → file delle righe.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Address, Rpc, SolanaRpcApi } from '@solana/kit';
import { fetchTaxState } from '@/clients/jar_tax_engine/index.ts';
import { taxStatePda } from '@/lib/jar.ts';
import { type ClaimFile, parseClaimFile } from '@/lib/rewards.ts';
import { buildSnapshotInput } from '@/lib/snapshot.ts';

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
  writeFileSync(dataPath, JSON.stringify(input, null, 1));
  execFileSync(SNAPSHOT_BIN, [dataPath, rowsPath], { stdio: 'pipe' });
  const file: ClaimFile = parseClaimFile(JSON.parse(readFileSync(rowsPath, 'utf8')));
  return { input, file, dataPath, rowsPath };
}
