// Percorso reale delle ricompense su Surfpool: i saldi vengono ricostruiti dalla blockchain
// (`src/lib/snapshot.ts`), le quote calcolate da `jar-snapshot` (Rust), la radice pubblicata
// dal publisher della governance e riscossa da ogni detentore. Nessun importo scritto a mano.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type Address, type TransactionSigner, generateKeyPairSigner } from '@solana/kit';
import { getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction } from '@solana-program/token-2022';
import { fetchTaxState } from '@/clients/jar_tax_engine/index.ts';
import { buyIxs, claimRewardIxs, collectTaxesIxs, createLaunchIxs, lockIxs, prepareTokenIxs, publishRewardEpochIxs } from '@/lib/actions.ts';
import { clusterTime, fetchWithheldAccounts } from '@/lib/data.ts';
import { TOKEN_2022, ata, taxStatePda } from '@/lib/jar.ts';
import { checkClaimFile, claimOf, fetchEpochs, parseClaimFile } from '@/lib/rewards.ts';
import { buildSnapshotInput, programOwners } from '@/lib/snapshot.ts';
import { SNAPSHOT_BIN, ensureSnapshotBin, prepareEpoch, verifyEpoch } from '../../scripts/epoch.ts';
import { SOL, type Localnet, initProtocol, startSurfnet } from './localnet.ts';

const HOUR = 3_600n;
const DAY = 24n * HOUR;
let net: Localnet;
let publisher: TransactionSigner;
let alice: TransactionSigner;
let bob: TransactionSigner;
let carol: TransactionSigner;
let dave: TransactionSigner;
let mint: Address;
let dir: string;

const balance = async (who: Address) => {
  try {
    return BigInt((await net.rpc.getTokenAccountBalance(await ata(who, mint), { commitment: 'confirmed' }).send()).value.amount);
  } catch {
    return 0n;
  }
};

async function transfer(from: TransactionSigner, to: Address, amount: bigint) {
  await net.send(from, [
    getCreateAssociatedTokenIdempotentInstruction({ payer: from, ata: await ata(to, mint), owner: to, mint, tokenProgram: TOKEN_2022 }),
    getTransferCheckedInstruction(
      { source: await ata(from.address, mint), mint, destination: await ata(to, mint), authority: from, amount, decimals: 6 },
      { programAddress: TOKEN_2022 },
    ),
  ]);
}

before(async () => {
  ensureSnapshotBin();
  dir = mkdtempSync(path.join(tmpdir(), 'jar-rewards-'));
  net = await startSurfnet();
  let feeReceiver: TransactionSigner;
  ({ feeReceiver, publisher } = await initProtocol(net));
  await net.rpc.requestAirdrop(publisher.address, SOL as never).send();
  const creator = await net.fund(5n);
  [alice, bob, carol, dave] = await Promise.all([net.fund(20n), net.fund(20n), net.fund(2n), net.fund(2n)]);
  const m = await generateKeyPairSigner();
  mint = m.address;
  await net.send(
    creator,
    await createLaunchIxs(creator, m, {
      name: 'Prova Detentori',
      symbol: 'PDET',
      uri: 'https://example.com/pdet.json',
      taxBps: 500,
      split: { burnBps: 1_000, rewardsBps: 7_000, creatorBps: 1_000, liquidityBps: 1_000 },
      website: '',
      telegram: '',
      x: '',
    }),
  );
  await net.send(creator, await prepareTokenIxs(creator, mint));
  await net.timeTravel(HOUR);
  await net.send(alice, await buyIxs(alice, mint, feeReceiver!.address, 3n * SOL, 0n));
  await net.send(bob, await buyIxs(bob, mint, feeReceiver!.address, 1n * SOL, 0n));
  // Alice blocca metà dei suoi token per 90 giorni a favore di Carol.
  const now = await clusterTime(net.rpc);
  const half = (await balance(alice.address)) / 2n;
  await net.send(alice, await lockIxs(alice, mint, { nonce: 1n, amount: half, cliffTs: now + 90n * DAY, unlockTs: now + 90n * DAY, beneficiary: carol.address }));
  // A metà periodo Bob passa metà dei suoi token a Dave (trasferimento tassato).
  await net.timeTravel(12n * HOUR);
  await transfer(bob, dave.address, (await balance(bob.address)) / 2n);
  await net.send(bob, await collectTaxesIxs(mint, await fetchWithheldAccounts(net.rpc, mint)));
  await net.timeTravel(13n * HOUR);
});

after(() => {
  net?.stop();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

test('i saldi ricostruiti dalla blockchain danno sempre lo stesso file', async () => {
  const t = (await fetchTaxState(net.rpc, await taxStatePda(mint), { commitment: 'confirmed' })).data;
  const end = (await clusterTime(net.rpc)) - 60n;
  const p = { mint, epoch: 0n, periodStart: t.lastEpochEndTs, periodEnd: end, total: t.rewardsPending };
  const a = await buildSnapshotInput(net.rpc, p);
  const b = await buildSnapshotInput(net.rpc, p);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  // Dati coerenti con la blockchain: il lock di Carol c'è e il controllo del vault torna.
  assert.equal(a.locks.length, 1);
  assert.equal(a.locks[0].beneficiary, carol.address);
  const credited = a.locks[0].remaining.changes.at(-1)![1];
  assert.equal(a.lock_check!.lock_vault_balance, credited + a.lock_check!.jar_owed);
  const final = (w: Address) => {
    const h = a.holders.find((x) => x.wallet === w)!;
    return BigInt(h.balance.changes.at(-1)?.[1] ?? h.balance.initial);
  };
  for (const w of [alice.address, bob.address, dave.address]) assert.equal(final(w), await balance(w), `saldo di ${w}`);
});

test('quote calcolate da jar-snapshot, pubblicate e riscosse da tutti', async () => {
  const end = (await clusterTime(net.rpc)) - 60n;
  const { file, dataPath } = await prepareEpoch(net.rpc, mint, end, dir);
  const who = new Map(file.claims.map((c) => [c.wallet, c.amount]));
  // Chi ha diritto: i detentori e la beneficiaria del lock. Nessun conto dei programmi.
  for (const w of [alice.address, bob.address, carol.address, dave.address]) assert.ok((who.get(w) ?? 0n) > 0n, `quota di ${w}`);
  for (const w of await programOwners(mint)) assert.equal(who.has(w), false);
  // Dave ha i token da metà periodo, Bob li aveva tutti all'inizio: Bob pesa di più.
  assert.ok(who.get(bob.address)! > who.get(dave.address)!);

  // Il data_hash pubblicato è l'hash del file di dati scritto su disco.
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', readFileSync(dataPath)));
  assert.deepEqual(file.dataHash, digest);

  await net.send(publisher, await publishRewardEpochIxs(publisher, mint, file));
  const [row] = await fetchEpochs(net.rpc, mint);
  assert.deepEqual(await checkClaimFile(file, mint, row.epoch), []);
  // Verifica indipendente (M2-01): dati ricostruiti dalla blockchain e radice ricalcolata.
  assert.deepEqual(await verifyEpoch(net.rpc, mint, 0n, readFileSync(dataPath)), []);

  await net.timeTravel(25n * HOUR);
  for (const s of [alice, bob, carol, dave]) {
    const r = (await claimOf(file, s.address, new Uint8Array(row.epoch.root)))!;
    const before = await balance(s.address);
    await net.send(s, await claimRewardIxs(s, mint, { epoch: file.epoch, ...r }));
    assert.equal((await balance(s.address)) - before, r.amount);
  }
  const t = (await fetchTaxState(net.rpc, await taxStatePda(mint), { commitment: 'confirmed' })).data;
  assert.equal(t.totalRewardsClaimed, file.total);
  assert.equal(t.rewardsReserved, 0n);
});

test('verifica indipendente: una radice falsa del publisher viene scoperta (M2-01)', async () => {
  // Nuove tasse per un secondo periodo.
  await transfer(alice, dave.address, (await balance(alice.address)) / 4n);
  await net.send(bob, await collectTaxesIxs(mint, await fetchWithheldAccounts(net.rpc, mint)));
  await net.timeTravel(HOUR);
  const end = (await clusterTime(net.rpc)) - 60n;
  const honest = await prepareEpoch(net.rpc, mint, end, dir);
  assert.equal(honest.file.epoch, 1n);

  // Il publisher disonesto gonfia il saldo di Alice e pubblica i dati alterati con il loro hash.
  const input = JSON.parse(readFileSync(honest.dataPath, 'utf8'));
  const h = input.holders.find((x: { wallet: string }) => x.wallet === alice.address);
  h.balance.initial = h.balance.initial * 10 + 1;
  const fakeData = path.join(dir, 'falso-dati.json');
  const fakeRows = path.join(dir, 'falso.json');
  writeFileSync(fakeData, JSON.stringify(input, null, 1));
  execFileSync(SNAPSHOT_BIN, [fakeData, fakeRows], { stdio: 'pipe' });
  const fake = parseClaimFile(JSON.parse(readFileSync(fakeRows, 'utf8')));
  await net.send(publisher, await publishRewardEpochIxs(publisher, mint, fake));

  const problems = await verifyEpoch(net.rpc, mint, 1n, readFileSync(fakeData));
  assert.deepEqual(problems, [`Saldi del wallet ${alice.address} diversi dalla blockchain`]);
  // Con il file onesto l'hash non corrisponde a quello pubblicato.
  assert.deepEqual(await verifyEpoch(net.rpc, mint, 1n, readFileSync(honest.dataPath)), [
    'Il file dei dati non è quello pubblicato: il suo hash è diverso dal data_hash on-chain',
  ]);
  assert.deepEqual(await verifyEpoch(net.rpc, mint, 7n, readFileSync(fakeData)), ['Il periodo 7 non è stato pubblicato']);
});
