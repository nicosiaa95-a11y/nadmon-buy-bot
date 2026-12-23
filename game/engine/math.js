// Matematica essenziale: matrici 4x4 per colonne (come WebGL), vettori come array.
export const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const wrapPi = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
export const dampAng = (a, b, k, dt) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const ident = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export function mulM(a, b, o = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) {
    const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
    const r0 = a[0] * x + a[4] * y + a[8] * z + a[12] * w, r1 = a[1] * x + a[5] * y + a[9] * z + a[13] * w,
      r2 = a[2] * x + a[6] * y + a[10] * z + a[14] * w, r3 = a[3] * x + a[7] * y + a[11] * z + a[15] * w;
    o[c * 4] = r0; o[c * 4 + 1] = r1; o[c * 4 + 2] = r2; o[c * 4 + 3] = r3;
  }
  return o;
}
export function invM(m, o = new Float32Array(16)) {
  const a = m, b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5],
    b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12],
    b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; d = 1 / d;
  const r = [(a[5] * b11 - a[6] * b10 + a[7] * b09) * d, (a[2] * b10 - a[1] * b11 - a[3] * b09) * d, (a[13] * b05 - a[14] * b04 + a[15] * b03) * d, (a[10] * b04 - a[9] * b05 - a[11] * b03) * d,
    (a[6] * b08 - a[4] * b11 - a[7] * b07) * d, (a[0] * b11 - a[2] * b08 + a[3] * b07) * d, (a[14] * b02 - a[12] * b05 - a[15] * b01) * d, (a[8] * b05 - a[10] * b02 + a[11] * b01) * d,
    (a[4] * b10 - a[5] * b08 + a[7] * b06) * d, (a[1] * b08 - a[0] * b10 - a[3] * b06) * d, (a[12] * b04 - a[13] * b02 + a[15] * b00) * d, (a[9] * b02 - a[8] * b04 - a[11] * b00) * d,
    (a[5] * b07 - a[4] * b09 - a[6] * b06) * d, (a[0] * b09 - a[1] * b07 + a[2] * b06) * d, (a[13] * b01 - a[12] * b03 - a[14] * b00) * d, (a[8] * b03 - a[9] * b01 + a[10] * b00) * d];
  o.set(r); return o;
}
export function perspective(fovy, asp, near, far) { const f = 1 / Math.tan(fovy / 2), m = new Float32Array(16); m[0] = f / asp; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far); return m; }
export function ortho(l, r, b, t, n, f) { const m = new Float32Array(16); m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1; return m; }
export function lookAt(e, c, up = [0, 1, 0]) {
  const z = norm(sub(e, c)); let x = norm(cross(up, z)); const y = cross(z, x), m = new Float32Array(16);
  m[0] = x[0]; m[4] = x[1]; m[8] = x[2]; m[1] = y[0]; m[5] = y[1]; m[9] = y[2]; m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
  m[12] = -dot(x, e); m[13] = -dot(y, e); m[14] = -dot(z, e); m[15] = 1; return m;
}
// matrice 3x4 per righe (formato delle istanze) da posizione, angolo intorno a Y, scala
export function trs(x, y, z, ry = 0, s = 1, sy = s, sz = s) { const c = Math.cos(ry), n = Math.sin(ry); return [c * s, 0, n * sz, x, 0, sy, 0, y, -n * s, 0, c * sz, z]; }
export function mul34(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 3; r++) { const p = r * 4; for (let c = 0; c < 4; c++) o[p + c] = a[p] * b[c] + a[p + 1] * b[4 + c] + a[p + 2] * b[8 + c] + (c === 3 ? a[p + 3] : 0); }
  return o;
}
export const ap34 = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
export function planes(vp) { // piani del tronco di visuale: [a,b,c,d]*6
  const p = new Float32Array(24), r = i => [vp[i], vp[4 + i], vp[8 + i], vp[12 + i]], w = r(3);
  [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(([i, s], k) => { const q = r(i); let a = w[0] + s * q[0], b = w[1] + s * q[1], c = w[2] + s * q[2], d = w[3] + s * q[3]; const l = Math.hypot(a, b, c) || 1; p.set([a / l, b / l, c / l, d / l], k * 4); });
  return p;
}
export function sphereIn(p, x, y, z, r) { for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
// quaternioni [x,y,z,w]
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
