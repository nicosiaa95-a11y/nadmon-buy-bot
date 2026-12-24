// La centralina: canali con il loro volume, riverbero, echi, e un modo solo per far suonare le cose.
//   musica ← bassa voce ← temi     effetti · ambiente · interfaccia · voci     → uscita → compressore dolce → soglia morbida (mai oltre −1 dB)
// Accetta qualunque contesto audio: anche uno che registra invece di suonare, così si possono misurare i volumi.
import { magazzino } from './forno.js';
import { caso } from './sintesi.js';
const { min, max, abs, hypot, exp, sqrt } = Math;
/** quanto è forte ogni canale con il cursore al massimo */
const BASE = { musica: 1.7, effetti: 1.0, ambiente: .52, ui: .62, voci: .56 }, CURSORE = { musica: 'musica', effetti: 'suoni', ambiente: 'suoni', ui: 'suoni', voci: 'parlato' };
export class Suono {
  constructor(c, { leggero = false } = {}) {
    this.c = c; this.vivi = 0; this.poi = []; this.ult = new Map(); this.r = caso(Date.now() | 0); this.orecchio = { x: 0, y: 0, z: 0, dx: 1, dz: 0 }; this.basse = new Map(); const G = this.G = (v, a) => { const n = c.createGain(); n.gain.value = v; if (a) n.connect(a); return n; };
    // uscita
    const sat = c.createWaveShaper(), N = 2049, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = abs(x); cv[i] = Math.sign(x) * (a < .62 ? a : .62 + .25 * Math.tanh((a - .62) / .25)); } sat.curve = cv; sat.connect(c.destination); const meta = G(.5, sat), com = c.createDynamicsCompressor(); com.threshold.value = -15; com.knee.value = 10; com.ratio.value = 3; com.attack.value = .008; com.release.value = .25; com.connect(meta); this.master = G(1, com); this.uscita = sat;
    // riverbero: una stanza d'aria, calcolata
    const dur = leggero ? .8 : 1.5, L = Math.floor(dur * c.sampleRate), ir = c.createBuffer(2, L, c.sampleRate), r = caso(77); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = Math.floor(.012 * c.sampleRate); i < L; i++) { const t = i / c.sampleRate, a = .55 * exp(-t * 2.6); lp += (r() * 2 - 1 - lp) * a; d[i] = lp * exp(-t * 4.3 / dur) * min(1, (t - .012) * 60); } for (const [t, g] of [[.017 + k * .004, .5], [.029 + k * .006, .35], [.043 - k * .005, .25]]) d[Math.floor(t * c.sampleRate)] += g * .4; }
    const cx = this.eco = c.createConvolver(); cx.buffer = ir; cx.connect(this.ritorno = G(.9, this.master));
    // canali
    this.k = {}; this.v = {}; for (const k in BASE) this.k[k] = G(0, this.master); for (const [k, g] of [['musica', 1], ['effetti', .10], ['voci', .07], ['ambiente', .05]]) this.k[k].connect(G(g === 1 ? 0 : g, cx)); this.duck = G(1, this.k.musica);
    // l'eco della musica passa dallo stesso volume e dalla stessa voce bassa
    this.mEco = c.createConvolver(); this.mEco.buffer = ir; this.mEco.connect(G(.9, this.duck)); this.ripeti = c.createDelay(1.6); this.ripeti.delayTime.value = .5; const fb = G(.34), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300; this.ripeti.connect(lp); lp.connect(fb); fb.connect(this.ripeti); lp.connect(G(.8, this.duck)); lp.connect(G(.3, this.mEco));
    // da dentro casa il mondo fuori si sente attutito
    this.muro = c.createBiquadFilter(); this.muro.type = 'lowpass'; this.muro.frequency.value = 18000; this.muro.Q.value = .4; this.fuori = G(1, this.muro); this.muro.connect(this.k.ambiente);
  }
  get t() { return this.c.currentTime; }
  get attivo() { return this.c.state === 'running'; }
  /** fra s secondi, sull'orologio dell'audio: chi = se torna prima del tempo, si ricomincia a contare */
  dopo(s, fn, chi) { if (chi) this.poi = this.poi.filter(q => q.chi !== chi); this.poi.push({ t: this.t + s, fn, chi }); }
  passo() { const t = this.t; for (let i = 0; i < this.poi.length; i++) if (this.poi[i].t <= t) { const [q] = this.poi.splice(i--, 1); q.fn(); } }
  /** porta un valore dove serve senza scatti */
  verso(p, v, s = .06, t = this.t) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + s); }
  /** cursori 0…1: al quadrato, e a zero è silenzio vero */
  volumi(o, subito) { for (const k in BASE) { const x = max(0, min(1, o[CURSORE[k]] ?? 1)), v = x * x * BASE[k]; this.v[k] = v; if (subito) this.k[k].gain.setValueAtTime(v, 0); else this.verso(this.k[k].gain, v); } }
  /** la musica si fa da parte: chi = motivo, q = quanto resta (1 = niente) */
  abbassa(chi, q) { if (q >= 1) this.basse.delete(chi); else this.basse.set(chi, q); const v = min(1, ...this.basse.values()); if (v === this.vB) return; const giu = v < (this.vB ?? 1); this.vB = v; const g = this.duck.gain, t = this.t; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, giu ? .09 : .30); }
  /** casa (1) o aperto (0) */
  chiuso(k) { if (k === this.kM) return; this.kM = k; const t = this.t; this.muro.frequency.setTargetAtTime(k ? 420 : 18000, t, .12); this.fuori.gain.setTargetAtTime(k ? .42 : 1, t, .15); }
  /** da un punto del mondo: quanto è forte e da che parte arriva */
  posto(x, z, rif = 5, max_ = 40, o = this.orecchio) { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); return { v: d > max_ ? 0 : 1 / (1 + (d / rif) ** 1.8) * min(1, (max_ - d) / (max_ * .3)), p: max(-.85, min(.85, (dx * o.dx + dz * o.dz) / max(3.5, d) * .85)), d }; }
  _scegli(k, L, n) { if (n !== undefined) return L[n % L.length]; const u = this.ult.get(k) ?? -1; let i = Math.floor(this.r() * L.length); if (L.length > 1 && i === u) i = (i + 1) % L.length; this.ult.set(k, i); return L[i]; }
  /** un effetto. o = {v forza, r altezza, dr e dv quanto varia, x z rif (posto nel mondo) o p (−1…1), k canale, q quando, n variante} */
  suona(n, o = {}) {
    const L = magazzino.get('r:' + n); if (!L || !this.v[o.k || 'effetti']) return null; let v = o.v ?? 1, p = o.p || 0; if (o.x !== undefined) { const q = this.posto(o.x, o.z, o.rif); v *= q.v; p = q.p; } if (v < .01 || this.vivi > 44) return null; const c = this.c, s = c.createBufferSource(), dr = o.dr ?? .05, dv = o.dv ?? .12; s.buffer = this._scegli(n, L, o.n)[1]; s.playbackRate.value = (o.r || 1) * (1 + (this.r() * 2 - 1) * dr); const g = this.G(v * (1 + (this.r() * 2 - 1) * dv)); s.connect(g); let u = g; if (abs(p) > .03 && c.createStereoPanner) { u = c.createStereoPanner(); u.pan.value = p; g.connect(u); } u.connect(o.dest || (o.k === 'ambiente' ? this.fuori : this.k[o.k || 'effetti'])); const t = max(this.t, o.q || 0); s.start(t); this.vivi++; s.onended = () => { this.vivi--; u.disconnect(); }; return { s, g };
  }
  /** un suono continuo che si accende da solo quando serve */
  ciclo(n, dest = this.fuori) { const S = this, q = { v: 0, s: null, muto: 0, vol(v, p = 0, r = 1, s = .25) { const c = S.c, t = S.t; if (v < .004) v = 0; if (!q.s) { if (!v) return; const L = magazzino.get(n[1] === ':' ? n : 'c:' + n); if (!L) return; q.s = c.createBufferSource(); q.s.buffer = L[0][1]; q.s.loop = true; q.g = S.G(0); q.s.connect(q.g); q.p = c.createStereoPanner?.() || null; if (q.p) { q.g.connect(q.p); q.p.connect(dest); } else q.g.connect(dest); q.s.start(t, S.r() * L[0][1].duration); } q.g.gain.setTargetAtTime(v, t, s); if (q.p) q.p.pan.setTargetAtTime(p, t, s); if (r !== 1) q.s.playbackRate.setTargetAtTime(r, t, s); if (v) q.muto = 0; else if (!q.muto) q.muto = t; else if (t - q.muto > 4) { q.s.stop(); (q.p || q.g).disconnect(); q.s = null; q.muto = 0; } q.v = v; } }; return q; }
}
