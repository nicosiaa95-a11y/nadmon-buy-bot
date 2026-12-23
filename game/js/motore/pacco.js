// Legge i pacchi di modelli (.bin compressi) e ne fa geometrie. Le posizioni restano a 16 bit: metà memoria sulla scheda video.
import * as T from '../../vendor/three.js';
export async function apri(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('Non trovo ' + url); let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(b).getUint32(4, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))); return new Pacco(j, b, 8 + n);
}
const TIPI = { f4: Float32Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array, i2: Int16Array, i1: Int8Array };
export class Pacco {
  constructor(j, b, o) { this.j = j; this.b = b; this.o = o; this.g = new Map(); }
  ha(n) { return n in this.j; } get nomi() { return Object.keys(this.j); }
  dati(n) { const d = this.j[n], C = TIPI[d.t], c = d.d.reduce((a, x) => a * x, 1); return Object.assign(new C(this.b, this.o + d.b, c), { dim: d.d, info: d }); }
  /** geometria del livello di dettaglio l; la scala vera sta in geo.userData.Q (matrice da applicare all'oggetto) */
  geo(n, l = 0) {
    const k = n + '|' + l, h = this.g.get(k); if (h) return h; const d = this.j[n]; if (!d) throw new Error('Manca il modello ' + n); const a = d.l[Math.min(l, d.l.length - 1)], g = new T.BufferGeometry(), A = (C, o, s) => new C(this.b, this.o + o, a.n * s);
    g.setAttribute('position', new T.BufferAttribute(A(Int16Array, a.p, 4), 4)); g.setAttribute('normal', new T.BufferAttribute(A(Int8Array, a.m, 4), 4, true)); g.setAttribute('color', new T.BufferAttribute(A(Uint8Array, a.c, 4), 4, true)); g.setAttribute('extra', new T.BufferAttribute(A(Uint8Array, a.e, 4), 4)); g.setAttribute('uv', new T.BufferAttribute(A(Int16Array, a.u, 2), 2));
    if (a.j !== undefined) { g.setAttribute('skinIndex', new T.BufferAttribute(A(Uint8Array, a.j, 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(A(Uint8Array, a.w, 4), 4, true)); }
    g.setIndex(new T.BufferAttribute(a.n < 65536 ? new Uint16Array(this.b, this.o + a.i, a.k) : new Uint32Array(this.b, this.o + a.i, a.k), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), d.r / d.q); g.boundingBox = null;
    g.userData = { nome: n, l, slot: a.s !== undefined ? A(Uint8Array, a.s, 1) : null, Q: new T.Matrix4().makeScale(d.q, d.q, d.q).setPosition(...d.o), r: d.r, h: d.h, o: d.o, info: d }; this.g.set(k, g); return g;
  }
  lod(n) { return this.j[n].l.length; }
}
/** copia con le tinte scelte (slot 10 = chioma sfumata fra scuro, medio, chiaro): gli attributi pesanti restano condivisi, cambia solo il colore */
const tinte = new Map();
export function tingi(g, cols) {
  if (!g.userData.slot) return g; const k = g.userData.nome + '|' + g.userData.l + '|' + cols.map(c => (c >>> 0).toString(16)).join(), h = tinte.get(k); if (h) return h; const s = g.userData.slot, c = g.attributes.color.array.slice(), n = s.length;
  for (let i = 0; i < n; i++) { const t = s[i]; if (t === 10) { const v = c[i * 4] / 255 * 2, a = v < 1 ? cols[0] : cols[1], b = v < 1 ? cols[1] : cols[2], k = v < 1 ? v : v - 1; for (let q = 0; q < 3; q++) { const h = 16 - q * 8, z = a >> h & 255; c[i * 4 + q] = z + ((b >> h & 255) - z) * k; } continue; } if (!t || cols[t - 1] === undefined) continue; const x = cols[t - 1]; for (let q = 0; q < 3; q++) { const v = (x >> (16 - q * 8)) & 255, b = c[i * 4 + q] / 128; c[i * 4 + q] = Math.min(255, b <= 1 ? v * b : v + (255 - v) * (b - 1)); } }
  const o = new T.BufferGeometry(); for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setAttribute('color', new T.BufferAttribute(c, 4, true)); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.userData = g.userData; tinte.set(k, o); return o;
}
export async function immagine(url) { const r = await fetch(url); if (!r.ok) throw new Error('Non trovo ' + url); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
/** colonna di N quadrati (colore + altezza) → texture a strati */
export async function strati(base, n = 16, mezzo = false) {
  const [a, b] = await Promise.all([immagine(base + 'materiali.webp'), immagine(base + 'altezze.webp')]), s0 = a.width, s = mezzo ? s0 / 2 : s0, c = document.createElement('canvas'); c.width = s; c.height = s * n; const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(a, 0, 0, s, s * n); const A = g.getImageData(0, 0, s, s * n).data; g.clearRect(0, 0, s, s * n); g.drawImage(b, 0, 0, s, s * n); const B = g.getImageData(0, 0, s, s * n).data; for (let i = 0; i < A.length; i += 4) A[i + 3] = B[i]; a.close(); b.close(); c.width = c.height = 1;
  const t = new T.DataArrayTexture(new Uint8Array(A.buffer), s, s, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t;
}
export async function tela(url, { rip = false, mip = true, aniso = 1 } = {}) { const i = await immagine(url), t = new T.Texture(i); t.flipY = false; t.wrapS = t.wrapT = rip ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; }
