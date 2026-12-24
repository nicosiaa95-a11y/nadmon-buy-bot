// Gli abitanti del Rift: escono di casa, seguono la loro giornata, si siedono, corrono, suonano, salutano e dicono la loro sull'andamento.
import { PEOPLE, IDP } from '../data/people.js';
import { VISITE, casaDi } from '../data/homes.js';
import { G, cleanHome } from '../state.js';
import { ui } from '../ui/ui.js';
import { trend } from '../world/trend.js';
import { emit, wrap } from '../core/util.js';
import { T_ } from '../motore/effetti.js';
import { Passante, porta } from './passante.js';
import { sedute, libero } from './sedute.js';
const RAD = Math.PI / 180, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, R = Math.random, pesca = L => L[Math.floor(R() * L.length)];
class Abitante extends Passante {
  constructor(V, id, i) { const d = PEOPLE[id]; super(V, d.look, { seme: i * 7.31 + 2, passo: d.passo, scala: id === 'cometa' ? .94 : id === 'bullone' ? 1.05 : id === 'pixel' ? .96 : 1 }); this.id = id; this.d0 = d; this.edificio = V.W.posti[d.casa]; this.att = null; this.i = 0; this.t = 0; this.tG = 4 + R() * 9; this.frase = null; this.tF = 0; this.stato = ''; this.saluto = 0; this.g.umore = 'calmo'; }
  /** che cosa deve fare a quest'ora */
  adesso(ora) { const g = this.d0.giorno, s = this.d0.secca; let k = g.length - 1; for (let i = 0; i < g.length; i++) if (ora >= g[i][0]) k = i; if (s && g[k][1] === 'sta' && this.V.W.yLago < .1 - (this.att === s ? 0 : .35)) return s; return g[k]; }
  /** ore di sonno: in casa, ma non apre */
  dorme(ora = this.V.ora) { const [a, b] = this.d0.sonno; return this.dentro && (a < b ? ora >= a && ora < b : ora >= a || ora < b); }
  cosa(a = this.att) { return typeof a[0] === 'number' ? { f: a[1], P: a.slice(2) } : { f: a[0], P: a.slice(1) }; }
  /** subito al suo posto (inizio partita) */
  colloca(ora) { const a = this.att = this.adesso(ora), { f, P } = this.cosa(); this.i = 0; this.t = R() * 14; this.stato = ''; this.stop(); this._lascia(); if (f === 'casa') { this.metti(this.edificio.p[0], this.edificio.p[2]); this.nascondi(); this._scrivi(); return; } this.dentro = false; const p = P[0]; this.metti(p[0], p[1], (p[2] || 0) * RAD); if (f === 'panca') { const s = libero(this.V.sedute, p[0], p[1]); if (s) { this.siedi(s); this.salto = null; this.yaw = this.g.yaw = this.g.yp = s.yaw; } } else if (f === 'ascolta') this._ascolta(p); else if (f === 'palco') this.stato = 'suona'; return a; }
  _ascolta(p) { const o = this.V.W.posti.palco; this.gira = Math.atan2(o.p[0] - p[0], o.p[2] - p[1]); this.stato = 'ascolta'; }
  parti() { this.stato = ''; if (this.dentro) { if (this.cosa().f === 'casa') return; this.varca(this.edificio, false, () => this.prossimo()); } else this.prossimo(); }
  prossimo() {
    const { f, P } = this.cosa(); if (f === 'casa') { const o = this.edificio, q = porta(o); this.vai(q.fuori.x, q.fuori.z, { yaw: q.yaw + Math.PI, fn: () => this.varca(o, true) }); return; }
    const p = P[this.i % P.length]; if (f === 'panca') { const s = libero(this.V.sedute, p[0], p[1]); if (!s) { this.vai(p[0] + 1.1, p[1] + .9, { yaw: R() * 6 }); return; } this.vai(s.ux, s.uz, { fn: () => { if (!s.chi) this.siedi(s); } }); return; }
    this.vai(p[0], p[1], { yaw: p[2] === undefined ? null : p[2] * RAD, v: f === 'corre' ? 4.1 : 0, fn: () => { this.t = p[3] ?? 0; if (f === 'ascolta') this._ascolta(p); if (f === 'palco') this.stato = 'suona'; } });
  }
}
export class Abitanti {
  constructor(V, partita) {
    this.V = V; this.pa = partita; V.sedute ||= sedute(V.W); this.L = IDP.map((id, i) => { const a = new Abitante(V, id, i); V.gente.push(a); a.metti(a.edificio.p[0], a.edificio.p[2]).nascondi(); a._scrivi(); return a; }); this.per = Object.fromEntries(this.L.map(a => [a.id, a])); this.tB = 6; this.segno = () => null; this.era = null; this.parlante = null;
    const A = partita.az; for (const a of this.L) { A.aggiungi({ id: 'p_' + a.id, pos: () => ({ x: a.p.x, y: a.sede ? a.sede.ay : a.y, z: a.p.z }), r: 2.0, h: 1.75, peso: -.35, t: () => 'Parla con ' + a.d0.nome, ic: 'chat', se: () => !a.dentro && !a.soglia && !a.occupato && !this.parlante, fn: () => this.parla?.(a) }); const q = porta(a.edificio); A.aggiungi({ id: 'porta_' + a.id, x: q.fuori.x, y: a.edificio.p[1], z: q.fuori.z, r: 1.15, h: 1.7, peso: 0, t: () => a.dentro || !G.s.amici[a.id] ? 'Bussa' : 'Entra', ic: 'door', se: () => !a.soglia, fn: () => this.bussa(a) }); }
  }
  /** tutti al loro posto, secondo l'ora */
  colloca() { for (const a of this.L) if (!a.occupato) a.colloca(this.V.ora); this.era = this.V.ora; }
  /** se è in casa e sveglio si entra; se è fuori, chi lo conosce trova la porta aperta */
  bussa(a) {
    const n = a.d0.nome, noto = G.s.amici[a.id]; this.V.pl.g.fai('prende', .5); emit('bussa', a); if (a.dorme()) return ui.sub('', pesca(['Da dentro si sente russare. Con ritmo.', '«Zzz… ancora cinque minuti…»', n + ' dorme. Meglio ripassare più tardi.'])); if (!a.dentro && !noto) return ui.sub('', n + ' è in giro. ' + this.dove(a));
    if (a.dentro) ui.sub('', pesca(['«Avanti, è aperto!»', '«Entra, entra!»', '«Chi è? Anzi, non importa: vieni!»']), 1800); this.pa.nido.entra({ ...VISITE[a.id], id: a.id, nome: n, o: a.edificio, casa: cleanHome(casaDi(a.id, G.s.side)), ospite: a.dentro ? a : null, dove: this.dove(a) });
  }
  /** dove si trova, in parole */
  dove(a) { if (a.dentro) return a.dorme() ? 'In casa, dorme.' : 'In casa: bussa pure.'; return zona(a.p); }
  passo(dt, V) {
    const ora = V.ora, fase = trend.phase?.id || 'piena', pl = V.pl, C = pl.p, vivo = G.scena === 'mondo'; if (this.era === null || Math.abs(ora - this.era) > .6 && Math.abs(ora - this.era) < 23.4) this.colloca(); this.era = ora;
    for (const a of this.L) {
      const g = a.g, parla = this.parlante === a || a.occupato; if (!parla && !a.soglia) { const s = a.adesso(ora); if (s !== a.att) { a.att = s; a.i = 0; a.t = 0; a.parti(); } else if (!a.cammina && !a.dentro && !a.poi) { const { f, P } = a.cosa(); if ((f === 'sta' || f === 'corre') && P.length > 1 && (a.t -= dt) <= 0 && (a.d > 3 || f === 'corre')) { a.i++; a.prossimo(); } else if (f === 'panca' && !a.sede && (a.t -= dt) <= 0) { a.t = 20; a.prossimo(); } } }
      a.passo(dt, a.stato === 'suona' ? { tiene: null } : {}); if (a.dentro) { a.frase = null; continue; }
      const d = a.d; g.guarda = null; if (d < 5.5 && vivo && !(a.stato === 'suona' && !parla)) g.guarda = { x: C.x, y: pl.y + .98 * pl.g.scala, z: C.z }; else if (d < 30 && !a.cammina) { if ((a.tO = (a.tO || 0) - dt) < 0) { a.tO = 2 + R() * 4; const o = a.yaw + (R() - .5) * 1.7; a.oss = { x: a.p.x + Math.sin(o) * 5, y: a.y + .7 + R() * 1.6, z: a.p.z + Math.cos(o) * 5 }; } g.guarda = a.oss; }
      if (d > 34 || parla) continue; if (a.stato === 'suona' || a.stato === 'ascolta') { if ((a.tG -= dt) < 0) { a.tG = a.stato === 'suona' ? 7 : 5 + R() * 7; g.fai(a.stato === 'suona' ? 'balla' : pesca(['balla', 'balla', 'applaude']), a.stato === 'suona' ? 7.2 : 3 + R() * 3); } if (a.stato === 'suona' && (a.tN = (a.tN || 0) - dt) < 0) { a.tN = .7; V.fx.simbolo(T_.NOTA, a.p.x, a.y + 1.5, a.p.z, pesca([0xff8fd0, 0x7de9f5, 0xffd76a, 0xb99bff]), .32); } } else if (!a.cammina && (a.tG -= dt) < 0) { a.tG = 9 + R() * 14; if (d > 2.4) { if (!a.sede) g.fai(pesca(a.d0.gesti), 2.2 + R() * 1.6); else if (R() < .5) g.fai('pensa', 2.6); } }
      // saluta chi si avvicina, una volta ogni tanto
      if (vivo && (a.saluto -= dt) < 0 && d < 5 && d > 1.4 && Math.abs(a.y - pl.y) < 2 && !pl.nuota) { a.saluto = 70 + R() * 40; if (!a.cammina) { if (!a.sede && a.stato !== 'suona') a.gira = Math.atan2(C.x - a.p.x, C.z - a.p.z); g.fai('saluta', 1.7); g.umore = 'felice'; a.tU = 4; emit('ciao', a); } } if (a.tU > 0 && (a.tU -= dt) <= 0) g.umore = 'calmo';
    }
    if (vivo) this._battute(dt, fase, ora);
  }
  /** pensieri ad alta voce, uno alla volta, solo se c'è qualcuno ad ascoltare */
  _battute(dt, fase, ora) { for (const a of this.L) if (a.frase && (a.tF -= dt) <= 0) a.frase = null; if (this.parlante || this.pa.az.scelto || (this.tB -= dt) > 0) return; this.tB = 2; const v = this.L.filter(a => !a.dentro && a.d < 13 && a.d > 1.2 && a !== this.ultimo && !a.frase); if (!v.length) return; const a = pesca(v), b = a.d0.batt, L = [...(b[fase] || []), ...((ora > 19 || ora < 4) && b.sera || [])].filter(t => t !== a.detta); if (!L.length) return; a.frase = a.detta = pesca(L); a.tF = 2.6 + a.frase.length * .055; a.g.parla = 1 + a.frase.length * .02; this.ultimo = v.length > 1 ? a : null; this.tB = 13 + R() * 14; emit('battuta', a); }
  /** nomi, fumetti e segni sopra le teste */
  mostra() { const V = this.V, sc = this.pa.az.scelto?.id; for (const a of this.L) { if (a.dentro || this.parlante || sc === 'p_' + a.id) continue; const d = a.d, m = this.segno(a.id), n = d < 6.5; if (!(n || a.frase && d < 16 || m && d < 30)) continue; const s = V.schermo(a.p.x, a.y + (a.sede ? 1.2 : 1.52) * a.g.scala + (a.g.look.hat ? .16 : 0), a.p.z); if (!s || s.x < -80 || s.x > V.R.L + 80 || s.y < 0 || s.y > V.R.A + 60) continue; ui.tag('p_' + a.id, { n: n ? a.d0.nome : '', say: d < 16 && !sc ? a.frase : '', mark: m && !a.frase ? m : '', x: s.x, y: s.y, d: s.d, s: cl(12.5 / s.d, .62, 1.05), a: cl((n ? 7 : 31) - d) }); } }
  /** per la mappa */
  segni() { return this.L.filter(a => !a.dentro).map(a => [a.id, a.p.x, a.p.z, a.d0.tinta]); }
}
/** chi gioca non passa attraverso le persone: si spostano un po' tutti e due */
const ZONE = [['in piazza', -22, 0, 8], ['davanti alla colonia', -22, -11, 5], ['alla sartoria', -24.7, 11.6, 4], ['all’emporio', -24.4, 20.5, 6], ['al molo', -1, 32, 9], ['vicino all’Approdo', -18, 38, 7], ['sulle Terrazze', -44, 4, 15], ['al palco', 37, -18, 8], ['al Grande Arco', 42, 5, 10], ['sulla spiaggia a est', 52, 18, 13], ['all’Osservatorio', 24, -48, 9], ['sul fondale del lago', 16, 8, 12], ['sulla riva', -14, 7, 6]];
/** un punto del Rift, in parole */
export const zona = p => { let b = 'a passeggio', q = 1; for (const [t, x, z, r] of ZONE) { const d = Math.hypot(p.x - x, p.z - z) / r; if (d < q) { q = d; b = t; } } return 'È ' + b + '.'; };
export function scosta(V) { const c = V.pl.c, p = c.p; if (V.pl.seduto || c.aria) return; for (const a of V.gente) { if (a.dentro || a.remoto || a.sede || a.d > 1.2 || Math.abs(a.y - p.y) > 1) continue; const dx = p.x - a.p.x, dz = p.z - a.p.z, d = Math.hypot(dx, dz), m = .56; if (d >= m || d < 1e-4) continue; const e = (m - d) / d, k = a.cammina ? .7 : 1; p.x += dx * e * k; p.z += dz * e * k; V.F.spingi(p, c.r, c.h, c.gradino, true); if (a.cammina) { a.p.x -= dx * e * .3; a.p.z -= dz * e * .3; } } }
export { wrap };
