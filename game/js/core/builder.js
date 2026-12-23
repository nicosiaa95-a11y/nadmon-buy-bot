// Costruttore di geometrie: unisce tante primitive in una mesh sola (un disegno per gruppo).
// Attributi: position, normal, color (lineare), aFx = (materiale, brillio, luce calda, caso), aOut = normale per il contorno, uv, osso.
import * as T from '../../vendor/three.js';

export const MAT = { MATTE: 0, METAL: 1, WINDOW: 2, LIGHT: 3, CRYSTAL: 4, CLOTH: 5, LEAF: 6, GLASS: 7, HOLO: 8, FACE: 9, FUR: 10 };
const M = new T.Matrix4(), N = new T.Matrix3(), V = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color();
const cache = new Map();
const prim = (key, make) => { let g = cache.get(key); if (!g) { g = make(); if (g.index === null) g.setIndex([...Array(g.attributes.position.count).keys()]); addOut(g); cache.set(key, g); } return g; };

// Normali mediate per posizione: servono al contorno a inchiostro sugli spigoli vivi.
function addOut(g) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), out = new Float32Array(p.count * 3), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
    keys.push(k); let a = map.get(k); if (!a) map.set(k, a = [0, 0, 0, []]);
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if (!a[3].some(q => q[0] * nx + q[1] * ny + q[2] * nz > .99)) { a[3].push([nx, ny, nz]); a[0] += nx; a[1] += ny; a[2] += nz; }
  }
  for (let i = 0; i < p.count; i++) { const a = map.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1; out.set([a[0] / l, a[1] / l, a[2] / l], i * 3); }
  g.setAttribute('aOut', new T.BufferAttribute(out, 3));
}
// Scatola con spigoli smussati (lato 1): cattura la luce come il metallo disegnato.
function chamfer(bx, by, bz) {
  const pos = [], nor = [], q = (a, b, c, d, n) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(...n); } };
  const f = (ax, s) => { // faccia sull'asse ax
    const b = [bx, by, bz], u = (ax + 1) % 3, w = (ax + 2) % 3, mk = (i, j) => { const v = [0, 0, 0]; v[ax] = s * .5; v[u] = i * (.5 - b[u]); v[w] = j * (.5 - b[w]); return v; };
    const n = [0, 0, 0]; n[ax] = s; s > 0 ? q(mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), n) : q(mk(-1, 1), mk(1, 1), mk(1, -1), mk(-1, -1), n);
  };
  for (let a = 0; a < 3; a++) { f(a, 1); f(a, -1); }
  const b = [bx, by, bz], R = Math.SQRT1_2;
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, w = (a + 2) % 3; // spigoli paralleli all'asse a
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const mk = (k, face) => { const v = [0, 0, 0]; v[a] = k * (.5 - b[a]); v[u] = i * (face === u ? .5 : .5 - b[u]); v[w] = j * (face === w ? .5 : .5 - b[w]); return v; };
      const n = [0, 0, 0]; n[u] = i * R; n[w] = j * R;
      const A = mk(-1, u), B = mk(1, u), D = mk(1, w), F = mk(-1, w); i * j > 0 ? q(A, F, D, B, n) : q(A, B, D, F, n);
    } }
  const r = 1 / Math.sqrt(3);
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const a = [i * .5, j * (.5 - by), k * (.5 - bz)], c = [i * (.5 - bx), j * .5, k * (.5 - bz)], d = [i * (.5 - bx), j * (.5 - by), k * .5];
    for (const v of i * j * k > 0 ? [a, c, d] : [a, d, c]) { pos.push(...v); nor.push(i * r, j * r, k * r); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g;
}

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; this.out = []; this.uv = []; this.bone = []; this.idx = []; this.base = new T.Matrix4(); this.stack = []; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.stack.push(this.base.clone()); this.base.multiply(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.setScalar(s))); return this; }
  pushM(m) { this.stack.push(this.base.clone()); this.base.multiply(m); return this; }
  pop() { this.base = this.stack.pop(); return this; }
  // o: {x,y,z, rx,ry,rz, sx,sy,sz, c:colore, mat, glow, bone, ol:contorno, rnd, warp:fn(v), uv:fn, c2 + g:gradiente verticale}
  add(g, o = {}) {
    const m = M.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, o.ord || 'YXZ')), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)).clone();
    if (!o.abs) m.premultiply(this.base);
    N.getNormalMatrix(m);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, a = g.attributes.aOut || n, b0 = this.pos.length / 3;
    C.set(o.c ?? 0xffffff); const r = C.r, gg = C.g, b = C.b; let r2 = r, g2 = gg, b2 = b; if (o.c2 !== undefined) { C.set(o.c2); r2 = C.r; g2 = C.g; b2 = C.b; }
    const ol = o.ol === false ? 0 : (o.ol === undefined || o.ol === true ? 1 : o.ol), rnd = o.rnd ?? 0;
    let y0 = 1e9, y1 = -1e9; if (o.c2 !== undefined) for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i); const ly = V.y, lx = V.x, lz = V.z; if (o.warp) o.warp(V); V.applyMatrix4(m); this.pos.push(V.x, V.y, V.z);
      V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(V.x, V.y, V.z);
      V.fromBufferAttribute(a, i).applyMatrix3(N).normalize().multiplyScalar(ol); this.out.push(V.x, V.y, V.z);
      const t = o.c2 !== undefined ? (ly - y0) / (y1 - y0 || 1) : 0; this.col.push(r + (r2 - r) * t, gg + (g2 - gg) * t, b + (b2 - b) * t);
      this.fx.push(o.mat ?? 0, o.glow ?? 0, 0, rnd);
      if (o.uv) { const q = o.uv(lx, ly, lz); this.uv.push(q[0], q[1]); } else this.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      this.bone.push(o.bone ?? 0);
    }
    const ix = g.index.array, flip = m.determinant() < 0;
    for (let i = 0; i < ix.length; i += 3) flip ? this.idx.push(b0 + ix[i], b0 + ix[i + 2], b0 + ix[i + 1]) : this.idx.push(b0 + ix[i], b0 + ix[i + 1], b0 + ix[i + 2]);
    return this;
  }
  box(w, h, d, o = {}) { const k = o.bev ?? .06, q = v => Math.round(Math.min(.32, k / v) * 40) / 40; const a = q(w), b = q(h), c = q(d); return this.add(prim('b' + a + b + c, () => a && b && c ? chamfer(a, b, c) : new T.BoxGeometry(1, 1, 1)), { ...o, sx: w * (o.sx ?? 1), sy: h * (o.sy ?? 1), sz: d * (o.sz ?? 1) }); }
  cyl(rt, rb, h, o = {}) { const s = o.seg ?? 14, k = Math.round((rt / (Math.max(rt, rb) || 1)) * 50) / 50, j = Math.round((rb / (Math.max(rt, rb) || 1)) * 50) / 50, R = Math.max(rt, rb); return this.add(prim('c' + s + '_' + k + '_' + j + (o.open ? 'o' : ''), () => new T.CylinderGeometry(k, j, 1, s, 1, !!o.open)), { ...o, sx: R * (o.sx ?? 1), sy: h, sz: R * (o.sz ?? 1) }); }
  sph(r, o = {}) { const s = o.seg ?? 16, t = o.top ?? 0; return this.add(prim('s' + s + '_' + t, () => t ? new T.SphereGeometry(1, s, Math.ceil(s * .4), 0, Math.PI * 2, 0, Math.PI * t) : new T.SphereGeometry(1, s, Math.ceil(s * .66))), { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) }); }
  cone(r, h, o = {}) { const s = o.seg ?? 10; return this.add(prim('k' + s, () => new T.ConeGeometry(1, 1, s, 1)), { ...o, sx: r * (o.sx ?? 1), sy: h, sz: r * (o.sz ?? 1) }); }
  tor(R, r, o = {}) { const s = o.seg ?? 24, a = o.arc ?? Math.PI * 2, k = Math.round(r / R * 100) / 100; return this.add(prim('t' + s + '_' + k + '_' + a.toFixed(2), () => new T.TorusGeometry(1, k, o.rs ?? 8, s, a)), { ...o, sx: R * (o.sx ?? 1), sy: R * (o.sy ?? 1), sz: R * (o.sz ?? 1) }); }
  gem(r, h, o = {}) { const s = o.seg ?? 6; return this.add(prim('g' + s, () => { const g = new T.CylinderGeometry(.82, 1, .72, s, 1).toNonIndexed(), t = new T.ConeGeometry(.82, .28, s, 1).toNonIndexed(); g.translate(0, .36, 0); t.translate(0, .86, 0); const m = new T.BufferGeometry(), a = [...g.attributes.position.array, ...t.attributes.position.array]; m.setAttribute('position', new T.Float32BufferAttribute(a, 3)); m.computeVertexNormals(); return m; }), { mat: MAT.CRYSTAL, ...o, sx: r, sy: h, sz: r }); }
  rock(r, o = {}) { const k = o.kind ?? 0; return this.add(prim('r' + k, () => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const f = .78 + .4 * (Math.sin(V.x * 5.1 + k * 3) * Math.cos(V.z * 4.3 + k) * .5 + .5); p.setXYZ(i, V.x * f, V.y * f * .9, V.z * f); } g.computeVertexNormals(); return g; }), { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) }); }
  lathe(pts, o = {}) { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg ?? 24); addOut(g); return this.add(g, o); }
  plane(w, h, o = {}) { const s = o.seg ?? 1; return this.add(prim('p' + s, () => new T.PlaneGeometry(1, 1, s, s)), { ol: false, ...o, sx: w, sy: h }); }
  // Arto affusolato tra due punti, con estremità tonde
  limb(a, b, ra, rb, o = {}) { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1e-3; const g = prim('l' + (Math.round(rb / ra * 20) / 20) + '_' + (Math.round(ra / L * 20) / 20) + '_' + (o.seg ?? 10), () => {
      const k = rb / ra, q = ra / L, pts = [], n = 4; for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(new T.Vector2(Math.max(1e-4, Math.cos(t)), Math.sin(t) * q)); } for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; pts.push(new T.Vector2(Math.max(1e-4, Math.cos(t) * k), 1 + Math.sin(t) * q * k)); } return new T.LatheGeometry(pts, o.seg ?? 10); });
    Q.setFromUnitVectors(V.set(0, 1, 0), d.normalize()); const m = new T.Matrix4().compose(new T.Vector3(...a), Q.clone(), new T.Vector3(ra, L, ra)); this.pushM(m); this.add(g, { ...o, x: 0, y: 0, z: 0 }); return this.pop(); }
  tube(pts, r, o = {}) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, o.ts ?? pts.length * 4, r, o.seg ?? 6, false); addOut(g); return this.add(g, o); }
  shape(fn, depth, o = {}) { const s = new T.Shape(); fn(s); const g = depth ? new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 1, curveSegments: o.cs ?? 8 }) : new T.ShapeGeometry(s, o.cs ?? 8); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); addOut(g); return this.add(g, o); }
  get count() { return this.pos.length / 3; }
  // Luce calda dei lampioni, calcolata una volta sui vertici
  bake(lamps) { for (const L of lamps) { const R = L.r || 9, i0 = L.i ?? 1; for (let i = 0; i < this.pos.length; i += 3) { const dx = L.x - this.pos[i], dy = L.y - this.pos[i + 1], dz = L.z - this.pos[i + 2], d = dx * dx + dy * dy + dz * dz; if (d > R * R) continue; const s = Math.sqrt(d) || 1, f = 1 - s / R, nl = Math.max(.25, (dx * this.nor[i] + dy * this.nor[i + 1] + dz * this.nor[i + 2]) / s); this.fx[i / 3 * 4 + 2] = Math.min(1.6, this.fx[i / 3 * 4 + 2] + f * f * nl * i0); } } return this; }
  build(skinned) {
    const g = new T.BufferGeometry(), A = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', A(this.pos, 3)); g.setAttribute('normal', A(this.nor, 3)); g.setAttribute('color', A(this.col, 3)); g.setAttribute('aFx', A(this.fx, 4)); g.setAttribute('aOut', A(this.out, 3)); g.setAttribute('uv', A(this.uv, 2));
    if (skinned) { const n = this.bone.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.bone[i]; sw[i * 4] = 1; } g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); }
    g.setIndex(this.count > 65535 ? new T.BufferAttribute(new Uint32Array(this.idx), 1) : new T.BufferAttribute(new Uint16Array(this.idx), 1)); g.computeBoundingSphere(); return g;
  }
}
