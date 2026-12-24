// Una persona che si muove da sola: cammina sui sentieri, evita gli altri, si siede, entra ed esce dalle porte. Lo usano abitanti ed esploratori.
import * as T from '../../vendor/three.js';
import { Persona } from '../motore/persona.js';
import { wrap, emit } from '../core/util.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), RAD = Math.PI / 180;
/** distanza della porta dal centro del modello */
export const PORTE = { casa0: 2.24, casa1: 2.24, casa2: 2.56, casa3: 2.24, casa4: 2.24, sartoria: 2.88, emporio: 2.88, cupola: 4.22, osservatorio: 3.2, capsula: 2.38 };
export const porta = o => { const a = o.r * RAD, s = Math.sin(a), c = Math.cos(a), d = PORTE[o.m] || 2.3, P = q => ({ x: o.p[0] + s * (d + q), z: o.p[2] + c * (d + q) }); return { fuori: P(.62), dentro: P(-.55), yaw: a }; };
export class Passante {
  constructor(V, look, { seme = Math.random() * 100, passo = 1.45 } = {}) {
    this.V = V; this.g = new Persona(V.R, V.S, look, { seme }); this.vg = 0; this.p = new T.Vector3(); this.y = 0; this.yaw = 0; this.vx = this.vz = 0; this.vel = 0; this.v0 = passo; this.via = null; this.meta = null; this.sede = null; this.dentro = false; this.fermo = 0; this.soglia = null; this.salto = null; this.r = .27; this.gira = null; this.volto = null; this.nf = seme * 10 | 0; this.acc = 0; this.d = 99; this.bloc = 0; this.rif = 0;
  }
  /** si volta verso a con una molla smorzata: parte e arriva piano */
  _volta(a, w, dt) { const x = -wrap(a - this.yaw), j = (this.vg + w * x) * dt, e = Math.exp(-w * dt); this.vg = (this.vg - w * j) * e; this.yaw = wrap(a + (x + j) * e); }
  get cammina() { return !!(this.via || this.rich); }
  metti(x, z, yaw = 0, y = null) { const F = this.V.F; this._lascia(); this.via = this.meta = null; this._annulla(); this.p.set(x, 0, z); this.y = y ?? F.quota(x, z, 14); this.p.y = this.y; this.yaw = this.g.yaw = this.g.yp = yaw; this.gira = null; this.vx = this.vz = this.vel = this.vg = 0; this._scrivi(); return this; }
  _annulla() { if (this.rich) { this.rich.via = true; this.rich = null; } } _lascia() { if (this.sede) { this.sede.chi = null; this.sede = null; } }
  /** cammina fino a x,z; arrivato si volta verso yaw e chiama fn */
  vai(x, z, { yaw = null, fn = null, v = 0 } = {}) { this._annulla(); if (this.sede) this.alzati(); this.via = null; this.gira = null; this.poi = 0; this.meta = { x, z, yaw, fn, v }; const p = this.p; this.rich = this.V.cammini.chiedi(p.x, p.z, x, z, P => { this.rich = null; if (!P) { this._perso(); return; } this.via = P; this.i = 1; this.cx = p.x; this.cz = p.z; this.bloc = 0; }); }
  /** niente strada: se nessuno guarda ci si sposta e basta, altrimenti si riprova */
  _perso() { const m = this.meta; if (!m) return; if (this.d > 24 || ++this.rif > 3) { this.rif = 0; const f = m.fn; this.metti(m.x, m.z, m.yaw ?? this.yaw); f?.(); } else this.poi = 2.5; }
  stop() { this._annulla(); this.via = null; this.meta = null; }
  siedi(s) { this.sede = s; s.chi = this; this.salto = { a: [this.p.x, this.y, this.p.z], t: 0 }; }
  alzati() { const s = this.sede; if (!s) return; this._lascia(); this.salto = null; this.p.set(s.ux, 0, s.uz); this.y = this.V.F.quota(s.ux, s.uz, s.y + .9); this.g.atterra(.4); }
  /** passa per la porta: in = entra e sparisce, altrimenti esce */
  varca(o, entra, fn) { const q = porta(o); this.soglia = { q, entra, t: 0, fn }; this.dentro = false; this.g.mesh.visible = true; this.yaw = entra ? q.yaw + Math.PI : q.yaw; if (!entra) { this.g.yaw = this.g.yp = this.yaw; this.p.set(q.dentro.x, 0, q.dentro.z); this.y = this.V.F.quota(q.fuori.x, q.fuori.z, 14); } if (this.d < 18) emit('porta', this); }
  nascondi() { this.stop(); this._lascia(); this.dentro = true; this.vel = 0; }
  passo(dt, st = {}) {
    const { V, g: G, p } = this, F = V.F, C = V.pl.p; this.d = Math.hypot(p.x - C.x, p.z - C.z); if (this.dentro) return; let vel = 0, siede = 0, aria = false, vy = 0;
    if (this.soglia) { const s = this.soglia; s.t += dt / .75; const k = cl(s.t), A = s.entra ? s.q.fuori : s.q.dentro, B = s.entra ? s.q.dentro : s.q.fuori; p.x = A.x + (B.x - A.x) * k; p.z = A.z + (B.z - A.z) * k; vel = 1.5; if (s.t >= 1) { this.soglia = null; if (s.entra) { this.dentro = true; this._scrivi(); s.fn?.(); return; } s.fn?.(); } }
    else if (this.sede) { const s = this.sede, j = this.salto; siede = s.tipo; if (j) { j.t += dt / .38; const k = cl(j.t), e = k * k * (3 - 2 * k); p.x = j.a[0] + (s.x - j.a[0]) * e; p.z = j.a[2] + (s.z - j.a[2]) * e; this.y = j.a[1] + (s.y - j.a[1]) * e + Math.sin(k * Math.PI) * .22; siede = k > .6 ? s.tipo : 0; aria = !siede; if (k >= 1) this.salto = null; } else { p.x = s.x; p.z = s.z; this.y = s.y; } this._volta(s.yaw, 11, dt); }
    else if (this.poi > 0) { if ((this.poi -= dt) <= 0 && this.meta) { const m = this.meta; this.vai(m.x, m.z, m); } }
    else if (this.via && this.fermo <= 0) {
      const P = this.via, m = this.meta, v = m.v || this.v0; for (let k = 0; k < 14 && this.i < P.length && Math.hypot(this.cx - p.x, this.cz - p.z) < .75; k++) { const n = P[this.i], a = n[0] - this.cx, b = n[1] - this.cz, l = Math.hypot(a, b), q = .12; if (l <= q) { this.cx = n[0]; this.cz = n[1]; this.i++; } else { this.cx += a / l * q; this.cz += b / l * q; } }
      const ex = this.cx - p.x, ez = this.cz - p.z, e = Math.hypot(ex, ez) || 1e-6, fine = this.i >= P.length, vv = fine ? v * cl(e / .45, .3, 1) : v; this.vx = sm(this.vx, ex / e * vv, 7, dt); this.vz = sm(this.vz, ez / e * vv, 7, dt); if (this.d < 30) this._scansa(dt); const x0 = p.x, z0 = p.z; p.x += this.vx * dt; p.z += this.vz * dt; if (this.d < 26) { p.y = this.y; F.spingi(p, .25, 1.2, .5, true); } const f = Math.hypot(p.x - x0, p.z - z0); vel = f / Math.max(dt, .001);
      const q = F.quota(p.x, p.z, this.y + .75); if (q > -90) this.y = sm(this.y, q, 15, dt); this.bloc = f < vv * dt * .3 ? this.bloc + dt : Math.max(0, this.bloc - dt * 2); if (this.bloc > 1.3) { this.bloc = 0; if (++this.rif > 3) { this.rif = 0; this.metti(m.x, m.z, m.yaw ?? this.yaw); m.fn?.(); return; } this.vai(m.x, m.z, m); }
      if (vel > .25) this._volta(Math.atan2(this.vx, this.vz), vel > 3 ? 13 : 10, dt); if (fine && e < .16) { this.via = null; this.meta = null; this.rif = 0; this.vx = this.vz = 0; if (m.yaw !== null) this.gira = m.yaw; m.fn?.(); }
    } else { this.vx = this.vz = 0; if (this.fermo > 0) this.fermo -= dt; }
    const vo = this.sede || this.soglia ? null : this.volto ?? (this.via ? null : this.gira); if (vo !== null) this._volta(vo, 7.5, dt);
    this.vel = vel; p.y = this.y; this._scrivi(siede); // lontano si anima meno spesso
    this.acc += dt; const ogni = this.d > 38 ? 3 : this.d > 22 ? 2 : 1; if (++this.nf % ogni) return; G.passo(this.acc, { vel, siede, aria, vy, ...st }); this.acc = 0;
  }
  /** gira attorno a chi incontra */
  _scansa(dt) { const { V, p } = this, v = Math.hypot(this.vx, this.vz) || 1, ux = this.vx / v, uz = this.vz / v, F = (q, r) => { const dx = q.x - p.x, dz = q.z - p.z, a = dx * ux + dz * uz; if (a < 0 || a > 1.7) return; const l = dx * uz - dz * ux; if (Math.abs(l) > r) return; const s = l > 0 ? -1 : 1, k = (1 - a / 1.7) * v * 9 * dt; this.vx += uz * s * k; this.vz -= ux * s * k; }; if (Math.abs(V.pl.y - this.y) < 1) F(V.pl.p, .62); for (const o of V.gente) if (o !== this && !o.dentro && o.d < 32 && Math.abs(o.y - this.y) < 1) F(o.p, .58); }
  _scrivi(siede) { const G = this.g; G.pos.set(this.p.x, this.y, this.p.z); G.yaw = this.yaw; G.suolo = siede ? this.y - .02 : this.y; G.mesh.visible = !this.dentro; }
  /** via dal mondo */
  addio() { this.stop(); this._lascia(); this.g.via(); }
}
