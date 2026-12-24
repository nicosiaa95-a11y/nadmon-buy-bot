// La scia: una cometa di luce che corre avanti sul sentiero e mostra la strada verso il posto scelto. Di notte una luce morbida accompagna chi gioca.
import { Vector3 } from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { T_ } from '../motore/effetti.js';
import { emit } from '../core/util.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, R = Math.random, lin = h => [16, 8, 0].map(s => { const v = (h >> s & 255) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const TESTA = lin(0xbfefff), CODA = [lin(0x7de9f5), lin(0xffd98a), lin(0xc9a4ff)], AVANTI = 5.2, ARRIVO = 2.2, BIANCA = new Vector3(.75, .85, 1.05);
export class Scia {
  constructor(V) { this.V = V; this.meta = null; this.q = { x: 0, y: 0, z: 0 }; this.v = [0, 0, 0]; this.via = null; this.rifai = 0; this.tC = 0; this.tS = 0; this.l = 0; this.col = [.2, .6, 1]; this.hex = -1; }
  /** porta chi gioca verso {x,y,z}; null per smettere */
  guida(m) { const p = this.V.pl.p; if (m && !this.meta) { this.q = { x: p.x, y: p.y + 1.1, z: p.z }; this.v = [0, 3, 0]; } this.meta = m; this.via = null; this.rifai = 0; }
  /** il punto del sentiero a qualche metro da chi gioca, verso la meta */
  _avanti(pl) {
    const { V, meta: M } = this, q = pl.p; let r = AVANTI + pl.vel * .55, ax = q.x, az = q.z; for (const n of this.via) { const d = Math.hypot(n[0] - ax, n[1] - az); if (d >= r) return [ax + (n[0] - ax) * r / d, az + (n[1] - az) * r / d]; r -= d; ax = n[0]; az = n[1]; } return [M.x, M.z];
  }
  passo(dt) {
    const { V, meta: M, q } = this, pl = V.pl, p = pl.p; this._luce(dt); if (!M || V.dentro) return; const d = Math.hypot(M.x - p.x, M.z - p.z);
    if (d < ARRIVO) { V.fx.stelle(q.x, q.y, q.z, 18, [0xfff2a8, 0x7de9f5, 0xc9a4ff], 2.4); this.guida(null); emit('scia-arrivata'); return; }
    if ((this.rifai -= dt) < 0) { this.via = V.F.strada(p.x, p.y, p.z, M.x, M.y ?? 0, M.z); this.rifai = 1.2; }
    const [tx, tz] = this._avanti(pl), F = V.F, g = F.terreno(tx, tz) > 90 ? p.y : F.quota(tx, tz, Math.max(q.y, p.y) + 1.4), a = F.acqua(tx, tz), ty = Math.max(g > -90 ? g : p.y, a) + 1.05 + Math.sin(V.t * 2.6) * .14, giro = V.t * 1.9, T = [tx + Math.sin(giro) * .32, ty, tz + Math.cos(giro) * .32], k = 1 - Math.exp(-7 * dt);
    const e = [T[0] - q.x, T[1] - q.y, T[2] - q.z], l = Math.hypot(...e) || 1, vm = Math.min(l * 3.4, Math.max(9.5, pl.vel + 3)); for (let i = 0; i < 3; i++) this.v[i] += (e[i] / l * vm - this.v[i]) * k; q.x += this.v[0] * dt; q.y += this.v[1] * dt; q.z += this.v[2] * dt;
    // testa luminosa, polvere che resta indietro, qualche stella
    const fx = V.fx; fx.uno({ x: q.x, y: q.y, z: q.z, k: T_.LUCE, s0: 1.05, s1: .8, a: .55, vita: .11, c: TESTA }); if ((this.tC -= dt) < 0) { this.tC = .035; fx.uno({ x: q.x + (R() - .5) * .10, y: q.y + (R() - .5) * .10, z: q.z + (R() - .5) * .10, vy: -.10, d: 1, k: T_.LUCE, s0: .42, s1: .06, a: .85, vita: .95, c: CODA[R() * 3 | 0] }); }
    if ((this.tS -= dt) < 0) { this.tS = .13; fx.uno({ x: q.x, y: q.y, z: q.z, vx: (R() - .5) * .7, vy: .2 + R() * .3, vz: (R() - .5) * .7, g: .9, d: .6, k: T_.STELLA, s0: .20, s1: .05, a: .95, r: R() * 6, w: 3, vita: 1.1, c: CODA[R() * 3 | 0] }); }
  }
  /** la luce mobile: sulla cometa quando guida, altrimenti attorno a chi gioca, del colore che ha scelto */
  _luce(dt) {
    const V = this.V, u = U.uPunti.value[0], c = U.uPuntiC.value[0], n = U.uNotte.value, pl = V.pl, h = pl.g.look?.luc ?? 0x39dcff; if (h !== this.hex) { this.hex = h; const l = lin(h), m = Math.max(...l, .05); this.col = l.map(x => .10 + .90 * x / m); }
    const m = this.meta && !V.dentro; this.l += ((m ? 1 : 0) - this.l) * (1 - Math.exp(-6 * dt)); const k = this.l, q = this.q, p = pl.p, f = 1 + .05 * Math.sin(V.t * 5.3) + .03 * Math.sin(V.t * 11.1);
    u.set(p.x + (q.x - p.x) * k, pl.y + 1.15 + (q.y - pl.y - 1.15) * k, p.z + (q.z - p.z) * k, n > .02 ? 4.4 + .8 * k : 0); c.set(...this.col).lerp(BIANCA, .45 + .3 * k).multiplyScalar(n * (.42 + .50 * k) * f * cl(V.dentro ? .6 : 1));
  }
}
