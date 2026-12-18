// Formattazione degli importi (bigint → testo in italiano). Nessun arrotondamento nei calcoli:
// solo nella visualizzazione.
const fmt = (v: bigint, decimals: number, maxFrac: number) => {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const int = a / base;
  let frac = (a % base).toString().padStart(decimals, '0').slice(0, maxFrac).replace(/0+$/, '');
  const intStr = int.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '−' : ''}${intStr}${frac ? `,${frac}` : ''}`;
};

export const sol = (lamports: bigint, maxFrac = 4) => `${fmt(lamports, 9, maxFrac)} SOL`;
export const tokens = (units: bigint, maxFrac = 2) => fmt(units, 6, maxFrac);
/** Token LP di Raydium CPMM (9 decimali). */
export const lp = (units: bigint) => fmt(units, 9, 4);
export const pct = (bps: number | bigint, maxFrac = 2) => `${fmt(BigInt(bps), 2, maxFrac)}%`;
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** Testo inserito dall'utente → unità intere (es. "1,5" SOL → 1 500 000 000). */
export function parseAmount(text: string, decimals: number): bigint | null {
  const t = text.trim().replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d*)?$/.test(t)) return null;
  const [i, f = ''] = t.split('.');
  if (f.length > decimals) return null;
  return BigInt(i) * 10n ** BigInt(decimals) + BigInt(f.padEnd(decimals, '0') || '0');
}

export const date = (ts: bigint) =>
  new Date(Number(ts) * 1000).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' });

export function duration(secs: bigint | number) {
  const s = Math.max(0, Number(secs));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`;
}
