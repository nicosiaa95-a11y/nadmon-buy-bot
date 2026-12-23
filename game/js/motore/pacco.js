// Legge i pacchi di modelli (testo base64 di un gzip) e ne fa geometrie. Le posizioni restano a 16 bit: metà memoria sulla scheda video.
import * as T from '../../vendor/three.js';
const LARGO = { i1: 1, u1: 1, i2: 2, u2: 2, i4: 4, u4: 4, f4: 4 }, COL = { p: ['i2', 4], m: ['i1', 4], c: ['u1', 4], e: ['u1', 4], u: ['i2', 2], s: ['u1', 1], j: ['u1', 4], w: ['u1', 4] };
/** le colonne arrivano come differenze e per piani di byte (vedi cucina/pacco.py): qui tornano com'erano */
function ricomponi(J, B, o) {
  const fai = (p, t, s, n) => {
    const w = LARGO[t]; p += o; const x = B.slice(p, p + n * s * w), P = s * w;
    for (let c = 0; c < s; c++) {
      const k = c * w * n; let v = 0; if (w === 1) for (let i = 0, q = p + c; i < n; i++, q += P) { const z = x[k + i]; B[q] = v = v + (z & 1 ? -(z + 1 >> 1) : z >> 1) & 255; }
      else if (w === 2) for (let i = 0, q = p + c * 2; i < n; i++, q += P) { const z = x[k + i] | x[k + n + i] << 8; v = v + (z & 1 ? -(z + 1 >> 1) : z >> 1) & 65535; B[q] = v & 255; B[q + 1] = v >> 8; }
      else for (let i = 0, q = p + c * 4; i < n; i++, q += P) { let z = (x[k + i] | x[k + n + i] << 8 | x[k + 2 * n + i] << 16 | x[k + 3 * n + i] << 24) >>> 0; if (t !== 'f4') z = v = v + (z & 1 ? -Math.floor((z + 1) / 2) : z / 2) >>> 0; B[q] = z & 255; B[q + 1] = z >>> 8 & 255; B[q + 2] = z >>> 16 & 255; B[q + 3] = z >>> 24; }
    }
  };
  for (const n in J) { const d = J[n]; for (const a of d.l || []) { for (const k in COL) if (a[k] !== undefined) fai(a[k], ...COL[k], a.n); fai(a.i, a.n < 65536 ? 'u2' : 'u4', 1, a.k); } if (d.t) { const N = d.d.reduce((a, x) => a * x, 1), u = d.d[d.d.length - 1], s = d.d.length > 1 && u <= 16 ? u : 1; fai(d.b, d.t, s, N / s); } }
}
export async function apri(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('Non trovo ' + url); const t = await r.text(); let u; if (Uint8Array.fromBase64) u = Uint8Array.fromBase64(t); else { const s = atob(t); u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); }
  const b = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(4, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))); ricomponi(j, new Uint8Array(b), 8 + n); return new Pacco(j, b, 8 + n);
}
const TIPI = { f4: Float32Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array, i2: Int16Array, i1: Int8Array };
export class Pacco {
  constructor(j, b, o) { this.j = j; this.b = b; this.o = o; this.g = new Map(); }
  /** aggiunge i modelli di un altro pacco (i vestiti arrivano dopo i gatti) */
  unisci(p) { this.di ??= new Map(); for (const n in p.j) { this.j[n] = p.j[n]; this.di.set(n, p); } return this; }
  ha(n) { return n in this.j; } get nomi() { return Object.keys(this.j); }
  dati(n) { const d = this.j[n], C = TIPI[d.t], c = d.d.reduce((a, x) => a * x, 1); return Object.assign(new C(this.b, this.o + d.b, c), { dim: d.d, info: d }); }
  /** geometria del livello di dettaglio l; la scala vera sta in geo.userData.Q (matrice da applicare all'oggetto) */
  geo(n, l = 0) {
    const altro = this.di?.get(n); if (altro) return altro.geo(n, l); const k = n + '|' + l, h = this.g.get(k); if (h) return h; const d = this.j[n]; if (!d) throw new Error('Manca il modello ' + n); const a = d.l[Math.min(l, d.l.length - 1)], g = new T.BufferGeometry(), A = (C, o, s) => new C(this.b, this.o + o, a.n * s);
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
