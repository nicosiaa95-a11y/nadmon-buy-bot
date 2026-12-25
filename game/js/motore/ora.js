// Le ore del Rift: colori di cielo, luce, ombra e nebbia per ogni momento, con passaggi morbidi. Qui non è mai pieno giorno: dal crepuscolo viola alla notte, così insegne e finestre restano sempre accese.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
const c = h => { const x = [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return new T.Vector3(...x); };
// ora, direzione della luce (azimut, altezza in gradi), luce, forza, cielo sopra, cielo ai lati, rimbalzo, forza ambiente, zenit, orizzonte, basso, nebbia, notte, saturazione
const K = [
  { h: 0, az: -38, al: 50, l: 0xb9a6ff, f: .74, a: 0x6158d8, o: 0x7c46c8, t: 0x4a3a98, fa: .68, z: 0x130b3a, r: 0x3c228c, b: 0x9440b8, n: 0x3a2284, k: 1, s: 1.12 },
  { h: 5, az: -48, al: 40, l: 0xb9a6ff, f: .66, a: 0x685ede, o: 0x9050c8, t: 0x5442a0, fa: .68, z: 0x1b1354, r: 0x5c36aa, b: 0xc662c0, n: 0x50369a, k: .95, s: 1.10 },
  { h: 6.6, az: 62, al: 20, l: 0xffb08a, f: 1.30, a: 0x8c80f2, o: 0xd890d8, t: 0x9a7ab8, fa: .72, z: 0x4438b0, r: 0xb06ad8, b: 0xffa894, n: 0xb878d0, k: .72, s: 1.08 },
  { h: 9, az: 52, al: 40, l: 0xffd8e4, f: 1.55, a: 0x8f8cf8, o: 0xc08ae8, t: 0x7f74c8, fa: .76, z: 0x3f3ab4, r: 0x8a5ad6, b: 0xe49aea, n: 0x9a6ade, k: .55, s: 1.06 },
  { h: 13, az: 34, al: 52, l: 0xffe2ec, f: 1.65, a: 0x9492fa, o: 0xb98cec, t: 0x8478cc, fa: .78, z: 0x433fbe, r: 0x8f60da, b: 0xdc9cee, n: 0x9a70e0, k: .5, s: 1.06 },
  { h: 16.5, az: -44, al: 40, l: 0xffd2c4, f: 1.55, a: 0x8c86f4, o: 0xcc88e0, t: 0x8a74c0, fa: .75, z: 0x3f38b2, r: 0x9a5ad2, b: 0xf0a0d8, n: 0xa56cd8, k: .58, s: 1.07 },
  { h: 18.7, az: -58, al: 19, l: 0xff9a62, f: 1.55, a: 0x8272e6, o: 0xe080b8, t: 0xa87088, fa: .70, z: 0x3a2ca0, r: 0xc860b8, b: 0xffa25a, n: 0xb864b4, k: .75, s: 1.10 },
  { h: 20, az: -50, al: 34, l: 0xb4a4ff, f: .66, a: 0x6c62e2, o: 0x9050c8, t: 0x5a45a8, fa: .68, z: 0x1c1358, r: 0x6a38ac, b: 0xd05aac, n: 0x54359a, k: .95, s: 1.12 },
  { h: 21.5, az: -42, al: 46, l: 0xb9a6ff, f: .74, a: 0x6158d8, o: 0x7c46c8, t: 0x4a3a98, fa: .68, z: 0x130b3a, r: 0x3c228c, b: 0x9440b8, n: 0x3a2284, k: 1, s: 1.12 },
].map(q => { for (const n of ['l', 'a', 'o', 't', 'z', 'r', 'b', 'n']) q[n] = c(q[n]); return q; });
export const Cielo = { z: new T.Vector3(), r: new T.Vector3(), b: new T.Vector3(), s: 1, ora: 12, k: 0 };
export function mettiOra(h) {
  h = ((h % 24) + 24) % 24; let i = K.length - 1; for (let j = 0; j < K.length; j++) if (K[j].h <= h) i = j; const A = K[i], B = K[(i + 1) % K.length], d = ((B.h - A.h + 24) % 24) || 24, t0 = ((h - A.h + 24) % 24) / d, t = t0 * t0 * (3 - 2 * t0), m = (a, b) => a + (b - a) * t, mv = (o, a, b, k = 1) => o.copy(a).lerp(b, t).multiplyScalar(k);
  // la direzione salta (sole→luna) quando la luce è più debole: lì si attenua
  let az, al, att = 1; if (Math.abs(A.az - B.az) > 60) { az = t < .5 ? A.az : B.az; al = t < .5 ? A.al : B.al; att = Math.min(1, Math.abs(t - .5) * 3.2); } else { az = m(A.az, B.az); al = m(A.al, B.al); } const a = az * Math.PI / 180, e = al * Math.PI / 180; U.uSole.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
  mv(U.uSoleC.value, A.l, B.l, m(A.f, B.f) * att * .44); const fa = m(A.fa, B.fa); mv(U.uCie.value, A.a, B.a, fa * .78); mv(U.uOri.value, A.o, B.o, fa * .62); mv(U.uTer.value, A.t, B.t, fa * .42); mv(U.uNebC.value, A.n, B.n); mv(Cielo.z, A.z, B.z); mv(Cielo.r, A.r, B.r); mv(Cielo.b, A.b, B.b); U.uNotte.value = m(A.k, B.k); Cielo.s = m(A.s, B.s); Cielo.ora = h; Cielo.k = U.uNotte.value;
}
