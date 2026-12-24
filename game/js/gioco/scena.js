// Il villaggio in funzione: carica il mondo, fa avanzare chi gioca, Nebula, telecamera, ora e lago, poi disegna.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { Rend } from '../motore/rend.js';
import { Mondo } from '../motore/mondo.js';
import { apri } from '../motore/pacco.js';
import { UA } from '../motore/acqua.js';
import { mettiOra, Cielo } from '../motore/ora.js';
import { Sartoria, SartaNebula, Ombrine, UG } from '../motore/gatto.js';
import { Effetti } from '../motore/effetti.js';
import { Fisica } from './fisica.js';
import { Giocatore } from './giocatore.js';
import { Compagna } from './compagna.js';
import { Occhio } from './occhio.js';
import { Cammini } from './cammini.js';
import { scosta } from './abitanti.js';
const PV = new T.Vector3();
export const LAGO = a => -.7 + 2.1 * a; // andamento 0…1 → quota del lago
export class Villaggio {
  constructor(canvas, livello, base = 'data/') { this.R = new Rend(canvas, livello); this.base = base; this.t = 0; this.ora = 10; this.acqua = .8; this.aurora = .4; this.pianeta = 1; this.extra = []; this.gente = []; this.gatti = []; this.lagoY = 9; this.dentro = null; }
  async carica(av = () => { }) {
    const R = this.R, W = this.W = new Mondo(R, this.base); let a = 0, b = 0; const p = () => av(a * .8 + b * .2); const [J, sg, sn] = await Promise.all([fetch(this.base + 'fisica.json').then(r => r.json()), apri(this.base + 'gatti.txt').then(x => (b += .5, p(), x)), apri(this.base + 'nebula.txt').then(x => (b += .5, p(), x)), W.carica(x => { a = x; p(); })]);
    this.vestiti = apri(this.base + 'vestiti.txt').then(v => { sg.unisci(v); for (const m of [...R.scena.children, ...(R.altra?.scena.children || [])]) { const g = m.userData.gatto; if (g?.vesti) g.vesti(g.look); } this.vestitiQui = true; return true; }, e => (console.warn('Vestiti non arrivati', e), false)); // il guardaroba arriva mentre si è sul titolo
    this.S = new Sartoria(sg); this.N = new SartaNebula(sn); new Ombrine(R); this.F = new Fisica(W, J); this.cammini = new Cammini(this.F); this.fx = new Effetti(R); this.occ = new Occhio(R.cam);
    R.prima = () => { UA.uHaRif.value = R.rR && R.specchio !== null ? 1 : 0; if (R.rR) UA.uRifl.value = R.rR.texture; UA.uPx.value.set(1 / R.rS.width, 1 / R.rS.height); }; R.r.setClearColor(0, 0); this.lago(this.acqua); return this;
  }
  gioca(look, x = -20.6, z = 5.4, yaw = .2) { this.pl = new Giocatore(this.R, this.S, this.F, this.fx, look); this.pl.metti(x, z, 2, yaw); this.neb = new Compagna(this.R, this.N, this.F, this.fx); this.neb.metti(x - 1, z - .6, 2, yaw); this.pl.g.primo = this.neb.g.primo = true; this.occ.subito(this.pl.p); return this; }
  lago(a) { this.acqua = a; const y = LAGO(a); if (Math.abs(y - this.lagoY) > .0015) { this.lagoY = y; this.W.quotaLago(y); } }
  passo(dt, I, look) {
    this.t += dt; if (this.dentro) { this.neb.g.un.uSfu.value = 0; return this.dentro.passo(dt, I, look); } const { pl, neb, occ, F } = this; pl.passo(dt, I, occ.g); neb.passo(dt, pl); this.cammini.passo(); for (const e of this.extra) e.passo(dt, this); scosta(this); occ.passo(dt, { x: pl.p.x, y: pl.y, z: pl.p.z }, { yaw: pl.yaw, vel: pl.vel, aria: pl.aria, seduto: pl.seduto && pl.seduto.tipo === 1 }, look, F); this._sfuma(dt); this.fx.passo(dt);
  }
  /** chi finisce addosso all'obiettivo svanisce in una retina; durante un dialogo anche chi passa davanti ai due che parlano */
  _sfuma(dt) {
    const C = this.R.cam, P = C.position, r = this.occ.ripresa, k = 1 - Math.exp(-9 * dt); let D = 0, ux = 0, uy = 0, uz = 0, lg = 0; if (r?.chi) { ux = r.c[0] - P.x; uy = r.c[1] - P.y; uz = r.c[2] - P.z; D = Math.hypot(ux, uy, uz) || 1; ux /= D; uy /= D; uz /= D; lg = Math.tan(C.fov * Math.PI / 360) * C.aspect; }
    const f = (g, x, y, z, salvo) => { const dx = x - P.x, dy = y + .7 - P.y, dz = z - P.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), u = g.un.uSfu; let v = Math.max(0, Math.min(1, (2.9 - d) / 1.3)); if (D && !salvo) { const t = dx * ux + dy * uy + dz * uz; if (t > 0 && t < D - .45 && Math.sqrt(Math.max(0, d2 - t * t)) < t * lg + .5) v = 1; } if (u.value !== v) u.value = Math.abs(v - u.value) < .01 ? v : u.value + (v - u.value) * k; };
    for (const a of this.gente) if (!a.dentro) f(a.g, a.p.x, a.y, a.p.z, a.g === r?.chi); f(this.neb.g, this.neb.p.x, this.neb.p.y, this.neb.p.z, true);
  }
  /** punto del mondo → pixel dello schermo, con la stessa curvatura dello shader; null se è fuori vista */
  schermo(x, y, z) { const C = this.R.cam, K = U.uCur.value, D = U.uCurD.value, d = Math.max((x - K.x) * D.x + (z - K.y) * D.y, 0); PV.set(x, y - d * d * K.z, z).applyMatrix4(C.matrixWorldInverse); const pr = -PV.z; if (pr < .4) return null; PV.applyMatrix4(C.projectionMatrix); return { x: (PV.x * .5 + .5) * this.R.L, y: (.5 - PV.y * .5) * this.R.A, d: pr }; }
  /** prepara tutti i programmi prima di mostrare il mondo: niente scatti ai primi passi */
  async prepara() { const { R } = this; this.disegna(); try { for (const [s, c] of [[R.scena, R.cam], [R.acque, R.cam], [R.ombre, R.camO], [R.rifl, R.cam]]) await R.r.compileAsync(s, c); } catch { } }
  /** chi gioca (e Nebula) camminano su un'altra fisica: la stanza, o di nuovo il villaggio */
  usaFisica(F) { const { pl, neb } = this; this.F = pl.F = pl.c.F = neb.F = neb.c.F = F; }
  /** dove si trova chi gioca sulla mappa, anche quando è in una casa */
  get qui() { return this.dentro ? this.dentro.uscio : { x: this.pl.p.x, z: this.pl.p.z, yaw: this.pl.yaw }; }
  /** fotografa il villaggio senza chi gioca: la veduta dalle finestre, il telescopio. r = {p: da dove, v: verso dove, fov, asp, curva}; dest = dove finisce l'immagine (null = schermo) */
  foto(r, dest = null, sip = null) {
    const { R, W } = this, C = R.cam, qui = R.altra ? R.insieme(R.altra) : null, f = R.uF, g = f.g.value, era = [C.fov, C.aspect, f.t.value.w, g.w, f.sip.value.clone(), R.chiuso, U.uSuolo.value, U.uLamp.value, U.uMappa.value.clone(), U.uVento.value.z, U.uFinS.value.w, U.uBuco.value.clone()], fu = this.fu; R.taglia(); if (C.view?.enabled) C.clearViewOffset();
    if (R.chiuso) R.chiudi(null); if (fu) { U.uSuolo.value = fu.suolo; U.uLamp.value = fu.lamp; U.uMappa.value.copy(fu.mappa); } U.uVento.value.z = .6; U.uFinS.value.w = 0; U.uBuco.value.set(0, 0, 0, 0); C.fov = r.fov || 40; C.aspect = r.asp || R.L / R.A; C.updateProjectionMatrix(); C.position.set(...r.p); C.lookAt(...r.v); C.updateMatrixWorld(true); mettiOra(this.ora); U.uT.value = this.t; const D = U.uCurD.value.set(r.v[0] - r.p[0], r.v[2] - r.p[2]).normalize(), k = r.fuoco || 22; R.fuoco.set(r.p[0] + D.x * k, W.yLago + 1, r.p[2] + D.y * k); U.uCur.value.set(R.fuoco.x, R.fuoco.z, r.curva ?? .0030, 0); U.uNeb.value.set(...(r.neb || [34, 120, .55, 0])); UA.uAur.value = this.aurora; UA.uPian.value = this.pianeta; g.y = Cielo.s; g.w = 0; f.t.value.w = 0; if (sip) f.sip.value.set(...sip); else f.sip.value.w = 0;
    for (const m of R.scena.children) { const q = m.userData.gatto; if (!q) continue; const d = Math.hypot(q.pos.x - r.p[0], q.pos.z - r.p[2]); m.layers.mask = d < R.q.lontano ? 1 : 0; q.lod(d < 9 ? 1 : 2); m.userData.noOm = d > 34; m.userData.noRif = true; } W.scegli(C, R.fuoco, null, 9); R.specchio = W.lagoVisto ? W.yLago : null; R.disegna(dest);
    [C.fov, C.aspect, f.t.value.w, g.w] = era; f.sip.value.copy(era[4]); C.updateProjectionMatrix(); if (qui) R.insieme(R.altra); if (era[5]) R.chiudi(era[5]); U.uSuolo.value = era[6]; U.uLamp.value = era[7]; U.uMappa.value.copy(era[8]); U.uVento.value.z = era[9]; U.uFinS.value.w = era[10]; U.uBuco.value.copy(era[11]);
  }
  disegna(dt = .016) { if (this.dentro) this.dentro.disegna(dt); else this.fuori(dt); }
  fuori(dt = .016) {
    const { R, W, occ } = this, C = R.cam; mettiOra(this.ora); U.uT.value = this.t; R.taglia(); const b = occ.b || C.position, D = U.uCurD.value; R.fuoco.set(b.x + D.x * 6, b.y, b.z + D.y * 6); U.uNeb.value.set(34, 120, .55, 0); R.uF.g.value.y = Cielo.s; UA.uAur.value = this.aurora; UA.uPian.value = this.pianeta;
    // dettaglio dei personaggi secondo la distanza
    const E = C.matrixWorldInverse.elements, tx = Math.tan(C.fov * Math.PI / 360) * C.aspect * 1.12, ty = 2.2; const rp = occ.k > .3 && occ.ripresa?.vede ? occ.ripresa : null, rx = rp ? rp.c[0] - C.position.x : 0, rz = rp ? rp.c[2] - C.position.z : 0, rl = Math.hypot(rx, rz) || 1; for (const g of W.R.scena.children) { const k = g.userData.gatto; if (!k) continue; const q = k.pos; if (rp && !k.primo && k !== rp.chi) { const ax = q.x - C.position.x, az = q.z - C.position.z; k.cela = (ax * rx + az * rz) / rl < rl + .3 && Math.abs(ax * rz - az * rx) / rl < 1.0; } else k.cela = !!this.dentro; const d = Math.hypot(q.x - C.position.x, q.y - C.position.y, q.z - C.position.z), vx = E[0] * q.x + E[4] * q.y + E[8] * q.z + E[12], vz = -(E[2] * q.x + E[6] * q.y + E[10] * q.z + E[14]), vede = !k.cela && vz > -1 && Math.abs(vx) < vz * tx + ty && d < R.q.lontano; g.layers.mask = vede ? 1 : 0; k.lod(d < (k.primo ? 17 : 7.5 * R.q.det) ? 0 : d < 21 * R.q.det ? 1 : 2); const f = Math.hypot(q.x - R.fuoco.x, q.z - R.fuoco.z); g.userData.noOm = k.cela || f > (vede ? Math.min(R.q.raggio, 19) : 7); g.userData.noRif = !vede || q.y - W.yLago > 3.5 || d > (k.primo ? 30 : 22); }
    W.scena = occ.k > .5 && !!occ.ripresa?.vede; W.scegli(C, R.fuoco, occ.k < .5 || occ.ripresa?.vede ? occ.testa : null, dt); occ.buco(R, W.coperto, dt); R.specchio = W.lagoVisto ? W.yLago : null; R.disegna();
  }
}
