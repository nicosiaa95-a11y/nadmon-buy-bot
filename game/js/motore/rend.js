// Il motore leggero: ombra, riflesso sull'acqua, scena con antialias, alone delle luci, immagine finale. Tutto in un passaggio "forward".
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE } from './glsl.js';
import { materiaOmbra, UO, UST, qualitaOmbre } from './materia.js';

// Tre livelli. px = pixel massimi disegnati (milioni); il regolatore automatico scende e risale da solo dentro questi limiti.
export const LIVELLI = {
  bassa: { nome: 'Leggera', dpr: 1, px: .75, msaa: 2, om: 1024, tap: 0, raggio: 20, rif: 0, verde: .55, mat: .5, lontano: 58, det: .55, vicini: 1 },
  media: { nome: 'Media', dpr: 1.5, px: 1.35, msaa: 4, om: 1536, tap: 1, raggio: 23, rif: .33, verde: .8, mat: 1, lontano: 74, det: .85, vicini: 2 },
  alta: { nome: 'Alta', dpr: 2, px: 2.6, msaa: 4, om: 2048, tap: 2, raggio: 26, rif: .5, verde: 1, mat: 1, lontano: 95, det: 1.25, vicini: 4 },
};
const QV = `precision highp float; out vec2 u; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const quadro = (f, un, def, extra) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QV, fragmentShader: 'precision highp float; in vec2 u; out vec4 o;\n' + f, uniforms: un, defines: def || {}, depthTest: false, depthWrite: false, ...extra });
export class Rend {
  constructor(canvas, livello = 'media') {
    this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); this.gl = this.r.getContext(); this.r.autoClear = false; this.r.info.autoReset = false; this.r.sortObjects = true;
    Object.assign(this, Rend.scene()); this.altra = null; this.cam = new T.PerspectiveCamera(34, 1, .3, 400); this.camO = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fuoco = new T.Vector3(); this.scala = 1; this.specchio = null; this.gemelle = new Map(); this.st = {};
    const g = this.gq = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 3); this.mq = new T.Mesh(g, null); this.mq.frustumCulled = false; this.sq = new T.Scene(); this.sq.add(this.mq); this.sq.matrixWorldAutoUpdate = false; this.cq = new T.Camera();
    const t = () => ({ value: null }), v2 = () => ({ value: new T.Vector2() });
    this.mGiu = quadro(`uniform sampler2D a; uniform vec2 p; uniform float g; void main(){vec4 c=texture(a,u+vec2(-p.x,-p.y))+texture(a,u+vec2(p.x,-p.y))+texture(a,u+vec2(-p.x,p.y))+texture(a,u+p); c*=.25; if(g>.5)c.rgb*=c.a*c.a*1.6; o=c;}`, { a: t(), p: v2(), g: { value: 0 } });
    this.mSu = quadro(`uniform sampler2D a; uniform vec2 p; uniform float k; void main(){vec4 c=texture(a,u)*4.+(texture(a,u+vec2(p.x,0.))+texture(a,u-vec2(p.x,0.))+texture(a,u+vec2(0.,p.y))+texture(a,u-vec2(0.,p.y)))*2.+texture(a,u+p)+texture(a,u-p)+texture(a,u+vec2(p.x,-p.y))+texture(a,u+vec2(-p.x,p.y)); o=c*k/16.;}`, { a: t(), p: v2(), k: { value: 1 } });
    this.mSuA = this.mSu.clone(); this.mSuA.uniforms = { a: t(), p: v2(), k: { value: 1 } }; this.mSuA.blending = T.CustomBlending; this.mSuA.blendSrc = this.mSuA.blendDst = T.OneFactor; this.mSuA.transparent = true;
    this.uF = { a: t(), b: t(), c: t(), p: v2(), t: { value: new T.Vector4(.70, .34, .0, 1) }, g: { value: new T.Vector4(1, 1.04, 0, .16) }, n: { value: 0 }, om: { value: new T.Vector3(.99, 1, 1.02) }, lu: { value: new T.Vector3(1.01, 1, .985) }, sip: { value: new T.Vector4(.5, .5, 9, 0) } };
    this.mFin = quadro(`uniform sampler2D a,b,c; uniform vec2 p; uniform vec4 t,g,sip; uniform float n; uniform vec3 om,lu;
void main(){ vec3 x=texture(a,u).rgb;
#ifdef NITIDO
 vec3 m=texture(a,u+vec2(p.x,0.)).rgb+texture(a,u-vec2(p.x,0.)).rgb+texture(a,u+vec2(0.,p.y)).rgb+texture(a,u-vec2(0.,p.y)).rgb; x=clamp(x+(x-m*.25)*.22,0.,1.);
#endif
 float d=smoothstep(t.x,1.05,u.y)*t.w+smoothstep(.12,-.05,u.y)*t.w*.6; if(d>.01)x=mix(x,texture(b,u).rgb,d*.85); vec3 h=texture(c,u).rgb; x=1.-(1.-x)*(1.-min(h*g.x,vec3(.92)));
 float l=dot(x,vec3(.3,.59,.11)); x=mix(vec3(l),x,g.y); x*=mix(om,lu,smoothstep(.1,.8,l)); vec2 q=u-.5; x*=1.-dot(q,q)*g.w; if(sip.w>0.){vec2 z=(u-sip.xy)*vec2(p.y/p.x,1.); x=mix(vec3(.106,.067,.271),x,smoothstep(sip.z,sip.z-.006,length(z)));}
 x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; o=vec4(x,1.);}`, this.uF); this.livello(livello);
  }
  livello(n) { this.q = LIVELLI[n]; this.ql = n; qualitaOmbre(this.q.tap); for (const t of this.mOm?.values() || []) { t.depthTexture.dispose(); t.dispose(); } this.mOm = new Map(); this._ombra(this.chiuso ? Math.min(this.chiuso.om || 1024, this.q.om) : this.q.om); this.taglia(true); }
  /** dentro una stanza: mappa delle ombre piccola e morbida centrata lì; null per tornare all'aperto */
  chiudi(z) { this.chiuso = z; const n = z ? Math.min(z.om || 1024, this.q.om) : this.q.om; if (n !== this.nO) this._ombra(n); U.uOmP.value.y = z ? .0011 : .0008; }
  _ombra(n) { this.nO = n; let t = this.mOm.get(n); if (!t) { const d = new T.DepthTexture(n, n, T.UnsignedShortType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; t = new T.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); this.mOm.set(n, t); } this.rO = t; U.uOm.value = t.depthTexture; U.uOmP.value.x = 1 / n; }
  _rt(w, h, s = 0, dep = false) { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { samples: s, depthBuffer: dep, stencilBuffer: false, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); return t; }
  /** dimensioni: css × densità, con un tetto ai pixel; scala viene mossa dal regolatore */
  taglia(forza) {
    const c = this.r.domElement, W = this.fissa?.[0] || c.clientWidth || innerWidth, H = this.fissa?.[1] || c.clientHeight || innerHeight; let d = this.fissa ? this.fissa[2] || 1 : Math.min(devicePixelRatio || 1, this.q.dpr); const m = Math.sqrt(this.q.px * 1e6 / (W * H * d * d)); if (!this.fissa && m < 1) d *= m; const w = Math.max(2, Math.round(W * d * this.scala)), h = Math.max(2, Math.round(H * d * this.scala)), k = [W, H, w, h, this.ql].join(); if (!forza && k === this.k) return; this.k = k; this.r.setPixelRatio(1); this.r.setSize(Math.round(W * d), Math.round(H * d), false);
    for (const t of ['rS', 'rA', 'rB', 'rC', 'rD', 'rR']) this[t]?.dispose(); this.rS = this._rt(w, h, this.q.msaa, true); this.rA = this._rt(w / 4, h / 4); this.rB = this._rt(w / 8, h / 8); this.rC = this._rt(w / 16, h / 16); this.rD = this._rt(w / 32, h / 32); this.rR = this.q.rif ? this._rt(w * this.q.rif, h * this.q.rif, 0, true) : null; this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.L = W; this.A = H; this.uF.p.value.set(1 / w, 1 / h); const nit = this.scala < .98 || true; if (!!this.mFin.defines.NITIDO !== nit) { if (nit) this.mFin.defines.NITIDO = 1; else delete this.mFin.defines.NITIDO; this.mFin.needsUpdate = true; }
  }
  /** mette un oggetto in scena; om = fa ombra, rif = si vede nel riflesso: per ognuno nasce un gemello che può usare un modello più semplice */
  metti(m, { om = true, rif = true, dove = this.scena, matR = null } = {}) {
    m.frustumCulled = false; dove.add(m); const v = m.material?.userData?.v, G = (mat, sc) => { const g = new T.Mesh(m.geometry, mat); g.matrixAutoUpdate = false; g.matrixWorldAutoUpdate = false; g.matrixWorld = m.matrixWorld; g.frustumCulled = false; g.userData.di = m; sc.add(g); return g; };
    if (om && v) { const g = G(m.material.userData.ombra || materiaOmbra(v), this.ombre); this.gemelle.set(m, g); m.userData.gem = g; } if (rif && v) m.userData.spe = G(matR || m.material, this.rifl); return m;
  }
  /** passa a un altro insieme di scene (una stanza) e restituisce quello di prima; porta = oggetti che ci vengono insieme, con i loro gemelli */
  insieme(nuovo, porta = []) { const era = { scena: this.scena, acque: this.acque, ombre: this.ombre, rifl: this.rifl }; for (const m of porta) { (m.parent === era.acque ? nuovo.acque : nuovo.scena).add(m); if (m.userData.gem) nuovo.ombre.add(m.userData.gem); if (m.userData.spe) nuovo.rifl.add(m.userData.spe); } Object.assign(this, nuovo); this.altra = era; return era; }
  static scene() { const o = {}; for (const k of ['scena', 'acque', 'ombre', 'rifl']) { o[k] = new T.Scene(); o[k].matrixWorldAutoUpdate = false; } return o; }
  togli(m) { m.removeFromParent(); this.gemelle.get(m)?.removeFromParent(); this.gemelle.delete(m); m.userData.spe?.removeFromParent(); }
  _q(m, rt, clear = false) { this.mq.material = m; this.r.setRenderTarget(rt); if (clear) this.r.clear(true, false, false); this.r.render(this.sq, this.cq); }
  luceDaOmbra(dir) { // telecamera dell'ombra centrata sul fuoco, agganciata ai texel per non far tremare i bordi
    const Z = this.chiuso, R = Z ? Z.raggio : this.q.raggio, c = this.camO, n = this.nO, f = this.fuoco, lon = Z ? Z.lontano : 60; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = Z ? lon * 2 : 110; const up = Math.abs(dir.y) > .97 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), z = dir, x = new T.Vector3().crossVectors(up, z).normalize(), y = new T.Vector3().crossVectors(z, x), t = 2 * R / n, a = Math.round(f.dot(x) / t) * t, b = Math.round(f.dot(y) / t) * t, d = f.dot(z) + lon;
    c.matrixWorld.makeBasis(x, y, z).setPosition(x.x * a + y.x * b + z.x * d, x.y * a + y.y * b + z.y * d, x.z * a + y.z * b + z.z * d); c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.updateProjectionMatrix(); const M = U.uOmM.value; UO.uOmM2.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(UO.uOmM2.value);
  }
  /** tendina a cerchio attorno a un punto dello schermo (0–1, y dall'alto): apre o chiude; da chiusa resta nera finché non la si riapre */
  iride(apre, ms = 500, x = .5, y = .5) { this.ir = { a: performance.now(), ms, apre, x, y: 1 - y }; return new Promise(ok => setTimeout(ok, ms + 40)); }
  /** dest = bersaglio al posto dello schermo (veduta dalle finestre) */
  disegna(dest = null) {
    const r = this.r, gl = this.gl, cam = this.cam; r.info.reset(); this.taglia(); cam.updateMatrixWorld(true); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); this.luceDaOmbra(U.uSole.value); const pix = h => U.uPix.value = 2 / (cam.projectionMatrix.elements[5] * h);
    for (const g of this.ombre.children) { const m = g.userData.di; if (m) g.visible = m.visible && !m.userData.noOm && m.parent !== null; } U.uSpec.value.x = 0; U.uOm.value = null; r.setRenderTarget(this.rO); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.render(this.ombre, this.camO); U.uOm.value = this.rO.depthTexture; this.st.om = r.info.render.triangles; this.st.omd = r.info.render.calls;
    r.setClearColor(0x000000, 0); if (this.rR && this.specchio !== null) { for (const g of this.rifl.children) { const m = g.userData.di; if (m) g.visible = m.visible && m.parent !== null && !m.userData.noRif; } U.uSpec.value.set(1, this.specchio); UST.uRifl.value = null; pix(this.rR.height); r.setRenderTarget(this.rR); r.clear(true, true, false); gl.frontFace(gl.CW); r.render(this.rifl, cam); gl.frontFace(gl.CCW); U.uSpec.value.x = 0; } this.st.rif = r.info.render.triangles - this.st.om;
    this.prima?.(this); pix(this.rS.height); r.setRenderTarget(this.rS); r.clear(true, true, false); r.render(this.scena, cam); r.render(this.acque, cam);
    const p = (m, t) => { m.uniforms.a.value = t.texture; m.uniforms.p.value.set(1 / t.width, 1 / t.height); }; p(this.mGiu, this.rS); this.mGiu.uniforms.g.value = 0; this._q(this.mGiu, this.rA); p(this.mGiu, this.rA); this.mGiu.uniforms.g.value = 1; this._q(this.mGiu, this.rB); this.mGiu.uniforms.g.value = 0; p(this.mSu, this.rB); this._q(this.mSu, this.rC); p(this.mSu, this.rC); this._q(this.mSu, this.rD); p(this.mSuA, this.rD); this._q(this.mSuA, this.rC); p(this.mSuA, this.rC); this._q(this.mSuA, this.rB);
    if (this.ir && !dest) { const i = this.ir, k = Math.min(1, (performance.now() - i.a) / i.ms), e = k * k * (3 - 2 * k), m = Math.hypot(this.L / this.A, 1) * 1.02, s = this.uF.sip.value; if (i.apre && k >= 1) { this.ir = null; s.w = 0; } else s.set(i.x, i.y, m * (i.apre ? e : 1 - e), 1); }
    this.uF.a.value = this.rS.texture; this.uF.b.value = this.rA.texture; this.uF.c.value = this.rB.texture; this._q(this.mFin, dest); this.st.tri = r.info.render.triangles; this.st.dis = r.info.render.calls;
  }
  memoria() { const s = this.rS, m = this.q.msaa, px = s.width * s.height, n = this.q.om; return Math.round((px * 4 + px * 8 * Math.max(1, m) + px * (this.q.rif ** 2) * 8 + px * .35 + n * n * 3) / 1048576); } // MB dei soli bersagli di disegno
}
