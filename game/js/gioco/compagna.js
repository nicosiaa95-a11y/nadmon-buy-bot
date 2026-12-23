// Nebula: ti segue da sola, cammina sull'acqua, salta dove sei, si siede se ti fermi, dorme se aspetta, e sa fiutare la strada.
import * as T from '../../vendor/three.js';
import { Nebula } from '../motore/gatto.js';
import { U } from '../motore/base.js';
import { Corpo } from './corpo.js';
import { T_ } from '../motore/effetti.js';
import { emit, wrap } from '../core/util.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), V = new T.Vector3();
export class Compagna {
  constructor(R, N, F, fx) { this.g = new Nebula(R, N, { seme: 7.7 }); this.c = new Corpo(F, { r: .24, h: .72, gradino: .5, acqua: 'sopra' }); this.F = F; this.fx = fx; this.vx = this.vz = 0; this.vel = 0; this.yaw = 0; this.ozio = 0; this.balzo = null; this.muove = false; this.ferma = 0; this.meta = null; this.via = null; this.posto = null; this.coc = 0; this.tZ = 0; this.tM = 9; this.fiamma = 1; this.lato = 1; }
  get p() { return this.c.p; }
  metti(x, z, y = null, yaw = 0) { this.c.metti(x, z, y); this.yaw = this.g.yaw = this.g.yp = yaw; this.vx = this.vz = this.vel = 0; this.balzo = null; this._scrivi(); }
  /** salto da gatto fino a un punto */
  salta(x, y, z, d) { const p = this.c.p, q = Math.hypot(x - p.x, z - p.z); this.balzo = { a: p.clone(), b: new T.Vector3(x, y, z), t: 0, d: d ?? cl(.30 + q * .055 + Math.abs(y - p.y) * .05, .32, .85), h: .55 + q * .10 + Math.max(0, y - p.y) * .5 }; if (q > .2) this.yaw = Math.atan2(x - p.x, z - p.z); this.g.modo = 'piedi'; this.g.salta(); emit('nebula-salta'); }
  coccola(d = 3) { this.coc = d; this.ozio = 3; this.g.fai('grattini', d); this.g.umore = 'felice'; }
  miagola() { this.g.fai('miao', .7); emit('miao'); }
  /** porta chi gioca verso {x,y,z}; null per smettere */
  guida(m) { this.meta = m; this.via = null; this.rifai = 0; }
  /** posto fisso: {x,y,z,yaw,modo} (casa, dialoghi, palco) */
  resta(p) { this.posto = p; if (p && Math.hypot(p.x - this.p.x, p.z - this.p.z) > .4) this.salta(p.x, p.y, p.z); }
  passo(dt, pl) {
    const G = this.g, C = this.c, p = C.p, q = pl.p, dx = q.x - p.x, dz = q.z - p.z, dist = Math.hypot(dx, dz), dy = q.y - p.y; let vel = 0, aria = false, vy = 0, modo = 'piedi', yv = this.yaw, corre = 0;
    if (this.balzo) { const b = this.balzo; b.t += dt / b.d; const k = Math.min(1, b.t); p.lerpVectors(b.a, b.b, k); p.y += Math.sin(k * Math.PI) * b.h; C.y = p.y; vy = Math.cos(k * Math.PI) * 5; aria = true; vel = 4; if (k >= 1) { this.balzo = null; C.metti(b.b.x, b.b.z, b.b.y); G.atterra(.7); this.vx = this.vz = 0; if (C.su === 4) this.fx?.anello(p.x, C.y, p.z, 1.3); else this.fx?.polvere(p.x, C.y, p.z, 3, .2); } }
    else if (this.posto) { const s = this.posto; C.y = p.y = s.y; yv = s.yaw ?? yv; modo = s.modo || 'siede'; }
    else if (this.coc > 0) { this.coc -= dt; yv = Math.atan2(dx, dz); modo = 'siede'; if (Math.random() < dt * 2.4) this.fx?.simbolo(T_.CUORE, p.x, C.y + .95, p.z, 0xff7ab8, .26); if (this.coc <= 0) { G.umore = 'calmo'; this.calma = 14; } }
    else {
      let tx, tz, stop = 1.75; const M = this.meta, gd = M && Math.hypot(M.x - q.x, M.z - q.z);
      if (M && gd > 2.2) { // guida: corre avanti sul sentiero e si volta ad aspettare
        if ((this.rifai -= dt) < 0) { this.via = this.F.strada(q.x, q.y, q.z, M.x, M.y ?? 0, M.z); this.rifai = 1.2; } let r = 4.6, ax = q.x, az = q.z; tx = M.x; tz = M.z; for (const n of this.via) { const d = Math.hypot(n[0] - ax, n[1] - az); if (d >= r) { tx = ax + (n[0] - ax) * r / d; tz = az + (n[1] - az) * r / d; break; } r -= d; ax = n[0]; az = n[1]; tx = ax; tz = az; } stop = .7;
      } else { if (M) { this.meta = null; emit('nebula-arrivata'); this.miagola(); } const a = pl.yaw + Math.PI - .75 * this.lato, m = .5 + cl(pl.vel / 4) * .75; tx = q.x + Math.sin(a) * m; tz = q.z + Math.cos(a) * m; }
      const ex = tx - p.x, ez = tz - p.z, e = Math.hypot(ex, ez), sta = !pl.aria;
      if ((dist > 17 || Math.abs(dy) > 8) && sta && !M) { this.fx?.stelle(p.x, C.y + .4, p.z, 6); const a = pl.yaw + 2.6; this._vicino(pl, a, 1.4, true); this.fx?.stelle(p.x, C.y + .4, p.z, 6); }
      else if (e > (this.muove ? .45 : stop)) {
        this.muove = true; this.ozio = 0; const vm = cl(e * 2.2, 1.3, Math.max(4.6, pl.vel + 1.3, M ? 6.4 : 0)); this.vx = sm(this.vx, ex / e * vm, 8, dt); this.vz = sm(this.vz, ez / e * vm, 8, dt); const x0 = p.x, z0 = p.z, ev = C.passo(dt, this.vx, this.vz); if (ev === 'terra') G.atterra(.5); const f = Math.hypot(p.x - x0, p.z - z0), vv = Math.hypot(this.vx, this.vz); vel = f / dt; aria = C.aria && p.y - C.q > .2; vy = C.vy;
        this.ferma = f < vv * dt * .45 ? this.ferma + dt : Math.max(0, this.ferma - dt * 2); if ((this.ferma > .32 || Math.abs(dy) > 1.7 && dist < 4) && sta && !C.aria) { this.ferma = 0; if (M) { const n = this.via?.find(n => Math.hypot(n[0] - p.x, n[1] - p.z) > 1.5) || [tx, tz, q.y]; this.salta(n[0], this.F.quota(n[0], n[1], n[2] + .8), n[1]); } else this._vicino(pl, pl.yaw + Math.PI - .7 * this.lato, 1.05); }
        if (vel > .3) yv = Math.atan2(this.vx, this.vz);
      } else {
        this.muove = false; this.ferma = 0; this.vx = sm(this.vx, 0, 12, dt); this.vz = sm(this.vz, 0, 12, dt); C.passo(dt, this.vx, this.vz); vel = Math.hypot(this.vx, this.vz); this.ozio += dt; if (M) { yv = Math.atan2(q.x - p.x, q.z - p.z); if (this.ozio > 3.2) { this.ozio = 0; this.miagola(); } } else { modo = this.ozio > 36 ? 'dorme' : this.ozio > 2.4 ? 'siede' : 'piedi'; if (this.ozio > .8 && this.ozio < 2.4) yv = Math.atan2(dx, dz); if (Math.random() < dt * .02) this.lato = -this.lato; }
      }
    }
    if (this.calma && (this.calma -= dt) < 0) { this.calma = 0; G.umore = 'broncio'; } if ((this.tM -= dt) < 0) { this.tM = 26 + Math.random() * 40; if (modo !== 'dorme' && dist < 7) this.miagola(); } if (modo === 'dorme' && (this.tZ -= dt) < 0) { this.tZ = 1.5; this.fx?.simbolo(T_.ZETA, p.x + .2, C.y + .5, p.z, 0xcfd8ff, .22); }
    this.yaw = wrap(this.yaw + wrap(yv - this.yaw) * (1 - Math.exp(-(vel > .3 ? 11 : 5) * dt))); this.vel = vel; G.modo = modo; G.guarda = modo === 'dorme' || vel > 1.5 ? null : this.sguardo || { x: q.x, y: pl.y + .95, z: q.z }; this._scrivi(); G.passo(dt, { vel: aria ? 0 : vel, aria, vy }); if (C.su === 4 && vel > .5 && (this.tW = (this.tW || 0) - dt * vel) < 0) { this.tW = .55; this.fx?.anello(p.x, C.y, p.z, .8, .7, .6); }
    // la coda di fiamma fa luce di notte
    G.osso('co4', V); const u = U.uPunti.value[0], c = U.uPuntiC.value[0], n = U.uNotte.value * this.fiamma, t = G.t; u.set(V.x, V.y + .12, V.z, n > .02 ? 4.6 : 0); c.set(.16, .50, 1.30).multiplyScalar(n * (.9 + .10 * Math.sin(t * 9) + .06 * Math.sin(t * 23)));
  }
  /** la porta accanto a chi gioca; subito = senza salto */
  _vicino(pl, a, r, subito) { const F = this.F, q = pl.p; for (const [k, s] of [[r, 0], [r, .9], [r, -.9], [r * .6, 0], [r, 2.2], [0, 0]]) { const x = q.x + Math.sin(a + s) * k, z = q.z + Math.cos(a + s) * k, t = F.terreno(x, z); if (t > 90) continue; let y = F.quota(x, z, q.y + .7); y = Math.max(y, F.acqua(x, z)); if (Math.abs(y - q.y) > 1 && k > 0 && !(pl.nuota && y > q.y - .2)) continue; const o = { x, y, z }; F.spingi(o, .24, .7, .5, true); if (Math.hypot(o.x - x, o.z - z) > .3 && k > 0) continue; if (subito) this.metti(x, z, y, pl.yaw); else this.salta(x, y, z); return; } }
  _scrivi() { const C = this.c, G = this.g; G.pos.set(C.p.x, this.balzo ? C.p.y : C.y, C.p.z); G.yaw = this.yaw; G.suolo = this.balzo ? Math.min(C.p.y, this.balzo.a.y + (this.balzo.b.y - this.balzo.a.y) * this.balzo.t) : C.aria ? C.q : C.y; }
}
