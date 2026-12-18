// Le prove di Merkle dell'app coincidono byte per byte con quelle di `tools/snapshot` (Rust):
// il file di riferimento è prodotto da `jar-snapshot tests/fixtures/snapshot-input.json …`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { address } from '@solana/kit';
import type { RewardEpoch } from '@/clients/jar_tax_engine/index.ts';
import {
  buildClaimFile,
  checkClaimFile,
  claimOf,
  leafHash,
  merkleRoot,
  parseClaimFile,
  serializeClaimFile,
  toHex,
  verifyProof,
} from '@/lib/rewards.ts';

const raw = JSON.parse(readFileSync(new URL('../fixtures/snapshot-output.json', import.meta.url), 'utf8'));
const file = parseClaimFile(raw);

const onChain = (over: Partial<RewardEpoch> = {}): RewardEpoch => ({
  discriminator: new Uint8Array(8),
  mint: file.mint,
  epoch: file.epoch,
  root: file.root,
  dataHash: file.dataHash,
  periodStartTs: file.periodStart,
  periodEndTs: file.periodEnd,
  total: file.total,
  claimed: 0n,
  claims: 0n,
  publishedAt: 0n,
  claimStartTs: 0n,
  claimEndTs: 0n,
  status: 0,
  publisher: file.mint,
  bump: 255,
  ...over,
});

test('radice e prove identiche a quelle del tool Rust', async () => {
  const leaves = await Promise.all(file.claims.map((c) => leafHash(file.mint, file.epoch, c.index, c.wallet, c.amount)));
  assert.equal(toHex(await merkleRoot(leaves)), raw.root);
  for (const [i, c] of file.claims.entries()) assert.ok(await verifyProof(c.proof, file.root, leaves[i]), `riga ${i}`);
  const rebuilt = await buildClaimFile(file, file.claims);
  assert.deepEqual(JSON.parse(serializeClaimFile(rebuilt)), raw);
});

test('il file pubblicato passa il controllo, uno alterato no', async () => {
  assert.deepEqual(await checkClaimFile(file, file.mint, onChain()), []);
  const tampered = { ...file, claims: file.claims.map((c, i) => (i === 2 ? { ...c, amount: c.amount + 1n } : c)) };
  assert.ok((await checkClaimFile(tampered, file.mint, onChain())).length > 0);
  assert.ok((await checkClaimFile(file, file.mint, onChain({ epoch: file.epoch + 1n }))).length > 0);
  assert.ok((await checkClaimFile(file, address('So11111111111111111111111111111111111111112'), onChain())).length > 0);
});

test('la prova di una riga non vale per un altro wallet o importo', async () => {
  const [a, b] = file.claims;
  assert.equal((await claimOf(file, a.wallet, file.root))?.amount, a.amount);
  const forged = await leafHash(file.mint, file.epoch, a.index, b.wallet, a.amount);
  assert.equal(await verifyProof(a.proof, file.root, forged), false);
  const more = await leafHash(file.mint, file.epoch, a.index, a.wallet, a.amount + 1n);
  assert.equal(await verifyProof(a.proof, file.root, more), false);
  assert.equal(await claimOf(file, address('So11111111111111111111111111111111111111112'), file.root), null);
});
