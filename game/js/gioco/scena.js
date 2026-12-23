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
const PV = new T.Vector3();
export const LAGO = a => -.7 + 2.1 * a; // andamento 0…1 → quota del lago
export class Villaggio {
  constructor(canvas, livello, base = 'data/') { this.R = new Rend(canvas, livello); this.base = base; this.t = 0; this.ora = 10; this.acqua = .8; this.aurora = .4; this.pianeta = 1; this.extra = []; this.gatti = []; this.lagoY = 9; }
  async carica(av = () => { }) {
    const R = this.R, W = this.W = new Mondo(R, this.base); let a = 0, b = 0; const p = () => av(a * .8 + b * .2); const [J, sg, sn] = await Promise.all([fetch(this.base + 'fisica.json').then(r => r.json()), apri(this.base + 'gatti.txt').then(x => (b += .5, p(), x)), apri(this.base + 'nebula.txt').then(x => (b += .5, p(), x)), W.carica(x => { a = x; p(); })]);
    this.vestiti = apri(this.base + 'vestiti.txt').then(v => { sg.unisci(v); for (const m of R.scena.children) { const g = m.userData.gatto; if (g?.vesti) g.vesti(g.look); } return true; }, e => (console.warn('Vestiti non arrivati', e), false)); // il guardaroba arriva mentre si è sul titolo
    this.S = new Sartoria(sg); this.N = new SartaNebula(sn); new Ombrine(R); this.F = new Fisica(W, J); this.fx = new Effetti(R); this.occ = new Occhio(R.cam);
    R.prima = () => { UA.uHaRif.value = R.rR && R.specchio !== null ? 1 : 0; if (R.rR) UA.uRifl.value = R.rR.texture; UA.uPx.value.set(1 / R.rS.width, 1 / R.rS.height); }; R.r.setClearColor(0, 0); this.lago(this.acqua); return this;
  }
  gioca(look, x = -20.6, z = 5.4, yaw = .2) { this.pl = new Giocatore(this.R, this.S, this.F, this.fx, look); this.pl.metti(x, z, 2, yaw); this.neb = new Compagna(this.R, this.N, this.F, this.fx); this.neb.metti(x - 1, z - .6, 2, yaw); this.pl.g.primo = this.neb.g.primo = true; this.occ.subito(this.pl.p); return this; }
  lago(a) { this.acqua = a; const y = LAGO(a); if (Math.abs(y - this.lagoY) > .0015) { this.lagoY = y; this.W.quotaLago(y); } }
  passo(dt, I, look) {
    this.t += dt; const { pl, neb, occ, F } = this; pl.passo(dt, I, occ.g); neb.passo(dt, pl); for (const e of this.extra) e.passo(dt, this); occ.passo(dt, { x: pl.p.x, y: pl.y, z: pl.p.z }, { yaw: pl.yaw, vel: pl.vel, aria: pl.aria, seduto: pl.seduto && pl.seduto.tipo === 1 }, look, F); this.fx.passo(dt);
  }
  /** punto del mondo → pixel dello schermo, con la stessa curvatura dello shader; null se è fuori vista */
  schermo(x, y, z) { const C = this.R.cam, K = U.uCur.value, D = U.uCurD.value, d = Math.max((x - K.x) * D.x + (z - K.y) * D.y, 0); PV.set(x, y - d * d * K.z, z).applyMatrix4(C.matrixWorldInverse); const pr = -PV.z; if (pr < .4) return null; PV.applyMatrix4(C.projectionMatrix); return { x: (PV.x * .5 + .5) * this.R.L, y: (.5 - PV.y * .5) * this.R.A, d: pr }; }
  /** prepara tutti i programmi prima di mostrare il mondo: niente scatti ai primi passi */
  async prepara() { const { R } = this; this.disegna(); try { for (const [s, c] of [[R.scena, R.cam], [R.acque, R.cam], [R.ombre, R.camO], [R.rifl, R.cam]]) await R.r.compileAsync(s, c); } catch { } }
  disegna(dt = .016) {
    const { R, W, occ } = this, C = R.cam; mettiOra(this.ora); U.uT.value = this.t; R.taglia(); const b = occ.b || C.position, D = U.uCurD.value; R.fuoco.set(b.x + D.x * 6, b.y, b.z + D.y * 6); U.uNeb.value.set(34, 120, .55, 0); R.uF.g.value.y = Cielo.s; UA.uAur.value = this.aurora; UA.uPian.value = this.pianeta;
    // dettaglio dei personaggi secondo la distanza
    for (const g of W.R.scena.children) { const k = g.userData.gatto; if (!k) continue; const d = Math.hypot(k.pos.x - C.position.x, k.pos.y - C.position.y, k.pos.z - C.position.z); k.lod(d < (k.primo ? 17 : 7.5 * R.q.det) ? 0 : d < 21 * R.q.det ? 1 : 2); g.userData.noOm = Math.hypot(k.pos.x - R.fuoco.x, k.pos.z - R.fuoco.z) > R.q.raggio; g.userData.noRif = k.pos.y - W.yLago > 3.5 || d > 30; }
    W.scegli(C, R.fuoco, occ.k < .5 ? occ.testa : null, dt); occ.buco(R, W.coperto, dt); R.specchio = W.lagoVisto ? W.yLago : null; R.disegna();
  }
}
