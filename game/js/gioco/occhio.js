// La telecamera: vista ampia attorno a chi gioca, gira col dito, col mouse o con i tasti; anticipa la corsa e, se qualcosa copre chi gioca, apre un foro.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), TAU = Math.PI * 2, wr = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; }, RAD = Math.PI / 180, V = new T.Vector3();
/** inclinazione di partenza: bassa quanto basta per vedere insieme la strada, le insegne e il cielo */
export const ALTO = 23 * RAD;
export class Occhio {
  constructor(cam) { this.cam = cam; this.giro = .2; this.alto = ALTO; this.dist = 9.2; this.c = new T.Vector3(); this.g = this.giro; this.a = this.alto; this.d = this.dist; this.foro = 0; this.ripresa = null; this.k = 0; this.fermo = 0; this.testa = new T.Vector3(); this.scossa = 0; this.t = 0; this.auto = 1; this.scarto = [0, 0]; this.sc = [0, 0]; this.sed = 0; this.fov = 50; this.corsa = 0; this.av = [0, 0]; this.lim = [3.6, 21, 5 * RAD, 76 * RAD]; this.moto = 1; }
  /** la vista torna dietro a chi gioca */
  dietro(yaw) { this.giro = wr(yaw + Math.PI); this.fermo = 0; }
  subito(p) { this.c.set(p.x, p.y, p.z); this.g = this.giro; this.a = this.alto; this.d = this.dist; this.foro = 0; this.av[0] = this.av[1] = 0; this.corsa = 0; }
  /** inquadratura speciale (dialoghi, foto): {c:[x,y,z], giro, alto, dist, fov, terra} con gradi; terra = quanto può scendere verso il suolo; null per tornare normale */
  gira(r) { this.ripresa = r; }
  /** p posizione di chi gioca (quota mostrata), vel velocità, look [dx,dy,zoom] */
  passo(dt, p, st, look, F) {
    this.t += dt; const L = Math.abs(look[0]) + Math.abs(look[1]); this.fermo = L > .001 ? 0 : this.fermo + dt; this.giro = wr(this.giro - look[0]); this.alto = cl(this.alto + look[1], this.lim[2], this.lim[3]); if (look[2]) this.dist = cl(this.dist * Math.exp(look[2] * .13), this.lim[0], this.lim[1]);
    // se cammina di lato a lungo, la vista lo accompagna piano
    if (this.auto && this.fermo > 1.2 && st.vel > 1.6 && !this.ripresa) { const q = wr(st.yaw + Math.PI - this.giro); if (Math.abs(q) < 2.5) this.giro = wr(this.giro + Math.sin(q) * dt * (.34 + .30 * this.corsa) * Math.min(1, (this.fermo - 1.2) * .8)); }
    // seduti: la vista scende e si avvicina, per guardare il lago e il cielo
    this.sed = sm(this.sed, st.seduto ? 1 : 0, 1.5, dt); if (st.seduto && !this.ripresa && this.fermo > .3) this.giro = wr(this.giro + wr(st.yaw + Math.PI - .5 - this.giro) * (1 - Math.exp(-1.3 * dt)));
    const kx = 1 - Math.exp(-9 * dt), y = p.y; this.c.x += (p.x - this.c.x) * kx; this.c.z += (p.z - this.c.z) * kx; const dy = y - this.c.y; this.c.y += dy * (1 - Math.exp(-(st.aria && Math.abs(dy) < 1.6 ? 1.6 : 6.5) * dt));
    // corsa: la vista si allarga e guarda un po' più avanti
    this.corsa = sm(this.corsa, st.vel > 4.4 && !this.ripresa ? Math.min(1, (st.vel - 4.4) / 2.2) : 0, st.vel > 4.4 ? 2.6 : 4, dt); { const m = Math.min(st.vel, 7.2) * .20, e = 1 - Math.exp(-2.2 * dt); this.av[0] += (Math.sin(st.yaw) * m - this.av[0]) * e; this.av[1] += (Math.cos(st.yaw) * m - this.av[1]) * e; }
    this.g = this.g + wr(this.giro - this.g) * (1 - Math.exp(-16 * dt)); this.a = sm(this.a, this.alto, 14, dt); this.d = sm(this.d, this.dist, 9, dt); const r = this.ripresa; this.k = sm(this.k, r ? 1 : 0, 4.2, dt); if (r) this.ult = r; const q = this.ult, k = q ? this.k * this.k * (3 - 2 * this.k) : 0, C = this.cam, asp = C.aspect;
    let g = this.g, a = this.a, d = this.d * (asp < .8 ? 1.08 : 1), cx = this.c.x + this.av[0], cy = this.c.y + 1.12 - .16 * cl((6.5 - this.d) / 3) - .32 * cl((this.a - ALTO) / .5), cz = this.c.z + this.av[1], f = this.fov + 4 * cl((7.5 - this.d) / 4) - 7 * cl((this.d - 11) / 10) + 7 * this.corsa * this.moto + (asp < .8 ? 13 : asp < 1.2 ? 6 : 0); const sd = this.sed; if (sd > .002) { a = Math.max(7.5 * RAD, a - 21 * RAD * sd); d *= 1 - .36 * sd; cy += .28 * sd; f += (43 - f) * sd; } if (k > .002 && q) { g += wr((q.giro ?? 0) * RAD - g) * k; a += ((q.alto ?? 20) * RAD - a) * k; d += ((q.dist ?? 6) * (asp < .8 ? 1.25 : 1) - d) * k; cx += (q.c[0] - cx) * k; cy += (q.c[1] - cy) * k; cz += (q.c[2] - cz) * k; f += ((q.fov ?? 34) - f) * k; }
    const P = C.position; for (let i = 0; i < 9; i++) { const e = Math.cos(a) * d; P.set(cx + Math.sin(g) * e, cy + Math.sin(a) * d, cz + Math.cos(g) * e); const t = F ? F.terreno(P.x, P.z) : -9; if (t > 90 || P.y > t + (r?.terra ?? 1.1)) break; a += 3 * RAD; } // mai dentro una rupe
    if (F && P.y < F.W.yLago + .5) P.y = F.W.yLago + .5; if (this.scossa > .001) { const s = this.scossa ** 2 * .22; P.x += Math.sin(this.t * 47) * s; P.y += Math.sin(this.t * 61) * s; this.scossa = Math.max(0, this.scossa - dt * 1.5); }
    // sposta il centro dell'immagine quando un pannello copre una parte dello schermo
    const S = this.sc, e = 1 - Math.exp(-7 * dt); S[0] += (this.scarto[0] - S[0]) * e; S[1] += (this.scarto[1] - S[1]) * e; const sx = Math.abs(S[0]) < .001 ? 0 : S[0], sy = Math.abs(S[1]) < .001 ? 0 : S[1], v = C.view; if (sx || sy) { if (!v?.enabled || v.offsetX !== sx * asp || v.offsetY !== sy) C.setViewOffset(asp, 1, sx * asp, sy, asp, 1); } else if (v?.enabled) C.clearViewOffset();
    if (C.fov !== f) { C.fov = f; C.updateProjectionMatrix(); } C.lookAt(cx, cy, cz); C.updateMatrixWorld(); U.uCurD.value.set(cx - P.x, cz - P.z).normalize(); U.uCur.value.set(cx, cz, .0028 * (1 - .36 * Math.max(k, sd)) * (1 - .25 * cl((this.d - 11) / 10)), 0); this.b = V.set(cx, cy, cz); if (r?.vede) this.testa.set(r.c[0], r.c[1], r.c[2]); else this.testa.set(p.x, p.y + .72, p.z);
  }
  /** foro davanti a chi gioca, in pixel del bersaglio di disegno */
  buco(R, coperto, dt) { this.foro = sm(this.foro, coperto && (this.k < .5 || this.ripresa?.vede) ? 1 : 0, coperto ? 9 : 5, dt); const v = U.uBuco.value; if (this.foro < .02) { v.set(0, 0, 0, 0); return; } const C = this.cam, h = this.testa; V.copy(h).project(C); const w = R.rS.width, H = R.rS.height, r = 1.9 / (Math.tan(C.fov * RAD / 2) * C.position.distanceTo(h)) * H / 2; v.set((V.x * .5 + .5) * w, (V.y * .5 + .5) * H, r * this.foro, V.z * .5 + .5 - .0006); }
}
