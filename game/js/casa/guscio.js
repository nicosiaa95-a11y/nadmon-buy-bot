// Il guscio della stanza: pareti dal bordo tondo, basamento sospeso con il filo di luce, finestroni. Nasce tutto da un contorno e da un profilo tirato lungo il contorno, così va bene per ogni misura di casa.
import * as T from '../../vendor/three.js';
export const ALTA = 3.1, SP = .22, GIRO = .10, BORDO = .225, TETTO = .48; // altezza, spessore, raggio dell'angolo interno, larghezza del bordo rialzato, raggio degli angoli in alto
const PIENO = 0, LASTRE = 2, ROCCIA = 4, INTONACO = 7, PAV = 20, MUR = 21, RAD = Math.PI / 180;
export const lum = (h, k) => [16, 8, 0].reduce((o, s) => { const v = h >> s & 255; return o << 8 | Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))); }, 0);
export const misto = (a, b, t) => [16, 8, 0].reduce((o, s) => { const x = a >> s & 255, y = b >> s & 255; return o << 8 | Math.round(x + (y - x) * t); }, 0);
const uno = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/** piccola fabbrica di forme con gli stessi attributi dei modelli: posizione, normale, colore + occlusione, (strato, vento, luce propria, lucido), uv */
export class Fab {
  constructor() { this.p = []; this.m = []; this.c = []; this.e = []; this.u = []; this.i = []; }
  v(x, y, z, N, c, ao = 1, st = 0, em = 0, lu = 0, u = 0, w = 0) { this.p.push(x * 2000, y * 2000, z * 2000, 0); this.m.push(N[0] * 127, N[1] * 127, N[2] * 127, 0); this.c.push(c >> 16 & 255, c >> 8 & 255, c & 255, ao * 255); this.e.push(st, 0, em * 255, lu * 255); this.u.push(u * 1024, w * 1024); return this.p.length / 4 - 1; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** nastro tirato lungo il contorno C ([a, b]…, antiorario). P = profilo: [quanto sporge in fuori, quota]… dal basso all'esterno verso l'alto e poi verso l'interno, uguale per tutti o funzione dell'indice; S = aspetto di ogni tratto [colore o funzione(x, y, z), luce, lucido, strato, occlusione all'inizio, alla fine]; piano = il contorno sta sul pavimento */
  nastro(C, P, S, { chiuso = true, piano = false, sc = 1.2 } = {}) {
    const n = C.length, N2 = (i, j) => { const [a, b] = C[i], [c, d] = C[j]; return uno(d - b, a - c); }, K = []; // colonne: punto, verso in cui si sporge, normali prima e dopo
    let l = 0; for (let i = 0; i < n; i++) { const pr = (i + n - 1) % n, su = (i + 1) % n, A = chiuso || i > 0 ? N2(pr, i) : null, B = chiuso || i < n - 1 ? N2(i, su) : null, a = A || B, b = B || A, m = uno(a[0] + b[0], a[1] + b[1]), k = 1 / Math.max(.35, m[0] * a[0] + m[1] * a[1]), liscio = a[0] * b[0] + a[1] * b[1] > .80; if (i) l += Math.hypot(C[i][0] - C[pr][0], C[i][1] - C[pr][1]); K.push({ p: C[i], m: [m[0] * k, m[1] * k], a: liscio ? m : a, b: liscio ? m : b, l, i }); }
    if (chiuso) K.push({ ...K[0], l: l + Math.hypot(C[0][0] - C[n - 1][0], C[0][1] - C[n - 1][1]), i: 0 }); const pro = K.map(k => typeof P === 'function' ? P(k.i) : P), G = pro.map((p, i) => i && p === pro[i - 1] ? null : Fab.pieghe(p)); for (let i = 1; i < G.length; i++) G[i] ??= G[i - 1];
    const punto = (k, h, d, q) => { const a = k.p[0] + k.m[0] * d, b = k.p[1] + k.m[1] * d; return piano ? [a, q, -b] : [a, b, q]; }, norm = (n2, g) => piano ? [n2[0] * g[0], g[1], -n2[1] * g[0]] : [n2[0] * g[0], n2[1] * g[0], g[1]];
    for (let j = 0; j < S.length; j++) { const s = S[j]; if (!s) continue; const [c, em = 0, lu = .3, st = 0, a0 = 1, a1 = a0] = s, vert = (k, h, n2, e) => { const p = pro[h][j + e], x = punto(k, h, p[0], p[1]); return this.v(...x, norm(n2, G[h][j][e]), typeof c === 'function' ? c(...x) : c, e ? a1 : a0, st, typeof em === 'function' ? em(...x) : em, lu, k.l / sc, G[h].l[j + e] / sc); };
      for (let i = 0; i + 1 < K.length; i++) { const A = K[i], B = K[i + 1]; if (B.l - A.l < 1e-5) continue; if (!i || A.a !== A.b || !this.ul) this.ul = [vert(A, i, A.b, 0), vert(A, i, A.b, 1)]; const r = [vert(B, i + 1, B.a, 0), vert(B, i + 1, B.a, 1)]; this.q(this.ul[0], r[0], r[1], this.ul[1]); this.ul = B.a === B.b ? r : null; } this.ul = null; }
    return this;
  }
  /** normali di un profilo, arrotondate dove la piega è dolce: per ogni tratto [inizio, fine] come [in fuori, in alto] */
  static pieghe(P) { const n = P.length - 1, T_ = [], o = [], l = [0]; for (let j = 0; j < n; j++) { const a = P[j + 1][0] - P[j][0], b = P[j + 1][1] - P[j][1], d = Math.hypot(a, b); l.push(l[j] + d); T_.push(d < 1e-5 ? null : [b / d, -a / d]); } for (let j = 0; j < n; j++) T_[j] ??= T_[j - 1] || T_[j + 1] || [1, 0]; const me = (a, b) => a && a[0] * b[0] + a[1] * b[1] > .55 ? uno(a[0] + b[0], a[1] + b[1]) : b; for (let j = 0; j < n; j++) o.push([me(T_[j - 1], T_[j]), me(T_[j + 1], T_[j])]); o.l = l; return o; }
  /** faccia piena dentro un contorno convesso, a quota h e spostata di d in fuori */
  faccia(C, h, c, { d = 0, piano = false, uv = (a, b) => [a, b], st = 0, em = 0, lu = 0, ao = 1, n = 1 } = {}) {
    const k = C.length, N2 = (i, j) => { const [a, b] = C[i], [e, f] = C[j]; return uno(f - b, a - e); }, Q = C.map((p, i) => { if (!d) return p; const a = N2((i + k - 1) % k, i), b = N2(i, (i + 1) % k), m = uno(a[0] + b[0], a[1] + b[1]), s = d / Math.max(.35, m[0] * a[0] + m[1] * a[1]); return [p[0] + m[0] * s, p[1] + m[1] * s]; }), N = piano ? [0, n, 0] : [0, 0, n], me = Q.reduce((o, p) => [o[0] + p[0] / k, o[1] + p[1] / k], [0, 0]), V = p => this.v(...(piano ? [p[0], h, -p[1]] : [p[0], p[1], h]), N, typeof c === 'function' ? c(...p) : c, ao, st, em, lu, ...uv(...p)), o = V(me), I = Q.map(V);
    for (let i = 0; i < k; i++) n > 0 ? this.i.push(o, I[i], I[(i + 1) % k]) : this.i.push(o, I[(i + 1) % k], I[i]); return this;
  }
  /** aggiunge un modello già cotto, spostato da M */
  unisci(g, M) {
    const A = g.attributes, o = this.p.length / 4, n = A.position.count, P = A.position.array, N = A.normal.array, U = A.uv.array, v = new T.Vector3(), Q = new T.Matrix4().multiplyMatrices(M, g.userData.Q), e = M.elements, rot = (x, y, z) => { const a = e[0] * x + e[4] * y + e[8] * z, b = e[1] * x + e[5] * y + e[9] * z, c = e[2] * x + e[6] * y + e[10] * z, l = Math.hypot(a, b, c) || 1; return [a / l * 127, b / l * 127, c / l * 127]; };
    for (let i = 0; i < n; i++) { v.set(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]).applyMatrix4(Q); this.p.push(v.x * 2000, v.y * 2000, v.z * 2000, 0); this.m.push(...rot(N[i * 4], N[i * 4 + 1], N[i * 4 + 2]), 0); this.u.push(U[i * 2], U[i * 2 + 1]); } for (const x of A.color.array) this.c.push(x); for (const x of A.extra.array) this.e.push(x); for (const x of g.index.array) this.i.push(x + o); return this;
  }
  fine() { const g = new T.BufferGeometry(), A = (n, a, k, z = false) => g.setAttribute(n, new T.BufferAttribute(a, k, z)); A('position', new Int16Array(this.p), 4); A('normal', new Int8Array(this.m), 4, true); A('color', new Uint8Array(this.c), 4, true); A('extra', new Uint8Array(this.e), 4); A('uv', new Int16Array(this.u), 2); g.setIndex(this.p.length / 4 > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1)); g.userData.Q = new T.Matrix4().makeScale(.0005, .0005, .0005); return g; }
}
/** rettangolo hw × hh (metà lati) dagli angoli tondi di raggio r; con n = 1 gli angoli sono smussati. I lati lunghi hanno un punto ogni passo metri */
export function sagoma(hw, hh, r, { n = 7, passo = 99 } = {}) {
  const o = [], A = [[hw - r, r - hh, -90], [hw - r, hh - r, 0], [r - hw, hh - r, 90], [r - hw, r - hh, 180]]; A.forEach(([x, y, a], i) => { for (let k = 0; k <= n; k++) { const t = (a + 90 * k / n) * RAD; o.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } const [x1, y1, b] = A[(i + 1) % 4], t = b * RAD, e = [x1 + r * Math.cos(t), y1 + r * Math.sin(t)], s = o[o.length - 1], L = Math.hypot(e[0] - s[0], e[1] - s[1]), m = Math.ceil(L / passo); for (let k = 1; k < m; k++) o.push([s[0] + (e[0] - s[0]) * k / m, s[1] + (e[1] - s[1]) * k / m]); });
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}
/** punti di una griglia più fitta vicino agli estremi */
const fitti = (a, b, L, R) => { const s = new Set([a, b]); for (const x of L) s.add(a + x); for (const x of R) s.add(b - x); return [...s].filter(x => x >= a && x <= b).sort((x, y) => x - y); };

/** una parete lunga l, vista da dentro (guarda +z, origine in basso al centro). sx, dx: quel capo è libero, quindi finisce con il bordo tondo; altrimenti gira nell'altra parete. ve = veste */
export function muro(l, sx, dx, ve) {
  const f = new Fab(), h = l / 2, { guscio: g, ombra: gs, filo } = ve, X = h + SP, C = [], E = [], agg = (a, b, e) => { C.push([a, b]); E.push(e); }, c1 = x => Math.cos(x * RAD) ** 2;
  // contorno: su dal capo destro, lungo la cima, giù dal capo sinistro. E = quanto il profilo è quello del capo (dorso tutto tondo) o quello della cima
  if (dx) { for (const y of [0, .9, 1.8, ALTA - TETTO]) agg(X, y, 1); for (let a = 10; a <= 90; a += 10) agg(X - TETTO + TETTO * Math.cos(a * RAD), ALTA - TETTO + TETTO * Math.sin(a * RAD), c1(a)); } else agg(h - GIRO, ALTA, 0);
  { const a = dx ? X - TETTO : h - GIRO, b = sx ? TETTO - X : GIRO - h, m = Math.ceil((a - b) / 1.2); for (let k = 1; k < m; k++) agg(a + (b - a) * k / m, ALTA, 0); }
  if (sx) { for (let a = 90; a <= 170; a += 10) agg(TETTO - X + TETTO * Math.cos(a * RAD), ALTA - TETTO + TETTO * Math.sin(a * RAD), c1(a)); for (const y of [ALTA - TETTO, 1.8, .9, 0]) agg(-X, y, 1); } else agg(GIRO - h, ALTA, 0);
  const B0 = SP + GIRO, F1 = Math.asin(GIRO / B0) / RAD, pr = new Map(), prof = e => { const k = Math.round(e * 100); if (pr.has(k)) return pr.get(k); const P = []; for (let i = 0; i <= 5; i++) { const q = 90 - (90 - F1) * i / 5, w = 90 - 90 * i / 5, a = [B0 * (Math.cos(q * RAD) - 1), -SP + B0 * (1 - Math.sin(q * RAD))], b = [.12 * (Math.cos(w * RAD) - 1), -SP + .12 * (1 - Math.sin(w * RAD))]; P.push([a[0] * e + b[0] * (1 - e), a[1] * e + b[1] * (1 - e)]); } const d = P[5][0]; P.push([d, .004], [d - .007, .020], [d - .028, .030], [-.165, .030], [-.178, .026], [-.186, .012], [-.190, .010], [-.208, .010], [-.214, .009], [-BORDO, 0], [-.300, .0006], [-.304, .007], [-.313, .007], [-.317, .0006]); pr.set(k, P); return P; };
  const w = [g, 0, .34], S = [w, w, w, w, w, w, w, w, w, w, [gs, 0, .2, 0, .9, .7], [gs, 0, .2, 0, .7], filo ? [filo, 1, 0, 0, 1] : [gs, 0, .2, 0, .75], [gs, 0, .2, 0, .75], [gs, 0, .2, 0, .8, .7], null, [g, 0, .3], [g, 0, .3], [gs, 0, .3, 0, .85]]; f.nastro(C, i => prof(E[i]), S, { chiuso: false });
  // dove continua nell'altra parete: mezzo quarto di giro, l'altra metà la fa la vicina
  const gira = s => { const P = prof(0), G = Fab.pieghe(P), x0 = s * (h - GIRO); for (let j = 0; j < S.length; j++) { const q = S[j]; if (!q) continue; const [c, em = 0, lu = .3, st = 0, a0 = 1, a1 = a0] = q; let u = null; for (let k = 0; k <= 4; k++) { const t = 46.5 * k / 4 * RAD, sn = Math.sin(t), cs = Math.cos(t), V = e => { const [d, z] = P[j + e], [no, nz] = G[j][e], R = GIRO - z; return f.v(x0 + s * R * sn, ALTA + d, GIRO - R * cs, [-s * nz * sn, no, nz * cs], c, e ? a1 : a0, st, em, lu); }, r = [V(0), V(1)]; if (u) s > 0 ? f.q(r[0], u[0], u[1], r[1]) : f.q(u[0], r[0], r[1], u[1]); u = r; } } };
  if (!dx) gira(1); if (!sx) gira(-1);
  // pannello: carta da parati, scurita verso il pavimento, la cima e gli angoli
  const cima = ALTA - BORDO + .01, V = [.05, .14, .32, .7, 1.3], xs = fitti(-h + (sx ? 0 : GIRO), h - (dx ? 0 : GIRO), V, V), ys = fitti(0, cima, [.05, .14, .34, .8, 1.5], [.05, .14, .34, .8]), ao = (x, y) => (1 - .40 * Math.exp(-y / .10)) * (1 - .30 * Math.exp(-(cima - y) / .10)) * (1 - (dx ? .16 : .34) * Math.exp(-(h - x) / (dx ? .07 : .24))) * (1 - (sx ? .16 : .34) * Math.exp(-(h + x) / (sx ? .07 : .24)));
  const col = []; for (const x of xs) col.push([x, 0, [0, 0, 1], x]); if (!dx) for (const k of [15, 30, 48]) { const t = k * RAD; col.push([h - GIRO + GIRO * Math.sin(t), GIRO * (1 - Math.cos(t)), [-Math.sin(t), 0, Math.cos(t)], h - GIRO + GIRO * t]); } if (!sx) for (const k of [15, 30, 48]) { const t = k * RAD; col.unshift([GIRO - h - GIRO * Math.sin(t), GIRO * (1 - Math.cos(t)), [Math.sin(t), 0, Math.cos(t)], GIRO - h - GIRO * t]); }
  let u = null; for (const [x, z, N, s] of col) { const r = ys.map(y => f.v(x, y, z, N, 0xffffff, ao(x, y), MUR, 0, ve.lucido || .12, s / 2, -y / 2)); if (u) for (let j = 0; j + 1 < r.length; j++) f.q(u[j], r[j], r[j + 1], u[j + 1]); u = r; }
  return f.fine();
}

/** colore del filo di luce lungo i bordi: viola agli angoli, ciano a metà di ogni lato (o la coppia della casa) */
const sfumaFilo = (X, Z, [a, b]) => (x, y, z) => { const t = Math.abs(x) / X > Math.abs(z) / Z ? 1 - Math.abs(z) / Z : 1 - Math.abs(x) / X, k = Math.min(1, t * 1.5); return misto(a, b, k * k * (3 - 2 * k)); };
/** pavimento, lastra bianca con il filo di luce, fascia incavata con le lampadine e zoccolo di pietra. Torna anche il contorno, per posarci le piante */
export function basamento(w, d, ve, pavi, led) {
  const f = new Fab(), X = w / 2 + SP, Z = d / 2 + SP, R = SP + GIRO, C = sagoma(X, Z, R, { n: 8, passo: .55 }), a = pavi[2] * RAD, g = ve.guscio, s = ve.ombra, L = sfumaFilo(X, Z, led), tin = k => (x, y, z) => misto(g, L(x, y, z), k), scuro = Math.max(0, Math.min(1, 1.35 - (g >> 8 & 255) / 128)), PI = misto(0xd6cddc, lum(g, 1.16), scuro), PI1 = misto(0xb4a8c2, lum(g, .86), scuro);
  f.faccia(C, 0, 0xffffff, { d: -.055, piano: true, st: PAV, lu: pavi[1], uv: (x, b) => [(x * Math.cos(a) - b * Math.sin(a)) / 4, (-b * Math.cos(a) - x * Math.sin(a)) / 4] });
  const lampo = (x, y, z) => { const t = Math.abs(x) / X > Math.abs(z) / Z ? z : x; return Math.exp(-(((t + 60.4) % 1.7 - .85) ** 2) / .055); }, buio = (x, y, z) => misto(0x4b3f63, 0xffb56a, lampo(x, y, z) * .9);
  f.nastro(C, [[-.10, -1.10], [-.03, -1.075], [0, -1.03], [0, -.735], [-.012, -.700], [-.045, -.680], [-.27, -.665], [-.27, -.36], [-.03, -.36], [-.008, -.350], [0, -.325], [0, -.225], [0, -.184], [-.012, -.177], [-.012, -.139], [0, -.132], [0, -.092], [0, -.030], [-.008, -.004], [-.026, .012], [-.050, .012], [-.056, 0]],
    [[PI1, 0, .1, INTONACO, .5, .7], [PI1, 0, .1, INTONACO, .7, .9], [PI, 0, .1, INTONACO, .85, 1], [PI, 0, .1, INTONACO, 1], [PI, 0, .1, INTONACO, 1], [0xb79f8c, .03, .0, ROCCIA, .80, .38], [buio, (x, y, z) => .08 + .62 * lampo(x, y, z), .1, 0, .6, .5], [s, 0, .1, 0, .35, .6], [s, 0, .3, 0, .6, .8], [s, 0, .3, 0, .8, .95], [g, 0, .42], [tin(.55), .22, .42], [tin(.7), .35, 0, 0, .7], [L, 1, 0], [tin(.7), .35, 0, 0, .7], [tin(.60), .26, .42], [g, 0, .42], [g, 0, .42], [g, 0, .42], [g, 0, .42], [s, 0, .3, 0, .85]], { piano: true });
  return { g: f.fine(), X, Z, R };
}
/** verde del basamento: zolle lungo ogni lato e una per angolo; torna una forma per lato e una per angolo, così si mostrano solo quelle rivolte a chi guarda */
export function verde(w, d, prendi) {
  const X = w / 2 + SP, Z = d / 2 + SP, R = SP + GIRO, Y = -.676, M = new T.Matrix4(), S = new T.Matrix4(), o = [], metti = (f, n, a, x, z, k = 1) => f.unisci(prendi(n), M.makeRotationY(a).setPosition(x, Y, z).multiply(S.makeScale(k, 1, 1)));
  for (let i = 0; i < 4; i++) { const a = i * 90 * RAD, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a)), D = i % 2 ? X : Z, H = (i % 2 ? Z : X) - R + .04, n = Math.round(2 * H / 1.1), p = 2 * H / n, f = new Fab(), g = new Fab(); for (let k = 0; k < n; k++) { const t = -H + (k + .5) * p; metti(f, 'zolla' + (1 + (k * 2 + i) % 3), a, s * D + c * t, c * D - s * t, p / 1.1); } const b = a + 45 * RAD, e = (s + c) , q = (c - s); metti(g, 'zollaC', b, e * (X - R) + R * Math.sin(b), q * (Z - R) + R * Math.cos(b)); o.push([f.fine(), g.fine()]); }
  return o;
}
/** gradino sospeso davanti alla porta: dice da dove si esce anche quando la parete è abbassata */
export function gradino(z, ve, led) { const f = new Fab(), C = sagoma(.66, .30, .14, { n: 6, passo: .4 }), g = ve.guscio; f.faccia(C, 0, g, { d: -.03, piano: true, lu: .4 }); f.nastro(C, [[-.10, -.13], [-.03, -.125], [0, -.100], [0, -.082], [-.008, -.079], [-.008, -.051], [0, -.048], [0, -.03], [-.009, -.008], [-.03, 0]], [[ve.ombra, 0, .2, 0, .5], [ve.ombra, 0, .3, 0, .7, .9], [g, 0, .4], [ve.ombra, 0, 0, 0, .7], [led[1], 1, 0], [ve.ombra, 0, 0, 0, .7], [g, 0, .4], [g, 0, .4], [g, 0, .4]], { piano: true }); for (let i = 1; i < f.p.length; i += 4) { f.p[i] -= 320; f.p[i + 1] += z * 2000; } return f.fine(); }

/** cornice di una finestra di mezza misura hw × hh (origine al centro del vetro), con il filo di luce nella strombatura; n = 1 per gli angoli smussati */
export function cornice(hw, hh, r, n, ve, led) {
  const f = new Fab(), C = sagoma(hw, hh, r, { n, passo: .8 }), g = ve.guscio, s = ve.ombra, L = (x, y) => misto(led[0], led[1], Math.max(0, Math.min(1, .5 + y / hh * .55))), t = k => (x, y) => misto(g, L(x, y), k), w = [g, 0, .4];
  f.nastro(C, [[.235, 0], [.232, .012], [.222, .020], [.196, .020], [.188, .014], [.180, .020], [.172, .060], [.150, .092], [.118, .104], [.066, .104], [.040, .098], [.024, .084], [.020, .076], [.004, .066], [0, .058], [0, .006]], [w, w, w, [s, 0, .2, 0, .8], [s, 0, .2, 0, .8], w, w, w, w, w, [t(.18), .08, .4], [t(.4), .3, .2], [L, 1, 0], [t(.55), .45, .2], [t(.62), .42, .2, 0, 1, .7]]); return f.fine();
}
/** vetro: forma della finestra con coordinate da −1 a 1, per la veduta */
export function lastraVetro(hw, hh, r, n) { const C = sagoma(hw + .02, hh + .02, r, { n }), P = [0, 0, 0], N = [0, 0, 1], I = []; for (const [x, y] of C) { P.push(x, y, 0); N.push(x / hw, y / hh, 1); } for (let i = 1; i <= C.length; i++) I.push(0, i, i % C.length + 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); return g; }
