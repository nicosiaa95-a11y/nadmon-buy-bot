// Andare da soli da un posto all'altro: una griglia da mezzo metro (prati, sentieri, scale, ponti, fondo del lago) e il percorso più comodo.
// Tutto a piccoli pezzi, un po' per fotogramma: nessuno scatto, nemmeno sui telefoni.
import { LATO } from '../motore/mondo.js';
const C = .5, N = Math.round(LATO / C), M = N * N, D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], RAD2 = Math.SQRT2;
const COSTO = [0, 1.55, 1, 1.5]; // chiuso, prato, sentiero, fondo
export class Cammini {
  constructor(F) {
    this.F = F; this.y = new Int16Array(M); this.k = new Uint8Array(M); this.riga = 0; this.pronta = false; this.coda = []; this.ora = null;
    this.g = new Float32Array(M); this.da = new Int32Array(M); this.tim = new Uint16Array(M); this.fat = new Uint8Array(M); this.n = 0; this.hn = new Int32Array(60000); this.hf = new Float32Array(60000); this.hl = 0;
  }
  cella(x, z) { const u = Math.floor((x + LATO / 2) / C), v = Math.floor((z + LATO / 2) / C); return u < 0 || v < 0 || u >= N || v >= N ? -1 : v * N + u; }
  centro(i) { return [(i % N + .5) * C - LATO / 2, (Math.floor(i / N) + .5) * C - LATO / 2]; }
  /** la griglia nasce una riga alla volta */
  _righe(n) {
    const F = this.F, p = { x: 0, y: 0, z: 0 }; for (; n > 0 && this.riga < N; n--, this.riga++) for (let u = 0; u < N; u++) { const i = this.riga * N + u, [x, z] = this.centro(i), y = F.quota(x, z, 14); if (y < -2.6 || y > 12) continue; const bagna = F.quale && F.su === 1; p.x = x; p.y = y; p.z = z; F.spingi(p, .30, 1.2, .46, true); if (Math.hypot(p.x - x, p.z - z) > .03) continue; this.y[i] = Math.round(y * 100); this.k[i] = bagna ? 3 : 1; }
    if (this.riga < N) return; for (const [a, b] of F.J.archi) { const A = F.J.nodi[a], B = F.J.nodi[b], l = Math.hypot(B[0] - A[0], B[1] - A[1]), q = Math.ceil(l / .4); for (let s = 0; s <= q; s++) { const x = A[0] + (B[0] - A[0]) * s / q, z = A[1] + (B[1] - A[1]) * s / q; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = this.cella(x + u * C, z + v * C); if (i >= 0 && this.k[i] === 1 && u * u + v * v < 6) this.k[i] = 2; } } }
    // via le isole irraggiungibili: si parte dalla piazza e si segna tutto ciò che è collegato
    const S = [this.vicina(-21.5, 6)], ok = new Uint8Array(M); ok[S[0]] = 1; while (S.length) { const i = S.pop(), u = i % N, v = Math.floor(i / N); for (let d = 0; d < 4; d++) { const U = u + D8[d][0], V = v + D8[d][1], j = V * N + U; if (U < 0 || V < 0 || U >= N || V >= N || ok[j] || !this.k[j] || Math.abs(this.y[j] - this.y[i]) > 46) continue; ok[j] = 1; S.push(j); } } for (let i = 0; i < M; i++) if (!ok[i]) this.k[i] = 0;
    // accanto agli ostacoli si passa, ma non volentieri
    this.str = new Uint8Array(M); for (let v = 1; v < N - 1; v++) for (let u = 1; u < N - 1; u++) { const i = v * N + u; if (this.k[i]) for (const [a, b] of D8) if (!this.k[i + b * N + a]) { this.str[i] = 1; break; } } this.pronta = true;
  }
  /** si può stare qui? (il fondo del lago solo se è asciutto) */
  libera(i) { const k = this.k[i]; return k && (k !== 3 || this.F.W.yLago - this.y[i] / 100 < .22); }
  /** la cella libera più vicina, entro r celle */
  vicina(x, z, r = 7) { const c = this.cella(x, z); if (c < 0) return -1; if (this.libera(c)) return c; let b = -1, q = 1e9; const u0 = c % N, v0 = Math.floor(c / N); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const U = u0 + u, V = v0 + v; if (U < 0 || V < 0 || U >= N || V >= N) continue; const i = V * N + U; if (!this.libera(i)) continue; const [a, e] = this.centro(i), d = (a - x) ** 2 + (e - z) ** 2; if (d < q) { q = d; b = i; } } return b; }
  /** chiede un percorso; fn riceve [[x,z],…] oppure null. Restituisce la richiesta (.via = true per annullarla) */
  chiedi(ax, az, bx, bz, fn) { const r = { ax, az, bx, bz, fn }; this.coda.push(r); return r; }
  passo(lavoro = 700) {
    if (!this.pronta) return this._righe(3); let q = lavoro; while (q > 0 && (this.ora || this.coda.length)) { if (!this.ora) { const r = this.coda.shift(); if (r.via) continue; this.ora = r; r.a = this.vicina(r.ax, r.az); r.b = this.vicina(r.bx, r.bz); if (r.a < 0 || r.b < 0) { this._fine(null); continue; } if (++this.n > 65000) { this.n = 1; this.tim.fill(0); } this.hl = 0; this.tim[r.a] = this.n; this.g[r.a] = 0; this.da[r.a] = -1; this.fat[r.a] = 0; this._su(r.a, this._h(r.a, r.b)); } q -= this._cerca(q); }
  }
  _h(i, j) { const a = Math.abs(i % N - j % N), b = Math.abs(Math.floor(i / N) - Math.floor(j / N)); return (Math.max(a, b) + .414 * Math.min(a, b)) * 1.08; }
  _su(n, f) { const H = this.hn, W = this.hf; if (this.hl >= H.length) return; let i = this.hl++; while (i) { const p = i - 1 >> 1; if (W[p] <= f) break; H[i] = H[p]; W[i] = W[p]; i = p; } H[i] = n; W[i] = f; }
  _giu() { const H = this.hn, W = this.hf, r = H[0], l = --this.hl; if (l > 0) { const n = H[l], f = W[l]; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= l) break; if (c + 1 < l && W[c + 1] < W[c]) c++; if (W[c] >= f) break; H[i] = H[c]; W[i] = W[c]; i = c; } H[i] = n; W[i] = f; } return r; }
  _cerca(q) {
    const r = this.ora; let k = 0; if (r.via) { this.ora = null; return 1; } while (k < q) {
      if (!this.hl) { this._fine(null); return k + 1; } const i = this._giu(); if (this.fat[i] && this.tim[i] === this.n) continue; this.fat[i] = 1; k++; if (i === r.b) { this._fine(this._traccia(r)); return k; }
      const u = i % N, v = Math.floor(i / N), yi = this.y[i], gi = this.g[i]; for (const [a, b] of D8) { const U = u + a, V = v + b; if (U < 0 || V < 0 || U >= N || V >= N) continue; const j = V * N + U; if (!this.libera(j)) continue; const dg = a && b; if (Math.abs(this.y[j] - yi) > (dg ? 62 : 46)) continue; if (dg && !(this.libera(v * N + U) && this.libera(V * N + u))) continue; const c = gi + (dg ? RAD2 : 1) * (COSTO[this.k[j]] + (this.str[j] ? .5 : 0)); if (this.tim[j] === this.n && c >= this.g[j]) continue; this.tim[j] = this.n; this.fat[j] = 0; this.g[j] = c; this.da[j] = i; this._su(j, c + this._h(j, r.b)); }
    } return k;
  }
  _fine(p) { const r = this.ora; this.ora = null; if (!r.via) r.fn(p); }
  /** tratto dritto percorribile, senza peggiorare il tipo di suolo */
  _dritto(a, b, km) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / .22), P = this.pp ||= { x: 0, y: 0, z: 0 }; let y = null; for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n, i = this.cella(x, z); if (i < 0 || !this.libera(i) || (km === 2 && this.k[i] !== 2) || (s && s < n && this.str[i])) return false; if (y !== null && Math.abs(this.y[i] - y) > 46) return false; y = this.y[i]; if (s && s < n) { P.x = x; P.y = y / 100; P.z = z; this.F.spingi(P, .27, 1.2, .46, true); if (Math.abs(P.x - x) + Math.abs(P.z - z) > .02) return false; } } return true; }
  _traccia(r) {
    const P = []; for (let i = r.b; i >= 0; i = this.da[i]) P.push(i); P.reverse(); const Q = P.map(i => this.centro(i)); Q[0] = [r.ax, r.az]; const u = this.centro(r.b); if (Math.hypot(u[0] - r.bx, u[1] - r.bz) < 1.1) Q[Q.length - 1] = [r.bx, r.bz]; const o = [Q[0]]; let a = 0; while (a < Q.length - 1) { let b = a + 1, km = 2; for (let j = a + 2; j < Math.min(Q.length, a + 40); j++) { if (this.k[P[j - 1]] !== 2) km = 0; if (this._dritto(Q[a], Q[j], km)) b = j; } o.push(Q[b]); a = b; } return o;
  }
}
