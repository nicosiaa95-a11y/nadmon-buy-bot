// Rete dei percorsi: la usano la freccia della meta e il fiuto di Nebula. Gli archi con "when" valgono solo con il Rift nello stato giusto.
import { PATHS, BRIDGE, STONES, AURORA_BRIDGE, SOGLIA, SPOTS } from './map.js';
import { trend } from './trend.js';
const N = [], E = []; const node = (x, z, y) => { N.push([x, z, y]); E.push([]); return N.length - 1; };
const link = (a, b, when, k = 1) => { const d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1], (N[a][2] - N[b][2]) * .6) * k; E[a].push([b, d, when]); E[b].push([a, d, when]); };
const ends = [], secco = () => trend.view.level < 2.1, pieno = () => trend.open.grotta, ponte = () => trend.open.aurora;
for (const P of PATHS) { let prev = -1; const w = P.id === 'scalinata' || P.id === 'fondale' ? secco : null; P.p.forEach((q, i) => { const id = node(q[0], q[1], q[2]); if (prev >= 0) { const a = N[prev], n = Math.max(1, Math.round(Math.hypot(q[0] - a[0], q[1] - a[1]) / 7)); let from = prev; for (let k = 1; k < n; k++) { const t = k / n, m = node(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t, a[2] + (q[2] - a[2]) * t); link(from, m, w); from = m; } link(from, id, w); } prev = id; if (i === 0 || i === P.p.length - 1) ends.push([id, P.id]); }); }
for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) { const [a, p] = ends[i], [b, q] = ends[j], d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); if (p !== q && d < 11) link(a, b, p === 'fondale' || q === 'fondale' ? secco : null); }
// anello della piazza attorno al totem
const pz = [[-38, 12], [-39, 5], [-44, 3], [-50, 7], [-50, 14], [-44, 17]].map(([x, z]) => node(x, z, 15)); pz.forEach((a, i) => link(a, pz[(i + 1) % pz.length]));
const near = (x, z, y, list) => { let b = -1, d = 1e9; for (const i of list ?? N.keys()) { const q = Math.hypot(N[i][0] - x, N[i][1] - z) + (y === undefined ? 0 : Math.abs(N[i][2] - y) * 2.2); if (q < d) { d = q; b = i; } } return b; };
for (const [id] of ends) for (const p of pz) if (Math.hypot(N[id][0] - N[p][0], N[id][1] - N[p][1]) < 9.5 && Math.abs(N[id][2] - 15) < 1) link(id, p);
// ponte sospeso, isolotto, pietre, Grande Arco, ponte d'aurora
const b0 = node(-29, 7, 15), b1 = node(-13, 3, 12.7), b2 = node(2.2, -.9, 13), is = node(8, -3, 13); link(b0, pz[0]); link(b0, pz[1]); link(b0, b1); link(b1, b2); link(b2, is); let s = is; for (const [x, z, , y] of STONES) { const n = node(x, z, y); link(s, n); s = n; } const a1 = node(30, -21.6, 21), top = node(36.4, -19, 23.9), ab = node(...[0, 2, 1].map(i => AURORA_BRIDGE.a[i])), ae = node(...[0, 2, 1].map(i => AURORA_BRIDGE.b[i])), so = node(SOGLIA.x, SOGLIA.z, SOGLIA.y); link(s, a1); link(a1, top); link(top, ab); link(ab, ae, ponte); link(ae, so);
// a nuoto fino alla grotta quando il lago è pieno
const mo = near(-14, 35), w1 = node(-4, 20, 8), w2 = node(0, -6, 8), w3 = node(5.5, -36, 8), gr = node(6, -51, 7.9); link(mo, w1, pieno); link(w1, w2, pieno); link(w2, w3, pieno); link(w3, gr, pieno);
for (const k of ['sartoria', 'emporio', 'osservatorio', 'palco', 'cristalli', 'approdo', 'cascata']) { const q = SPOTS[k], n = node(q.x, q.z, 0), m = near(q.x, q.z, undefined, [...N.keys()].filter(i => i !== n)); N[n][2] = N[m][2]; link(n, m); }
export function route(ax, ay, az, bx, by, bz) { // → elenco di punti [x,z,y] fino alla meta, o null se oggi non si passa
  const s = near(ax, az, ay), e = near(bx, bz, by), D = new Float64Array(N.length).fill(1e9), P = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length); D[s] = 0;
  for (;;) { let u = -1, d = 1e9; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < d) { d = D[i]; u = i; } if (u < 0 || u === e) break; done[u] = 1; for (const [v, w, c] of E[u]) if ((!c || c()) && d + w < D[v]) { D[v] = d + w; P[v] = u; } }
  if (D[e] > 1e8) return null; const o = [[bx, bz, by]]; for (let i = e; i >= 0; i = P[i]) o.unshift(N[i]); while (o.length > 1 && Math.hypot(o[0][0] - ax, o[0][1] - az) + Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]) > Math.hypot(o[1][0] - ax, o[1][1] - az) * 1.12 + .5 && Math.hypot(o[0][0] - ax, o[0][1] - az) < 9) o.shift(); return Object.assign(o, { len: D[e] });
}
export const along = (R, x, z, d) => { let px = x, pz = z; for (const q of R) { const L = Math.hypot(q[0] - px, q[1] - pz); if (L >= d) return [px + (q[0] - px) * d / L, pz + (q[1] - pz) * d / L, q[2]]; d -= L; px = q[0]; pz = q[1]; } return R.at(-1); };
export const NODI = N;
