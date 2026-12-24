// Chi suona i temi: chiede all'arrangiatore una battuta alla volta e la mette in fila sull'orologio dell'audio, con un po' di anticipo.
import { magazzino } from './forno.js';
import { STRUMENTI } from './sintesi.js';
import { Spartito, occorre } from './spartito.js';
import { SIGLE, leggiCanto } from './temi.js';
const { min, max, abs } = Math, liscio = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// parte → [volume, posto fra sinistra e destra, riverbero, quanto conta il Rift pieno]
const PARTI = { canto: [.86, .06, .20], eco: [1.05, .30, .26], acc: [.47, -.24, .15], pad: [.21, 0, .30], vetro: [.19, .12, .5], basso: [.41, 0, .02], rit: [.60, .12, .06], luci: [.42, -.36, .45] };
const PESO = { chitarra: 1, marimba: .92, kalimba: .95, vibrafono: .85, carillon: .62, piano: .92, flauto: .62, fisarmonica: .56, archi: 1, vetro: 1, basso: 1 };
const ANTICIPO = .6;

export class Esecuzione {
  constructor(S, id, dest = S.duck, seme = 1 + Math.floor(S.r() * 1e6)) { this.S = S; this.id = id; this.sp = new Spartito(id, seme); this.out = S.G(0, dest); this.can = {}; this.ten = new Map(); this.t = -1; this.viva = 1; }
  _can(k, i) { const n = k + i; if (this.can[n]) return this.can[n]; const S = this.S, [v, p, e] = PARTI[k], g = S.G(1), u = S.c.createStereoPanner?.() || S.G(1); if (u.pan) u.pan.value = p; g.connect(u); u.connect(this.out); const eco = S.G(e); u.connect(eco); eco.connect(this._e ||= S.G(1, S.mEco)); if (k === 'canto' || k === 'luci') { const rip = S.G(1); u.connect(rip); rip.connect(this._r ||= S.G(0, S.ripeti)); } return this.can[n] = { g, v: v * (k === 'rit' ? 1 : PESO[i]), k }; }
  via(t, s = 1.2, vol = 1) { this.t = t; this.vol = vol; const g = this.out.gain; g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + s); this.S.ripeti.delayTime.setValueAtTime(this.sp.croma * 3, t); return this; }
  /** volume della musica nel posto dove ci si trova */
  volume(v, s = .4) { if (abs(v - this.vol) < .01) return; this.vol = v; const g = this.out.gain, t = this.S.t; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, s); }
  sfuma(s = 1.4) { if (!this.viva) return; this.viva = 0; const S = this.S, t = S.t, g = this.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + s); this.fine = t + s; }
  chiudi() { for (const q of this.ten.values()) try { q.s.stop(); } catch { } this.out.disconnect(); this._e?.disconnect(); this._r?.disconnect(); }
  _sorgente(b, n, m, t, d) { const S = this.S, s = S.c.createBufferSource(); s.buffer = b; if (m !== null) s.playbackRate.value = 2 ** ((m - n) / 12); const g = S.G(0); s.connect(g); return { s, g }; }
  _nota(e, t0) {
    const C = this._can(e.k, e.i), t = t0 + e.t, v = e.v ** 1.35; if (e.n === null) { const L = magazzino.get('b:' + e.i); if (!L) return; const { s, g } = this._sorgente(this.S._scegli('b' + e.i, L)[1], 0, null); g.gain.value = v; g.connect(C.g); s.start(t); s.onended = () => g.disconnect(); return; }
    const L = magazzino.get('s:' + e.i); if (!L) return; const I = STRUMENTI[e.i]; let b = L[0]; for (const q of L) if (abs(q[0] - e.n) < abs(b[0] - e.n)) b = q; const f = t + e.d;
    if (e.lega) { const k = e.k + e.n, q = this.ten.get(k); if (q && abs(q.f - t) < .09) { const p = q.g.gain; p.cancelScheduledValues(q.f - .02); p.setTargetAtTime(0, f, I.regge / 3); q.s.stop(f + I.regge * 2.2); q.f = f; return; } const { s, g } = this._sorgente(b[1], b[0], e.n); s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + I.sale); g.gain.setTargetAtTime(0, f, I.regge / 3); g.connect(C.g); s.start(t, (e.n * .37) % 3); s.stop(f + I.regge * 2.2); const h = { s, g, f }; this.ten.set(k, h); s.onended = () => { g.disconnect(); if (this.ten.get(k) === h) this.ten.delete(k); }; return; }
    const { s, g } = this._sorgente(b[1], b[0], e.n), rel = I.regge ? I.regge / 3 : .09; g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, f, rel); g.connect(C.g); s.start(t); s.stop(f + rel * 7); s.onended = () => g.disconnect();
  }
  /** mette in fila le battute che cominciano prima di `fino` */
  programma(fino, st) {
    while (this.viva && this.t < fino) { const b = this.sp.battuta(st), t = this.t, P = st.pieno; for (const e of b.N) this._nota(e, t); this.ora = b; this.t += b.d;
      // chi si sente, secondo l'andamento: cambia piano, sulle battute
      const L = { acc: .78 + .22 * P, pad: .25 + .75 * liscio(.1, .6, P), basso: .7 + .3 * P, rit: .45 + .55 * P, luci: liscio(.55, .85, P), vetro: liscio(.15, .7, st.aurora) }; for (const k in this.can) { const c = this.can[k]; c.g.gain.setTargetAtTime(c.v * (L[c.k] ?? 1), max(this.S.t, t), .6); } this._r?.gain.setTargetAtTime(.05 + .30 * st.pianeta, max(this.S.t, t), 1); }
  }
}

export class Musica {
  constructor(S) { this.S = S; this.att = null; this.vecchie = []; this.st = { pieno: .6, aurora: 0, pianeta: 0 }; this.vuole = null; this.vol = 1; this.tono = 0; }
  /** la musica giusta per adesso: se è già quella non succede niente. pausa = silenzio fra una e l'altra */
  vai(id, { pausa = .5, sfuma = 1.6 } = {}) { if (id === this.vuole) return; this.vuole = id; if (this.att) { this.att.sfuma(sfuma); this.vecchie.push(this.att); this.att = null; this.da = this.S.t + sfuma * .8 + pausa; } else this.da = this.S.t + .08; this.pronta = null; if (id) { const L = occorre(id), v = id; magazzino.serve(L).then(() => { if (this.vuole === v) this.pronta = v; }); } }
  volume(v) { this.vol = v; this.att?.volume(v); }
  passo() { const t = this.S.t; this.vecchie = this.vecchie.filter(e => t < e.fine + .1 || (e.chiudi(), false)); if (this.pronta && !this.att && t + ANTICIPO > this.da) { this.att = new Esecuzione(this.S, this.pronta).via(max(this.da, t + .06), 1.2, this.vol); this.pronta = null; } this.att?.programma(t + ANTICIPO, this.st); if (this.att) this.tono = this.att.sp.tonica; }
  /** suoneria breve nella tonalità della musica, che intanto si abbassa. Restituisce quanto dura */
  sigla(n, v = 1, dest = this.S.k.musica, q = this.S.t + .02) {
    const G = SIGLE[n], S = this.S, tr = this.att ? (this.tono + 5) % 12 - 5 : 0; let fine = 0; const u = S.G(v * .74, dest), e = S.G(.16); u.connect(e); e.connect(S.eco); for (const [i, ot, testo, f] of G.L) { const L = magazzino.get('s:' + i); if (!L) continue; let t = 0; const p = S.c.createStereoPanner?.() || S.G(1); if (p.pan) p.pan.value = { carillon: .25, chitarra: -.2, kalimba: -.1 }[i] || 0; p.connect(u); for (const b of leggiCanto(testo)) { for (const x of b) x.n.forEach((m0, j) => { const m = m0 + 12 * ot + tr; let b = L[0]; for (const q of L) if (abs(q[0] - m) < abs(b[0] - m)) b = q; const s = S.c.createBufferSource(), g = S.G(f * PESO[i] * (x.t % 2 ? .82 : 1) * .72), a = q + (t + x.t) * G.passo + j * .011; s.buffer = b[1]; s.playbackRate.value = 2 ** ((m - b[0]) / 12); s.connect(g); g.connect(p); s.start(a); const reg = STRUMENTI[i].regge; if (reg) { g.gain.setTargetAtTime(0, a + x.d * G.passo, reg / 3); s.stop(a + x.d * G.passo + reg * 2.4); } fine = max(fine, a + x.d * G.passo - q); }); t += b.dura; } }
    if (dest === S.k.musica) { S.abbassa('sigla', .34); S.dopo(fine + .25, () => S.abbassa('sigla', 1), 'sigla'); } S.dopo(fine + 4, () => { u.disconnect(); e.disconnect(); }); return fine;
  }
}
/** sempre pronti: servono alle suonerie */
export const FISSI = ['s:marimba', 's:kalimba', 's:carillon', 's:chitarra', 's:fisarmonica'];
