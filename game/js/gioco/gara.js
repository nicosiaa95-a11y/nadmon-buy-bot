// La corsa di Pixel: dieci anelli lungo la spiaggia, andata e ritorno. Pixel corre davvero, sullo stesso percorso.
import * as T from '../../vendor/three.js';
import { G, save, earn } from '../state.js';
import { ui } from '../ui/ui.js';
import { on, emit } from '../core/util.js';
import { tempo } from './dialogo.js';
const VIA = -500, Q = new T.Quaternion(), S = new T.Vector3(), SU = new T.Vector3(0, 1, 0), RAGGIO = 1.55;
/** partenza (chi gioca, Pixel) e anelli [x, z]: fuori lungo l'acqua, dentro lungo il sentiero */
export const PARTENZA = [[46.4, .6], [47.7, .5]], ANELLI = [[45.9, 8.5], [45.8, 16.2], [47.4, 24], [50.2, 31.4], [54.3, 37], [59.6, 41.2], [61.4, 34.4], [57.2, 28.2], [53.2, 19], [50.8, 6.6]];
/** strada fatta passando per gli anelli: quella fino all'anello i, meno quel che manca per arrivarci */
const LUNGO = ANELLI.reduce((L, [x, z], i) => { const [a, b] = i ? ANELLI[i - 1] : PARTENZA[0]; L.push((L[i - 1] || 0) + Math.hypot(x - a, z - b)); return L; }, []), strada = (p, i) => { i = Math.min(9, i); return LUNGO[i] - Math.hypot(ANELLI[i][0] - p.x, ANELLI[i][1] - p.z); };
const dir = i => { const a = i ? ANELLI[i - 1] : PARTENZA[0], b = ANELLI[Math.min(9, i + 1)], c = i === 9 ? ANELLI[8] : a; return Math.atan2(b[0] - c[0], b[1] - c[1]); };
export class Gara {
  constructor(V, partita) { this.V = V; this.pa = partita; this.viva = 0; this.M = null; this.poi = []; on('gara', () => this.inizia()); }
  _semina() { const { W, F } = this.V, pk = this.pa.cose.pk; const fai = () => ANELLI.map(([x, z], i) => ({ p: new T.Vector3(0, VIA, 0), q: { x, y: F.quota(x, z, 4), z }, g: dir(i), s: 1, m: new T.Matrix4() })); this.M = [fai(), fai()]; W.gruppo(pk, 'cerchio', this.M[0], 0, { d: [10, 22], max: 70 }); W.gruppo(pk, 'cerchio_su', this.M[1], 0, { d: [14, 26], max: 70 }); }
  /** spenti quelli che verranno, acceso il prossimo, via quelli già presi */
  _anelli(t = 0) { for (let i = 0; i < 10; i++) for (const k of [0, 1]) { const o = this.M[k][i], si = this.viva && (k ? i === this.n : i > this.n); if (!si) { o.p.y = VIA; continue; } const s = k ? 1.05 + Math.sin(t * 5) * .04 : .94; o.p.set(o.q.x, o.q.y + (k ? .04 + Math.sin(t * 3) * .05 : 0), o.q.z); o.m.compose(o.p, Q.setFromAxisAngle(SU, o.g), S.setScalar(s)); } }
  _fra(t, fn) { this.poi.push({ t, fn }); }
  async inizia() {
    const { V, pa } = this, pl = V.pl, a = this.a = pa.gente.per.pixel, s = G.s; if (this.viva || !pa.cose.pk) return; if (!this.M) this._semina(); this.viva = 1; this.n = 0; this.t = -3.4; this.c = 9; this.fase = 'attesa'; this.arr = 0; this.poi = []; a.occupato = true; pl.blocco = true; await ui.fade(true, 320);
    if (pl.seduto) pl.alzati(); const g = dir(0), [A, B] = PARTENZA; pl.metti(A[0], A[1], null, g); a.stop(); a.dentro = false; a.metti(B[0], B[1], g); a.g.umore = 'felice'; V.occ.gira(null); V.occ.giro = V.occ.g = g + Math.PI; V.occ.subito(pl.p); this.va = s.fatti.battuta ? 6.85 : 6.4; this.t = -3.4; this._anelli(); await ui.fade(false, 320);
  }
  /** Pixel parte: gli anelli sono la sua strada */
  _pixel() { const a = this.a, P = [[a.p.x, a.p.z], ...ANELLI.map(([x, z], i) => { const g = dir(i); return [x + Math.cos(g) * .28, z - Math.sin(g) * .28]; }), [51.9, 3.4]]; a.via = P; a.i = 1; a.cx = a.p.x; a.cz = a.p.z; a.bloc = 0; a.meta = { x: 51.9, z: 3.4, yaw: 0, v: this.va, fn: () => { a.g.fai('gioia', 2); } }; }
  passo(dt) {
    for (let i = 0; i < this.poi.length; i++) { const q = this.poi[i]; if ((q.t -= dt) <= 0) { this.poi.splice(i--, 1); q.fn(); } } if (!this.viva) return; const { V } = this, pl = V.pl, p = pl.p, a = this.a; this.t += dt; this._anelli(V.t); if (this.fase === 'fine') return;
    if (this.t < 0) { const n = Math.ceil(-this.t); if (n < this.c && n <= 3) { this.c = n; ui.banner(String(n), n === 3 ? 'Passa dentro gli anelli' : '', 950); emit('conto', n); } return; }
    if (this.fase === 'attesa') { this.fase = 'corsa'; pl.blocco = false; ui.banner('Via!', '', 1000); emit('via'); this._pixel(); } ui.timer(this.t.toFixed(1).replace('.', ','));
    if (a.meta && !this.arr) { const v = strada(a.p, (a.i || 1) - 1) - strada(p, this.n); a.meta.v = this.va * (1 - .1 * Math.min(1, Math.max(0, (v - 3) / 9)) + .03 * Math.min(1, Math.max(0, (-v - 3) / 9))); } // se è molto avanti rallenta un po', se è dietro stringe i denti
    if (!this.arr) { const [x, z] = ANELLI[9]; if (a.i >= 10 && Math.hypot(a.p.x - x, a.p.z - z) < 1.3) { this.arr = this.t; if (this.n < 10) ui.sub('Pixel', 'Primo! Dai, ti aspetto!'); } }
    const r = ANELLI[this.n], d = Math.hypot(r[0] - p.x, r[1] - p.z); if (d < RAGGIO && Math.abs(this.M[0][this.n].q.y - pl.y) < 2.2) { const o = this.M[1][this.n]; V.fx.stelle(o.q.x, o.q.y + 1.2, o.q.z, 12, [0xffd25e, 0xff9ed2, 0xffffff], 2); emit('anello', this.n); this.n++; if (this.n === 10) return this._fine(); } if (this.t > 80 || d > 46) this.ferma('Gara annullata', this.t > 80 ? 'Pixel si è messo a contare le nuvole.' : 'Gli anelli erano dall’altra parte.');
  }
  /** quanto manca, per la freccia in alto */
  traguardo() { if (!this.viva || this.fase === 'fine') return null; const [x, z] = ANELLI[Math.min(9, this.n)], a = this.a, q = a.i || 1; return { x, z, t: 'Anello ' + Math.min(10, this.n + 1) + ' di 10', nota: this.t < 0 ? 'Pronti…' : this.arr ? 'Pixel è arrivato' : q > this.n + 1 ? 'Pixel è davanti' : q < this.n + 1 ? 'Sei in testa' : 'Testa a testa' }; }
  _fine() {
    const { V, pa, a } = this, s = G.s, pl = V.pl, t = +this.t.toFixed(2), vinto = !this.arr, era = s.gara, meglio = !era || t < era; this.fase = 'fine'; if (meglio) s.gara = t; ui.banner(vinto ? 'Hai vinto!' : 'Secondo posto', tempo(t) + (meglio && era ? ' · il tuo record' : ''), 3400); emit(vinto ? 'vinta' : 'persa', t); this._fra(3, () => ui.timer(null));
    if (vinto) { pl.g.fai('gioia', 2.8); V.fx.stelle(pl.p.x, pl.y + 1.2, pl.p.z, 26); const prima = !s.fatti.battuta; s.fatti.battuta = 1; if (!s.oggi.presi.includes('gara')) { s.oggi.presi.push('gara'); earn(10, 'gara'); } this._fra(2.6, () => { a.g.umore = 'triste'; this._chiudi(prima); }); } else this._fra(2.2, () => { a.g.umore = 'felice'; this._chiudi(false); a.frase = 'Bella corsa! Rivincita quando vuoi.'; a.tF = 4; }); save(true);
  }
  /** Pixel torna da chi gioca e, la prima volta che perde, glielo dice */
  _chiudi(parla) { const { V, pa, a } = this, p = V.pl.p, d = Math.atan2(a.p.x - p.x, a.p.z - p.z), via = () => { this.viva = 0; this._anelli(); a.occupato = false; if (!parla) a.att = null; }; if (!parla) return via(); let ok = 0; const fine = () => { if (ok) return; ok = 1; via(); pa.gente.parla(a); }; a.vai(p.x + Math.sin(d) * 1.2, p.z + Math.cos(d) * 1.2, { v: 4.6, fn: fine }); this._fra(4, fine); }
  ferma(t, s) { this.fase = 'fine'; this.V.pl.blocco = false; ui.timer(null); if (t) ui.toast({ t, s, ic: 'flag' }); this.viva = 0; this._anelli(); if (this.a) { this.a.stop(); this.a.occupato = false; this.a.att = null; } }
}
