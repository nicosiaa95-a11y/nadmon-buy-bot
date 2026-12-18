// Test on-chain delle azioni dell'app (`src/lib/actions.ts`) su un validatore locale vero,
// con i programmi JAR compilati e Raydium CPMM reale. Ogni importo atteso viene dai preventivi
// dell'app (`src/lib/curve.ts`) e deve coincidere al lamport con quanto succede on-chain.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { type Address, type TransactionSigner, generateKeyPairSigner, getProgramDerivedAddress, getAddressEncoder, address } from '@solana/kit';
import { getInitializeInstructionAsync } from '@/clients/jar_governance/index.ts';
import { fetchLaunch, getCurveTradeEventDiscriminatorBytes, getCurveTradeEventDecoder } from '@/clients/jar_launchpad/index.ts';
import { fetchLockPosition } from '@/clients/jar_vault/index.ts';
import {
  buyIxs,
  burnIxs,
  claimCreatorIxs,
  collectTaxesIxs,
  createLaunchIxs,
  graduateIxs,
  initSolBuybackIxs,
  lockIxs,
  prepareTokenIxs,
  sellIxs,
  withdrawIxs,
} from '@/lib/actions.ts';
import {
  type Curve,
  GRADUATION_FEE_BPS,
  SNIPER_MAX_TOKENS,
  applyBuy,
  buyFeeBps,
  fee,
  previewBuy,
  previewBuyAtFee,
  previewSell,
  splitFee,
} from '@/lib/curve.ts';
import { GOVERNANCE, MODULE_LAUNCHPAD, MODULE_TAX, MODULE_VAULT, ata, curveVault, launchPda, pausePda, poolAddresses, positionPda } from '@/lib/jar.ts';
import { SOL, type Localnet, startLocalnet } from './localnet.ts';
import { fetchLaunches, fetchPositions, fetchToken, fetchTransparency, fetchWithheldAccounts } from '@/lib/data.ts';
import { explainError } from '@/lib/send.ts';

const TAX_BPS = 300n;
const UNIT = 1_000_000n;
const LOADER = address('BPFLoaderUpgradeab1e11111111111111111111111');

let net: Localnet;
let feeReceiver: TransactionSigner;
let treasury: Address;
let creator: TransactionSigner;
let trader: TransactionSigner;
let mint: Address;

const curveOf = (l: { virtualSol: bigint; virtualToken: bigint; realSol: bigint; realToken: bigint }): Curve => ({
  virtualSol: l.virtualSol,
  virtualToken: l.virtualToken,
  realSol: l.realSol,
  realToken: l.realToken,
});
const launch = async () => (await fetchLaunch(net.rpc, await launchPda(mint), { commitment: 'confirmed' })).data;
const clusterTime = async () => {
  const slot = await net.rpc.getSlot({ commitment: 'confirmed' }).send();
  return (await net.rpc.getBlockTime(slot).send()) ?? 0n;
};
const curveTrades = async (sig: string) => {
  const disc = getCurveTradeEventDiscriminatorBytes();
  const { data, blockTime } = await net.txEvents(sig);
  const events = data
    .filter((d) => disc.every((b, i) => d[i] === b))
    .map((d) => getCurveTradeEventDecoder().decode(d));
  return { events, blockTime };
};

before(async () => {
  net = await startLocalnet();
  const d = net.deployer;
  await net.rpc.requestAirdrop(d.address, (10n * SOL) as never).send();
  while ((await net.balance(d.address)) === 0n) await new Promise((r) => setTimeout(r, 300));
  feeReceiver = await net.fund(1n);
  const [admin, publisher, g1, g2, g3] = await Promise.all([1, 2, 3, 4, 5].map(() => generateKeyPairSigner()));
  const [programData] = await getProgramDerivedAddress({
    programAddress: LOADER,
    seeds: [getAddressEncoder().encode(GOVERNANCE)],
  });
  await net.send(d, [
    await getInitializeInstructionAsync({
      authority: d,
      programData,
      pauseVault: await pausePda(MODULE_VAULT),
      pauseLaunchpad: await pausePda(MODULE_LAUNCHPAD),
      pauseTax: await pausePda(MODULE_TAX),
      admin: admin.address,
      guardians: [g1.address, g2.address, g3.address],
      threshold: 2,
      timelockSecs: 2n * 86_400n,
      rewardPublisher: publisher.address,
      feeReceiver: feeReceiver.address,
    }),
  ]);
  await net.send(d, await initSolBuybackIxs(d));
  treasury = (await getProgramDerivedAddress({
    programAddress: address('9w92FXrSk7cE6hTmfJzaZxKLdQRXXgXGyf5SYan4VuPm'),
    seeds: [new TextEncoder().encode('sol_treasury')],
  }))[0];
  creator = await net.fund(5n);
  trader = await net.fund(400n);
});

after(() => net?.stop());

test('crea token e lancio in una transazione, poi prepara i conti del token', async () => {
  const m = await generateKeyPairSigner();
  mint = m.address;
  await net.send(
    creator,
    await createLaunchIxs(creator, m, {
      name: 'Prova App',
      symbol: 'PAPP',
      uri: 'https://example.com/papp.json',
      taxBps: Number(TAX_BPS),
      split: { burnBps: 2_000, rewardsBps: 5_000, creatorBps: 2_000, liquidityBps: 1_000 },
      website: 'https://example.com',
      telegram: '',
      x: '',
    }),
  );
  await net.send(creator, await prepareTokenIxs(creator, mint));
  const l = await launch();
  assert.equal(l.status, 0);
  assert.equal(l.creator, creator.address);
  assert.equal(await net.tokenBalance(await curveVault(mint)), 1_000_000_000n * UNIT);
});

test('acquisto nella finestra anti-sniper: commissione alta, importi identici al preventivo', async () => {
  const before = await launch();
  const solIn = SOL / 50n;
  const [fr0, tr0] = [await net.balance(feeReceiver.address), await net.balance(treasury)];
  const sig = await net.send(trader, await buyIxs(trader, mint, feeReceiver.address, solIn, 1n));
  const { events, blockTime } = await curveTrades(sig);
  assert.equal(events.length, 1);
  const ev = events[0];
  const elapsed = blockTime - before.createdAt;
  // L'ora del blocco può differire di qualche secondo dall'orologio del programma.
  assert.ok(ev.feeBps > 100 && BigInt(ev.feeBps) <= buyFeeBps(elapsed - 10n) && BigInt(ev.feeBps) >= buyFeeBps(elapsed + 10n));
  const p = previewBuyAtFee(curveOf(before), solIn, TAX_BPS, BigInt(ev.feeBps));
  assert.equal(ev.tokens, p.tokens);
  assert.equal(ev.sol, p.used);
  assert.equal(ev.fee, p.protocolFee);
  assert.equal(ev.buybackFee, p.buybackFee);
  assert.equal((await net.balance(feeReceiver.address)) - fr0, p.protocolFee - p.buybackFee);
  assert.equal((await net.balance(treasury)) - tr0, p.buybackFee);
  assert.equal(await net.tokenBalance(await ata(trader.address, mint)), p.received);
});

test('nella finestra un acquisto oltre 1 milione di token viene rifiutato', async () => {
  const c = curveOf(await launch());
  assert.ok(previewBuy(c, SOL / 10n, TAX_BPS, 0n).overCap);
  const held = await net.tokenBalance(await ata(trader.address, mint));
  await assert.rejects(net.send(trader, await buyIxs(trader, mint, feeReceiver.address, SOL / 10n, 1n)));
  assert.equal(await net.tokenBalance(await ata(trader.address, mint)), held);
});

test('vendita: 1% diviso a metà tra fee_receiver e buyback, importi del preventivo', async () => {
  const before = await launch();
  const src = await ata(trader.address, mint);
  const tokensIn = (await net.tokenBalance(src)) / 4n;
  const [fr0, tr0, sol0] = [await net.balance(feeReceiver.address), await net.balance(treasury), await net.balance(trader.address)];
  const p = previewSell(curveOf(before), tokensIn, TAX_BPS);
  const sig = await net.send(trader, await sellIxs(trader, mint, feeReceiver.address, tokensIn, p.solOut));
  const ev = (await curveTrades(sig)).events[0];
  assert.equal(ev.isBuy, false);
  assert.equal(ev.sol, p.gross);
  assert.equal(ev.fee, p.protocolFee);
  assert.equal(ev.buybackFee, p.buybackFee);
  assert.equal((await net.balance(feeReceiver.address)) - fr0, p.protocolFee - p.buybackFee);
  assert.equal((await net.balance(treasury)) - tr0, p.buybackFee);
  assert.equal((await net.balance(trader.address)) - sol0, p.solOut - 5_000n);
});

test('lock senza tassa con beneficiario, poi prelievo del beneficiario allo sblocco', async () => {
  const beneficiary = await net.fund(1n);
  const amount = 1_000n * UNIT;
  const unlockTs = (await clusterTime()) + 8n;
  await net.send(
    trader,
    await lockIxs(trader, mint, { nonce: 1n, amount, cliffTs: unlockTs, unlockTs, beneficiary: beneficiary.address }),
  );
  const pos = await positionPda(trader.address, mint, 1n);
  const p = (await fetchLockPosition(net.rpc, pos, { commitment: 'confirmed' })).data;
  assert.equal(p.beneficiary, beneficiary.address);
  assert.equal(p.amount, amount - fee(amount, 100n)); // solo l'1% JAR, nessuna tassa del token
  const listed = await fetchPositions(net.rpc, mint, beneficiary.address, await clusterTime());
  assert.equal(listed.length, 1);
  assert.equal(listed[0].address, pos);
  assert.equal(listed[0].withdrawable, 0n);
  await assert.rejects(net.send(beneficiary, await withdrawIxs(beneficiary, mint, pos, p.amount)));
  while ((await clusterTime()) < unlockTs + 2n) await new Promise((r) => setTimeout(r, 1_000));
  const ready = await fetchPositions(net.rpc, mint, beneficiary.address, await clusterTime());
  assert.equal(ready[0].withdrawable, p.amount);
  await net.send(beneficiary, await withdrawIxs(beneficiary, mint, pos, ready[0].withdrawable));
  assert.equal((await fetchPositions(net.rpc, mint, beneficiary.address, await clusterTime())).length, 0);
  assert.equal(await net.tokenBalance(await ata(beneficiary.address, mint)), p.amount);
});

test('burn: l\'offerta del token scende esattamente', async () => {
  const supply = async () => BigInt((await net.rpc.getTokenSupply(mint, { commitment: 'confirmed' }).send()).value.amount);
  const s0 = await supply();
  await net.send(trader, await burnIxs(trader, mint, 500n * UNIT));
  assert.equal(s0 - (await supply()), 500n * UNIT);
});

test('raccolta delle tasse e riscossione della quota del creatore', async () => {
  const withheld = await fetchWithheldAccounts(net.rpc, mint);
  assert.ok(withheld.includes(await ata(trader.address, mint)));
  await net.send(creator, await collectTaxesIxs(mint, withheld));
  assert.deepEqual(await fetchWithheldAccounts(net.rpc, mint), []);
  await net.send(creator, await claimCreatorIxs(creator, mint));
  assert.ok((await net.tokenBalance(await ata(creator.address, mint))) > 0n);
});

test('uno sniper riempie la curva nella finestra (max 1M token a volta), poi graduation su Raydium', async () => {
  const tr0 = await net.balance(treasury);
  const dest = await ata(trader.address, mint);
  let rounds = 0;
  for (;;) {
    const l = await launch();
    if (l.status !== 0) break;
    assert.ok(rounds++ < 400, 'troppe transazioni');
    // Preventivi con la commissione più bassa possibile tra poco: più token per SOL, quindi
    // sicuri sotto il tetto anche se la commissione reale scende durante l'invio.
    // Stima prudente in due sensi: la dimensione si calcola con la commissione più bassa
    // possibile (più token per SOL), l'avanzamento simulato con la più alta (curva meno
    // avanzata, prezzo più basso). Così ogni acquisto reale resta sotto il tetto.
    const elapsed = (await clusterTime()) - l.createdAt;
    const low = elapsed + 120n;
    const high = elapsed > 60n ? elapsed - 60n : 0n;
    let c = curveOf(l);
    const ixs = [];
    const perTx = c.realToken < 30_000_000n * UNIT ? 1 : 10;
    for (let i = 0; i < perTx && c.realToken > 0n; i++) {
      let lo = 1n;
      let hi = 50n * SOL;
      while (lo < hi) {
        const mid = (lo + hi + 1n) / 2n;
        if (previewBuy(c, mid, TAX_BPS, low).tokens <= (SNIPER_MAX_TOKENS * 9n) / 10n) lo = mid;
        else hi = mid - 1n;
      }
      const [, buy] = await buyIxs(trader, mint, feeReceiver.address, lo, 0n);
      ixs.push(buy);
      const p = previewBuy(c, lo, TAX_BPS, high);
      c = applyBuy(c, p.tokens, p.used);
    }
    await net.send(trader, ixs);
  }
  const done = await launch();
  assert.equal(done.status, 1);
  assert.ok(done.realToken === 0n);
  assert.ok((await net.tokenBalance(dest)) > 0n);
  assert.ok((await net.balance(treasury)) > tr0);

  const tr1 = await net.balance(treasury);
  const realSol = done.realSol;
  const caller = await net.fund(2n);
  await net.send(caller, await graduateIxs(caller, mint, feeReceiver.address));
  const g = await launch();
  assert.equal(g.status, 2);
  const pool = await poolAddresses(mint);
  assert.equal(g.pool, pool.state);
  const lpSupply = BigInt((await net.rpc.getTokenSupply(pool.lpMint, { commitment: 'confirmed' }).send()).value.amount);
  assert.equal(lpSupply, 0n, 'LP bruciati');
  const gradFee = fee(realSol, GRADUATION_FEE_BPS);
  assert.equal((await net.balance(treasury)) - tr1, splitFee(gradFee, gradFee).toBuyback);
  assert.ok((await net.tokenBalance(pool.tokenVault)) > 0n);
});

test('dati dell\'app: elenco dei lanci, scheda del token, trasparenza', async () => {
  const rows = await fetchLaunches(net.rpc);
  const row = rows.find((r) => r.launch.mint === mint);
  assert.ok(row);
  assert.equal(row.meta.name, 'Prova App');
  assert.equal(row.meta.symbol, 'PAPP');
  assert.equal(row.progressBps, 10_000n);
  const t = await fetchToken(net.rpc, mint);
  assert.equal(t.launch?.status, 2);
  assert.equal(t.record?.taxBps, Number(TAX_BPS));
  assert.equal(t.record?.split.creatorBps, 2_000);
  assert.equal(t.links?.website, 'https://example.com');
  assert.equal(t.feeReceiver, feeReceiver.address);
  assert.ok(t.tax && t.tax.totalCollected > 0n);
  const tr = await fetchTransparency(net.rpc);
  assert.equal(tr.treasuryAddress, treasury);
  assert.equal(tr.treasury, await net.balance(treasury));
  assert.equal(tr.config.guardianThreshold, 2);
  assert.equal(tr.pauses.length, 3);
  assert.ok(tr.buyback && tr.buyback.buybacks === 0n);
});

test('gli errori dei programmi arrivano all\'utente con il messaggio del programma', async () => {
  const err = await net.send(trader, await sellIxs(trader, mint, feeReceiver.address, 1n, 0n)).catch((e) => e);
  assert.ok(err instanceof Error);
  assert.ok(explainError(err).length > 0);
  assert.ok(!/^Transaction simulation failed$/.test(explainError(err)), explainError(err));
});
