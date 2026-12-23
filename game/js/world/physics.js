// Terreno a griglia + solidi semplici (scatole ruotate, cilindri, rampe). Nessun motore esterno: basta per camminare, saltare e nuotare.
import { clamp, lerp, fbm, noise, smooth } from '../core/util.js';
import { GRID, LAKE, PLATEAUS, CARVES, PATHS } from './map.js';

const dRect = (x, z, r) => Math.hypot(Math.max(0, Math.abs(x - r.x) - r.hx), Math.max(0, Math.abs(z - r.z) - r.hz));
const maskOf = (x, z, r) => 1 - smooth(0, r.s, r.r ? Math.hypot(x - r.x, z - r.z) - r.r : dRect(x, z, r));
export function pathAt(x, z, P) { // distanza e quota sul sentiero più vicino
  let best = 1e9, y = 0; const p = P.p;
  for (let i = 1; i < p.length; i++) { const [ax, az, ay] = p[i - 1], [bx, bz, by] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < best) { best = d; y = lerp(ay, by, t); } }
  return [best, y];
}
export function buildTerrain() {
  const { x0, z0, nx, nz } = GRID, H = new Float32Array(nx * nz), pathM = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i, z = z0 + j, dx = x - LAKE.x, dz = z - LAKE.z, e = Math.hypot(dx / LAKE.rx, dz / LAKE.rz) + (fbm(x * .055 + 3, z * .055 + 7, 3) - .45) * .15;
    const L = Math.hypot(dx, dz) || 1, wE = Math.max(0, dx / L) ** 2, wW = Math.max(0, -dx / L) ** 2, wS = Math.max(0, dz / L) ** 2, wN = Math.max(0, -dz / L) ** 2;
    const rim = (11 * wE + 10 * wS + 15 * wW + 27 * wN + 1e-6) / (wE + wS + wW + wN + 1e-6), n = fbm(x * .09, z * .09, 4);
    const soft = lerp(.07, .21, smooth(.35, .9, wS));
    let bed = .9 + (noise(x * .13, z * .13) - .5) * 1.5 - 1.5 * Math.exp(-(((x - 12) / 9) ** 2 + ((z + 16) / 6) ** 2)) - 1.7 * Math.exp(-(((x - 38) / 10) ** 2 + ((z - 2) / 5) ** 2)); // due pozze che non si asciugano mai
    bed += 5.5 * Math.exp(-(((x - 20) / 4.4) ** 2 + ((z + 26) / 4) ** 2)) + 5 * Math.exp(-(((x - 49.5) / 4.6) ** 2 + ((z + 13.5) / 4.2) ** 2)); // piedi dell'arco
    const steps = (v, k) => { const q = v * k, f = Math.floor(q); return (f + smooth(.25, .75, q - f)) / k; };
    let out = rim + (n - .45) * 6 + Math.max(0, fbm(x * .035 + 9, z * .035, 3) - .52) * 26 * smooth(1.25, 1.9, e); out = lerp(out, steps(out, .4), .6);
    let h = lerp(bed, out, smooth(1 - soft, 1 + soft * .9, e));
    const edge = Math.max(Math.max(Math.abs(x + 11) - 100, 0), Math.max(Math.abs(z + 2) - 72, 0)); h += smooth(0, 13, edge) * (20 + 16 * n) * (wS > .5 && x > -40 && x < 70 ? .55 : 1);
    let pm = 0;
    for (const p of PLATEAUS) { const m = maskOf(x, z, p); if (m > 0) { h = lerp(h, p.y, m); pm = Math.max(pm, m * .8); } }
    for (const P of PATHS) { const [d, y] = pathAt(x, z, P), m = 1 - smooth(P.w, P.w + 3.2, d); if (m > 0) { h = lerp(h, y, m); pm = Math.max(pm, 1 - smooth(P.w - .9, P.w + .4, d)); } }
    for (const p of CARVES) { const m = maskOf(x, z, p); if (m > 0) { h = lerp(h, p.y, m); pm = p.id === 'isolotto' ? Math.max(pm, m * .6) : lerp(pm, p.id === 'porta' ? .7 : .1, m); } }
    H[j * nx + i] = h; pathM[j * nx + i] = pm;
  }
  return { H, pathM };
}
const CELL = 8;
export class Physics {
  constructor(H) { this.H = H; this.solids = []; this.grid = new Map(); this.dyn = []; }
  height(x, z) { const { x0, z0, nx, nz } = GRID, u = clamp(x - x0, 0, nx - 1.001), v = clamp(z - z0, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.H, k = j * nx + i; // stessi triangoli della mesh
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + nx], h11 = H[k + nx + 1]; return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b); }
  slope(x, z) { const e = .6, dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e), dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e); return [dx, dz, Math.hypot(dx, dz)]; }
  add(s) { // box {x,z,hx,hz,yaw,y0,y1,dy: dislivello lungo z locale} | cyl {x,z,r,y0,y1}
    s.c = Math.cos(s.yaw || 0); s.s = Math.sin(s.yaw || 0); s.R = s.r ?? Math.hypot(s.hx, s.hz); this.solids.push(s);
    if (s.dynamic) { this.dyn.push(s); return s; }
    for (let i = Math.floor((s.x - s.R - 1) / CELL); i <= Math.floor((s.x + s.R + 1) / CELL); i++) for (let j = Math.floor((s.z - s.R - 1) / CELL); j <= Math.floor((s.z + s.R + 1) / CELL); j++) { const k = i * 1000 + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(s); }
    return s;
  }
  near(x, z) { const g = this.grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || []; return this.dyn.length ? g.concat(this.dyn.filter(s => !s.off && Math.hypot(s.x - x, s.z - z) < s.R + 2)) : g; }
  local(s, x, z) { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; }
  topOf(s, x, z) { if (!s.dy) return s.y1; const [, lz] = this.local(s, x, z); return s.y1 + s.dy * clamp(lz / s.hz, -1, 1) * .5; }
  inside(s, x, z, pad = 0) { if (s.r !== undefined) return Math.hypot(x - s.x, z - s.z) < s.r + pad; const [lx, lz] = this.local(s, x, z); return Math.abs(lx) < s.hx + pad && Math.abs(lz) < s.hz + pad; }
  // Quota calpestabile più alta sotto yMax
  ground(x, z, yMax = 1e9) { let y = this.height(x, z), hit = null; for (const s of this.near(x, z)) { if (s.off || s.ghost || !this.inside(s, x, z, .12)) continue; const t = this.topOf(s, x, z); if (t <= yMax && t > y) { y = t; hit = s; } } return { y, s: hit }; }
  // Spinge fuori dai solidi un cilindro (raggio r, altezza h, piedi a y)
  push(p, r, h, step) {
    let hit = false;
    for (let it = 0; it < 2; it++) for (const s of this.near(p.x, p.z)) {
      if (s.off || s.pass) continue; const top = this.topOf(s, p.x, p.z); if (p.y + step >= top || p.y + h <= s.y0) continue;
      if (s.r !== undefined) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R) { const k = d > 1e-4 ? R / d : 0; p.x = s.x + (d > 1e-4 ? dx * k : R); p.z = s.z + dz * k; hit = true; } } else {
        const [lx, lz] = this.local(s, p.x, p.z), ox = s.hx + r - Math.abs(lx), oz = s.hz + r - Math.abs(lz); if (ox > 0 && oz > 0) { let nx = lx, nz = lz; if (ox < oz) nx += Math.sign(lx || 1) * ox; else nz += Math.sign(lz || 1) * oz; p.x = s.x + nx * s.c + nz * s.s; p.z = s.z - nx * s.s + nz * s.c; hit = true; }
      }
    }
    return hit;
  }
  // Raggio per la telecamera: distanza libera lungo la direzione
  ray(ox, oy, oz, dx, dy, dz, max, pad = .3) { const st = .35; for (let t = st; t < max; t += st) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; if (y < this.height(x, z) + pad) return Math.max(.4, t - st); for (const s of this.near(x, z)) if (!s.off && !s.ghost && !s.see && y < this.topOf(s, x, z) + pad * .5 && y > s.y0 - pad * .5 && this.inside(s, x, z, pad * .6)) return Math.max(.4, t - st); } return max; }
}
