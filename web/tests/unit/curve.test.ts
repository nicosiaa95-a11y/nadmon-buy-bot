// Valori attesi presi dai test Rust di `jar_common::curve` (stessa aritmetica).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialCurve, quoteBuy, quoteSell, fee, CURVE_TOKENS, previewBuy, tokenTax, buyFeeBps, splitFee, SNIPER_MAX_TOKENS } from '../../src/lib/curve.ts';

test('acquisto e vendita simmetrici sulla curva iniziale', () => {
  const c = initialCurve();
  const { tokens, used } = quoteBuy(c, 1_000_000_000n);
  assert.equal(used, 1_000_000_000n);
  assert.equal(tokens, (c.virtualToken * 1_000_000_000n) / (c.virtualSol + 1_000_000_000n));
  const after = { ...c, virtualSol: c.virtualSol + used, realSol: used, virtualToken: c.virtualToken - tokens, realToken: c.realToken - tokens };
  const back = quoteSell(after, tokens);
  assert.ok(back <= used && used - back <= 1n);
});

test('acquisto oltre la curva: solo i token rimasti e i SOL necessari', () => {
  const c = initialCurve();
  const { tokens, used } = quoteBuy(c, 1_000n * 1_000_000_000n);
  assert.equal(tokens, CURVE_TOKENS);
  assert.ok(used < 1_000n * 1_000_000_000n);
});

test('commissione e tassa arrotondate come on-chain', () => {
  assert.equal(fee(1_000n, 100n), 10n);
  assert.equal(fee(99n, 100n), 0n);
  assert.equal(tokenTax(1n, 100n), 1n);
  const p = previewBuy(initialCurve(), 1_000_000_000n, 300n);
  assert.equal(p.received + p.tax, p.tokens);
  assert.equal(p.solSpent, 1_000_000_000n - fee(1_000_000_000n, 100n) + p.protocolFee);
});

test('anti-sniper: commissione dal 50% all\'1% in 30 minuti (come jar_common)', () => {
  assert.equal(buyFeeBps(0n), 5_000n);
  assert.equal(buyFeeBps(-5n), 5_000n);
  assert.equal(buyFeeBps(900n), 100n + (4_900n * 900n) / 1_800n);
  assert.equal(buyFeeBps(1_799n), 102n);
  assert.equal(buyFeeBps(1_800n), 100n);
  for (let t = 0n; t < 1_800n; t += 60n) assert.ok(buyFeeBps(t) >= buyFeeBps(t + 60n));
});

test('ripartizione esatta delle commissioni, arrotondamento al buyback', () => {
  assert.deepEqual(splitFee(10n, 10n), { toReceiver: 5n, toBuyback: 5n });
  assert.deepEqual(splitFee(11n, 11n), { toReceiver: 5n, toBuyback: 6n });
  assert.deepEqual(splitFee(500n, 10n), { toReceiver: 5n, toBuyback: 495n });
  for (const [t, b] of [[0n, 0n], [7n, 9n], [123_457n, 2_469n]]) {
    const r = splitFee(t, b);
    assert.equal(r.toReceiver + r.toBuyback, t);
  }
});

// 1M token costano ≈ 0,028 SOL netti sulla curva iniziale.
test('anti-sniper: 0,02 SOL al secondo 0 pagano il 50%, 0,1 SOL superano il tetto', () => {
  const p = previewBuy(initialCurve(), 20_000_000n, 100n, 0n);
  assert.equal(p.feeBps, 5_000n);
  assert.ok(!p.overCap && p.tokens <= SNIPER_MAX_TOKENS);
  assert.ok(p.buybackFee > p.protocolFee / 2n);
  assert.ok(previewBuy(initialCurve(), 100_000_000n, 100n, 0n).overCap);
  assert.ok(!previewBuy(initialCurve(), 100_000_000n, 100n).overCap);
});
