// La stanza: pavimento, pareti che si abbassano quando coprono la vista, finestre vere sul Rift, mobili, lampade e ombre di contatto. Nessuna logica di gioco.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { COMUNE, VERT, LUCE } from '../motore/glsl.js';
import { materia, lascia, registra, OPZ, UST } from '../motore/materia.js';
import { tingi, tela } from '../motore/pacco.js';
import { T_ } from '../motore/effetti.js';
import { MOBILI, MISURE, FINITURE } from '../data/furniture.js';
import { TINTE } from '../data/wardrobe.js';
import { MODELLI } from '../data/modelli.js';
import { pavimento, parete, PAVI } from './disegni.js';
import { FisicaStanza, CORPI, CX, CZ } from './fisica.js';
export { CX, CZ };
export const ALTA = 2.74, SP = .14, MAPPA = 12.8, OTT = Math.PI / 4;
const RAD = Math.PI / 180, V3 = T.Vector3, M4 = T.Matrix4, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, hex = i => i > 15 ? i : parseInt(TINTE[i] ?? TINTE[0], 16);
const PIENO = 0, LASTRE = 2, LEGNO = 5, INTONACO = 7, METALLO = 10;
const lum = (h, k) => [16, 8, 0].reduce((o, s) => { const v = h >> s & 255; return o << 8 | Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))); }, 0);
/** colore del legno basso, delle cornici e delle tende per ogni carta da parati */
const VESTE = [[0x8f86c8, 0xd9d2f4, 0xff9cc8], [0x4a3f86, 0x8a78c8, 0xf0b95a], [0xf3ead8, 0xfffaf0, 0x58c2c4], [0x1f5f6c, 0xe8d8b8, 0xffd9a0], [0xf6e6ee, 0xffffff, 0xa98bf0], [0x9a6038, 0xf2cf98, 0xfff1d4], [0xe9f1fb, 0xffffff, 0x9a8cf0], [0x4c2c60, 0xb58ac8, 0xffcf7a]];
/** cose dette a mano per ogni arredo: quota e raggio della luce */
const LUCI = { lampada: [1.3, 3.1, 1], lanterna: [.2, 2.2, .9], neon: [0, 2.5, .8], cristallo: [.3, 2.0, .7], lucine: [0, 2.6, .75], acquario: [.8, 2.0, .7], monitor: [0, 1.8, .6], jukebox: [.8, 2.2, .7] };
const PIENI = new Set(['letto', 'divano', 'poltrona', 'cuccia', 'pouf', 'bancone', 'libreria', 'baule', 'armadio', 'acquario', 'serra', 'jukebox', 'tiragraffi']);
export const TEST = { luce: 1 };

/** piccola fabbrica di forme squadrate, con gli stessi attributi dei modelli */
class Fab {
  constructor() { this.p = []; this.m = []; this.c = []; this.e = []; this.u = []; this.i = []; }
  v(x, y, z, N, c, ao, st, lu, u, w) { this.p.push(x * 2000, y * 2000, z * 2000, 0); this.m.push(N[0] * 127, N[1] * 127, N[2] * 127, 0); this.c.push(c >> 16 & 255, c >> 8 & 255, c & 255, ao * 255); this.e.push(st, 0, 0, lu * 255); this.u.push(u * 1024, w * 1024); return this.p.length / 4 - 1; }
  /** quattro punti in giro antiorario visti da fuori; ao e uv per punto */
  q(P, N, c, st, { ao = [1, 1, 1, 1], lu = 0, uv } = {}) { const k = P.map((p, i) => this.v(...p, N, c, ao[i], st, lu, ...(uv ? uv[i] : [0, 0]))); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  /** profilo [z, y] dal basso in alto, tirato lungo x da a a b */
  prof(P, a, b, c, st, { lu = 0, ao = 1, sc = .8 } = {}) { let l = 0; for (let i = 0; i + 1 < P.length; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], d = Math.hypot(z1 - z0, y1 - y0) || 1e-6, N = [0, -(z1 - z0) / d, (y1 - y0) / d], A = Array.isArray(ao) ? [ao[i], ao[i], ao[i + 1], ao[i + 1]] : [ao, ao, ao, ao]; if (N[1] < 0 && y1 >= y0 && z1 < z0) N[1] = Math.abs(N[1]); this.q([[a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]], [0, (z0 - z1) / d, (y1 - y0) / d], c, st, { lu, ao: A, uv: [[a / sc, l / sc], [b / sc, l / sc], [b / sc, (l + d) / sc], [a / sc, (l + d) / sc]] }); l += d; } }
  /** scatola senza fondo, spigoli appena smussati */
  box(x0, y0, z0, x1, y1, z1, c, st, { lu = 0, b = .012, ao = 1, aoB = ao, sc = .8, vert = false } = {}) {
    const F = (P, N, a) => { const U_ = P.map(p => { const [u, w] = Math.abs(N[1]) > .7 ? [p[0], p[2]] : Math.abs(N[2]) > .5 ? [p[0], p[1]] : [p[2], p[1]]; return vert ? [w / sc, u / sc] : [u / sc, w / sc]; }); this.q(P, N, c, st, { lu, ao: a, uv: U_ }); }, X0 = x0 + b, X1 = x1 - b, Z0 = z0 + b, Z1 = z1 - b, Y = y1 - b, k = Math.SQRT1_2, L = [aoB, aoB, ao, ao], S = [ao, ao, ao, ao];
    F([[X0, y0, z1], [X1, y0, z1], [X1, Y, z1], [X0, Y, z1]], [0, 0, 1], L); F([[X1, y0, z0], [X0, y0, z0], [X0, Y, z0], [X1, Y, z0]], [0, 0, -1], L); F([[x1, y0, Z1], [x1, y0, Z0], [x1, Y, Z0], [x1, Y, Z1]], [1, 0, 0], L); F([[x0, y0, Z0], [x0, y0, Z1], [x0, Y, Z1], [x0, Y, Z0]], [-1, 0, 0], L);
    F([[X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0]], [0, 1, 0], S); F([[X0, Y, z1], [X1, Y, z1], [X1, y1, Z1], [X0, y1, Z1]], [0, k, k], S); F([[X1, Y, z0], [X0, Y, z0], [X0, y1, Z0], [X1, y1, Z0]], [0, k, -k], S); F([[x1, Y, Z1], [x1, Y, Z0], [X1, y1, Z0], [X1, y1, Z1]], [k, k, 0], S); F([[x0, Y, Z0], [x0, Y, Z1], [X0, y1, Z1], [X0, y1, Z0]], [-k, k, 0], S);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const xa = sx > 0 ? x1 : x0, xb = sx > 0 ? X1 : X0, za = sz > 0 ? z1 : z0, zb = sz > 0 ? Z1 : Z0, A = [[xb, y0, za], [xa, y0, zb], [xa, Y, zb], [xb, Y, za]]; F(sx * sz > 0 ? A : [A[1], A[0], A[3], A[2]], [sx * k, 0, sz * k], L); const t = [[xb, Y, za], [xa, Y, zb], [xb, y1, zb]], n = [sx * .577, .577, sz * .577], o = (sx * sz > 0 ? t : [t[1], t[0], t[2]]).map(p => this.v(...p, n, c, ao, st, lu, p[0] / sc, p[2] / sc)); this.i.push(...o); }
  }
  sfera(x, y, z, r, c, st, lu = .6) { const n = 10, m = 6, o = this.p.length / 4; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, b = j / m * Math.PI, N = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; this.v(x + N[0] * r, y + N[1] * r, z + N[2] * r, N, c, 1, st, lu, i / n, j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; this.i.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
  fine() { const g = new T.BufferGeometry(), A = (n, a, k, z = false) => g.setAttribute(n, new T.BufferAttribute(a, k, z)); A('position', new Int16Array(this.p), 4); A('normal', new Int8Array(this.m), 4, true); A('color', new Uint8Array(this.c), 4, true); A('extra', new Uint8Array(this.e), 4); A('uv', new Int16Array(this.u), 2); g.setIndex(this.i); g.userData.Q = new M4().makeScale(.0005, .0005, .0005); return g; }
}

// ---- vetro con la veduta, raggi di sole, fondo -------------------------------------------------------------
const NOALFA = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
const UV = { uVed: { value: null } };
const matVetro = i => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...UV, uPos: { value: new T.Vector4(.555 + i, .57, .32, .26) } }, defines: { OMBRE: 0 },
  vertexShader: `${COMUNE}${VERT} out vec2 vP; out vec3 vW; flat out vec3 vX,vZ; void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vP=normal.xy; vX=normalize(modelMatrix[0].xyz); vZ=normalize(modelMatrix[2].xyz); gl_Position=schermo(w); }`,
  fragmentShader: `${COMUNE} uniform sampler2D uVed; uniform vec4 uPos; in vec2 vP; in vec3 vW; flat in vec3 vX,vZ; out vec4 o; void main(){ vec3 d=normalize(vW-uCam); float dz=max(-dot(d,vZ),.18); vec2 k=clamp(vec2(dot(d,vX),d.y)/dz,-1.6,1.6); vec2 q=uPos.xy+vP*vec2(.5,1.)*uPos.z*.5+k*vec2(.5,1.)*uPos.w; q.x=1.-abs(1.-mod(q.x,2.)); q.y=clamp(q.y,.01,.99); vec3 c=texture(uVed,q).rgb; float r=length(vP),s=dot(vP,vec2(.75,.66)); c=mix(c,vec3(1.),(smoothstep(.02,.06,s)*smoothstep(.34,.30,s)*.13+smoothstep(.40,.43,s)*smoothstep(.52,.49,s)*.10)); c*=1.-.45*smoothstep(.80,1.,r); o=vec4(c,.16+.14*(1.-uNotte)); }` });
const matRaggi = () => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, ...NOALFA,
  vertexShader: `${COMUNE} uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uFin[4],uFinS; in vec3 position; out vec3 vN; out vec3 vW; out float vK; void main(){ vec4 f=uFin[int(position.z+.5)]; float R=abs(f.w)*.96,a=position.x; bool z=f.w>0.; vec2 q=vec2(cos(a),sin(a)); vec3 w=f.xyz+(z?vec3(q.x*R,q.y*R,0.):vec3(0.,q.y*R,q.x*R)); vec3 n=z?vec3(q.x,q.y,0.):vec3(0.,q.y,q.x); float ok=(z?uFinS.z*(f.z-${CZ.toFixed(1)}):uFinS.x*(f.x-${CX.toFixed(1)}))>0.&&f.w!=0.?1.:0.; w-=uFinS.xyz*(w.y/max(uFinS.y,.1))*position.y; vK=(1.-position.y)*ok; vN=n; vW=w; gl_Position=ok>.5?projectionMatrix*(viewMatrix*vec4(w,1.)):vec4(2.,2.,2.,1.); }`,
  fragmentShader: `${COMUNE} uniform vec4 uFinS; uniform vec3 uFinC; in vec3 vN; in vec3 vW; in float vK; out vec4 o; void main(){ float f=abs(dot(normalize(vN),normalize(uCam-vW))); float a=f*f*(.25+.75*vK)*smoothstep(0.,.25,vK)*.13*uFinS.w; o=vec4(pow(uFinC,vec3(.6))*a,0.); }` });
const matFondo = () => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uF1: { value: new T.Vector3(.115, .085, .225) }, uF2: { value: new T.Vector3(.235, .170, .400) } }, depthWrite: false, vertexShader: `precision highp float; out vec2 u; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,1.,1.);}`,
  fragmentShader: `${COMUNE} uniform mat4 viewMatrix; uniform vec3 uF1,uF2; in vec2 u; out vec4 o; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} void main(){ vec2 q=u-vec2(.5,.46); vec3 c=mix(uF2,uF1,smoothstep(.0,.62,length(q*vec2(1.,.9)))); vec2 p=gl_FragCoord.xy/46.,i=floor(p),f=fract(p)-.5; float r=h(i); if(r>.80){ vec2 d=f-(vec2(h(i+3.1),h(i+7.7))-.5)*.6; float m=.5+.5*sin(uT*(.5+r)+r*40.); vec2 a=pow(abs(d)*7.,vec2(.6)); c+=vec3(.75,.68,1.)*smoothstep(1.,.25,a.x+a.y+.25)*m*.30; } o=vec4(c,0.); }` });

export class Stanza {
  /** casa: {misura, muro, pav, est, mobili}; pk: pacco dei mobili; art: funzione nome → texture del quadro */
  constructor(V, pk, casa, { art = null, porta = 5, cerca = false, schermo = null } = {}) {
    this.V = V; this.R = V.R; this.pk = pk; this.casa = casa; this.art = art; this.colPorta = porta; this.cerca = cerca; this.pezzi = []; this.tutto = []; this.t = 0; this.k = [1, 1, 1, 1]; this.meta = [1, 1, 1, 1]; this.vecchi = [2, 2, 2, 2]; this.cx = CX; this.cz = CZ; this.schermi = []; this.schermo = schermo;
    this._tele(); this.F = new FisicaStanza(this.w, this.d); this._fondo(); this.finiture(); this._muri(); for (const m of casa.mobili) this.aggiungi(m, true); this._finestre(); this.aggiorna();
  }
  get w() { return MISURE[this.casa.misura].w; } get d() { return MISURE[this.casa.misura].d; }
  /** mesh della stanza, fuori dal villaggio */
  _mesh(g, m, op = {}) { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.userData.casa = 1; this.R.metti(o, { om: false, rif: false, ...op }); for (const x of [o.userData.gem, o.userData.spe]) if (x) x.userData.casa = 1; this.tutto.push(o); return o; }
  _via(o) { const i = this.tutto.indexOf(o); if (i >= 0) this.tutto.splice(i, 1); this.R.togli(o); }
  _tele() {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; this.gA = c.getContext('2d'); this.tA = new T.CanvasTexture(c); this.tA.flipY = false; this.tA.generateMipmaps = false; this.tA.minFilter = this.tA.magFilter = T.LinearFilter;
    this.nL = 96; this.dL = new Uint8Array(96 * 96 * 4); this.tL = new T.DataTexture(this.dL, 96, 96, T.RGBAFormat); this.tL.minFilter = this.tL.magFilter = T.LinearFilter; this.tL.needsUpdate = true;
  }
  _fondo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 3); const o = this.fondo = this._mesh(g, matFondo()); o.renderOrder = 50; }
  /** disegni di pareti e pavimento */
  finiture() {
    const { muro, pav } = this.casa, F = FINITURE, t = (c, k) => { const x = new T.CanvasTexture(c); x.flipY = false; x.wrapS = x.wrapT = T.RepeatWrapping; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; x.magFilter = T.LinearFilter; x.anisotropy = 4; return x; }, leg = this.R.q.mat < 1; this.tP?.dispose(); this.tM?.dispose();
    this.tP = t(pavimento(pav, F.pav[pav][1], F.pav[pav][2], leg ? 512 : 1024)); this.tM = t(parete(muro, F.muro[muro][1], F.muro[muro][2], leg ? 256 : 512)); this.pavi = PAVI[pav]; this.veste = VESTE[muro];
  }
  /** cornice, pavimento e pareti: si rifanno quando cambiano finitura o misura */
  _muri() {
    for (const o of this.muri || []) { o.geometry.dispose(); this._via(o); } const L = this.muri = [], { w, d } = this, [bas, cor] = this.veste, m = materia({ STANZA: 1 }), W2 = w / 2, D2 = d / 2, agg = (f, op) => { const o = this._mesh(f.fine(), m, op); o.matrix.makeTranslation(CX, 0, CZ).multiply(o.geometry.userData.Q); o.matrixWorld.copy(o.matrix); L.push(o); return o; };
    { const f = new Fab(), a = this.pavi[2] * RAD, U_ = (x, z) => [(x * Math.cos(a) + z * Math.sin(a)) / 4, (z * Math.cos(a) - x * Math.sin(a)) / 4]; f.q([[-W2, 0, D2], [W2, 0, D2], [W2, 0, -D2], [-W2, 0, -D2]], [0, 1, 0], 0xffffff, 20, { lu: this.pavi[1], uv: [U_(-W2, D2), U_(W2, D2), U_(W2, -D2), U_(-W2, -D2)] });
      // bordo basso sempre visibile, zoccolo e soglia
      const c1 = lum(bas, .92), X = W2 + SP, Z = D2 + SP, op = { lu: .15, b: .02, sc: .9 }, b = .13; f.box(-X, 0, -Z, X, b, -D2, c1, LEGNO, op); f.box(-X, 0, -Z, -W2, b, Z, c1, LEGNO, { ...op }); f.box(W2, 0, -Z, X, b, Z, c1, LEGNO, op); f.box(-X, 0, D2, -.58, b, Z, c1, LEGNO, op); f.box(.58, 0, D2, X, b, Z, c1, LEGNO, op); f.box(-.60, -.1, D2 - .02, .60, .014, Z + .02, 0xb98a63, LEGNO, { ...op, b: .008 });
      f.box(-X - .03, -.10, -Z - .03, X + .03, -.004, Z + .03, lum(cor, .78), LEGNO, { b: .02, lu: .1 }); f.box(-X, -.46, -Z, X, -.10, Z, lum(bas, .55), LEGNO, { b: .02, aoB: .25, ao: .8 }); f.box(-.74, -.20, Z + .02, .74, -.085, Z + .62, 0xb9b0dc, LASTRE, { b: .03, sc: 1.3, aoB: .5 }); f.box(-.66, -.42, Z + .02, .66, -.20, Z + .54, 0x8d83b8, LASTRE, { b: .02, sc: 1.3, aoB: .2, ao: .6 }); agg(f); }
    // pareti: una forma per lato, origine al centro del bordo interno, si guarda verso +z
    this.pareti = [0, 1, 2, 3].map(i => { const l = i % 2 ? d : w, h = l / 2, f = new Fab(), xs = [-h, -h + .18, -h + .5, -h + 1.1, h - 1.1, h - .5, h - .18, h], ys = [.90, .98, 1.2, 1.8, 2.3, 2.5, 2.61], ao = (x, y) => (1 - .42 * Math.exp(-(h - Math.abs(x)) / .26)) * (1 - .22 * Math.exp(-(y - .90) / .07)) * (1 - .34 * Math.exp(-(2.61 - y) / .14)), P = (x, y) => [x, y, 0];
      for (let a = 0; a + 1 < xs.length; a++) for (let b = 0; b + 1 < ys.length; b++) { const x0 = xs[a], x1 = xs[a + 1], y0 = ys[b], y1 = ys[b + 1]; f.q([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], [0, 0, 1], 0xffffff, 21, { ao: [ao(x0, y0), ao(x1, y0), ao(x1, y1), ao(x0, y1)], uv: [[x0 / 2, -y0 / 2], [x1 / 2, -y0 / 2], [x1 / 2, -y1 / 2], [x0 / 2, -y1 / 2]] }); }
      const n = Math.round(l / .24), s = l / n; for (let k = 0; k < n; k++) { const x0 = -h + k * s, x1 = x0 + s, b = .012, e = .7, V_ = [[x0, .004, .45], [x0 + b, .016, 1], [x1 - b, .016, 1], [x1, .004, .45]], q = x => 1 - .35 * Math.exp(-(h - Math.abs(x)) / .22), c = lum(bas, k % 3 === 1 ? 1.03 : k % 3 ? .985 : 1); for (let j = 0; j < 3; j++) { const [xa, za, aa] = V_[j], [xb, zb, ab] = V_[j + 1], N = j === 0 ? [-e, 0, e] : j === 2 ? [e, 0, e] : [0, 0, 1], u = k * .37; for (const [y0, y1, o0, o1] of [[.09, .34, .62, .96], [.34, .87, .96, .86]]) f.q([[xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]], N, c, LEGNO, { lu: .12, ao: [aa * o0 * q(xa), ab * o0 * q(xb), ab * o1 * q(xb), aa * o1 * q(xa)], uv: [[y0 * .8 + u, xa], [y0 * .8 + u, xb], [y1 * .8 + u, xb], [y1 * .8 + u, xa]] }); } }
      f.prof([[.040, 0], [.040, .075], [.034, .092], [.016, .100]], -h, h, lum(cor, .97), LEGNO, { lu: .2, ao: [.6, .95, 1, 1] }); f.prof([[.014, .835], [.034, .842], [.054, .862], [.058, .885], [.050, .905], [.0, .912]], -h, h, cor, LEGNO, { lu: .25, ao: [.6, .75, .9, 1, 1, 1] }); f.prof([[.0, 2.585], [.022, 2.60], [.050, 2.645], [.060, 2.69], [.060, 2.725], [.046, ALTA], [-SP + .01, ALTA], [-SP, ALTA - .01]], -h, h, cor, LEGNO, { lu: .2, ao: [.7, .8, .95, 1, 1, 1, 1, 1] }); f.q([[h, 0, -SP], [-h, 0, -SP], [-h, ALTA, -SP], [h, ALTA, -SP]], [0, 0, -1], lum(bas, .5), INTONACO, { ao: [.5, .5, .9, .9] });
      const o = this._mesh(f.fine(), m, { rif: true }); L.push(o); const a = [0, -90, 180, 90][i] * RAD, c = [[0, -D2], [W2, 0], [0, D2], [-W2, 0]][i], nz = [Math.sin(a), Math.cos(a)]; return { i, o, a, c, nz, l, B: new M4().makeRotationY(a).setPosition(CX + c[0], 0, CZ + c[1]), app: [] }; });
    this.pali = [[-1, -1, 0, 3], [1, -1, 0, 1], [1, 1, 2, 1], [-1, 1, 2, 3]].map(([sx, sz, a, b]) => { const f = new Fab(); f.box(-.09, 0, -.09, .09, ALTA + .03, .09, cor, LEGNO, { lu: .2, b: .02, aoB: .7, vert: true }); f.box(-.115, ALTA + .02, -.115, .115, ALTA + .07, .115, lum(cor, 1.1), LEGNO, { lu: .2, b: .015 }); f.sfera(0, ALTA + .125, 0, .062, 0xe9b866, METALLO); const o = this._mesh(f.fine(), m, { rif: true }); L.push(o); return { o, x: sx * (W2 + .05), z: sz * (D2 + .05), a, b, k: 9 }; }); this.vecchi.fill(9);
    // porta di casa sulla parete davanti, con lo zerbino
    this.porta = this._appendi('porta', 2, 0, 0, .0, [0, 0, hex(this.colPorta)]); L.push(this.porta.o); const z = this._mesh(this.pk.geo('zerbino'), materia({ STANZA: 1 })); z.matrix.makeTranslation(CX, .002, CZ + D2 - .42).multiply(z.geometry.userData.Q); z.matrixWorld.copy(z.matrix); L.push(z);
  }
  _geo(n, cols) { const j = this.pk.j[n], l = this.R.ql === 'bassa' && (j.om || j.l.length) > 1 ? 1 : 0; return tingi(this.pk.geo(n, l), cols); }
  /** pezzo appeso a una parete: u = posto lungo la parete, y = quota del centro */
  _appendi(n, p, u, y, z, cols, mat = materia({ VENTO: 1 })) { const g = this._geo(n, cols), o = this._mesh(g, mat, { om: true }), a = { o, u, y, z, Q: g.userData.Q, p }; if (o.userData.gem && this.pk.j[n].om) o.userData.gem.geometry = this.pk.geo(n, this.pk.j[n].om); this.pareti[p].app.push(a); this.vecchi[p] = 9; return a; }
  _stacca(a) { const L = this.pareti[a.p].app, i = L.indexOf(a); if (i >= 0) L.splice(i, 1); this._via(a.o); if (a.o.userData.casa) Stanza.libera(a.o); }
  /** forme e materiali fatti apposta per un solo pezzo; quelli in comune restano */
  static libera(o) { if (!o.geometry.userData.nome) o.geometry.dispose(); if (!o.material.userData?.v) o.material.dispose(); else if (o.material.uniforms.uArte) lascia(o.material); }
  /** disco di vetro o quadro: mesh piatta appesa davanti a un altro pezzo */
  _piatto(p, u, y, z, g, mat) { const o = this._mesh(g, mat), a = { o, u, y, z, Q: new M4(), p }; this.pareti[p].app.push(a); this.vecchi[p] = 9; return a; }
  static disco(r, n = 40) { const g = new T.BufferGeometry(), P = [0, 0, 0], N = [0, 0, 1], I = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283185; P.push(Math.cos(a) * r, Math.sin(a) * r, 0); N.push(Math.cos(a), Math.sin(a), 0); I.push(0, i + 1, (i + 1) % n + 1); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); return g; }
  /** le finestre di serie; si saltano dove c'è già qualcosa di appeso */
  posti() { const { w, d } = this, L = w < 7 ? [[0, 0]] : [[0, -w * .27], [0, w * .27]]; return [...L, [1, -d * .06], [3, d * .06]]; }
  /** quanto è libero un tratto di parete (u ± l): né quadri né, per i vicini, mobili alti appoggiati */
  _libero(p, u, y, l, h, alti) { const { w, d } = this; if (Math.abs(u) + l > (p % 2 ? d : w) / 2 - .12) return false; for (const q of this.pezzi) { if (q.d.t === 'w') { if (q.p === p && Math.abs(q.u - u) < q.d.w / 2 + l && Math.abs(q.y - y) < q.d.h / 2 + h) return false; continue; } if (!alti || q.d.h + q.y < 1.25 || q.d.t === 'r') continue; const [, x, z, r] = q.m, k = r % 2 ? .71 : 1, a = r % 4 === 2 ? q.d.d : q.d.w, b = r % 4 === 2 ? q.d.w : q.d.d, D = [z + d / 2, w / 2 - x, d / 2 - z, x + w / 2][p] - (p % 2 ? a : b) / 2 * (r % 2 ? 1.2 : 1); if (D < .5 && Math.abs(this.lungo(p, x, z) - u) < (p % 2 ? b : a) / 2 / k + l - .22) return false; } return true; }
  _finestre() {
    for (const a of this.vetri || []) { this._stacca(a); } this.vetri = []; this.fori = []; const Y = 1.60, r = .52, [nome, largo] = (MODELLI[this.casa.mod] || MODELLI[0]).fin, cols = [hex(this.colPorta), 0, 0, this.veste[2]]; for (const [p, u0] of this.posti()) { let u = u0; if (this.cerca) { u = null; for (const k of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75]) if (this._libero(p, u0 + k, Y, largo + .08, .72, true)) { u = u0 + k; break; } if (u === null) continue; } else if (!this._libero(p, u, Y, largo, .70)) continue; this.vetri.push(this._appendi(nome, p, u, Y, .002, cols), this._vetro(p, u, Y, r)); this.fori.push({ p, u, y: Y, r }); }
    for (const q of this.pezzi) if (q.d.vista) this.fori.push({ p: q.p, u: q.u, y: q.y, r: .60 });
    this.fori.forEach((f, i) => { if (i > 3) return; const q = this.pareti[f.p]; f.x = CX + q.c[0] + Math.cos(q.a) * f.u; f.z = CZ + q.c[1] - Math.sin(q.a) * f.u; }); if (!this.raggi) { const n = 28, P = [], I = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) { const a = i / n * 6.283185, v = P.length / 3; P.push(a, 0, k, a, 1, k); if (i < n) I.push(v, v + 1, v + 3, v, v + 3, v + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); this.raggi = this._mesh(g, matRaggi(), { dove: this.R.acque }); this.raggi.renderOrder = 40; }
  }
  /** ogni finestra guarda un pezzo diverso del villaggio: il pianeta sta dietro la parete di fondo */
  _vetro(p, u, y, r) { return this._piatto(p, u, y, .006, Stanza.disco(r + .02), matVetro([0, .37, .5, -.37][p] + u * .085)); }
  // ---- mobili --------------------------------------------------------------------------------------------
  /** parete di un pezzo appeso: dal giro se c'è, altrimenti il bordo più vicino */
  pareteDi([, x, z, r]) { const { w, d } = this; if (r) return { 6: 1, 4: 2, 2: 3 }[r] ?? 0; const D = [z + d / 2, w / 2 - x, d / 2 - z, x + w / 2]; let b = 0; for (let i = 1; i < 4; i++) if (D[i] < D[b] - .01) b = i; return b; }
  lungo(p, x, z) { return [x, z, -x, -z][p]; }
  /** m = [id, x, z, rotazione, colore, spento] */
  aggiungi(m, zitto) {
    const id = m[0], d = MOBILI[id]; if (!d) return null; const q = { m, d, id, n: d.art ? (d.w > 1.8 ? 'q_b' : d.h > 1 ? 'q_c' : 'q_a') : id, altri: [], y: 0, p: -1 }; this.pezzi.push(q); this._vesti(q); this.posa(q); if (!zitto) this.aggiorna(); return q;
  }
  _mat(q) { return q.sel ? (this.matSel ??= materia({ VENTO: 1, OGG: 1 })) : q.d.t === 'r' ? materia({ STANZA: 1 }) : materia(q.m[5] ? { VENTO: 1, SPENTO: 1 } : { VENTO: 1 }); }
  _vesti(q) {
    const { m, d } = q, h = hex(m[4]), cols = [h, h, h, h]; for (const a of q.altri) this._stacca(a); q.altri = [];
    if (d.t === 'w') { if (q.a) this._stacca(q.a); q.p = this.pareteDi(m); q.u = this.lungo(q.p, m[1], m[2]); q.y = d.y || 1.6; q.a = this._appendi(q.n, q.p, q.u, q.y, .002, cols, this._mat(q)); q.o = q.a.o;
      if (d.vista) q.altri.push(this._vetro(q.p, q.u, q.y, .60)); if (d.art) { const t = this.art?.(d.art), s = [d.w - .085, d.h - .085], mt = materia({ ARTE: 1 }); mt.uniforms.uArte.value = t; const g = Stanza.tela(s[0], s[1], t); q.altri.push(this._piatto(q.p, q.u, q.y, .017, g, mt)); q.tela = mt; } if (q.id === 'orologio') for (const l of ['ore', 'minuti']) { const a = this._appendi(l, q.p, q.u, q.y, l === 'ore' ? .078 : .084, []); a.lancia = l; q.altri.push(a); } this.schermo?.(q, this); }
    else { if (q.o) this._via(q.o); const g = this._geo(q.n, cols), o = q.o = this._mesh(g, this._mat(q), { om: d.t !== 'r', rif: d.t !== 'r' }); q.Q = g.userData.Q; if (o.userData.gem && this.pk.j[q.n].om) o.userData.gem.geometry = this.pk.geo(q.n, this.pk.j[q.n].om); }
  }
  /** tela rettangolare: l'immagine riempie il quadro senza deformarsi */
  static tela(w, h, t) { const g = new T.PlaneGeometry(w, h), n = 4, i = t?.image, a = i ? i.width / i.height : w / h, k = w / h, su = a > k ? k / a : 1, sv = a > k ? 1 : a / k, uv = new Int16Array(8), P = new Int16Array(16), N = new Int8Array(16), C = new Uint8Array(16).fill(255), E = new Uint8Array(16); for (let j = 0; j < n; j++) { uv[j * 2] = (.5 + (g.attributes.uv.getX(j) - .5) * su) * 1024; uv[j * 2 + 1] = (.5 - (g.attributes.uv.getY(j) - .5) * sv) * 1024; P[j * 4] = g.attributes.position.getX(j) * 2000; P[j * 4 + 1] = g.attributes.position.getY(j) * 2000; N[j * 4 + 2] = 127; } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 4)); o.setAttribute('normal', new T.BufferAttribute(N, 4, true)); o.setAttribute('color', new T.BufferAttribute(C, 4, true)); o.setAttribute('extra', new T.BufferAttribute(E, 4)); o.setAttribute('uv', new T.BufferAttribute(uv, 2)); o.setIndex(g.index); o.userData.Q = new M4().makeScale(.0005, .0005, .0005); return o; }
  /** quota d'appoggio: i piccoli stanno sopra i mobili */
  appoggio(q) { if (q.d.t !== 's') return q.d.t === 'r' ? .001 * (1 + this.pezzi.indexOf(q) % 5) : 0; let y = 0; for (const a of this.pezzi) if (a !== q && a.d.su && a.d.t === 'f' && Stanza.dentro(a, q.m[1], q.m[2], .06)) y = Math.max(y, a.d.su); return y; }
  static dentro(a, x, z, e = 0) { const g = a.m[3] * OTT, s = Math.sin(g), c = Math.cos(g), u = x - a.m[1], v = z - a.m[2]; return Math.abs(u * c - v * s) < a.d.w / 2 - e && Math.abs(v * c + u * s) < a.d.d / 2 - e; }
  posa(q) { const { m, d } = q; if (d.t === 'w') { this.vecchi[q.p] = 9; return; } q.y = d.t === 'r' ? .005 * this.pezzi.filter(p => p.d.t === 'r').indexOf(q) : this.appoggio(q); q.o.matrix.makeRotationY(m[3] * OTT).setPosition(CX + m[1], q.y + (q.su || 0), CZ + m[2]).multiply(q.Q); q.o.matrixWorld.copy(q.o.matrix); }
  togli(q) { const i = this.pezzi.indexOf(q); if (i < 0) return; this.pezzi.splice(i, 1); for (const a of q.altri) this._stacca(a); q.schermo?.(); if (q.a) this._stacca(q.a); else this._via(q.o); this.aggiorna(); }
  /** rimette in stanza un pezzo tolto prima */
  rimetti(q) { q.o = q.a = null; q.altri = []; q.su = 0; this.pezzi.push(q); this._vesti(q); this.posa(q); }
  /** un pezzo appeso scorre lungo la sua parete */
  scorri(q, u) { q.u = u; for (const a of [q.a, ...q.altri]) a.u = u; this.vecchi[q.p] = 9; }
  /** dopo una nuova finitura, un'altra porta o un'altra misura */
  rifai() { this.F.w = this.w; this.F.d = this.d; this.finiture(); this._muri(); for (const q of this.pezzi) if (q.d.t === 'w') this._vesti(q); this._finestre(); this.aggiorna(); }
  /** dopo ogni spostamento: quote, urti, ombre a terra, lampade */
  aggiorna() {
    for (const q of this.pezzi) if (q.d.t === 's' || q.d.t === 'r') this.posa(q); const C = [], M = []; for (const q of this.pezzi) { if (q.d.t === 'w') continue; const [, x, z, r] = q.m, a = r * OTT, s = Math.sin(a), c = Math.cos(a); if (q.d.t === 'r') { M.push({ x, z, s, c, hx: q.d.w / 2, hz: q.d.d / 2, h: 0 }); continue; } for (const [u, v, hx, hz, h] of CORPI[q.id] || (q.d.t === 's' ? [[0, 0, q.d.w * .36, q.d.d * .36, q.d.h]] : [[0, 0, q.d.w / 2 - .03, q.d.d / 2 - .03, q.d.h]])) C.push({ x: x + u * c + v * s, z: z + v * c - u * s, s, c, hx, hz, h: h + q.y, q }); } this.F.metti(C, M); this._contatti(); this._lampade();
  }
  _contatti() {
    const g = this.gA, n = 256, k = n / MAPPA, O = 4096, { w, d } = this, P = v => (v + MAPPA / 2) * k; g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000'; const om = (a, b) => { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = b * k; g.shadowOffsetX = O; };
    om(.50, .55); for (const [x, z, a, b] of [[-w / 2 - .5, 0, .5, d / 2 + 1], [w / 2 + .5, 0, .5, d / 2 + 1], [0, -d / 2 - .5, w / 2 + 1, .5], [0, d / 2 + .5, w / 2 + 1, .5]]) g.fillRect(P(x - a) - O, P(z - b), 2 * a * k, 2 * b * k);
    for (const q of this.pezzi) { if (q.d.t === 'w' || q.d.t === 'r' || q.y > .05) continue; const [id, x, z, r] = q.m, f = PIENI.has(id), a = q.d.w / 2 - .03, b = q.d.d / 2 - .03; for (const [al, bl, e] of f ? [[.62, .16, 0], [.34, .60, .04]] : [[.36, .45, -.04]]) { om(al, bl); g.save(); g.translate(P(x) - O, P(z)); g.rotate(-r * OTT); g.beginPath(); if (['cuccia', 'pouf', 'pianta', 'poltrona', 'lampada', 'cristallo', 'piantina', 'lanterna'].includes(id)) g.ellipse(0, 0, (a + e) * k, (b + e) * k, 0, 0, 7); else g.roundRect(-(a + e) * k, -(b + e) * k, 2 * (a + e) * k, 2 * (b + e) * k, 2); g.fill(); g.restore(); } } this.tA.needsUpdate = true;
  }
  /** pozze di luce delle lampade accese, viste dall'alto */
  _lampade() {
    const n = this.nL, F = new Float32Array(n * n * 3), k = n / MAPPA, D = this.dL; for (const q of this.pezzi) { const l = q.d.luce; if (!l || q.m[5]) continue; const [y, r, f] = LUCI[q.id] || [.5, 2.2, .8]; let x = q.m[1], z = q.m[2]; if (q.p >= 0) { const w = this.pareti[q.p]; x = w.c[0] + Math.cos(w.a) * q.u + w.nz[0] * .25; z = w.c[1] - Math.sin(w.a) * q.u + w.nz[1] * .25; } const cx = (x + MAPPA / 2) * k, cz = (z + MAPPA / 2) * k, R = r * k; for (let v = Math.max(0, Math.floor(cz - R)); v <= Math.min(n - 1, cz + R); v++) for (let u = Math.max(0, Math.floor(cx - R)); u <= Math.min(n - 1, cx + R); u++) { const e = ((u + .5 - cx) ** 2 + (v + .5 - cz) ** 2) / (R * R); if (e >= 1) continue; const p = (1 - e) * (1 - e) * f, i = (v * n + u) * 3; F[i] += l[0] * p; F[i + 1] += l[1] * p; F[i + 2] += l[2] * p; } }
    for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) D[i * 4 + c] = Math.min(255, Math.sqrt(F[i * 3 + c] / 7) * 255); D[i * 4 + 3] = 43; } this.tL.needsUpdate = true;
  }
  // ---- fotogramma ----------------------------------------------------------------------------------------
  /** la luce di dentro, dopo che l'ora ha deciso quella di fuori */
  luce(ora) {
    const k = U.uNotte.value, m = (o, a, b, q) => o.set(...a.map((v, i) => (v + (b[i] - v) * k) * q)), h = ((ora % 24) + 24) % 24, gi = h > 6 && h < 19.2, t = gi ? (h - 6.2) / 13 : ((h + 24 - 19.2) % 24) / 10.8, az = (-58 + 116 * cl(t)) * RAD, al = (gi ? 26 + 26 * Math.sin(cl(t) * Math.PI) : 40) * RAD, sor = Math.max(0, 1 - Math.min(Math.abs(h - 6.2), Math.abs(h - 18.4)) / 2.4);
    const v = h < 6.6 && h > 5.4 ? Math.abs(h - 6) / .6 : h > 18.6 && h < 19.8 ? Math.abs(h - 19.2) / .6 : 1; U.uFinS.value.set(Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al), (gi ? 1.55 : .42) * v * TEST.luce); U.uFinC.value.set(...(gi ? [1.0, .84 - .20 * sor, .60 - .26 * sor] : [.40, .50, 1.05]));
    this.fori.forEach((f, i) => { if (i < 4) U.uFin.value[i].set(f.x, f.y * this.k[f.p] + (1 - this.k[f.p]) * f.y, f.z, f.p % 2 ? -f.r : f.r); }); for (let i = this.fori.length; i < 4; i++) U.uFin.value[i].set(0, 0, 0, 0);
    U.uSole.value.set(-.30, .87, .40).normalize(); m(U.uSoleC.value, [1.0, .96, .89], [1.0, .74, .52], .68 - .30 * k); m(U.uCie.value, [.86, .87, .96], [.60, .50, .78], .66 - .22 * k); m(U.uOri.value, [.90, .85, .88], [.68, .50, .66], .55 - .18 * k); m(U.uTer.value, [.88, .70, .58], [.80, .50, .42], .36 - .10 * k); U.uNotte.value = .30 + .70 * k; U.uNebC.value.set(.1, .08, .2); U.uNeb.value.set(400, 900, 0, 0); U.uCur.value.z = 0; U.uVento.value.z = .10;
    U.uSuolo.value = this.tA; U.uLamp.value = this.tL; U.uMappa.value.set(CX - MAPPA / 2, CZ - MAPPA / 2, 1 / MAPPA, 1 / MAPPA); UST.uPav.value = this.tP; UST.uMur.value = this.tM; UST.uPavi.value.x = this.pavi[0]; UST.uPavi.value.w = this.pavi[3]; UST.uPavi.value.z = this.R.rR && this.pavi[0] > 0 ? 1 : 0; UST.uPavi.value.y = this.griglia || 0;
  }
  passo(dt, ora, C) {
    this.t += dt; const P = C.position; let mosso = false; for (const w of this.pareti) { const e = (P.x - CX - w.c[0]) * w.nz[0] + (P.z - CZ - w.c[1]) * w.nz[1]; this.meta[w.i] = e < (this.meta[w.i] ? .20 : .55) ? 0 : 1; const i = w.i, d = this.meta[i] - this.k[i]; this.k[i] = Math.abs(d) < .004 ? this.meta[i] : this.k[i] + d * (1 - Math.exp(-(d > 0 ? 9 : 13) * dt)); if (this.k[i] !== this.vecchi[i]) { this.vecchi[i] = this.k[i]; mosso = true; this._scrivi(w); } }
    if (mosso) for (const p of this.pali) { const k = Math.max(this.k[p.a], this.k[p.b], .05); if (k === p.k) continue; p.k = k; p.o.matrix.makeScale(1, k, 1).setPosition(CX + p.x, 0, CZ + p.z).multiply(p.o.geometry.userData.Q); p.o.matrixWorld.copy(p.o.matrix); }
    if (this.lancette !== (ora * 60 | 0)) { this.lancette = ora * 60 | 0; for (const w of this.pareti) if (w.app.some(a => a.lancia)) { for (const a of w.app) if (a.lancia) a.gz = -(a.lancia === 'ore' ? (ora % 12) / 12 : ora % 1) * Math.PI * 2; this._scrivi(w); } }
  }
  subito(C) { this.passo(9, 12, C); this.k = this.meta.slice(); this.vecchi.fill(9); this.passo(0, 12, C); }
  /** abbassa o rialza una parete con tutto ciò che ci sta appeso */
  _scrivi(w) { const k = this.k[w.i], su = k > .012, S = new M4().makeScale(1, Math.max(k, .001), 1), B = w.B.clone().multiply(S); w.o.visible = su; w.o.matrix.multiplyMatrices(B, w.o.geometry.userData.Q); w.o.matrixWorld.copy(w.o.matrix); for (const a of w.app) { a.o.visible = su && !a.via; const L = new M4(); if (a.gz) L.makeRotationZ(a.gz); L.setPosition(a.u, a.y, a.z); a.o.matrix.multiplyMatrices(B, L).multiply(a.o.geometry.userData.Q || a.Q); a.o.matrixWorld.copy(a.o.matrix); } }
  /** punti luminosi nel sole, vapore dalla pentola, bolle */
  aria(dt, fx) { if ((this.tP1 = (this.tP1 || 0) - dt) < 0) { this.tP1 = .22; const S = U.uFinS.value, f = this.fori[Math.random() * this.fori.length | 0]; if (f && S.w > .6) { const q = Math.random() * .9, a = Math.random() * 6.28, r = Math.random() * f.r, w = this.pareti[f.p], ok = (f.p % 2 ? S.x * (f.x - CX) : S.z * (f.z - CZ)) > 0; if (ok) { const t = q * f.y / S.y, x = f.x + Math.cos(w.a) * Math.cos(a) * r - S.x * t, z = f.z - Math.sin(w.a) * Math.cos(a) * r - S.z * t; fx.uno({ x, y: f.y + Math.sin(a) * r - S.y * t, z, vx: (Math.random() - .5) * .08, vy: .03, vz: (Math.random() - .5) * .08, d: 0, k: T_.LUCE, c: [1, .9, .7], s0: .035, s1: .055, vita: 3.4, a: .55 }); } } } if ((this.tP2 = (this.tP2 || 0) - dt) < 0) { this.tP2 = .5; for (const q of this.pezzi) if (q.id === 'zuppa') fx.uno({ x: CX + q.m[1] + (Math.random() - .5) * .16, y: q.y + .34, z: CZ + q.m[2] + (Math.random() - .5) * .16, vy: .32, d: .3, k: T_.NUVOLA, c: [.95, .93, 1], s0: .10, s1: .34, vita: 1.8, a: .28, w: .6 }); } }
  /** via tutto: la memoria torna libera */
  via() { for (const o of this.tutto.slice()) { this._via(o); Stanza.libera(o); } if (this.matSel) lascia(this.matSel); for (const s of this.schermi) s.via?.(); for (const t of [this.tA, this.tL, this.tP, this.tM]) t.dispose(); U.uFinS.value.w = 0; for (const f of U.uFin.value) f.set(0, 0, 0, 0); U.uVento.value.z = .6; UST.uPav.value = UST.uMur.value = null; UST.uPavi.value.set(0, 0, 0, 0); this.pezzi = []; this.tutto = []; }
}
export const veduta = t => { UV.uVed.value = t; };
