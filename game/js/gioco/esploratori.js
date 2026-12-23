// Gli esploratori: gatti di passaggio, tanti quanti ne chiama l'andamento. Escono dalla capsula dell'Approdo, girano, leggono il tabellone,
// si siedono, ballano al concerto, rispondono al saluto e poi ripartono. Non sono persone vere: i giocatori veri hanno l'etichetta azzurra.
import { G, earn } from '../state.js';
import { ui } from '../ui/ui.js';
import { trend } from '../world/trend.js';
import { emit } from '../core/util.js';
import { T_ } from '../motore/effetti.js';
import { randomOutfit } from '../data/wardrobe.js';
import { Passante, porta } from './passante.js';
import { libero } from './sedute.js';
const RAD = Math.PI / 180, R = Math.random, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, pesca = L => L[Math.floor(R() * L.length)];
export const TETTO = { bassa: 5, media: 8, alta: 12 };
const NOMI = ['Briciola', 'Zenzero', 'Nuvola', 'Baffo', 'Miele', 'Sirio', 'Timo', 'Perla', 'Astro', 'Pepe', 'Mirtillo', 'Cannella', 'Orsa', 'Quasar', 'Nocciola', 'Pulsar', 'Ambra', 'Brio', 'Cirro', 'Lince', 'Nox', 'Rubino', 'Fusa', 'Gomitolo', 'Pallina', 'Eclisse', 'Tuono', 'Ruga', 'Polline', 'Bisbiglio', 'Zaffera', 'Titania', 'Lampo', 'Muschio', 'Ondina', 'Fiocco'];
// dove si va: [x, z, gradi (null = come capita), che cosa si fa, dispersione in metri, quanti al massimo, condizione]
const POSTI = [
  ['piazza', -22, 0, null, 'fontana', 3.5, 3], ['tabellone', -18.65, 4.65, 130, 'legge', .6, 2], ['panchina', -22, 4, null, 'panca', 22, 5], ['sartoria', -24.6, 12.6, 270, 'guarda', .8, 2], ['emporio', -24.0, 21.8, 270, 'guarda', .8, 2], ['colonia', -20.4, -9.0, 190, 'guarda', 1.2, 2],
  ['riva', -13.2, 23.5, 80, 'terra', 1.0, 2], ['molo', -1.2, 32, 60, 'panca', 13, 3], ['molo', 2.4, 32.4, 90, 'guarda', .5, 1], ['approdo', -16.6, 40.8, 60, 'guarda', 1.4, 2], ['terrazze', -41.4, 3.2, 95, 'guarda', 1.2, 2], ['soglia', -50.2, -9.4, 245, 'guarda', 1.0, 2], ['cascata', -13.6, -38.6, 180, 'guarda', 1.2, 2],
  ['palco', 37.2, -15.2, 170, 'palco', 2.6, 5], ['arco', 40.2, 4.6, 250, 'guarda', 1.2, 2], ['spiaggia', 50.6, 17.6, 90, 'terra', 1.6, 2], ['spiaggia', 53.0, 24.6, 100, 'guarda', 1.2, 2], ['osservatorio', 24.8, -47.6, 185, 'guarda', 1.8, 2],
  ['fondale', 14.6, 9.6, null, 'cerca', 2.4, 3, W => W.yLago < -.38], ['fondale', 6.6, 12.4, null, 'cerca', 2.0, 2, W => W.yLago < -.38],
].map(([id, x, z, g, f, r, n, se]) => ({ id, x, z, g, f, r, n, se }));
const DICE = {
  secca: ['Il lago è sparito! Ah no, è laggiù in fondo.', 'Si può scendere? Io scendo.', 'Il fondale brilla. Qualcuno l’ha lucidato.'], risalita: ['Guarda come sale!', 'Meglio togliersi dal fondale.', 'Il tabellone non sta fermo un attimo.'],
  piena: ['Quanta acqua, oggi!', 'Queste luci nel cielo le avevo viste solo in foto.', 'Da qui il lago non finisce più.'], riflusso: ['Sta calando. Prima arrivava fin qui.', 'Torno quando risale.', 'Peccato, ci stavo quasi per nuotare.'], sera: ['Di notte i cristalli si vedono meglio.', 'C’è musica, laggiù.', 'Quante finestre accese.'],
  legge: ['Ah, ecco perché il cielo è così.', 'Quattro lancette e ci capisco qualcosa anch’io.', 'La linea azzurra è il lago, giusto?'], palco: ['Un’altra! Un’altra!', 'Questa la conosco!', 'Senti che bassi.'], fontana: ['Ho espresso un desiderio. Non te lo dico.', 'La luna della fontana gira o è una mia impressione?'], cerca: ['Un bullone! Ah, è una conchiglia.', 'Qui sotto fa fresco.'],
  arriva: ['Eccomi qua!', 'Finalmente il Rift!', 'È più grande che in foto.', 'Che viaggio. Ho ancora la coda che trema.'], parte: ['Devo ripartire. A presto!', 'Torno a casa. Ciao, Rift!'],
  ciao: ['Ciao! È la mia prima volta qui.', 'Ciao! Ma quella è Nebula? Quella vera?', 'Ehi! Bello il tuo zaino. O la tua giacca. Insomma, bello.', 'Ciao! Sai dov’è il molo?', 'Piacere! Io giro senza mappa. Si vede?', 'Ciao! Mi hanno detto di provare la zuppa delle Terrazze.', 'Ciao! Hai visto che cielo?', 'Buona passeggiata!'],
};
class Esploratore extends Passante {
  constructor(V, nome, look) { super(V, look, { seme: R() * 100, passo: 1.25 + R() * .5, scala: .92 + R() * .13 }); this.nome = nome; this.d0 = { nome, voce: .72 + R() * .8 }; this.att = null; this.t = 0; this.tG = 3 + R() * 6; this.frase = null; this.tF = 0; this.salutato = false; this.vita = 150 + R() * 260; this.via_ = false; this.g.umore = 'calmo'; }
  di(t) { this.frase = t; this.tF = 2.4 + t.length * .055; this.g.parla = .8 + t.length * .022; emit('battuta', this); }
  /** un posto dove andare: vario, non affollato, meglio se dalle parti di chi gioca */
  sceglie(L, sera) { const { V, p } = this, C = V.pl.p; let b = null, q = -1; for (const o of POSTI) { if (o === this.att || o.se && !o.se(V.W) || o.f === 'palco' && !sera && R() < .7) continue; let n = 0; for (const a of L) if (a !== this && a.att === o) n++; if (n >= o.n) continue; const d = Math.hypot(o.x - p.x, o.z - p.z), e = Math.hypot(o.x - C.x, o.z - C.z), w = R() * (1 / (1 + d / 34)) * (e < 30 ? 1.5 : 1) * (o.f === 'palco' && sera ? 2.4 : 1) * (1 - n / o.n * .5); if (w > q) { q = w; b = o; } } return b || POSTI[0]; }
  /** il punto preciso: attorno alla fontana, davanti a una vetrina, su una panchina libera */
  punto(o) { const F = this.V.F, k = { x: o.x, y: 0, z: o.z }; if (o.f === 'panca') { const s = libero(this.V.sedute, o.x + (R() - .5) * o.r, o.z + (R() - .5) * o.r, 16); if (s) return { x: s.ux, z: s.uz, yaw: null, s }; } if (o.f === 'fontana') { const a = R() * 6.283; k.x += Math.sin(a) * o.r; k.z += Math.cos(a) * o.r; k.yaw = a + Math.PI; } else { const a = R() * 6.283, r = Math.sqrt(R()) * o.r; k.x += Math.sin(a) * r; k.z += Math.cos(a) * r; k.yaw = o.g === null ? R() * 6.283 : (o.g + (R() - .5) * 24) * RAD; } k.y = F.quota(k.x, k.z, 14); F.spingi(k, .34, 1.2, .46, true); return k; }
  fa(o) { this.t = o.f === 'panca' || o.f === 'terra' ? 22 + R() * 26 : 9 + R() * 17; this.tG = 1.5 + R() * 4; this.qui = o.f; }
  prossimo(L, sera) { const o = this.att = this.sceglie(L, sera), k = this.punto(o); this.qui = null; this.vai(k.x, k.z, { yaw: k.yaw, fn: () => { if (k.s && !k.s.chi) this.siedi(k.s); this.fa(o); } }); }
  colloca(L, sera) { const o = this.att = this.sceglie(L, sera), k = this.punto(o); this.metti(k.x, k.z, k.yaw ?? R() * 6.283); if (k.s) { this.siedi(k.s); this.salto = null; this.yaw = this.g.yaw = this.g.yp = k.s.yaw; } this.fa(o); this.t *= R(); }
}
export class Esploratori {
  constructor(V, partita) { this.V = V; this.pa = partita; this.L = []; this.t = 1; this.tB = 9; this.n = 0; this.ospiti = 0; this.libere = NOMI.slice().sort(() => R() - .5); this.pronti = 0; }
  /** quanti gatti in giro: chi tiene NCAT, entro ciò che il dispositivo regge; i giocatori veri prendono il loro posto */
  quanti() { const h = trend.view.holders, m = Math.max(2, (TETTO[this.V.R.ql] ?? 8) - this.ospiti); return h < 1 ? 0 : Math.max(1, Math.round(cl(h / 28) * m)); }
  _nuovo() { const nome = this.libere.shift() || 'Ospite'; const a = new Esploratore(this.V, nome, randomOutfit()); a.id = 'e' + this.n++; this.L.push(a); this.V.gente.push(a); this.pa.az.aggiungi({ id: a.id, pos: () => ({ x: a.p.x, y: a.sede ? a.sede.ay : a.y, z: a.p.z }), r: 1.75, h: 1.7, peso: -.05, t: () => 'Saluta ' + a.nome, ic: 'hand', se: () => !a.dentro && !a.soglia && !(a.tS > 0) && !this.pa.gente.parlante && !this.pa.gara.viva, fn: () => this.saluta(a) }); return a; }
  _via(a) { this.L.splice(this.L.indexOf(a), 1); const i = this.V.gente.indexOf(a); if (i >= 0) this.V.gente.splice(i, 1); this.pa.az.togli(a.id); this.libere.push(a.nome); a.addio(); }
  sera() { const o = this.V.ora; return o >= 17 && o < 24; }
  /** inizio: tutti già in giro */
  colloca() { const n = this.quanti(); while (this.L.length < n) this._nuovo().colloca(this.L, this.sera()); this.pronti = 1; }
  arriva() { const V = this.V, o = V.W.posti.capsula, a = this._nuovo(), q = porta(o); a.p.set(q.dentro.x, 0, q.dentro.z); a.d = Math.hypot(a.p.x - V.pl.p.x, a.p.z - V.pl.p.z); if (a.d < 46) V.fx.stelle(q.fuori.x, V.F.quota(q.fuori.x, q.fuori.z, 14) + .9, q.fuori.z, 16, [0xffe08a, 0x9fe8ff, 0xffffff], 2.2); a.varca(o, false, () => { if (a.d < 20) a.di(pesca(DICE.arriva)); a.prossimo(this.L, this.sera()); }); emit('arrivo', a); }
  parte(a) { const o = this.V.W.posti.capsula, q = porta(o); a.via_ = true; a.att = a.qui = null; if (a.d < 12) a.di(pesca(DICE.parte)); a.vai(q.fuori.x, q.fuori.z, { yaw: q.yaw + Math.PI, fn: () => { if (a.d < 46) this.V.fx.stelle(q.dentro.x, a.y + .9, q.dentro.z, 12, [0xffe08a, 0x9fe8ff, 0xffffff], 1.6); a.varca(o, true, () => { a.finito = 1; }); } }); }
  saluta(a) { const V = this.V, pl = V.pl, d = Math.atan2(a.p.x - pl.p.x, a.p.z - pl.p.z); pl.yaw = d; pl.g.fai('saluta', 1.6); a.fermo = Math.max(a.fermo, 3.2); if (!a.sede && a.qui !== 'terra') a.gira = d + Math.PI, a.volto = d + Math.PI; a.tS = 4.5; a.g.fai('saluta', 1.7); a.g.umore = 'felice'; a.di(pesca(DICE.ciao.filter(t => t !== this.detta))); this.detta = a.frase; if (!a.salutato) { a.salutato = true; G.s.salutati++; earn(1, 'saluto'); V.fx.simbolo(T_.CUORE, a.p.x, a.y + 1.5, a.p.z, 0xff7ab8, .3); } emit('saluto', a); }
  passo(dt, V) {
    const pl = V.pl, C = pl.p, vivo = G.scena === 'mondo', sera = this.sera(), L = this.L; if (!this.pronti) { if (!V.vestitiQui && (this.t0 = (this.t0 || 0) + dt) < 4) return; this.colloca(); }
    if ((this.t -= dt) < 0) { this.t = 3.5 + R() * 4; const n = this.quanti(), q = L.filter(a => !a.via_).length; if (q < n) this.arriva(); else { const v = q > n ? L.filter(a => !a.via_ && a.qui !== null).sort((a, b) => b.d - a.d)[0] : L.find(a => a.vita < 0 && !a.via_ && a.qui !== null && a.d > 9); if (v) this.parte(v); } }
    for (let i = L.length - 1; i >= 0; i--) {
      const a = L[i], g = a.g; if (a.finito) { this._via(a); continue; } a.vita -= dt; if (a.frase && (a.tF -= dt) <= 0) a.frase = null; if (a.tS > 0 && (a.tS -= dt) <= 0) { g.umore = 'calmo'; a.volto = null; }
      if (a.qui && !a.cammina && !a.soglia && !a.poi && a.fermo <= 0 && (a.t -= dt) <= 0 && !(a.d < 2.2 && vivo)) a.prossimo(L, sera); else if (a.att?.se && !a.att.se(V.W) && !a.cammina && a.qui) a.prossimo(L, sera); // l'acqua risale: via dal fondale
      a.passo(dt, a.qui === 'terra' && !a.cammina ? { siede: 2 } : {}); if (a.dentro) continue; const d = a.d; g.guarda = null; if (d > 32) continue;
      // con chi sta parlando? con chi gioca se è vicino, altrimenti con un altro gatto fermo lì accanto
      let c = null; if (vivo && (a.tS > 0 || d < 3.4)) c = [C.x, pl.y + .98 * pl.g.scala, C.z]; else if (!a.cammina && !a.soglia) { let q = 2.7; for (const b of V.gente) if (b !== a && !b.dentro && !b.cammina && Math.abs(b.p.x - a.p.x) < q && Math.abs(b.p.z - a.p.z) < q) { const e = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z); if (e < q) { q = e; c = [b.p.x, b.y + (b.sede ? .75 : .95) * b.g.scala, b.p.z]; } } if (c && R() < dt * .16) g.parla = 1 + R() * 1.4; if (!c || a.qui === 'legge' || a.qui === 'fontana') { if ((a.tO = (a.tO || 0) - dt) < 0) { a.tO = 2 + R() * 4; const o = a.yaw + (R() - .5) * 1.4; a.oss = [a.p.x + Math.sin(o) * 5, a.y + .8 + R() * 1.7, a.p.z + Math.cos(o) * 5]; } c = a.oss; } } if (c) g.guarda = { x: c[0], y: c[1], z: c[2] };
      if (!a.cammina && a.qui && (a.tG -= dt) < 0 && !(a.tS > 0)) { const f = a.qui; a.tG = 7 + R() * 11; if (f === 'palco' && sera) { g.fai(pesca(['balla', 'balla', 'applaude', 'gioia']), 4 + R() * 3); a.tG = 5 + R() * 4; if (R() < .3) V.fx.simbolo(T_.NOTA, a.p.x, a.y + 1.5, a.p.z, pesca([0xff8fd0, 0x7de9f5, 0xffd76a]), .28); } else if (f === 'cerca') g.fai(pesca(['prende', 'prende', 'pensa']), 1.4); else if (f !== 'panca' && f !== 'terra') g.fai(pesca(['pensa', 'mostra', 'pensa', 'gioia']), 1.8 + R()); }
    }
    if (vivo && !this.pa.gente.parlante && !this.pa.az.scelto && (this.tB -= dt) < 0) { this.tB = 2.5; const v = L.filter(a => a.d < 11 && a.d > 1.5 && !a.frase && !a.dentro && !a.soglia); if (v.length) { const a = pesca(v), T = a.qui && DICE[a.qui] && (a.qui !== 'palco' || sera) && R() < .6 ? DICE[a.qui] : sera && R() < .4 ? DICE.sera : DICE[trend.phase?.id || 'piena'], t = pesca(T.filter(x => x !== this.ultima)); if (t) { a.di(this.ultima = t); this.tB = 15 + R() * 16; } } }
  }
  mostra() { const V = this.V; const sc = this.pa.az.scelto?.id; if (this.pa.gente.parlante) return; for (const a of this.L) { if (a.dentro || sc === a.id) continue; const d = a.d, n = d < 4.4; if (!(n || a.frase && d < 15)) continue; const s = V.schermo(a.p.x, a.y + (a.sede ? 1.2 : a.qui === 'terra' && !a.cammina ? 1.28 : 1.52) * a.g.scala + (a.g.look.hat ? .16 : 0), a.p.z); if (!s || s.x < -80 || s.x > V.R.L + 80 || s.y < 0 || s.y > V.R.A + 60) continue; ui.tag(a.id, { n: n ? a.nome : '', say: sc && !(a.tS > 0) ? '' : a.frase, cls: 'es', x: s.x, y: s.y, d: s.d, s: cl(12.5 / s.d, .62, 1), a: cl((n ? 5 : 16) - d) }); } }
  segni() { return this.L.filter(a => !a.dentro).map(a => [a.id, a.p.x, a.p.z, '#fff8ec']); }
}
