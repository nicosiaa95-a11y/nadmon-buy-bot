// Cielo, sole, pianeta di ghiaccio: orari, colori e mappe d'ambiente.
import { FULL } from './gl.js';
import * as S from './sh_cielo.js';
import { clamp, lerp, norm, smooth, mul, PI, RAD } from './math.js';
const BR = [5.802e-3, 13.558e-3, 33.1e-3];
export class Cielo {
  constructor(G, q = {}) {
    this.G = G; const nu = this.nu = q.nuvole || 768, C = G.chunks; C.atmo = S.atmo; C.skyMap = S.skyMap; C.cielo = S.cielo;
    const P = (n, f, d) => G.program('cielo:' + n, FULL, f, d);
    this.p = { tr: P('trasm', S.trasmFS), ms: P('multi', S.multiFS), sky: P('sky', S.skyFS), n3: P('noise3', S.noise3FS), nu: P('nuvole', S.nuvoleFS), ne: P('nebula', S.nebulaFS), env: P('env', S.envFS), mip: P('envmip', S.envMipFS), irr: P('irr', S.irrFS) };
    this.t = { tr: G.tex('rgba16f', 256, 64), ms: G.tex('rgba16f', 32, 32), sky: G.tex('rgba16f', 256, 128, { repeatS: true }), n3: G.tex('rgba8', 64, 64, { d: 64, vol: true, repeat: true }), nuA: G.tex('rgba16f', nu, nu), nuB: G.tex('rgba16f', nu, nu), ne: G.tex('rgba16f', q.nebula || 1024, q.nebula || 1024), envR: G.tex('rgba16f', 256, 256, { mips: 7 }), env: G.tex('rgba16f', 128, 128, { mips: 6 }), irr: G.tex('rgba16f', 32, 32) };
    const f = this.f = {}; for (const k of ['tr', 'ms', 'sky', 'nuA', 'nuB', 'ne', 'irr']) f[k] = G.fbo([this.t[k]]); f.envR = G.fbo([this.t.envR]); f.env = [0, 1, 2, 3, 4, 5].map(m => G.fbo([[this.t.env, 0, m]]));
    this.mie = 1.7; this.cop = [.46, .9, .5]; this.vento = [0, 0]; this.mix = 1; this.tessera = 0; this.ora = 13; this.oraNu = -99; this.pia = norm([-.42, .5, .76]); this.piaR = 8.2 * RAD; this.pronto = false; this.staz = { lat: 41, dec: 14 };
  }
  init() {
    const G = this.G, u = { uMie: this.mie }; G.full(this.p.tr, u, this.f.tr); G.full(this.p.ms, { ...u, uTr: this.t.tr }, this.f.ms);
    for (let z = 0; z < 64; z++) { const fb = G.fbo([[this.t.n3, z]]); G.full(this.p.n3, { uZ: (z + .5) / 64 }, fb); G.gl.deleteFramebuffer(fb.fb); }
    G.full(this.p.ne, {}, this.f.ne); this.pronto = true;
  }
  // direzione del sole: est = +x, sud = +z
  sole(ora) { const la = this.staz.lat * RAD, de = this.staz.dec * RAD, h = (ora - 13) / 24 * 2 * PI, sy = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(h), x = -Math.cos(de) * Math.sin(h), z = -(Math.sin(de) - Math.sin(la) * sy) / Math.cos(la); return norm([x, sy, z]); }
  trasm(mu, h0 = .06) { // trasmittanza verso lo spazio
    const RG = 6360, RT = 6460, r0 = RG + h0, b = r0 * mu, g = b * b - (r0 * r0 - RG * RG); if (mu < 0 && g > 0) return [0, 0, 0]; const t = -b + Math.sqrt(b * b - (r0 * r0 - RT * RT)), n = 48, od = [0, 0, 0];
    let p = 0; for (let i = 0; i < n; i++) { const s = ((i + 1) / n) ** 2 * t, d = s - p, m = p + d / 2; p = s; const r = Math.sqrt(r0 * r0 + m * m + 2 * r0 * m * mu), h = Math.max(0, r - RG), R = Math.exp(-h / 8), M = Math.exp(-h / 1.2) * this.mie * 8.396e-3, O = Math.max(0, 1 - Math.abs(h - 25) / 15); od[0] += d * (BR[0] * R + M + .65e-3 * O); od[1] += d * (BR[1] * R + M + 1.881e-3 * O); od[2] += d * (BR[2] * R + M + .085e-3 * O); }
    return od.map(x => Math.exp(-x));
  }
  // stato della luce per un'ora qualsiasi (0..24)
  stato(ora) {
    const s1 = this.sole(ora), pi = this.pia, el = Math.asin(s1[1]) / RAD, giorno = smooth(-7, 5, el), notte = 1 - smooth(-9, 0, el), I = 20, T = this.trasm(s1[1]);
    const fase = clamp(.5 - .5 * (s1[0] * pi[0] + s1[1] * pi[1] + s1[2] * pi[2])), Ip = .16 * lerp(.45, 1, fase), Tp = this.trasm(pi[1]);
    const E1 = [I, I * .98, I * .95], E2 = [Ip * .62, Ip * .8, Ip * 1.15].map(x => x * notte), so = T.map((t, i) => t * E1[i] * smooth(-1, 2.2, el)), pl = Tp.map((t, i) => t * E2[i]);
    const usaSole = el > -.8, L = usaSole ? s1 : pi, Lc = usaSole ? so : pl;
    // media del sole sulle superfici della città, per il rimbalzo
    const k = Math.max(0, Math.sin(el * RAD)), med = Lc.map(x => x / PI * (usaSole ? .16 + .3 * k : .3)), cit = [.020, .0125, .0135].map(x => x * notte);
    return { ora, s1, s2: pi, el, giorno, notte, E1, E2, L, Lc, med, citta: cit, usaSole };
  }
  uni(st) { return { uMie: this.mie, uSky: this.t.sky, uNuA: this.t.nuA, uNuB: this.t.nuB, uNeb: this.t.ne, uTrs: this.t.tr, uS1: st.s1, uS2: st.s2, uE1: st.E1, uE2: st.E2, uPia: this.pia, uPiaR: this.piaR, uNuT: this.mix, uCie: [st.notte * .055, st.notte * .06, lerp(1.35, .62, st.notte), lerp(60, 14, st.notte)] }; }
  // tutto subito (caricamento, foto) oppure a rate
  tutto(st) { this._sky(st); this._nuvole(st, this.f.nuA); this.mix = 0; this.tessera = 0; this.env(st); }
  _sky(st) { this.G.full(this.p.sky, { uMie: this.mie, uTr: this.t.tr, uMs: this.t.ms, uS1: st.s1, uS2: st.s2, uE1: st.E1, uE2: st.E2 }, this.f.sky); }
  _uNu(st) { return { uMie: this.mie, uNs: this.t.n3, uTr: this.t.tr, uSky: this.t.sky, uS1: st.s1, uS2: st.s2, uE1: st.E1, uE2: st.E2, uCity: mul([.06, .045, .06], st.notte), uCop: [this.cop[0], this.cop[1], this.cop[2], 0], uVen: this.vento }; }
  _nuvole(st, f) { this.G.full(this.p.nu, this._uNu(st), f); }
  env(st) {
    const G = this.G, g = st.L[1] > 0 ? st.L[1] : 0, su = st.Lc.map((x, i) => (x * g * .35 + st.med[i] * .6) / PI * .2 + st.citta[i] * 1.2);
    G.full(this.p.env, { ...this.uni(st), uSuolo: su }, this.f.envR); G.mip(this.t.envR);
    for (let m = 0; m < 6; m++) G.full(this.p.mip, { uSrc: this.t.envR, uR: m / 5, uN: m ? 28 : 1 }, this.f.env[m]);
    G.full(this.p.irr, { uSrc: this.t.envR }, this.f.irr);
  }
  // aggiornamento continuo: una tessera di nuvole per fotogramma, poi dissolvenza fra le due mappe
  passo(st, dt, lato = 6) {
    const G = this.G, gl = G.gl, n = lato * lato; this.fr = (this.fr || 0) + 1; this.vento[0] += dt * .006; this.vento[1] += dt * .0022;
    if (this.fr % 4 === 0) this._sky(st); if (this.fr % 8 === 2) this.env(st);
    if (this.tessera < n) {
      if (!this.tessera) { this.stN = st; this.veN = [...this.vento]; }
      const w = Math.ceil(this.nu / lato), x = this.tessera % lato, y = this.tessera / lato | 0; gl.enable(gl.SCISSOR_TEST); gl.scissor(x * w, y * w, w, w); G.full(this.p.nu, { ...this._uNu(this.stN), uVen: this.veN }, this.f.nuB); gl.disable(gl.SCISSOR_TEST); this.tessera++; return;
    }
    this.mix = Math.min(1, this.mix + dt / 4); if (this.mix >= 1) { [this.t.nuA, this.t.nuB] = [this.t.nuB, this.t.nuA]; [this.f.nuA, this.f.nuB] = [this.f.nuB, this.f.nuA]; this.mix = 0; this.tessera = 0; }
  }
}
