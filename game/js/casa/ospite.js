// Il padrone di casa quando si va a trovarlo: accoglie sulla soglia, poi si muove per la stanza, si siede, guarda fuori. Usa lo stesso corpo che ha in giro per il villaggio.
import { CX, CZ } from './fisica.js';
import { ui } from '../ui/ui.js';
import { emit, clamp } from '../core/util.js';
const R = Math.random, pesca = L => L[Math.floor(R() * L.length)], P = .2, RAGGIO = .27;
export class Ospite {
  /** a = abitante; st = stanza; posti = sedute della stanza; dire = frasi di benvenuto */
  constructor(casa, a, dire) {
    this.casa = casa; this.a = a; this.st = casa.st; this.V = casa.V; this.dire = [...dire]; this.t = 3.4; this.tB = 9; this.fa = 'accoglie'; a.stop(); a.dentro = false; a.occupato = true; a.stato = ''; a.sede = null; a.soglia = null; a.frase = null; a.fermo = 0; a.vai = (x, z, o) => this.va(x, z, o); this._griglia();
    const q = this._vicina(CX + .55, CZ + this.st.d / 2 - 2.5) || [CX, CZ]; a.metti(q[0], q[1], 0, 0); a.g.atterra(.1); this.primo = 1;
  }
  /** celle dove ci si sta in piedi */
  _griglia() { const { w, d, F } = this.st, n = this.n = Math.ceil(w / P), m = this.m = Math.ceil(d / P); this.x0 = CX - w / 2 + P / 2; this.z0 = CZ - d / 2 + P / 2; this.ok = new Uint8Array(n * m); const q = { x: 0, y: 0, z: 0 }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { q.x = this.x0 + i * P; q.z = this.z0 + j * P; const x = q.x, z = q.z; F.spingi(q, RAGGIO, 1.2, .13, true); this.ok[j * n + i] = Math.hypot(q.x - x, q.z - z) < .03 ? 1 : 0; } }
  _cella(x, z) { return [clamp(Math.round((x - this.x0) / P), 0, this.n - 1), clamp(Math.round((z - this.z0) / P), 0, this.m - 1)]; }
  /** la cella libera più vicina a un punto */
  _vicina(x, z, max = 1.4) { const [i0, j0] = this._cella(x, z); let b = null, q = max; for (let j = 0; j < this.m; j++) for (let i = 0; i < this.n; i++) { if (!this.ok[j * this.n + i]) continue; const d = Math.hypot(i - i0, j - j0) * P; if (d < q) { q = d; b = [this.x0 + i * P, this.z0 + j * P]; } } return b; }
  /** strada fra i mobili: allagamento della griglia, poi si tagliano gli angoli */
  _strada(ax, az, bx, bz) {
    const { n, m, ok } = this, A = this._vicina(ax, az), B = this._vicina(bx, bz); if (!A || !B) return null; const [i0, j0] = this._cella(...A), [i1, j1] = this._cella(...B), da = new Int16Array(n * m).fill(-1), Q = [j1 * n + i1]; da[Q[0]] = Q[0]; for (let k = 0; k < Q.length && da[j0 * n + i0] < 0; k++) { const c = Q[k], i = c % n, j = (c - i) / n; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, y = j + v, e = y * n + x; if (x < 0 || y < 0 || x >= n || y >= m || !ok[e] || da[e] >= 0 || u && v && !(ok[j * n + x] && ok[y * n + i])) continue; da[e] = c; Q.push(e); } }
    if (da[j0 * n + i0] < 0) return null; const L = [[ax, az]]; for (let c = j0 * n + i0; ; c = da[c]) { L.push([this.x0 + c % n * P, this.z0 + (c / n | 0) * P]); if (da[c] === c) break; } L.push([bx, bz]);
    const vede = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(l / .1); for (let t = 1; t < k; t++) { const [i, j] = this._cella(p[0] + (q[0] - p[0]) * t / k, p[1] + (q[1] - p[1]) * t / k); if (!ok[j * n + i]) return false; } return true; }, S = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = L.length - 1; while (j > i + 1 && !vede(L[i], L[j])) j--; S.push(L[j]); i = j; } return S;
  }
  va(x, z, { yaw = null, fn = null, v = 0 } = {}) { const a = this.a; if (a.sede) a.alzati(); a.poi = 0; a.gira = null; const S = this._strada(a.p.x, a.p.z, x, z); if (!S) { a.via = null; a.meta = null; this.t = 1; return false; } a.meta = { x, z, yaw, fn, v: v || 1.05 }; a.via = S; a.i = 1; a.cx = a.p.x; a.cz = a.p.z; a.bloc = 0; a.rif = 0; return true; }
  /** che cosa si fa in casa propria: ci si siede, si guarda fuori, si sistema qualcosa */
  _scegli() {
    const { a, st } = this, C = this.V.pl.p, L = []; for (const s of this.casa.sedili) if (!s.chi && Math.hypot(s.x - C.x, s.z - C.z) > .7) L.push(() => this.va(s.ux, s.uz, { fn: () => { if (!s.chi) { a.siedi(s); this.t = 16 + R() * 16; } } })); for (const f of st.fori) { const w = st.pareti[f.p], q = this._vicina(f.x + w.nz[0] * .6, f.z + w.nz[1] * .6, .7); if (q) L.push(() => this.va(q[0], q[1], { yaw: Math.atan2(-w.nz[0], -w.nz[1]), fn: () => { this.t = 6 + R() * 5; a.g.fai('pensa', 2.6); } })); }
    for (const q of st.pezzi) if (q.d.t === 'f' && !/pouf|sedia|divano|poltrona|letto|amaca|cuccia/.test(q.id)) { const g = q.m[3] * Math.PI / 4, x = CX + q.m[1] + Math.sin(g) * (q.d.d / 2 + .42), z = CZ + q.m[2] + Math.cos(g) * (q.d.d / 2 + .42), v = this._vicina(x, z, .45); if (v) L.push(() => this.va(v[0], v[1], { yaw: g + Math.PI, fn: () => { this.t = 4 + R() * 5; a.g.fai(pesca(['prende', 'pensa']), 1.6); } })); }
    if (!L.length) { this.t = 8; return; } let f = pesca(L); if (f === this.ult) f = pesca(L); this.ult = f; this.t = 9; f();
  }
  passo(dt) {
    const { a, V } = this, g = a.g, pl = V.pl, C = pl.p, parla = this.casa.pa.gente.parlante === a; a.passo(dt); g.guarda = a.d < 3.6 ? { x: C.x, y: pl.y + .98 * pl.g.scala, z: C.z } : null; if (a.frase && (a.tF -= dt) <= 0) a.frase = null; if (parla) { this.t = Math.max(this.t, 5); return; }
    if (this.primo && this.casa.pronta) { this.primo = 0; g.fai('saluta', 1.8); g.umore = 'felice'; a.tU = 5; this.tB = 2.4; emit('ciao', a); } /* prima il nome della casa, poi le parole */ if (this.fa === 'accoglie') a.volto = Math.atan2(C.x - a.p.x, C.z - a.p.z); if (a.tU > 0 && (a.tU -= dt) <= 0) g.umore = 'calmo';
    if (!a.cammina && !a.salto && (this.t -= dt) <= 0) { this.fa = ''; a.volto = null; this._scegli(); } if (this.dire.length && !a.frase && !this.primo && (this.tB -= dt) < 0) { this.tB = 14; this._dice(this.dire.shift()); }
  }
  _dice(t) { const a = this.a; if (!t) return; a.frase = t; a.tF = 2.8 + t.length * .055; a.g.parla = 1 + t.length * .02; emit('battuta', a); }
  mostra(scelto) { const { a, V } = this, s = V.schermo(a.p.x, a.y + (a.sede ? 1.2 : 1.52) * a.g.scala + (a.g.look.hat ? .16 : 0), a.p.z); if (!s || !(scelto !== 'ospite' || a.frase)) return; ui.tag('p_' + a.id, { n: scelto === 'ospite' ? '' : a.d0.nome, say: a.frase && scelto !== 'ospite' ? a.frase : '', mark: '', x: s.x, y: s.y, d: s.d, s: clamp(12.5 / s.d, .62, 1.05), a: 1 }); }
  /** torna l'abitante di sempre, chiuso in casa sua */
  via() { const a = this.a, o = a.edificio; delete a.vai; a.stop(); a._lascia(); a.salto = null; a.frase = null; a.volto = null; a.gira = null; a.fermo = 0; a.occupato = false; a.metti(o.p[0], o.p[2], 0, o.p[1]); a.nascondi(); a._scrivi(); a.g.guarda = null; a.g.umore = 'calmo'; }
}
