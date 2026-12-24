// Le cose da raccogliere: cristalli che galleggiano, conchiglie sulla riva, bacche sulle Terrazze, rottami sul fondale, semi d'oro che cadono con l'aurora. Ogni giorno del Rift ritornano.
import * as T from '../../vendor/three.js';
import { apri } from '../motore/pacco.js';
import { T_ } from '../motore/effetti.js';
import { G, earn } from '../state.js';
import { ui } from '../ui/ui.js';
import { trend } from '../world/trend.js';
import { emit, on, rng, hash } from '../core/util.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, VIA = -500, Q = new T.Quaternion(), S = new T.Vector3(), SU = new T.Vector3(0, 1, 0), P = new T.Vector3(), R = Math.random;
/** ogni tipo: nome, icona, quanti al giorno, dove · a mano = si raccoglie con il tasto */
export const COSE = {
  cristallo: { n: 'Cristallo', ic: 'gem', oggi: 18, pool: 52, sep: 6, dove: (k, x, y, z, str) => k === 1 && !str || k === 3 && y > -.3, tocco: 1 },
  conchiglia: { n: 'Conchiglia', un: 'la conchiglia', ic: 'shell', oggi: 22, pool: 30, sep: 3.6, dove: (k, x, y, z, str, i) => k === 3 && !str && (i % 3 === 0 ? y > 1.46 : i % 3 === 1 ? y > .1 && y < 1.4 : y < .1), prima: 'Se l’avvicini all’orecchio si sente il lago.' },
  bacca: { n: 'Bacca di luna', un: 'le bacche', ic: 'berry', oggi: 11, pool: 11, sep: 4.6, pianta: 'cespo', dove: (k, x, y, z, str) => k === 1 && !str && y > 4.4 && y < 7.5 && x < -31 && z > -20 && z < 23, prima: 'Profuma di zuppa e di sera.' },
  rottame: { n: 'Rottame', un: 'il rottame', ic: 'cog', oggi: 9, pool: 12, sep: 5.5, dove: (k, x, y, z) => k === 3 && y < -.15 && x > 2, prima: 'Pesa, cigola, e chissà che cosa è stato.' },
};
const SEMI = 10;
export class Cose {
  constructor(V, partita) { this.V = V; this.pa = partita; this.t = 0; this.tS = 2; this.vic = {}; this.voli = []; this.pk = null; this.L = null; this.semi = []; apri(V.base + 'cose.txt').then(p => { this.pk = p; }, e => console.warn('Oggetti non arrivati', e)); on('nuovo-giorno', () => this.giorno()); on('pacco', a => { if (a && !V.dentro) this.dato = { a, t: 0 }; });
    for (const k in COSE) if (!COSE[k].tocco) partita.az.aggiungi({ id: 'c_' + k, pos: () => this.vic[k]?.q || LONTANO, r: 1.35, h: k === 'bacca' ? .85 : .55, peso: -.1, t: 'Raccogli ' + COSE[k].un, ic: COSE[k].ic, se: () => !!this.vic[k], fn: () => this.raccogli(this.vic[k]) }); }
  /** posti possibili: sempre gli stessi, scelti a caso una volta per tutte */
  _posti(c, seme) { const C = this.V.cammini, F = this.V.F, r = rng(seme), o = []; for (let t = 0; t < 60000 && o.length < c.pool; t++) { const i = Math.floor(r() * C.k.length); if (!C.k[i]) continue; const [x, z] = C.centro(i), y = C.y[i] / 100; if (!c.dove(C.k[i], x, y, z, C.str[i], o.length)) continue; if (o.some(p => Math.hypot(p[0] - x, p[2] - z) < c.sep)) continue; o.push([x, F.quota(x, z, y + .5), z, r() * 6.28]); } return o; }
  _semina() {
    const W = this.V.W; this.L = {}; let s = 11; for (const k in COSE) { const c = COSE[k], pp = this._posti(c, s++ * 977), M = pp.map((p, i) => ({ id: k[0] + i, tipo: k, q: { x: p[0], y: p[1], z: p[2] }, r: p[3], p: new T.Vector3(p[0], p[1], p[2]), s: 1, m: new T.Matrix4(), c: true })); this.L[k] = M;
      if (c.pianta) W.gruppo(this.pk, c.pianta, M.map(i => ({ p: i.p.clone(), s: 1, m: new T.Matrix4().compose(i.p, Q.setFromAxisAngle(SU, i.r), S.setScalar(1.15)) })), 0, { d: [10, 20], max: 40 }); W.gruppo(this.pk, k, M, 0, { d: [7, 15], max: k === 'cristallo' ? 40 : 34 }); }
    this.semi = Array.from({ length: SEMI }, (_, i) => ({ tipo: 'seme', q: { x: 0, y: 0, z: 0 }, p: new T.Vector3(0, VIA, 0), s: 1, m: new T.Matrix4(), t: -1, r: i })); W.gruppo(this.pk, 'seme', this.semi, 0, { d: [8, 16], max: 46 }); this.pacco = { p: new T.Vector3(0, VIA, 0), s: 1, m: new T.Matrix4() }; W.gruppo(this.pk, 'pacco', [this.pacco], 0, { d: [9, 18], max: 40 }); this.giorno();
  }
  /** nuovo giorno: ricompare ciò che spetta a oggi, tranne quello già preso */
  giorno() { if (!this.L) return; const o = G.s.oggi, presi = new Set(o.presi); for (const k in COSE) { const M = this.L[k], ord = M.map((_, i) => [hash(o.g * 31 + i, k.length * 7), i]).sort((a, b) => a[0] - b[0]), sc = new Set(ord.slice(0, COSE[k].oggi).map(x => x[1])); M.forEach((i, n) => { i.c = sc.has(n) && !presi.has(i.id); this._metti(i); }); } }
  _metti(i, s = 1, dy = 0, r = i.r) { if (!i.c && s === 1) { i.p.set(0, VIA, 0); return; } i.p.set(i.q.x, i.q.y + dy, i.q.z); i.m.compose(i.p, Q.setFromAxisAngle(SU, r), S.setScalar(s * (i.tipo === 'bacca' ? 1.15 : 1))); }
  /** a portata di mano in questo momento? (il fondale solo se è scoperto) */
  _asciutto(i) { return i.q.y > this.V.W.yLago - .12; }
  /** la più vicina di quel tipo, per la freccia in alto; null se adesso non ce n'è */
  vicina(tipo) { const p = this.V.pl.p; let b = null, q = 1e9; for (const i of tipo === 'seme' ? this.semi : this.L?.[tipo] || []) { if (tipo === 'seme' ? i.t < 1 : !i.c || !this._asciutto(i)) continue; const d = Math.hypot(i.q.x - p.x, i.q.z - p.z) + Math.abs(i.q.y - this.V.pl.y) * 3; if (d < q) { q = d; b = i; } } return b && b.q; }
  raccogli(i) {
    if (!i) return; const { V } = this, pl = V.pl, s = G.s, c = COSE[i.tipo], k = i.tipo; i.c = false; this.vic[k] = null; if (!s.oggi.presi.includes(i.id)) s.oggi.presi.push(i.id); this.voli.push({ i, t: c.tocco ? .1 : -.22 });
    if (c.tocco) { earn(2, 'cristallo'); emit('raccolto', k); return; } pl.yaw = Math.atan2(i.q.x - pl.p.x, i.q.z - pl.p.z); pl.g.fai('prende', .62); s.conta[k] = (s.conta[k] || 0) + (k === 'bacca' ? 1 : 1); emit('raccolto', k); const n = s.conta[k], v = 'v_' + k; if (!s.fatti[v]) { s.fatti[v] = 1; setTimeout(() => { pl.g.fai('mostra', 2.2); ui.toast({ t: c.n + '!', s: c.prima, ic: c.ic, ms: 5200 }); }, 620); } else ui.toast({ t: c.n, s: 'Ne hai ' + n, ic: c.ic, ms: 1900 });
  }
  passo(dt) {
    const { V } = this; if (!this.pk || !V.cammini.pronta) return; if (!this.L) { this._semina(); return; } const pl = V.pl, C = pl.p, vivo = G.scena === 'mondo'; this.t += dt; const t = this.t;
    // vicini: si toccano o si raccolgono
    for (const k in COSE) { const c = COSE[k]; let b = null, q = 1.35; for (const i of this.L[k]) { if (!i.c) continue; const dx = i.q.x - C.x, dz = i.q.z - C.z, d = Math.hypot(dx, dz); if (c.tocco && d < 34) this._metti(i, 1, .30 + Math.sin(t * 2.1 + i.r * 3) * .06, i.r + t * 1.3); if (!vivo || d > 1.35 || Math.abs(i.q.y - pl.y) > 1.3) continue; if (c.tocco) { if (d < .78 && !pl.seduto) this.raccogli(i); } else if (d < q && (!pl.nuota)) { q = d; b = i; } } this.vic[k] = b; }
    // ciò che è stato preso vola verso chi gioca
    for (let n = 0; n < this.voli.length; n++) { const v = this.voli[n], i = v.i; v.t += dt; if (v.t < 0) continue; const k = cl(v.t / .3), e = k * k; i.p.set(i.q.x + (C.x - i.q.x) * e, i.q.y + .3 + (pl.y + .75 - i.q.y - .3) * e + Math.sin(k * Math.PI) * .45, i.q.z + (C.z - i.q.z) * e); i.m.compose(i.p, Q.setFromAxisAngle(SU, i.r + t * 9), S.setScalar(1 - .65 * e)); if (k >= 1) { V.fx.stelle(C.x, pl.y + .85, C.z, 6, i.tipo === 'cristallo' ? [0x7df3ff, 0xffffff, 0xb99bff] : [0xfff2a8, 0xffffff, 0xffb3e0], 1.4); i.p.set(0, VIA, 0); if (i.tipo === 'seme') i.t = -1; this.voli.splice(n--, 1); } }
    this._pacco(dt, pl); if (vivo) this._semi(dt, C, pl);
  }
  _pacco(dt, pl) {
    const o = this.pacco, d = this.dato, porta = !!G.s.oggi.dest; if (!porta && !d) { if (o.p.y > VIA) { o.p.set(0, VIA, 0); if (pl.tieni === 'due') pl.tieni = null; } return; } const mani = (g, v, su = 0) => { g.osso('maS', v); g.osso('maD', P); v.add(P).multiplyScalar(.5); const y = g.yaw, k = g.scala; v.x += Math.sin(y) * .13 * k; v.z += Math.cos(y) * .13 * k; v.y += (su + .035) * k; return v; }; let s = 1, r = pl.yaw;
    if (porta) { pl.tieni = 'due'; if (pl.nuota) { pl.g.osso('testa', o.p); o.p.y += .50; } else mani(pl.g, o.p); }
    else { pl.tieni = null; const g = d.a.g; d.t += dt; const k = cl(d.t / .5), e = k * k * (3 - 2 * k); if (d.t - dt <= 0) d.da = o.p.clone(); mani(g, o.p, .06); o.p.lerpVectors(d.da, o.p.clone(), e); o.p.y += Math.sin(k * Math.PI) * .22; r = pl.yaw + (g.yaw - pl.yaw) * e; s = 1 - cl((d.t - 2.3) / .25); if (d.t > 2.55) { this.V.fx.stelle(o.p.x, o.p.y + .1, o.p.z, 10); this.dato = null; o.p.set(0, VIA, 0); return; } }
    o.m.compose(o.p, Q.setFromAxisAngle(SU, r), S.setScalar(Math.max(.01, s)));
  }
  /** con l'aurora accesa i semi d'oro cadono attorno a chi gioca */
  _semi(dt, C, pl) {
    const V = this.V, K = V.cammini, acceso = trend.open?.aurora || V.aurora > .54; if (acceso && (this.tS -= dt) < 0) { this.tS = 1.7 + R() * 2.2; const i = this.semi.find(s => s.t < 0); if (i) for (let n = 0; n < 12; n++) { const a = R() * 6.28, d = 4 + R() * 11, x = C.x + Math.sin(a) * d, z = C.z + Math.cos(a) * d, c = K.cella(x, z); if (c < 0 || !K.libera(c) || Math.abs(K.y[c] / 100 - pl.y) > 1.2) continue; i.q.x = x; i.q.z = z; i.q.y = V.F.quota(x, z, K.y[c] / 100 + .4); i.t = 0; i.vita = 32 + R() * 12; i.c = true; break; } }
    for (const i of this.semi) {
      if (i.t < 0 || !i.c) continue; i.t += dt; const giu = cl(i.t / 1.5), k = i.vita - i.t; let y = .22 + Math.sin(this.t * 2.4 + i.r) * .05; if (giu < 1) { y += (1 - giu) * (1 - giu * .35) * 15; if ((i.f = (i.f || 0) - dt) < 0) { i.f = .045; V.fx.uno({ x: i.q.x, y: i.q.y + y + .2, z: i.q.z, k: T_.LUCE, c: [1, .72, .16], s0: .42, s1: .05, vita: .55, a: .9 }); } } else if (!i.giu) { i.giu = 1; V.fx.stelle(i.q.x, i.q.y + .2, i.q.z, 7, [0xffd25e, 0xfff3b0], 1.5); emit('seme-giu', i); }
      const s = k < 5 ? .55 + .45 * Math.abs(Math.sin(i.t * 7)) * cl(k / 1.2) : 1; this._metti(i, s * .999, y, V.occ.g + Math.sin(this.t * 1.6 + i.r) * .75); if (k <= 0) { i.t = -1; i.giu = 0; i.p.set(0, VIA, 0); continue; }
      if (giu >= 1 && Math.hypot(i.q.x - C.x, i.q.z - C.z) < .8 && Math.abs(i.q.y - pl.y) < 1.3) { i.c = false; i.giu = 0; i.t = 999; this.voli.push({ i, t: .1 }); G.s.semi++; emit('raccolto', 'seme'); if (!G.s.fatti.v_seme) { G.s.fatti.v_seme = 1; ui.toast({ t: 'Seme d’oro!', s: 'È caldo, e fa un rumore di campanellino.', ic: 'star', ms: 5200 }); } }
    }
  }
}
const LONTANO = { x: 1e5, y: 0, z: 1e5 };
