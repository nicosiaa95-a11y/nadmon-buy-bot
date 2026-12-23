// Contenuto del mondo per la scheda grafica: modelli, istanze, luci, visibilità del cielo.
import { planes, sphereIn } from './math.js';
const W = 256; // istanze per riga di texture
export class Mondo {
  constructor(G, max = 16384) {
    this.G = G; const gl = G.gl; this.max = max; this.righe = Math.ceil(max / W);
    this.ist = new Float32Array(this.righe * W * 16); this.sf = new Float32Array(max * 4); this.tipo = new Int32Array(max).fill(-1); this.vis = new Uint8Array(max).fill(1); this.n = 0; this.liberi = [];
    this.tI = G.tex('rgba32f', W * 4, this.righe, { linear: false }); this.sporco = [1e9, -1]; this.voci = []; this.nome = new Map(); this.banche = [];
    this.idB = gl.createBuffer(); this.idA = new Uint32Array(1 << 15); this.secchi = [];
    this.luci = new Float32Array(1024 * 12); this.nL = 1; this.tL = G.tex('rgba32f', 3, 1024, { linear: false }); this.tVis = G.tex('rgba8', 1, 1, { d: 1, vol: true, data: new Uint8Array([165, 128, 150, 128]) }); this.visO = [-9999, 0, -9999]; this.visS = [1e-5, 1e-5, 1e-5];
    this.tLm = G.tex('rgba16f', 1, 1); this.lmP = [0, 0, 1e-6, 1e-6]; this.gr = null; this.stat = { ist: 0, tri: 0, dc: 0 };
  }
  // una banca = un file di geometria
  banca(p, errori) {
    const G = this.G, gl = G.gl, { h, a } = p, vao = gl.createVertexArray(), B = { vao, bufs: [] }, I = a.i, id = this.banche.length;
    for (const it of h.it) for (const l of it.l) { const v0 = l[0]; for (let c = 0; c < 3; c++) { const s = l[2 + c * 2], n = l[3 + c * 2]; for (let i = s; i < s + n; i++) I[i] += v0; } }
    gl.bindVertexArray(vao); const buf = (d, loc, n, t, int, nor) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); int ? gl.vertexAttribIPointer(loc, n, t, 0, 0) : gl.vertexAttribPointer(loc, n, t, nor, 0, 0); B.bufs.push(b); };
    buf(a.p, 0, 4, gl.UNSIGNED_SHORT, true); buf(a.n, 1, 4, gl.BYTE, false, true); buf(a.u, 2, 2, gl.SHORT, false, false); buf(a.e, 3, 4, gl.UNSIGNED_BYTE, false, true);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.idB); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 0, 0); gl.vertexAttribDivisor(4, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); this.banche.push(B);
    for (const it of h.it) {
      const [lo, hi] = it.b, c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2, e = errori(it.n, r, it);
      const v = { ...it, banca: id, c, r, err: e.err, dmax: e.dmax || r / .0042, om: e.ombra !== false, lod: it.l.map(l => ({ nv: l[1], o: [l[2], l[3]], t: [l[4], l[5]], v: [l[6], l[7]] })), id: this.voci.length, meta: it }; this.voci.push(v); this.nome.set(it.n, v); this.secchi.push([[], [], []]);
    }
  }
  // aggiunge un oggetto: m = matrice 3x4 per righe in metri
  metti(nome, m, o = {}) { const v = this.nome.get(nome); if (!v) throw new Error('modello sconosciuto: ' + nome); const i = this.liberi.length ? this.liberi.pop() : this.n++; if (i >= this.max) throw new Error('troppe istanze'); this.tipo[i] = v.id; this.vis[i] = 1; this.muovi(i, m, o); return i; }
  muovi(i, m, o) {
    const v = this.voci[this.tipo[i]], s = v.s, d = this.ist, k = i * 16, t = v.o;
    for (let r = 0; r < 3; r++) { const a = m[r * 4], b = m[r * 4 + 1], c = m[r * 4 + 2]; d[k + r * 4] = a * s; d[k + r * 4 + 1] = b * s; d[k + r * 4 + 2] = c * s; d[k + r * 4 + 3] = a * t[0] + b * t[1] + c * t[2] + m[r * 4 + 3]; }
    if (o) { d[k + 12] = v.us; d[k + 13] = o.tinta || 0; d[k + 14] = o.seme ?? ((i * .61803398875) % 1); d[k + 15] = o.extra || 0; }
    const c = v.c, sc = Math.max(Math.hypot(m[0], m[4], m[8]), Math.hypot(m[1], m[5], m[9]), Math.hypot(m[2], m[6], m[10])); this.sf[i * 4] = m[0] * c[0] + m[1] * c[1] + m[2] * c[2] + m[3]; this.sf[i * 4 + 1] = m[4] * c[0] + m[5] * c[1] + m[6] * c[2] + m[7]; this.sf[i * 4 + 2] = m[8] * c[0] + m[9] * c[1] + m[10] * c[2] + m[11]; this.sf[i * 4 + 3] = v.r * sc;
    const y = i / W | 0; if (y < this.sporco[0]) this.sporco[0] = y; if (y > this.sporco[1]) this.sporco[1] = y;
  }
  togli(i) { this.tipo[i] = -1; this.liberi.push(i); }
  sincronizza() { const [a, b] = this.sporco; if (b < a) return; this.G.up(this.tI, this.ist.subarray(a * W * 16, (b + 1) * W * 16), 0, a, W * 4, b - a + 1); this.sporco = [1e9, -1]; }
  // sceglie cosa disegnare; K = pixel per metro a distanza 1, px = errore ammesso
  scegli(vp, eye, K, px, ombra = false, minR = 0) {
    const p = planes(vp), S = this.secchi, sf = this.sf, n = this.n; for (const s of S) s[0].length = s[1].length = s[2].length = 0; let tot = 0;
    for (let i = 0; i < n; i++) {
      const t = this.tipo[i]; if (t < 0 || !this.vis[i]) continue; const k = i * 4, x = sf[k], y = sf[k + 1], z = sf[k + 2], r = sf[k + 3]; if (r < minR) continue; const v = this.voci[t]; if (ombra && !v.om) continue;
      const d = Math.max(.01, Math.hypot(x - eye[0], y - eye[1], z - eye[2]) - r); if (d > v.dmax * this.kd) continue; if (!sphereIn(p, x, y, z, r)) continue;
      const q = d * px / K; let l = v.lod.length - 1; while (l > 0 && v.err[l] > q) l--; S[t][l].push(i); tot++;
    }
    if (tot > this.idA.length) this.idA = new Uint32Array(tot * 2); this.stat.ist = tot; return tot;
  }
  kd = 1;
  carica() { // un solo buffer con tutti gli indici scelti, a gruppi
    const A = this.idA, gl = this.G.gl; let k = 0; const L = this.lista = []; for (let t = 0; t < this.voci.length; t++) for (let l = 0; l < 3; l++) { const s = this.secchi[t][l]; if (!s || !s.length) continue; const b = k; for (let j = 0; j < s.length; j++) A[k++] = s[j]; L.push(this.voci[t], l, b, s.length); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.idB); if (this._cap !== A.byteLength) { gl.bufferData(gl.ARRAY_BUFFER, A.byteLength, gl.DYNAMIC_DRAW); this._cap = A.byteLength; } if (k) gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, k);
  }
  disegna(cl) { // cl: 'o' opaco, 't' ritagliato, 'v' vetro
    const gl = this.G.gl, L = this.lista; let bk = -1; gl.bindBuffer(gl.ARRAY_BUFFER, this.idB);
    for (let i = 0; i < L.length; i += 4) { const v = L[i], r = v.lod[L[i + 1]][cl]; if (!r[1]) continue; if (v.banca !== bk) { bk = v.banca; gl.bindVertexArray(this.banche[bk].vao); } gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 0, L[i + 2] * 4); gl.drawElementsInstanced(gl.TRIANGLES, r[1], gl.UNSIGNED_INT, r[0] * 4, L[i + 3]); this.stat.tri += r[1] / 3 * L[i + 3]; this.stat.dc++; }
    gl.bindVertexArray(null);
  }
  // ---- luci: posizione, raggio, colore, apertura (coseno, 2 = tutte le direzioni), direzione, minimo fuori cono
  luce(p, r, c, ap = 2, dir = [0, -1, 0], min = 0) { const i = this.nL++; if (i >= 1024) { this.nL--; return 0; } this.luci.set([p[0], p[1], p[2], r, c[0], c[1], c[2], ap, dir[0], dir[1], dir[2], min], i * 12); return i; }
  griglia(x0, z0, x1, z1, c = 8) { this.gr = { x0, z0, c, w: Math.ceil((x1 - x0) / c), h: Math.ceil((z1 - z0) / c) }; const g = this.gr; g.a = new Uint16Array(g.w * g.h * 8); g.s = new Float32Array(g.w * g.h * 8); this.tG = this.G.tex('rgba16ui', g.w * 2, g.h, { linear: false }); this.nStat = 1; }
  _inserisci(i, a, s) {
    const g = this.gr, L = this.luci, k = i * 12, x = L[k], y = L[k + 1], z = L[k + 2], r = L[k + 3], q = Math.max(L[k + 4], L[k + 5], L[k + 6]); if (r <= 0 || q <= 0) return; const X0 = Math.max(0, Math.floor((x - r - g.x0) / g.c)), X1 = Math.min(g.w - 1, Math.floor((x + r - g.x0) / g.c)), Z0 = Math.max(0, Math.floor((z - r - g.z0) / g.c)), Z1 = Math.min(g.h - 1, Math.floor((z + r - g.z0) / g.c));
    for (let gz = Z0; gz <= Z1; gz++) for (let gx = X0; gx <= X1; gx++) { const nx = Math.max(g.x0 + gx * g.c, Math.min(x, g.x0 + (gx + 1) * g.c)), nz = Math.max(g.z0 + gz * g.c, Math.min(z, g.z0 + (gz + 1) * g.c)), d2 = (nx - x) ** 2 + (nz - z) ** 2; if (d2 > r * r) continue; const cx = g.x0 + (gx + .5) * g.c, cz = g.z0 + (gz + .5) * g.c, f = q * (1 - d2 / (r * r)) / ((cx - x) ** 2 + (cz - z) ** 2 + 12), b = (gz * g.w + gx) * 8; let j = b + 7; if (f <= s[j]) continue; while (j > b && s[j - 1] < f) { s[j] = s[j - 1]; a[j] = a[j - 1]; j--; } s[j] = f; a[j] = i; }
  }
  fissa() { // chiude l'elenco delle luci fisse: griglia e mappa della luce diffusa notturna
    const g = this.gr; this.nStat = this.nL; g.a.fill(0); g.s.fill(0); for (let i = 1; i < this.nL; i++) this._inserisci(i, g.a, g.s); g.a0 = g.a.slice(); g.s0 = g.s.slice(); this.G.up(this.tG, g.a, 0, 0, g.w * 2, g.h); this.G.up(this.tL, this.luci, 0, 0, 3, 1024);
    const c = 2.5, w = Math.ceil(g.w * g.c / c), h = Math.ceil(g.h * g.c / c), M = new Float32Array(w * h * 4), L = this.luci;
    for (let i = 1; i < this.nL; i++) { const k = i * 12, x = (L[k] - g.x0) / c - .5, z = (L[k + 2] - g.z0) / c - .5, R = 9; for (let b = Math.max(0, Math.ceil(z - R)); b <= Math.min(h - 1, z + R); b++) for (let a = Math.max(0, Math.ceil(x - R)); a <= Math.min(w - 1, x + R); a++) { const d2 = ((a - x) ** 2 + (b - z) ** 2) / (R * R); if (d2 > 1) continue; const f = (1 - d2) * (1 - d2) * .0042, q = (b * w + a) * 4; M[q] += L[k + 4] * f; M[q + 1] += L[k + 5] * f; M[q + 2] += L[k + 6] * f; } }
    this.lm = this.G.tex('rgba16f', w, h); const gl = this.G.gl; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.lm.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, M); this.lmP = [g.x0, g.z0, 1 / (w * c), 1 / (h * c)]; this.tLmN = this.lm;
  }
  mobili(l) { // luci che si muovono (fari): riparte ogni volta da quelle fisse
    const g = this.gr; if (!l.length && !this._mob) return; this._mob = l.length; this.nL = this.nStat; g.a.set(g.a0); g.s.set(g.s0); for (const x of l) { const i = this.luce(...x); if (i) this._inserisci(i, g.a, g.s); } this.G.up(this.tG, g.a, 0, 0, g.w * 2, g.h); if (this.nL > this.nStat) this.G.up(this.tL, this.luci.subarray(this.nStat * 12, this.nL * 12), 0, this.nStat, 3, this.nL - this.nStat);
  }
  visibilita(d, w, h, p, o, dim) { this.G.free(this.tVis); this.tVis = this.G.tex('rgba8', w, h, { d: p, vol: true, data: d }); this.visO = o; this.visS = [1 / dim[0], 1 / dim[1], 1 / dim[2]]; }
}
