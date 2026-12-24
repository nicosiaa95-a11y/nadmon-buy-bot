// Il forno: calcola i suoni lontano dal gioco (in un Worker, quando c'è) e li consegna già pronti. Tipi: 's:' strumento, 'b:' batteria, 'r:' effetto, 'c:' suono continuo.
import { STRUMENTI, BATTERIA, BATT_SR, cuoci } from './sintesi.js';
import { RUMORI, CONTINUI, RUM_SR } from './rumori.js';
/** → {sr, L: [[nota o variante, [canali]], …]} */
export function sforna(k) {
  const t = k[0], n = k.slice(2); if (t === 's') return { sr: STRUMENTI[n].sr, L: cuoci(n).map(([m, y]) => [m, [y]]) }; if (t === 'c') { const y = CONTINUI[n].fa(); return { sr: CONTINUI[n].sr, L: [[0, y]] }; }
  const f = t === 'b' ? BATTERIA[n] : RUMORI[n].fa, N = t === 'b' ? (f.length ? 3 : 1) : RUMORI[n].n; return { sr: t === 'b' ? BATT_SR : RUM_SR, L: Array.from({ length: N }, (_, i) => [i, [f(i)]]) };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { for (const k of e.data) { let o = null; try { o = sforna(k); } catch (x) { console.error(k, x); } self.postMessage({ k, o }, o ? o.L.flatMap(q => q[1].map(y => y.buffer)) : []); } };

/** magazzino dei suoni pronti: si chiede una volta, resta a disposizione di tutti */
class Magazzino {
  constructor() { this.m = new Map(); this.w = undefined; this.coda = []; this.byte = 0; }
  _operaio() { if (this.w === undefined) { this.w = null; try { const w = new Worker(new URL('./forno.js', import.meta.url), { type: 'module' }); w.onmessage = e => { this.vivo = 1; this._arriva(e.data.k, e.data.o); }; w.onerror = e => { e.preventDefault?.(); this.w = null; const L = [...this.m].filter(([, v]) => !v.pronto).map(([k]) => k); this._qui(L); }; this.w = w; } catch { } } return this.w; }
  /** senza Worker: un suono alla volta, lasciando respirare i fotogrammi */
  _qui(L) { this.coda.push(...L); if (this.gira) return; this.gira = 1; const tic = () => { const k = this.coda.shift(); if (!k) { this.gira = 0; return; } if (!this.m.get(k)?.pronto) { let o = null; try { o = sforna(k); } catch (e) { console.error(k, e); } this._arriva(k, o); } setTimeout(tic, 12); }; tic(); }
  _arriva(k, o) { const v = this.m.get(k); if (!v || v.pronto) return; if (o) v.L = o.L.map(([n, C]) => { const b = new AudioBuffer({ length: C[0].length, sampleRate: o.sr, numberOfChannels: C.length }); C.forEach((y, i) => b.copyToChannel(y, i)); this.byte += C[0].length * C.length * 4; return [n, b]; }); v.pronto = 1; v.ok(); }
  /** promessa: tutti questi suoni sono pronti */
  serve(L) { const N = []; for (const k of L) if (!this.m.has(k)) { const v = { L: null, pronto: 0 }; v.p = new Promise(r => { v.ok = r; }); this.m.set(k, v); N.push(k); } if (N.length) { const w = this._operaio(); if (w) w.postMessage(N); else this._qui(N); } return Promise.all(L.map(k => this.m.get(k).p)); }
  /** elenco delle varianti, o null se non è ancora cotto */
  get(k) { return this.m.get(k)?.L || null; }
}
export const magazzino = new Magazzino();
