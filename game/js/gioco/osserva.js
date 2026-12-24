// La vista periferica: chi e che cosa c'è attorno a chi gioca, anche fuori dall'inquadratura. Sui bordi compaiono i volti e i segnali di chi è vicino;
// "Osserva" manda un'onda e per qualche secondo dà un nome a tutto ciò che si può usare; un tocco su una persona o una cosa ci porta fin lì.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { G } from '../state.js';
import { ui, h, icon } from '../ui/ui.js';
import { I } from '../core/input.js';
import { emit } from '../core/util.js';
import { COSE } from './cose.js';
import { GENTE } from '../data/gente.js';
import { codice } from '../data/aspetto.js';
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, P = new T.Vector3(), RAGGIO = 30, DURA = 7, FONDO = 0x3a2b63;
export class Osserva {
  constructor(V, pa) { this.V = V; this.pa = pa; this.t = 99; this.L = []; this.pool = []; this.volti = new Map(); this.meta = null; this.el = h('div.perif', { 'aria-hidden': 'true' }); document.getElementById('hud').prepend(this.el); }
  get az() { return this.V.dentro?.az || this.pa.az; }
  /** tutto ciò che si può usare o raccogliere entro r metri, dal più vicino */
  intorno(r) {
    const { V, pa } = this, q = V.pl.p, L = [], d = c => Math.hypot(c.x - q.x, c.z - q.z);
    for (const p of this.az.punti) { if (p.id.startsWith('c_') || p.se && !p.se()) continue; const c = p.pos ? p.pos() : p, m = d(c); if (m > r) continue; L.push({ id: p.id, p, c: p.fum || c, vai: c, d: m, h: p.h ?? 1.3, ic: p.ic, n: (typeof p.t === 'function' ? p.t() : p.t).replace(/^(Parla con|Saluta) (?=\S)/, '') }); }
    if (!V.dentro && pa.cose?.L) for (const k in COSE) for (const i of pa.cose.L[k]) { if (!i.c || !pa.cose._asciutto(i)) continue; const m = d(i.q); if (m < r * .8) L.push({ id: i.id, i, c: i.q, vai: i.q, d: m, h: .75, ic: COSE[k].ic, n: COSE[k].n, r: COSE[k].tocco ? .2 : .8 }); }
    return L.sort((a, b) => a.d - b.d);
  }
  /** l'onda: parte da chi gioca e scopre un punto dopo l'altro */
  guarda() { const { V } = this, p = V.pl.p; if (this.t < 1) return; this.t = 0; this.L = this.intorno(V.dentro ? 12 : RAGGIO).slice(0, 22); for (let i = 0; i < 3; i++) setTimeout(() => V.fx.anello(p.x, V.pl.y + .06, p.z, 5 + i * 6, .75 + i * .2, .8 - i * .2), i * 130); emit('osserva', this.L.length); }
  passo(dt) {
    const { V } = this, pl = V.pl; this.t += dt; if (this.t < 1.5 && pl.vel < .6 && !pl.seduto) { const a = pl.yaw + Math.sin(this.t * 4.2) * 1.05; pl.g.guarda = { x: pl.p.x + Math.sin(a) * 3, y: pl.y + 1.0, z: pl.p.z + Math.cos(a) * 3 }; this.gira = 1; } else if (this.gira) { this.gira = 0; if (!this.pa.dialogo.a) pl.g.guarda = null; }
    const m = this.meta; if (m && !pl.verso) this.meta = null; else if (m && (m.t -= dt) < 0) { m.t = .7; V.fx.anello(m.x, m.y + .06, m.z, 1.1, .7, .7); }
  }
  // ---- toccare e andare ----------------------------------------------------------------------------------
  /** un tocco secco sullo schermo: la persona o la cosa più vicina al dito; due tocchi sul terreno: ci va di corsa */
  tocca({ x, y, doppio, dito }) {
    const { V } = this, pl = V.pl, k = V.R.A / 2 / Math.tan(V.R.cam.fov * Math.PI / 360); if (pl.aria || this.pa.gara.viva) return; let b = null, q = 1;
    for (const o of this.intorno(V.dentro ? 14 : 36)) { const s = V.schermo(o.c.x, (o.vai.y ?? pl.y) + o.h * .52, o.c.z); if (!s) continue; const d = Math.hypot(s.x - x, (s.y - y) * .8) / Math.max(dito ? 36 : 24, .60 * k / s.d) + s.d * .003; if (d < q) { q = d; b = o; } }
    if (b) return this.va(b.vai, { fino: b.p ? Math.max(.4, (b.p.r || 1.6) * .6) : b.r, poi: () => { if (b.i) { if (!COSE[b.i.tipo].tocco && b.i.c) this.pa.cose.raccogli(b.i); return; } if (b.p.se && !b.p.se()) return; const c = b.p.pos ? b.p.pos() : b.p; if (Math.hypot(c.x - pl.p.x, c.z - pl.p.z) > (b.p.r || 1.6) + .5) return; pl.yaw = Math.atan2(c.x - pl.p.x, c.z - pl.p.z); this.az.fermo = .35; b.p.fn(b.p); } });
    if (doppio && !V.dentro) { const g = this.terreno(x, y); if (g) this.va(g, { fino: .3 }); }
  }
  va(c, { fino, poi }) {
    const { V } = this, pl = V.pl, y = c.y ?? pl.y, l = Math.hypot(c.x - pl.p.x, c.z - pl.p.z); if (pl.seduto) pl.alzati(); if (l < fino + .15) return poi?.(); emit('ui', 'move'); V.fx.anello(c.x, y + .06, c.z, 1.1, .7, .8); this.meta = { x: c.x, y, z: c.z, t: .7 };
    const via = nodi => { if (I.mx || I.my) return; pl.verso = { nodi, i: 0, fino, corre: l > 6.5, fn: no => { this.meta = null; if (!no) poi?.(); } }; }; if (V.dentro || l < 2.4) return via([[c.x, c.z]]); pl.verso = { x: pl.p.x, z: pl.p.z, max: 1.5 };
    this.rich && (this.rich.via = true); this.rich = V.cammini.chiedi(pl.p.x, pl.p.z, c.x, c.z, N => { this.rich = null; if (!N || !N.length) { pl.verso = null; this.meta = null; ui.toast({ t: 'Da qui non ci si arriva', s: 'Prova ad avvicinarti da un’altra parte.', ic: 'lente' }); return; } const u = N.at(-1); if (Math.hypot(u[0] - c.x, u[1] - c.z) < 1.4 && Math.hypot(u[0] - c.x, u[1] - c.z) > .12) N.push([c.x, c.z]); via(N); });
  }
  /** il punto del terreno sotto un pixel, tenendo conto del mondo curvo */
  terreno(x, y) { const { V } = this, C = V.R.cam, K = U.uCur.value, D = U.uCurD.value; P.set(x / V.R.L * 2 - 1, 1 - y / V.R.A * 2, .5).unproject(C).sub(C.position).normalize(); for (let t = 2; t < 60; t += .16) { const X = C.position.x + P.x * t, Y = C.position.y + P.y * t, Z = C.position.z + P.z * t, d = Math.max((X - K.x) * D.x + (Z - K.y) * D.y, 0), g = V.F.quota(X, Z, 90); if (g > -50 && g < 60 && Y < g - d * d * K.z) return { x: X, y: g, z: Z }; } return null; }
  // ---- disegno ------------------------------------------------------------------------------------------
  /** volto di una persona in un medaglione: si disegna una volta sola, poi si riusa */
  _volto(look) { const k = codice(look); let e = this.volti.get(k); if (!e || !e.isConnected && !G.ritratti.pronto(look, 'viso', FONDO)) { e = G.ritratti.chiedi(look, 'viso', FONDO); this.volti.set(k, e); if (this.volti.size > 60) this.volti.delete(this.volti.keys().next().value); } return e; }
  mostra() {
    const { V, pa } = this, pl = V.pl, p = pl.p, W = V.R.L, H = V.R.A, tocco = I.device === 'touch', L = [], attivo = this.t < DURA && !this.pa.gente.parlante, cop = ui.coperti ||= new Set(); cop.clear();
    if (attivo) { let n = 0; for (const o of this.L) { if (o.p?.se && !o.p.se() || o.i && !o.i.c) continue; const c = o.p?.pos ? o.p.pos() : o.c, da = Math.hypot(c.x - p.x, c.z - p.z), a = cl((this.t - da * .030) * 5) * cl((DURA - this.t) * 2); if (a <= 0) continue; const s = V.schermo(c.x, (o.vai.y ?? pl.y) + o.h, c.z); if (s && s.x > 24 && s.x < W - 24 && s.y > 60 && s.y < H - 20) { if (this.az.scelto !== o.p && n++ < 14) cop.add(o.id), ui.tag('oss' + o.id, { n: o.n, mark: o.ic, r: da > 4 ? Math.round(da) + ' m' : '', cls: 'oss', x: s.x, y: s.y, d: s.d, s: cl(11 / s.d, .58, .95), a }); } else L.push({ id: o.id, ic: o.ic, x: c.x, z: c.z, d: da, pr: 3 + da * .02, a }); } }
    if (!V.dentro && G.s.opz.perif !== 0) {
      const M = pa.traguardo(); if (M?.x !== undefined && M.d > 5) L.push({ id: 'meta', ic: 'flag', cls: 'oro', x: M.x, z: M.z, d: M.d, pr: 0, a: 1, m: 1 });
      for (const a of pa.gente.L) { if (a.dentro) continue; const d = Math.hypot(a.p.x - p.x, a.p.z - p.z), m = pa.segno(a.id); if (d < (m ? 30 : 15)) L.push({ id: a.id, volto: GENTE[a.id], ic: m, x: a.p.x, z: a.p.z, d, pr: m ? 1.5 : 2 + d * .01, a: cl(((m ? 30 : 15) - d) * .3) }); }
      for (const a of pa.altri.vicini?.() || []) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < 90) L.push({ id: 'g' + a.id, cls: 'pg', volto: a.look, x: a.x, z: a.z, d, pr: 1 + d * .005, a: 1, m: d > 12 }); }
    }
    const mx = 38, su = tocco ? 92 : 104, giu = tocco ? 96 : I.device === 'kb' ? 118 : 92, hw = W / 2 - mx, cy = (su + H - giu) / 2, hh = (H - su - giu) / 2, g = V.occ.g, posti = []; let n = 0; L.sort((a, b) => a.pr - b.pr);
    for (const o of L) {
      if (n >= (attivo ? 9 : 5)) break; const s = V.schermo(o.x, V.dentro ? pl.y + .8 : pl.y + .9, o.z); if (s && s.x > 10 && s.x < W - 10 && s.y > 46 && s.y < H - 8) continue; const a = Math.atan2(o.x - p.x, -(o.z - p.z)) + g, ux = Math.sin(a), uy = -Math.cos(a), k = 1 / Math.max(Math.abs(ux) / hw, Math.abs(uy) / hh); let x = W / 2 + ux * k, y = cy + uy * k; const lato = Math.abs(ux) / hw > Math.abs(uy) / hh; let ok = false; for (const f of [0, 1, -1, 2, -2]) { const X = lato ? x : cl(x + f * 50, mx, W - mx), Y = lato ? cl(y + f * 50, su, H - giu) : y; if (!posti.some(q => Math.hypot(q[0] - X, q[1] - Y) < 46)) { x = X; y = Y; ok = true; break; } } if (!ok) continue; posti.push([x, y]);
      let e = this.pool[n]; if (!e) { e = { el: h('div.bordo', h('i')), k: '' }; e.c = h('span'); e.s = h('small'); e.el.append(e.c, e.s); this.pool.push(e); this.el.append(e.el); } n++; const key = o.id + '|' + o.ic + '|' + (o.cls || '') + (o.volto ? '|' + codice(o.volto) : ''); if (e.k !== key) { e.k = key; e.el.className = 'bordo' + (o.cls ? ' ' + o.cls : '') + (o.volto ? ' volto' : ''); e.c.replaceChildren(...[o.volto && this._volto(o.volto), o.ic && icon(o.ic, o.volto ? 13 : 21)].filter(Boolean)); } const t = o.m ? Math.round(o.d) + ' m' : ''; if (e.tt !== t) { e.tt = t; e.s.textContent = t; }
      e.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.el.firstChild.style.transform = `rotate(${a.toFixed(3)}rad)`; e.el.style.opacity = o.a.toFixed(2); if (e.via) { e.via = false; e.el.style.display = ''; }
    }
    for (let i = n; i < this.pool.length; i++) { const e = this.pool[i]; if (!e.via) { e.via = true; e.el.style.display = 'none'; } }
  }
}
