// Capsule abitative viste da fuori. est = [forma, colore, bordi, luce]
import * as T from '../../vendor/three.js';
import { Builder, MAT } from '../core/builder.js';
import { propMat, inkMat } from '../core/gfx.js';
import { TINTE } from '../data/wardrobe.js';
import { TAU } from '../core/util.js';
export const FORME = ['Cupola', 'Botte', 'Torretta'];
const X = i => parseInt(TINTE[i] || TINTE[0], 16), L = MAT.LIGHT, mul = (h, k) => { const c = new T.Color(h).multiplyScalar(k); return c.getHex(); };
export function capsuleGeo(est) {
  const b = new Builder(), [f, m, t, l] = est, C = X(m), D = X(t), G = X(l), dk = mul(C, .55), win = (x, y, z, ry, r = .42) => { b.cyl(r, r, .12, { x, y, z, rx: Math.PI / 2, ry, ord: 'YXZ', c: 0xffb04a, mat: MAT.WINDOW, rnd: .02, seg: 18, uv: (a, q, c) => [c * .5 + .5, c * .5 + .5] }); b.tor(r + .05, .09, { x, y, z, ry, c: D, mat: 1, seg: 20 }); };
  b.cyl(3.0, 3.2, .35, { y: .12, c: 0x3a3363, seg: 26 }); b.cyl(3.02, 3.02, .07, { y: .30, c: G, mat: L, glow: .9, seg: 26, ol: false });
  if (f === 0) { b.lathe([[0, 3.35], [1.1, 3.2], [2.05, 2.7], [2.65, 1.85], [2.8, .9], [2.75, .25]].reverse(), { c: C, c2: mul(C, 1.25), seg: 26 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26; b.tube([[Math.sin(a) * 2.82, .3, Math.cos(a) * 2.82], [Math.sin(a) * 2.72, 1.8, Math.cos(a) * 2.72], [Math.sin(a) * 2.1, 2.75, Math.cos(a) * 2.1], [Math.sin(a) * 1.1, 3.28, Math.cos(a) * 1.1]], .07, { c: D, mat: 1, seg: 5 }); } b.cyl(.7, .85, .3, { y: 3.35, c: D, mat: 1, seg: 14 }); b.sph(.32, { y: 3.65, c: G, mat: L, glow: 1.3, seg: 12 }); win(2.35, 1.75, 1.45, 1.02); win(-2.35, 1.75, 1.45, -1.02); }
  else if (f === 1) { b.cyl(1.75, 1.75, 5.2, { y: 1.75, rz: Math.PI / 2, c: C, c2: mul(C, 1.1), seg: 24 }); for (const s of [-1, 1]) { b.sph(1.75, { x: s * 2.55, y: 1.75, sx: .42, c: mul(C, .9), seg: 20 }); b.tor(1.8, .12, { x: s * 2.3, y: 1.75, ry: Math.PI / 2, c: D, mat: 1, seg: 26 }); } b.tor(1.8, .12, { x: 0, y: 1.75, ry: Math.PI / 2, c: D, mat: 1, seg: 26 }); b.box(3.2, .5, 1, { y: .4, c: dk }); b.cyl(.28, .34, 1, { x: 1.4, y: 3.7, z: -.4, c: D, mat: 1, seg: 10 }); b.cyl(.36, .36, .16, { x: 1.4, y: 4.2, z: -.4, c: G, mat: L, glow: 1.1, seg: 10 }); win(1.5, 1.9, 1.72, 0, .45); win(-1.5, 1.9, 1.72, 0, .45); }
  else { b.cyl(2.1, 2.45, 3.1, { y: 1.8, c: C, c2: mul(C, 1.15), seg: 22 }); b.tor(2.2, .12, { y: 3.3, rx: Math.PI / 2, c: D, mat: 1, seg: 28 }); b.cyl(1.75, 1.9, 1.7, { y: 4.1, c: mul(C, 1.05), c2: mul(C, 1.25), seg: 20 }); b.cone(2.25, 1.55, { y: 5.7, c: D, seg: 18 }); b.sph(.22, { y: 6.6, c: G, mat: L, glow: 1.5, seg: 10 }); for (let i = 0; i < 5; i++) { const a = -1.2 + i * .6; win(Math.sin(a) * 1.82, 4.15, Math.cos(a) * 1.82, a, .3); } win(1.75, 1.95, 1.45, .88, .36); win(-1.75, 1.95, 1.45, -.88, .36); }
  const z = f === 0 ? 2.62 : f === 1 ? 1.62 : 2.28; b.box(1.7, 2.3, .7, { y: 1.35, z: z - .12, c: D, mat: 1, bev: .22 }); b.box(1.2, 1.9, .12, { y: 1.2, z: z + .24, c: 0x2a2350, bev: .1 }); b.box(.9, .55, .05, { y: 1.62, z: z + .31, c: 0xffc26a, mat: MAT.WINDOW, rnd: .02, ol: false, bev: .1, uv: () => [.5, .8] }); b.sph(.06, { x: .42, y: 1.1, z: z + .33, c: G, mat: L, glow: 1.6, seg: 8, ol: false }); b.box(1.5, .16, .8, { y: .2, z: z + .75, c: 0x5a5288 }); b.tor(.42, .06, { y: 2.68, z: z + .16, c: G, mat: L, glow: 1.4, arc: Math.PI, seg: 14, ol: false });
  b.cyl(.28, .22, .4, { x: 1.35, y: .5, z: z + .55, c: 0x6d4c40, seg: 10 }); for (let i = 0; i < 6; i++) b.cone(.05, .55, { x: 1.35 + Math.sin(i) * .1, y: .9, z: z + .55 + Math.cos(i) * .1, rz: -Math.sin(i) * .5, rx: Math.cos(i) * .5, c: i % 2 ? 0x2fd6c0 : 0x9a5bff, mat: MAT.LEAF, glow: .6, seg: 4 });
  return b;
}
export class Capsule { // una sola mesh per lotto, ricostruita quando il proprietario cambia colori
  constructor(plot, i, lamp) { this.i = i; this.plot = plot; this.group = new T.Group(); this.group.position.set(plot.x, plot.y, plot.z); this.group.rotation.y = Math.PI / 2; this.est = ''; this.lamp = lamp; this.owner = null; }
  set(est) { const k = est.join(); if (k === this.est) return; this.est = k; const b = capsuleGeo(est); b.bake([{ x: 0, y: 2.6, z: 4.2, r: 7, i: 1.1 }]); const g = b.build(); if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = this.ink.geometry = g; } else { this.mesh = new T.Mesh(g, propMat); this.ink = new T.Mesh(g, inkMat); this.group.add(this.mesh, this.ink); } }
  get door() { return [this.plot.x + 3.9, this.plot.y, this.plot.z]; }
}
