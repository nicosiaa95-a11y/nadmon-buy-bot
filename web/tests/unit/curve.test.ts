// Valori attesi presi dai test Rust di `jar_common::curve` (stessa aritmetica).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialCurve, quoteBuy, quoteSell, fee, CURVE_TOKENS, previewBuy, tokenTax } from '../../src/lib/curve.ts';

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
