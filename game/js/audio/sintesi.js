// La bottega dei suoni: ogni timbro nasce da un calcolo, non c'è nessun file audio. Solo numeri: gira in un Worker, nella pagina e nei test.
export const TAU = Math.PI * 2; const { sin, cos, exp, abs, min, max, floor, sqrt, tan, tanh, atan2, PI } = Math;
export const hz = n => 440 * 2 ** ((n - 69) / 12);
export const caso = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gradino = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** curva a punti: [[t, v], …] con passaggi morbidi */
export const curva = P => t => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const [a, u] = P[i - 1], [b, v] = P[i], k = (t - a) / (b - a); return u + (v - u) * k * k * (3 - 2 * k); } return P.at(-1)[1]; };

// ---- mattoni ----------------------------------------------------------------------------------------------
/** filtro a due poli, applicato sul posto. tipo: lp hp bp pk */
export function filtra(x, sr, tipo, f, q = .707, db = 0) {
  const w = TAU * min(f, sr * .46) / sr, c = cos(w), a = sin(w) / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  if (tipo === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (tipo === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else if (tipo === 'bp') { b0 = a; b1 = 0; b2 = -a; } else { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
export const bianco = (N, r) => { const y = new Float32Array(N); for (let i = 0; i < N; i++) y[i] = r() * 2 - 1; return y; };
/** rumore in una banda che si sposta: f e v sono funzioni del tempo 0…1 */
export function soffio(dur, sr, r, f, q, v) { const N = floor(dur * sr), y = new Float32Array(N); let a = 0, b = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0, e = 0, de = 0; for (let i = 0; i < N; i++) { if (i % 24 === 0) { const t = i / N; g = tan(PI * min(.45, f(t) / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; const n = v(min(1, t + 24 / N)); if (!i) e = v(0); de = (n - e) / 24; } const x = r() * 2 - 1, w = x - b, p = a1 * a + a2 * w, l = b + a2 * a + a3 * w; a = 2 * p - a; b = 2 * l - b; y[i] = p * k * e; e += de; } return y; }
/** somma di risonanze che si spengono: modi = [[rapporto, forza, secondi], …] */
export function modale(f, dur, sr, modi, { att = .0012, colpo = 0, tono = 900, seme = 1 } = {}) {
  const N = floor(dur * sr), y = new Float32Array(N), A = max(1, floor(att * sr)); for (const [k, a, t] of modi) { const w = TAU * f * k / sr; if (w > 2.8) continue; const r = 10 ** (-3 / (t * sr)), c = 2 * r * cos(w), d = -r * r; let s1 = 0, s2 = -a * sin(w) / r; for (let i = 0; i < N; i++) { const s = c * s1 + d * s2; y[i] += s1; s2 = s1; s1 = s; } }
  for (let i = 0; i < A && i < N; i++) y[i] *= .5 - .5 * cos(PI * i / A); if (colpo) { const n = filtra(bianco(floor(.03 * sr), caso(seme)), sr, 'lp', tono, .8); for (let i = 0; i < n.length && i < N; i++) y[i] += n[i] * colpo * exp(-i / (sr * .0045)) * min(1, i / (sr * .0008)); } return y;
}
/** suono fischiato: altezza e forza sono funzioni del tempo 0…1 */
export function fischio(dur, sr, f, v, due = .12) { const N = floor(dur * sr), y = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { const t = i / N; p += TAU * f(t) / sr; y[i] = (sin(p) + due * sin(2 * p)) * v(t); } return y; }
/** bolla d'acqua: una nota che sale mentre si spegne */
export function bolla(y, sr, t0, f, dec, a, sale = 2.2) { const i0 = floor(t0 * sr), N = min(y.length - i0, floor(dec * 7 * sr)); let p = 0; for (let i = 0; i < N; i++) { const t = i / sr; p += TAU * f * (1 + sale * t / dec * .12) / sr; y[i0 + i] += sin(p) * a * exp(-t / dec) * min(1, t * 900); } return y; }
export const unisci = (y, x, t0, sr, g = 1) => { const i0 = floor(t0 * sr); for (let i = 0; i < x.length && i0 + i < y.length; i++) if (i0 + i >= 0) y[i0 + i] += x[i] * g; return y; };
/** toglie la componente continua, porta il picco al valore dato e sfuma gli estremi */
export function norma(y, picco = .8, coda = .012, sr = 24000) { let m = 0, s = 0; for (const v of y) s += v; s /= y.length; for (let i = 0; i < y.length; i++) { y[i] -= s; const v = abs(y[i]); if (v > m) m = v; } const g = m ? picco / m : 0, C = min(y.length >> 1, floor(coda * sr)); for (let i = 0; i < y.length; i++) y[i] *= g; for (let i = 0; i < C; i++) y[y.length - 1 - i] *= i / C; for (let i = 0; i < 12 && i < y.length; i++) y[i] *= i / 12; return y; }
/** stessa forza all'orecchio per tutte le note di uno strumento */
export function pari(y, sr, rms = .16, coda = .05) { const N = min(y.length, floor(.35 * sr)); let e = 0, m = 0; for (let i = 0; i < N; i++) e += y[i] * y[i]; const g = rms / (sqrt(e / N) || 1); for (let i = 0; i < y.length; i++) { y[i] *= g; const v = abs(y[i]); if (v > m) m = v; } if (m > .92) for (let i = 0; i < y.length; i++) y[i] *= .92 / m; const C = floor(coda * sr); for (let i = 0; i < C; i++) y[y.length - 1 - i] *= i / C; return y; }
/** rende ciclico un rumore: la coda si sovrappone alla testa */
export function anello(y, giro) { const X = y.length - giro, o = y.slice(0, giro); for (let i = 0; i < X; i++) { const k = i / X; o[i] = y[i] * sqrt(k) + y[giro + i] * sqrt(1 - k); } return o; }
/** una lunghezza d'onda disegnata a mano, da leggere in giro */
export function onda(P, r = caso(3), M = 2048) { const w = new Float32Array(M + 1); P.forEach((a, k) => { if (!a) return; const f = r() * TAU, n = k + 1; for (let i = 0; i <= M; i++) w[i] += a * sin(TAU * n * i / M + f); }); return w; }
const leggi = (w, p) => { const x = (p - floor(p)) * 2048, i = x | 0, k = x - i; return w[i] + (w[i + 1] - w[i]) * k; };

// ---- strumenti --------------------------------------------------------------------------------------------
/** corda pizzicata: un impulso gira in un anello che a ogni giro perde un po' di acuti.
 *  t0 = secondi di vita della nota, t3 = degli acuti (3 kHz), largo = morbidezza del polpastrello, pos = dove si pizzica */
function corda(f, dur, sr, { t0, t3, largo, pos, dito = .1, fili = [[0, 1, 1]], seme = 1 }) {
  const N = floor(dur * sr), y = new Float32Array(N), r = caso(seme), E = max(3, floor(largo * sr)), ex = new Float32Array(N); for (let i = 0; i < E; i++) ex[i] = .5 - .5 * cos(TAU * i / E); if (dito) { const n = filtra(bianco(floor(.012 * sr), r), sr, 'bp', 1500, .6); for (let i = 0; i < n.length; i++) ex[i] += n[i] * dito * exp(-i / (.0035 * sr)); }
  const pk = max(1, floor(pos * sr / f)); for (let i = N - 1; i >= pk; i--) ex[i] -= ex[i - pk];
  for (const [det, vita, amp] of fili) {
    const F = f * 2 ** (det / 1200), w = TAU * F / sr, w3 = TAU * min(3000, sr * .4) / sr, M = 10 ** (-3 / (t3 * F)), M2 = M * M, c3 = cos(w3), q = 1 - M2 * c3, g = (q - sqrt(max(0, q * q - (1 - M2) ** 2))) / (1 - M2 || 1e-9), mag = (1 - g) / sqrt(1 - 2 * g * cos(w) + g * g), rho = min(.99995, 10 ** (-3 / (t0 * vita * F)) / mag), rit = atan2(g * sin(w), 1 - g * cos(w)) / w; // ritardo del filtro alla nota
    const L = floor(sr / F - rit - .4), fr = sr / F - rit - L, a = sin((w - w * fr) / 2) / sin((w + w * fr) / 2), D = new Float32Array(L); let k = 0, z = 0, ax = 0, ay = 0; for (let i = 0; i < N; i++) { z = (1 - g) * D[k] + g * z; const l = z * rho, p = a * l + ax - a * ay; ax = l; ay = p; const v = ex[i] + p; D[k] = v; if (++k === L) k = 0; y[i] += v * amp; }
  } return y;
}
const cassa = (y, sr, P) => { for (const [f, q, db] of P) filtra(y, sr, 'pk', f, q, db); return y; };
const mescola = (a, b, k) => a + (b - a) * k;
/** da, a = estensione in note MIDI · ogni = quante note copre un campione · regge = nota tenuta (si spegne quando finisce) · giro = campione ciclico */
export const STRUMENTI = {
  chitarra: { da: 40, a: 80, ogni: 4, sr: 24000, fa(n, sr) { const f = hz(n), k = (n - 40) / 40; return pari(filtra(cassa(corda(f, mescola(2.4, 1.3, k), sr, { t0: mescola(4.2, 1.5, k), t3: mescola(.42, .24, k), largo: mescola(.0016, .0008, k), pos: .17, dito: .10, fili: [[-.9, 1, .62], [1.1, .45, .38]], seme: n }), sr, [[104, 2.2, 5], [212, 2.4, 4], [430, 2, 1.5], [2600, .8, -3]]), sr, 'lp', 6200, .6), sr, .15); } },
  basso: { da: 28, a: 55, ogni: 4, sr: 16000, fa(n, sr) { const f = hz(n), k = (n - 28) / 27; return pari(filtra(cassa(corda(f, 1.5, sr, { t0: mescola(2.2, 1.5, k), t3: .11, largo: mescola(.0062, .0034, k), pos: .22, dito: .05, seme: n }), sr, [[88, 1.6, 3], [170, 1.8, 3.5], [700, 1, -4]]), sr, 'lp', 1500, .6), sr, .22); } },
  marimba: { da: 52, a: 88, ogni: 4, sr: 24000, fa(n, sr) { const f = hz(n), k = (n - 52) / 36, t = mescola(1.25, .42, k); return pari(modale(f, min(1.2, t * 1.05), sr, [[1, 1, t], [3.98, .17, t * .28], [10.4, .05, t * .10]], { colpo: .30, tono: mescola(700, 1500, k), seme: n, att: .0014 }), sr, .15); } },
  kalimba: { da: 55, a: 88, ogni: 4, sr: 24000, fa(n, sr) { const f = hz(n), k = (n - 55) / 33, t = mescola(1.9, .95, k); return pari(modale(f, min(1.7, t), sr, [[1, 1, t], [1.004, .25, t * .8], [2.01, .05, t * .4], [6.1, .11, .12], [16.3, .03, .05]], { colpo: .22, tono: 2400, seme: n, att: .0009 }), sr, .14); } },
  vibrafono: { da: 53, a: 86, ogni: 4, sr: 24000, fa(n, sr) { const f = hz(n), k = (n - 53) / 33, t = mescola(4.2, 2.4, k), y = modale(f, 2.6, sr, [[1, 1, t], [3.99, .13, t * .45], [9.8, .03, .25]], { colpo: .10, tono: 1300, seme: n, att: .002 }); for (let i = 0; i < y.length; i++) y[i] *= 1 - .20 * (.5 - .5 * cos(TAU * 4.6 * i / sr)); return pari(y, sr, .15, .25); } },
  carillon: { da: 67, a: 100, ogni: 4, sr: 32000, fa(n, sr) { const f = hz(n), k = (n - 67) / 33, t = mescola(1.8, .9, k); return pari(modale(f, 1.5, sr, [[1, 1, t], [1.0018, .3, t * .9], [2.76, .16, t * .32], [5.40, .07, t * .14], [8.93, .025, .05]], { colpo: .07, tono: 5200, seme: n, att: .0007 }), sr, .13); } },
  piano: { da: 41, a: 81, ogni: 5, sr: 24000, fa(n, sr) { // piano elettrico: una sinusoide che ne piega un'altra
    const f = hz(n), k = (n - 41) / 40, N = floor(2.5 * sr), y = new Float32Array(N), w = TAU * f / sr, i0 = mescola(1.9, .55, k), t1 = mescola(1.5, .7, k), t2 = mescola(3.4, 1.9, k), rt = min(14, floor(7600 / f)); for (let i = 0; i < N; i++) { const t = i / sr, p = w * i, e = .58 * exp(-t / t1) + .42 * exp(-t / t2); y[i] = (sin(p + (i0 * exp(-t / .28) + .28) * exp(-t / 2.2) * sin(p)) + .13 * sin(2 * p) * exp(-t / .8) + (rt > 3 ? .055 * sin(rt * p) * exp(-t / .045) : 0)) * e * min(1, t / .0025); } for (let i = 0; i < N; i++) y[i] = tanh(y[i] * 1.25) + .06 * y[i] * y[i]; return pari(filtra(y, sr, 'hp', 45), sr, .15, .3); } },
  flauto: { da: 60, a: 91, ogni: 4, sr: 24000, regge: .09, fa(n, sr) {
    const f = hz(n), k = (n - 60) / 31, N = floor(2.7 * sr), y = new Float32Array(N), r = caso(n), fi = [0, 1.1, 2.3, .4, 1.9]; let p = 0; const A = [1, mescola(.34, .14, k), mescola(.13, .05, k), .035, .012]; for (let i = 0; i < N; i++) { const t = i / sr, vb = gradino(.28, .85, t), a = gradino(0, .055, t); p += TAU * f * (1 - .012 * exp(-t / .035) + vb * .0052 * sin(TAU * 5.0 * t)) / sr; let v = 0; for (let h = 0; h < 5; h++) v += A[h] * sin((h + 1) * p + fi[h]) * (h ? a : 1); y[i] = v * a * (1 + vb * .09 * sin(TAU * 5.0 * t - .7)); }
    const s = filtra(filtra(bianco(N, r), sr, 'bp', min(5200, f * 2.4), .8), sr, 'hp', 500); for (let i = 0; i < N; i++) { const t = i / sr; y[i] += s[i] * (.045 + .30 * exp(-t / .03)) * min(1, t / .008); } return pari(filtra(y, sr, 'lp', 5200, .6), sr, .15, .1); } },
  fisarmonica: { da: 55, a: 84, ogni: 5, sr: 24000, regge: .11, fa(n, sr) { // due voci appena scordate, come nelle vecchie musette
    const f = hz(n), N = floor(2.8 * sr), y = new Float32Array(N), P = []; for (let h = 1; h * f < 6500 && h < 22; h++) P.push(h ** -1.25 * (1 + 1.1 * exp(-(((h * f - 1150) / 520) ** 2)) + .5 * exp(-(((h * f - 2500) / 700) ** 2))) * (h === 2 ? .8 : 1)); const w = onda(P, caso(n)); let a = 0, b = .37; const d = 2 ** (4.5 / 1200); for (let i = 0; i < N; i++) { const t = i / sr; a += f * d / sr; b += f / d / sr; y[i] = (leggi(w, a) + .85 * leggi(w, b)) * gradino(0, .075, t) * (1 + .05 * sin(TAU * .9 * t)); } return pari(filtra(filtra(y, sr, 'lp', 3000, .6), sr, 'hp', 160), sr, .14, .1); } },
  archi: { da: 48, a: 79, ogni: 6, sr: 16000, regge: .55, giro: 4, sale: .5, fa(n, sr) { // tappeto: ogni voce fa un numero intero di giri in quattro secondi, così il ciclo non si sente
    const T = 4, N = T * sr, y = new Float32Array(N), f = hz(n), P = []; for (let h = 1; h * f < 3600 && h < 16; h++) P.push(h ** -1.35); const r = caso(n * 7), w = onda(P, r), q = x => Math.round(x * T) / T; for (const [d, g] of [[-8, .7], [-3, 1], [2.5, 1], [7, .7]]) { const F = q(f * 2 ** (d / 1200)), l = q(.25 + r() * .6), fi = r() * TAU, p0 = r(); for (let i = 0; i < N; i++) { const t = i / sr; y[i] += leggi(w, p0 + F * t) * g * (1 + .22 * sin(TAU * l * t + fi)); } } let e = 0; for (const v of y) e += v * v; const g = .15 / sqrt(e / N); for (let i = 0; i < N; i++) y[i] *= g; return y; } },
  vetro: { da: 60, a: 91, ogni: 6, sr: 24000, regge: .6, giro: 4, sale: .7, fa(n, sr) { // aurora: vetro strofinato
    const T = 4, N = T * sr, y = new Float32Array(N), f = hz(n), r = caso(n * 11), q = x => Math.round(x * T) / T; for (const [k, a] of [[1, 1], [1.003, .7], [2, .28], [2.004, .2], [3.0, .10], [4.01, .05]]) { const F = q(f * k), l = q(.25 + r() * .9), m = r() * TAU, p = r() * TAU; if (F > sr * .4) continue; for (let i = 0; i < N; i++) { const t = i / sr; y[i] += a * sin(TAU * F * t + p) * (.62 + .38 * sin(TAU * l * t + m)); } } let e = 0; for (const v of y) e += v * v; const g = .13 / sqrt(e / N); for (let i = 0; i < N; i++) y[i] *= g; return y; } },
};
/** tutte le note di uno strumento: [[nota, campioni], …] */
export function cuoci(id) { const s = STRUMENTI[id], o = []; for (let n = s.da; n <= s.a; n += s.ogni) o.push([n, s.fa(n, s.sr)]); return o; }

// ---- batteria leggera ---------------------------------------------------------------------------------------
const B = 24000;
export const BATTERIA = {
  cassa: () => { const N = floor(.26 * B), y = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { const t = i / B; p += TAU * (47 + 62 * exp(-t / .022)) / B; y[i] = sin(p) * exp(-t / .075) * min(1, t / .002); } return norma(unisci(y, filtra(bianco(floor(.01 * B), caso(2)), B, 'lp', 1400), 0, B, .12), .85, .03, B); },
  spazzola: i => { const r = caso(20 + i), d = .19 + i * .02; return norma(filtra(filtra(soffio(d, B, r, t => 2600 - 900 * t, .7, t => gradino(0, .06, t) * exp(-t * 4.6)), B, 'hp', 420), B, 'pk', 240, 1, 5), .55, .03, B); },
  legnetto: i => norma(modale([1720, 1810][i % 2], .09, B, [[1, 1, .055], [1.47, .5, .04], [2.6, .25, .02]], { colpo: .5, tono: 5000, seme: 31 + i, att: .0004 }), .55, .01, B),
  uovo: i => norma(filtra(soffio(.085, B, caso(40 + i), () => 6400, .8, t => gradino(0, .25 + .1 * (i % 2), t) * (1 - gradino(.35, 1, t))), B, 'hp', 3600), .40, .01, B),
  tocco: i => { const N = floor(.24 * B), y = new Float32Array(N), f0 = [196, 262][i % 2]; let p = 0; for (let k = 0; k < N; k++) { const t = k / B; p += TAU * f0 * (1 + .22 * exp(-t / .014)) / B; y[k] = (sin(p) + .25 * sin(p * 1.51) * exp(-t / .03)) * exp(-t / .065) * min(1, t / .0012); } return norma(unisci(y, filtra(bianco(floor(.012 * B), caso(50 + i)), B, 'bp', 1800, .8), 0, B, .3), .7, .02, B); },
  mani: i => { const r = caso(60 + i), y = new Float32Array(floor(.2 * B)); for (const [t, g] of [[0, .5], [.011, .7], [.021, 1]]) unisci(y, soffio(.13, B, r, () => 1500 + 120 * i, 1.1, x => exp(-x * 7)), t, B, g); return norma(filtra(y, B, 'hp', 600), .6, .03, B); },
  schiocco: i => norma(filtra(unisci(soffio(.10, B, caso(70 + i), () => 2100, 1.6, x => exp(-x * 9)), modale(1250, .08, B, [[1, 1, .03], [2.1, .5, .02]]), 0, B, .4), B, 'hp', 700), .5, .02, B),
  triangolo: () => norma(modale(2489, 1.1, B, [[1, .6, .9], [1.71, 1, 1.0], [2.62, .5, .6], [3.4, .25, .4]], { att: .0006 }), .32, .1, B),
};
export const BATT_SR = B;
