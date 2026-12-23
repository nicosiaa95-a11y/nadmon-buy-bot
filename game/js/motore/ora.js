// Le ore del Rift: colori di cielo, luce, ombra e nebbia per ogni momento, con passaggi morbidi.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
const c = h => { const x = [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return new T.Vector3(...x); };
// ora, direzione della luce (azimut, altezza in gradi), luce, forza, cielo sopra, cielo ai lati, rimbalzo, forza ambiente, zenit, orizzonte, basso, nebbia, notte, saturazione
const K = [
  { h: 0, az: -38, al: 50, l: 0xa9b6ff, f: .62, a: 0x5b6bd8, o: 0x6a55c0, t: 0x4a5fa8, fa: .62, z: 0x14103f, r: 0x3b2f8f, b: 0x6a4fc0, n: 0x3a3390, k: 1, s: 1.10 },
  { h: 5, az: -48, al: 40, l: 0xa9b6ff, f: .55, a: 0x5b6bd8, o: 0x7a5cc4, t: 0x5a5fa8, fa: .64, z: 0x1b1650, r: 0x6b459f, b: 0xb068b8, n: 0x58449c, k: .9, s: 1.08 },
  { h: 6.6, az: 62, al: 20, l: 0xffb98a, f: 1.45, a: 0x9a9cf0, o: 0xe0a6cf, t: 0xb59a9a, fa: .74, z: 0x5a63c8, r: 0xf0b0b8, b: 0xffd2a8, n: 0xe8b8cc, k: .35, s: 1.05 },
  { h: 9, az: 52, al: 44, l: 0xffeed2, f: 2.05, a: 0xa8c0ff, o: 0xc3c4f2, t: 0x9fc4a0, fa: .80, z: 0x5f92f0, r: 0xc4dcff, b: 0xeef0ff, n: 0xc6d8fb, k: 0, s: 1.04 },
  { h: 13, az: 34, al: 58, l: 0xfff6e2, f: 2.2, a: 0xa6c4ff, o: 0xbfc8f6, t: 0xa2cca2, fa: .84, z: 0x4f8cf2, r: 0xb8d8ff, b: 0xe9f1ff, n: 0xc2daff, k: 0, s: 1.04 },
  { h: 16.5, az: -44, al: 42, l: 0xffe6bc, f: 2.05, a: 0xa8b8fb, o: 0xd0bfe8, t: 0xb4c096, fa: .80, z: 0x5f8cea, r: 0xd2d6fb, b: 0xffeed8, n: 0xd2d2f4, k: 0, s: 1.05 },
  { h: 18.7, az: -58, al: 19, l: 0xff9f6e, f: 1.65, a: 0x9a90ee, o: 0xe894c4, t: 0xc08c90, fa: .72, z: 0x4f4fc0, r: 0xf08fb0, b: 0xffc08a, n: 0xe09cc4, k: .35, s: 1.08 },
  { h: 20, az: -50, al: 34, l: 0xa9b0ff, f: .55, a: 0x6a6fe0, o: 0x8a60c8, t: 0x5a5fa8, fa: .66, z: 0x221a66, r: 0x7a48b0, b: 0xc070b8, n: 0x5c48a8, k: .85, s: 1.10 },
  { h: 21.5, az: -42, al: 46, l: 0xa9b6ff, f: .62, a: 0x5b6bd8, o: 0x6a55c0, t: 0x4a5fa8, fa: .62, z: 0x14103f, r: 0x3b2f8f, b: 0x6a4fc0, n: 0x3a3390, k: 1, s: 1.10 },
].map(q => { for (const n of ['l', 'a', 'o', 't', 'z', 'r', 'b', 'n']) q[n] = c(q[n]); return q; });
export const Cielo = { z: new T.Vector3(), r: new T.Vector3(), b: new T.Vector3(), s: 1, ora: 12, k: 0 };
export function mettiOra(h) {
  h = ((h % 24) + 24) % 24; let i = K.length - 1; for (let j = 0; j < K.length; j++) if (K[j].h <= h) i = j; const A = K[i], B = K[(i + 1) % K.length], d = ((B.h - A.h + 24) % 24) || 24, t0 = ((h - A.h + 24) % 24) / d, t = t0 * t0 * (3 - 2 * t0), m = (a, b) => a + (b - a) * t, mv = (o, a, b, k = 1) => o.copy(a).lerp(b, t).multiplyScalar(k);
  // la direzione salta (sole→luna) quando la luce è più debole: lì si attenua
  let az, al, att = 1; if (Math.abs(A.az - B.az) > 60) { az = t < .5 ? A.az : B.az; al = t < .5 ? A.al : B.al; att = Math.min(1, Math.abs(t - .5) * 3.2); } else { az = m(A.az, B.az); al = m(A.al, B.al); } const a = az * Math.PI / 180, e = al * Math.PI / 180; U.uSole.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
  mv(U.uSoleC.value, A.l, B.l, m(A.f, B.f) * att * .44); const fa = m(A.fa, B.fa); mv(U.uCie.value, A.a, B.a, fa * .78); mv(U.uOri.value, A.o, B.o, fa * .56); mv(U.uTer.value, A.t, B.t, fa * .42); mv(U.uNebC.value, A.n, B.n); mv(Cielo.z, A.z, B.z); mv(Cielo.r, A.r, B.r); mv(Cielo.b, A.b, B.b); U.uNotte.value = m(A.k, B.k); Cielo.s = m(A.s, B.s); Cielo.ora = h; Cielo.k = U.uNotte.value;
}
