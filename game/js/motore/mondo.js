// Il Rift in 3D: terreno a pezzi, acqua, bosco a istanze con livelli di dettaglio. Qui non c'è logica di gioco.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { apri, strati, tingi, immagine, tela } from './pacco.js';
import { materia, materiaOmbra } from './materia.js';
import { matAcqua, creaCielo, creaZampilli, orizzonte, UA } from './acqua.js';
import { materiaVetro, creaOlogrammi } from './neon.js';
import { Sfera } from './occhi.js';
import { Citta } from './citta.js';
export const CHIOME = [[0x4a2fa0, 0x9c62e4, 0xe6b8ff], [0x5c2a9c, 0xc05fdc, 0xffb4f2], [0x33309c, 0x6a68ea, 0xb4c4ff], [0x7a2c94, 0xe066c4, 0xffc6ee], [0x14486e, 0x2e9aa8, 0x92f6e8], [0x6a3a86, 0xd87a9a, 0xffd0b0]];
export const PINI = [[0x121b44, 0x245a72, 0x58a8a0], [0x1c1650, 0x3f3590, 0x8478d8]];
export const FIORI = [[0xe9dcff, 0xffd95e], [0xff7ad8, 0xfff0a0], [0xa27cff, 0x4a2f9e], [0x5fe6ff, 0x2f6fd0]];
const V3 = T.Vector3, SFERA = new T.Sphere(), FR = new T.Frustum(), MM = new T.Matrix4();
export const LATO = 140;
const p2 = (x, z, dx, dz, f, l) => [x + dx * l + dz * f, z + dz * l - dx * f], DIR = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]);
export class Mondo {
  constructor(R, base) { this.R = R; this.base = base; this.pk = {}; this.gruppi = []; this.luci = []; this.oggetti = []; this.posti = {}; }
  async carica(avanza = () => { }) {
    const b = this.base; let n = 0; const p = q => q.then(x => (avanza(++n / 11), x)); const [mat, terra, verde, semina, mappe, vie, rumo, casa, luoghi, citta, altri] = await Promise.all([p(strati(b, 17, this.R.q.mat < 1)), p(apri(b + 'terra.txt')), p(apri(b + 'verde.txt')), p(apri(b + 'semina.txt')), p(immagine(b + 'mappe.webp')), p(immagine(b + 'vie.webp')), p(tela(b + 'acqua.webp', { rip: true })), p(apri(b + 'case.txt')), p(fetch(b + 'luoghi.json').then(r => r.json())), p(apri(b + 'citta.txt')), p(Promise.all((this.extra || []).map(x => apri(b + x + '.txt'))))]);
    U.uMat.value = mat; UA.uRumo.value = rumo; this.pk = { terra, verde, semina, casa }; (this.extra || []).forEach((x, i) => this.pk[x] = altri[i]); this._suolo(mappe, vie); this._letto(terra); this._terra(terra); this._acqua(terra); this._semina(semina, verde); this._edifici(luoghi, casa); this.R.acque.add(this.zampilli = creaZampilli(this.posti.fontana)); if (casa.ha('occhi')) this.sfera = new Sfera(this.R, casa, this.posti.fontana.p); this.lampade(); this.citta = new Citta(this.R, citta); this.cielo = creaCielo(); this.R.scena.add(this.cielo); this.R.rifl.add(creaCielo()); /* anche allo specchio: pianeta e torri nell'acqua e sulle lastre */ return this;
  }
  /** ombra ambientale e chiazze (una colonna di due mappe grigie), distanza e tipo dei sentieri (senza perdita): quattro canali di una texture */
  _suolo(im, vie) {
    const n = im.width, c = document.createElement('canvas'); c.width = n; c.height = n * 3; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); g.drawImage(vie, 0, n * 2); const d = g.getImageData(0, 0, n, n * 3).data, o = new Uint8Array(n * n * 4), z = n * n * 4; for (let i = 0; i < z; i += 4) { o[i] = d[i]; o[i + 1] = d[z + i]; o[i + 2] = d[2 * z + i]; o[i + 3] = d[2 * z + i + 1]; } c.width = 1; const t = new T.DataTexture(o, n, n, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uSuolo.value = t; this.vie = o; this.nv = n; U.uMappa.value.set(-LATO / 2, -LATO / 2, 1 / LATO, 1 / LATO); if (!U.uLamp.value) { const l = new T.DataTexture(new Uint8Array([0, 0, 0, 40]), 1, 1); l.needsUpdate = true; U.uLamp.value = l; }
  }
  /** c'è una strada a lastre lucide in quel punto? */
  _lastre(x, z) { const n = this.nv, u = Math.floor((x / LATO + .5) * n), v = Math.floor((z / LATO + .5) * n); if (u < 0 || v < 0 || u >= n || v >= n) return false; const i = (v * n + u) * 4; return this.vie[i + 2] > 140 && this.vie[i + 3] < 128; }
  /** quota delle lastre su cui si sta (o a due passi), null se intorno c'è solo prato: decide che cosa fa da specchio */
  lastre(x, z) { const y = this.suolo(x, z); for (const r of [0, 2, 4.5]) for (const [c, s] of DIR) { const a = x + c * r, b = z + s * r; if (this._lastre(a, b) && Math.abs(this.suolo(a, b) - y) < .1) return y; if (!r) break; } return null; }
  _letto(t) { // profondità del lago, per colore e schiuma
    const a = t.dati('letto'), lv = t.dati('livelli'), n = a.dim[0], o = new Uint16Array(n * n); this.letto = a; this.livelli = lv; this.n = n; for (let i = 0; i < n * n; i++) o[i] = T.DataUtils.toHalfFloat(lv[i] ? 2 : a[i] / 1000); const x = new T.DataTexture(o, n, n, T.RedFormat, T.HalfFloatType); x.magFilter = x.minFilter = T.LinearFilter; x.needsUpdate = true; UA.uLetto.value = x;
  }
  _pezzo(g, m, op) { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.matrix.copy(g.userData.Q); o.matrixWorld.copy(o.matrix); o.userData.c = new V3(...g.userData.o); o.userData.r = g.userData.r; return this.R.metti(o, op); }
  _terra(t) {
    const m = materia({ SUOLO: 1 }), mr = materia({ SUOLO: 1, RIFL: 1 }), mv = [materia({ SUOLO: 1, VELO: 1, FONDO: 1 }), materia({ SUOLO: 1, VELO: 1 })]; this.zolle = t.nomi.filter(x => /^t\d\d$/.test(x)).map(x => { const g = t.geo(x), [cx, , cz] = g.userData.o; let acq = 0; for (let v = -17; v <= 17; v += 2) for (let u = -17; u <= 17; u += 2) if (this._bagnato(cx + u, cz + v)) acq++; const o = this._pezzo(g, m, { om: false, matR: mr }); o.userData.gl = [g, t.geo(x, 1)]; o.userData.lv = 0; if (o.userData.spe) o.userData.spe.geometry = o.userData.gl[1]; o.userData.acq = acq > 4; o.renderOrder = 10; o.userData.veli = mv.map((k, i) => { const u = new T.Mesh(g, k); u.matrixAutoUpdate = false; u.matrixWorld = o.matrixWorld; u.frustumCulled = false; u.visible = false; u.renderOrder = 30 + i; this.R.acque.add(u); return u; }); return o; });
    // sipario: le pareti delle terrazze ridotte a rettangoli bastano a fare ombra
    const M = t.dati('muri'), S = t.dati('scale'), P = [], I = [], q = (x0, z0, a0, x1, z1, a1, b0, b1) => { const k = P.length / 3; P.push(x0, a0, z0, x1, a1, z1, x1, b1, z1, x0, b0, z0); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }; for (let i = 0; i < M.length; i += 6) { const [x0, z0, x1, z1, su, giu] = M.subarray(i, i + 6), l = Math.hypot(x1 - x0, z1 - z0) || 1; let nx = (z1 - z0) / l, nz = -(x1 - x0) / l; const lv = (x, z) => this.livelli[Math.min(this.n - 1, Math.max(0, Math.floor((z + LATO / 2) * 4))) * this.n + Math.min(this.n - 1, Math.max(0, Math.floor((x + LATO / 2) * 4)))], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (lv(cx + nx * .4, cz + nz * .4) < lv(cx - nx * .4, cz - nz * .4)) { nx = -nx; nz = -nz; } const d = .07; q(x0 + nx * d, z0 + nz * d, su - .05, x1 + nx * d, z1 + nz * d, su - .05, giu - .6, giu - .6); }
    for (let i = 0; i < S.length; i += 5) { const [x, z, g, w, k] = S.subarray(i, i + 5), a = g * Math.PI / 180, dx = Math.sin(a), dz = Math.cos(a), h = [0, 2, 4.6, 7.2, 9.8, 15.5][k]; for (const s of [-1, 1]) { const f = s * (w / 2 + .21), p = l => [x + dx * l + dz * f, z + dz * l - dx * f], A = p(-.5), B = p(0), C = p(5.3); q(...A, h + .22, ...B, h + .22, h - 1, h - 1); q(...B, h + .22, ...C, h - 2.4, h - 2.8, h - 2.8); } const A = p2(x, z, dx, dz, -w / 2, 0), B = p2(x, z, dx, dz, w / 2, 0), C = p2(x, z, dx, dz, w / 2, 5), D = p2(x, z, dx, dz, -w / 2, 5), n = P.length / 3; P.push(A[0], h - .18, A[1], B[0], h - .18, B[1], C[0], h - 2.78, C[1], D[0], h - 2.78, D[1]); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const o = this.sipario = new T.Mesh(g, materiaOmbra({})); o.frustumCulled = false; o.matrixAutoUpdate = false; this.R.ombre.add(o);
  }
  /** c'è acqua (lago o fiume) in quel punto? */
  _bagnato(x, z) { const n = this.n, u = Math.floor((x + LATO / 2) * 4), v = Math.floor((z + LATO / 2) * 4); if (u < 0 || v < 0 || u >= n || v >= n) return false; const i = v * n + u; return !this.livelli[i] && this.letto[i] < 1250; }
  _acqua(t) { const A = this.R.acque, f = (n, tipo, y = 0) => { const g = t.geo(n), o = new T.Mesh(g, matAcqua(tipo)); o.matrixAutoUpdate = false; o.matrix.copy(g.userData.Q); o.matrix.elements[13] += y; o.matrixWorld.copy(o.matrix); o.frustumCulled = false; A.add(o); return o; }; this.lago = f('lago', 'lago'); this.fiume = f('fiume', 'fiume'); this.cascate = [f('cascata1', 'cascata'), f('cascata2', 'cascata')]; this.specchi = []; for (let z = -8; z < 74; z += 4) for (let x = -72; x < 74; x += 4) if (this._bagnato(x, z) || z > 69) this.specchi.push(new V3(x, 0, z)); this.quotaLago(1.0); }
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
    for (const L of per.values()) { const n = L[0].m, M = L.map(o => ({ p: new V3(...o.p), m: new T.Matrix4().compose(P.set(...o.p), q.setFromAxisAngle(Y, o.r * Math.PI / 180), S.setScalar(o.k || 1)), s: o.k || 1, o })), picc = pk.j[n].r < 2.2; const G = this.gruppo(pk, n, M, 0, { cols: L[0].c, d: picc ? [12, 26] : [21, 46], max: picc ? 60 : 1e9, nome: L[0].id }); for (const o of L) o.g = G; }
    this._ologrammi();
  }
  /** gli ologrammi di tutto il Rift, riuniti a zone; si rifanno solo quando una casa cambia modello */
  _ologrammi() {
    for (const m of this.olo || []) { m.removeFromParent(); m.geometry.dispose(); } this.olo = []; const pk = this.pk.casa; if (!pk.ha('olo')) return; const tab = pk.dati('olo').info.tab, L = [];
    for (const o of this.oggetti) for (const [n, x, y, z, e = 1, dr = 0] of tab[o.m] || []) { const g = o.r * Math.PI / 180, s = Math.sin(g), c = Math.cos(g), k = o.k || 1; L.push({ n: 'olo_' + n, p: [o.p[0] + (x * c + z * s) * k, o.p[1] + y * k, o.p[2] + (z * c - x * s) * k], k: e * k, r: o.r + dr, f: Math.abs(Math.sin(o.p[0] * 12.9 + o.p[2] * 78.2 + x * 3.1)) }); }
    this.olo = creaOlogrammi(pk, L); for (const m of this.olo) this.R.acque.add(m);
  }
  /** colora di nuovo un edificio (per esempio la casa del giocatore) */
  ricolora(id, cols) { const o = this.posti[id], G = o?.g; if (!G) return; for (const m of [...G.l, ...(G.b || []), G.s]) if (m) { m.geometry = conTinta(tingi(this.pk.casa.geo(o.m, m.geometry.userData.l), cols), G.M.length); if (G.b?.includes(m)) m.geometry.setAttribute('aTinta', G.v); } if (G.vt) { G.vt.geometry = conTinta(tingi(this.pk.casa.geo(o.m + '_v'), cols), G.M.length); G.vt.geometry.setAttribute('aTinta', G.va); } o.c = cols; }
  /** un altro modello al posto dello stesso edificio (la casa si sceglie all'inizio): stesso punto, stesso verso; i modelli già visti restano pronti */
  cambia(id, m, cols) {
    const o = this.posti[id], A = o?.g; if (!A) return; if (o.m !== m) {
      const st = o.scorte ||= new Map(); A.sedi = [...A.l, A.o, A.s, A.vt, ...(A.b || [])].filter(Boolean).map(x => [x, x.parent]); for (const [x] of A.sedi) x.removeFromParent(); this.gruppi.splice(this.gruppi.indexOf(A), 1); st.set(o.m, A); o.m = m;
      const N = st.get(m); if (N) { for (const [x, p] of N.sedi) p.add(x); this.gruppi.push(N); o.g = N; } else o.g = this.gruppo(this.pk.casa, m, A.M, 0, { cols, d: A.d, max: A.max }); this.lampade(); this._ologrammi();
    } this.ricolora(id, cols);
  }
  /** l'edificio con la scala di un momento: serve a farlo spuntare con un piccolo rimbalzo */
  spunta(id, l, h) { const o = this.posti[id], a = o.r * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), k = o.k || 1; for (const i of o.g.M) if (i.o === o) i.m.set(c * k * l, 0, s * k * l, o.p[0], 0, k * h, 0, o.p[1], -s * k * l, 0, c * k * l, o.p[2], 0, 0, 0, 1); }
  /** mappa delle luci notturne vista dall'alto: colore (radice) e quota di ogni pozza di luce */
  lampade(extra = []) {
    const n = 512, F = new Float32Array(n * n * 4), li = this.pk.casa.dati('luci'), nomi = li.info.nomi, W = li.dim[1], tutte = [...extra]; const per = {}; for (let i = 0; i < li.dim[0]; i++) (per[nomi[li[i * W]]] ||= []).push(Array.from(li.subarray(i * W + 1, i * W + W)));
    for (const o of this.oggetti) for (const [x, y, z, r, a, b, c, f] of per[o.m] || []) { const g = o.r * Math.PI / 180, s = Math.sin(g), k = Math.cos(g), e = o.k || 1; tutte.push([o.p[0] + (x * k + z * s) * e, o.p[1] + y * e, o.p[2] + (z * k - x * s) * e, r * Math.max(1, e * .9), a, b, c, f]); } this.luci = tutte;
    for (const [x, y, z, r, a, b, c, f] of tutte) { const px = LATO / n, u0 = Math.max(0, Math.floor((x - r + LATO / 2) / px)), u1 = Math.min(n - 1, Math.ceil((x + r + LATO / 2) / px)), v0 = Math.max(0, Math.floor((z - r + LATO / 2) / px)), v1 = Math.min(n - 1, Math.ceil((z + r + LATO / 2) / px)); const su = this.suolo(x, z), base = su > 50 ? y - 1.5 : Math.min(y, Math.max(su, this.yLago ?? 1) + 1.2) - .6; for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const dx = (u + .5) * px - LATO / 2 - x, dz = (v + .5) * px - LATO / 2 - z, q = (dx * dx + dz * dz) / (r * r); if (q >= 1) continue; const w = (1 - q) * (1 - q) * f, i = (v * n + u) * 4; F[i] += a * w; F[i + 1] += b * w; F[i + 2] += c * w; F[i + 3] = Math.max(F[i + 3], 0) + base * w; } }
    const D = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { let w = 0; const j = i * 4; for (let k = 0; k < 3; k++) D[j + k] = Math.min(255, Math.sqrt(F[j + k] / 7) * 255); w = Math.max(F[j], F[j + 1], F[j + 2]); D[j + 3] = Math.max(0, Math.min(255, ((w > .001 ? F[j + 3] / w : 2) + 4) / 24 * 255)); }
    // la quota si allarga oltre il bordo della pozza, per non lasciare aloni
    const t = new T.DataTexture(D, n, n, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; U.uLamp.value?.dispose?.(); U.uLamp.value = t;
  }
  /** gruppo di istanze uguali: i pezzi visibili vengono scelti di continuo in base alla telecamera. L'ultimo livello (om) è una sagoma per le ombre */
  gruppo(pk, n, M, t = 0, op = {}) {
    const tinta = op.cols || (/^alber|^cesp/.test(n) ? CHIOME[t] : /^abete/.test(n) ? PINI[t] : /^fiore/.test(n) ? FIORI[t] : null), io = pk.j[n].om || 0, L = io || 1, pic = /^(fiore|ciuffo|fungo)/.test(n), alb = /^alber|^abete/.test(n), G = { n, M, tinta, l: [], pic, max: op.max || (pic ? 32 : 1e9), d: op.d || (alb ? [15, 30] : /^fiore|^fungo/.test(n) ? [9, 17] : [12, 26]), alto: 0 }, geo = l => { let g = pk.geo(n, l); if (tinta) g = tingi(g, tinta); return conTinta(g, M.length); }, v = { IST: 1, VENTO: 1 };
    const fai = (l, mat, dove, k = M.length) => { const g = geo(l), m = new T.InstancedMesh(g, mat, k); m.count = 0; m.visible = false; m.userData.Q = g.userData.Q; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.matrixAutoUpdate = false; m.frustumCulled = false; dove.add(m); return m; };
    for (let l = 0; l < L; l++) G.l.push(fai(l, materia(v), this.R.scena)); if (!/^ciuffo/.test(n)) G.o = fai(io, materiaOmbra(op.d ? { ...v, RETRO: 1 } : v), this.R.ombre); const h = pk.geo(n).userData.h, r = pk.geo(n).userData.r; for (const i of M) { i.a = false; if (!pic) for (const [c, s] of DIR) for (const q of [2.5, 6, 10]) if (!i.a && this._bagnato(i.p.x + c * (q + r * .4), i.p.z + s * (q + r * .4))) i.a = true; i.las = !pic && [0, 1.5, 4, 8].some(q => DIR.some(([c, s]) => this._lastre(i.p.x + c * q, i.p.z + s * q))); } if (M.some(i => i.a || i.las)) G.s = fai(r > 3 && !alb ? io : L - 1, materia(v), this.R.rifl);
    if (h[4] > 1.15 && !pic) { G.alto = h[4]; G.largo = /^portico/.test(n); G.lar = G.largo ? 3.3 : alb ? Math.min(1.75, r * .62) : Math.min(h[3], h[5], -h[0], -h[2]) * .95; G.fino = G.lar < .5 || /^(ponte|isola)/.test(n); const k = Math.min(8, M.length), lb = Math.min(1, L - 1); G.b = [1, 0].map(f => fai(lb, materia({ ...v, VELO: alb || G.lar < 1.7 ? 2 : 1, FONDO: f }), this.R.acque, k)); G.b[1].instanceMatrix = G.b[0].instanceMatrix; const a = G.v = new T.InstancedBufferAttribute(new Uint8Array(k * 4).fill(255), 4, true); a.setUsage(T.DynamicDrawUsage); G.b.forEach((m, i) => { m.renderOrder = 30 + i; m.geometry.setAttribute('aTinta', a); }); }
    if (pk.ha(n + '_v')) { let g = pk.geo(n + '_v'); if (tinta) g = tingi(g, tinta); const m = G.vt = new T.InstancedMesh(conTinta(g, M.length), materiaVetro(), M.length); G.va = new T.InstancedBufferAttribute(new Uint8Array(M.length * 4).fill(255), 4, true); G.va.setUsage(T.DynamicDrawUsage); m.geometry.setAttribute('aTinta', G.va); m.userData.Q = g.userData.Q; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 22; this.R.acque.add(m); }
    G.r = r * 1.25 + .3; this.gruppi.push(G); return G;
  }
  /** sceglie cosa disegnare: cono visivo (con il mondo curvo), distanza, livello di dettaglio; a parte, chi fa ombra e chi si specchia. occhio = testa di chi gioca: ciò che la copre si vela con dolcezza */
  piano = { y: null, lago: true, k: 1 };
  scegli(cam, fuoco, occhio = null, dt = .016) {
    const c = cam.position, K = U.uCur.value, D = U.uCurD.value, q = this.R.q, S = U.uSole.value; cam.updateMatrixWorld(); FR.setFromProjectionMatrix(MM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const lon = q.lontano, det = q.det * Math.min(1, .345 / Math.tan(cam.fov * Math.PI / 360)); orizzonte(cam); // campo largo: le cose sono più piccole a schermo, bastano modelli più leggeri
    const vis = (x, y, z, r) => { const d = Math.max((x - K.x) * D.x + (z - K.y) * D.y - K.w, 0); SFERA.center.set(x, y - d * d * K.z, z); SFERA.radius = r; return FR.intersectsSphere(SFERA); };
    // assi della luce: fa ombra solo chi cade nella mappa
    const su = Math.abs(S.y) > .97, l1 = Math.hypot(su ? S.y : S.z, su ? S.x : S.x) || 1, ax = su ? S.y / l1 * -1 : S.z / l1, ay = su ? S.x / l1 : 0, az = su ? 0 : -S.x / l1, bx = S.y * az - S.z * ay, by = S.z * ax - S.x * az, bz = S.x * ay - S.y * ax, Ro = q.raggio;
    const ombra = (x, y, z, r) => { x -= fuoco.x; y -= fuoco.y; z -= fuoco.z; return Math.abs(x * ax + y * ay + z * az) < Ro + r && Math.abs(x * bx + y * by + z * bz) < Ro + r; };
    let sp = false; if (this.R.rR) for (const p of this.specchi) if (vis(p.x, this.yLago, p.z, 2.6) && Math.hypot(p.x - c.x, p.z - c.z) < 70) { sp = true; break; } this.lagoVisto = sp; const Z = this.piano, lg = sp && Z.lago, pv = !!this.R.rR && Z.y !== null && !Z.lago, yS = lg ? this.yLago : Z.y; // il lago oppure le lastre su cui si cammina
    // chi copre chi gioca? 1 = si apre (foro o velo), 2 = svanisce intero: la telecamera ci è dentro o addosso, oppure è in corso un dialogo
    let cop = false; const si = this.scena ? 2 : 1, ex = occhio ? occhio.x - c.x : 0, ey = occhio ? occhio.y - c.y : 0, ez = occhio ? occhio.z - c.z : 0, e2 = ex * ex + ez * ez || 1, copre = (p, s, G) => { const qx = p.x - c.x, qz = p.z - c.z, lr = G.lar * s; if (G.fino) return qx * qx + qz * qz < 5 && qx * ex + qz * ez > 0 ? 1 : 0; /* pali, corde, ponti: non coprono davvero */ const q2 = qx * qx + qz * qz; if (G.largo) { if (q2 < 14 && c.y < p.y + G.alto + .8) return 1; } /* fra le colonne si passa */ else if (q2 < (lr + 1.8) ** 2 && c.y < p.y + G.alto * s + 2.4) return 2; if (!G.largo && q2 < (lr + 5.4) ** 2 && c.y < p.y + G.alto * s + 5.2 && ((qx * ex + qz * ez) / Math.sqrt(e2) > -lr)) return si; const t = ((p.x - c.x) * ex + (p.z - c.z) * ez) / e2; if (t < .02 || t > .97) return 0; const dx = c.x + ex * t - p.x, dz = c.z + ez * t - p.z, y = c.y + ey * t; return dx * dx + dz * dz < (G.lar * s) ** 2 && y < p.y + G.alto * s && y > p.y - .5 ? si : 0; };
    for (const z of this.zolle) z.userData.b = 0; if (occhio) for (let t = .97; t > .1; t -= .035) { const x = c.x + ex * t, z = c.z + ez * t; if (this.suolo(x, z) < 90 && this.suolo(x, z) > c.y + ey * t + .05) { cop = true; for (const o of this.zolle) { const p = o.userData.c; if (Math.abs(p.x - x) < 21 && Math.abs(p.z - z) < 21) o.userData.b = 1; } } }
    for (const z of this.zolle) { const p = z.userData.c, e = vis(p.x, p.y, p.z, z.userData.r), b = z.userData.b || (U.uBuco.value.z > 1 && z.userData.bv); z.userData.bv = b; z.visible = e && !b; const lv = Math.max(Math.abs(p.x - c.x), Math.abs(p.z - c.z)) > 18 + 17 * det ? 1 : 0; if (lv !== z.userData.lv) { z.userData.lv = lv; z.geometry = z.userData.gl[lv]; for (const u of z.userData.veli) u.geometry = z.geometry; } z.userData.noRif = !(lg ? z.userData.acq : pv && Math.hypot(p.x - fuoco.x, p.z - fuoco.z) < 34); for (const u of z.userData.veli) u.visible = e && !!b; }
    for (const G of this.gruppi) {
      const L = G.l, nl = L.length; CNT.fill(0); let no = 0, ns = 0, nb = 0, nv = 0; const picM = G.max * (.6 + .4 * q.verde), maxM = Math.min(G.max, lon * 1.25 + G.r);
      for (const i of G.M) {
        const x = i.p.x, y = i.p.y, z = i.p.z, d = Math.hypot(x - c.x, y - c.y, z - c.z), r = G.r * i.s; if (d > (G.pic ? picM : maxM)) continue;
        if (G.o && ombra(x, y, z, r) && (!G.pic || d < 24)) MM.multiplyMatrices(i.m, G.o.userData.Q).toArray(G.o.instanceMatrix.array, no++ * 16);
        if (G.s && (lg ? i.a && d < 56 * Math.min(1, det) : pv && i.las && y > yS - .4 && d < (G.r > 3 ? 46 : 30) * Math.min(1, det)) && vis(x, 2 * yS - y, z, r)) MM.multiplyMatrices(i.m, G.s.userData.Q).toArray(G.s.instanceMatrix.array, ns++ * 16);
        if (!vis(x, y, z, r)) { i.v = 0; continue; } if (G.b) { const k = occhio && d < 34 ? copre(i.p, i.s, G) : 0, p = 1 - Math.exp(-(k ? 9 : 6) * dt); if (k) cop = true; i.v = (i.v || 0) + ((k ? 1 : 0) - (i.v || 0)) * p; i.w = (i.w || 0) + ((k > 1 ? 1 : 0) - (i.w || 0)) * p; if (i.w > .985) continue; }
        if (G.vt) { G.va.array[nv * 4 + 3] = 255 * (1 - Math.max(i.v || 0, i.w || 0)); MM.multiplyMatrices(i.m, G.vt.userData.Q).toArray(G.vt.instanceMatrix.array, nv++ * 16); } if (G.b) { if (i.v > .02 && nb < 8) { G.v.array[nb * 4] = i.w * 255; G.v.array[nb * 4 + 3] = i.v * 255; MM.multiplyMatrices(i.m, G.b[0].userData.Q).toArray(G.b[0].instanceMatrix.array, nb++ * 16); continue; } }
        const e = d - r * .4; let l = e < G.d[0] * det ? 0 : e < G.d[1] * det ? 1 : 2; if (l >= nl) l = nl - 1; const m = L[l]; MM.multiplyMatrices(i.m, m.userData.Q).toArray(m.instanceMatrix.array, CNT[l]++ * 16);
      }
      for (let l = 0; l < nl; l++) manda(L[l], CNT[l]); if (G.vt) { manda(G.vt, nv); if (nv) G.va.needsUpdate = true; } if (G.o) manda(G.o, no); if (G.s) manda(G.s, ns); if (G.b) { manda(G.b[0], nb); G.b[1].count = nb; G.b[1].visible = nb > 0; if (nb) G.v.needsUpdate = true; }
    }
    for (const m of this.olo || []) { const s = m.geometry.boundingSphere, p = s.center; m.visible = Math.hypot(p.x - c.x, p.z - c.z) - s.radius < lon && vis(p.x, p.y, p.z, s.radius); }
    this.citta?.scegli(FR, K, D, q.rif > .4);
    const F = this.sfera; if (F) { const p = F.c, d = Math.hypot(p.x - c.x, p.z - c.z); F.mostra(d < lon && (d < 16 || vis(p.x, p.y, p.z, 1.9))); F.livello(d < 17 * det ? 0 : 1); const om = ombra(p.x, p.y, p.z, 1.9); for (const o of F.pezzi) { o.userData.noOm = !om; o.userData.noRif = !(lg || pv && d < 30); } if (occhio && F.copre(c, occhio)) cop = true; if (dt < 1) F.passo(dt, occhio || c); }
    this.coperto = cop;
  }
  /** quota del suolo (senza ponti e scale: quelli li aggiunge la fisica) */
  suolo(x, z) { const n = this.n, u = Math.floor((x + LATO / 2) * 4), v = Math.floor((z + LATO / 2) * 4); if (u < 0 || v < 0 || u >= n || v >= n) return 99; const l = this.livelli[v * n + u]; return l ? [0, 2, 4.6, 7.2, 9.8, 15.5][l] : this.letto[v * n + u] / 1000; }
}
const CNT = new Uint16Array(4), manda = (m, n) => { m.count = n; m.visible = n > 0; if (n) { const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; } };
const UNO = new Map();
/** ogni istanza porta una tinta: per ora bianca, condivisa */
function conTinta(g, n) { const o = new T.BufferGeometry(); for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.userData = g.userData; let w = UNO.get(n); if (!w) { w = new T.InstancedBufferAttribute(new Uint8Array(n * 4).fill(255), 4, true); UNO.set(n, w); } o.setAttribute('aTinta', w); return o; }
