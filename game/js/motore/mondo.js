// Il Rift in 3D: terreno a pezzi, acqua, bosco a istanze con livelli di dettaglio. Qui non c'è logica di gioco.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { apri, strati, tingi, immagine, tela } from './pacco.js';
import { materia } from './materia.js';
import { matAcqua, creaCielo, orizzonte, UA } from './acqua.js';
export const CHIOME = [[0x1f7468, 0x46b483, 0xb0f0b2], [0x2c8a78, 0x63cfa0, 0xc9f7c4], [0x4d3fa6, 0x8c6fe0, 0xd6bcff], [0xa5488f, 0xec8ac2, 0xffd3e6], [0x1f74a6, 0x4bb7d2, 0xbdf6f0], [0xc07a34, 0xf2b552, 0xffe8a4]];
export const PINI = [[0x1d566a, 0x32958a, 0x97e4be], [0x40378f, 0x6a62c4, 0xb9b2ff]];
export const FIORI = [[0xfff4fb, 0xffd95e], [0xffa9d6, 0xfff0a0], [0xb79bff, 0x4a2f9e], [0x8ff0ff, 0x2f6fd0]];
const V3 = T.Vector3, SFERA = new T.Sphere(), FR = new T.Frustum(), MM = new T.Matrix4();
export const LATO = 140;
export class Mondo {
  constructor(R, base) { this.R = R; this.base = base; this.pk = {}; this.gruppi = []; this.luci = []; this.oggetti = []; this.posti = {}; }
  async carica(avanza = () => { }) {
    const b = this.base; let n = 0; const p = q => q.then(x => (avanza(++n / 9), x)); const [mat, terra, verde, semina, mappe, rumo, casa, luoghi, altri] = await Promise.all([p(strati(b, 16, this.R.q.mat < 1)), p(apri(b + 'terra.bin')), p(apri(b + 'verde.bin')), p(apri(b + 'semina.bin')), p(immagine(b + 'mappe.webp')), p(tela(b + 'acqua.webp', { rip: true })), p(apri(b + 'case.bin')), p(fetch(b + 'luoghi.json').then(r => r.json())), p(Promise.all((this.extra || []).map(x => apri(b + x + '.bin'))))]);
    U.uMat.value = mat; UA.uRumo.value = rumo; this.pk = { terra, verde, semina, casa }; (this.extra || []).forEach((x, i) => this.pk[x] = altri[i]); this._suolo(mappe); this._letto(terra); this._terra(terra); this._acqua(terra); this._semina(semina, verde); this._edifici(luoghi, casa); this.lampade(); this.cielo = creaCielo(); this.R.scena.add(this.cielo); return this;
  }
  /** quattro mappe grigie in una texture a quattro canali */
  _suolo(im) {
    const n = im.width, c = document.createElement('canvas'); c.width = n; c.height = n * 4; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, n, n * 4).data, o = new Uint8Array(n * n * 4); for (let k = 0; k < 4; k++) for (let i = 0; i < n * n; i++) o[i * 4 + k] = d[(k * n * n + i) * 4]; c.width = 1; const t = new T.DataTexture(o, n, n, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uSuolo.value = t; U.uMappa.value.set(-LATO / 2, -LATO / 2, 1 / LATO, 1 / LATO); if (!U.uLamp.value) { const l = new T.DataTexture(new Uint8Array([0, 0, 0, 40]), 1, 1); l.needsUpdate = true; U.uLamp.value = l; }
  }
  _letto(t) { // profondità del lago, per colore e schiuma
    const a = t.dati('letto'), lv = t.dati('livelli'), n = a.dim[0], o = new Uint16Array(n * n); this.letto = a; this.livelli = lv; this.n = n; for (let i = 0; i < n * n; i++) o[i] = T.DataUtils.toHalfFloat(lv[i] ? 2 : a[i] / 1000); const x = new T.DataTexture(o, n, n, T.RedFormat, T.HalfFloatType); x.magFilter = x.minFilter = T.LinearFilter; x.needsUpdate = true; UA.uLetto.value = x;
  }
  _pezzo(g, m, op) { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.matrix.copy(g.userData.Q); o.matrixWorld.copy(o.matrix); o.userData.c = new V3(...g.userData.o); o.userData.r = g.userData.r; return this.R.metti(o, op); }
  _terra(t) { const m = materia({ SUOLO: 1 }), mr = materia({ SUOLO: 1, RIFL: 1 }); this.zolle = t.nomi.filter(x => /^t\d\d$/.test(x)).map(x => { const o = this._pezzo(t.geo(x), m, {}); o.userData.matR = mr; return o; }); }
  _acqua(t) { const A = this.R.acque, f = (n, tipo, y = 0) => { const g = t.geo(n), o = new T.Mesh(g, matAcqua(tipo)); o.matrixAutoUpdate = false; o.matrix.copy(g.userData.Q); o.matrix.elements[13] += y; o.matrixWorld.copy(o.matrix); o.frustumCulled = false; A.add(o); return o; }; this.lago = f('lago', 'lago'); this.fiume = f('fiume', 'fiume'); this.cascate = [f('cascata1', 'cascata'), f('cascata2', 'cascata')]; this.quotaLago(1.0); }
  quotaLago(y) { this.yLago = y; const g = this.lago.geometry.userData.Q.elements[13]; this.lago.matrix.elements[13] = g + y; this.lago.matrixWorld.copy(this.lago.matrix); U.uLago.value.x = y; }
  _semina(s, v) {
    const q = new T.Quaternion(), Y = new V3(0, 1, 0), S = new V3(), P = new V3(); for (const nome of s.nomi) {
      const n = nome.slice(2), a = s.dati(nome), k = a.dim[1], per = new Map(); for (let i = 0; i < a.dim[0]; i++) { const t = a[i * k + 5] | 0; if (!per.has(t)) per.set(t, []); per.get(t).push(i); }
      for (const [t, ids] of per) { const M = []; for (const i of ids) { const o = i * k; M.push({ p: new V3(a[o], a[o + 1], a[o + 2]), m: new T.Matrix4().compose(P.set(a[o], a[o + 1], a[o + 2]), q.setFromAxisAngle(Y, a[o + 3] * Math.PI / 180), S.setScalar(a[o + 4])), s: a[o + 4] }); } this.gruppo(v, n, M, t); }
    }
  }
  /** edifici e arredi da luoghi.json: stesso modello e stessi colori = un solo gruppo */
  _edifici(J, pk) {
    const per = new Map(), q = new T.Quaternion(), Y = new V3(0, 1, 0), P = new V3(), S = new V3(); for (const o of J.oggetti) { o.c = o.c?.map(x => parseInt(x, 16)); if (o.id) this.posti[o.id] = o; this.oggetti.push(o); const k = o.m + '|' + (o.c || ''); if (!per.has(k)) per.set(k, []); per.get(k).push(o); }
    for (const L of per.values()) { const n = L[0].m, M = L.map(o => ({ p: new V3(...o.p), m: new T.Matrix4().compose(P.set(...o.p), q.setFromAxisAngle(Y, o.r * Math.PI / 180), S.setScalar(o.k || 1)), s: o.k || 1, o })), picc = pk.j[n].r < 2.2; const G = this.gruppo(pk, n, M, 0, { cols: L[0].c, d: picc ? [16, 1e9] : [34, 1e9], max: picc ? 70 : 1e9, nome: L[0].id }); for (const o of L) o.g = G; }
  }
  /** colora di nuovo un edificio (per esempio la casa del giocatore) */
  ricolora(id, cols) { const o = this.posti[id], G = o?.g; if (!G) return; G.l.forEach((m, l) => { const g = tingi(this.pk.casa.geo(o.m, l), cols), k = conTinta(g, G.M.length); m.geometry = k; const e = this.R.gemelle.get(m); if (e) e.geometry = k; }); o.c = cols; }
  /** mappa delle luci notturne vista dall'alto: colore (radice) e quota di ogni pozza di luce */
  lampade(extra = []) {
    const n = 512, F = new Float32Array(n * n * 4), li = this.pk.casa.dati('luci'), nomi = li.info.nomi, W = li.dim[1], tutte = [...extra]; const per = {}; for (let i = 0; i < li.dim[0]; i++) (per[nomi[li[i * W]]] ||= []).push(Array.from(li.subarray(i * W + 1, i * W + W)));
    for (const o of this.oggetti) for (const [x, y, z, r, a, b, c, f] of per[o.m] || []) { const g = o.r * Math.PI / 180, s = Math.sin(g), k = Math.cos(g), e = o.k || 1; tutte.push([o.p[0] + (x * k + z * s) * e, o.p[1] + y * e, o.p[2] + (z * k - x * s) * e, r * Math.max(1, e * .9), a, b, c, f]); } this.luci = tutte;
    for (const [x, y, z, r, a, b, c, f] of tutte) { const px = LATO / n, u0 = Math.max(0, Math.floor((x - r + LATO / 2) / px)), u1 = Math.min(n - 1, Math.ceil((x + r + LATO / 2) / px)), v0 = Math.max(0, Math.floor((z - r + LATO / 2) / px)), v1 = Math.min(n - 1, Math.ceil((z + r + LATO / 2) / px)); const su = this.suolo(x, z), base = su > 50 ? y - 1.5 : Math.min(y, Math.max(su, this.yLago ?? 1) + 1.2) - .6; for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const dx = (u + .5) * px - LATO / 2 - x, dz = (v + .5) * px - LATO / 2 - z, q = (dx * dx + dz * dz) / (r * r); if (q >= 1) continue; const w = (1 - q) * (1 - q) * f, i = (v * n + u) * 4; F[i] += a * w; F[i + 1] += b * w; F[i + 2] += c * w; F[i + 3] = Math.max(F[i + 3], 0) + base * w; } }
    const D = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { let w = 0; const j = i * 4; for (let k = 0; k < 3; k++) D[j + k] = Math.min(255, Math.sqrt(F[j + k] / 7) * 255); w = Math.max(F[j], F[j + 1], F[j + 2]); D[j + 3] = Math.max(0, Math.min(255, ((w > .001 ? F[j + 3] / w : 2) + 4) / 24 * 255)); }
    // la quota si allarga oltre il bordo della pozza, per non lasciare aloni
    const t = new T.DataTexture(D, n, n, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; U.uLamp.value?.dispose?.(); U.uLamp.value = t;
  }
  /** gruppo di istanze uguali: i pezzi visibili vengono scelti di continuo in base alla telecamera */
  gruppo(pk, n, M, t = 0, op = {}) {
    const tinta = op.cols || (/^alber|^cesp/.test(n) ? CHIOME[t] : /^abete/.test(n) ? PINI[t] : /^fiore/.test(n) ? FIORI[t] : null), L = pk.lod(n), pic = /^(fiore|ciuffo|fungo)/.test(n), G = { n, M, l: [], pic, max: op.max || (pic ? 34 : 1e9), d: op.d || (/^alber|^abete/.test(n) ? [27, 50] : [20, 1e9]) };
    for (let l = 0; l < L; l++) { let g = pk.geo(n, l); if (tinta) g = tingi(g, tinta); const Q = g.userData.Q, m = new T.InstancedMesh(g, materia({ IST: 1, VENTO: 1 }), M.length); m.geometry = conTinta(g, M.length); m.count = 0; m.userData.Q = Q; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.matrixAutoUpdate = false; this.R.metti(m, { om: !/^ciuffo/.test(n) && l < 2, rif: !pic }); G.l.push(m); }
    G.r = pk.geo(n).userData.r * 1.25 + .3; this.gruppi.push(G); return G;
  }
  /** sceglie cosa disegnare: cono visivo (con il mondo curvo), distanza, livello di dettaglio */
  scegli(cam, fuoco) {
    const c = cam.position, K = U.uCur.value, D = U.uCurD.value, R = this.R.q; cam.updateMatrixWorld(); FR.setFromProjectionMatrix(MM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const lon = R.lontano; orizzonte(cam);
    const vis = (p, r, mar) => { const d = Math.max((p.x - K.x) * D.x + (p.z - K.y) * D.y - K.w, 0); SFERA.center.set(p.x, p.y - d * d * K.z, p.z); SFERA.radius = r + mar; return FR.intersectsSphere(SFERA); }, om = this.R.q.raggio + 3;
    for (const z of this.zolle) { const p = z.userData.c, v = vis(p, z.userData.r, 0); z.visible = true; z.userData.fuori = !v; z.visible = v || Math.hypot(p.x - fuoco.x, p.z - fuoco.z) < z.userData.r + om * .6; }
    for (const G of this.gruppi) { const cnt = G.l.map(() => 0); for (const i of G.M) { const dx = i.p.x - c.x, dz = i.p.z - c.z, d = Math.hypot(dx, i.p.y - c.y, dz); if (d > (G.pic ? G.max * (.6 + .4 * R.verde) : Math.min(G.max, lon * 1.25 + G.r))) continue; if (!vis(i.p, G.r * i.s, G.pic ? .2 : 5)) continue; let l = d - G.r * .5 < G.d[0] * (.7 + .3 * R.verde) ? 0 : d < G.d[1] ? 1 : 2; l = Math.min(l, G.l.length - 1); const m = G.l[l]; MM.multiplyMatrices(i.m, m.userData.Q).toArray(m.instanceMatrix.array, cnt[l]++ * 16); } G.l.forEach((m, l) => { m.count = cnt[l]; m.visible = cnt[l] > 0; if (cnt[l]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[l] * 16); m.instanceMatrix.needsUpdate = true; } }); }
  }
  /** quota del suolo (senza ponti e scale: quelli li aggiunge la fisica) */
  suolo(x, z) { const n = this.n, u = Math.floor((x + LATO / 2) * 4), v = Math.floor((z + LATO / 2) * 4); if (u < 0 || v < 0 || u >= n || v >= n) return 99; const l = this.livelli[v * n + u]; return l ? [0, 2, 4.6, 7.2, 9.8, 15.5][l] : this.letto[v * n + u] / 1000; }
}
const UNO = new Map();
/** ogni istanza porta una tinta: per ora bianca, condivisa */
function conTinta(g, n) { const o = new T.BufferGeometry(); for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.userData = g.userData; let w = UNO.get(n); if (!w) { w = new T.InstancedBufferAttribute(new Uint8Array(n * 4).fill(255), 4, true); UNO.set(n, w); } o.setAttribute('aTinta', w); return o; }
