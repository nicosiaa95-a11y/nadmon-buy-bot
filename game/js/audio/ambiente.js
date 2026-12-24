// I suoni del posto: lago, cascata, fiume, fontana, vento, uccelli di giorno, grilli, rane e gufo di notte. Dentro casa si sentono attraverso il muro.
const { min, max, hypot, sin, cos, random: R } = Math, cl = (x, a = 0, b = 1) => max(a, min(b, x)), li = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const CASCATA = [-14, -46], FONTANA = [-22, 0], DIR = Array.from({ length: 12 }, (_, i) => [sin(i * Math.PI / 6), cos(i * Math.PI / 6)]), PASSI = [0, 1.5, 3, 5, 8, 12, 17];
/** quanto è notte, da 0 a 1 */
export const notte = h => h > 12 ? li(19.2, 21, h) : 1 - li(4.6, 6, h);
export class Ambiente {
  constructor(S, V) { this.S = S; this.V = V; this.F = V.F; this.o = { x: 0, z: 0, dx: 1, dz: 0 }; for (const [k, n] of [['lago', 'lago'], ['casc', 'cascata'], ['fiume', 'fontana'], ['font', 'fontana'], ['vento', 'vento'], ['grilli', 'grilli']]) this[k] = S.ciclo(n); this.fusa = S.ciclo('r:fusa', S.k.effetti); this.t = 0; this.tL = 0; this.tU = 2; this.tR = 4; this.tG = 20; this.tS = 3; this.riva = { d: 99, x: 0, z: 0 }; }
  /** il punto più vicino dove c'è lago */
  _riva(x, z) { const F = this.F, y = this.V.W.yLago, r = this.riva; r.d = 99; let n = 0, sx = 0, sz = 0; for (const [a, b] of DIR) for (const d of PASSI) { if (d >= r.d + 5) break; const X = x + a * d, Z = z + b * d, w = F.acqua(X, Z); if (w < -50 || Math.abs(w - y) > .3 || F.terreno(X, Z) > w - .05) continue; if (d < r.d) r.d = d; const q = 1 / (1 + d); sx += X * q; sz += Z * q; n += q; break; } if (n) { r.x = sx / n; r.z = sz / n; } }
  passo(dt) {
    const { S, V, o } = this; if ((this.t -= dt) > 0) return; const D = .15; this.t = D; const q = V.qui, g = V.occ.g, h = V.ora, nt = notte(h), y = V.dentro ? V.dentro.uscio.y : V.pl.y, muro = V.dentro ? 1 : 0; o.x = q.x; o.z = q.z; o.dx = cos(g); o.dz = -sin(g); S.chiuso(muro);
    const da = (x, z, rif, mx) => S.posto(x, z, rif, mx, o); if ((this.tL -= D) <= 0) { this.tL = .6; this._riva(q.x, q.z); let b = 1e9; for (const f of this.F.fiume) { const d = hypot(f[0] - q.x, f[1] - q.z); if (d < b) { b = d; this.pF = f; } } }
    const w = V.acqua, r = this.riva, L = r.d < 40 ? da(r.x, r.z, 6, 30) : { v: 0, p: 0 }; this.lago.vol(r.d < 40 ? (.10 + .36 / (1 + (r.d / 5) ** 1.5)) * (.45 + .55 * w) : .05 * w, L.p * .7); const c = da(...CASCATA, 9, 62); this.casc.vol(c.v * .62, c.p); const f = da(this.pF[0], this.pF[1], 3.4, 20); this.fiume.vol(f.v * .34, f.p, .72); const u = da(...FONTANA, 3, 19); this.font.vol(u.v * .40, u.p);
    this.vento.vol(.05 + .26 * li(3, 15, y) + .05 * nt + .04 * sin(V.t * .21) ** 2, sin(V.t * .07) * .3); this.grilli.vol(nt * (.20 + .16 * li(0, 3, y)) * (1 - .4 * cl(c.v * 2)), 0, 1, .8);
    const neb = V.neb, k = neb.coc > 0 ? .6 : neb.posto?.modo === 'dorme' ? .22 : 0; if (k || this.fusa.v) { const p = S.posto(neb.p.x, neb.p.z, 2.4, 12); this.fusa.vol(k * p.v, p.p, 1, .18); }
    const a = (n, v, x, z, e = {}) => { const p = da(x, z, 9, 46); S.suona(n, { v: v * p.v, p: p.p, k: 'ambiente', dr: .06, ...e }); }, lontano = (m, M) => { const g = R() * 6.283, d = m + R() * (M - m); return [q.x + sin(g) * d, q.z + cos(g) * d]; };
    if (nt < .5 && (this.tU -= D) <= 0) { const alba = h < 9 || h > 17.5; this.tU = alba ? .8 + R() * 2.6 : 2.2 + R() * 5.5; const n = y > 6 ? [4, 6, 2][R() * 3 | 0] : R() * 8 | 0, P = lontano(7, 24); a('uccello', .34, ...P, { n }); if (R() < .45) a('uccello', .26, P[0] + 3, P[1] + 2, { n, q: S.t + 1.3 + R() * .8 }); }
    if (nt > .5) { if ((this.tR -= D) <= 0) { this.tR = 1.6 + R() * 5; if (r.d < 16 && w > .25) { const n = R() * 3 | 0, v = .20 + R() * .14, k = 1 + (R() * 4 | 0); for (let i = 0; i < k; i++) a('rana', v, r.x + 4 * (R() - .5), r.z + 4 * (R() - .5), { n, q: S.t + i * (.36 + n * .05) }); } } if ((this.tG -= D) <= 0) { this.tG = 26 + R() * 40; a('gufo', .30, ...lontano(14, 28)); } }
    // sul fondale scoperto gocciola; con l'aurora forte l'aria tintinna
    if (!muro && V.pl.y < .3 && !V.pl.nuota && (this.tS -= D) <= 0) { this.tS = .8 + R() * 2.8; a('goccia', .26, ...lontano(2, 9)); } else if (V.aurora > .6 && nt > .3 && !muro && (this.tS -= D) <= 0) { this.tS = 3 + R() * 6; a('bastone', .07, ...lontano(8, 16), { r: [1, 1.122, 1.335, 1.498][R() * 4 | 0] }); }
  }
}
