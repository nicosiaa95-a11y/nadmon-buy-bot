// La partita: luoghi da scoprire, panchine, tabellone, gesti, la scia che guida, salvataggio. Tiene insieme mondo e interfaccia.
import { G, save, earn } from '../state.js';
import { ui } from '../ui/ui.js';
import { LUOGHI } from '../ui/mappa.js';
import { GESTI } from '../ui/pannelli.js';
import { I } from '../core/input.js';
import { emit, on, wrap } from '../core/util.js';
import { trend } from '../world/trend.js';
import { Azioni } from './azioni.js';
import { Osserva } from './osserva.js';
import { Tabellone } from './tabellone.js';
import { Abitanti } from './abitanti.js';
import { sedute } from './sedute.js';
import { porta } from './passante.js';
import { Dialogo } from './dialogo.js';
import { Cose } from './cose.js';
import { Gara } from './gara.js';
import { Esploratori } from './esploratori.js';
import { SCAMBI, pronto } from './scambi.js';
import { fatta, serie } from './missioni.js';
import { PEOPLE, IDP } from '../data/people.js';
import { T_ } from '../motore/effetti.js';
import { Casa } from '../casa/casa.js';
import { Altri } from '../rete/altri.js';
import { ricordi, ascolta } from './ricordi.js';
const EMOTE = { siedi: 1, dorme: 1 }, UMORI = new Set(['felice', 'triste', 'arrabbiato', 'calmo']);
export class Partita {
  constructor(V) {
    this.V = V; this.az = new Azioni(V); this.meta = null; this.tS = 0; this.tU = 0; this.tab = new Tabellone(V); V.extra.push(this.tab); const W = V.W, A = this.az, pl = V.pl;
    V.sedute = sedute(W); for (const q of V.sedute) A.aggiungi({ id: q.id, x: q.ax, y: q.ay, z: q.az, r: q.r, h: 1.25, t: 'Siediti', ic: 'sofa', se: () => !q.chi, fn: () => this.siedi(q) });
    { const o = W.posti.bacheca, a = o.r * Math.PI / 180; A.aggiungi({ id: 'bacheca', x: o.p[0] + Math.sin(a) * .7, y: o.p[1], z: o.p[2] + Math.cos(a) * .7, r: 1.7, h: 2.55, t: 'Leggi l’andamento', ic: 'chart', fn: () => ui.open('andamento') }); }
    { const o = W.posti.fontana; A.aggiungi({ id: 'fontana', x: o.p[0], y: o.p[1], z: o.p[2], r: 2.9, h: 2.1, peso: 1.2, t: 'Esprimi un desiderio', ic: 'spark', fn: () => { pl.g.fai('prende', .9); V.fx.stelle(o.p[0], o.p[1] + 1.1, o.p[2], 14); V.fx.tuffo(o.p[0], o.p[1] + .55, o.p[2], .25); emit('desiderio'); ui.sub('', ['La fontana brilla un momento.', 'Un pesce di luce fa un giro e sparisce.', 'L’acqua diventa viola, poi torna come prima. Sarà un sì.'][Math.floor(Math.random() * 3)]); } }); }
    { const o = W.posti.palco; if (o) A.aggiungi({ id: 'palco', x: o.p[0], y: o.p[1] + .4, z: o.p[2], r: 1.9, h: 1.9, t: 'Balla', ic: 'music', fn: () => { pl.g.fai('balla', 9); this.note = 9; } }); }
    { const o = W.posti.sartoria; if (o) A.aggiungi({ id: 'vetrina', x: o.p[0] + 3.5, y: o.p[1], z: o.p[2] + 1.9, r: 1.35, h: 1.7, peso: .5, t: 'Guarda la vetrina', ic: 'shirt', fn: () => ui.open('vestiario') }); }
    { const q = porta(W.posti.casa1); A.aggiungi({ id: 'casa', x: q.fuori.x, y: W.posti.casa1.p[1], z: q.fuori.z, r: 1.3, h: 1.8, peso: -.2, t: 'Entra in casa', ic: 'home', fn: () => this.nido.entra() }); }
    this.gente = new Abitanti(V, this); V.extra.push(this.gente); this.dialogo = new Dialogo(V, this, this.gente); V.extra.push(this.dialogo); this.cose = new Cose(V, this); V.extra.push(this.cose); this.gara = new Gara(V, this); V.extra.push(this.gara); this.espl = new Esploratori(V, this); V.extra.push(this.espl); G.segni = () => [...this.espl.segni(), ...this.gente.segni(), ...this.altri.segni()]; this.gente.segno = id => this.segno(id); this.nido = new Casa(V, this); this.altri = new Altri(V, this); this.oss = new Osserva(V, this);
    this.via = [...ascolta(), on('emote', i => this.gesto(i)), on('guida', l => this.guida(l)), on('scia-arrivata', () => { this.meta = null; }), on('casa', s => this.nido.tasto(s))];
  }
  /** ogni giorno del Rift riporta oggetti, pacchi e saluti */
  giornata() { const o = G.s.oggi, g = G.giorno(); if (o.g === g) return false; o.g = g; o.pacchi = 2; o.presi = []; o.visti = []; emit('nuovo-giorno', g); return true; }
  /** a chi tocca il prossimo pacco: sempre lo stesso finché non lo si consegna */
  destinatario() { const o = G.s.oggi, L = IDP.filter(k => k !== 'bullone'); return o.dest || L[(o.g * 5 + o.pacchi * 3 + 1) % L.length]; }
  prendiPacco() { const o = G.s.oggi; o.dest = this.destinatario(); o.pacchi = Math.max(0, o.pacchi - 1); emit('pacco', null); }
  consegna(a) { const s = G.s, p = s.fatti.pacco; s.oggi.dest = ''; s.fatti.pacco = 1; s.fatti.pacchi = (s.fatti.pacchi || 0) + 1; earn(12 + Math.round(Math.random() * 6), 'pacco'); s.amici[a.id] = Math.min(5, (s.amici[a.id] || 0) + (s.amici[a.id] ? .5 : 0)); emit('pacco', a); a.g.fai('mostra', 2.6); if (!p) ui.toast({ t: 'Consegnato!', s: 'Torna da Bullone: ha qualcosa per te.', ic: 'gift' }); }
  /** il segno sopra la testa: qualcosa da chiedere, da consegnare o da ritirare */
  segno(id) { const s = G.s, o = s.oggi, q = s.side[id]; if (o.dest === id) return 'gift'; if (!s.amici.orione) return id === 'orione' ? 'chat' : null; if (!s.amici[id]) return 'hand'; if (q !== 'ok' && (id === 'bullone' && s.fatti.pacco || id === 'pixel' && s.fatti.battuta)) return 'gift'; return pronto(id, s) ? SCAMBI[id].ic : null; }
  /** panchina o molo */
  siedi(q) { q.chi = 'io'; this.V.pl.siediti({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, tipo: 1, ux: q.ux, uz: q.uz }); this.seduta = q; }
  gesto(i) { const g = GESTI[i], pl = this.V.pl; if (!g || I.lock && G.scena !== 'mondo') return; const id = g[0]; if (id === 'siedi') { if (pl.seduto) pl.alzati(); else if (!pl.aria && !pl.nuota) pl.siediti({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: pl.yaw, tipo: 2 }); } else if (id === 'dorme') { if (!pl.seduto && !pl.nuota) pl.siediti({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: pl.yaw, tipo: 2 }); pl.g.fai('dorme', 60); } else if (UMORI.has(id)) { pl.g.umore = id; this.tU = id === 'calmo' ? 0 : 12; } else pl.g.fai(id, id === 'balla' ? 8 : 2.6); if (id === 'balla') this.note = 8; emit('gesto', id); }
  guida(l) { if (!l) return; const V = this.V; if (V.dentro) return void V.dentro.esci(() => this.guida(l)); const y = V.F.quota(l.x, l.z, 90); this.meta = { ...l, y, guida: 1 }; if (V.pl.seduto) V.pl.alzati(); V.scia.guida({ x: l.x, y, z: l.z }); ui.toast({ t: 'Segui la scia', s: 'Ti porta fino a: ' + l.n, ic: 'cometa' }); }
  /** traguardo in alto a sinistra: dove porta la scia, la missione di oggi, oppure il prossimo luogo da scoprire */
  traguardo() {
    if (this.V.dentro) return this.V.dentro.traguardo(); const V = this.V, p = V.pl.p, T = (l, t, nota) => { const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz) + V.occ.g; return { t, d, a: wrap(a), nota, x: l.x, z: l.z }; }; const gr = this.gara.traguardo(); if (gr) return T(gr, gr.t, gr.nota); if (this.meta) return T(this.meta, 'Segui la scia: ' + this.meta.n); const s = G.s, L = this.gente.per, chi = (a, t, nota) => T(a.dentro ? { x: a.edificio.p[0], z: a.edificio.p[2] } : a.p, t, nota);
    if (!s.amici.orione) return chi(L.orione, 'Saluta Orione'); if (s.oggi.dest) return chi(L[s.oggi.dest], 'Porta il pacco a ' + PEOPLE[s.oggi.dest].nome);
    if (!fatta('post')) { const n = serie(); return { t: 'Missione di oggi', d: null, a: null, nota: n ? 'Un post su $NCAT: ' + (n === 1 ? 'ieri l’hai fatto' : n + ' giorni di fila') : 'Un post su $NCAT, con parole tue', apri: 'missioni' }; }
    const m = LUOGHI.filter(l => !G.s.visti.includes(l.id)); if (!m.length) return null; let b = m[0], q = 1e9; for (const l of m) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < q) { q = d; b = l; } } return T(b, 'Scopri il Rift', (n => n + (n === 1 ? ' luogo su ' : ' luoghi su ') + LUOGHI.length)(LUOGHI.length - m.length));
  }
  passo(dt) {
    const V = this.V, pl = V.pl, s = G.s; if (G.scena !== 'mondo') { ui.prompt(null); return; } s.tempo += dt; this.altri.passo(dt); if (!this.rivisti) { this.rivisti = 1; ricordi(true); } if ((this.tG = (this.tG || 0) - dt) < 0) { this.tG = 2; this.giornata(); ui.nuovo('missioni', !fatta('post')); } if (this.seduta && !pl.seduto) { this.seduta.chi = null; this.seduta = 0; }
    if (I.sniff && !I.lock) this.oss.guarda(); if (I.dietro) V.occ.dietro(pl.yaw); if (I.tocco) { const t = I.tocco; I.tocco = null; if (!I.lock) this.oss.tocca(t); } this.oss.passo(dt); (V.dentro?.az || this.az).passo(dt, I); if (this.tU > 0 && (this.tU -= dt) <= 0) pl.g.umore = 'calmo'; if (this.note > 0) { this.note -= dt; if ((this.tN = (this.tN || 0) - dt) < 0) { this.tN = .55; V.fx.simbolo(T_.NOTA, pl.p.x, pl.y + 1.45, pl.p.z, [0xff8fd0, 0x7de9f5, 0xffd76a][Math.floor(Math.random() * 3)], .3); } if (pl.vel > .5) { this.note = 0; if (pl.g.emo === 'balla') pl.g.emo = null; } }
    if (!V.dentro) for (const l of LUOGHI) if (!s.visti.includes(l.id) && Math.hypot(l.x - pl.p.x, l.z - pl.p.z) < (l.r || 6) && Math.abs(V.F.quota(l.x, l.z, 90) - pl.y) < 3) { s.visti.push(l.id); const n = LUOGHI.filter(q => s.visti.includes(q.id)).length; ui.banner(l.n, n === LUOGHI.length ? 'Hai visto tutto il Rift' : 'Luogo scoperto: ' + n + ' su ' + LUOGHI.length); earn(3); emit('scoperta', l); if (n === LUOGHI.length) { earn(50); pl.g.fai('gioia', 3); } save(true); break; }
    if (this.meta && !this.meta.guida && Math.hypot(this.meta.x - pl.p.x, this.meta.z - pl.p.z) < 3) this.meta = null; if ((this.tS += dt) > 8) { this.tS = 0; this.salva(); }
  }
  salva(forza) { const p = this.V.pl, u = this.V.dentro?.uscio; if (G.scena !== 'mondo') return; if (u) G.s.pos = [+u.x.toFixed(2), +u.y.toFixed(2), +u.z.toFixed(2), +u.yaw.toFixed(2)]; else if (!p.aria && !p.nuota && !p.seduto) G.s.pos = [+p.p.x.toFixed(2), +p.y.toFixed(2), +p.p.z.toFixed(2), +p.yaw.toFixed(2)]; save(forza); }
}
