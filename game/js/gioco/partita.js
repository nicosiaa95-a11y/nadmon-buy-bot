// La partita: luoghi da scoprire, panchine, tabellone, gesti, guida di Nebula, salvataggio. Tiene insieme mondo e interfaccia.
import { G, save, earn } from '../state.js';
import { ui } from '../ui/ui.js';
import { LUOGHI } from '../ui/mappa.js';
import { GESTI } from '../ui/pannelli.js';
import { I } from '../core/input.js';
import { emit, on, wrap } from '../core/util.js';
import { trend } from '../world/trend.js';
import { Azioni } from './azioni.js';
import { Tabellone } from './tabellone.js';
import { Abitanti } from './abitanti.js';
import { sedute } from './sedute.js';
import { T_ } from '../motore/effetti.js';
const EMOTE = { siedi: 1, dorme: 1 }, UMORI = new Set(['felice', 'triste', 'arrabbiato', 'calmo']);
export class Partita {
  constructor(V) {
    this.V = V; this.az = new Azioni(V); this.meta = null; this.tS = 0; this.tU = 0; this.tab = new Tabellone(V); V.extra.push(this.tab); const W = V.W, A = this.az, pl = V.pl, neb = V.neb;
    V.sedute = sedute(W); for (const q of V.sedute) A.aggiungi({ id: q.id, x: q.ax, y: q.ay, z: q.az, r: q.r, h: 1.25, t: 'Siediti', ic: 'sofa', se: () => !q.chi, fn: () => this.siedi(q) });
    { const o = W.posti.bacheca, a = o.r * Math.PI / 180; A.aggiungi({ id: 'bacheca', x: o.p[0] + Math.sin(a) * .7, y: o.p[1], z: o.p[2] + Math.cos(a) * .7, r: 1.7, h: 2.55, t: 'Leggi l’andamento', ic: 'chart', fn: () => ui.open('andamento') }); }
    { const o = W.posti.fontana; A.aggiungi({ id: 'fontana', x: o.p[0], y: o.p[1], z: o.p[2], r: 2.9, h: 2.1, peso: 1.2, t: 'Esprimi un desiderio', ic: 'spark', fn: () => { pl.g.fai('prende', .9); V.fx.stelle(o.p[0], o.p[1] + 1.1, o.p[2], 14); V.fx.tuffo(o.p[0], o.p[1] + .55, o.p[2], .25); emit('desiderio'); neb.g.fai('gioia', 1.2); ui.sub('', ['La fontana brilla un momento.', 'Un pesce di luce fa un giro e sparisce.', 'Nebula ha espresso un desiderio anche lei. Non dirà quale.'][Math.floor(Math.random() * 3)]); } }); }
    { const o = W.posti.palco; if (o) A.aggiungi({ id: 'palco', x: o.p[0], y: o.p[1] + .4, z: o.p[2], r: 1.9, h: 1.9, t: 'Balla', ic: 'music', fn: () => { pl.g.fai('balla', 9); neb.g.fai('gioia', 2); this.note = 9; } }); }
    A.aggiungi({ id: 'nebula', pos: () => neb.p, r: 1.35, h: .95, peso: .55, t: 'Accarezza Nebula', ic: 'heart', se: () => !neb.balzo && neb.vel < .4 && !neb.posto && neb.coc <= 0, fn: () => { const d = Math.atan2(neb.p.x - pl.p.x, neb.p.z - pl.p.z); pl.yaw = d; pl.g.fai('prende', 2.6); neb.coccola(3.2); emit('coccola'); } });
    this.gente = new Abitanti(V, this); V.extra.push(this.gente);
    this.via = [on('emote', i => this.gesto(i)), on('guida', l => this.guida(l)), on('nebula-arrivata', () => { this.meta = null; })];
  }
  /** panchina o molo: Nebula prende il posto accanto, se è libero */
  siedi(q) { const { pl, neb } = this.V; q.chi = 'io'; pl.siediti({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, tipo: 1, ux: q.ux, uz: q.uz }); this.seduta = q; if (!q.altro || !q.altro.chi) { if (q.altro) q.altro.chi = 'nebula'; neb.resta(q.nebula); } }
  gesto(i) { const g = GESTI[i], pl = this.V.pl; if (!g || I.lock && G.scena !== 'mondo') return; const id = g[0]; if (id === 'siedi') { if (pl.seduto) pl.alzati(); else if (!pl.aria && !pl.nuota) pl.siediti({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: pl.yaw, tipo: 2 }); } else if (id === 'dorme') { if (!pl.seduto && !pl.nuota) pl.siediti({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: pl.yaw, tipo: 2 }); pl.g.fai('dorme', 60); } else if (UMORI.has(id)) { pl.g.umore = id; this.tU = id === 'calmo' ? 0 : 12; } else pl.g.fai(id, id === 'balla' ? 8 : 2.6); if (id === 'balla') this.note = 8; emit('gesto', id); }
  guida(l) { if (!l) return; const V = this.V, y = V.F.quota(l.x, l.z, 90); this.meta = { ...l, y, guida: 1 }; if (V.pl.seduto) V.pl.alzati(); V.neb.resta(null); V.neb.guida({ x: l.x, y, z: l.z }); ui.toast({ t: 'Segui Nebula', s: 'Ti porta fino a: ' + l.n, ic: 'paw' }); }
  /** traguardo in alto a sinistra: dove ti porta Nebula, oppure il prossimo luogo da scoprire */
  traguardo() {
    const V = this.V, p = V.pl.p, T = (l, t, nota) => { const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz) + V.occ.g; return { t, d, a: wrap(a), nota }; }; if (this.meta) return T(this.meta, 'Nebula ti porta: ' + this.meta.n);
    const m = LUOGHI.filter(l => !G.s.visti.includes(l.id)); if (!m.length) return null; let b = m[0], q = 1e9; for (const l of m) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < q) { q = d; b = l; } } return T(b, 'Scopri il Rift', (n => n + (n === 1 ? ' luogo su ' : ' luoghi su ') + LUOGHI.length)(LUOGHI.length - m.length));
  }
  passo(dt) {
    const V = this.V, pl = V.pl, neb = V.neb, s = G.s; if (G.scena !== 'mondo') { ui.prompt(null); return; } s.tempo += dt; if (this.seduta && !pl.seduto) { const q = this.seduta; this.seduta = 0; q.chi = null; if (q.altro?.chi === 'nebula') q.altro.chi = null; neb.resta(null); neb.ozio = 0; const a = pl.yaw + 2.4; neb.salta(pl.p.x + Math.sin(a) * .9, V.F.quota(pl.p.x + Math.sin(a) * .9, pl.p.z + Math.cos(a) * .9, pl.y + .8), pl.p.z + Math.cos(a) * .9); }
    if (I.sniff && !I.lock) { neb.resta(null); neb.ozio = 0; neb.miagola(); if (Math.hypot(neb.p.x - pl.p.x, neb.p.z - pl.p.z) > 3) neb._vicino(pl, pl.yaw + 2.4, 1.2); emit('chiama'); } this.az.passo(dt, I); if (this.tU > 0 && (this.tU -= dt) <= 0) pl.g.umore = 'calmo'; if (this.note > 0) { this.note -= dt; if ((this.tN = (this.tN || 0) - dt) < 0) { this.tN = .55; V.fx.simbolo(T_.NOTA, pl.p.x, pl.y + 1.45, pl.p.z, [0xff8fd0, 0x7de9f5, 0xffd76a][Math.floor(Math.random() * 3)], .3); } if (pl.vel > .5) { this.note = 0; if (pl.g.emo === 'balla') pl.g.emo = null; } }
    for (const l of LUOGHI) if (!s.visti.includes(l.id) && Math.hypot(l.x - pl.p.x, l.z - pl.p.z) < (l.r || 6) && Math.abs(V.F.quota(l.x, l.z, 90) - pl.y) < 3) { s.visti.push(l.id); const n = LUOGHI.filter(q => s.visti.includes(q.id)).length; ui.banner(l.n, n === LUOGHI.length ? 'Hai visto tutto il Rift' : 'Luogo scoperto · ' + n + ' su ' + LUOGHI.length); earn(3); emit('scoperta', l); if (n === LUOGHI.length) { earn(50); pl.g.fai('gioia', 3); } save(true); break; }
    if (this.meta && !this.meta.guida && Math.hypot(this.meta.x - pl.p.x, this.meta.z - pl.p.z) < 3) this.meta = null; if ((this.tS += dt) > 8) { this.tS = 0; this.salva(); }
  }
  salva(forza) { const p = this.V.pl; if (G.scena !== 'mondo') return; if (!p.aria && !p.nuota && !p.seduto) G.s.pos = [+p.p.x.toFixed(2), +p.y.toFixed(2), +p.p.z.toFixed(2), +p.yaw.toFixed(2)]; save(forza); }
}
