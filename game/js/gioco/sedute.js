// Dove ci si siede: due posti per panchina e quattro sul bordo del molo. Chi è già seduto occupa il posto (campo chi).
const RAD = Math.PI / 180;
export function sedute(W) {
  const L = []; for (const o of W.oggetti) if (o.m === 'panchina') { const a = o.r * RAD, s = Math.sin(a), c = Math.cos(a), P = [-.36, .36].map(f => { const x = o.p[0] + c * f, z = o.p[2] - s * f; return { id: 'panca', x: x + s * .02, y: o.p[1] + .2225, z: z + c * .02, ax: x, ay: o.p[1], az: z, r: 1.35, yaw: a, tipo: 1, ux: x + s * .8, uz: z + c * .8, chi: null }; }); for (const i of [0, 1]) { const q = P[1 - i]; P[i].altro = q; P[i].nebula = { x: q.ax, y: o.p[1] + .445, z: q.az, yaw: a, modo: 'siede' }; } L.push(...P); }
  const o = W.posti.molo; if (o) { const a = o.r * RAD, s = Math.sin(a), c = Math.cos(a), P = (lx, lz) => [o.p[0] + c * lx + s * lz, o.p[2] - s * lx + c * lz]; for (const [lx, lz, g, vx] of [[-.42, 10.72, 0, .85], [.42, 10.72, 0, -.85], [-1.02, 7.2, -90, 0], [1.02, 7.2, 90, 0]]) { const [x, z] = P(lx, lz), yaw = a + g * RAD, [ux, uz] = P(lx * .4, lz - (g ? 0 : .9)), [nx, nz] = P(lx + vx, lz + (g ? .85 : 0)); L.push({ id: 'molo', x, y: o.p[1] - .225, z, ax: x, ay: o.p[1], az: z, r: 1.15, yaw, tipo: 1, ux, uz, chi: null, nebula: { x: nx, y: o.p[1] + .005, z: nz, yaw, modo: 'siede' } }); } const M = L.slice(-4); M[0].altro = M[1]; M[1].altro = M[0]; }
  return L;
}
/** il posto libero più vicino a un punto */
export const libero = (L, x, z, r = 3) => { let b = null, q = r; for (const s of L) { const d = Math.hypot(s.ax - x, s.az - z); if (!s.chi && d < q) { q = d; b = s; } } return b; };
