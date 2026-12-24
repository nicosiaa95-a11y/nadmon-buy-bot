// La mappa: ridisegnata dai dati veri del mondo (quote, fondale, sentieri), con le rupi in rilievo e il lago al livello di adesso.
import { h, icon, ui, sheet } from './ui.js';
import { G } from '../state.js';
import { U } from '../motore/base.js';
import { emit, on } from '../core/util.js';
const PRATO = ['', '#86d28c', '#97da97', '#aae3a6', '#c0ecb9', '#d6cdf0'].map(c => c && [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
const RUPE = [142, 122, 205], SABBIA = [244, 226, 192], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function disegnaMappa(W) {
  const n = W.n, L = W.livelli, B = W.letto, S = (G.vill?.fu?.suolo || U.uSuolo.value).image, k = S.width / n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n), D = I.data, lago = W.yLago;
  for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
    const i = v * n + u, l = L[i]; let q; const z = v / 4 - 70, x = u / 4 - 70; let su = 0; for (let e = 1; e < 14 && v - e >= 0; e++) { const d = L[i - e * n] - l; if (d > 0 && e <= d * 5 + 1) { su = 1 - e / 15; break; } }
    if (su && l < 5) q = mix(RUPE, [104, 84, 170], su * .8); else if (!l) { const y = B[i] / 1000, a = z < 1 && x > -20 && x < -5 ? 1.5 : lago; q = y < a - .02 ? mix([152, 229, 238], [58, 150, 214], Math.min(1, (a - y) / 2.6) ** .7) : y < a + .1 ? [255, 250, 236] : mix(SABBIA, [226, 200, 172], Math.max(0, Math.min(1, .5 - y * .3))); }
    else { const p = (Math.floor(v * k) * S.width + Math.floor(u * k)) * 4, s = S.data[p + 2]; q = s > 128 && l < 5 ? S.data[p + 3] > 128 ? [226, 196, 160] : [240, 230, 214] : PRATO[l]; if (v < n - 1 && L[i + n] < l) q = [250, 255, 240]; }
    const o = i * 4; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = 255;
  } g.putImageData(I, 0, 0);
  const cer = (x, z, r, a, b) => { const u = (x + 70) * 4, v = (z + 70) * 4; g.fillStyle = 'rgba(60,40,120,.22)'; g.beginPath(); g.ellipse(u, v + r * .55, r, r * .6, 0, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(u, v - r * .4, r, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(u - r * .25, v - r * .7, r * .5, 0, 7); g.fill(); }, hx = x => '#' + x.toString(16).padStart(6, '0');
  const T = []; for (const q of W.gruppi) { const a = /^alber/.test(q.n) ? 5.4 : /^abete/.test(q.n) ? 4.4 : /^cristalli/.test(q.n) ? 3 : 0; if (a) for (const m of q.M) T.push([m.p.x, m.p.z, a * m.s, q]); } T.sort((a, b) => a[1] - b[1]); for (const [x, z, r, q] of T) { const t = q.tinta; cer(x, z, r, t ? hx(t[1]) : '#7fdcf2', t ? hx(t[2]) : '#e3fbff'); }
  for (const o of W.oggetti) if (/^casa\d|cupola|sartoria|emporio|osservatorio|palco|capsula|soglia/.test(o.m)) { const u = (o.p[0] + 70) * 4, v = (o.p[2] + 70) * 4, r = /cupola|osserv|palco/.test(o.m) ? 17 : /casa/.test(o.m) ? 10 : 13; g.save(); g.translate(u, v); g.fillStyle = 'rgba(60,40,120,.28)'; g.beginPath(); g.roundRect(-r, -r * .5, r * 2, r * 1.5, 5); g.fill(); g.fillStyle = '#fff6e6'; g.beginPath(); g.roundRect(-r * .88, -r * .55, r * 1.76, r * 1.2, 4); g.fill(); g.fillStyle = o.c ? hx(o.c[1] ?? 0x6a4fd0) : '#6a4fd0'; g.beginPath(); g.moveTo(-r * 1.1, -r * .2); g.lineTo(-r * .7, -r * 1.25); g.lineTo(-r * .3, -r * .85); g.lineTo(r * .3, -r * .85); g.lineTo(r * .7, -r * 1.25); g.lineTo(r * 1.1, -r * .2); g.closePath(); g.fill(); g.restore(); }
  for (const id of ['passerella', 'molo', 'ponte']) { const o = W.posti[id]; if (!o) continue; const a = o.r * Math.PI / 180, l = id === 'passerella' ? [0, 15] : id === 'molo' ? [0, 11] : [-3.1, 3.1]; g.strokeStyle = id === 'ponte' ? '#f3ecff' : '#b98a63'; g.lineWidth = id === 'molo' ? 9 : 7; g.beginPath(); for (const t of l) g.lineTo((o.p[0] + Math.sin(a) * t + 70) * 4, (o.p[2] + Math.cos(a) * t + 70) * 4); g.stroke(); }
  return c;
}
export const LUOGHI = [
  ['colonia', 'Colonia', 'dome', -22.5, -9.4, 'l'], ['piazza', 'Piazza', 'chart', -22, 0, 'r'], ['sartoria', 'Sartoria', 'shirt', -25.6, 11.5, 'l'], ['emporio', 'Emporio', 'box', -24.8, 20.5, 'l'], ['approdo', 'Approdo', 'pod', -20, 41.4], ['molo', 'Molo', 'anchor', -7.4, 32.1, 'r'], ['isolotto', 'Isolotto', 'island', 6, 7], ['arco', 'Grande Arco', 'arch', 37.5, 4.4], ['palco', 'Palco di Eco', 'music', 37, -17.8], ['osservatorio', 'Osservatorio', 'scope', 24, -49.4], ['terrazze', 'Terrazze', 'home', -44.6, 1.6], ['soglia', 'La Soglia', 'aurora', -51.8, -9.8], ['cascata', 'Cascata', 'fall', -14, -40],
].map(([id, n, ic, x, z, lab]) => ({ id, n, ic, x, z, lab }));
ui.panels.mappa = {
  make(api) {
    const V = G.vill, c = disegnaMappa(V.W), box = h('div.mappa', c), P = v => ((v + 70) / 140 * 100).toFixed(2) + '%', q = new Map(); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Mappa del Rift');
    const vai = h('button.btn.pri', { hidden: true, onclick: () => { ui.closeAll(); emit('guida', scelto); } }, icon('cometa', 20), 'Accompagnami'), segna = new Map(), dist = l => Math.round(Math.hypot(l.x - V.qui.x, l.z - V.qui.z)) + ' m'; let scelto = null;
    const scegli = l => { scelto = l; for (const [k, bb] of segna) for (const b of bb) b.setAttribute('aria-pressed', String(k === l)); vai.hidden = false; }, el = h('div.elenco', { role: 'group', 'aria-label': 'Luoghi del Rift' });
    for (const l of LUOGHI) { const v = G.s.visti.includes(l.id), m = h('button.luogo' + (l.lab ? '.' + l.lab : '') + (v ? '' : '.nuovo'), { style: { left: P(l.x), top: P(l.z) }, tabIndex: -1, 'aria-label': l.n, onclick: () => scegli(l) }, icon(l.ic, 20), h('span', l.n)), r = h('button.posto' + (v ? '' : '.nuovo'), { onclick: () => scegli(l) }, icon(l.ic, 20), h('span', l.n), h('small', v ? dist(l) : 'nuovo')); segna.set(l, [m, r]); box.append(m); el.append(r); }
    const seg = (id, ic, col) => { let e = q.get(id); if (!e) { e = h('div.io'); e.innerHTML = ic === 'io' ? '<svg viewBox="0 0 40 40" width="100%"><path d="M20 3 33 33 20 26 7 33Z" fill="#ff5fa8" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/></svg>' : `<svg viewBox="0 0 40 40" width="100%"><path d="M9 17 8 6l8 5h8l8-5-1 11a11 11 0 1 1-22 0Z" fill="${col}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`; box.append(e); q.set(id, e); } return e; };
    const agg = () => { const p = V.qui, a = seg('io', 'io'); a.style.left = P(p.x); a.style.top = P(p.z); a.style.transform = `rotate(${(Math.PI - p.yaw).toFixed(2)}rad)`; const b = seg('neb', 'g', '#3f8cf5'); const n = V.dentro ? { x: p.x + 1, z: p.z + 1 } : V.neb.p; b.style.left = P(n.x); b.style.top = P(n.z); const vivi = new Set(['io', 'neb']); for (const [id, x, z, col] of G.segni?.() || []) { const e = seg(id, 'g', col); vivi.add(id); e.style.left = P(x); e.style.top = P(z); } for (const [id, e] of q) if (!vivi.has(id)) { e.remove(); q.delete(id); } }; agg(); api.iv = setInterval(agg, 120);
    return sheet('Mappa del Rift', 'map', { cls: 'larga', foot: [h('small', { style: { flex: 1 } }, 'Scegli un luogo: una scia di luce ti ci porta.'), vai] }, h('div.carta', box, el));
  }, done(api) { clearInterval(api.iv); },
};
