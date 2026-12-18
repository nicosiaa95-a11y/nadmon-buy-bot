// Copia esatta della curva di `crates/jar_common/src/curve.rs` (stessi arrotondamenti), per
// mostrare i preventivi prima della firma. Il programma ricalcola tutto on-chain: questi
// numeri servono solo a impostare `min_out` e a informare l'utente.

export const LAUNCH_DECIMALS = 6;
const UNIT = 1_000_000n;
export const LAUNCH_SUPPLY = 1_000_000_000n * UNIT;
export const CURVE_TOKENS = 793_100_000n * UNIT;
export const LP_TOKENS = LAUNCH_SUPPLY - CURVE_TOKENS;
export const VIRTUAL_TOKEN_INIT = 1_073_000_000n * UNIT;
export const VIRTUAL_SOL_INIT = 30n * 1_000_000_000n;
export const CURVE_FEE_BPS = 100n;
export const GRADUATION_FEE_BPS = 150n;
/** Anti-sniper (ADR 0011): finestra di 30 minuti, commissione dal 50% all'1%, max 1M token per acquisto. */
export const SNIPER_WINDOW_SECS = 1_800n;
export const SNIPER_START_FEE_BPS = 5_000n;
export const SNIPER_MAX_TOKENS = 1_000_000n * 1_000_000n;
/** Quota delle commissioni della piattaforma che va al buyback & burn di JAR. */
export const BUYBACK_SHARE_BPS = 5_000n;
const BPS = 10_000n;

export type Curve = {
  virtualSol: bigint;
  virtualToken: bigint;
  realSol: bigint;
  realToken: bigint;
};

export class CurveError extends Error {}

export const initialCurve = (): Curve => ({
  virtualSol: VIRTUAL_SOL_INIT,
  virtualToken: VIRTUAL_TOKEN_INIT,
  realSol: 0n,
  realToken: CURVE_TOKENS,
});

export const fee = (amount: bigint, bps: bigint) => (amount * bps) / BPS;
const divCeil = (a: bigint, b: bigint) => (a + b - 1n) / b;

/** Token ottenuti e lamport usati per `solIn` netti (senza commissione). */
export function quoteBuy(c: Curve, solIn: bigint): { tokens: bigint; used: bigint } {
  if (solIn === 0n) throw new CurveError('ZeroAmount');
  if (c.realToken === 0n) throw new CurveError('SoldOut');
  const out = (c.virtualToken * solIn) / (c.virtualSol + solIn);
  if (out >= c.realToken) {
    const t = c.realToken;
    const used = divCeil(c.virtualSol * t, c.virtualToken - t);
    return { tokens: t, used: used < solIn ? used : solIn };
  }
  if (out === 0n) throw new CurveError('ZeroAmount');
  return { tokens: out, used: solIn };
}

/** Lamport lordi restituiti dalla curva per `tokens` effettivamente ricevuti. */
export function quoteSell(c: Curve, tokens: bigint): bigint {
  if (tokens === 0n) throw new CurveError('ZeroAmount');
  if (c.realToken + tokens > CURVE_TOKENS) throw new CurveError('TooManyTokens');
  const out = (c.virtualSol * tokens) / (c.virtualToken + tokens);
  if (out === 0n) throw new CurveError('ZeroAmount');
  return out < c.realSol ? out : c.realSol;
}

/** Tassa Token-2022 (arrotondata per eccesso, con tetto). */
export const tokenTax = (amount: bigint, taxBps: bigint, maxFee: bigint = 2n ** 64n - 1n) => {
  if (taxBps === 0n || amount === 0n) return 0n;
  const raw = divCeil(amount * taxBps, BPS);
  return raw < maxFee ? raw : maxFee;
};

/** Preventivo completo di un acquisto: commissione 1%, curva, tassa del token. */
/** Commissione d'acquisto in bps dopo `elapsed` secondi dal lancio (come `jar_common::curve::buy_fee_bps`). */
export function buyFeeBps(elapsed: bigint): bigint {
  if (elapsed >= SNIPER_WINDOW_SECS) return CURVE_FEE_BPS;
  const left = SNIPER_WINDOW_SECS - (elapsed < 0n ? 0n : elapsed);
  return CURVE_FEE_BPS + ((SNIPER_START_FEE_BPS - CURVE_FEE_BPS) * left) / SNIPER_WINDOW_SECS;
}

export const inSniperWindow = (elapsed: bigint) => elapsed < SNIPER_WINDOW_SECS;

/** Ripartizione di una commissione: metà della base a `fee_receiver`, il resto al buyback JAR. */
export function splitFee(total: bigint, base: bigint): { toReceiver: bigint; toBuyback: bigint } {
  const b = base < total ? base : total;
  const toReceiver = b - (b * BUYBACK_SHARE_BPS + BPS - 1n) / BPS;
  return { toReceiver, toBuyback: total - toReceiver };
}

/**
 * Preventivo di un acquisto. `elapsed` = secondi dalla creazione del lancio (default: fuori
 * dalla finestra anti-sniper). `overCap` = l'acquisto verrebbe rifiutato on-chain (`SniperCap`).
 */
export function previewBuy(c: Curve, solIn: bigint, taxBps: bigint, elapsed: bigint = SNIPER_WINDOW_SECS) {
  const p = previewBuyAtFee(c, solIn, taxBps, buyFeeBps(elapsed));
  return { ...p, overCap: inSniperWindow(elapsed) && p.tokens > SNIPER_MAX_TOKENS };
}

/** Come `previewBuy`, con la commissione in bps già nota (es. letta dall'evento `CurveTrade`). */
export function previewBuyAtFee(c: Curve, solIn: bigint, taxBps: bigint, feeBps: bigint) {
  const net = solIn - fee(solIn, feeBps);
  const { tokens, used } = quoteBuy(c, net);
  const protocolFee = fee(used, feeBps);
  const { toBuyback } = splitFee(protocolFee, fee(used, CURVE_FEE_BPS));
  const tax = tokenTax(tokens, taxBps);
  return { tokens, used, received: tokens - tax, tax, solSpent: used + protocolFee, protocolFee, buybackFee: toBuyback, feeBps };
}

/** Preventivo di una vendita: tassa del token, curva, commissione 1%. */
export function previewSell(c: Curve, tokensIn: bigint, taxBps: bigint) {
  const tax = tokenTax(tokensIn, taxBps);
  const gross = quoteSell(c, tokensIn - tax);
  const protocolFee = fee(gross, CURVE_FEE_BPS);
  const { toBuyback } = splitFee(protocolFee, protocolFee);
  return { solOut: gross - protocolFee, gross, protocolFee, buybackFee: toBuyback, tax };
}

/** Stato della curva dopo un acquisto (come `Curve::apply_buy`). */
export const applyBuy = (c: Curve, tokens: bigint, used: bigint): Curve => ({
  virtualSol: c.virtualSol + used,
  virtualToken: c.virtualToken - tokens,
  realSol: c.realSol + used,
  realToken: c.realToken - tokens,
});

/** Prezzo marginale in lamport per token intero (10^6 unità). */
export const spotPrice = (c: Curve) => (c.virtualSol * UNIT) / c.virtualToken;

/** Avanzamento verso la graduation, in percentuale con due decimali. */
export const progressBps = (c: Curve) => ((CURVE_TOKENS - c.realToken) * BPS) / CURVE_TOKENS;
