// Andamento del Rift. Quattro dati, le stesse regole dell'anteprima su ncatworld.com:
//   liquidità → livello del lago · volume 24h → aurore · holder → esploratori e finestre · quota dei primi 10 → pianeta (e gravità).
// La simulazione è una funzione dell'orario: tutti i giocatori vedono lo stesso mondo nello stesso momento.
import { clamp, lerp, smooth, hash, noise, damp, fmtMoney } from '../core/util.js';

export const CYCLE = 480; // secondi (8 minuti)
const PH = [['secca', 0, .24], ['risalita', .24, .40], ['piena', .40, .76], ['riflusso', .76, .92], ['secca', .92, 1.24]];
export const PHASE = {
  secca: { nome: 'Secca', breve: 'Il lago si è ritirato', dove: 'Il fondale è scoperto: si passa sotto il ponte.' },
  risalita: { nome: 'Risalita', breve: 'L’acqua sta salendo', dove: 'Gli scambi accelerano e il cielo si accende.' },
  piena: { nome: 'Piena', breve: 'Il lago è colmo', dove: 'A nuoto arrivi dietro la cascata.' },
  riflusso: { nome: 'Riflusso', breve: 'L’acqua sta scendendo', dove: 'Tra poco riemerge il fondale.' },
};
/** i quattro dati, con nome nel mondo, colore del grafico e spiegazione breve */
export const SERIE = [
  { k: 'liquidity', n: 'Lago', d: 'liquidità', c: '#0fa8b0', t: 'Più liquidità, più acqua nel lago.', f: fmtMoney },
  { k: 'volume', n: 'Aurore', d: 'scambi in 24 ore', c: '#c44fe6', t: 'Sopra i mille dollari il cielo si accende.', f: fmtMoney },
  { k: 'holders', n: 'Esploratori', d: 'chi tiene NCAT', c: '#c98a1a', t: 'Più persone tengono NCAT, più esploratori arrivano.', f: v => String(Math.round(v)) },
  { k: 'top', n: 'Pianeta', d: 'quota dei primi 10', c: '#6f86ff', t: 'Più pesano loro, più il pianeta è vicino e tu leggero.', f: v => Math.round(v) + '%' },
];
export function simulate(ms) {
  const s = ms / 1000, i = Math.floor(s / CYCLE), u = s / CYCLE - i, r = k => hash(i, k), wob = noise(s / 37, 1.5) - .5;
  const shape = smooth(.24, .40, u) * (1 - smooth(.76, .92, u));
  const burst = Math.exp(-(((u - .40) / .15) ** 2)) * (.84 + .28 * r(2)) + Math.exp(-(((u - .81) / .075) ** 2)) * (.76 + .3 * r(3));
  return {
    time: ms, liquidity: 1900 + 1000 * noise(s / 90, 8) + shape * (.88 + .12 * r(1)) * 47800 + wob * 1600 * shape,
    volume: 380 * 10 ** (clamp(burst, 0, 1.12) * 2.05) * (1 + .12 * wob),
    holders: Math.round(9 + 14 * noise(s / 260, 3.3) + 5 * smooth(.2, .5, u) * (1 - smooth(.8, 1, u))),
    top: 23 + 9 * noise(s / 300, 7) + 34 * smooth(.50, .58, u) * (1 - smooth(.90, .98, u)),
  };
}
export function phaseAt(ms) { const u = ms / 1000 / CYCLE % 1, p = PH.find(q => u >= q[1] && u < q[2]) || PH[0], n = PH[(PH.indexOf(p) + 1) % 4]; return { id: p[0], next: p[1] > .9 ? 'risalita' : n[0], left: (p[2] - u) * CYCLE }; }
// Formule del sito (rift.js): soglie 3.000–50.000 $ per il lago, 1.000 $ per le aurore, curva del pianeta.
export function derive(d) {
  const water = clamp((d.liquidity - 3000) / 47000), aurora = d.volume >= 1000 ? Math.min(1, .36 + .32 * Math.log10(d.volume / 1000)) : 0, g = Math.min(1, d.top / 100);
  return { water, level: .6 + 7.9 * water, aurora, planet: 1 + 63 / 73 * (.2 * g + .8 / (1 + Math.exp(-20 * (g - .5)))), gravity: lerp(1, .54, smooth(.32, .52, g)), holders: d.holders, near: g >= .45 };
}
// Ultima lettura pubblicata dal sito (rift-history.json e rift-ledger.json)
export const ARC = { time: 1797447478000, block: 36708648, liquidity: 2533.977955454769, volume: 16.28, holders: 1, top: .609 };

export const trend = {
  source: 'sim', offset: 0, live: null, force: null, liveHist: [],
  view: { water: 0, level: .6, aurora: 0, planet: 1, gravity: 1, holders: 12 }, raw: null, phase: null,
  now() { return Date.now() + this.offset; },
  read(ms = this.now()) { if (this.source === 'arc') return { ...ARC }; if (this.source === 'live' && this.live) return { ...this.live }; return simulate(ms); },
  update(dt, snap) {
    const t = this.now(); this.raw = this.read(t); let d = derive(this.raw); if (this.force) d = { ...d, ...this.force }; const v = this.view, k = snap ? 1e4 : 1;
    v.water = damp(v.water, d.water, .9 * k, dt); v.level = .6 + 7.9 * v.water; v.aurora = damp(v.aurora, d.aurora, .8 * k, dt); v.planet = damp(v.planet, d.planet, .6 * k, dt); v.gravity = damp(v.gravity, d.gravity, 1.2 * k, dt); v.holders = d.holders;
    if (this.source === 'sim' && !this.force) this.phase = phaseAt(t); else { const w = d.water; this.phase = { id: w < .16 ? 'secca' : w > .8 ? 'piena' : w > v.water + .01 ? 'risalita' : 'riflusso', next: null, left: null }; }
    this.open = { porta: v.level < 2.1, grotta: v.level > 7.5, aurora: v.aurora > .54, luna: v.gravity < .72 };
    return v;
  },
  history(n = 48, span = CYCLE * 1.5) { if (this.source === 'live') return this.liveHist.slice(-n); const t = this.now(), o = []; for (let i = 0; i < n; i++) o.push(simulate(t - span * 1000 * (1 - i / (n - 1)))); return o; },
  forecast(n = 24, span = CYCLE * .6) { if (this.source !== 'sim') return []; const t = this.now(), o = []; for (let i = 0; i < n; i++) o.push(simulate(t + span * 1000 * (i / (n - 1)))); return o; },
};
