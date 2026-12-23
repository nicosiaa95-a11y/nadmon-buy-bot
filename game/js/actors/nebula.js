// Nebula in 3D. Colori e tratti presi dalle illustrazioni ufficiali: pelo bianco-lilla, strisce grigio-blu, V in fronte,
// orecchie enormi nere dentro, maschera nera a mandorla, naso blu, broncio, coda striata che finisce in fiamma.
import * as T from '../../vendor/three.js';
import { Builder, MAT } from '../core/builder.js';
import { skinMat, inkSkinMat } from '../core/gfx.js';
import { clamp, lerp, damp, smooth, TAU } from '../core/util.js';
import { makeFlame } from './flame.js';

const FUR = 0xe2ddfa, LIGHT = 0xefecff, STR = 0x9eadd1, INNER = 0x131313;
const NM = ['root', 'pelvis', 'chest', 'neck', 'head', 'earL', 'earR', 'fl1', 'fl2', 'fl3', 'fr1', 'fr2', 'fr3', 'bl1', 'bl2', 'bl3', 'br1', 'br2', 'br3', 't1', 't2', 't3', 't4', 't5'];
const RIG = { root: ['', 0, 0, 0], pelvis: ['root', 0, .37, -.17], chest: ['pelvis', 0, .02, .30], neck: ['chest', 0, .09, .08], head: ['neck', 0, .13, .06], earL: ['head', .165, .215, -.02], earR: ['head', -.165, .215, -.02], fl1: ['chest', .092, -.02, .03], fl2: ['fl1', 0, -.17, 0], fl3: ['fl2', 0, -.135, 0], fr1: ['chest', -.092, -.02, .03], fr2: ['fr1', 0, -.17, 0], fr3: ['fr2', 0, -.135, 0], bl1: ['pelvis', .092, -.02, -.02], bl2: ['bl1', 0, -.15, .035], bl3: ['bl2', 0, -.125, -.05], br1: ['pelvis', -.092, -.02, -.02], br2: ['br1', 0, -.15, .035], br3: ['br2', 0, -.125, -.05], t1: ['pelvis', 0, .05, -.11], t2: ['t1', 0, .03, -.11], t3: ['t2', 0, .08, -.09], t4: ['t3', 0, .115, -.015], t5: ['t4', 0, .105, .045] };
const B = Object.fromEntries(NM.map((n, i) => [n, i]));

// Atlante 3x3 da 512 px: quattro musi, retro della testa, fianchi, zampe
let atlas = null;
function texture() {
  if (atlas) return atlas; const S = 512, c = document.createElement('canvas'); c.width = c.height = S * 3; const g = c.getContext('2d'), hex = h => '#' + h.toString(16).padStart(6, '0'), ink = '#0b0a14'; g.fillStyle = hex(FUR); g.fillRect(0, 0, S * 3, S * 3);
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 3) * S, (i / 3 | 0) * S, S, S); g.clip(); g.translate((i % 3) * S + S / 2, (i / 3 | 0) * S + S / 2); g.scale(S / 2, S / 2); fn(); g.restore(); };
  const poly = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const lens = (x0, y0, x1, y1, w, bend = 0) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, mx = x0 + dx * .42 + nx * bend, my = y0 + dy * .42 + ny * bend; g.beginPath(); g.moveTo(x0 + nx * w * .35, y0 + ny * w * .35); g.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1); g.quadraticCurveTo(mx - nx * w, my - ny * w, x0 - nx * w * .35, y0 - ny * w * .35); g.closePath(); g.fill(); };
  const face = mode => { const q = g.createRadialGradient(0, .1, .1, 0, 0, 1.15); q.addColorStop(0, '#f2efff'); q.addColorStop(.7, hex(FUR)); q.addColorStop(1, '#cfc9f0'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2);
    g.fillStyle = hex(STR); const V = [[0, -.10], [.15, -.40], [.37, -.60], [.66, -.62], [.36, -.78], [.13, -.62], [0, -.37]]; poly([...V, ...V.slice(1, -1).reverse().map(([x, y]) => [-x, y])]); poly([[0, -.72], [.07, -.98], [-.07, -.98]]);
    for (const s of [-1, 1]) { lens(s * 1.02, .26, s * .50, .37, .075, s * .03); lens(s * .98, .47, s * .56, .52, .065, s * .03); }
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1);
      if (mode === 1) { g.strokeStyle = ink; g.lineWidth = .085; g.lineCap = 'round'; g.beginPath(); g.moveTo(.20, .13); g.quadraticCurveTo(.46, -.17, .74, .02); g.stroke(); g.lineWidth = .05; g.beginPath(); g.moveTo(.74, .02); g.lineTo(.84, -.03); g.stroke(); }
      else { const wide = mode === 2 ? 1 : 0; g.fillStyle = ink; const mask = () => { g.beginPath(); g.moveTo(.105, .205); g.quadraticCurveTo(.40, wide ? -.16 : -.02, .70, wide ? -.30 : -.205); g.quadraticCurveTo(.90, -.24, .875, -.04); g.quadraticCurveTo(.80, .26, .46, wide ? .31 : .275); g.quadraticCurveTo(.24, .28, .105, .205); g.closePath(); }; mask(); g.fill(); g.save(); mask(); g.clip(); const ix = .43, iy = wide ? .05 : .085, rx = wide ? .155 : .135, ry = wide ? .205 : .19, k = g.createLinearGradient(0, iy - ry, 0, iy + ry); k.addColorStop(0, '#6d7690'); k.addColorStop(.5, '#a9b2c8'); k.addColorStop(1, '#dfe5f6'); g.fillStyle = k; g.beginPath(); g.ellipse(ix, iy, rx, ry, .08, 0, TAU); g.fill(); g.fillStyle = '#0a0a12'; g.beginPath(); g.ellipse(ix, iy, wide ? .062 : .032, ry * .74, .08, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ix + .055, iy - .075, .030, .036, 0, 0, TAU); g.fill(); g.restore();
        g.strokeStyle = '#4b4866'; g.lineWidth = .02; g.lineCap = 'round'; if (!wide) { g.beginPath(); g.moveTo(.055, .10); g.quadraticCurveTo(.12, .07, .14, .00); g.stroke(); } }
      g.restore(); }
    g.fillStyle = '#0575e6'; g.strokeStyle = ink; g.lineWidth = .026; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-.085, .255); g.quadraticCurveTo(0, .225, .085, .255); g.lineTo(0, .355); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#6fd0ff'; g.beginPath(); g.ellipse(-.025, .268, .028, .013, 0, 0, TAU); g.fill();
    g.lineWidth = .034; g.lineCap = 'round'; if (mode === 3) { g.fillStyle = '#4a1430'; g.beginPath(); g.moveTo(-.12, .47); g.quadraticCurveTo(0, .42, .12, .47); g.quadraticCurveTo(.10, .68, 0, .69); g.quadraticCurveTo(-.10, .68, -.12, .47); g.fill(); g.stroke(); g.fillStyle = '#ff86ab'; g.beginPath(); g.ellipse(0, .625, .06, .045, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; for (const s of [-1, 1]) poly([[s * .10, .46], [s * .05, .45], [s * .075, .52]]); }
    else if (mode === 1) { g.beginPath(); g.moveTo(-.12, .45); g.quadraticCurveTo(-.06, .52, 0, .45); g.quadraticCurveTo(.06, .52, .12, .45); g.stroke(); } else { g.beginPath(); g.moveTo(-.085, .555); g.lineTo(0, .47); g.lineTo(.085, .555); g.stroke(); } };
  for (let i = 0; i < 4; i++) cell(i, () => face(i));
  cell(4, () => { g.fillStyle = hex(STR); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) lens(s * .02, -.62 + i * .42, s * (.72 - i * .1), -.44 + i * .42, .10, s * .05); for (const s of [-1, 1]) lens(s * 1, .2, s * .55, .26, .07); }); // nuca
  cell(5, () => { g.fillStyle = hex(STR); for (let i = 0; i < 4; i++) { const x = -.72 + i * .47; lens(x, -1.05, x - .16, .18 + (i % 2) * .16, .125, .05); } g.fillStyle = '#f4f1ff'; g.fillRect(-1, .52, 2, .5); }); // fianchi: x = lunghezza, y = dorso→pancia
  cell(6, () => { g.fillStyle = hex(STR); for (let i = 0; i < 2; i++) lens(-.80, -.50 + i * .92, .62, -.36 + i * .92, .30, .04); }); // zampe
  atlas = new T.CanvasTexture(c); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4; return atlas;
}
const cellUV = (i, u, v) => [((i % 3) + clamp(u, .004, .996)) / 3, 1 - ((i / 3 | 0) + clamp(v, .004, .996)) / 3]; // v in basso come nel disegno

function geometry() {
  const b = new Builder(), F = { c: FUR }, W = p => { const o = [0, 0, 0]; let n = p; while (n) { const r = RIG[n]; o[0] += r[1]; o[1] += r[2]; o[2] += r[3]; n = r[0]; } return o; }, H = W('head'), hc = [0, H[1] + .085, H[2] + .035], RX = .285, RY = .225, RZ = .235;
  // testa
  const half = (a0) => { const g = new T.SphereGeometry(1, 30, 20, a0, Math.PI), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (1 + .07 * Math.max(0, .35 - Math.abs(y + .15))), y * (y < 0 ? .97 : 1), z * (1 + (z > 0 ? .10 * Math.exp(-((x / .45) ** 2) - (((y + .32) / .34) ** 2)) : 0))); } g.computeVertexNormals(); const n = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  b.add(half(0), { x: hc[0], y: hc[1], z: hc[2], sx: RX, sy: RY, sz: RZ, mat: MAT.FACE, bone: B.head, uv: (x, y) => [.5 + x * .46, .5 + y * .485] });
  b.add(half(Math.PI), { x: hc[0], y: hc[1], z: hc[2], sx: RX, sy: RY, sz: RZ, mat: MAT.FUR, bone: B.head, uv: (x, y) => cellUV(4, .5 + x * .46, .5 - y * .485) });
  // ciuffi delle guance: tre punte per lato
  for (const s of [-1, 1]) for (const [y, L, a, z, r, k] of [[.035, .17, 1.36, -.045, .082, .90], [-.045, .19, 1.66, -.02, .092, .90], [-.125, .165, 2.02, .005, .080, .74]]) b.cone(r, L, { x: s * (RX * k + L * .26), y: hc[1] + y - (a - 1.5) * .09, z: hc[2] + z, rz: -s * a, sz: .62, c: FUR, c2: LIGHT, seg: 6, bone: B.head });
  for (const [x, a, L] of [[-.045, .30, .15], [.012, -.04, .20], [.062, -.38, .13]]) b.cone(.042, L, { x, y: hc[1] + RY + L * .30, z: hc[2] + .015, rz: a, rx: .16, sz: .8, c: FUR, c2: LIGHT, seg: 5, bone: B.head }); // ciuffo fra le orecchie
  // orecchie
  for (const s of [-1, 1]) { const bn = s > 0 ? B.earL : B.earR, E = W(s > 0 ? 'earL' : 'earR'); b.pushM(new T.Matrix4().makeTranslation(E[0], E[1], E[2]).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.10, s * .34, -s * .40, 'YXZ'))));
    const ear = (w, h, k) => q => { q.moveTo(-s * w * .62, -.05 * k); q.quadraticCurveTo(-s * w * .60, h * .52, s * w * .05, h); q.quadraticCurveTo(s * w * .66, h * .55, s * w * .60, -.06 * k); q.quadraticCurveTo(0, -.10 * k, -s * w * .62, -.05 * k); };
    b.cone(.112, .355, { x: s * .004, y: .135, z: -.034, sz: .62, c: FUR, c2: LIGHT, seg: 8, bone: bn }); b.shape(ear(.205, .345, 1), .030, { z: -.022, bevel: .010, cs: 8, c: FUR, c2: LIGHT, bone: bn }); b.shape(ear(.135, .262, .2), .010, { x: s * .004, y: .012, z: .012, cs: 8, c: INNER, bone: bn, ol: false }); for (const [x, L, a] of [[-.045, .12, -.25], [-.012, .10, -.02], [.034, .085, .3]]) b.cone(.026, L, { x: s * x, y: .030 + L * .3, z: .030, rz: -s * a, sz: .5, c: LIGHT, seg: 4, bone: bn, ol: .7 }); b.pop(); }
  // tronco: due volumi morbidi con le strisce sui fianchi
  const barrel = (bone, x, y, z, rx, ry, rz, u0, u1) => { const g = new T.SphereGeometry(1, 20, 16); g.rotateX(Math.PI / 2); b.add(g, { x, y, z, sx: rx, sy: ry, sz: rz, mat: MAT.FUR, bone, uv: (a, q, c) => cellUV(5, lerp(u0, u1, c * .5 + .5), Math.acos(clamp(q / (Math.hypot(a, q) || 1), -1, 1)) / Math.PI) }); };
  const P = W('pelvis'), C = W('chest'); barrel(B.pelvis, 0, P[1] - .002, P[2] + .055, .142, .148, .205, 0, .55); barrel(B.chest, 0, C[1] + .005, C[2] - .015, .150, .165, .185, .42, 1);
  const N = W('neck'); b.limb([0, C[1] + .06, C[2] + .02], [0, H[1] + .03, H[2] - .015], .118, .092, { ...F, bone: B.neck, seg: 14 });
  // gorgiera
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) { const n = 7 - r, a = (i / (n - 1) - .5) * (2.5 - r * .55), R = .108 + r * .010, L = .135 - r * .008; b.cone(.040, L, { x: Math.sin(a) * R, y: N[1] + .025 - r * .062, z: N[2] - .035 + Math.cos(a) * (R + .012 + r * .016), rx: Math.PI - .42, ry: a, ord: 'YXZ', sz: .6, c: LIGHT, c2: FUR, seg: 4, bone: r ? B.chest : B.neck, ol: .75 }); }
  // zampe
  const leg = (x, y, z) => cellUV(6, Math.atan2(x, z) / TAU + .5, 1 - clamp(y)), LG = bone => ({ mat: MAT.FUR, uv: leg, bone, c: 0xffffff, seg: 12 });
  const paw = (p, bone) => { b.sph(.064, { x: p[0], y: p[1] - .022, z: p[2] + .022, sy: .80, sz: 1.22, ...F, bone, seg: 12 }); for (const k of [-1, 0, 1]) b.sph(.027, { x: p[0] + k * .031, y: p[1] - .042, z: p[2] + .080 - Math.abs(k) * .010, sy: .9, sz: 1.05, c: LIGHT, bone, seg: 8, ol: .8 }); };
  for (const q of ['fl', 'fr']) { const a = W(q + '1'), e = W(q + '2'), w = W(q + '3'); b.limb([a[0] * .94, a[1] + .02, a[2]], e, .078, .060, LG(B[q + '1'])); b.limb(e, w, .059, .053, LG(B[q + '2'])); paw(w, B[q + '3']); }
  for (const q of ['bl', 'br']) { const a = W(q + '1'), e = W(q + '2'), w = W(q + '3'); b.limb([a[0] * .92, a[1] + .01, a[2] + .012], e, .100, .064, LG(B[q + '1'])); b.limb(e, w, .058, .046, LG(B[q + '2'])); paw(w, B[q + '3']); }
  // coda ad anelli
  const tp = ['t1', 't2', 't3', 't4', 't5'].map(W), end = [0, tp[4][1] + .055, tp[4][2] + .018], tr = [.050, .053, .055, .055, .050, .036]; for (let i = 0; i < 5; i++) { const a = tp[i], e = tp[i + 1] || end; b.limb(a, e, tr[i], tr[i + 1], { ...F, bone: B['t' + (i + 1)], seg: 12 }); if (i < 4) { const m = [0, lerp(a[1], e[1], .30), lerp(a[2], e[2], .30)], n = [0, lerp(a[1], e[1], .62), lerp(a[2], e[2], .62)]; b.limb(m, n, tr[i] * 1.035, tr[i] * 1.035, { c: STR, bone: B['t' + (i + 1)], seg: 12, ol: false }); } }
  return b.build(true);
}
let geo = null;
const Z = () => [0, 0, 0];
export class Nebula {
  constructor(o = {}) {
    geo ||= geometry(); this.group = new T.Group(); this.inner = new T.Group(); this.group.add(this.inner); this.bones = NM.map(() => new T.Bone()); NM.forEach((n, i) => { const r = RIG[n]; this.bones[i].position.set(r[1], r[2], r[3]); if (r[0]) this.bones[B[r[0]]].add(this.bones[i]); }); this.inner.add(this.bones[0]); this.group.updateMatrixWorld(true); this.skel = new T.Skeleton(this.bones); this.skel.calculateInverses();
    this.mat = skinMat(texture()); this.mat.uniforms.uFaceS.value = 1 / 3; this.inkM = inkSkinMat(); this.mesh = new T.SkinnedMesh(geo, this.mat); this.ink = new T.SkinnedMesh(geo, this.inkM); for (const m of [this.mesh, this.ink]) { m.frustumCulled = false; m.bind(this.skel, new T.Matrix4()); this.inner.add(m); }
    this.flame = makeFlame(.74); this.bones[B.t5].add(this.flame.mesh); this.flame.mesh.position.set(0, .035, .010); this.k = 1; this.fire = 1; this.rot = Object.fromEntries(NM.map(n => [n, Z()])); this.off = Z(); this.t = Math.random() * 20; this.ph = 0; this.blink = 3; this.look = null; this.pose = 'stand'; this.vel = [0, 0]; this.setFace(0);
  }
  setFace(i) { this.mat.uniforms.uFaceO.value.set((i % 3) / 3, 1 - ((i / 3 | 0) + 1) / 3); }
  // s: {speed, pose, ground, vy, shiver, meow, happy, moan}
  update(dt, s = {}) {
    this.t += dt; const t = this.t, sp = s.speed || 0, P = {}; for (const n of NM) P[n] = Z(); const o = Z(); let rate = 13, pose = s.pose || 'stand'; if (sp > .25 && pose !== 'ride') pose = 'move'; if (s.ground === false) pose = 'air'; this.pose = pose; const br = Math.sin(t * 2);
    const tail = (up, sw, f = 1.3, amp = .16) => { for (let i = 0; i < 5; i++) { const a = t * f - i * .75; P['t' + (i + 1)] = [up[i] ?? 0, Math.sin(a) * amp * (.5 + i * .22) + (sw || 0), 0]; } };
    if (pose === 'stand') { P.chest = [br * .012, 0, 0]; P.neck = [0, Math.sin(t * .5) * .08, 0]; P.head = [br * .012, Math.sin(t * .43) * .16, Math.sin(t * .31) * .04]; tail([0, 0, 0, 0, 0], 0); }
    else if (pose === 'move') {
      const run = smooth(3.4, 6.4, sp), w = clamp(sp / 1.6), f = this.ph += dt * lerp(5.4, 14.5, clamp(sp / 8)); rate = 26; const A = lerp(.52, .95, run) * w; const L = (n, ph, front) => { const S = Math.sin(f + ph), C = Math.cos(f + ph); P[n + '1'] = [-S * A, 0, 0]; P[n + '2'] = [front ? -Math.max(0, C) * lerp(.7, 1.3, run) * w : Math.max(0, C) * lerp(.55, .95, run) * w, 0, 0]; P[n + '3'] = [front ? Math.max(0, C) * .6 * w : -Math.max(0, C) * .5 * w, 0, 0]; };
      const g = run; L('fl', 0, 1); L('fr', lerp(Math.PI, .55, g), 1); L('bl', lerp(Math.PI * .85, Math.PI, g), 0); L('br', lerp(-.15 * Math.PI, Math.PI + .5, g), 0);
      const S = Math.sin(f); P.pelvis = [S * .17 * run, 0, 0]; P.chest = [-S * .26 * run, Math.sin(f) * .05 * (1 - run), 0]; P.neck = [lerp(.02, .20, run), 0, 0]; P.head = [S * .10 * run - .14 * run + Math.sin(f * 2) * .03, 0, 0]; o[1] = Math.abs(Math.cos(f)) * lerp(.012, .075, run) * w; tail([-.15 * run, -.25 * run, -.35 * run, -.2 * run, 0], 0, 3, .10); P.earL = P.earR = [-.22 * run, 0, 0];
    } else if (pose === 'air') { const up = clamp((s.vy || 0) / 6, -1, 1); P.pelvis = [-.28 * up, 0, 0]; P.fl1 = [-1.0, 0, 0]; P.fr1 = [-.8, 0, 0]; P.fl2 = P.fr2 = [up > 0 ? -.8 : -.15, 0, 0]; P.bl1 = [.95 * up + .25, 0, 0]; P.br1 = [.8 * up + .25, 0, 0]; P.bl2 = P.br2 = [.3, 0, 0]; tail([-.3, -.3, -.4, -.2, 0], 0, 3, .1); P.head = [.1 * up, 0, 0]; rate = 20; }
    else if (pose === 'sit' || pose === 'pet' || pose === 'ride' || pose === 'shiver') {
      const a = -.86; o[1] = -.215; o[2] = .02; P.pelvis = [a, 0, 0]; P.chest = [.22, 0, 0]; const w = -(a + .22); P.fl1 = [w - .06 + br * .008, 0, .04]; P.fr1 = [w - .06 + br * .008, 0, -.04]; P.fl2 = P.fr2 = [.04, 0, 0]; for (const [n, sg] of [['bl', 1], ['br', -1]]) { P[n + '1'] = [-a - 1.42, 0, sg * .30]; P[n + '2'] = [1.95, 0, 0]; P[n + '3'] = [-.55, 0, 0]; } P.neck = [.32, 0, 0]; P.head = [.30 + br * .012, Math.sin(t * .4) * .14, 0]; tail([.72, .25, .15, .05, 0], .10, 1.1, .11);
      if (pose === 'pet') { P.neck = [.10, 0, .06 * Math.sin(t * 2.4)]; P.head = [.06, .10 * Math.sin(t * 2.4), .16 * Math.sin(t * 2.4)]; P.earL = [-.12, 0, -.16]; P.earR = [-.12, 0, .16]; }
      if (pose === 'shiver') { const q = Math.sin(t * 46) * .022; P.pelvis[2] = q; P.chest[1] = q; P.neck = [.52, 0, 0]; P.head = [.62, q * 2, 0]; P.earL = [-.35, 0, -.42]; P.earR = [-.35, 0, .42]; tail([.95, .55, .2, 0, 0], .55, .8, .03); }
      if (pose === 'ride') { P.earL = P.earR = [-.06 * Math.abs(Math.sin(t * 5)), 0, 0]; }
    } else if (pose === 'sleep') { o[1] = -.262; o[2] = .03; P.pelvis = [0, -.35, 0]; P.chest = [.06 + br * .02, -.55, 0]; P.neck = [1.12, -.40, 0]; P.head = [-.92, -.30, .20]; for (const n of ['fl', 'fr']) { P[n + '1'] = [-1.45, 0, 0]; P[n + '2'] = [-.05, 0, 0]; P[n + '3'] = [1.4, 0, 0]; } for (const n of ['bl', 'br']) { P[n + '1'] = [-1.42, 0, 0]; P[n + '2'] = [1.55, 0, 0]; P[n + '3'] = [0, 0, 0]; } tail([1.05, .35, .20, -.2, -.1], -.32, .7, .04); P.earL = [-.1, 0, -.2]; P.earR = [-.1, 0, .2]; }
    else if (pose === 'sniff') { P.chest = [.20, 0, 0]; P.neck = [1.15, Math.sin(t * 3) * .12, 0]; P.head = [-.50 + Math.sin(t * 13) * .03, 0, 0]; P.fl1 = [-.30, 0, 0]; P.fr1 = [-.06, 0, 0]; tail([-.2, 0, .1, 0, 0], 0, 2.4, .2); }
    if (this.look && pose !== 'sleep' && pose !== 'shiver') { P.neck[1] += clamp(this.look[0], -1.1, 1.1) * .45; P.head[1] += clamp(this.look[0], -1.1, 1.1) * .55; P.head[0] += clamp(this.look[1], -.6, .5) * .8; }
    if (s.meow) { P.head[0] -= .18; }
    const k = 1 - Math.exp(-rate * dt); for (let i = 0; i < NM.length; i++) { const r = this.rot[NM[i]], q = P[NM[i]]; for (let j = 0; j < 3; j++) r[j] += (q[j] - r[j]) * k; this.bones[i].rotation.set(r[0], r[1], r[2]); } for (let j = 0; j < 3; j++) this.off[j] += (o[j] - this.off[j]) * k; this.bones[B.root].position.set(this.off[0], this.off[1], this.off[2]);
    this.blink -= dt; if (this.blink < -.14) this.blink = 2.2 + Math.random() * 3.6; this.setFace(s.meow ? 3 : s.happy || pose === 'pet' || pose === 'sleep' || pose === 'shiver' && !s.awake ? 1 : s.wow ? 2 : this.blink < 0 ? 1 : 0);
    this.fire = damp(this.fire, s.fire ?? 1, 3, dt); this.flame.update(this.fire * (.94 + .06 * Math.sin(t * 7)), -this.vel[0] * .05, -this.vel[1] * .05);
  }
  flamePos(v) { return this.bones[B.t5].localToWorld(v.set(0, .32, 0)); }
  headPos(v) { return this.bones[B.head].localToWorld(v.set(0, .1, 0)); }
  fade(v) { this.mat.uniforms.uFade.value = v; this.ink.visible = v > .9; this.group.visible = v > .02; }
}
