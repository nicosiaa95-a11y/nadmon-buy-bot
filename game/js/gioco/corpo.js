// Un corpo che cammina, salta, nuota: cilindro contro il terreno del villaggio, a passi fissi piccoli.
import * as T from '../../vendor/three.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const GALLA = .62; // quanto resta sott'acqua chi nuota
export class Corpo {
  /** acqua: 'nuota' oppure 'sopra' (Nebula ci cammina) */
  constructor(F, { r = .30, h = 1.25, gradino = .46, acqua = 'nuota' } = {}) { Object.assign(this, { F, r, h, gradino, modo: acqua }); this.p = new T.Vector3(); this.y = 0; this.off = 0; this.vy = 0; this.aria = false; this.nuota = false; this.coy = 0; this.q = 0; this.su = 0; this.w = -99; this.prof = 0; this.urto = 0; this.evento = ''; this.forza = 0; this.buono = new T.Vector3(); this.tB = 0; }
  metti(x, z, y = null) { const F = this.F; let q = F.quota(x, z, y === null ? 90 : y + .6); if (q < -90) q = F.quota(x, z, 90); const w = F.acqua(x, z); this.nuota = this.modo === 'nuota' && w - q > GALLA; if (this.modo === 'sopra') q = Math.max(q, w); this.p.set(x, this.nuota ? w - GALLA : q, z); this.y = this.p.y; this.q = q; this.off = 0; this.vy = 0; this.aria = false; this.buono.copy(this.p); return this; }
  /** superficie sotto i piedi, o -99 se lì non ci si può stare */
  _q(g) { const p = this.p, F = this.F, q = F.quota(p.x, p.z, p.y + g); this.su = F.su; if (q < -90 || F.sopra < p.y + (this.nuota ? .8 : this.h) * .9) return -99; return q; }
  passo(dt, vx, vz, op = {}) {
    const n = Math.max(1, Math.min(8, Math.ceil(dt * 60 - .02))), h = dt / n; this.evento = ''; for (let i = 0; i < n; i++) this._un(h, vx, vz, op, i === 0);
    this.off *= Math.exp(-15 * dt); if (Math.abs(this.off) < .002) this.off = 0; this.y = this.p.y + this.off; if (!this.aria && !this.nuota && (this.tB += dt) > .4) { this.tB = 0; if (this.prof < .3) this.buono.copy(this.p); } if (this.p.y < -7) this.metti(this.buono.x, this.buono.z, this.buono.y); return this.evento;
  }
  _un(h, vx, vz, { salta = false, tieni = false, g = 1, forza = 6.2 }, primo) {
    const p = this.p, F = this.F, x0 = p.x, z0 = p.z; if (primo && salta) { this.vy = this.nuota ? 7 : forza; this.evento = this.nuota ? 'fuori' : 'salto'; this.aria = true; this.nuota = false; this.coy = 0; }
    p.x += vx * h; p.z += vz * h; const gr = this.aria ? .24 : this.nuota ? .36 : this.gradino; this.urto = F.spingi(p, this.r, this.h, gr, !this.aria && !this.nuota); let q = this._q(gr);
    if (q < -90) { const x1 = p.x, z1 = p.z; this.urto = 1; p.z = z0; q = this._q(gr); if (q < -90) { p.x = x0; p.z = z1; q = this._q(gr); if (q < -90) { p.x = x0; p.z = z0; q = this._q(gr); if (q < -90) { q = F.quota(p.x, p.z, p.y + gr); if (q < -90) q = this.q; } } } }
    let w = F.acqua(p.x, p.z); if (this.modo === 'sopra' && w > q) { q = w; this.su = 4; } this.q = q; this.w = w; this.prof = Math.max(0, w - q); if (F.sopra < p.y + this.h && this.vy > 0) this.vy = 0;
    if (this.modo === 'nuota') {
      if (this.nuota) { if (this.prof < GALLA - .10) { this.nuota = false; if (p.y < q) { this.off += p.y - q; p.y = q; } this.vy = 0; this.evento = 'riva'; } else { this.vy += ((w - GALLA - p.y) * 62 - this.vy * 9) * h; p.y += this.vy * h; if (p.y < q) { p.y = q; this.vy = 0; } return; } }
      else if (this.prof > GALLA && p.y < w - GALLA + .06) { this.forza = this.aria ? cl(-this.vy / 9, .25, 1.6) : 0; this.evento = this.aria ? 'tuffo' : 'nuoto'; this.nuota = true; this.aria = false; this.vy *= .45; return; }
    }
    if (!this.aria) { const d = q - p.y; if (d >= -this.gradino - .02) { if (Math.abs(d) > .10) this.off -= d; p.y = q; this.vy = 0; this.coy = .12; } else { this.aria = true; this.vy = 0; } }
    if (this.aria) { this.coy -= h; this.vy = Math.max(-17, this.vy - (this.vy < 0 || !tieni ? 27 : 18.5) * g * h); p.y += this.vy * h; if (p.y <= q && this.vy <= 0) { this.forza = cl(-this.vy / 8, .2, 1.6); this.evento = 'terra'; p.y = q; this.vy = 0; this.aria = false; } }
  }
}
