// L'arrangiatore: legge un tema e, battuta per battuta, decide chi suona che cosa. Niente audio qui: solo note, così si può controllare.
// Più il Rift è pieno, più strumenti entrano; in secca restano il canto e poche corde. Le aurore portano il vetro, il pianeta vicino gli echi.
import { TEMI, leggiCanto, leggiAccordi, scala, tonica } from './temi.js';
import { caso, STRUMENTI } from './sintesi.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
/** le note che danno il colore all'accordo, dalla più importante */
const colori = c => { const q = c.q, L = q.length >= 6 ? [q[1], q[3], q[5], q[4]] : q.length === 5 ? [q[1], q[3], q[4], q[2]] : q.length === 4 ? [q[1], q[3], q[2], q[0]] : [q[0], q[1], q[2], q[0]]; return L.map(x => (c.r + x) % 12); };
/** n note dell'accordo fra lo e hi, il più vicino possibile a quelle di prima e senza semitoni fra vicine */
export function disponi(c, lo, hi, n, prec) {
  const P = [...new Set(colori(c))].slice(0, Math.max(n, 3)); let b = null, bc = 1e9; const prova = (V, da) => { if (V.length === n) { let q = 0; for (let i = 1; i < n; i++) { const d = V[i] - V[i - 1]; if (d < 2) q += 30; else if (d > 9) q += d - 9; } if (prec) for (let i = 0; i < n; i++) q += Math.abs(V[i] - (prec[i] ?? prec.at(-1))) * .9; q += Math.abs((V[0] + V[n - 1]) / 2 - (lo + hi) / 2) * .35; for (const p of P.slice(0, 2)) if (!V.some(v => v % 12 === p)) q += 9; if (q < bc) { bc = q; b = V.slice(); } return; } for (let m = da; m <= hi; m++) if (P.includes(m % 12)) { V.push(m); prova(V, m + 1); V.pop(); } }; prova([], lo); return b || [lo];
}
const vicino = (pc, lo, hi, a) => { let b = lo, q = 1e9; for (let m = lo; m <= hi; m++) if (m % 12 === pc && Math.abs(m - a) < q) { q = Math.abs(m - a); b = m; } return b; };

// accompagnamenti: [croma, durata in crome, note (indici; -1 = pollice), forza]
const ACC = {
  pizzico: [[[0, 3, [-1], .85], [1, 3, [1], .5], [2, 3, [2], .62], [3, 3, [3], .5], [4, 3, [-2], .72], [5, 3, [2], .5], [6, 2, [3], .6], [7, 1, [1], .46]], [[0, 3, [-1], .85], [1, 3, [2], .5], [2, 3, [1], .6], [3, 3, [3], .52], [4, 3, [-2], .72], [5, 3, [1], .48], [6, 2, [2], .6], [7, 1, [3], .46]]],
  bossa: [[[0, 1.6, [1, 2, 3], .62], [3, 1.6, [1, 2, 3], .66], [6, 1.4, [1, 2, 3], .58]], [[2, 1.6, [1, 2, 3], .62], [5, 2.2, [1, 2, 3], .66]]],
  tappeto: [[[0, 7.6, [0, 1, 2, 3], .72], [5, 2.6, [2, 3], .34]], [[0, 5, [0, 1, 2, 3], .72], [4, 3.6, [1, 2, 3], .42]]],
  gocce: [[[0, 8, [0], .62], [2, 6, [2], .46], [4, 5, [1], .4], [6, 4, [3], .44]], [[0, 8, [0, 2], .55], [3, 6, [3], .46], [6, 4, [1], .36]]],
  valzer: [[[0, 5, [-1], .82], [2, 1.7, [1, 2, 3], .5], [4, 1.7, [1, 2, 3], .44]], [[0, 5, [-1], .8], [1, 4, [1], .44], [2, 4, [2], .54], [3, 3, [3], .48], [4, 2, [2], .5], [5, 1, [1], .4]]],
  culla: [[[0, 4, [0], .7], [2, 1.7, [1, 2, 3], .46], [4, 4, [-2], .58], [6, 1.7, [1, 2, 3], .42]], [[0, 4, [0], .7], [2, 2.5, [2, 3], .46], [4, 4, [-2], .58], [5, 2, [1], .36], [6, 2, [2, 3], .42]]],
  corsa: [[[0, 1, [0], .9], [1, 1, [2], .5], [2, 1, [1], .55], [3, 1, [3], .85], [4, 1, [1], .5], [5, 1, [2], .55], [6, 1, [3], .82], [7, 1, [2], .5]], [[0, 1, [0], .9], [1, 1, [3], .5], [2, 1, [2], .55], [3, 1, [1], .85], [4, 1, [3], .5], [5, 1, [2], .55], [6, 1, [1], .82], [7, 1, [3], .5]]],
};
// basso: [croma, durata, che cosa (r radice, q quinta, o ottava, v verso la prossima), forza]
const BAS = { calmo: [[[0, 3.6, 'r', 1], [4, 2.8, 'q', .72], [7, .9, 'v', .55]], [[0, 5.6, 'r', 1], [6, 1.8, 'q', .62]]], bossa: [[[0, 2.6, 'r', 1], [3, .9, 'q', .62], [4, 2.6, 'q', .86], [7, .9, 'r', .6]]], lungo: [[[0, 7.6, 'r', .95]], [[0, 5.6, 'r', .95], [6, 1.8, 'q', .5]]], valzer: [[[0, 4.4, 'r', .95]], [[0, 4.4, 'q', .85]]], corsa: [[[0, 1.4, 'r', 1], [2, .8, 'r', .6], [3, 1.4, 'q', .85], [5, .8, 'r', .6], [6, 1.4, 'o', .8]]] };
// percussioni: [croma, strumento, forza, da quanto è pieno il Rift si sente]
const RIT = {
  spazzole: [[[0, 'cassa', .5, .3], [0, 'spazzola', .34, .2], [2, 'spazzola', .62, .2], [4, 'spazzola', .34, .2], [5, 'cassa', .3, .6], [6, 'spazzola', .62, .2], [7, 'spazzola', .22, .5]]],
  mani: [[[0, 'cassa', .55, .3], [4, 'cassa', .5, .3], [2, 'mani', .32, .55], [6, 'mani', .34, .55], [1, 'uovo', .3, .2], [3, 'uovo', .42, .2], [5, 'uovo', .3, .2], [7, 'uovo', .42, .2], [0, 'uovo', .24, .4], [2, 'uovo', .3, .4], [4, 'uovo', .24, .4], [6, 'uovo', .3, .4]], [[0, 'cassa', .55, .3], [3, 'cassa', .34, .5], [4, 'cassa', .5, .3], [2, 'mani', .32, .55], [6, 'mani', .34, .55], [7, 'tocco', .3, .65], [1, 'uovo', .3, .2], [3, 'uovo', .42, .2], [5, 'uovo', .3, .2], [7, 'uovo', .42, .2], [2, 'uovo', .3, .4], [6, 'uovo', .3, .4]]],
  bossa: [[[0, 'legnetto', .5, .3], [3, 'legnetto', .5, .3], [6, 'legnetto', .5, .3], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 'uovo', i % 2 ? .24 : .38, .15]), [0, 'cassa', .42, .45], [3, 'cassa', .22, .45], [4, 'cassa', .42, .45], [7, 'cassa', .22, .45]], [[2, 'legnetto', .5, .3], [5, 'legnetto', .5, .3], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 'uovo', i % 2 ? .24 : .38, .15]), [0, 'cassa', .42, .45], [3, 'cassa', .22, .45], [4, 'cassa', .42, .45], [6, 'tocco', .26, .7], [7, 'tocco', .34, .7]]],
  sera: [[[0, 'cassa', .42, .3], [0, 'spazzola', .3, .15], [2, 'schiocco', .34, .35], [2, 'spazzola', .4, .15], [4, 'spazzola', .3, .15], [6, 'schiocco', .36, .35], [6, 'spazzola', .4, .15], [7, 'spazzola', .2, .5]]],
  valzer: [[[0, 'cassa', .4, .4], [2, 'uovo', .34, .2], [4, 'uovo', .3, .2]], [[0, 'cassa', .3, .4], [2, 'uovo', .34, .2], [3, 'uovo', .16, .5], [4, 'uovo', .3, .2]]],
  casa: [[[0, 'cassa', .34, .35], [2, 'uovo', .3, .1], [6, 'uovo', .3, .1], [6, 'legnetto', .2, .5], [7, 'uovo', .18, .3]]],
  corsa: [[[0, 'cassa', .8, 0], [3, 'cassa', .55, 0], [6, 'cassa', .5, 0], [2, 'mani', .5, 0], [6, 'mani', .5, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 'uovo', i % 2 ? .3 : .46, 0])], [[0, 'cassa', .8, 0], [3, 'cassa', .55, 0], [4, 'cassa', .4, 0], [2, 'mani', .5, 0], [6, 'mani', .5, 0], [5, 'tocco', .4, 0], [7, 'tocco', .5, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 'uovo', i % 2 ? .3 : .46, 0])]],
};
/** registro delle corde e degli accordi per strumento */
const REG = { chitarra: [50, 67], piano: [51, 68], marimba: [55, 70] };
/** quali suoni servono a un tema */
export const occorre = id => { const T = TEMI[id], S = new Set(['s:' + T.acc[0], 's:vetro', 's:' + T.contro, 's:' + T.luci]); for (const [v] of T.voci) S.add('s:' + v); if (T.bas) S.add('s:basso'); for (const P of RIT[T.rit] || []) for (const x of P) S.add('b:' + x[1]); if (T.rit) S.add('b:triangolo'); return [...S]; };

export class Spartito {
  constructor(id, seme = 1) {
    const T = this.T = TEMI[id]; this.id = id; this.r = caso(seme); this.giro = 0; this.coda = []; this.vAcc = null; this.vPad = null; this.vB = 38; this.croma = 30 / T.bpm; this.dura = this.croma * T.B8; this.scala = scala(T.tono); this.tonica = tonica(T.tono);
    this.S = {}; for (const k of ['A', 'A2', 'B', 'F']) if (T[k]) { const C = leggiAccordi(T[k][0]), M = leggiCanto(T[k][1], T.tono); this.S[k] = C.map((c, i) => ({ c, m: M[i] })); }
  }
  _giro(st) {
    const g = this.giro++, { S, T } = this, nV = T.voci.length, o = this.coda, A = X => X ? [...S.A.slice(0, S.A.length - X.length), ...X] : S.A, metti = (L, sez, voce, canta = 1, piu = 0) => L.forEach((b, i) => o.push({ ...b, sez, i, n: L.length, voce: canta ? T.voci[voce % nV] : null, voce2: T.voci[(voce + 1) % nV], piu }));
    if (T.forma === 'AABA') { metti(A(S.A2), 'A', g, 1, 0); metti(A(), 'A', g + 1, 1, .5); metti(S.B, 'B', g, 1, .3); metti(A(), 'A', g + 1, 1, 1); return; }
    const w = T.B8 === 6 ? 2 : 1; if (!g) metti(S.A.slice(0, 2 * w), 'I', 0, 0); metti(A(), 'A', g, 1, 0); if (S.A2) metti(A(S.A2), 'A', T.solo ? g : g + (st.pieno > .4 ? 1 : 0), 1, .5); metti(S.B, 'B', g + 1, 1, .3); metti(A(S.F), 'A', g, 1, 1);
    metti(st.pieno < .3 ? [...S.A.slice(0, 4 * w), ...S.B.slice(0, 4 * w)] : S.A.slice(0, 4 * w), 'R', 0, 0); // un respiro prima di ricominciare
  }
  /** la prossima battuta: {d: durata, N: [{i: strumento, n: nota, t, d, v, k: parte}]}. st = {pieno, aurora, pianeta} da 0 a 1 */
  battuta(st) {
    if (!this.coda.length) this._giro(st); const b = this.coda.shift(), seg = this.coda[0], { T, r, croma } = this, B8 = T.B8, N = [], P = clamp(st.pieno, 0, 1), dopo = (seg || b).c[0], swing = e => { const i = Math.floor(e + 1e-6), f = e - i; return (i + f + (i % 2 ? T.swing * (1 - f) : f * T.swing)) * croma; }, un = (s = .006) => (r() + r() - 1) * s;
    const nota = (k, i, n, e, d, v, s = .006) => N.push({ k, i, n, t: Math.max(0, swing(e) + un(s)), d: d * croma, v: v * (.93 + .14 * r()) }), tempo = b.c.length > 1 ? B8 / 2 : B8, acc = e => b.c[b.c.length > 1 && e >= tempo ? 1 : 0], battere = (this.n = (this.n || 0) + 1);
    // canto
    if (b.voce) {
      const [i, ot] = b.voce, piena = i === 'flauto' || i === 'fisarmonica'; let max = 0; for (const x of b.m) max = Math.max(max, x.n[0]);
      for (const x of b.m) for (const n of x.n) { const v = .62 + (x.t % 4 === 0 ? .12 : x.t % 2 === 0 ? .05 : 0) + (n === max ? .07 : 0) + (x.d >= 3 ? .05 : 0), m = n + 12 * ot; nota('canto', i, m, x.t, piena ? x.d - .12 : x.d + 1.2, v, .004); if (piena && x.d >= 4 && r() < .22) N.push({ k: 'canto', i, n: this._sotto(m), t: Math.max(0, swing(x.t) - .07), d: .07, v: v * .5 });
        // seconda voce: una terza o una sesta sotto, quando il Rift è pieno e il tema torna
        if (P > .5 && b.piu >= .5 && x.d >= 1 && b.sez === 'A') { const s = this._terza(n, acc(x.t)) + 12 * b.voce2[1]; const [i2] = b.voce2; nota('eco', i2, clamp(s, STRUMENTI[i2].da - 2, 96), x.t, (i2 === 'flauto' || i2 === 'fisarmonica') ? x.d - .12 : x.d + 1, v * .42 * (b.piu > .9 ? 1 : .8)); } }
    }
    // accompagnamento
    const [ia, di] = T.acc, [lo, hi] = REG[ia]; b.c.forEach((c, j) => {
      const V = this.vAcc = disponi(c, lo, hi, 4, this.vAcc), rad = vicino(c.b, 43, 54, 48), qui = vicino((c.r + (c.q.includes(6) ? 6 : 7)) % 12, 43, 55, rad + 4), D = ACC[di][(di === 'bossa' || di === 'valzer' ? (b.sez === 'B' && di === 'valzer' ? 1 : di === 'valzer' ? 0 : b.i % 2) : r() < .7 ? 0 : 1)];
      for (const [e, d, L, v] of D) { if (b.c.length > 1 && (e >= tempo) !== (j === 1)) continue; if (P < .16 && di !== 'corsa' && !T.solo && L[0] >= 0 && e % 2 && r() < .6) continue; const fino = b.c.length > 1 ? tempo * (j + 1) - e : B8 - e; L.forEach((q, h) => { const n = q === -1 ? rad : q === -2 ? qui : V[q]; nota('acc', ia, n, e + h * (.03 / croma) * .4, Math.min(d, fino + .4), v * (L.length > 1 ? .8 : 1)); }); }
      if (b.c.length > 1 && j === 1 && !D.some(x => x[0] === tempo)) nota('acc', ia, rad, tempo, tempo, .7);
      // tappeto d'archi: tiene l'accordo, chi resta uguale non si riattacca
      const W = this.vPad = disponi(c, 57, 73, 3, this.vPad), t0 = j * tempo * croma, dd = (b.c.length > 1 ? tempo : B8) * croma; for (const n of W) N.push({ k: 'pad', i: T.contro, n, t: t0, d: dd, v: .5, lega: 1 }); if (st.aurora > .1) for (const n of [W[1] + 12, W[2] + 12]) N.push({ k: 'vetro', i: 'vetro', n: n > 88 ? n - 12 : n, t: t0, d: dd, v: .5, lega: 1 });
    });
    // basso
    if (T.bas) { const L = BAS[T.bas], D = L[T.bas === 'valzer' ? b.i % 2 : r() < .62 ? 0 : L.length - 1]; for (const [e, d, q, v] of b.c.length > 1 ? [[0, tempo - .3, 'r', 1], [tempo, tempo - .3, 'r', .85]] : D) { const c = acc(e), rad = vicino(c.b, 31, 45, this.vB), quinta = vicino((c.r + (c.q.includes(6) ? 6 : 7)) % 12, 31, 47, rad + 4); let n = q === 'r' ? rad : q === 'q' ? quinta : q === 'o' ? rad + 12 : null; if (q === 'v') { const z = vicino(dopo.b, 31, 45, rad); if (z === rad) continue; n = z + (z > rad ? -1 : 1) * (this.scala.includes((z + (z > rad ? 11 : 1)) % 12) ? 1 : 2); } if (q === 'r') this.vB = clamp(rad, 34, 42); if (P < .16 && q !== 'r') continue; nota('basso', 'basso', n, e, d, v, .004); } }
    // percussioni
    if (T.rit && b.sez !== 'I') { const L = RIT[T.rit], D = L[(b.i + (L.length > 1 && T.rit !== 'bossa' && r() < .2 ? 1 : 0)) % L.length]; for (const [e, i, v, da] of D) if (P >= da * .8 && !(b.sez === 'R' && da > .4)) N.push({ k: 'rit', i, n: null, t: Math.max(0, swing(e) + un(.004)), d: 0, v: v * (.85 + .3 * r()) }); if (b.i === 0 && b.sez !== 'R' && P > .3) N.push({ k: 'rit', i: 'triangolo', n: null, t: 0, d: 0, v: .3 }); }
    // lucine: rispondono al canto dove tace
    const buco = b.m && b.voce ? B8 - Math.max(0, ...b.m.map(x => x.t + x.d)) : B8; if (P > .62 && (buco >= 2 && r() < .75 || !b.voce && r() < .5)) { const c = acc(B8 - 1), Q = colori(c).map(p => vicino(p, 79, 92, 86)).sort((x, y) => x - y), su = r() < .6, k = Math.min(4, buco + 1 | 0), e0 = b.voce ? B8 - buco + .5 : 2 * Math.floor(r() * 2) + 1; for (let j = 0; j < k; j++) nota('luci', T.luci, clamp(Q[(su ? j : 3 - j % 4) % 4] + (T.luci === 'kalimba' ? 0 : j > 3 ? 12 : 0), 70, 98), e0 + j * .5, 3, .5 - j * .05); }
    return { d: this.dura, N, sez: b.sez, i: b.i, k: battere, c: b.c };
  }
  _sotto(m) { for (let d = 1; d < 4; d++) if (this.scala.includes((m - d + 120) % 12)) return m - d; return m - 2; }
  _terza(n, c) { const P = c.q.map(q => (c.r + q) % 12); for (const d of [3, 4, 5, 8, 9]) if (P.includes((n - d + 120) % 12)) return n - d; return this.scala.includes((n - 3 + 120) % 12) ? n - 3 : n - 4; }
}
