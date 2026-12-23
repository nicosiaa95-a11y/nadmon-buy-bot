// Gli esploratori: uno per ogni holder del dato. Camminano sui sentieri, salutano, arrivano (tuta oro) e ripartono. Tutti in due disegni.
import * as T from '../../vendor/three.js';
import { Builder, MAT } from '../core/builder.js';
import { crowdMat, inkCrowdMat } from '../core/gfx.js';
import { clamp, lerp, damp, dampAngle, TAU, rng, emit } from '../core/util.js';
import { PATHS } from '../world/map.js';
export const MAX = 28;
const TR = [0x85e7ff, 0xc6a9ff, 0xa2bcff, 0xffca53, 0xff91cc, 0x7af0b8];
export const NOMI = ['Lumo', 'Astra', 'Pico', 'Nimbo', 'Selene', 'Orbo', 'Kira', 'Zenit', 'Mirto', 'Halo', 'Tico', 'Vesper', 'Bruma', 'Rigel', 'Polvere', 'Elio', 'Nova', 'Sirio', 'Cirro', 'Alba', 'Quarzo', 'Perla', 'Ombra', 'Vento', 'Stella', 'Neve', 'Faro', 'Onda'];
function model() {
  const b = new Builder(), part = [], P = (a, y, t = 0) => { while (part.length < b.count) part.push([a, y, t]); }, S = 0xeeeaff, D = 0xffffff, IK = 0x22194d;
  b.sph(.30, { y: .98, sy: .92, c: S, seg: 14 }); b.box(.44, .24, .14, { y: .965, z: .205, c: IK, bev: .08 }); b.lathe([[.02, .36], [.13, .38], [.165, .47], [.14, .62], [.09, .74]], { c: S, seg: 12 }); P(0, 0);
  for (const s of [-1, 1]) b.cone(.10, .22, { x: s * .17, y: 1.27, rz: -s * .3, sz: .6, c: S, seg: 4 }); P(0, 0); b.box(.30, .05, .02, { y: 1.0, z: .275, c: D, mat: MAT.LIGHT, glow: 1.5, ol: false, bev: 0 }); for (const s of [-1, 1]) b.cone(.055, .13, { x: s * .17, y: 1.255, z: .035, rz: -s * .3, sz: .4, c: D, mat: MAT.LIGHT, glow: 1, seg: 4, ol: false }); b.box(.14, .06, .03, { y: .56, z: .145, c: D, mat: MAT.LIGHT, glow: 1.1, ol: false, bev: 0 }); P(0, 0, 1);
  b.box(.24, .26, .13, { y: .56, z: -.19, c: 0x473581, bev: .05 }); b.box(.16, .04, .02, { y: .60, z: -.262, c: D, mat: MAT.LIGHT, glow: 1, ol: false, bev: 0 }); P(0, 0); part.fill([0, 0, 1], b.count - 24, b.count);
  for (const s of [1, -1]) { b.limb([s * .08, .38, 0], [s * .085, .12, 0], .068, .06, { c: S, seg: 8 }); b.sph(.078, { x: s * .088, y: .055, z: .03, sy: .7, sz: 1.3, c: 0x473581, seg: 8 }); P(s > 0 ? 1 : 2, .38); }
  for (const s of [1, -1]) { b.limb([s * .135, .67, 0], [s * .20, .45, 0], .05, .045, { c: S, seg: 8 }); b.sph(.055, { x: s * .21, y: .41, c: 0x473581, seg: 8 }); P(s > 0 ? 3 : 4, .67); }
  const g = b.build(), a = new Float32Array(part.length * 3); part.forEach((p, i) => a.set(p, i * 3)); g.setAttribute('aPart', new T.BufferAttribute(a, 3)); return g;
}
// Incroci fra sentieri: da ogni estremità si può proseguire sugli altri
const WALK = PATHS.filter(p => p.id !== 'scalinata' && p.id !== 'fondale').map(p => { const L = [0]; for (let i = 1; i < p.p.length; i++) L.push(L[i - 1] + Math.hypot(p.p[i][0] - p.p[i - 1][0], p.p[i][1] - p.p[i - 1][1])); return { ...p, L, len: L.at(-1) }; });
const at = (w, s) => { s = clamp(s, 0, w.len); let i = 1; while (i < w.L.length - 1 && w.L[i] < s) i++; const t = (s - w.L[i - 1]) / (w.L[i] - w.L[i - 1] || 1), a = w.p[i - 1], b = w.p[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0] - a[0], b[1] - a[1]]; };
const link = (x, z, not) => { const o = []; for (const w of WALK) if (w !== not) for (const e of [0, 1]) { const q = w.p.at(e ? -1 : 0); if (Math.hypot(q[0] - x, q[1] - z) < 15) o.push([w, e ? w.len : 0, e ? -1 : 1]); } return o; };
export class Crowd {
  constructor(phys) {
    this.phys = phys; const g = model(); this.g = g; this.mesh = new T.InstancedMesh(g, crowdMat(), MAX); this.ink = new T.InstancedMesh(g, inkCrowdMat(), MAX); this.group = new T.Group(); this.group.add(this.mesh, this.ink); this.ink.instanceMatrix = this.mesh.instanceMatrix; for (const m of [this.mesh, this.ink]) m.frustumCulled = false;
    this.an = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.ti = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); this.an.setUsage(T.DynamicDrawUsage); g.setAttribute('iAnim', this.an); g.setAttribute('iTint', this.ti); this.mesh.setColorAt(0, new T.Color(1, 1, 1)); this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.Y = new T.Vector3(0, 1, 0); this.list = []; const R = this.R = rng(9), C = new T.Color();
    for (let i = 0; i < MAX; i++) { const w = WALK[[0, 1, 2, 4, 3, 0, 4, 1][i % 8]]; const e = { i, nome: NOMI[i], w, s: R() * w.len, dir: R() < .5 ? 1 : -1, v: 1.2 + R() * .7, lane: (R() - .5) * 2.6, yaw: 0, x: 0, y: 0, z: 0, ph: R() * 6, amp: 0, hi: 0, wait: R() * 4, on: 0, k: 0, gold: 0, seen: 0 }; const p = at(w, e.s); e.x = p[0]; e.z = p[1]; e.y = phys.height(e.x, e.z); this.list.push(e); C.setHex(TR[i % 6]); this.ti.setXYZ(i, C.r, C.g, C.b); }
    this.n = -1; this.white = new T.Color(1, 1, 1); this.goldC = new T.Color(1.05, .66, .16); for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, this.white);
  }
  setCount(n, first) { n = Math.min(MAX, n); if (n === this.n) return; const up = n > this.n; this.list.forEach((e, i) => { const on = i < n; if (on && !e.on) { e.on = 1; e.seen = 0; if (!first) { e.gold = 70; e.w = WALK[0]; e.s = e.w.L[2]; e.dir = this.R() < .5 ? 1 : -1; const p = at(e.w, e.s); e.x = p[0] + e.lane; e.z = p[1]; e.k = 0; emit('arrivo', e); } } else if (!on && e.on) { e.on = 0; if (!first) emit('partenza', e); } }); this.n = n; return up; }
  near(x, z, r = 2.6) { let b = null, d = r; for (const e of this.list) { if (!e.on || e.k < .8) continue; const q = Math.hypot(e.x - x, e.z - z); if (q < d) { d = q; b = e; } } return b; }
  greet(e) { e.hi = 2.2; e.wait = Math.max(e.wait, 2.4); }
  update(dt, pl) {
    for (const e of this.list) {
      e.k = damp(e.k, e.on, 5, dt); e.hi = Math.max(0, e.hi - dt); if (e.gold > 0) e.gold -= dt; const vis = e.k > .02; let sp = 0; const dp = pl ? Math.hypot(pl.p.x - e.x, pl.p.z - e.z) : 99;
      if (vis) {
        const face = pl && dp < 2.7 && Math.abs(pl.p.y - e.y) < 2; if (e.wait > 0) e.wait -= dt; else if (!face) { sp = e.v; e.s += e.dir * sp * dt; if (e.s < 0 || e.s > e.w.len) { const p = at(e.w, e.s), o = link(p[0], p[1], e.w); if (o.length && this.R() < .75) { const [w, s, d] = o[Math.floor(this.R() * o.length)]; e.w = w; e.s = s; e.dir = d; } else { e.dir *= -1; e.s = clamp(e.s, 0, e.w.len); } e.wait = this.R() < .5 ? this.R() * 5 : 0; } else if (this.R() < dt * .05) e.wait = 2 + this.R() * 5; }
        const p = at(e.w, e.s), L = Math.hypot(p[2], p[3]) || 1, tx = p[0] + p[3] / L * e.lane, tz = p[1] - p[2] / L * e.lane, dx = tx - e.x, dz = tz - e.z, dd = Math.hypot(dx, dz); if (dd > .05 && sp) { const m = Math.min(dd, e.v * 1.5 * dt); e.x += dx / dd * m; e.z += dz / dd * m; e.yaw = dampAngle(e.yaw, Math.atan2(dx, dz), 6, dt); } else if (face) e.yaw = dampAngle(e.yaw, Math.atan2(pl.p.x - e.x, pl.p.z - e.z), 6, dt);
        if (dp < 60) { const q = { x: e.x, y: e.y, z: e.z }; if (dp < 25) { this.phys.push(q, .28, 1, .4); e.x = q.x; e.z = q.z; } e.y = damp(e.y, this.phys.ground(e.x, e.z, e.y + .8).y, 12, dt); } else e.y = this.phys.height(e.x, e.z);
      }
      e.amp = damp(e.amp, sp ? .62 : 0, 8, dt); e.ph += dt * e.v * 5.6; const s = e.k * .96; this.q.setFromAxisAngle(this.Y, e.yaw); this.m.compose(V.set(e.x, e.y, e.z), this.q, S.setScalar(Math.max(.0001, vis ? s : .0001))); this.mesh.setMatrixAt(e.i, this.m); this.an.setXYZW(e.i, e.ph, e.amp, clamp(e.hi * 2), 0); this.mesh.setColorAt(e.i, e.gold > 0 ? this.goldC : this.white);
    }
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = this.an.needsUpdate = true;
  }
}
const V = new T.Vector3(), S = new T.Vector3();
