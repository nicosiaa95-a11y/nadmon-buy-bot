// L'orologio da taschino del Rift: nel quadrante c'è il mondo vero (lago, aurora, pianeta, cielo dell'ora), sopra girano le lancette.
const NS = 'http://www.w3.org/2000/svg';
const s = (n, a = {}, ...k) => { const e = document.createElementNS(NS, n); for (const q in a) e.setAttribute(q, a[q]); e.append(...k); return e; };
// cielo per ora: [ora, alto, basso]
const CIELI = [[0, '#1a1450', '#43348f'], [5, '#2a1f66', '#7a4f9f'], [6.6, '#6f74cf', '#ffc9b0'], [9, '#6fb0f2', '#dcefff'], [16.5, '#6ea2ee', '#ffeedd'], [18.7, '#6a58c4', '#ffb08c'], [20.2, '#2c2170', '#9355b4'], [22, '#1a1450', '#43348f'], [24, '#1a1450', '#43348f']];
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => { const x = hx(a), y = hx(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
export const cieloOra = h => { let i = 0; while (i < CIELI.length - 2 && CIELI[i + 1][0] <= h) i++; const A = CIELI[i], B = CIELI[i + 1], t = (h - A[0]) / (B[0] - A[0]); return [mix(A[1], B[1], t), mix(A[2], B[2], t)]; };
let n = 0;
const onda = (y, a) => { let d = `M-44 60V${y}`; for (let x = -44; x < 124; x += 20) d += `q5 ${-a} 10 0t10 0`; return d + 'V60Z'; };
const P2 = (r, a) => (40 + r * Math.sin(a)).toFixed(2) + ' ' + (40 - r * Math.cos(a)).toFixed(2);
export function globo() {
  const id = 'gl' + ++n, g0 = s('stop', { offset: 0 }), g1 = s('stop', { offset: 1 }), oro = `url(#${id}o)`, G = (q, a, L) => s('linearGradient', { id: id + q, ...a }, ...L.map(([o, c]) => s('stop', { offset: o, 'stop-color': c })));
  const aur = s('g', { fill: 'none', 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0 }, s('path', { d: 'M10 25q12-10 24-3t20-5 18 2', stroke: '#3fe6c8' }), s('path', { d: 'M14 33q12-9 22-3t18-5 14 1', stroke: '#c86bff' }));
  const pia = s('circle', { cx: 55, cy: 27, r: 6, fill: '#f4e9ff' }), an = s('ellipse', { cx: 55, cy: 27, rx: 11, ry: 2.6, fill: 'none', stroke: '#e6b8ff', 'stroke-width': 1.7, transform: 'rotate(-18 55 27)' });
  const acq = s('g', {}, s('path', { class: 'onda b', d: onda(0, 3.4), fill: '#7fe0ee', opacity: .75 }), s('path', { class: 'onda', d: onda(3.2, 3), fill: '#23a9cf' }));
  let tacche = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; tacche += i % 3 ? `M${P2(29.3, a)}L${P2(31.900, a)}` : ''; }
  const rombi = [0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return `M${P2(33.2, a)}L${P2(30.6, a + .075)}L${P2(28, a)}L${P2(30.6, a - .075)}Z`; }).join('');
  const lanc = (d, w) => s('path', { d, fill: '#fff3d0', stroke: '#241843', 'stroke-width': w, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }), ore = lanc('M40 45.500 37.300 38.500 38.700 27 40 20.500 41.300 27 42.700 38.500Z', 2.2), min = lanc('M40 47 38.500 39 40 12 41.500 39Z', 1.8);
  const el = s('svg', { viewBox: '-2 -34 84 116', class: 'globo', 'aria-hidden': 'true' }, s('defs', {}, s('clipPath', { id: id + 'c' }, s('circle', { cx: 40, cy: 40, r: 28.5 })), s('linearGradient', { id: id + 'g', x1: 0, x2: 0, y1: 0, y2: 1 }, g0, g1), G('o', { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, '#fff0c6'], [.28, '#d9b066'], [.52, '#8d6530'], [.74, '#e9c983'], [1, '#a77a3a']])),
    s('path', { d: 'M40 -14V-140', stroke: '#6f4c20', 'stroke-width': 5.4, 'stroke-dasharray': '5.5 2.6', 'stroke-linecap': 'round', fill: 'none' }), s('path', { d: 'M40 -14V-140', stroke: '#e2bd76', 'stroke-width': 3, 'stroke-dasharray': '5.5 2.6', 'stroke-linecap': 'round', fill: 'none' }),
    s('circle', { cx: 40, cy: -10, r: 7.5, fill: 'none', stroke: '#6f4c20', 'stroke-width': 4.6 }), s('circle', { cx: 40, cy: -10, r: 7.5, fill: 'none', stroke: oro, 'stroke-width': 3 }), s('path', { d: 'M34.500 -3h11l1.500 6h-14Z', fill: oro, stroke: '#6f4c20', 'stroke-width': 1 }),
    s('circle', { cx: 40, cy: 40, r: 39, fill: oro, stroke: '#6f4c20', 'stroke-width': 1.2 }), s('circle', { cx: 40, cy: 40, r: 36.2, fill: 'none', stroke: '#6f4c20', 'stroke-width': .9, opacity: .8 }), s('circle', { cx: 40, cy: 40, r: 34, fill: '#1d1339', stroke: '#6f4c20', 'stroke-width': 1.4 }),
    s('g', { 'clip-path': `url(#${id}c)` }, s('rect', { width: 80, height: 80, fill: `url(#${id}g)` }), aur, an, pia, s('path', { d: 'M-4 82V53q9-7 17-2l3-9 6 6 6-6 3 9q9-1 14 6 12-4 20 1 9 4 19 0V82Z', fill: '#4a3a8e' }), acq), s('circle', { cx: 40, cy: 40, r: 28.5, fill: 'none', stroke: '#d9b066', 'stroke-width': .8 }),
    s('path', { d: tacche, stroke: '#f0cf86', 'stroke-width': 1.5, 'stroke-linecap': 'round' }), s('path', { d: rombi, fill: '#fff0c6' }), ore, min, s('circle', { cx: 40, cy: 40, r: 2.5, fill: '#e9c983', stroke: '#241843', 'stroke-width': .9 }), s('path', { d: 'M17 31a25 25 0 0 1 14-14', fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .5 }));
  let k = '', m = -1;
  return { el, set({ water, aurora, planet, ora }) {
    const t = Math.round(ora * 120) / 120; if (t !== m) { m = t; ore.setAttribute('transform', `rotate(${(t % 12 * 30).toFixed(1)} 40 40)`); min.setAttribute('transform', `rotate(${(t % 1 * 360).toFixed(1)} 40 40)`); }
    const q = [water.toFixed(2), aurora.toFixed(2), planet.toFixed(2), ora.toFixed(1)].join(); if (q === k) return; k = q; acq.setAttribute('transform', `translate(0 ${(67 - 31 * water).toFixed(1)})`); aur.setAttribute('opacity', aurora < .05 ? 0 : (.25 + .75 * aurora).toFixed(2)); const r = 4 + 6 * Math.min(1, (planet - 1) / .86); pia.setAttribute('r', r.toFixed(1)); an.setAttribute('rx', (r * 1.75).toFixed(1)); an.setAttribute('ry', (r * .42).toFixed(1)); const [a, b] = cieloOra(ora); g0.setAttribute('stop-color', a); g1.setAttribute('stop-color', b);
  } };
}
