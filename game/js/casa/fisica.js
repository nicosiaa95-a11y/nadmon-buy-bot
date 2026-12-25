// Camminare in una stanza: quattro pareti, mobili come scatole girate. Sui mobili si salta, come fanno i gatti.
export const CX = 400, CZ = 400; // le stanze stanno lontano dal villaggio
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
export class FisicaStanza {
  constructor(w, d) { this.w = w; this.d = d; this.W = { yLago: -99 }; this.su = 2; this.sopra = 1e9; this.corpi = []; this.morbidi = []; this.varco = .50; }
  /** corpi: {x, z, s, c, hx, hz, h} in metri dal centro della stanza; morbidi: tappeti */
  metti(corpi, morbidi) { this.corpi = corpi; this.morbidi = morbidi; }
  terreno(x, z) { x -= CX; z -= CZ; if (Math.abs(x) < this.w / 2 && Math.abs(z) < this.d / 2) return 0; return Math.abs(x) < this.varco && z > 0 && z < this.d / 2 + .7 ? 0 : 99; }
  _in(o, x, z) { const a = x - o.x, b = z - o.z; return Math.abs(a * o.c - b * o.s) < o.hx && Math.abs(b * o.c + a * o.s) < o.hz; }
  quota(x, z, max = 1e9) { this.sopra = 1e9; this.su = 2; if (this.terreno(x, z) > 90) return -99; x -= CX; z -= CZ; let y = 0; for (const o of this.corpi) if (this._in(o, x, z)) { if (o.h > max) { this.sopra = 0; continue; } if (o.h > y) y = o.h; } if (this.sopra === 0) return -99; if (y > .02) this.su = 0; else for (const o of this.morbidi) if (this._in(o, x, z)) this.su = 0; return y; }
  /** allontana un cilindro da pareti e mobili */
  spingi(p, r, h, passo, terra) {
    let col = 0, x = p.x - CX, z = p.z - CZ; const su = terra ? .13 : passo, W = this.w / 2 - r, D = this.d / 2 - r;
    for (let it = 0; it < 4; it++) { let mosso = 0; for (const o of this.corpi) { if (p.y + su >= o.h) continue; const a = x - o.x, b = z - o.z, u = a * o.c - b * o.s, v = b * o.c + a * o.s, qu = cl(u, -o.hx, o.hx), qv = cl(v, -o.hz, o.hz); let du = u - qu, dv = v - qv, e = du * du + dv * dv; if (e >= r * r) continue; if (e < 1e-8) { const eu = o.hx + r - Math.abs(u), ev = o.hz + r - Math.abs(v); if (eu < ev) { du = (u < 0 ? -1 : 1) * eu; dv = 0; } else { du = 0; dv = (v < 0 ? -1 : 1) * ev; } } else { e = Math.sqrt(e); const k = (r - e) / e; du *= k; dv *= k; } x += du * o.c + dv * o.s; z += dv * o.c - du * o.s; mosso = col = 1; }
      const varco = Math.abs(x) < this.varco - .1 && z > D - .3; if (x < -W) { x = -W; mosso = col = 1; } else if (x > W) { x = W; mosso = col = 1; } if (z < -D) { z = -D; mosso = col = 1; } else if (z > D && !varco) { z = D; mosso = col = 1; } if (varco && z > this.d / 2 + .3) z = this.d / 2 + .3; if (!mosso) break; }
    p.x = x + CX; p.z = z + CZ; return col;
  }
  acqua() { return -99; }
  /** un punto è dentro un mobile? (le pareti non contano: davanti alla vista si abbassano) */
  coperto(x, y, z) { x -= CX; z -= CZ; return this.corpi.some(o => y < o.h + .06 && this._in(o, x, z)); }
  raggio(x, y, z, dx, dy, dz, max) { return max; }
  strada(ax, ay, az, bx, by, bz) { return [[bx, bz, by]]; }
}
// scatole solide dei mobili in metri: [x, z, mezza larghezza, mezza profondità, altezza]
export const CORPI = {
  letto: [[0, 0, 1.47, .71, 1.86]], divano: [[0, .08, .70, .38, .49], [0, -.33, .92, .13, .80], [-.83, .02, .145, .44, .60], [.83, .02, .145, .44, .60]], poltrona: [[0, .05, .32, .36, .50], [0, -.36, .40, .10, .80], [-.40, 0, .07, .34, .58], [.40, 0, .07, .34, .58]], cuccia: [[0, 0, .40, .40, .42]],
  amaca: [[0, 0, .68, .33, .56], [-.93, 0, .10, .14, 1.2], [.93, 0, .10, .14, 1.2]], pouf: [[0, 0, .21, .21, .35]], sedia: [[0, .02, .27, .25, .53], [0, -.27, .24, .08, 1.3]], tiragraffi: [[0, 0, .47, .42, .09], [-.24, -.10, .25, .25, .62], [-.24, -.20, .10, .10, 1.45], [.24, 0, .26, .22, 1.18]],
  tavolo: [[0, 0, .75, .46, .75]], tavolino: [[0, 0, .33, .33, .50]], scrivania: [[0, 0, .74, .24, .76]], bancone: [[0, 0, .76, .26, .95]], libreria: [[0, 0, .50, .20, 1.89]], baule: [[0, 0, .48, .23, .54]], armadio: [[0, 0, .52, .26, 1.66]], serra: [[0, 0, .50, .24, 1.1]], acquario: [[0, 0, .51, .25, 1.08]],
  jukebox: [[0, 0, .48, .24, 1.5]], specchio: [[0, 0, .22, .16, 1.5]], telescopio: [[0, 0, .22, .24, 1.3]], pianta: [[0, 0, .18, .18, 1.1]], postazione: [[0, 0, 1.47, .48, 1.25]], torre: [[0, 0, .60, .22, 2.7]], cassaforte: [[0, 0, .35, .28, .79]], zamia: [[0, 0, .17, .17, 1.0]], peluche: [[0, 0, .30, .21, .44]], lampada: [[0, 0, .15, .15, 1.6]], chitarra: [[0, 0, .17, .15, 1.08]],
};
