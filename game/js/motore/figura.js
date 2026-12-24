// Il corpo che si muove: scheletro di 24 ossa scritto in una texture condivisa, movimenti a codice, molle per capelli e cappucci, ombra di contatto.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, VERT } from './glsl.js';
import { OVS, UO, OPZ, registra } from './materia.js';
export const MAXG = 40, NOSSA = 24;
const dati = new Float32Array(NOSSA * 3 * MAXG * 4), tex = new T.DataTexture(dati, NOSSA * 3, MAXG, T.RGBAFormat, T.FloatType); tex.magFilter = tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
const libere = Array.from({ length: MAXG }, (_, i) => MAXG - 1 - i); export const UG = { uOssa: { value: tex } };
const OFS = `precision mediump float; out vec4 o; void main(){o=vec4(1.);}`;
// ---- piccola algebra senza allocazioni ----
export const W = Array.from({ length: NOSSA }, () => new Float64Array(12)), Lm = new Float64Array(12);
export function mul(o, a, b) { for (let r = 0; r < 3; r++) { const i = r * 4, x = a[i], y = a[i + 1], z = a[i + 2]; o[i] = x * b[0] + y * b[4] + z * b[8]; o[i + 1] = x * b[1] + y * b[5] + z * b[9]; o[i + 2] = x * b[2] + y * b[6] + z * b[10]; o[i + 3] = x * b[3] + y * b[7] + z * b[11] + a[i + 3]; } }
export function loc(o, rx, ry, rz, tx, ty, tz, sx, sy, sz) { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); // Y·X·Z
  o[0] = (c * e + d * b * f) * sx; o[1] = (d * b * e - c * f) * sy; o[2] = d * a * sz; o[3] = tx; o[4] = a * f * sx; o[5] = a * e * sy; o[6] = -b * sz; o[7] = ty; o[8] = (c * b * f - d * e) * sx; o[9] = (d * f + c * b * e) * sy; o[10] = c * a * sz; o[11] = tz; }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ap = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), sin = Math.sin, cos = Math.cos, PI2 = Math.PI * 2, mo = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** posa = 24 ossa × 9 numeri (rotazione xyz, spostamento xyz, scala xyz) */
export const nuovaPosa = () => { const p = new Float32Array(NOSSA * 9); for (let i = 0; i < NOSSA; i++) p[i * 9 + 6] = p[i * 9 + 7] = p[i * 9 + 8] = 1; return p; };
// orS/orD = capelli ai lati, co1/co2 = mani aperte (destra, sinistra), co3/co4 = pugni, co5 = ciuffi e code, sch = cappuccio e zaino
const B = { bacino: 0, busto: 1, petto: 2, testa: 3, orS: 4, orD: 5, brS: 6, avS: 7, maS: 8, brD: 9, avD: 10, maD: 11, gaS: 12, giS: 13, piS: 14, gaD: 15, giD: 16, piD: 17, co1: 18, co2: 19, co3: 20, co4: 21, co5: 22, sch: 23 };
export { B as OSSI };

/** ombra di contatto: una macchia morbida sotto ogni personaggio, tutte in un solo disegno */
export class Ombrine {
  constructor(R, n = MAXG + 24) {
    this.n = n; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.a.setUsage(T.DynamicDrawUsage); this.b.setUsage(T.DynamicDrawUsage); g.setAttribute('aO', this.a); g.setAttribute('aA', this.b); g.instanceCount = n;
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U }, vertexShader: `${COMUNE}${VERT} in vec4 aO; in float aA; out vec3 k; void main(){ k=vec3(position.xz,aA); vec3 w=aO.xyz+vec3(position.x*aO.w,.022,position.z*aO.w); gl_Position=aA<.01?vec4(2.,2.,2.,1.):schermo(w); gl_Position.z-=.0006*gl_Position.w; }`, fragmentShader: `precision highp float; in vec3 k; out vec4 o; void main(){ float d=length(k.xy),a=smoothstep(1.,.12,d); a*=a*(3.-2.*a)*.5+.5; o=vec4(mix(vec3(1.),vec3(.42,.38,.62),a*k.z),1.); }`, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    this.mesh = new T.Mesh(g, m); this.mesh.renderOrder = 5; R.metti(this.mesh, { om: false, rif: false }); Ombrine.unica = this;
  }
  metti(i, x, y, z, r, a) { this.a.setXYZW(i, x, y, z, r); this.b.setX(i, a); this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** braccia in avanti a reggere qualcosa con due mani */
const PORTA = [['brS', -.86, -.34, -.16], ['brD', -.86, .34, .16], ['avS', -.72, -.16, 0], ['avD', -.72, .16, 0], ['maS', 0, 0, 0], ['maD', 0, 0, 0]];
/** molla smorzata: o = [posizione, velocità] insegue m */
const molla = (o, m, k, d, dt, lim) => { o[1] += ((m - o[0]) * k - o[1] * d) * dt; o[0] = cl(o[0] + o[1] * dt, -lim, lim); return o[0]; };
export class Figura {
  constructor(R, sarta, aspetto, { seme = Math.random() * 100, om = true, vs, fs } = {}) {
    this.R = R; this.sarta = sarta; this.riga = libere.pop() ?? 0; this.s = seme; this.pos = new T.Vector3(); this.yaw = 0; this.vel = 0; this.vy = 0; this.aria = false; this.fase = seme; this.posa = nuovaPosa(); this.meta = nuovaPosa(); this.t = seme * 7; this.emo = null; this.emoT = 0; this.parla = 0; this.scala = 1; this.molla = { s: 0, v: 0 }; this.yp = 0; this.giro = 0; this.occhi = { t: 2 + (seme * 3.7) % 3, b: 0, gx: 0, gy: 0, mx: 0, my: 0, tg: 1 }; this.umore = 'calmo'; this.guarda = null; this.testaY = 0; this.testaX = 0; this.mix = 14; this.stato = '';
    this.acc = 0; this.frena = 0; this.fermoDa = 0; this.vp = 0; this.mo = { cx: [0, 0], cz: [0, 0], lx: [0, 0], lz: [0, 0], sx: [0, 0], pi: [0, 0], ro: [0, 0] };
    const j = sarta.pk.j.testa, un = this.un = { ...U, ...UG, uRiga: { value: this.riga }, uQ: { value: new T.Vector4(...j.o, j.q) }, uVis: { value: new T.Vector4(0, 0, 0, .2) }, uSgu: { value: new T.Vector4(0, 0, 1, 0) }, uCig: { value: new T.Vector4(0, 0, 0, 0) }, uOgg: { value: new T.Vector4(0, 0, 0, 0) }, uSfu: { value: 0 }, ...this.proprie() };
    const mat = this.mat = registra(new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, defines: { OSSA: 1, OMBRE: OPZ.OMBRE }, uniforms: un })); mat.userData.v = { OSSA: 1 }; mat.userData.ombra = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: OVS, fragmentShader: OFS, defines: { OSSA: 1 }, uniforms: { ...U, ...UO, uOssa: UG.uOssa, uRiga: un.uRiga, uQ: un.uQ }, side: T.DoubleSide, colorWrite: false });
    this.mesh = new T.Mesh(new T.BufferGeometry(), mat); this.mesh.matrixAutoUpdate = false; this.mesh.userData.figura = this; this.G = []; this.l = -1; this.vesti(aspetto); R.metti(this.mesh, { om, rif: true });
  }
  proprie() { return {}; }
  /** i livelli di dettaglio si cuciono solo quando servono; il 2 fa anche ombra e riflesso */
  vesti(L) { const v = this.G; this.look = L; this.G = [null, null, this.sarta.geo(L, 2)]; const l = this.l; this.l = -1; this.lod(l < 0 ? 2 : l); v.forEach(g => g && this.sarta.lascia(g)); }
  lod(l) { if (l === this.l) return; this.l = l; this.mesh.geometry = this.G[l] ??= this.sarta.geo(this.look, l); const u = this.mesh.userData; if (u.gem) u.gem.geometry = this.G[2]; if (u.spe) u.spe.geometry = this.G[2]; }
  /** ricuce il livello più ricco (sono arrivati i dettagli fini) */
  rifinisci() { const v = this.G[0]; if (!v) return false; this.G[0] = null; if (this.l === 0) { this.l = -1; this.lod(0); } this.sarta.lascia(v); return true; }
  via() { this.R.togli(this.mesh); this.G.forEach(g => g && this.sarta.lascia(g)); libere.push(this.riga); Ombrine.unica?.metti(this.riga, 0, 0, 0, 0, 0); this.mat.dispose(); this.mat.userData.ombra.dispose(); }
  fai(e, durata = 2.4) { this.emo = e; this.emoT = 0; this.emoD = durata; }
  /** avanza animazione, viso e ossa. st: {vel, aria, vy, siede, nuota, tiene} */
  passo(dt, st = {}) {
    dt = Math.min(dt, .1); this.t += dt; const t = this.t, p = this.meta, M = this.molla, Q = this.mo; const v = this.vel = ap(this.vel, st.vel || 0, 13, dt); p.fill(0); for (let i = 0; i < NOSSA; i++) p[i * 9 + 6] = p[i * 9 + 7] = p[i * 9 + 8] = 1; const r = (b, x, y, z) => { const i = B[b] * 9; p[i] += x; p[i + 1] += y; p[i + 2] += z; }, m = (b, x, y, z) => { const i = B[b] * 9 + 3; p[i] += x; p[i + 1] += y; p[i + 2] += z; }, sc = (b, x, y, z) => { const i = B[b] * 9 + 6; p[i] *= x; p[i + 1] *= y; p[i + 2] *= z; };
    let dy = this.yaw - this.yp; while (dy > Math.PI) dy -= PI2; while (dy < -Math.PI) dy += PI2; this.yp = this.yaw; this.giro = ap(this.giro, cl(dy / Math.max(dt, .001), -9, 9), 9, dt); this.acc = ap(this.acc, cl((v - this.vp) / Math.max(dt, .001), -30, 30), 11, dt); this.vp = v;
    // cammina, corre, scatta: si passa da uno all'altro senza salti, il passo si allunga con la velocità
    const cam = mo(.05, 1.3, v), cor = mo(2.9, 5.0, v), spr = mo(5.2, 7.0, v), passoL = .54 + .66 * cor + .34 * spr; this.fase += v * dt / passoL * Math.PI; const f = this.fase, s = sin(f), c = cos(f), s1 = sin(f - .38), s2 = sin(f - .80), c2 = cos(2 * f), respiro = sin(t * 1.9), fermo = 1 - cam; this.fermoDa = v < .1 ? this.fermoDa + dt : 0;
    // chi correva e si pianta: il corpo resta indietro, i piedi avanti
    if (this.acc < -13 && this.velPrima > 4.2 && !st.aria) this.frena = Math.min(1, this.frena + dt * 9); else this.frena = ap(this.frena, 0, 7, dt); this.velPrima = Math.max(v, (this.velPrima || 0) - dt * 14);
    r('brS', -.05, 0, -.31); r('brD', -.05, 0, .31); r('avS', -.18, 0, -.05); r('avD', -.18, 0, .05); sc('petto', 1 + .008 * respiro, 1 + .012 * respiro, 1 + .014 * respiro); r('brS', 0, 0, .025 * respiro); r('brD', 0, 0, -.025 * respiro);
    const pe = sin(t * .43 + this.s) * fermo; r('busto', .012 * respiro * fermo, 0, .020 * pe); m('bacino', .010 * pe, 0, 0); r('bacino', 0, .035 * pe, -.018 * pe); r('testa', -.018 * respiro * fermo, 0, .02 * sin(t * .53) * fermo); // peso da una gamba all'altra
    if (st.aria) { const su = cl((st.vy || 0) / 5, -1, 1), slan = .18 * cor; r('gaS', -.62 - .25 * su, 0, .10); r('giS', .90 + .2 * su, 0, 0); r('gaD', .20 + .3 * su, 0, -.10); r('giD', .55, 0, 0); r('brS', -.35, 0, 1.15 - .35 * su); r('brD', -.35, 0, -1.15 + .35 * su); r('avS', -.45, 0, 0); r('avD', -.45, 0, 0); r('bacino', slan, 0, 0); r('busto', .10, 0, 0); r('testa', -.12 * su - slan * .8, 0, 0); M.v += (su * .5 - M.s) * dt * 60; }
    else if (st.nuota) { const w = cl(v / 1.1), n = this.nu = (this.nu || 0) + dt * (2.6 + v * 1.9), a = sin(n), b = cos(n), th = .42 + .66 * w; m('bacino', 0, .235 + .020 * sin(n * .5), 0); r('bacino', th, 0, a * .05); r('busto', .06, 0, -a * .04); r('testa', -(th + .02) * .94, 0, a * .03); r('gaS', .10 + .10 * w - a * .34, 0, .05); r('gaD', .10 + .10 * w + a * .34, 0, -.05); r('giS', .25 + Math.max(0, a) * .35, 0, 0); r('giD', .25 + Math.max(0, -a) * .35, 0, 0); r('piS', .5, 0, 0); r('piD', .5, 0, 0);
      r('brS', -1.35 - .35 * w + a * (.30 + .35 * w), .1, .25 + b * .30); r('brD', -1.35 - .35 * w - a * (.30 + .35 * w), -.1, -.25 + b * .30); r('avS', -.35, .1, 0); r('avD', -.35, -.1, 0); }
    else if (st.siede >= 3) { // disteso sulla schiena, coda di lato sul materasso; nell'amaca (4) il busto segue la curva della tela
      const a = st.siede - 3; m('bacino', 0, -.20 + a * .02, a * .12); r('bacino', -1.50 + a * .42, 0, 0); r('gaS', -a * .30, 0, 0); r('gaD', -a * .30, 0, 0); r('busto', .08, 0, 0); r('petto', .12, 0, 0); r('testa', .26 + .02 * respiro, 0, 0); r('gaS', -.10, 0, .13); r('gaD', -.10, 0, -.13); r('giS', .16, 0, 0); r('giD', .22, 0, 0); r('brS', -.30, 0, .10); r('brD', -.30, 0, -.10); r('avS', -.95, .55, 0); r('avD', -.95, -.55, 0); }
    else if (st.siede) { m('bacino', 0, st.siede === 2 ? -.245 : -.02, -.04); r('gaS', -1.50, .16, 0); r('gaD', -1.50, -.16, 0); r('giS', st.siede === 2 ? .15 : 1.25, 0, 0); r('giD', st.siede === 2 ? .15 : 1.25, 0, 0); r('piS', st.siede === 2 ? .1 : .12, 0, 0); r('piD', st.siede === 2 ? .1 : .12, 0, 0); r('busto', -.06, 0, 0); r('brS', -.42, 0, .12); r('brD', -.42, 0, -.12); r('avS', -.55, .3, 0); r('avD', -.55, -.3, 0); }
    else if (cam > .004) {
      const A = (.62 + .40 * cor + .10 * spr) * cam, G = (.62 + .95 * cor + .25 * spr) * cam, av = .12 * cor + .10 * spr, slS = Math.max(0, c), slD = Math.max(0, -c);
      r('gaS', -s * A - av, 0, .02); r('gaD', s * A - av, 0, -.02); r('giS', (slS * slS * (.35 + slS * .65) * G + .08 + .24 * cor + Math.max(0, -s) * .12 * cor) * cam, 0, 0); r('giD', (slD * slD * (.35 + slD * .65) * G + .08 + .24 * cor + Math.max(0, s) * .12 * cor) * cam, 0, 0);
      r('piS', (-Math.max(0, s) * .34 + Math.max(0, -s) * (.30 + .25 * cor) + slS * .18) * cam, 0, 0); r('piD', (-Math.max(0, -s) * .34 + Math.max(0, s) * (.30 + .25 * cor) + slD * .18) * cam, 0, 0);
      const oB = (.58 + .42 * cor + .20 * spr) * cam; r('brS', s1 * oB + .10 * spr, 0, (-.03 + .20 * cor) * cam); r('brD', -s1 * oB + .10 * spr, 0, (.03 - .20 * cor) * cam); r('avS', -(.26 + 1.02 * cor + .16 * spr + .24 * Math.max(0, -s2)) * cam, 0, 0); r('avD', -(.26 + 1.02 * cor + .16 * spr + .24 * Math.max(0, s2)) * cam, 0, 0); r('maS', .16 * s2 * cam, 0, 0); r('maD', -.16 * s2 * cam, 0, 0);
      const alto = (.5 + .5 * c2) * (1 - cor) * .024 + (.5 - .5 * cos(2 * f + .5)) * cor * (.060 + .022 * spr); m('bacino', s * .012 * cam * (1 - cor * .6), (alto - .010 - .012 * cor) * cam, 0); r('bacino', .04 * cam + .12 * cor + .13 * spr, s * .12 * cam, c * .050 * cam * (1 - .4 * cor)); r('busto', .03 * cam + .05 * cor + .05 * spr, -s1 * .15 * cam, -cos(f - .38) * .055 * cam); r('petto', .02 * spr, -s2 * .10 * cam, 0); r('testa', -.05 * cam - .14 * cor - .16 * spr + c2 * .022 * cam, s2 * .11 * cam, cos(f - .8) * .022 * cam);
      const q = c2 * .022 * cam * (cor > .5 ? -1 : 1); sc('bacino', 1 - q * .5, 1 + q, 1 - q * .5); }
    if (this.frena > .01) { const k = this.frena; r('bacino', -.34 * k, 0, 0); m('bacino', 0, -.030 * k, -.03 * k); r('gaS', -.52 * k, 0, .05 * k); r('gaD', -.20 * k, 0, -.05 * k); r('giS', .16 * k, 0, 0); r('giD', .52 * k, 0, 0); r('brS', -.45 * k, 0, .55 * k); r('brD', -.45 * k, 0, -.55 * k); r('testa', .20 * k, 0, 0); }
    // slancio in avanti quando parte, spalle dentro la curva quando gira: con una molla, così tutto arriva un attimo dopo
    r('bacino', molla(Q.pi, cl(this.acc * .016, -.16, .24) * (st.siede || st.nuota ? 0 : 1), 120, 15, dt, .4), 0, molla(Q.ro, cl(-this.giro * (.018 + .012 * v) * cam, -.34, .34), 110, 14, dt, .5)); r('testa', 0, cl(this.giro * .055, -.40, .40), -Q.ro[0] * .55);
    // emozioni
    let feli = 0, cig = 0, cT = 0, cS = 0, boc = 0, sor = .25, pup = 1; const u = this.umore; if (u === 'felice') sor = 1; else if (u === 'triste') { sor = -1; cig = 1; cT = -.45; cS = .004; } else if (u === 'arrabbiato') { sor = -.6; cig = 1; cT = .50; cS = -.012; } else if (u === 'sorpreso') { boc = .55; sor = -.1; cig = 1; cS = .022; pup = .72; } else if (u === 'dubbio') { sor = -.3; cig = 1; cT = .18; cS = .010; }
    if (this.emo) { this.emoT += dt; const e = this.emoT, D = this.emoD, k = cl(e * 5) * cl((D - e) * 5), a = e * PI2; if (e >= D) this.emo = null;
      switch (this.emo) {
        case 'saluta': r('brD', 0, 1.0 * k, -1.30 * k); r('avD', 0, 0, (-.95 + sin(a * 1.5) * .42) * k); r('maD', 0, 0, sin(a * 1.5 - .6) * .25 * k); r('testa', 0, 0, .10 * k); r('busto', 0, 0, .05 * k); sor = 1; feli = e > .3 && e < D - .4 ? 1 : 0; break;
        case 'balla': { const b = e * PI2 * 1.05; m('bacino', sin(b) * .035 * k, (Math.abs(cos(b)) * .035 - .02) * k, 0); r('bacino', 0, sin(b) * .22 * k, sin(b) * .09 * k); r('busto', 0, -sin(b) * .16 * k, -sin(b) * .12 * k); r('brS', -.35 * k, 0, (.75 + sin(b * 2) * .30) * k); r('brD', -.35 * k, 0, (-.75 + sin(b * 2) * .30) * k); r('avS', (-1.2 + sin(b * 2) * .2) * k, 0, 0); r('avD', (-1.2 - sin(b * 2) * .2) * k, 0, 0); r('gaS', -Math.max(0, sin(b)) * .4 * k, 0, 0); r('giS', Math.max(0, sin(b)) * .7 * k, 0, 0); r('gaD', -Math.max(0, -sin(b)) * .4 * k, 0, 0); r('giD', Math.max(0, -sin(b)) * .7 * k, 0, 0); r('testa', .06 * cos(b * 2) * k, 0, sin(b) * .12 * k); sor = 1; feli = Math.sin(b * .5) > .2 ? 1 : 0; break; }
        case 'gioia': { const b = Math.abs(sin(e * 5.2)); m('bacino', 0, b * .16 * k, 0); r('brS', 0, -.55 * k, (1.26 + b * .18) * k); r('brD', 0, .55 * k, (-1.26 - b * .18) * k); r('avS', 0, 0, .98 * k); r('avD', 0, 0, -.98 * k); r('testa', -.16 * k, 0, 0); r('gaS', -.2 * b * k, 0, .12 * k); r('gaD', -.2 * b * k, 0, -.12 * k); r('giS', .5 * b * k, 0, 0); r('giD', .5 * b * k, 0, 0); sor = 1; boc = .8 * k; feli = 1; break; }
        case 'pensa': r('brD', -1.15 * k, .55 * k, -.10 * k); r('avD', -1.45 * k, 0, 0); r('brS', -.55 * k, -.35 * k, 0); r('avS', -1.35 * k, 0, 0); r('testa', .04 * k, .16 * k, -.14 * k); cig = k; cS = .012; cT = .12; sor = -.15; this.occhi.mx = -.012; this.occhi.my = .014; break;
        case 'applaude': { const b = Math.abs(sin(e * 11)); r('brS', -1.10 * k, -.55 * k, .05 * k); r('brD', -1.10 * k, .55 * k, -.05 * k); r('avS', -.35 * k, (-.55 - .35 * b) * k, 0); r('avD', -.35 * k, (.55 + .35 * b) * k, 0); sor = 1; feli = 1; break; }
        case 'prende': r('bacino', .10 * k, 0, 0); m('bacino', 0, -.05 * k, 0); r('gaS', -.35 * k, 0, 0); r('gaD', -.35 * k, 0, 0); r('giS', .55 * k, 0, 0); r('giD', .55 * k, 0, 0); r('busto', .48 * k, 0, 0); r('petto', .20 * k, 0, 0); r('testa', -.30 * k, 0, 0); r('brD', -.85 * k, 0, 0); r('brS', .25 * k, 0, .1 * k); break;
        case 'mostra': r('brS', -1.35 * k, -.30 * k, .10 * k); r('brD', -1.35 * k, .30 * k, -.10 * k); r('avS', -.75 * k, -.1 * k, 0); r('avD', -.75 * k, .1 * k, 0); r('testa', -.05 * k, 0, 0); sor = 1; break;
        case 'eroe': r('brD', 0, .35 * k, (-1.78 + .03 * sin(a * .3)) * k); r('avD', 0, 0, -.62 * k); r('brS', .30 * k, 0, .52 * k); r('avS', 0, 0, -1.30 * k); r('testa', -.10 * k, 0, .06 * k); r('busto', -.05 * k, 0, .04 * k); r('gaS', 0, 0, .10 * k); r('gaD', 0, 0, -.10 * k); sor = 1; break;
        case 'fianchi': r('brS', .30 * k, 0, .52 * k); r('avS', 0, 0, -1.30 * k); r('brD', .30 * k, 0, -.52 * k); r('avD', 0, 0, 1.30 * k); r('busto', -.05 * k, 0, 0); r('testa', -.05 * k, 0, .05 * k); r('gaS', 0, 0, .08 * k); r('gaD', 0, 0, -.08 * k); sor = .8; break;
        case 'spavento': m('bacino', 0, .05 * k * Math.max(0, 1 - e * 2), 0); r('brS', -.4 * k, 0, 1.1 * k); r('brD', -.4 * k, 0, -1.1 * k); r('avS', -.9 * k, 0, 0); r('avD', -.9 * k, 0, 0); r('orS', -.3 * k, 0, -.15 * k); r('orD', -.3 * k, 0, .15 * k); boc = .75 * k; cig = k; cS = .024; pup = .6; sor = 0; break;
        case 'dorme': r('testa', .34 * k + .03 * sin(e * 1.4), 0, .10 * k); r('busto', .10 * k, 0, 0); this.occhi.b = 1; sor = 0; break;
      }
    }
    if (st.tiene === 'due') { for (const [b, x, y, z] of PORTA) { const i = B[b] * 9; p[i] = x; p[i + 1] = y; p[i + 2] = z; } r('busto', -.06, 0, 0); } else if (st.tiene) { r('brD', -1.05, .10, 0); r('avD', -.55, 0, 0); }
    // testa che segue qualcuno
    let ty = 0, tx = 0; if (this.guarda) { const dx = this.guarda.x - this.pos.x, dz = this.guarda.z - this.pos.z, d = Math.hypot(dx, dz) + .01; let a = Math.atan2(dx, dz) - this.yaw; while (a > Math.PI) a -= PI2; while (a < -Math.PI) a += PI2; if (Math.abs(a) < 1.9) { ty = cl(a, -.85, .85); tx = cl(-Math.atan2((this.guarda.y ?? this.pos.y + .9) - this.pos.y - .9, d), -.4, .4); } } this.testaY = ap(this.testaY, ty, 6, dt); this.testaX = ap(this.testaX, tx, 6, dt); r('testa', this.testaX, this.testaY * .8, 0); r('petto', 0, this.testaY * .2, 0);
    // capelli, ciuffi e cappuccio: molle che restano indietro quando accelera, gira, salta
    const ay = st.aria ? cl(st.vy || 0, -6, 6) : 0, ond = sin(t * 1.7 + this.s) * .025, cx = -.060 * cl(v / 2.6) * (.4 + cor * .6) - this.acc * .010 - ay * .050 + M.s * .9 + ond + c2 * .030 * cam, cz = -this.giro * .050 + sin(t * 1.1 + 1) * .02; r('co5', molla(Q.cx, cx, 170, 9, dt, .55), 0, molla(Q.cz, cz, 170, 9, dt, .55)); r('orS', molla(Q.lx, cx * .75, 120, 10, dt, .45), 0, molla(Q.lz, cz * .8, 120, 10, dt, .4) + .05 * cor + Math.max(0, -ay) * .02); r('orD', Q.lx[0], 0, Q.lz[0] - .05 * cor - Math.max(0, -ay) * .02); r('sch', molla(Q.sx, -.05 * cor - this.acc * .006 + ay * .02 + c2 * .05 * cam, 150, 11, dt, .4), 0, 0);
    // schiacciamento elastico
    M.v += (-M.s * 220 - M.v * 15) * dt; M.s += M.v * dt; const q = cl(M.s, -.22, .22); sc('bacino', 1 - q * .55, 1 + q, 1 - q * .55);
    // cambi di stato (sedersi, saltare, un gesto) sfumati; dentro lo stesso movimento la posa segue da vicino
    const stato = (st.aria ? 'a' : st.nuota ? 'n' : st.siede ? 's' + st.siede : 'c') + (this.emo || '') + (st.tiene || ''); if (stato !== this.stato) { this.stato = stato; this.segue = 9; } this.segue = ap(this.segue ?? 9, 30, 3.2, dt);
    const P = this.posa, k = 1 - Math.exp(-this.segue * dt); for (let i = 0; i < P.length; i++) P[i] += (p[i] - P[i]) * k; this._viso(dt, feli, boc, sor, cig, cT, cS, pup); this.scrivi();
  }
  atterra(f = 1) { this.molla.v -= 3.2 * f; } salta() { this.molla.v += 2.6; }
  _viso(dt, feli, boc, sor, cig, cT, cS, pup) {
    const O = this.occhi, u = this.un; O.t -= dt; if (O.t < 0) { O.t = 1.6 + Math.random() * 3.6; O.bt = Math.random() < .18 ? .36 : .17; O.b0 = O.bt; } let b = 0; if (O.bt > 0) { O.bt -= dt; const x = (O.b0 - Math.max(0, O.bt)) / .17 % 1; b = 1 - Math.abs(x * 2 - 1); b = cl(b * 1.6); } if (this.emo === 'dorme') b = 1; O.tg -= dt; if (O.tg < 0 && this.emo !== 'pensa') { O.tg = 1 + Math.random() * 2.8; const f = Math.random() < .5 ? 0 : 1; O.mx = f * (Math.random() - .5) * .017; O.my = f * (Math.random() - .5) * .009; } O.gx = ap(O.gx, O.mx + cl(this.testaY, -.5, .5) * .012, 18, dt); O.gy = ap(O.gy, O.my, 18, dt);
    let ap_ = boc; if (this.parla > 0) { this.parla -= dt; ap_ = Math.max(ap_, .15 + .65 * Math.abs(sin(this.t * 17 + sin(this.t * 7.3) * 2))); } const V = u.uVis.value; V.x = ap(V.x, b, 40, dt); V.y = ap(V.y, b, 40, dt); V.z = ap(V.z, ap_, 26, dt); V.w = ap(V.w, sor, 12, dt); if (b > .98) V.x = V.y = 1; const S = u.uSgu.value; S.set(O.gx, O.gy, ap(S.z, pup * (1.0 + .22 * U.uNotte.value), 8, dt), feli); const G = u.uCig.value; G.x = ap(G.x, cig, 14, dt); G.y = ap(G.y, cT, 14, dt); G.z = ap(G.z, cS, 14, dt);
  }
  /** ossa → texture. K = proporzioni del corpo: o = distanza da ogni osso padre, m = misura di ogni parte (non passa ai figli) */
  scrivi() {
    const S = this.sarta, P = this.posa, R = S.riposo, K = this.K; for (let i = 0; i < NOSSA; i++) { const k = i * 9, f = S.padre[i], o = K.o[i]; loc(Lm, P[k], P[k + 1], P[k + 2], o[0] + P[k + 3], o[1] + P[k + 4], o[2] + P[k + 5], P[k + 6], P[k + 7], P[k + 8]); if (f < 0) W[i].set(Lm); else mul(W[i], W[f], Lm); }
    let o = this.riga * NOSSA * 12; for (let i = 0; i < NOSSA; i++) { const w = W[i], a = R[i], m = K.m[i]; for (let r = 0; r < 3; r++) { const j = r * 4, x = w[j] * m[0] + w[j + 1] * m[3] + w[j + 2] * m[6], y = w[j] * m[1] + w[j + 1] * m[4] + w[j + 2] * m[7], z = w[j] * m[2] + w[j + 1] * m[5] + w[j + 2] * m[8]; dati[o++] = x; dati[o++] = y; dati[o++] = z; dati[o++] = w[j + 3] - x * a[0] - y * a[1] - z * a[2]; } } tex.needsUpdate = true;
    const M = this.mesh.matrix, c = cos(this.yaw) * this.scala, s = sin(this.yaw) * this.scala, p = this.pos; M.set(c, 0, s, p.x, 0, this.scala, 0, p.y, -s, 0, c, p.z, 0, 0, 0, 1); this.mesh.matrixWorld.copy(M); if (Ombrine.unica) { const y = this.suolo ?? p.y, h = cl((p.y - y) / 2.2); Ombrine.unica.metti(this.riga, p.x, y, p.z, (this.raggio || .43) * (1 - h * .35), this.mesh.visible && !this.cela ? .85 * (1 - h) : 0); }
  }
  /** posizione nel mondo di un osso (per lanterne, fumetti, particelle) — vale subito dopo scrivi() */
  osso(n, out) { const w = W[B[n]], c = cos(this.yaw) * this.scala, s = sin(this.yaw) * this.scala; return out.set(this.pos.x + w[3] * c + w[11] * s, this.pos.y + w[7] * this.scala, this.pos.z - w[3] * s + w[11] * c); }
}
