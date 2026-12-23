// La boccia del Rift: un piccolo mondo sotto vetro che mostra lago, aurora, pianeta e ora. È l'icona dell'andamento.
const NS = 'http://www.w3.org/2000/svg';
const s = (n, a = {}, ...k) => { const e = document.createElementNS(NS, n); for (const q in a) e.setAttribute(q, a[q]); e.append(...k); return e; };
// cielo per ora: [ora, alto, basso]
const CIELI = [[0, '#1a1450', '#43348f'], [5, '#2a1f66', '#7a4f9f'], [6.6, '#6f74cf', '#ffc9b0'], [9, '#6fb0f2', '#dcefff'], [16.5, '#6ea2ee', '#ffeedd'], [18.7, '#6a58c4', '#ffb08c'], [20.2, '#2c2170', '#9355b4'], [22, '#1a1450', '#43348f'], [24, '#1a1450', '#43348f']];
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => { const x = hx(a), y = hx(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
export const cieloOra = h => { let i = 0; while (i < CIELI.length - 2 && CIELI[i + 1][0] <= h) i++; const A = CIELI[i], B = CIELI[i + 1], t = (h - A[0]) / (B[0] - A[0]); return [mix(A[1], B[1], t), mix(A[2], B[2], t)]; };
let n = 0;
const onda = (y, a) => { let d = `M-44 60V${y}`; for (let x = -44; x < 124; x += 20) d += `q5 ${-a} 10 0t10 0`; return d + 'V60Z'; };
export function globo() {
  const id = 'gl' + ++n, g0 = s('stop', { offset: 0 }), g1 = s('stop', { offset: 1 });
  const aur = s('g', { fill: 'none', 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0 }, s('path', { d: 'M8 24q12-10 24-3t22-6 20 2', stroke: '#3fe6c8' }), s('path', { d: 'M14 32q12-9 22-3t20-5 16 1', stroke: '#c86bff' }));
  const pia = s('circle', { cx: 57, cy: 26, r: 6, fill: '#f4e9ff' }), an = s('ellipse', { cx: 57, cy: 26, rx: 11, ry: 2.6, fill: 'none', stroke: '#e6b8ff', 'stroke-width': 1.7, transform: 'rotate(-18 57 26)' });
  const acq = s('g', {}, s('path', { class: 'onda b', d: onda(0, 3.4), fill: '#7fe0ee', opacity: .75 }), s('path', { class: 'onda', d: onda(3.2, 3), fill: '#23a9cf' }));
  const el = s('svg', { viewBox: '0 0 80 80', class: 'globo', 'aria-hidden': 'true' }, s('defs', {}, s('clipPath', { id: id + 'c' }, s('circle', { cx: 40, cy: 40, r: 32 })), s('linearGradient', { id: id + 'g', x1: 0, x2: 0, y1: 0, y2: 1 }, g0, g1)),
    s('circle', { cx: 40, cy: 40, r: 38, fill: '#fff8ec' }), s('g', { 'clip-path': `url(#${id}c)` }, s('rect', { width: 80, height: 80, fill: `url(#${id}g)` }), aur, an, pia,
      s('path', { d: 'M-4 82V53q9-7 17-2l3-9 6 6 6-6 3 9q9-1 14 6 12-4 20 1 9 4 19 0V82Z', fill: '#4a3a8e' }), acq), s('path', { d: 'M16 30a26 26 0 0 1 15-14', fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .75 }), s('circle', { cx: 40, cy: 40, r: 33.6, fill: 'none', stroke: '#6a4fd0', 'stroke-width': 3 }));
  let k = '';
  return { el, set({ water, aurora, planet, ora }) { const q = [water.toFixed(2), aurora.toFixed(2), planet.toFixed(2), ora.toFixed(1)].join(); if (q === k) return; k = q; acq.setAttribute('transform', `translate(0 ${(70 - 34 * water).toFixed(1)})`); aur.setAttribute('opacity', aurora < .05 ? 0 : (.25 + .75 * aurora).toFixed(2)); const r = 4 + 6.5 * Math.min(1, (planet - 1) / .86); pia.setAttribute('r', r.toFixed(1)); an.setAttribute('rx', (r * 1.75).toFixed(1)); an.setAttribute('ry', (r * .42).toFixed(1)); const [a, b] = cieloOra(ora); g0.setAttribute('stop-color', a); g1.setAttribute('stop-color', b); } };
}
