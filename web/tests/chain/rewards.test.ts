// Ricompense dei detentori dall'inizio alla fine, su Surfpool (serve far passare 24 ore due
// volte): tasse vere raccolte, radice pubblicata dal publisher della governance, file delle
// righe controllato dall'app contro la radice on-chain, claim senza tassa, una volta sola.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { type Address, type TransactionSigner, generateKeyPairSigner } from '@solana/kit';
import { getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction } from '@solana-program/token-2022';
import { fetchTaxState } from '@/clients/jar_tax_engine/index.ts';
import { buyIxs, claimRewardIxs, collectTaxesIxs, createLaunchIxs, prepareTokenIxs, publishRewardEpochIxs } from '@/lib/actions.ts';
import { clusterTime, fetchWithheldAccounts } from '@/lib/data.ts';
import { TOKEN_2022, ata, taxStatePda } from '@/lib/jar.ts';
import {
  type ClaimFile,
  buildClaimFile,
  checkClaimFile,
  claimOf,
  epochPhase,
  fetchEpochs,
  isClaimed,
  parseClaimFile,
  serializeClaimFile,
} from '@/lib/rewards.ts';
import { explainError } from '@/lib/send.ts';
import { SOL, type Localnet, initProtocol, startSurfnet } from './localnet.ts';

const HOUR = 3_600n;
let net: Localnet;
let publisher: TransactionSigner;
let alice: TransactionSigner;
let bob: TransactionSigner;
let mint: Address;
let file: ClaimFile;

const taxState = async () => (await fetchTaxState(net.rpc, await taxStatePda(mint), { commitment: 'confirmed' })).data;
const rejects = async (p: Promise<unknown>, message: string) => {
  try {
    await p;
  } catch (e) {
    assert.equal(explainError(e), message);
    return;
  }
  assert.fail(`doveva fallire con: ${message}`);
};

before(async () => {
  net = await startSurfnet();
  let feeReceiver: TransactionSigner;
  ({ feeReceiver, publisher } = await initProtocol(net));
  await net.rpc.requestAirdrop(publisher.address, SOL as never).send();
  const creator = await net.fund(5n);
  [alice, bob] = await Promise.all([net.fund(20n), net.fund(20n)]);

  const m = await generateKeyPairSigner();
  mint = m.address;
  await net.send(
    creator,
    await createLaunchIxs(creator, m, {
      name: 'Prova Ricompense',
      symbol: 'PRIC',
      uri: 'https://example.com/pric.json',
      taxBps: 500,
      split: { burnBps: 1_000, rewardsBps: 7_000, creatorBps: 1_000, liquidityBps: 1_000 },
      website: '',
      telegram: '',
      x: '',
    }),
  );
  await net.send(creator, await prepareTokenIxs(creator, mint));
  // Oltre la finestra anti-sniper, poi due acquisti e un trasferimento tassato.
  await net.timeTravel(HOUR);
  for (const who of [alice, bob]) await net.send(who, await buyIxs(who, mint, feeReceiver!.address, 2n * SOL, 0n));
  const [from, to] = [await ata(alice.address, mint), await ata(bob.address, mint)];
  const amount = BigInt((await net.rpc.getTokenAccountBalance(from, { commitment: 'confirmed' }).send()).value.amount) / 2n;
  await net.send(alice, [
    getCreateAssociatedTokenIdempotentInstruction({ payer: alice, ata: to, owner: bob.address, mint, tokenProgram: TOKEN_2022 }),
    getTransferCheckedInstruction({ source: from, mint, destination: to, authority: alice, amount, decimals: 6 }, { programAddress: TOKEN_2022 }),
  ]);
  await net.send(alice, await collectTaxesIxs(mint, await fetchWithheldAccounts(net.rpc, mint)));
});

after(() => net?.stop());

test('il publisher pubblica la radice; il file delle righe coincide con quella on-chain', async () => {
  const pending = (await taxState()).rewardsPending;
  assert.ok(pending > 1_000n, `quota ricompense raccolta: ${pending}`);
  // Il primo periodo deve durare almeno 24 ore dalla creazione del token.
  await net.timeTravel(25n * HOUR);
  const now = await clusterTime(net.rpc);
  const dataHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dati del periodo 0')));
  const built = await buildClaimFile({ mint, epoch: 0n, periodStart: 0n, periodEnd: now - 60n, dataHash }, [
    { wallet: alice.address, amount: (pending * 2n) / 5n },
    { wallet: bob.address, amount: pending / 2n },
  ]);
  await net.send(publisher, await publishRewardEpochIxs(publisher, mint, built));
  // L'app legge il file come lo scaricherebbe un utente.
  file = parseClaimFile(JSON.parse(serializeClaimFile(built)));

  const [row] = await fetchEpochs(net.rpc, mint);
  assert.equal(row.epoch.total, file.total);
  assert.deepEqual(await checkClaimFile(file, mint, row.epoch), []);
  assert.equal(epochPhase(row.epoch, await clusterTime(net.rpc)), 'contestabile');
  const t = await taxState();
  assert.equal(t.rewardsPending, pending - file.total);
  assert.equal(t.rewardsReserved, file.total);
});

test('nelle 24 ore di contestazione il claim è rifiutato', async () => {
  const r = (await claimOf(file, alice.address, file.root))!;
  await rejects(
    net.send(alice, await claimRewardIxs(alice, mint, { epoch: 0n, ...r })),
    'Finestra di contestazione in corso: i claim non sono ancora aperti',
  );
});

test('dopo 24 ore ognuno riscuote la sua riga, intera e una sola volta; la riga di un altro non vale', async () => {
  await net.timeTravel(25n * HOUR);
  const [row] = await fetchEpochs(net.rpc, mint);
  assert.equal(epochPhase(row.epoch, await clusterTime(net.rpc)), 'aperto');

  // La riga di Alice non vale per un altro wallet.
  const stranger = await net.fund(1n);
  const ra = (await claimOf(file, alice.address, file.root))!;
  await rejects(net.send(stranger, await claimRewardIxs(stranger, mint, { epoch: 0n, ...ra })), 'Prova di Merkle non valida');

  for (const who of [alice, bob]) {
    const r = (await claimOf(file, who.address, new Uint8Array(row.epoch.root)))!;
    const dest = await ata(who.address, mint);
    const before = await net.tokenBalance(dest);
    await net.send(who, await claimRewardIxs(who, mint, { epoch: 0n, ...r }));
    assert.equal((await net.tokenBalance(dest)) - before, r.amount, 'senza tassa');
    assert.equal(await isClaimed(net.rpc, row.address, r.index), true);
  }
  const t = await taxState();
  assert.equal(t.rewardsReserved, 0n);
  assert.equal(t.totalRewardsClaimed, file.total);

  // Secondo claim della stessa riga: la ricevuta esiste già.
  await rejects(net.send(alice, await claimRewardIxs(alice, mint, { epoch: 0n, ...ra })), 'Già fatto: questa operazione risulta già eseguita');
});
