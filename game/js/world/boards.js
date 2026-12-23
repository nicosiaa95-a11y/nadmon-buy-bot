// Tabelloni dell'andamento nel mondo e disegno dei grafici. Quattro grafici piccoli, ognuno con la propria scala: mai due scale nello stesso.
import * as T from '../../vendor/three.js';
import { U, GLSL, propMat, inkMat, halos } from '../core/gfx.js';
import { Builder, MAT } from '../core/builder.js';
import { clamp, fmtTime } from '../core/util.js';
import { trend, PHASE, ARC } from './trend.js';
const liq = l => 3000 + (l - .6) / 7.9 * 47000;
// Colori verificati (contrasto e daltonismo) sul fondo #120d2c
export const SERIE = [
  { id: 'liquidity', nome: 'Liquidità', cosa: 'livello del lago', col: '#0fa8b0', max: 55000, ticks: [0, 25000, 50000], fmt: v => '$' + (v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + 'k', soglie: [[liq(2.1), 'Fondale', 'sotto', 'porta'], [liq(7.5), 'Grotta', 'sopra', 'grotta']] },
  { id: 'volume', nome: 'Volume 24h', cosa: 'aurore', col: '#c44fe6', log: 1, min: 200, max: 60000, ticks: [1000, 10000], fmt: v => v >= 1000 ? '$' + (v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + 'k' : '$' + Math.round(v), soglie: [[1000 * 10 ** ((.54 - .36) / .32), 'Ponte', 'sopra', 'aurora']] },
  { id: 'holders', nome: 'Chi tiene NCAT', cosa: 'esploratori', col: '#c98a1a', max: 32, ticks: [0, 15, 30], fmt: v => String(Math.round(v)), soglie: [] },
  { id: 'top', nome: 'Primi 10', cosa: 'pianeta e gravità', col: '#6f86ff', max: 80, ticks: [0, 40, 80], fmt: v => Math.round(v) + '%', soglie: [[43.5, 'Leggeri', 'sopra', 'luna']] },
];
export const yOf = (s, v) => s.log ? clamp(Math.log(Math.max(v, s.min) / s.min) / Math.log(s.max / s.min)) : clamp((v - (s.min || 0)) / (s.max - (s.min || 0)));
export const fonte = () => trend.source === 'arc' ? 'ULTIMA LETTURA · 16 DIC 2026' : trend.source === 'live' ? 'DATI DAL SITO' : 'SIMULAZIONE';
const F = (w, s, i = '') => `${i} ${w} ${s}px "Exo 2","Trebuchet MS",sans-serif`;
export function drawBoard(c) { // 640×400
  const x = c.getContext('2d'), W = c.width, H = c.height, d = trend.raw, p = trend.phase, P = PHASE[p.id]; if (!d) return; x.fillStyle = '#120d2c'; x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#f1ebff'; x.font = F(900, 54, 'italic'); x.fillText(trend.source === 'sim' ? P.nome.toUpperCase() : 'IL RIFT', 22, 58); x.font = F(700, 22); x.fillStyle = '#c9bdf0'; x.textAlign = 'right'; x.fillText(fonte(), W - 22, 34); if (p.left != null) { x.fillStyle = '#ffc857'; x.font = F(800, 26, 'italic'); x.fillText(PHASE[p.next].nome + ' fra ' + fmtTime(p.left), W - 22, 64); }
  const hist = trend.source === 'arc' ? [] : trend.history(40), gw = (W - 22 * 3) / 2, gh = 148;
  SERIE.forEach((s, i) => { const X = 22 + (i % 2) * (gw + 22), Y = 84 + (i >> 1) * (gh + 10); x.fillStyle = '#1b1440'; x.fillRect(X, Y, gw, gh); x.textAlign = 'left'; x.fillStyle = s.col; x.fillRect(X, Y, 7, gh); x.fillStyle = '#c9bdf0'; x.font = F(700, 20); x.fillText(s.nome, X + 20, Y + 27); x.fillStyle = '#ffffff'; x.font = F(800, 38, 'italic'); x.fillText(s.fmt(s.id === 'top' && trend.source === 'arc' ? d.top * 100 : d[s.id]), X + 20, Y + 64);
    const gx = X + 20, gy = Y + 76, w = gw - 40, h = gh - 90; x.strokeStyle = '#3a2f6b'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(gx, gy + h); x.lineTo(gx + w, gy + h); x.stroke(); for (const [v] of s.soglie) { const y = gy + h * (1 - yOf(s, v)); x.strokeStyle = '#c9bdf0'; x.lineWidth = 1.5; x.setLineDash([7, 5]); x.beginPath(); x.moveTo(gx, y); x.lineTo(gx + w, y); x.stroke(); x.setLineDash([]); }
    if (hist.length > 1) { x.strokeStyle = s.col; x.lineWidth = 4; x.lineJoin = x.lineCap = 'round'; x.beginPath(); hist.forEach((q, k) => { const a = gx + w * k / (hist.length - 1), b = gy + h * (1 - yOf(s, q[s.id])); k ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); const b = gy + h * (1 - yOf(s, hist.at(-1)[s.id])); x.fillStyle = '#1b1440'; x.beginPath(); x.arc(gx + w, b, 9, 0, 7); x.fill(); x.fillStyle = s.col; x.beginPath(); x.arc(gx + w, b, 6.5, 0, 7); x.fill(); } });
}
export const boardCanvas = () => { const c = document.createElement('canvas'); c.width = 640; c.height = 400; return c; };
export const screenMat = tex => new T.ShaderMaterial({ uniforms: { ...U, t: { value: tex }, uG: { value: 1 } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: GLSL + 'varying vec2 u;varying vec3 w;uniform sampler2D t;uniform float uG;void main(){vec3 c=texture2D(t,u).rgb;c=pow(c,vec3(1.))*uG*1.25;c=fogged(c,w);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
export const BOARDS = [{ x: -1.6, z: 57.2, yaw: 1.35, nome: 'Approdo' }, { x: -53.6, z: 17.4, yaw: 2.35, nome: 'Piazza' }, { x: -48.6, z: -41.4, yaw: 1.1, nome: 'Osservatorio' }];
export class Boards {
  constructor(scene, phys) { // lo stesso schermo su tre strutture: si ridisegna una volta al secondo
    this.c = boardCanvas(); this.tex = new T.CanvasTexture(this.c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.minFilter = T.LinearFilter; this.tex.generateMipmaps = false; this.mat = screenMat(this.tex); this.t = 0; const b = new Builder(), hs = [], g = new T.PlaneGeometry(4.4, 2.75);
    for (const B of BOARDS) { const y = phys.height(B.x, B.z); B.y = y; b.push(B.x, y, B.z, B.yaw); b.box(4.9, 3.25, .3, { y: 3.1, z: -.18, c: 0x312e5c, mat: 1, bev: .14 }); b.box(4.62, 2.96, .06, { y: 3.1, z: -.01, c: 0x1d2c78 }); for (const s of [-1, 1]) { b.box(.3, 3.1, .3, { x: s * 1.7, y: 1.1, z: -.2, c: 0x5a5890, mat: 1, bev: .08 }); b.box(.8, .3, .9, { x: s * 1.7, y: .1, z: -.2, c: 0x312e5c, mat: 1 }); b.cone(.24, .5, { x: s * 2.1, y: 4.95, z: -.18, sz: .5, rz: -s * .16, c: 0xe6b96c, mat: 1, seg: 4 }); } b.box(4.7, .07, .05, { y: 4.68, z: .02, c: 0x39dcff, mat: MAT.LIGHT, glow: 1.5, ol: false }); b.box(4.7, .07, .05, { y: 1.52, z: .02, c: 0xd84bff, mat: MAT.LIGHT, glow: 1.5, ol: false }); b.pop();
      const m = new T.Mesh(g, this.mat); m.position.set(B.x + Math.sin(B.yaw) * .04, y + 3.1, B.z + Math.cos(B.yaw) * .04); m.rotation.y = B.yaw; scene.add(m); phys.add({ x: B.x, z: B.z, hx: 2.5, hz: .35, yaw: B.yaw, y0: y - 1, y1: y + 4.8 }); hs.push({ x: B.x + Math.sin(B.yaw) * 1.2, y: y + 2.6, z: B.z + Math.cos(B.yaw) * 1.2, s: 7, c: 0x2a2a90 }); }
    const G = b.build(); scene.add(new T.Mesh(G, propMat), new T.Mesh(G, inkMat)); scene.add(halos(hs));
  }
  update(dt, P) { this.t -= dt; if (this.t > 0) return; if (P && BOARDS.every(b => Math.hypot(b.x - P.x, b.z - P.z) > 60)) return; this.t = 1; drawBoard(this.c); this.tex.needsUpdate = true; }
}
