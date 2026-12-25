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
import { ALTA, SP, muro, basamento, verde, gradino, cornice, lastraVetro } from './guscio.js';
export { CX, CZ, ALTA };
export const MAPPA = 12.8, OTT = Math.PI / 4;
const RAD = Math.PI / 180, V3 = T.Vector3, M4 = T.Matrix4, sm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, hex = i => i > 15 ? i : parseInt(TINTE[i] ?? TINTE[0], 16);
/** aspetto della scocca per ogni carta da parati: colore del guscio, la sua ombra, tende, filo di luce lungo il bordo delle pareti (0 = senza), lucido del pannello, coppia del basamento per chi non ha un modello */
const VESTE = [
  { guscio: 0xf1ecf3, ombra: 0xc9bdd6, tenda: 0xcdb9f2, filo: 0, lucido: .10, led: [0x8a5cff, 0x4fd8ff] }, { guscio: 0x38324f, ombra: 0x1d1930, tenda: 0x6a55b8, filo: 0x8a5cff, lucido: .34, led: [0x7a4dff, 0x39dcff] },
  { guscio: 0xf4ece2, ombra: 0xcdbfae, tenda: 0xf0d2a8, filo: 0, lucido: .10, led: [0xff9a5c, 0xffd98a] }, { guscio: 0x2c4754, ombra: 0x152a33, tenda: 0x4fb8c4, filo: 0x3fe0d8, lucido: .34, led: [0x2a8fff, 0x3fe0d8] },
  { guscio: 0xf7e9f1, ombra: 0xd9b9cd, tenda: 0xf5a9d0, filo: 0, lucido: .12, led: [0xff5fb8, 0xb37aff] }, { guscio: 0x3b363c, ombra: 0x1f1c22, tenda: 0xe0a05a, filo: 0xff9a3c, lucido: .30, led: [0xff7a1e, 0xffc46a] },
  { guscio: 0xe8eefa, ombra: 0xb4c3de, tenda: 0xa9c8f5, filo: 0x7df0ff, lucido: .26, led: [0x6d7cff, 0x7df0ff] }, { guscio: 0x352743, ombra: 0x1b1226, tenda: 0x8a5cc8, filo: 0xb37aff, lucido: .36, led: [0xb37aff, 0xff7ad8] },
];
/** cose dette a mano per ogni arredo: quota e raggio della luce */
const LUCI = { letto: [.8, 1.7, .55], postazione: [.9, 1.9, .55], torre: [2.2, 1.3, .5], mensola_robot: [0, 1.5, .5], neon_lucchetto: [0, 1.7, .7], neon_cuore: [0, 1.7, .7], lampada: [1.3, 3.1, 1], lanterna: [.2, 1.8, .8], neon: [0, 2.5, .8], cristallo: [.3, 2.0, .7], lucine: [0, 2.6, .75], acquario: [.8, 2.0, .7], monitor: [0, 1.8, .6], jukebox: [.8, 2.2, .7] };
const PIENI = new Set(['letto', 'divano', 'poltrona', 'cuccia', 'pouf', 'bancone', 'libreria', 'baule', 'armadio', 'acquario', 'serra', 'jukebox', 'tiragraffi', 'torre', 'cassaforte', 'peluche', 'scrivania']);
/** colori di un arredo: tinta scelta, guscio della stanza, i due fili di luce della casa */
export const colori = (tinta, guscio = 0xf1ecf3, led = [0x8a5cff, 0x4fd8ff]) => [tinta, guscio, led[1], led[0]];
const TONDI = new Set(['cuccia', 'pouf', 'pianta', 'poltrona', 'lampada', 'cristallo', 'piantina', 'lanterna', 'tavolino', 'sedia', 'germoglio', 'bonsai', 'zamia', 'robottino', 'tazza', 'peluche']);
export const TEST = { luce: 1 };

// ---- vetro con la veduta, raggi di sole, fondo -------------------------------------------------------------
const NOALFA = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
const UV = { uVed: { value: null } };
/** veduta dalla finestra: pos = centro, quanta veduta si vede, quanto scorre muovendosi; tenda leggera sul lato sinistro */
const matVetro = (pos, hw, hh, r, tenda, largo) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, ...UV, uPos: { value: new T.Vector4(...pos) }, uMis: { value: new T.Vector4(hw, hh, r, largo) }, uTe: { value: new T.Vector3(...[16, 8, 0].map(k => (tenda >> k & 255) / 255)) } }, defines: { OMBRE: 0 },
  vertexShader: `${COMUNE}${VERT} out vec2 vP; out vec3 vW; flat out vec3 vX,vZ; void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vP=normal.xy; vX=normalize(modelMatrix[0].xyz); vZ=normalize(modelMatrix[2].xyz); gl_Position=schermo(w); }`,
  fragmentShader: `${COMUNE} uniform sampler2D uVed; uniform vec4 uPos,uMis; uniform vec3 uTe; in vec2 vP; in vec3 vW; flat in vec3 vX,vZ; out vec4 o;
void main(){ vec3 d=normalize(vW-uCam); float dz=max(-dot(d,vZ),.18); vec2 k=clamp(vec2(dot(d,vX),d.y)/dz,-1.6,1.6),asp=vec2(.5,1.); vec2 q=uPos.xy+vP*vec2(uMis.x/uMis.y*.5,1.)*uPos.z*.5+k*asp*uPos.w; q.x=1.-abs(1.-mod(q.x,2.)); q.y=clamp(q.y,.01,.99); vec3 c=texture(uVed,q).rgb; c+=c*(1.-c)*mix(.25,.75,uNotte); float hz=(q.y-.44)/.17; c=mix(c,vec3(.76,.50,.90),.20*uNotte*exp(-hz*hz)); // aria viola all'orizzonte, come nella foto
 vec2 m=vP*uMis.xy,e=abs(m)-uMis.xy+uMis.z; float bo=length(max(e,0.))+min(max(e.x,e.y),0.)-uMis.z, s=dot(vP,vec2(.62,.5)); c+=vec3(.55,.48,.75)*(smoothstep(.30,.33,s)*smoothstep(.46,.43,s)*.055+smoothstep(.50,.52,s)*smoothstep(.57,.55,s)*.045);
 float x=(vP.x+1.)*uMis.x, L=uMis.w*(1.+.05*sin(vP.y*2.2)); if(uMis.w>0.&&x<L+.02){ float f=.5+.5*sin(x*46.+1.3*sin(x*13.)+.25*sin(vP.y*3.)),g=.5+.5*sin(x*19.+2.); vec3 t=uTe*(.70+.28*f+.10*g)*mix(1.06,.94,uNotte); c=mix(c,mix(c,t,.60+.26*f),smoothstep(L+.012,L-.012,x)); }
 c*=1.-.55*smoothstep(-.10,.0,bo)*(.4+.6*smoothstep(-.4,.9,vP.y)); o=vec4(c,.10+.10*(1.-uNotte)); }` });
/** alone di un'insegna: la parete dietro prende il suo colore, sfumando */
const matAlone = (h, a, b) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uA: { value: new T.Vector4(a, b, .34, 0) }, uC: { value: new T.Vector3(...[16, 8, 0].map(k => (h >> k & 255) / 255)) } }, defines: { OMBRE: 0 }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  vertexShader: `${COMUNE}${VERT} uniform vec4 uA; out vec2 vP; void main(){ mat3 R; vP=position.xy*(uA.xy+uA.z); vec3 w=mondo(vec3(vP,0.),R,0.); gl_Position=schermo(w); }`,
  fragmentShader: `${COMUNE} uniform vec4 uA; uniform vec3 uC; in vec2 vP; out vec4 o; void main(){ vec2 q=max(abs(vP)-uA.xy+.06,0.); float e=1.-min(length(q)/(uA.z+.06),1.); o=vec4(mix(uC,uC*uC,.25),e*e*(.34+.30*uNotte)); }` });
const matRaggi = () => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, ...NOALFA,
  vertexShader: `${COMUNE} uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uFin[4],uFinM[4],uFinS; in vec3 position; out vec3 vN; out vec3 vW; out float vK; void main(){ int id=int(position.z+.5); vec4 f=uFin[id]; vec2 R=uFinM[id].xy*.97; float a=position.x; bool z=f.w>0.; vec2 q=vec2(cos(a),sin(a)); q*=R*pow(pow(abs(q.x),6.)+pow(abs(q.y),6.),-.166667); vec3 w=f.xyz+(z?vec3(q,0.):vec3(0.,q.y,q.x)); q=vec2(cos(a),sin(a)); vec3 n=z?vec3(q.x,q.y,0.):vec3(0.,q.y,q.x); float ok=(z?uFinS.z*(f.z-${CZ.toFixed(1)}):uFinS.x*(f.x-${CX.toFixed(1)}))>0.&&f.w!=0.?1.:0.; w-=uFinS.xyz*(w.y/max(uFinS.y,.1))*position.y; vK=(1.-position.y)*ok; vN=n; vW=w; gl_Position=ok>.5?projectionMatrix*(viewMatrix*vec4(w,1.)):vec4(2.,2.,2.,1.); }`,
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
  /** basamento, pareti e porta: si rifanno quando cambiano finitura o misura */
  _muri() {
    for (const w of this.pareti || []) for (const g of Object.values(w.forme)) g.dispose(); for (const o of this.muri || []) { if (!o.geometry.userData.nome) o.geometry.dispose(); this._via(o); }
    const L = this.muri = [], { w, d } = this, led = this.led = (MODELLI[this.casa.mod] || {}).led || this.veste.led, veste = this.veste = { ...this.veste, filo: this.veste.filo && led[0] }, m = materia({ STANZA: 1 }), W2 = w / 2, D2 = d / 2, agg = (g, op) => { const o = this._mesh(g, m, op); o.matrix.makeTranslation(CX, 0, CZ).multiply(g.userData.Q); o.matrixWorld.copy(o.matrix); L.push(o); return o; };
    agg(basamento(w, d, veste, this.pavi, led).g); agg(gradino(D2 + .60, veste, led));
    const l = this.R.ql === 'bassa' ? 1 : 0, mv = materia({ VENTO: 1 }), B = verde(w, d, n => this.pk.geo(n, l)); this.verde = B.map(L => L.map(g => { const o = agg(g); o.material = mv; return o; }));
    // pareti: una forma per lato, origine al centro del bordo interno, si guarda verso +z. forme = una per ogni modo di finire dei due capi
    this.pareti = [0, 1, 2, 3].map(i => { const l = i % 2 ? d : w, g = muro(l, false, false, veste), o = this._mesh(g, m, { rif: true }); L.push(o); const a = [0, -90, 180, 90][i] * RAD, c = [[0, -D2], [W2, 0], [0, D2], [-W2, 0]][i], nz = [Math.sin(a), Math.cos(a)]; return { i, o, a, c, nz, l, forme: { 0: g }, capi: 0, B: new M4().makeRotationY(a).setPosition(CX + c[0], 0, CZ + c[1]), app: [] }; }); this.vecchi.fill(9);
    // porta di casa sulla parete davanti, con lo zerbino
    this.porta = this._appendi('porta', 2, 0, 0, .0, [led[0], this.veste.guscio, hex(this.colPorta), led[1]]); L.push(this.porta.o); const z = this._mesh(this._geo('zerbino', [led[0]]), materia({ STANZA: 1 })); z.matrix.makeTranslation(CX, .002, CZ + D2 - .42).multiply(z.geometry.userData.Q); z.matrixWorld.copy(z.matrix); L.push(z);
  }
  /** i capi di una parete sono tondi quando la vicina è abbassata */
  _capi(w) { const n = (this.k[(w.i + 3) % 4] < .9 ? 1 : 0) + (this.k[(w.i + 1) % 4] < .9 ? 2 : 0); if (n === w.capi) return; w.capi = n; const g = w.forme[n] ??= muro(w.l, n & 1, n & 2, this.veste); for (const o of [w.o, w.o.userData.spe, w.o.userData.gem]) if (o) o.geometry = g; }
  _geo(n, cols) { const j = this.pk.j[n], l = this.R.ql === 'bassa' && (j.om || j.l.length) > 1 ? 1 : 0; return tingi(this.pk.geo(n, l), cols); }
  /** pezzo appeso a una parete: u = posto lungo la parete, y = quota del centro */
  _appendi(n, p, u, y, z, cols, mat = materia({ VENTO: 1 })) { const g = this._geo(n, cols), o = this._mesh(g, mat, { om: true }), a = { o, u, y, z, Q: g.userData.Q, p }; if (o.userData.gem && this.pk.j[n].om) o.userData.gem.geometry = this.pk.geo(n, this.pk.j[n].om); this.pareti[p].app.push(a); this.vecchi[p] = 9; return a; }
  _stacca(a) { const L = this.pareti[a.p].app, i = L.indexOf(a); if (i >= 0) L.splice(i, 1); this._via(a.o); if (a.o.userData.casa) Stanza.libera(a.o); }
  /** forme e materiali fatti apposta per un solo pezzo; quelli in comune restano */
  static libera(o) { if (!o.geometry.userData.nome) o.geometry.dispose(); if (!o.material.userData?.v) o.material.dispose(); else if (o.material.uniforms.uArte) lascia(o.material); }
  /** disco di vetro o quadro: mesh piatta appesa davanti a un altro pezzo */
  _piatto(p, u, y, z, g, mat) { const o = this._mesh(g, mat), a = { o, u, y, z, Q: new M4(), p }; this.pareti[p].app.push(a); this.vecchi[p] = 9; return a; }
  /** le finestre di serie: [parete, posto, metà larghezza, metà altezza, quota]; il finestrone grande sta sul fondo. Si saltano dove c'è già qualcosa di appeso */
  posti() { const { w, d } = this, F = this._tipo(); return [...(w < 7 ? [[0, F.u, F.hw, F.hh, F.y]] : [[0, -w * .25, F.hw * .94, F.hh, F.y], [0, w * .25, F.hw * .94, F.hh, F.y]]), [1, -d * .04, F.lw, F.lh, F.ly], [3, d * .04, F.lw, F.lh, F.ly]]; }
  _tipo() { return { u: 0, hw: 1.42, hh: .90, y: 1.80, lw: .86, lh: .74, ly: 1.78, r: .30, n: 7, ...(MODELLI[this.casa.mod] || {}).fin }; }
  /** quanto è libero un tratto di parete (u ± l): né quadri né, per i vicini, mobili alti appoggiati */
  _libero(p, u, y, l, h, alti) { const { w, d } = this; if (Math.abs(u) + l > (p % 2 ? d : w) / 2 - .06) return false; for (const q of this.pezzi) { if (q.d.t === 'w') { if (q.p === p && Math.abs(q.u - u) < q.d.w / 2 + l && Math.abs(q.y - y) < q.d.h / 2 + h) return false; continue; } if (!alti || q.d.h + q.y < 1.30 || q.d.t === 'r') continue; const [, x, z, r] = q.m, k = r % 2 ? .71 : 1, a = r % 4 === 2 ? q.d.d : q.d.w, b = r % 4 === 2 ? q.d.w : q.d.d, D = [z + d / 2, w / 2 - x, d / 2 - z, x + w / 2][p] - (p % 2 ? a : b) / 2 * (r % 2 ? 1.2 : 1); if (D < .5 && Math.abs(this.lungo(p, x, z) - u) < (p % 2 ? b : a) / 2 / k + l - .22) return false; } return true; }
  _finestre() {
    for (const f of this.vetri || []) { this._stacca(f.a); this._stacca(f.v); } this.vetri = []; this.fori = []; const { r, n } = this._tipo();
    for (const [p, u0, hw, hh, y] of this.posti()) { let u = u0; if (this.cerca) { u = null; for (const k of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75]) if (this._libero(p, u0 + k, y, hw + .24, hh + .2, true)) { u = u0 + k; break; } if (u === null) continue; } else if (!this._libero(p, u, y, hw + .2, hh + .16)) continue; const g = cornice(hw, hh, r, n, this.veste, this.led), a = { o: this._mesh(g, materia({ STANZA: 1 }), { rif: true }), u, y, z: .001, p, Q: g.userData.Q }; this.pareti[p].app.push(a); this.vecchi[p] = 9; this.vetri.push({ p, u, y, hw, hh, a, v: this._vetro(p, u, y, hw, hh, r, n, hw > 1.2 ? hw * .32 : 0) }); this.fori.push({ p, u, y, hw, hh, r }); }
    for (const q of this.pezzi) if (q.d.vista) this.fori.push({ p: q.p, u: q.u, y: q.y, hw: .60, hh: .60, r: .60 });
    this.fori.forEach((f, i) => { if (i > 3) return; const q = this.pareti[f.p]; f.x = CX + q.c[0] + Math.cos(q.a) * f.u; f.z = CZ + q.c[1] - Math.sin(q.a) * f.u; }); if (!this.raggi) { const n = 40, P = [], I = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) { const a = i / n * 6.283185, v = P.length / 3; P.push(a, 0, k, a, 1, k); if (i < n) I.push(v, v + 1, v + 3, v, v + 3, v + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); this.raggi = this._mesh(g, matRaggi(), { dove: this.R.acque }); this.raggi.renderOrder = 40; }
  }
  /** ogni finestra guarda un pezzo diverso della veduta: il meglio sta dietro la parete di fondo */
  _vetro(p, u, y, hw, hh, r, n = 7, tenda = 0) { const c = [0, .37, .5, -.37][p] + u * .05; return this._piatto(p, u, y, .006, lastraVetro(hw, hh, r, n), matVetro([.5 + c, .5, hw > 1.2 ? .88 : .56, .10], hw, hh, r, this.veste.tenda, tenda)); }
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
    const { m, d } = q, cols = colori(hex(m[4]), this.veste.guscio, this.led); for (const a of q.altri) this._stacca(a); q.altri = [];
    if (d.t === 'w') { if (q.a) this._stacca(q.a); q.p = this.pareteDi(m); q.u = this.lungo(q.p, m[1], m[2]); q.y = d.y || 1.6; q.a = this._appendi(q.n, q.p, q.u, q.y, .002, cols, this._mat(q)); q.o = q.a.o;
      if (d.alone && !m[5]) { const o = this._mesh(new T.PlaneGeometry(2, 2), matAlone(hex(m[4]), ...d.alone), { dove: this.R.acque }), a = { o, u: q.u, y: q.y, z: .008, Q: new M4(), p: q.p }; o.renderOrder = 34; this.pareti[q.p].app.push(a); q.altri.push(a); } if (d.vista) q.altri.push(this._vetro(q.p, q.u, q.y, .60, .60, .60)); if (d.art) { const t = this.art?.(d.art), s = [d.w - .085, d.h - .085], mt = materia({ ARTE: 1 }); mt.uniforms.uArte.value = t; const g = Stanza.tela(s[0], s[1], t); q.altri.push(this._piatto(q.p, q.u, q.y, .017, g, mt)); q.tela = mt; } if (q.id === 'orologio') for (const l of ['ore', 'minuti']) { const a = this._appendi(l, q.p, q.u, q.y, l === 'ore' ? .078 : .084, []); a.lancia = l; q.altri.push(a); } this.schermo?.(q, this); }
    else { if (q.o) this._via(q.o); const g = this._geo(q.n, cols), o = q.o = this._mesh(g, this._mat(q), { om: d.t !== 'r', rif: d.t !== 'r' }); q.Q = g.userData.Q; if (o.userData.gem && this.pk.j[q.n].om) o.userData.gem.geometry = this.pk.geo(q.n, this.pk.j[q.n].om); this.schermo?.(q, this); }
  }
  /** tela rettangolare: l'immagine riempie il quadro senza deformarsi */
  static tela(w, h, t) { const g = new T.PlaneGeometry(w, h), n = 4, i = t?.image, a = i ? i.width / i.height : w / h, k = w / h, su = a > k ? k / a : 1, sv = a > k ? 1 : a / k, uv = new Int16Array(8), P = new Int16Array(16), N = new Int8Array(16), C = new Uint8Array(16).fill(255), E = new Uint8Array(16); for (let j = 0; j < n; j++) { uv[j * 2] = (.5 + (g.attributes.uv.getX(j) - .5) * su) * 1024; uv[j * 2 + 1] = (.5 - (g.attributes.uv.getY(j) - .5) * sv) * 1024; P[j * 4] = g.attributes.position.getX(j) * 2000; P[j * 4 + 1] = g.attributes.position.getY(j) * 2000; N[j * 4 + 2] = 127; } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 4)); o.setAttribute('normal', new T.BufferAttribute(N, 4, true)); o.setAttribute('color', new T.BufferAttribute(C, 4, true)); o.setAttribute('extra', new T.BufferAttribute(E, 4)); o.setAttribute('uv', new T.BufferAttribute(uv, 2)); o.setIndex(g.index); o.userData.Q = new M4().makeScale(.0005, .0005, .0005); return o; }
  /** quota d'appoggio: i piccoli stanno sopra i mobili */
  appoggio(q) { if (q.d.t !== 's') return q.d.t === 'r' ? .001 * (1 + this.pezzi.indexOf(q) % 5) : 0; let y = 0; for (const a of this.pezzi) if (a !== q && a.d.su && a.d.t === 'f' && Stanza.dentro(a, q.m[1], q.m[2], .06)) y = Math.max(y, a.d.su); return y; }
  static dentro(a, x, z, e = 0) { const g = a.m[3] * OTT, s = Math.sin(g), c = Math.cos(g), u = x - a.m[1], v = z - a.m[2]; return Math.abs(u * c - v * s) < a.d.w / 2 - e && Math.abs(v * c + u * s) < a.d.d / 2 - e; }
  posa(q) { const { m, d } = q; if (d.t === 'w') { this.vecchi[q.p] = 9; return; } q.y = d.t === 'r' ? .005 * this.pezzi.filter(p => p.d.t === 'r').indexOf(q) : this.appoggio(q); q.o.matrix.makeRotationY(m[3] * OTT).setPosition(CX + m[1], q.y + (q.su || 0), CZ + m[2]).multiply(q.Q); q.o.matrixWorld.copy(q.o.matrix); if (q.sch && q.Ms) { const o = q.sch.mesh; o.matrix.makeRotationY(m[3] * OTT).setPosition(CX + m[1], q.y + (q.su || 0), CZ + m[2]).multiply(q.Ms); o.matrixWorld.copy(o.matrix); } }
  togli(q) { const i = this.pezzi.indexOf(q); if (i < 0) return; this.pezzi.splice(i, 1); for (const a of q.altri) this._stacca(a); q.schermo?.(); if (q.a) this._stacca(q.a); else this._via(q.o); this.aggiorna(); }
  /** rimette in stanza un pezzo tolto prima */
  rimetti(q) { q.o = q.a = null; q.altri = []; q.su = 0; this.pezzi.push(q); this._vesti(q); this.posa(q); }
  /** un pezzo appeso scorre lungo la sua parete */
  scorri(q, u) { q.u = u; for (const a of [q.a, ...q.altri]) a.u = u; this.vecchi[q.p] = 9; }
  /** dopo una nuova finitura, un'altra porta o un'altra misura */
  rifai() { this.F.w = this.w; this.F.d = this.d; this.finiture(); this._muri(); for (const q of this.pezzi) { this._vesti(q); this.posa(q); } this._finestre(); this.aggiorna(); }
  /** dopo ogni spostamento: quote, urti, ombre a terra, lampade */
  aggiorna() {
    for (const q of this.pezzi) if (q.d.t === 's' || q.d.t === 'r') this.posa(q); const C = [], M = []; for (const q of this.pezzi) { if (q.d.t === 'w') continue; const [, x, z, r] = q.m, a = r * OTT, s = Math.sin(a), c = Math.cos(a); if (q.d.t === 'r') { M.push({ x, z, s, c, hx: q.d.w / 2, hz: q.d.d / 2, h: 0 }); continue; } for (const [u, v, hx, hz, h] of CORPI[q.id] || (q.d.t === 's' ? [[0, 0, q.d.w * .36, q.d.d * .36, q.d.h]] : [[0, 0, q.d.w / 2 - .03, q.d.d / 2 - .03, q.d.h]])) C.push({ x: x + u * c + v * s, z: z + v * c - u * s, s, c, hx, hz, h: h + q.y, q }); } this.F.metti(C, M); this._contatti(); this._lampade();
  }
  _contatti() {
    const g = this.gA, n = 256, k = n / MAPPA, O = 4096, { w, d } = this, P = v => (v + MAPPA / 2) * k; g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000'; const om = (a, b) => { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = b * k; g.shadowOffsetX = O; };
    om(.46, .50); for (const [x, z, a, b, i] of [[-w / 2 - .5, 0, .5, d / 2 + 1, 3], [w / 2 + .5, 0, .5, d / 2 + 1, 1], [0, -d / 2 - .5, w / 2 + 1, .5, 0], [0, d / 2 + .5, w / 2 + 1, .5, 2]]) if (this.meta[i]) g.fillRect(P(x - a) - O, P(z - b), 2 * a * k, 2 * b * k);
    for (const q of this.pezzi) { if (q.d.t === 'w' || q.d.t === 'r' || q.y > .05) continue; const [id, x, z, r] = q.m, f = PIENI.has(id), a = q.d.w / 2 - .03, b = q.d.d / 2 - .03; for (const [al, bl, e] of f ? [[.62, .16, 0], [.34, .60, .04]] : [[.36, .45, -.04]]) { om(al, bl); g.save(); g.translate(P(x) - O, P(z)); g.rotate(-r * OTT); g.beginPath(); if (TONDI.has(id)) g.ellipse(0, 0, (a + e) * k, (b + e) * k, 0, 0, 7); else g.roundRect(-(a + e) * k, -(b + e) * k, 2 * (a + e) * k, 2 * (b + e) * k, 2); g.fill(); g.restore(); } } this.tA.needsUpdate = true;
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
    this.fori.forEach((f, i) => { if (i > 3) return; U.uFin.value[i].set(f.x, f.y, f.z, f.p % 2 ? -1 : 1); U.uFinM.value[i].set(f.hw, f.hh, f.r, 0); }); for (let i = this.fori.length; i < 4; i++) U.uFin.value[i].set(0, 0, 0, 0);
    U.uSole.value.set(.32, .85, .42).normalize(); m(U.uSoleC.value, [1.0, .95, .90], [1.0, .86, .90], .66 - .10 * k); m(U.uCie.value, [.88, .87, .97], [.76, .68, 1.0], .70 - .08 * k); m(U.uOri.value, [.90, .86, .93], [.78, .67, .92], .62 - .08 * k); m(U.uTer.value, [.86, .73, .70], [.78, .60, .74], .38 - .06 * k); U.uNotte.value = .30 + .70 * k; U.uNebC.value.set(.1, .08, .2); U.uNeb.value.set(400, 900, 0, 0); U.uCur.value.z = 0; U.uVento.value.z = .10;
    U.uSuolo.value = this.tA; U.uLamp.value = this.tL; U.uMappa.value.set(CX - MAPPA / 2, CZ - MAPPA / 2, 1 / MAPPA, 1 / MAPPA); UST.uPav.value = this.tP; UST.uMur.value = this.tM; UST.uPavi.value.x = this.pavi[0]; UST.uPavi.value.w = this.pavi[3]; UST.uPavi.value.z = this.R.rR && this.pavi[0] > 0 ? 1 : 0; UST.uPavi.value.y = this.griglia || 0;
  }
  passo(dt, ora, C) {
    this.t += dt; const P = C.position; let mosso = false, su = false; for (const w of this.pareti) { const e = (P.x - CX - w.c[0]) * w.nz[0] + (P.z - CZ - w.c[1]) * w.nz[1], era = this.meta[w.i]; this.meta[w.i] = e < (era ? .20 : .55) ? 0 : 1; if (era !== this.meta[w.i]) su = true; const i = w.i, d = this.meta[i] - this.k[i]; this.k[i] = Math.abs(d) < .004 ? this.meta[i] : this.k[i] + d * (1 - Math.exp(-(d > 0 ? 9 : 13) * dt)); if (this.k[i] !== this.vecchi[i]) { this.vecchi[i] = this.k[i]; mosso = true; this._scrivi(w); } }
    const X = P.x - CX, Z = P.z - CZ, vi = [Z > this.d / 2, X > this.w / 2, -Z > this.d / 2, -X > this.w / 2]; this.verde.forEach(([a, b], i) => { a.visible = vi[i]; b.visible = vi[i] || vi[(i + 1) % 4]; });
    if (mosso) for (const w of this.pareti) this._capi(w); if (su) this._contatti();
    if (this.lancette !== (ora * 60 | 0)) { this.lancette = ora * 60 | 0; for (const w of this.pareti) if (w.app.some(a => a.lancia)) { for (const a of w.app) if (a.lancia) a.gz = -(a.lancia === 'ore' ? (ora % 12) / 12 : ora % 1) * Math.PI * 2; this._scrivi(w); } }
  }
  subito(C) { this.passo(9, 12, C); this.k = this.meta.slice(); this.vecchi.fill(9); this.passo(0, 12, C); }
  /** abbassa o rialza una parete con tutto ciò che ci sta appeso */
  _scrivi(w) { const k = this.k[w.i], su = k > .012, S = new M4().makeScale(1, Math.max(k, .001), 1), B = w.B.clone().multiply(S); w.o.visible = su; w.o.matrix.multiplyMatrices(B, w.o.geometry.userData.Q); w.o.matrixWorld.copy(w.o.matrix); for (const a of w.app) { a.o.visible = su && !a.via; const L = new M4(); if (a.gz) L.makeRotationZ(a.gz); L.setPosition(a.u, a.y, a.z); a.o.matrix.multiplyMatrices(B, L).multiply(a.o.geometry.userData.Q || a.Q); a.o.matrixWorld.copy(a.o.matrix); } }
  /** punti luminosi nel sole, vapore dalla pentola, bolle */
  aria(dt, fx) { if ((this.tP1 = (this.tP1 || 0) - dt) < 0) { this.tP1 = .22; const S = U.uFinS.value, f = this.fori[Math.random() * this.fori.length | 0]; if (f && S.w > .6) { const q = Math.random() * .9, ax = (Math.random() * 2 - 1) * f.hw, ay = (Math.random() * 2 - 1) * f.hh, w = this.pareti[f.p], ok = (f.p % 2 ? S.x * (f.x - CX) : S.z * (f.z - CZ)) > 0; if (ok) { const t = q * f.y / S.y, x = f.x + Math.cos(w.a) * ax - S.x * t, z = f.z - Math.sin(w.a) * ax - S.z * t; fx.uno({ x, y: f.y + ay - S.y * t, z, vx: (Math.random() - .5) * .08, vy: .03, vz: (Math.random() - .5) * .08, d: 0, k: T_.LUCE, c: [1, .9, .7], s0: .035, s1: .055, vita: 3.4, a: .55 }); } } } if ((this.tP2 = (this.tP2 || 0) - dt) < 0) { this.tP2 = .5; for (const q of this.pezzi) if (q.id === 'zuppa') fx.uno({ x: CX + q.m[1] + (Math.random() - .5) * .16, y: q.y + .34, z: CZ + q.m[2] + (Math.random() - .5) * .16, vy: .32, d: .3, k: T_.NUVOLA, c: [.95, .93, 1], s0: .10, s1: .34, vita: 1.8, a: .28, w: .6 }); } }
  /** via tutto: la memoria torna libera */
  via() { for (const w of this.pareti) for (const g of Object.values(w.forme)) g.dispose(); for (const o of this.tutto.slice()) { this._via(o); Stanza.libera(o); } if (this.matSel) lascia(this.matSel); for (const s of this.schermi) s.via?.(); for (const t of [this.tA, this.tL, this.tP, this.tM]) t.dispose(); U.uFinS.value.w = 0; for (const f of U.uFin.value) f.set(0, 0, 0, 0); U.uVento.value.z = .6; UST.uPav.value = UST.uMur.value = null; UST.uPavi.value.set(0, 0, 0, 0); this.pezzi = []; this.tutto = []; }
}
export const veduta = t => { UV.uVed.value = t; };
