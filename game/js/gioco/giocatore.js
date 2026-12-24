// Chi gioca: comandi → corpo → persona. Cammina, corre, scatta, salta, nuota, si siede.
import { Persona } from '../motore/persona.js';
import { Corpo, GALLA } from './corpo.js';
import { emit, wrap } from '../core/util.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const PASSO = 2.7, CORSA = 7.0; const NIENTE = { mx: 0, my: 0 };
export class Giocatore {
  constructor(R, S, F, fx, look) { this.g = new Persona(R, S, look, { seme: 3.1 }); this.c = new Corpo(F); this.fx = fx; this.F = F; this.vx = this.vz = 0; this.vel = 0; this.yaw = 0; this.vg = 0; this.buf = 0; this.nP = 0; this.tA = 0; this.seduto = null; this.leggero = 1; this.tieni = null; this.verso = null; this.blocco = false; }
  get p() { return this.c.p; } get y() { return this.c.y; } get aria() { return this.c.aria; } get nuota() { return this.c.nuota; }
  /** verso: {x, z, max, fn} = ci va da solo per un attimo (dialoghi, porte); con nodi = [[x, z]…] segue un percorso, corre se è lungo e si ferma a 'fino' metri dalla meta */
  metti(x, z, y = null, yaw = this.yaw) { this.verso = null; this.c.metti(x, z, y); this.yaw = this.g.yaw = this.g.yp = yaw; this.vx = this.vz = this.vel = this.vg = 0; this.seduto = null; this._scrivi(); return this; }
  /** p: {x,y,z,yaw,tipo 1 panca | 2 terra, ux, uz: dove rialzarsi} */
  siediti(p) { this.seduto = p; this.vx = this.vz = this.vel = this.vg = 0; this.c.vy = 0; this.c.aria = this.c.nuota = false; emit('siede'); }
  alzati() { const s = this.seduto; if (!s) return; this.seduto = null; if (s.ux !== undefined) { this.c.metti(s.ux, s.uz, s.y); } this.g.atterra(.4); }
  passo(dt, I, giro) {
    const G = this.g, C = this.c; if (this.blocco) I = NIENTE; let L = Math.min(1, Math.hypot(I.mx, I.my)), vx = 0, vz = 0, scatto = I.run; if (L > .05) { if (this.verso?.nodi) this.verso = null; const s = Math.sin(giro), c = Math.cos(giro); vx = -s * I.my + c * I.mx; vz = -c * I.my - s * I.mx; }
    else if (this.verso?.nodi) { const q = this.verso, N = q.nodi, d = i => Math.hypot(N[i][0] - C.p.x, N[i][1] - C.p.z); while (q.i < N.length - 1 && (d(q.i) < .7 || d(q.i + 1) < Math.hypot(N[q.i + 1][0] - N[q.i][0], N[q.i + 1][1] - N[q.i][1]) * .96)) q.i++; const ult = q.i === N.length - 1, e = d(q.i); q.t = (q.t || 0) + dt; if ((q.tm = (q.tm ?? .7) - dt) < 0) { q.tm = .7; const m = Math.hypot(C.p.x - (q.x0 ?? 1e9), C.p.z - (q.z0 ?? 1e9)); q.x0 = C.p.x; q.z0 = C.p.z; q.bloc = m < .22 ? (q.bloc || 0) + 1 : 0; } if (ult && e < (q.fino ?? .3) || q.bloc > 1 || q.t > 40) { this.verso = null; q.fn?.(!(ult && e < (q.fino ?? .3) + .8)); } else { L = ult ? Math.min(1, .25 + (e - (q.fino ?? .3)) * 1.6) : 1; vx = (N[q.i][0] - C.p.x) / (e || 1) * L; vz = (N[q.i][1] - C.p.z) / (e || 1) * L; scatto = q.corre && (!ult || e > 2.4); } }
    else if (this.verso) { const q = this.verso, ex = q.x - C.p.x, ez = q.z - C.p.z, e = Math.hypot(ex, ez); q.t = (q.t || 0) + dt; if (e < .08 || q.t > (q.max || 1.6)) { this.verso = null; q.fn?.(); } else { L = Math.min(1, .12 + e * 1.5); vx = ex / e * L; vz = ez / e * L; } }
    if (this.seduto) { const s = this.seduto; if (L > .3 || I.jump) this.alzati(); else { C.p.set(s.x, s.y, s.z); C.y = s.y; C.off = 0; this.yaw += wrap(s.yaw - this.yaw) * (1 - Math.exp(-10 * dt)); G.yaw = this.yaw; G.pos.set(s.x, s.y, s.z); G.suolo = s.y - (s.tipo === 1 ? .02 : 0); G.passo(dt, { vel: 0, siede: s.tipo || 1, tiene: this.tieni }); return; } }
    this.buf = I.jump ? .15 : this.buf - dt; const salta = this.buf > 0 && (!C.aria || C.coy > 0); if (salta) this.buf = 0;
    const bagna = 1 - .45 * cl(C.prof / GALLA), vm = C.nuota ? (scatto ? 4.2 : 2.1) : (scatto ? CORSA : PASSO * (.35 + .65 * L)) * bagna, tx = L > .05 ? vx / L * vm : 0, tz = L > .05 ? vz / L * vm : 0;
    // l'andatura ha un po' di peso: parte subito, prende lo scatto in un attimo, frena con garbo, e se torna indietro di corsa scivola un poco
    const va = Math.hypot(this.vx, this.vz), verso = L > .05 && va > .4 ? (this.vx * tx + this.vz * tz) / (va * vm) : 1, inverte = verso < -.35 && va > 3.6 && !C.aria && !C.nuota, k = C.aria ? 3.2 : C.nuota ? 4 : L <= .05 ? 10 : inverte ? 6.5 : scatto && va > PASSO * .85 ? 7.5 : 11, e = 1 - Math.exp(-k * dt); this.vx += (tx - this.vx) * e; this.vz += (tz - this.vz) * e;
    if (inverte && !this.gomme) { this.gomme = .5; emit('scivola', { su: C.su }); } if (this.gomme > 0) { const era = this.gomme; this.gomme = Math.max(0, era - dt); if (era > .32 && C.su < 3 && (this.nG = !this.nG)) this.fx?.polvere(C.p.x, C.y, C.p.z, 2, .30); }
    const x0 = C.p.x, z0 = C.p.z, ev = C.passo(dt, this.vx, this.vz, { salta, tieni: I.hold, g: this.leggero }); const vr = Math.hypot(C.p.x - x0, C.p.z - z0) / Math.max(dt, .001); if (C.urto) { this.vx = sm(this.vx, (C.p.x - x0) / dt, 14, dt); this.vz = sm(this.vz, (C.p.z - z0) / dt, 14, dt); } this.vel = sm(this.vel, Math.min(vr, vm + .4), 18, dt);
    // si volta come una molla smorzata: nessuno scatto quando si cambia direzione
    if (L > .05) { const a = Math.atan2(vx, vz), w = C.aria ? 7 : this.vel > 4.5 ? 13 : 17, x = -wrap(a - this.yaw), j = (this.vg + w * x) * dt, q = Math.exp(-w * dt); this.vg = (this.vg - w * j) * q; this.yaw = wrap(a + (x + j) * q); } else { this.vg *= Math.exp(-16 * dt); this.yaw = wrap(this.yaw + this.vg * dt); }
    const p = C.p, y = C.y; if (ev === 'salto') { G.salta(); emit('salto'); this.fx?.polvere(p.x, y, p.z, 4, .26); } else if (ev === 'fuori') { G.salta(); emit('fuori'); this.fx?.tuffo(p.x, C.w, p.z, .5); } else if (ev === 'terra') { G.atterra(C.forza); emit('terra', { f: C.forza, su: C.su }); if (C.prof > .06) this.fx?.tuffo(p.x, C.w, p.z, .3); else this.fx?.polvere(p.x, y, p.z, 4 + C.forza * 4, .28 + .10 * C.forza); } else if (ev === 'tuffo') { emit('tuffo', C.forza); this.fx?.tuffo(p.x, C.w, p.z, .4 + C.forza); } else if (ev === 'nuoto') this.fx?.anello(p.x, C.w, p.z, 1.8);
    G.yaw = this.yaw; this._scrivi(); G.passo(dt, { vel: C.aria ? this.vel * .4 : this.vel, aria: C.aria && (C.vy > .5 || C.p.y - C.q > .25), vy: C.vy, nuota: C.nuota, tiene: this.tieni });
    // passi e scie
    const np = Math.floor(G.fase / Math.PI); if (np !== this.nP) { this.nP = np; if (!C.aria && !C.nuota && this.vel > .6) { emit('passo', { su: C.su, corre: this.vel > 3.6, acqua: C.prof > .05 }); if (C.prof > .05) this.fx?.anello(p.x, C.w, p.z, .9, .6, .55); else if (this.vel > 3.6 && C.su < 2) this.fx?.polvere(p.x - Math.sin(this.yaw) * .2, y, p.z - Math.cos(this.yaw) * .2, this.vel > 5.6 ? 2 : 1, this.vel > 5.6 ? .26 : .2); } }
    if (C.nuota && (this.tA -= dt * (1 + this.vel)) < 0) { this.tA = 1; this.fx?.anello(p.x, C.w, p.z, 1.5, 1.1, .6); if (this.vel > 1) emit('bracciata'); }
  }
  _scrivi() { const C = this.c, G = this.g; G.pos.set(C.p.x, C.y, C.p.z); G.suolo = C.nuota ? C.y - 9 : C.prof > .3 ? C.y - 9 : C.aria ? C.q : C.y; }
}
