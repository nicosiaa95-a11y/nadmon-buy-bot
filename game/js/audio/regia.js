// Chi ascolta il gioco e gli dà voce: ogni avvenimento ha il suo suono, ogni ora e ogni luogo la sua musica.
import { G } from '../state.js';
import { on } from '../core/util.js';
import { trend } from '../world/trend.js';
import { ui } from '../ui/ui.js';
import { magazzino } from './forno.js';
import { Suono } from './suono.js';
import { Musica, Esecuzione, FISSI } from './musica.js';
import { RUMORI, CONTINUI } from './rumori.js';
import { TEMI, DISCHI, temaDellOra } from './temi.js';
import { occorre } from './spartito.js';
import { Ambiente } from './ambiente.js';
const R = Math.random, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), li = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], PALCO = [38.6, -22.2];
/** la musica che si sente a casa di chi */
const CASE = { eco: 'eco', vega: 'sera', parallasse: 'notte', orione: 'nebula' };
const VOCALE = { à: 'a', è: 'e', é: 'e', ì: 'i', ò: 'o', ù: 'u' };
export class Regia {
  constructor(V, pa) {
    this.V = V; this.pa = pa; this.S = null; this.via_ = []; this.disco = -1; this.fila = 0; this.tF = 0; this.fasi = new Map(); this.fase = null; this.tVoce = 0; this.tMuovi = 0; this.corsa = 0; this.zitto = 0;
    const sveglia = () => { if (!this.S) this._nasci(); else if (!this.S.attivo && !document.hidden) this.S.c.resume().catch(() => { }); }; for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, sveglia, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { const c = this.S?.c; if (!c) return; if (document.hidden) c.suspend().catch(() => { }); else c.resume().catch(() => { }); }); this._ascolta();
  }
  /** i suoni si cuociono mentre si guarda il titolo, prima che servano */
  prepara() { return magazzino.serve([...FISSI, ...Object.keys(RUMORI).map(n => 'r:' + n), ...Object.keys(CONTINUI).map(n => 'c:' + n), ...occorre('nebula'), ...occorre(temaDellOra(this.V.ora))]); }
  /** il browser lascia suonare solo dopo un gesto di chi gioca */
  _nasci(c = null) { const C = window.AudioContext; if (!C || this.rotto) return; try { c ||= new C({ latencyHint: 'balanced' }); this.S = new Suono(c, { leggero: this.V.R.ql === 'bassa' }); if (c.state !== 'running') c.resume?.().catch(() => { }); } catch (e) { console.warn('Audio', e); this.rotto = 1; this.S = null; return; } this.S.volumi(G.s.opz); this.M = new Musica(this.S); this.amb = new Ambiente(this.S, this.V); this.iv = setInterval(() => this.batti(), 110); }
  /** l'orologio della musica: non dipende dai fotogrammi */
  batti() { if (!this.S.attivo) return; this.S.passo(); this.M.passo(); this.palco?.programma(this.S.t + .6, this.M.st); }
  volumi(k) { if (!this.S) return; this.S.volumi(G.s.opz); if (k === 'suoni') this.S.dopo(.15, () => this.f('scelta', { k: 'ui' }), 'prova'); if (k === 'parlato') this.S.dopo(.15, () => this.f('voce', { k: 'voci', v: .6, n: 1 }), 'prova'); }
  f(n, o) { return this.S?.suona(n, o); }
  /** suono in un punto del mondo */
  la(n, p, o = {}) { return this.f(n, { x: p.x, z: p.z, ...o }); }
  /** una nota nella tonalità della musica: g = gradino della pentatonica */
  nota(g, o = {}, i = 'kalimba') { const S = this.S; if (!S || !S.v.effetti) return; const L = magazzino.get('s:' + i); if (!L) return; const m = 67 + ((this.M.tono + 5) % 12) + PENTA[g % 11] + 12 * Math.floor(g / 11) - (o.giu || 0); let b = L[0]; for (const q of L) if (Math.abs(q[0] - m) < Math.abs(b[0] - m)) b = q; let v = o.v ?? .4, p = 0; if (o.x !== undefined) { const q = S.posto(o.x, o.z); v *= q.v; p = q.p; } if (v < .01) return; const s = S.c.createBufferSource(), u = S.G(v); s.buffer = b[1]; s.playbackRate.value = 2 ** ((m - b[0]) / 12); s.connect(u); let e = u; if (Math.abs(p) > .03) { e = S.c.createStereoPanner(); e.pan.value = p; u.connect(e); } e.connect(S.k.effetti); s.start(S.t + (o.q || 0)); s.onended = () => e.disconnect(); }
  sigla(n, v) { if (this.S && this.S.v.musica + this.S.v.effetti > 0) { const S = this.S; this.M.sigla(n, v, S.v.musica > .04 ? S.k.musica : S.k.effetti); } }
  /** un gatto parla: sillabe prese dalle parole, all'altezza della sua voce */
  sillaba(t, i, voce, o = {}) { const m = /[aeiouàèéìòù]/i.exec(t.slice(i, i + 7)), v = m ? VOCALE[m[0].toLowerCase()] || m[0].toLowerCase() : 'e', su = /\?/.test(t.slice(-3)) ? li(.6, 1, i / t.length) * .22 : -.05 * i / t.length; this.f('s_' + v, { k: 'voci', v: .52, r: (voce || 1) * (1 + su), dr: .045, dv: .1, ...o }); }
  frase(a, v = .5) { if (!this.S || !a.frase) return; const t = a.frase, p = this.S.posto(a.p.x, a.p.z, 4, 20); if (p.v < .04) return; const n = Math.min(9, 2 + Math.floor(t.length / 7)); for (let i = 0; i < n; i++) this.sillaba(t, Math.floor(i / n * t.length), a.d0?.voce, { v: v * p.v * (.8 + .3 * R()), p: p.p, q: this.S.t + i * .105 + R() * .02 }); }
  dove(a) { return { x: a.p.x, z: a.p.z }; }
  _ascolta() {
    const V = this.V, E = (n, fn) => this.via_.push(on(n, d => { if (this.S?.attivo) fn(d); }));
    // interfaccia
    E('ui', k => { const t = performance.now(); if (k === 'move') { if (t - this.tMuovi < 45) return; this.tMuovi = t; return this.f('muovi', { k: 'ui', v: .7 }); } this.f({ sel: 'scelta', tab: 'tic', back: 'indietro', open: 'scelta', close: 'indietro' }[k] || 'tic', { k: 'ui', dr: .02, v: k === 'open' ? .8 : 1, r: k === 'open' ? .84 : 1 }); if (k === 'open') this.f('frullo', { k: 'ui', n: 0, v: .5 }); });
    // corpo: passi, salti, acqua
    E('passo', ({ su, corre, acqua }) => { const v = corre ? .46 : .33; if (acqua) return this.f('p_acqua', { v: v * 1.3 }); if (V.dentro) return su === 2 ? this.f('p_legno', { v: v * .8, r: .96 }) : this.f('p_erba', { v: v * .5, r: .72 }); this.f(['p_erba', 'p_sabbia', 'p_legno', 'p_pietra', 'p_acqua'][su] || 'p_erba', { v: v * [1, 1.1, .85, .8, 1][su], r: corre ? 1.06 : 1 }); });
    E('salto', () => this.f('salto', { v: .32 })); E('fuori', () => { this.f('spruzzo', { v: .5 }); this.f('salto', { v: .2 }); }); E('terra', ({ f, su }) => { this.f('terra', { v: .22 + .4 * cl(f) }); this.f(['p_erba', 'p_sabbia', 'p_legno', 'p_pietra'][su] || 'p_erba', { v: .4 }); }); E('tuffo', f => this.f('tuffo', { v: .4 + .4 * cl(f) })); E('bracciata', () => this.f('bracciata', { v: .5, dr: .1 })); E('siede', () => this.f('siede', { v: .4 }));
    // le persone
    E('ciao', a => this.la('voce', a.p, { k: 'voci', v: .5, n: 1, r: cl(a.d0?.voce || 1, .62, 1.55), rif: 6 })); E('saluto', a => { this.la('voce', a.p, { k: 'voci', v: .5, r: a.d0?.voce || 1, n: 1 }); }); E('battuta', a => this.frase(a)); E('parla', a => this.la('voce', a.p, { k: 'voci', v: .4, r: cl(a.d0?.voce || 1, .62, 1.55), n: 1 }));
    E('voce', ({ d, i, tutto }) => { if (!d.chi) return this.f('muovi', { k: 'ui', v: .5, r: .8 }); if (tutto) { for (let j = 0; j < 4; j++) this.sillaba(d.testo, j * 5, d.voce, { q: this.S.t + j * .1 }); return; } this.sillaba(d.testo, i, d.voce); });
    E('gesto', id => { if (id === 'applaude') for (let i = 0; i < 8; i++) this.f('applauso', { v: .35, q: this.S.t + .25 + i * .19 + R() * .02 }); else if (id === 'saluta') this.f('voce', { k: 'voci', v: .45, n: 1, r: 1.05 }); else if (id === 'gioia' || id === 'felice') this.f('voce', { k: 'voci', v: .45, n: 3, r: 1.08 }); else if (id === 'spavento') this.f('voce', { k: 'voci', v: .5, n: 4, r: 1.2 }); else if (id === 'triste') this.f('voce', { k: 'voci', v: .4, n: 2, r: .84 }); else if (id === 'arrabbiato') this.f('voce', { k: 'voci', v: .45, n: 2, r: .7 }); });
    // raccogliere, ricevere, spendere
    E('raccolto', k => { const t = this.S.t; this.fila = t - this.tF < 3 ? Math.min(9, this.fila + 1) : 0; this.tF = t; this.f('prende', { v: .35 }); if (k === 'seme') { this.nota(4 + this.fila, { v: .34 }, 'carillon'); this.nota(6 + this.fila, { v: .22, q: .07 }, 'carillon'); } else { this.nota(2 + this.fila, { v: .42, q: .04 }); this.nota(4 + this.fila, { v: .34, q: .12 }); } });
    E('gemme', d => { if (!d || !d.n) return; if (d.n > 0) { const n = Math.min(6, Math.max(2, Math.ceil(d.n / 4))); for (let i = 0; i < n; i++) this.nota(3 + i, { v: .20, q: .10 + i * .06 }, 'carillon'); } else this.f('cassa', { v: .6 }); }); E('vestito', () => this.f('tessuto', { v: .5 })); E('seme-giu', i => { const q = i?.q || i; if (q?.x !== undefined) this.nota(9, { v: .16, x: q.x, z: q.z }, 'carillon'); });
    E('dono', () => this.sigla('dono')); E('pacco', a => { this.f('carta', { v: .5 }); if (a) this.sigla('dono'); }); E('richiesta', ({ stato }) => this.sigla(stato === 'corso' ? 'incarico' : 'fatto')); E('conosciuto', () => this.sigla('amico')); E('ricordo', () => this.sigla('ricordo')); E('scoperta', () => this.sigla('scoperta')); E('inizio', () => this.sigla('sveglia'));
    E('nuovo-giorno', () => { if (G.scena === 'mondo' && !this.pa.nido?.occupato && G.s.tempo > 4) this.sigla('giorno'); }); E('desiderio', () => { this.f('spruzzo', { v: .22, r: 1.3 }); this.sigla('desiderio'); }); E('arrivo', a => { this.la('bastone', a.p, { v: .5, rif: 10 }); }); E('guida', () => [5, 7, 9, 11].forEach((g, i) => this.nota(g, { v: .22 - i * .03, q: .05 + i * .07 }, 'carillon'))); E('scia-arrivata', () => [9, 7].forEach((g, i) => this.nota(g, { v: .24, q: i * .1 }, 'carillon'))); E('scivola', ({ su }) => { this.f(su === 1 ? 'p_sabbia' : 'p_erba', { v: .5, r: .72 }); this.f('frullo', { n: 1, v: .16, r: .62 }); }); E('osserva', () => { this.f('clic', { v: .3, r: 1.2 }); [4, 6, 9].forEach((g, i) => this.nota(g, { v: .15, q: .05 + i * .06 }, 'carillon')); }); E('missione', () => this.sigla('fatto'));
    // porte e case
    E('bussa', () => this.f('bussa', { v: .5 })); E('porta', p => { const o = p ? { x: p.p.x, z: p.p.z, v: .5 } : { v: .5 }; this.f('maniglia', o); this.f('chiusa', { ...o, v: o.v * .7, q: this.S.t + (p ? .75 : .55) }); }); E('iride', apre => this.f('frullo', { n: apre ? 0 : 1, v: .4, r: .8 })); E('interruttore', acceso => this.f('clic', { n: acceso ? 0 : 1, v: .5 })); E('casa-modello', i => { this.f('posa', { v: .5, r: .72 }); this.f('frullo', { n: 0, v: .3, r: .8 }); [0, 2, 4].forEach((g, k) => this.nota(3 + i + g, { v: .24 - k * .03, q: .06 + k * .07 }, 'carillon')); }); E('firma', () => { this.f('carta', { v: .4 }); this.f('posa', { v: .7, r: .6, q: this.S.t + .16 }); [4, 6, 9].forEach((g, k) => this.nota(g, { v: .22, q: .3 + k * .08 }, 'carillon')); }); E('missione', () => { this.f('posa', { v: .7, r: .6 }); this.f('carta', { v: .3, q: this.S.t + .1 }); this.S.dopo(.42, () => this.sigla('fatto')); }); E('casa-grande', () => { this.f('martello', { v: .6 }); this.S.dopo(.95, () => this.sigla('casa')); });
    E('mobile-preso', () => this.f('prende', { v: .55 })); E('mobile-nuovo', () => this.f('prende', { v: .55, r: 1.1 })); E('mobile-posa', () => this.f('posa', { v: .55 })); E('mobile-via', () => this.f('frullo', { n: 1, v: .6 })); E('mobile-gira', () => this.f('clic', { v: .35, r: .7 })); E('mobile-no', () => this.f('no', { v: .5 })); E('mobile-scatta', ok => { const t = this.S.t; if (t - (this.tSc || 0) > .06) { this.tSc = t; this.f('muovi', { v: ok ? .45 : .25, r: ok ? .9 : .6 }); } });
    E('jukebox', su => { this.f('clic', { v: .5 }); this.disco = su ? (this.disco + 1) % DISCHI.length : this.disco; this.gira = su; if (su) { this.f('carta', { v: .16, r: .6 }); ui.sub('', 'Sul piatto: «' + TEMI[DISCHI[this.disco]].n + '»', 3200); } }); E('chitarra', () => this._chitarra()); E('dorme', () => this.sigla('nanna')); E('sveglia', () => this.sigla('sveglia'));
    // la corsa
    E('conto', () => { this.nota(2, { v: .5 }); this.f('tic', { v: .4 }); this.corsa = 1; magazzino.serve(occorre('corsa')); }); E('via', () => { this.nota(7, { v: .6 }); this.nota(9, { v: .5, q: .02 }); this.corsa = 2; }); E('anello', n => { this.nota(n, { v: .5 }); this.nota(n + 2, { v: .36, q: .05 }, 'carillon'); }); const finita = s => () => { this.corsa = 0; this.zitto = this.S.t + 2.6; this.sigla(s, 1.1); }; E('vinta', finita('vinta')); E('persa', finita('persa'));
  }
  /** arpeggio di chitarra: gli accordi del tema di Nebula */
  _chitarra() { const S = this.S, L = magazzino.get('s:chitarra'); if (!L) return; const A = [[41, 57, 60, 64, 69], [50, 57, 60, 65, 69], [46, 58, 62, 65, 69], [48, 58, 62, 65, 67]], t0 = S.t + .12; S.abbassa('chitarra', .12); S.dopo(6.3, () => S.abbassa('chitarra', 1), 'chitarra'); A.forEach((C, k) => [0, 2, 3, 4, 1, 3, 2, 4].forEach((c, i) => { const m = C[c], b = L.reduce((a, q) => Math.abs(q[0] - m) < Math.abs(a[0] - m) ? q : a), s = S.c.createBufferSource(), g = S.G((i ? .30 : .44) * (.9 + .2 * R())); s.buffer = b[1]; s.playbackRate.value = 2 ** ((m - b[0]) / 12); s.connect(g); g.connect(S.k.effetti); s.start(t0 + (k * 8 + i) * .185 + R() * .008); s.onended = () => g.disconnect(); })); }
  /** quale musica adesso */
  _tema() { const V = this.V, sc = G.scena; if (sc === 'titolo' || sc === 'crea') return 'nebula'; if (this.corsa === 2) return 'corsa'; if (this.corsa === 1 || this.S.t < this.zitto) return null; const d = V.dentro; if (d) return this.gira ? DISCHI[this.disco] : d.v ? CASE[d.v.id] || 'casa' : 'casa'; return temaDellOra(V.ora); }
  passo(dt) {
    const S = this.S; if (!S?.attivo) return; const { V, pa, M } = this, o = S.orecchio, g = V.occ.g, p = V.pl.p, mondo = G.scena === 'mondo'; o.x = p.x; o.z = p.z; o.dx = Math.cos(g); o.dz = -Math.sin(g); if (!V.dentro) this.gira = 0; if (this.corsa && !pa.gara.viva) this.corsa = 0;
    // quanto è pieno il Rift
    const v = trend.view, st = M.st; st.pieno = V.dentro ? .45 + .4 * v.water : v.water; st.aurora = V.dentro ? 0 : li(.36, 1, v.aurora); st.pianeta = 1 - cl((v.gravity - .54) / .46); const f = trend.phase?.id; if (f !== this.fase) { if (this.fase && mondo && !ui.dlg) { if (f === 'risalita') this.sigla('marea_su', .8); if (f === 'riflusso') this.sigla('marea_giu', .8); } this.fase = f; }
    const d = V.dentro; M.vai(this._tema(), d !== this.eraD || this.corsa ? { pausa: .1, sfuma: this.corsa ? .35 : .9 } : {}); this.eraD = d; S.abbassa('dialogo', ui.dlg ? .5 : 1); S.abbassa('menu', ui.stack.length && mondo ? .72 : 1); this.amb.passo(dt);
    // il concerto di Eco si sente dal palco: avvicinandosi prende il posto della musica del villaggio
    const e = pa.gente.per.eco, q = !d && e.stato === 'suona' && mondo && !this.corsa ? Math.hypot(p.x - PALCO[0], p.z - PALCO[1]) : 99, vic = 1 - li(9, 27, q); if (q < 34 && !this.palco && !this.pPronto) { this.pPronto = 1; magazzino.serve(occorre('eco')).then(() => { if (this.palco) return; this.pp ||= (() => { const n = S.c.createStereoPanner(); n.connect(S.duck); return n; })(); this.palco = new Esecuzione(S, 'eco', this.pp).via(S.t + .1, .6, 0); }); } if (this.palco) { const z = S.posto(...PALCO, 11, 60); this.palco.volume(q > 40 ? 0 : cl(z.v * 1.15) * .95, .35); this.pp.pan.setTargetAtTime(z.p * .8, S.t, .2); if (q > 42) { const x = this.palco; this.palco = null; this.pPronto = 0; x.sfuma(1.2); S.dopo(1.5, () => x.chiudi()); } } M.volume(1 - .97 * vic);
    // passi degli altri, vicino a chi gioca
    if ((this.tG = (this.tG || 0) + 1) % 2 === 0 && mondo) { const F = this.fasi; for (const a of V.gente) { if (a.dentro || !(a.d < 9) || !a.cammina) continue; const n = Math.floor((a.g.fase || 0) / Math.PI); if (F.get(a) !== undefined && F.get(a) !== n) this.la(V.dentro ? 'p_legno' : 'p_erba', a.p, { v: a.vel > 3 ? .30 : .21, rif: 3.5, r: .96 }); F.set(a, n); } }
  }
}
