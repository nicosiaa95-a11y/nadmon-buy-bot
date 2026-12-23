// Il motore: ombre, G-buffer, occlusione, riflessi, luce, vetri, antialias temporale, sviluppo.
import { GL, FULL } from './gl.js';
import * as B from './sh_base.js';
import * as SC from './sh_scena.js';
import * as SL from './sh_luce.js';
import { Cielo } from './cielo.js';
import { Mondo } from './mondo.js';
import { perspective, lookAt, ortho, mulM, invM, halton, lerp, clamp, norm, cross, dot, mad, sub, PI } from './math.js';

export const LIVELLI = { // qualità
  alta: { scala: 1, ombra: 2048, casc: [11, 38, 130], ao: 1, ssr: 1, ss: 1, px: .8, kd: 1, nuvole: 1024 },
  media: { scala: .8, ombra: 1536, casc: [10, 34, 110], ao: 1, ssr: 1, ss: 1, px: 1.3, kd: .8, nuvole: 768 },
  bassa: { scala: .62, ombra: 1024, casc: [10, 40, 0], ao: .5, ssr: 0, ss: 0, px: 2.4, kd: .55, nuvole: 512 },
};
export class Rend {
  constructor(canvas, q = 'alta', opt = {}) {
    const G = this.G = new GL(canvas, opt), C = G.chunks; this.q = { ...LIVELLI[q], ...(opt.q || {}) };
    Object.assign(C, { comune: B.comune, vista: B.vista, ambiente: B.ambiente, brdf: B.brdf, istanza: SC.istanza, materia: SC.materia, ombre: SL.ombre, lampade: SL.lampade });
    this.cielo = new Cielo(G, { nuvole: this.q.nuvole }); this.mondo = new Mondo(G);
    const P = (n, v, f, d) => G.program(n, v, f, d);
    this.p = {
      geo: P('geo', SC.geoVS, SC.geoFS), geoT: P('geoT', SC.geoVS, SC.geoFS, { TAGLIO: 1 }), omb: P('ombra', SC.ombraVS, SC.ombraFS), ombT: P('ombraT', SC.ombraVS, SC.ombraFS, { TAGLIO: 1 }),
      ao: P('ao', FULL, SL.aoFS), aoB: P('aoB', FULL, SL.aoBlurFS), luce: P('luce', FULL, SL.luceFS), ssr: P('ssr', FULL, SL.ssrFS), ssrB: P('ssrB', FULL, SL.ssrBlurFS), taa: P('taa', FULL, SL.taaFS), giu: P('giu', FULL, SL.giuFS), su: P('su', FULL, SL.suFS), fin: P('fin', FULL, SL.finFS), esp: P('esp', FULL, SL.espFS), vetro: P('vetro', SC.geoVS, SL.vetroFS), alone: P('alone', SL.aloneVS, SL.aloneFS), dbg: P('dbg', FULL, SL.dbgFS)
    };
    this.passi = []; // passaggi aggiunti da altri moduli: {ombra(vp,k), geo(u), avanti(u)}
    this.fr = 0; this.fm = 0; this.bag = 0; this.pioggia = 0; this.t = 0; this.zero = G.tex('rgba8', 1, 1, { data: new Uint8Array([0, 0, 0, 0]) }); this.uno = G.tex('rgba8', 1, 1, { data: new Uint8Array([255, 255, 255, 255]) });
    this.sh = G.tex('d24', this.q.ombra, this.q.ombra, { d: 3, shadow: true }); this.fSh = [0, 1, 2].map(k => G.fbo([], [this.sh, k])); this.SM = new Float32Array(48); this.St = new Float32Array(3); this.gradi = { sat: 1.06, con: 1.06, tA: [.985, .995, 1.03], tB: [1.02, 1.0, .975] };
    this.misura(canvas.width, canvas.height);
  }
  texture(tb) { // tabella materiali: 16 numeri per riga -> 4 texel
    const n = tb.length, d = new Float32Array(n * 16); tb.forEach((r, i) => { d.set([r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], r[13], r[14], r[15]], i * 16); }); this.tMat = this.G.tex('rgba32f', 4, n, { linear: false, data: d }); this.nMat = n;
  }
  misura(w, h) {
    const G = this.G, s = this.q.scala; w = Math.max(16, w); h = Math.max(16, h); this.W = w; this.H = h; const rw = this.rw = Math.max(16, Math.round(w * s)), rh = this.rh = Math.max(16, Math.round(h * s)); if (this.r) { for (const k in this.r) { const x = this.r[k]; (Array.isArray(x) ? x : [x]).forEach(t => t.tex && G.free(t)); } for (const k in this.f) (Array.isArray(this.f[k]) ? this.f[k] : [this.f[k]]).forEach(f => G.gl.deleteFramebuffer(f.fb)); }
    const hw = rw >> 1, hh = rh >> 1, r = this.r = { g0: G.tex('rgba8', rw, rh, { linear: false }), g1: G.tex('rgba8', rw, rh, { linear: false }), g2: G.tex('rgba8', rw, rh, { linear: false }), d: G.tex('d24', rw, rh, { linear: false }), hdr: G.tex('rgba16f', rw, rh), ao: [G.tex('r8', hw, hh), G.tex('r8', hw, hh)], ssr: [G.tex('rgba16f', hw, hh), G.tex('rgba16f', hw, hh)], h: [G.tex('rgba16f', rw, rh, { mips: 6 }), G.tex('rgba16f', rw, rh, { mips: 6 })], esp: [G.tex('r16f', 1, 1), G.tex('r16f', 1, 1)], bl: [], bs: [] };
    let a = rw, b = rh; this.nB = 0; while (this.nB < 7 && Math.min(a, b) > 8) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); r.bl.push(G.tex('r11f', a, b)); r.bs.push(G.tex('r11f', a, b)); this.nB++; }
    this.f = { g: G.fbo([r.g0, r.g1, r.g2], r.d), hdr: G.fbo([r.hdr]), av: G.fbo([r.hdr], r.d), ao: r.ao.map(t => G.fbo([t])), ssr: r.ssr.map(t => G.fbo([t])), h: r.h.map(t => G.fbo([t])), esp: r.esp.map(t => G.fbo([t])), bl: r.bl.map(t => G.fbo([t])), bs: r.bs.map(t => G.fbo([t])) }; this.fm = 0;
  }
  _camera(c) {
    const asp = this.rw / this.rh, n = c.near || .12, f = c.far || 2600, fov = c.fov * PI / 180, Pj = perspective(fov, asp, n, f), V = lookAt(c.eye, c.at, c.up || [0, 1, 0]), i = this.fm % 16 + 1, jx = (halton(i, 2) - .5) * 2 / this.rw, jy = (halton(i, 3) - .5) * 2 / this.rh; this.VPn = mulM(Pj, V); Pj[8] += jx; Pj[9] += jy;
    const VP = mulM(Pj, V), t = Math.tan(fov / 2); this.K = this.rh / (2 * t);
    return { VP, V, Pj, u: { uVP: VP, uIVP: invM(VP), uPVP: this.pVP || this.VPn, uV: V, uEye: c.eye, uRes: [this.rw, this.rh, 1 / this.rw, 1 / this.rh], uJit: [jx, jy], uT: this.t, uFr: this.fm, uProj: [t * asp, t, Pj[14], Pj[10]] }, asp, t, n };
  }
  _ombre(c, k, L) {
    const cs = this.q.casc, sp = [.12, cs[0], cs[1], cs[2]], a = sp[k], b = sp[k + 1], V = k3(k ? c.V : c.V), fz = V[2], t = c.t, m = (a + b) / 2, r2 = t * t * (1 + c.asp * c.asp); // sfera che contiene la fetta
    let zc = Math.min(b, m * (1 + r2)), R = Math.max(Math.hypot(zc - a, a * Math.sqrt(r2)), Math.hypot(b - zc, b * Math.sqrt(r2))); const eye = c.u.uEye, ce = mad(eye, fz, zc); R = Math.ceil(R * 2) / 2;
    const up = Math.abs(L[1]) > .95 ? [1, 0, 0] : [0, 1, 0], LV = lookAt(L, [0, 0, 0], up), N = this.q.ombra, tx = 2 * R / N, x = LV[0] * ce[0] + LV[4] * ce[1] + LV[8] * ce[2] + LV[12], y = LV[1] * ce[0] + LV[5] * ce[1] + LV[9] * ce[2] + LV[13], z = LV[2] * ce[0] + LV[6] * ce[1] + LV[10] * ce[2] + LV[14], X = Math.round(x / tx) * tx, Y = Math.round(y / tx) * tx, Pj = ortho(X - R, X + R, Y - R, Y + R, -z - R - 160, -z + R + 30), VP = mulM(Pj, LV); this.SM.set(VP, k * 16); this.St[k] = tx; return VP;
  }
  comuni() { const m = this.mondo; return { uMat: this.tMat, uA1: this.tA1, uA2: this.tA2, uN1: this.tN1, uN2: this.tN2, uInst: m.tI }; }
  // st = stato del cielo; fin = finestre accese {frazione, negozi, intensità}
  disegna(cam, st, dt, o = {}) {
    const G = this.G, gl = G.gl, q = this.q, m = this.mondo, r = this.r, f = this.f, p = this.p; this.t += dt; m.kd = q.kd; m.sincronizza(); m.stat.tri = m.stat.dc = 0; const c = this._camera(cam), cu = this.comuni(), nt = st.notte; this.cu = c.u;
    // ---- ombre
    const Ls = st.L, forza = Math.max(...st.Lc) > 1e-5, nC = q.casc[2] ? 3 : 2; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
    if (forza) for (let k = 0; k < nC; k++) {
      if (k === 2 && this.fm % 3 && !o.foto) continue; const VP = this._ombre(c, k, Ls); G.bind(this.fSh[k]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      m.scegli(VP, cam.eye, this.K, q.px * [2.2, 3, 5][k], true, [0, .22, .7][k]); m.carica(); gl.disable(gl.CULL_FACE); G.use(p.omb, { uVP: VP, uT: this.t, uInst: m.tI }); m.disegna('o'); G.use(p.ombT, { ...cu, uVP: VP, uT: this.t }); m.disegna('t'); for (const x of this.passi) x.ombra && x.ombra(VP, k, this); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // ---- geometria
    m.scegli(this.VPn, cam.eye, this.K, q.px); m.carica(); G.bind(f.g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [.5, 1, 0, 1]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
    const gu = { ...cu, uVP: c.VP, uEye: cam.eye, uT: this.t, uWet: this.bag, uRain: this.pioggia, uNotte: nt, uLuciK: lerp(.12, 1, nt) * (o.luci ?? 1), uFin: o.fin || [lerp(0, .42, nt), lerp(.35, 1, nt) * .5, lerp(0, 1, nt), 0], uBias: q.scala * .8 }; this.gu = gu;
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); G.use(p.geo, gu); m.disegna('o'); gl.disable(gl.CULL_FACE); G.use(p.geoT, gu); m.disegna('t'); for (const x of this.passi) x.geo && x.geo(gu, this);
    // ---- occlusione
    gl.disable(gl.CULL_FACE); G.full(p.ao, { ...c.u, uG1: r.g1, uD: r.d, uRg: 1.7 }, f.ao[0]); G.full(p.aoB, { ...c.u, uA: r.ao[0], uD: r.d, uDir: [2 / this.rw, 0] }, f.ao[1]); G.full(p.aoB, { ...c.u, uA: r.ao[1], uD: r.d, uDir: [0, 2 / this.rh] }, f.ao[0]);
    // ---- riflessi
    const H = this.fr & 1, prev = r.h[H ^ 1], cur = r.h[H], ssr = q.ssr && this.fm > 0; if (ssr) { G.full(p.ssr, { ...c.u, uG1: r.g1, uG2: r.g2, uD: r.d, uPrev: prev, uKe: lerp(40, 6, nt) }, f.ssr[0]); G.full(p.ssrB, { ...c.u, uA: r.ssr[0], uD: r.d, uG1: r.g1, uPx: [2 / this.rw, 2 / this.rh] }, f.ssr[1]); }
    // ---- luce
    const amb = this.amb = { uIrr: this.cielo.t.irr, uEnv: this.cielo.t.env, uLm: m.lm && nt > .01 ? m.lm : m.tLm, uLmP: nt > .01 && m.lm ? m.lmP : [0, 0, 1e-6, 1e-6], uVis: m.tVis, uVisO: m.visO, uVisS: m.visS, uSolM: st.med, uNotM: st.citta, uEnvK: 1 }, su = this.cielo.uni(st);
    const lu = this.lu = { uL: Ls, uLc: st.Lc, uSh: this.sh, uSM: this.SM, uSk: [forza ? q.casc[0] : 0, q.casc[1], q.casc[2] || q.casc[1], q.ombra], uSt: this.St, uGri: m.tG, uLu: m.tL, uGp: m.gr && nt > .02 ? [m.gr.x0, m.gr.z0, 1 / m.gr.c, 1] : [0, 0, 1, 0] };
    G.full(p.luce, { ...c.u, ...su, ...amb, ...lu, uG0: r.g0, uG1: r.g1, uG2: r.g2, uD: r.d, uAO: r.ao[0], uSSR: ssr ? r.ssr[1] : this.zero, uNeb0: o.foschia || [lerp(.0011, .0016, nt), .02, 18, 1], uSs: q.ss, uNotte: nt, uAmbK: o.amb ?? 1 }, f.hdr);
    // ---- trasparenze
    G.bind(f.av); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); G.use(p.vetro, { ...c.u, ...cu, ...amb, uMie: this.cielo.mie, uL: Ls, uLc: st.Lc, uNotte: nt }); m.disegna('v'); for (const x of this.passi) x.avanti && x.avanti({ ...c.u, ...amb, ...lu, uNotte: nt }, this);
    if (nt > .02 && m.nL > 1) { gl.blendFunc(gl.ONE, gl.ONE); const V = c.V; G.use(p.alone, { ...c.u, uRx: [V[0], V[4], V[8]], uRy: [V[1], V[5], V[9]], uLu: m.tL, uKa: .06 * nt }); gl.bindVertexArray(G.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.nL - 1); } gl.disable(gl.BLEND);
    // ---- antialias temporale
    const EV = o.ev ?? Math.exp(lerp(Math.log(.42), Math.log(5.2), st.notte)); this.EV = EV; G.full(p.taa, { ...c.u, uC: r.hdr, uH: prev, uD: r.d, uG2: r.g2, uMix: EV * 1.5 }, f.h[H]); G.mip(cur);
    // ---- bagliore
    let s = cur; for (let i = 0; i < this.nB; i++) { G.full(p.giu, { uC: s, uPx: [1 / s.w, 1 / s.h], uPrimo: i ? 0 : 1, uSo: EV * .5 }, f.bl[i]); s = r.bl[i]; } for (let i = this.nB - 2; i >= 0; i--) { G.full(p.su, { uC: s, uB: r.bl[i], uPx: [1 / s.w, 1 / s.h], uK: .62 }, f.bs[i]); s = r.bs[i]; }
    const E = this.fr & 1; G.full(p.esp, { uC: r.bl[Math.min(2, this.nB - 1)], uP: this.fr ? r.esp[E ^ 1] : this.zero, uK: o.foto ? .5 : 1 - Math.exp(-dt * 1.4) }, f.esp[E]);
    const g = this.gradi; G.full(p.fin, { uC: cur, uB: s, uEs: r.esp[E], uEV: EV, uBl: o.bagliore ?? lerp(.035, .085, nt), uT: this.t, uSat: g.sat, uCon: g.con, uGr: .02, uVi: .32, uSh2: .12, uTinA: g.tA, uTinB: g.tB, uPx: [1 / cur.w, 1 / cur.h] }, null, this.W, this.H);
    if (o.dbg) { const [k, md] = o.dbg, t = k === 'ao' ? r.ao[0] : k === 'ssr' ? r.ssr[1] : r[k]; G.full(p.dbg, { uC: t, uM: md }, null, this.W, this.H); }
    this.pVP = this.VPn; this.fr++; this.fm++;
  }
}
const k3 = V => [[V[0], V[4], V[8]], [V[1], V[5], V[9]], [-V[2], -V[6], -V[10]]];
