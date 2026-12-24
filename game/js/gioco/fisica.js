// Dove si cammina (prati a terrazze, spiaggia, fondo, scale, ponti, pedane) e contro cosa si urta. Nessuna libreria: cerchi, segmenti e piani.
import { LATO } from '../motore/mondo.js';
export const H = [0, 2, 4.6, 7.2, 9.8, 15.5];
const C = 2.5, N = Math.ceil(LATO / C) + 2, cl = (x, a, b) => x < a ? a : x > b ? b : x;
const cella = (x, z) => cl(Math.floor((z + LATO / 2) / C) + 1, 0, N - 1) * N + cl(Math.floor((x + LATO / 2) / C) + 1, 0, N - 1);
export class Fisica {
  /** W = mondo già caricato, J = data/fisica.json */
  constructor(W, J) {
    this.W = W; this.J = J; this.urti = Array.from({ length: N * N }, () => []); this.piani = Array.from({ length: N * N }, () => []); this.fiume = J.fiume; this.n = W.n; this.lv = W.livelli; this.le = W.letto; this.quale = 0; this.vuoto = [];
    const ap = []; // aperture: qui il bordo ferma solo chi arriva da sotto
    for (const [x, z, a, w, k] of J.scale) { const r = a * Math.PI / 180, dx = Math.sin(r), dz = Math.cos(r); this._piano({ t: 0, x, z, dx, dz, w: w / 2 + .06, y: H[k], su: 3 }, x + dx * 2.5, z + dz * 2.5, 3.4); ap.push([x, z, dx, dz, w / 2 + .12, -.8, .8]); const y0 = H[k - 1] - .2; for (const s of [-1, 1]) { const f = s * (w / 2 + .21), P = q => [x + dx * q + dz * f, z + dz * q - dx * f], A = P(-.5), B = P(5.4), n = 6; for (let i = 0; i < n; i++) { const a0 = i / n, a1 = (i + 1) / n, q = -.5 + 5.9 * a0; this._seg(A[0] + (B[0] - A[0]) * a0, A[1] + (B[1] - A[1]) * a0, A[0] + (B[0] - A[0]) * a1, A[1] + (B[1] - A[1]) * a1, y0, H[k] - 2.6 * cl(q / 5, 0, 1) + .85); } } }
    for (const o of W.oggetti) this._oggetto(o, J.modelli[o.m], ap);
    for (const G of W.gruppi) { const t = J.tronchi[G.n]; if (t) for (const i of G.M) this._cer(i.p.x, i.p.z, t[0] * i.s, i.p.y - .5, i.p.y + t[1] * i.s); }
    const mu = W.pk.terra.dati('muri'); for (let i = 0; i < mu.length; i += 6) { let L = [[0, 1, false]]; const x0 = mu[i], z0 = mu[i + 1], dx = mu[i + 2] - x0, dz = mu[i + 3] - z0; for (const [x, z, ux, uz, w, a, b] of ap) { const q = (t, k) => { const px = x0 + dx * t - x, pz = z0 + dz * t - z; return k ? px * ux + pz * uz : px * uz - pz * ux; }, tt = [0, 1]; for (const [k, v] of [[0, -w], [0, w], [1, a], [1, b]]) { const p = q(0, k), r = q(1, k) - p; if (Math.abs(r) > 1e-6) { const t = (v - p) / r; if (t > 0 && t < 1) tt.push(t); } } if (tt.length === 2 && !(Math.abs(q(.5, 0)) < w && q(.5, 1) > a && q(.5, 1) < b)) continue; tt.sort((m, n) => m - n); const O = []; for (const [p, r, f] of L) { const T = [p, ...tt.filter(t => t > p && t < r), r]; for (let j = 0; j + 1 < T.length; j++) { const m = (T[j] + T[j + 1]) / 2; O.push([T[j], T[j + 1], f || (Math.abs(q(m, 0)) < w && q(m, 1) > a && q(m, 1) < b)]); } } L = O; }
      for (const [a, b, sotto] of L) this._seg(x0 + dx * a, z0 + dz * a, x0 + dx * b, z0 + dz * b, mu[i + 5], mu[i + 4], sotto ? 2 : 1); }
  }
  _in(G, o, x0, z0, x1, z1) { const e = .7; for (let v = Math.floor((z0 - e + LATO / 2) / C) + 1; v <= Math.floor((z1 + e + LATO / 2) / C) + 1; v++) for (let u = Math.floor((x0 - e + LATO / 2) / C) + 1; u <= Math.floor((x1 + e + LATO / 2) / C) + 1; u++) if (u >= 0 && v >= 0 && u < N && v < N) G[v * N + u].push(o); return o; }
  _cer(x, z, r, y0, y1) { return this._in(this.urti, { c: 1, x, z, r, y0, y1, orlo: 0 }, x - r, z - r, x + r, z + r); }
  _seg(x0, z0, x1, z1, y0, y1, orlo = 0) { return this._in(this.urti, { c: 0, x: x0, z: z0, dx: x1 - x0, dz: z1 - z0, l: (x1 - x0) ** 2 + (z1 - z0) ** 2 || 1e-9, y0, y1, orlo }, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)); }
  _piano(p, x, z, r) { p.o = !!p.o; return this._in(this.piani, p, x - r, z - r, x + r, z + r); }
  _oggetto(o, m, ap) {
    if (!m) return; const k = o.k || 1, a = o.r * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), P = (x, z) => [o.p[0] + (x * c + z * s) * k, o.p[2] + (z * c - x * s) * k], y = o.p[1], h = m.h || [0, 2]; o.urti = []; o.pedane = [];
    for (const [x0, z0, x1, z1] of m.s || []) { const A = P(x0, z0), B = P(x1, z1); o.urti.push(this._seg(...A, ...B, y + h[0] * k - .3, y + h[1] * k)); }
    for (const [x, z, r, y0, y1] of m.c || []) { const A = P(x, z); o.urti.push(this._cer(...A, r * k, y + y0 * k - .3, y + y1 * k)); }
    for (const [x, z, r, q] of m.d || []) { const A = P(x, z); o.pedane.push(this._piano({ t: 1, x: A[0], z: A[1], r: r * k, y: y + q * k, su: o.m === 'palco' ? 2 : 3 }, ...A, r * k)); }
    if (m.p) { const [w, z0, z1, f, q] = m.p, A = P(0, (z0 + z1) / 2); this._piano({ t: 2, x: o.p[0], z: o.p[2], s, c, w, z0, z1, f, q, L: z1 - z0, y, su: o.m === 'ponte_pietra' ? 3 : 2 }, ...A, (z1 - z0) / 2 + 1); ap.push([o.p[0], o.p[2], s, c, w + .1, z0 - .9, z1 + .9]); }
  }
  /** un edificio ha cambiato modello: i vecchi contorni si spengono, entrano i nuovi; quelli già visti si riaccendono */
  cambia(o) { const st = o.fis ||= new Map(); for (const [, L] of st) for (const u of L) u.off = true; for (const u of [...(o.urti || []), ...(o.pedane || [])]) u.off = true; if (o.fm) st.set(o.fm, [...o.urti, ...o.pedane]); o.fm = o.m; const L = st.get(o.m); if (L) { for (const u of L) u.off = false; o.urti = L.filter(u => u.c !== undefined); o.pedane = L.filter(u => u.c === undefined); } else this._oggetto(o, this.J.modelli[o.m], []); }
  /** prato o fondo, senza ponti e scale */
  terreno(x, z) {
    const n = this.n, u = Math.floor((x + LATO / 2) * 4), v = Math.floor((z + LATO / 2) * 4); if (u < 1 || v < 1 || u >= n - 1 || v >= n - 1) return 99; const l = this.lv[v * n + u]; if (l) { this.quale = 0; return H[l]; }
    const fx = (x + LATO / 2) * 4 - .5, fz = (z + LATO / 2) * 4 - .5, a = Math.floor(fx), b = Math.floor(fz), p = fx - a, q = fz - b; let s = 0, w = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = (b + j) * n + a + i; if (this.lv[k]) continue; const g = (i ? p : 1 - p) * (j ? q : 1 - q); s += this.le[k] * g; w += g; } this.quale = 1; return (w > .001 ? s / w : this.le[v * n + u]) / 1000;
  }
  _alt(p, x, z) { // quota di un piano in quel punto, oppure -99
    const dx = x - p.x, dz = z - p.z; if (p.t === 1) return dx * dx + dz * dz < p.r * p.r ? p.y : -99;
    if (p.t === 0) { const lz = dx * p.dx + dz * p.dz, lx = dx * p.dz - dz * p.dx; return Math.abs(lx) < p.w && lz > -.35 && lz < 5.25 ? p.y - 2.6 * cl(lz / 5, 0, 1) : -99; }
    const lz = dx * p.s + dz * p.c, lx = dx * p.c - dz * p.s; if (Math.abs(lx) > p.w || lz < p.z0 - .75 || lz > p.z1 + (p.f ? .75 : .05)) return -99; const t = cl((lz - p.z0) / p.L, 0, 1); return p.y + (p.f === 1 ? p.q * Math.sin(t * Math.PI) + .02 : p.f === 2 ? -p.q * 4 * t * (1 - t) : 0);
  }
  /** superficie calpestabile più alta sotto max; this.su dice su cosa: 0 erba, 1 sabbia, 2 legno, 3 pietra */
  quota(x, z, max = 1e9) { const t = this.terreno(x, z); let y = t <= max ? t : -99; this.su = this.quale; this.sopra = 1e9; for (const p of this.piani[cella(x, z)]) { if (p.off) continue; const h = this._alt(p, x, z); if (h < -90) continue; if (h > max) { if (h < this.sopra) this.sopra = h; } else if (h > y - .001) { y = h; this.su = p.su; } } if (t > max) this.sopra = Math.min(this.sopra, t); return y; }
  /** allontana un cilindro (raggio r, altezza h, piedi in p.y) dagli ostacoli. terra = sta camminando: i bordi alti lo fermano anche da sopra */
  spingi(p, r, h, passo, terra) {
    let col = 0; for (let it = 0; it < 3; it++) {
      let mosso = 0; for (const s of this.urti[cella(p.x, p.z)]) {
        if (s.off) continue; let R = r; if (s.orlo) { if (p.y >= s.y1 - .06) { if (s.orlo === 2 || !terra || s.y1 - s.y0 < .9) continue; R = .17; } else if (s.y1 - p.y <= passo) continue; } else if (p.y + passo >= s.y1 || p.y + h <= s.y0) continue;
        let x, z; if (s.c) { x = s.x; z = s.z; R += s.r; } else { const t = cl(((p.x - s.x) * s.dx + (p.z - s.z) * s.dz) / s.l, 0, 1); x = s.x + s.dx * t; z = s.z + s.dz * t; } const dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d >= R * R) continue; const e = Math.sqrt(d); if (e < 1e-5) { p.x += R; } else { p.x = x + dx * R / e; p.z = z + dz * R / e; } mosso = 1; col = 1;
      } if (!mosso) break;
    } return col;
  }
  /** quota dell'acqua in quel punto (lago, fiume), oppure -99 */
  acqua(x, z) { if (this.terreno(x, z) > 90 || !this.quale) return -99; let y = this.W.yLago; if (z < 3 && x > -20 && x < -3) { if ((x + 14) ** 2 + (z + 44.5) ** 2 < 28) return 1.55; let b = 1e9, q = 0; for (let i = 0; i < this.fiume.length; i++) { const f = this.fiume[i], d = (f[0] - x) ** 2 + (f[1] - z) ** 2; if (d < b) { b = d; q = f[2]; } } if (b < 7.5) y = Math.max(y, q); } return y; }
  /** quanto è libera la strada lungo una direzione (per la telecamera): solo terreno ed edifici alti */
  raggio(x, y, z, dx, dy, dz, max, pad = .35) { for (let t = .6; t < max; t += .4) { const X = x + dx * t, Y = y + dy * t, Z = z + dz * t; const g = this.terreno(X, Z); if (g < 90 && Y < g + pad) return t; } return max; }
  /** percorso sui sentieri: elenco di punti [x,z,y] */
  strada(ax, ay, az, bx, by, bz) {
    const M = this.J.nodi, n = M.length; if (!this.rete) { this.rete = M.map(() => []); for (const [a, b, k] of this.J.archi) { const d = Math.hypot(M[a][0] - M[b][0], M[a][1] - M[b][1]) + (k ? .5 : 0); this.rete[a].push([b, d]); this.rete[b].push([a, d]); } }
    const vic = (x, y, z) => { let b = 0, q = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(M[i][0] - x, M[i][1] - z) + Math.abs(M[i][2] - y) * 5; if (d < q) { q = d; b = i; } } return b; }, s = vic(ax, ay, az), e = vic(bx, by, bz), D = new Float64Array(n).fill(1e9), P = new Int32Array(n).fill(-1), F = new Uint8Array(n); D[s] = 0;
    for (; ;) { let u = -1, d = 1e9; for (let i = 0; i < n; i++) if (!F[i] && D[i] < d) { d = D[i]; u = i; } if (u < 0 || u === e) break; F[u] = 1; for (const [v, w] of this.rete[u]) if (d + w < D[v]) { D[v] = d + w; P[v] = u; } }
    const o = [[bx, bz, by]]; for (let i = e; i >= 0; i = P[i]) o.unshift(M[i]); // non tornare indietro al primo nodo se il secondo è già più vicino
    while (o.length > 1 && Math.abs(o[0][2] - ay) < .8 && Math.abs(o[1][2] - ay) < .8 && Math.hypot(o[1][0] - ax, o[1][1] - az) < Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]) + .4) o.shift(); return o;
  }
}
