// Arredare: si prendono i mobili con il dito, il mouse o le frecce; scattano su una griglia, si posano solo dove c'è posto, si provano prima di comprarli e si può sempre tornare indietro.
import * as T from '../../vendor/three.js';
import { COMUNE } from '../motore/glsl.js';
import { CX, CZ, OTT, ALTA, Stanza } from './stanza.js';
import { MOBILI, MISURE } from '../data/furniture.js';
import { G, spend, save, segna } from '../state.js';
import { emit, clamp, damp, wrap } from '../core/util.js';
const RAD = Math.PI / 180, TAN = Math.tan(17 * RAD), CELLA = .25, MEZZA = .125, MAX = 70, V3 = T.Vector3;
/** mobili che stanno bene con la schiena al muro, e quelli alti che non vanno davanti a una finestra */
const AL_MURO = new Set(['letto', 'divano', 'libreria', 'armadio', 'baule', 'bancone', 'scrivania', 'acquario', 'jukebox', 'serra', 'specchio', 'tiragraffi', 'lampada', 'pianta', 'amaca', 'chitarra', 'poltrona', 'postazione', 'torre', 'cassaforte', 'zamia']);
/** spostamenti da provare intorno a un punto, dal più vicino */
const INTORNO = (() => { const L = []; for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) L.push([i * CELLA, j * CELLA, Math.hypot(i, j) * CELLA]); return L.sort((a, b) => a[2] - b[2]); })();
/** impronta luminosa sotto il pezzo scelto: ciano se il posto va bene, rossa se no */
const matOrma = () => new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uL: { value: new T.Vector4(1, 1, 0, 0) }, uC: { value: new T.Vector4(.3, .9, 1, 1) }, uTx: { value: 0 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  vertexShader: `precision highp float; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; in vec3 position; out vec2 p; uniform vec4 uL; void main(){ p=position.xy*(uL.xy+.24); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p.x,0.,-p.y,1.); }`,
  fragmentShader: `precision highp float; in vec2 p; uniform vec4 uL,uC; uniform float uTx; out vec4 o; void main(){ vec2 q=abs(p)-uL.xy*.5+.09; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.09; float b=smoothstep(.030,.012,abs(d+.012)),s=smoothstep(.0,-.02,d); float r=smoothstep(.35,.65,fract((p.x+p.y)*2.6-uTx*.35)); float a=max(b*.95,s*(.20+.12*r))*uC.a; if(a<.004)discard; o=vec4(uC.rgb,a); }` });

export class Officina {
  /** nido = la casa; dopo = da chiamare quando cambia qualcosa che il pannello deve mostrare */
  constructor(nido, dopo) {
    const { V, st } = nido; this.n = nido; this.V = V; this.st = st; this.casa = G.s.casa; this.dopo = dopo; this.prova = new Set(); this.sel = null; this.storia = []; this.mano = null; this.tocco = null; this.ok = true; this.t = 0; this.fuori = false; this.cose = 0; this.dist = null; this.a = 50; this.z = 1; const g = V.occ.g / RAD; this.g = g; this.g1 = Math.round(g / 90) * 90; this.c = [0, 0]; this.sc = [0, 0];
    this.orma = new T.Mesh(new T.PlaneGeometry(1, 1), matOrma()); this.orma.matrixAutoUpdate = false; this.orma.frustumCulled = false; this.orma.renderOrder = 6; this.orma.visible = false; V.R.acque.add(this.orma); this.tela = V.R.r.domElement; this.tela.style.cursor = '';
  }
  // ---- misure e posti ------------------------------------------------------------------------------------
  /** mezzo ingombro lungo x e z, con il giro che ha adesso */
  ingombro(q) { const a = q.m[3] * OTT, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a)); return [q.d.w / 2 * c + q.d.d / 2 * s, q.d.w / 2 * s + q.d.d / 2 * c]; }
  /** due mobili girati si sovrappongono per più di e metri? */
  tocca(a, b, e = .05) {
    if (b.id === 'sedia') [a, b] = [b, a]; if (a.id === 'sedia' && b.d.cat === 'tavoli' && (b.d.su || b.id === 'postazione')) e = .34; const A = a.m[3] * OTT, B = b.m[3] * OTT, U = [[Math.cos(A), -Math.sin(A)], [Math.sin(A), Math.cos(A)]], W = [[Math.cos(B), -Math.sin(B)], [Math.sin(B), Math.cos(B)]], dx = b.m[1] - a.m[1], dz = b.m[2] - a.m[2], pr = (R, d, x, z) => d.w / 2 * Math.abs(R[0][0] * x + R[0][1] * z) + d.d / 2 * Math.abs(R[1][0] * x + R[1][1] * z);
    for (const [x, z] of [...U, ...W]) if (Math.abs(dx * x + dz * z) >= pr(U, a.d, x, z) + pr(W, b.d, x, z) - e) return false; return true;
  }
  /** il mobile su cui sta (o starebbe) un oggetto piccolo */
  sotto(q) { let r = null; if (q.d.t === 's') for (const a of this.st.pezzi) if (a !== q && a.d.su && a.d.t === 'f' && Stanza.dentro(a, q.m[1], q.m[2], .06) && (!r || a.d.su > r.d.su)) r = a; return r; }
  /** gli oggetti appoggiati sopra un mobile */
  carico(q) { return q.d.su ? this.st.pezzi.filter(p => p.d.t === 's' && this.sotto(p) === q) : []; }
  valido(q) {
    const { st } = this, { w, d } = st, D = q.d, [, x, z] = q.m;
    if (D.t === 'w') {
      const l = q.p % 2 ? d : w, h = D.w / 2, H = D.h / 2; if (Math.abs(q.u) + h > l / 2 - .02 || q.p === 2 && Math.abs(q.u) < h + .74 && q.y - H < 2.05) return false; for (const f of st.vetri) if (f.p === q.p && Math.abs(f.u - q.u) < h + f.hw + .18 && Math.abs(f.y - q.y) < H + f.hh + .18) return false;
      return !st.pezzi.some(o => o !== q && o.p === q.p && Math.abs(o.u - q.u) < h + o.d.w / 2 - .02 && Math.abs(o.y - q.y) < H + o.d.h / 2 - .02);
    }
    const [ex, ez] = this.ingombro(q); if (Math.abs(x) + ex > w / 2 + .03 || Math.abs(z) + ez > d / 2 + .03) return false; if (D.t === 'r') return true;
    const a = this.sotto(q); if (a) return !st.pezzi.some(o => o !== q && o.d.t === 's' && this.sotto(o) === a && this.tocca(q, o, .06));
    if (Math.abs(x) < .52 + ex - .05 && z + ez > d / 2 - .85) return false; return !st.pezzi.some(o => o !== q && (o.d.t === 'f' || o.d.t === 's' && !this.sotto(o)) && this.tocca(q, o));
  }
  _dentro(q) { const [ex, ez] = this.ingombro(q), { w, d } = this.st; q.m[1] = clamp(q.m[1], -w / 2 + ex, w / 2 - ex); q.m[2] = clamp(q.m[2], -d / 2 + ez, d / 2 - ez); }
  /** cerca il posto libero più vicino entro R metri; altrimenti lascia tutto com'era */
  _vicino(q, R = 1.3) { const x = q.m[1], z = q.m[2], C = this.carico(q), D = C.map(c => [c.m[1] - x, c.m[2] - z]); for (const [a, b, e] of INTORNO) { if (e > R) break; q.m[1] = x + a; q.m[2] = z + b; this._dentro(q); if (this.valido(q)) { C.forEach((c, i) => { c.m[1] = q.m[1] + D[i][0]; c.m[2] = q.m[2] + D[i][1]; }); return true; } } q.m[1] = x; q.m[2] = z; return false; }
  /** come sopra, per un pezzo appeso: scorre sulla stessa parete */
  _accanto(q, R = .9) { const u = q.u; for (let j = 1; j * MEZZA <= R; j++) for (const s of [1, -1]) { q.u = u + s * j * MEZZA; if (this.valido(q)) { const k = q.u; q.u = u; this._muro(q, q.p, k); return true; } } q.u = u; return false; }
  /** posizione di un pezzo appeso: parete p, a u metri dal suo centro */
  _muro(q, p, u) { const { w, d } = this.st, W = [[u, -d / 2, 0], [w / 2, u, 6], [-u, d / 2, 4], [-w / 2, -u, 2]][p]; [q.m[1], q.m[2], q.m[3]] = W; if (q.p !== p || !q.a) { q.p = p; this.st._vesti(q); } else this.st.scorri(q, u); }
  /** pareti in vista, la più frontale per prima */
  _inVista() { const P = this.V.R.cam.position, { st } = this; return st.pareti.filter(w => st.k[w.i] > .5).map(w => [w, (P.x - CX - w.c[0]) * w.nz[0] + (P.z - CZ - w.c[1]) * w.nz[1]]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
  /** il posto migliore per un pezzo nuovo */
  _trova(q) {
    const { st } = this, { w, d } = st, D = q.d;
    if (D.t === 'w') { for (const W of this._inVista()) { const l = (W.i % 2 ? d : w) / 2 - D.w / 2; for (let k = 0; k * MEZZA <= l; k++) for (const s of k ? [1, -1] : [1]) { q.p = W.i; q.u = s * k * MEZZA; q.y = D.y || 1.6; if (this.valido(q)) { const u = q.u; q.p = -1; this._muro(q, W.i, u); return true; } } } return false; }
    const L = [], alto = D.h > 1.15, fin = (p, u) => alto && st.vetri.some(f => f.p === p && Math.abs(f.u - u) < f.hw + D.w / 2) ? 4 : 0;
    if (D.t === 's') for (const a of st.pezzi) if (a.d.su && a.d.t === 'f') for (const u of [0, .3, -.3, .55, -.55]) { const g = a.m[3] * OTT; if (Math.abs(u) < a.d.w / 2 - .1) L.push([a.m[1] + u * Math.cos(g), a.m[2] - u * Math.sin(g), a.m[3], Math.abs(u) + (a.d.su > 1.2 ? 2.5 : 0) + Math.hypot(a.m[1], a.m[2]) * .1]); }
    if (AL_MURO.has(q.id)) for (const [p, r, c] of [[0, 0, 0], [3, 2, .7], [1, 6, .7]]) { q.m[3] = r; const [ex, ez] = this.ingombro(q), l = p % 2 ? d / 2 - ez : w / 2 - ex; for (let k = 0; k * CELLA <= l; k++) for (const s of [1, -1]) { const u = s * k * CELLA; L.push(p ? [(p === 1 ? 1 : -1) * (w / 2 - ex), u, r, Math.abs(u) * .8 + c + fin(p, p === 1 ? u : -u)] : [u, -d / 2 + ez, r, Math.abs(u) * .8 + fin(0, u)]); } }
    L.sort((a, b) => a[3] - b[3]); for (const [a, b] of INTORNO) L.push([a, b + .25, 0, 9]); const libero = () => D.t !== 'r' || !st.pezzi.some(o => o !== q && o.d.t === 'r' && this.tocca(q, o)); for (const solo of D.t === 'r' ? [1, 0] : [0]) for (const [x, z, r] of L) { q.m[1] = x; q.m[2] = z; q.m[3] = r; this._dentro(q); if (this.valido(q) && (!solo || libero())) return true; } return false;
  }
  // ---- togliere, mettere, contare ------------------------------------------------------------------------
  liberi(id) { return (G.s.inv[id] || 0) - this.casa.mobili.filter(m => m[0] === id).length; }
  costo() { let t = 0; for (const q of this.prova) t += q.d.p; return t; }
  _leva(q) { if (this.sel === q) { this.sel = null; q.sel = false; } this.st.togli(q); const i = this.casa.mobili.indexOf(q.m); if (i >= 0) this.casa.mobili.splice(i, 1); return this.prova.delete(q); }
  _rimetti(q, prova) { q.sel = false; this.st.rimetti(q); if (prova) this.prova.add(q); else this.casa.mobili.push(q.m); }
  _ricorda(t, q, fn) { const u = this.storia.at(-1); this.cose++; if (t === 'c' && u?.t === 'c' && u.q === q) return; this.storia.push({ t, q, fn }); if (this.storia.length > 60) this.storia.shift(); }
  _foto(L) { return L.map(q => [q, q.p, q.u, q.m.slice(0, 4)]); }
  _torna(F) { for (const [q, p, u, m] of F) if (q.d.t === 'w') this._muro(q, p, u); else for (let i = 1; i < 4; i++) q.m[i] = m[i]; this._assesta(F.some(f => f[0].d.t === 'w')); }
  _assesta(muri) { const { st } = this; for (const q of st.pezzi) if (q.d.t !== 'w') st.posa(q); if (muri) st._finestre(); st.aggiorna(); }
  /** un mobile dal catalogo: se ne hai uno libero è tuo, altrimenti è in prova */
  mette(id) {
    const D = MOBILI[id], { st } = this; this._chiudi(); if (this.liberi(id) <= 0 && D.q) return { chiave: D.q }; if (st.pezzi.length >= MAX) return { pieno: 1 }; const mio = this.liberi(id) > 0, q = st.aggiungi([id, 0, D.t === 'w' ? -st.d / 2 : 0, 0, D.c], true); if (!this._trova(q)) { st.togli(q); emit('mobile-no'); return { stretto: 1 }; }
    if (mio) this.casa.mobili.push(q.m); else this.prova.add(q); this._ricorda('m', q, () => { this._leva(q); this._assesta(D.t === 'w'); }); q.su = D.t === 'w' || D.t === 'r' ? 0 : .55; q.vy = 0; this._assesta(D.t === 'w'); this.seleziona(q); emit('mobile-nuovo', id); return { q };
  }
  /** nel ripostiglio, insieme a ciò che ci sta sopra */
  riponi(q = this.sel) { if (!q) return; const L = [q, ...this.carico(q)], P = L.map(x => this.prova.has(x)), muro = q.d.t === 'w'; this._scioglie(); for (const x of L) this._leva(x); this._assesta(muro); this._ricorda('v', q, () => { L.forEach((x, i) => this._rimetti(x, P[i])); this._assesta(muro); }); emit('mobile-via', q.id); this.dopo(); return L.length; }
  compra(q) {
    this._chiudi(); const L = q ? [q] : [...this.prova], t = L.reduce((a, x) => a + x.d.p, 0); if (!L.length || !spend(t)) return 0; const fx = this.V.fx; for (const x of L) { this.prova.delete(x); G.s.inv[x.id] = (G.s.inv[x.id] || 0) + 1; this.casa.mobili.push(x.m); const p = this._centro(x); fx.stelle(p[0], p[1] + .3, p[2], L.length > 3 ? 7 : 14); } this.cose++; emit('compra', L.map(x => ['casa', x.id])); emit('inv'); save(true); this.dopo(); return L.length;
  }
  /** via dalla stanza ciò che era solo in prova */
  scarta() { const L = [...this.prova]; if (!L.length) return 0; this.sel && this.seleziona(null); const S = [...new Set(L.flatMap(q => [q, ...this.carico(q)]))], P = S.map(x => this.prova.has(x)), F = this._foto(S); for (const x of S) this._leva(x); for (let i = 0; i < S.length; i++) if (!P[i]) { this._rimetti(S[i], false); if (!this.valido(S[i])) this._vicino(S[i], 4); } this._assesta(true); this._ricorda('v', null, () => { S.forEach((x, i) => { if (P[i]) this._rimetti(x, true); }); this._torna(F); }); this.dopo(); return L.length; }
  annulla() { if (this.mano) return; this._scioglie(); const u = this.storia.pop(); if (!u) return; const s = this.sel; if (s) this._spegni(); u.fn(); emit('ui', 'back'); this.dopo(); }
  finitura(k, i) { const c = this.casa, era = c[k]; if (era === i) return; c[k] = i; this.st.rifai(); this._ricorda('f', k, () => { c[k] = era; this.st.rifai(); }); emit('ui', 'sel'); this.dopo(); }
  colora(i) { const q = this.sel; if (!q || q.m[4] === i) return; const era = q.m[4]; q.m[4] = i; this._veste(q); this._ricorda('c', q, () => { q.m[4] = era; this._veste(q); }); q.su = q.d.t === 'w' || q.d.t === 'r' ? 0 : .10; q.vy = 0; emit('ui', 'sel'); this.dopo(); }
  _veste(q) { this.st._vesti(q); if (q.d.t !== 'w') this.st.posa(q); }
  /** più spazio: i pezzi appesi restano sulla loro parete */
  allarga(i) { this.seleziona(null); this.casa.misura = i; for (const q of this.st.pezzi) if (q.d.t === 'w') { const { w, d } = MISURE[i], u = q.u; [q.m[1], q.m[2], q.m[3]] = [[u, -d / 2, 0], [w / 2, u, 6], [-u, d / 2, 4], [-w / 2, -u, 2]][q.p]; } this.st.rifai(); this.storia = []; this.cose++; }
  // ---- scegliere e spostare ------------------------------------------------------------------------------
  _spegni() { const q = this.sel; this.sel = null; if (!q) return; q.sel = false; if (q.o) q.o.material = this.st._mat(q); }
  /** se il pezzo scelto è fuori posto torna dov'era l'ultima volta che andava bene */
  _scioglie() { if (this.sel && !this.ok && this.buono) this._torna(this.buono); this.ok = true; if (this.passi) { const F = this.passi; this.passi = null; this._ricorda('s', F[0][0], () => this._torna(F)); } }
  _chiudi() { this.mano = null; this._scioglie(); }
  seleziona(q) { if (q === this.sel) return; this._scioglie(); this._spegni(); this.sel = q; if (q) { q.sel = true; q.o.material = this.st._mat(q); this.buono = this._foto([q, ...this.carico(q)]); this.ok = true; } this.dopo(); }
  _centro(q) { if (q.p >= 0) { const w = this.st.pareti[q.p]; return [CX + w.c[0] + Math.cos(w.a) * q.u + w.nz[0] * .1, q.y, CZ + w.c[1] - Math.sin(w.a) * q.u + w.nz[1] * .1]; } return [CX + q.m[1], q.y + q.d.h / 2, CZ + q.m[2]]; }
  /** raggio dall'occhio al punto toccato */
  raggio(e) { const b = this.tela.getBoundingClientRect(), C = this.V.R.cam, o = C.position.clone(), d = new V3((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2, .5).unproject(C).sub(o).normalize(); return { o, d }; }
  /** il primo mobile colpito dal raggio, con il punto esatto */
  colpisci({ o, d }, m = .02) {
    let t0 = 1e9, best = null; for (const q of this.st.pezzi) {
      const w = q.p >= 0 ? this.st.pareti[q.p] : null; if (w && this.st.k[q.p] < .5) continue; const a = w ? w.a : q.m[3] * OTT, s = Math.sin(a), c = Math.cos(a), D = q.d, e = D.t === 'r' ? 0 : m, C = w ? [CX + w.c[0] + c * q.u + s * D.d / 2, CZ + w.c[1] - s * q.u + c * D.d / 2] : [CX + q.m[1], CZ + q.m[2]], y0 = w ? q.y - D.h / 2 : q.y, X = o.x - C[0], Z = o.z - C[1]; let a0 = 0, a1 = 1e9;
      for (const [p, v, l, h] of [[X * c - Z * s, d.x * c - d.z * s, -D.w / 2 - e, D.w / 2 + e], [o.y, d.y, y0 - (w ? e : 0), y0 + D.h + e], [X * s + Z * c, d.x * s + d.z * c, -D.d / 2 - e, D.d / 2 + e]]) { if (Math.abs(v) < 1e-7) { if (p < l || p > h) a1 = -1; continue; } let u = (l - p) / v, k = (h - p) / v; if (u > k) [u, k] = [k, u]; a0 = Math.max(a0, u); a1 = Math.min(a1, k); } if (a0 <= a1 && a0 < t0) { t0 = a0; best = q; }
    } return best && { q: best, x: o.x + d.x * t0, y: o.y + d.y * t0, z: o.z + d.z * t0 };
  }
  // ---- dito e mouse
  giu(e) { if (this.tocco || this.fuori || e.button > 0) return; const h = this.colpisci(this.raggio(e), e.pointerType === 'touch' ? .07 : .02); this.tocco = { id: e.pointerId, x: e.clientX, y: e.clientY, h, q: h?.q, era: this.sel, dito: e.pointerType === 'touch' }; }
  /** vero mentre il trascinamento è del mobile e non della telecamera; i tappeti si prendono solo dopo averli scelti */
  get trascina() { const t = this.tocco; return !!(this.mano || t?.q && !t.via && (t.q.d.t !== 'r' || t.q === t.era)); }
  muovi(e) {
    const t = this.tocco; if (!t) { if (e.pointerType === 'mouse' && !this.fuori) { const h = this.colpisci(this.raggio(e)); this.tela.style.cursor = h ? 'grab' : ''; } return; } if (e.pointerId !== t.id) return; if (!this.mano) { if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < (t.dito ? 9 : 5)) return; if (!this.trascina) { t.via = 1; return; } this._prendi(t); } this._porta(this.raggio(e));
  }
  su(e) { const t = this.tocco; if (!t || e.pointerId !== t.id) return; this.tocco = null; if (this.mano) return this._posa(); if (t.via || e.type !== 'pointerup') return; if (!t.q) this.seleziona(null); else if (t.q === t.era) this.gira(2); else { this.seleziona(t.q); emit('ui', 'sel'); } }
  /** l'ultimo tappeto toccato sta sopra gli altri */
  _sopra(q) { for (const [L, v] of [[this.st.pezzi, q], [this.casa.mobili, q.m]]) { const i = L.indexOf(v); if (i >= 0) L.push(L.splice(i, 1)[0]); } }
  _prendi(t) { if (t.q.d.t === 'r') this._sopra(t.q); const q = t.q, h = t.h, W = q.p >= 0 ? this.st.pareti[q.p] : null; this.seleziona(q); this._scioglie(); this.mano = { q, C: this.carico(q), prima: this._foto([q, ...this.carico(q)]), P: W ? [(h.x - CX - W.c[0]) * Math.cos(W.a) - (h.z - CZ - W.c[1]) * Math.sin(W.a) - q.u, h.y - q.y] : [h.x - CX - q.m[1], h.y - q.y, h.z - CZ - q.m[2]] }; this.buono = this.mano.prima; this.tela.style.cursor = 'grabbing'; emit('mobile-preso', q.id); }
  _porta({ o, d }) {
    const M = this.mano, q = M.q, { st } = this, S = q.d;
    if (S.t === 'w') { let b = null, bt = 1e9; for (const w of this._inVista()) { const n = d.x * w.nz[0] + d.z * w.nz[1]; if (n > -.02) continue; const t = ((CX + w.c[0] - o.x) * w.nz[0] + (CZ + w.c[1] - o.z) * w.nz[1]) / n, x = o.x + d.x * t - CX - w.c[0], z = o.z + d.z * t - CZ - w.c[1], y = o.y + d.y * t, u = x * Math.cos(w.a) - z * Math.sin(w.a), fuori = Math.max(0, Math.abs(u) - w.l / 2) + Math.max(0, y - ALTA, -y) * .6, c = t + fuori * 6; if (t > 0 && c < bt) { bt = c; b = [w, u]; } } if (!b) return; const [w, u] = b, l = w.l / 2 - S.w / 2 - .02, k = clamp(Math.round((u - M.P[0]) / MEZZA) * MEZZA, -l, l); if (w.i === q.p && Math.abs(k - q.u) < .001) return; this._muro(q, w.i, k); this._esito(); return; }
    const piano = y => { if (d.y > -.03) return null; const t = (y - o.y) / d.y; return [o.x + d.x * t - CX - M.P[0], o.z + d.z * t - CZ - M.P[2], t]; }; let c = null; if (S.t === 's') for (const a of st.pezzi) if (a !== q && a.d.su && a.d.t === 'f') { const k = piano(a.d.su + M.P[1]); if (k && Stanza.dentro(a, k[0], k[1], .02) && (!c || k[2] < c[2])) c = k; }
    c ||= piano(M.P[1]); if (!c) return; const g = S.t === 's' ? MEZZA : CELLA; this._a(q, Math.round(c[0] / g) * g, Math.round(c[1] / g) * g, M.C);
  }
  /** mette il pezzo in (x, z) con tutto ciò che ha sopra */
  _a(q, x, z, C) { const a = q.m[1], b = q.m[2]; q.m[1] = x; q.m[2] = z; this._dentro(q); const dx = q.m[1] - a, dz = q.m[2] - b; if (Math.abs(dx) + Math.abs(dz) < .001) return false; for (const c of C) { c.m[1] += dx; c.m[2] += dz; } this._assesta(); this._esito(); return true; }
  _esito() { const q = this.sel, era = this.ok; this.ok = this.valido(q); if (era !== this.ok) this.dopo(); if (this.ok) this.buono = this._foto([q, ...this.carico(q)]); if (q.d.t === 'w') this.st._scrivi(this.st.pareti[q.p]); emit('mobile-scatta', this.ok); }
  _posa() { const M = this.mano, q = M.q; this.mano = null; this.tela.style.cursor = 'grab'; if (!this.ok && (q.d.t === 'w' ? this._accanto(q) : this._vicino(q, .8))) { this.ok = true; this._assesta(); this.buono = this._foto([q, ...M.C]); emit('mobile-posa', q.id); } else if (!this.ok) { this._torna(this.buono); this.ok = true; emit('mobile-no'); } else emit('mobile-posa', q.id); q.vy = 0; if (q.d.t === 'w') { this.st._finestre(); this.st.aggiorna(); } const F = M.prima; if (F.some(([x, p, u, m]) => x.p !== p || x.u !== u || m.some((v, i) => v !== x.m[i]))) this._ricorda('s', q, () => this._torna(F)); this.dopo(); }
  /** gira di k ottavi; se così non ci sta cerca il posto più vicino */
  gira(k = 1) {
    const q = this.sel; if (!q || this.mano) return; this._scioglie(); const C = this.carico(q), F = this._foto([q, ...C]);
    if (q.d.t === 'w') { const L = this._inVista().map(w => w.i).sort((a, b) => a - b), i = L.indexOf(q.p); for (let n = 1; n < L.length; n++) { const p = L[(i + n * Math.sign(k) + L.length * 2) % L.length], u0 = q.u, w = this.st.pareti[p].l / 2 - q.d.w / 2; for (let j = 0; j * MEZZA <= w; j++) for (const s of j ? [1, -1] : [1]) { q.p = p; q.u = s * j * MEZZA; if (this.valido(q)) { const u = q.u; q.p = F[0][1]; q.u = u0; this._muro(q, p, u); this.st._finestre(); this.st.aggiorna(); this._ricorda('s', q, () => this._torna(F)); this._esito(); emit('mobile-gira'); return this.dopo(); } } q.p = F[0][1]; q.u = u0; } emit('mobile-no'); return; }
    const a = k * OTT, s = Math.sin(a), c = Math.cos(a); q.m[3] = (q.m[3] + k + 8) % 8; for (const o of C) { const x = o.m[1] - q.m[1], z = o.m[2] - q.m[2]; o.m[1] = q.m[1] + x * c + z * s; o.m[2] = q.m[2] + z * c - x * s; o.m[3] = (o.m[3] + k + 8) % 8; } this._dentro(q); if (!this.valido(q) && !this._vicino(q, 1.6)) { this._torna(F); emit('mobile-no'); q.trema = .35; return; }
    this._ricorda('s', q, () => this._torna(F)); this._assesta(); this._esito(); q.su = q.d.t === 'r' ? 0 : .14; q.vy = 0; q.gi = k * OTT; emit('mobile-gira'); this.dopo();
  }
  /** frecce e croce del gamepad: un passo di griglia nel verso in cui si guarda */
  freccia(dir) {
    const q = this.sel; if (!q || this.mano) return false; const F = this.passi || this._foto([q, ...this.carico(q)]);
    if (q.d.t === 'w') { const s = dir === 'ArrowRight' ? 1 : dir === 'ArrowLeft' ? -1 : 0; if (!s) return true; const w = this.st.pareti[q.p], l = w.l / 2 - q.d.w / 2 - .02, u = clamp(q.u + s * MEZZA, -l, l); if (Math.abs(u - q.u) < .001) return true; this._muro(q, q.p, u); this._esito(); }
    else { const n = Math.round(this.g / 90), s = Math.round(Math.sin(n * Math.PI / 2)), c = Math.round(Math.cos(n * Math.PI / 2)), [a, b] = { ArrowUp: [-s, -c], ArrowDown: [s, c], ArrowRight: [c, -s], ArrowLeft: [-c, s] }[dir], g = q.d.t === 's' ? MEZZA : CELLA; if (!this._a(q, q.m[1] + a * g, q.m[2] + b * g, this.carico(q))) return true; } this.passi = F; this.dopo(); return true;
  }
  // ---- vista e fotogramma --------------------------------------------------------------------------------
  /** la stanza intera nello spazio che il pannello lascia libero */
  regia(dt, look) {
    const { occ } = this.V, { w, d } = this.st, b = document.querySelector('.scr.lato .sheet')?.getBoundingClientRect(), W = innerWidth, H = innerHeight, basso = b && b.width > W * .9, fx = b && !basso ? 1 - (W - b.left) / W : 1, fy = basso ? b.top / H : 1, asp = W / H; if (look[0]) this.g1 = null; if (this.g1 != null) this.g += wrap((this.g1 - this.g) * RAD) / RAD * (1 - Math.exp(-7 * dt)); this.g -= look[0] / RAD; this.a = clamp(this.a + look[1] / RAD, 26, 80); this.z = clamp(this.z + look[2] * .055, .34, 1.15);
    const s = Math.abs(Math.sin(this.g * RAD)), c = Math.abs(Math.cos(this.g * RAD)), L = w * c + d * s, P = w * s + d * c, sa = Math.sin(this.a * RAD), ca = Math.cos(this.a * RAD), D = Math.max((L + .9) / (2 * TAN * asp * fx) + P / 2 * ca, (P * sa + 1.5 * ca + 1.0) / (2 * TAN * fy) + P * .32 * ca) * this.z; this.dist = this.dist === null ? D : damp(this.dist, D, 6, dt);
    const q = this.sel, k = clamp((.92 - this.z) / .4), tx = q ? this._centro(q)[0] - CX : 0, tz = q ? this._centro(q)[2] - CZ : 0; this.c[0] = damp(this.c[0], tx * k, 4, dt); this.c[1] = damp(this.c[1], tz * k, 4, dt); const S = this.sc; S[0] = b && !basso ? (1 - fx) / 2 : 0; S[1] = basso ? (1 - fy) / 2 - .012 : 0; occ.scarto = [S[0], S[1]]; occ.gira({ c: [CX + this.c[0], .42, CZ + this.c[1]], giro: this.g, alto: this.a, dist: this.dist / (asp < .8 ? 1.25 : 1), fov: 34 });
  }
  passo(dt) {
    this.t += dt; const { st } = this, q = this.sel, U_ = this.orma.material.uniforms; st.griglia = damp(st.griglia || 0, this.fuori ? 0 : .30, 6, dt);
    for (const p of st.pezzi) { if (p.p >= 0) continue; const meta = this.mano && (p === this.mano.q || this.mano.C.includes(p)) && p.d.t !== 'r' ? .16 : 0; let y = p.su || 0; if (y === meta && !p.gi && !p.trema) continue; if (meta) y = damp(y, meta, 16, dt); else { p.vy = (p.vy || 0) - 13 * dt; y += p.vy * dt; if (y <= 0) { y = 0; if (p.vy < -1.6 && p === q) { const [x, , z] = this._centro(p); this.V.fx.polvere(x, p.y, z, 5, .26); } p.vy = 0; } } if (Math.abs(y - meta) < .002) y = meta; p.su = y; if (p.gi) p.gi = Math.abs(p.gi) < .01 ? 0 : p.gi * Math.exp(-16 * dt); if (p.trema) p.trema = Math.max(0, p.trema - dt); st.posa(p); if (p.gi || p.trema) { const R = new T.Matrix4().makeRotationY(-(p.gi || 0) + Math.sin(this.t * 60) * (p.trema || 0) * .12), c = [CX + p.m[1], 0, CZ + p.m[2]], A = new T.Matrix4().makeTranslation(...c), B = new T.Matrix4().makeTranslation(-c[0], 0, -c[2]); p.o.matrix.premultiply(B).premultiply(R).premultiply(A); p.o.matrixWorld.copy(p.o.matrix); } }
    if (st.matSel) { const p = .5 + .5 * Math.sin(this.t * 4.2); st.matSel.uniforms.uOgg.value.set(...(this.ok ? [.55, .96, 1, .10 + .10 * p] : [1, .16, .26, .52])); }
    const v = !!q && !this.fuori && q.d.t !== 'w'; this.orma.visible = v; if (v) { U_.uL.value.set(q.d.w, q.d.d, 0, 0); U_.uC.value.set(...(this.ok ? [.42, .93, 1, .92] : [1, .30, .36, .95])); U_.uTx.value = this.t; this.orma.matrix.makeRotationY(q.m[3] * OTT).setPosition(CX + q.m[1], q.y + .012, CZ + q.m[2]); this.orma.matrixWorld.copy(this.orma.matrix); }
  }
  /** chiude il cantiere; torna quanti pezzi erano solo in prova */
  fine() { this.dopo = () => { }; this._chiudi(); const n = this.scarta(); this._spegni(); for (const p of this.st.pezzi) if (p.su || p.gi) { p.su = p.gi = 0; this.st.posa(p); } this.st.griglia = 0; this.orma.removeFromParent(); this.orma.geometry.dispose(); this.orma.material.dispose(); this.tela.style.cursor = ''; if (this.cose) segna('arreda'); return n; }
}
