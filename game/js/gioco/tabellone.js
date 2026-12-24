// Il tabellone della piazza: l'andamento del Rift disegnato grande, leggibile anche da lontano. Si aggiorna ogni due secondi.
import { Schermo } from '../motore/schermo.js';
import { trend, PHASE, SERIE, CYCLE } from '../world/trend.js';
import { fmtTime } from '../core/util.js';
const SPO = .105, L = 760, A = 480, SP = CYCLE * 1.5, SF = CYCLE * .6;
export class Tabellone {
  constructor(V, id = 'bacheca') { const o = V.W.posti[id], a = o.r * Math.PI / 180; this.o = o; this.x = o.p[0]; this.z = o.p[2]; this.s = new Schermo(V.R, 1.9, 1.2, L, A).metti(o.p[0] + Math.sin(a) * SPO, o.p[1] + 1.62, o.p[2] + Math.cos(a) * SPO, a); this.t = 0; this.i = V.W.gruppi.find(G => G.n === 'bacheca')?.M.find(i => Math.hypot(i.p.x - this.x, i.p.z - this.z) < .5); Promise.all(['400 40px "Yeseva One"', '700 40px "Alegreya Sans"'].map(f => document.fonts?.load(f))).then(() => { this.t = 0; }).catch(() => { }); }
  passo(dt, V) { const p = V.R.cam.position, d = Math.hypot(p.x - this.x, p.z - this.z); this.s.mesh.visible = d < 60; this.s.velo(this.i?.v || 0); if ((this.t -= dt) > 0 || d > 34 && this.gia) return; this.t = 2; this.gia = 1; this.disegna(this.s.g); this.s.aggiorna(); }
  disegna(g) {
    const sim = trend.source === 'sim', ph = trend.phase, F = (s, p = 400) => { g.font = p === 400 ? `400 ${s}px "Yeseva One", Georgia, serif` : `700 ${s}px "Alegreya Sans", sans-serif`; }; g.fillStyle = '#1b1238'; g.fillRect(0, 0, L, A); g.strokeStyle = '#d6ad5f'; g.lineWidth = 5; g.strokeRect(9, 9, L - 18, A - 18); g.lineWidth = 2; g.strokeRect(17, 17, L - 34, A - 34); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    F(86); g.fillStyle = '#f7e3ae'; g.fillText(sim ? PHASE[ph.id].nome : 'Ultima lettura', 36, 98); F(38, 500); g.fillStyle = '#d3c8f2'; g.fillText(sim ? PHASE[ph.next].nome.toLowerCase() + ' fra ' + fmtTime(ph.left) : 'dati veri del 16 dicembre', 38, 150);
    // freccia: l'acqua sale, scende o sta ferma
    const su = ph.id === 'risalita' ? 1 : ph.id === 'riflusso' ? -1 : 0; g.save(); g.translate(676, 80); g.fillStyle = '#0fa8b0'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (su) { g.scale(1, -su); g.moveTo(0, -24); g.lineTo(0, 24); g.moveTo(-20, 6); g.lineTo(0, 26); g.lineTo(20, 6); } else { g.moveTo(-26, -10); g.quadraticCurveTo(-13, -24, 0, -10); g.quadraticCurveTo(13, 4, 26, -10); g.moveTo(-26, 14); g.quadraticCurveTo(-13, 0, 0, 14); g.quadraticCurveTo(13, 28, 26, 14); } g.stroke(); g.restore();
    // livello del lago: storia e previsione tratteggiata
    const x0 = 30, x1 = L - 30, y0 = 182, y1 = 356; g.fillStyle = '#2b1f55'; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 20); g.fill(); g.save(); g.clip();
    if (sim) {
      const H = trend.history(64, SP), P = trend.forecast(28, SF), xn = x0 + (x1 - x0) * SP / (SP + SF), y = v => y1 - 12 - (y1 - y0 - 36) * Math.min(1, v / 52000), tr = (D, a, b) => { g.beginPath(); D.forEach((d, i) => g[i ? 'lineTo' : 'moveTo'](a + (b - a) * i / (D.length - 1), y(d.liquidity))); };
      tr(H, x0, xn); g.lineTo(xn, y1); g.lineTo(x0, y1); g.closePath(); g.fillStyle = 'rgba(22,190,200,.42)'; g.fill(); tr(H, x0, xn); g.strokeStyle = '#39e0e6'; g.lineWidth = 8; g.lineJoin = 'round'; g.stroke(); g.setLineDash([14, 14]); tr(P, xn, x1); g.lineWidth = 6; g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.fillRect(xn - 2, y0, 4, y1 - y0); g.beginPath(); g.arc(xn, y(H.at(-1).liquidity), 11, 0, 7); g.fill();
    } else { g.fillStyle = 'rgba(22,190,200,.42)'; const v = Math.min(1, trend.raw.liquidity / 52000); g.fillRect(x0, y1 - 12 - (y1 - y0 - 36) * v, x1 - x0, 400); } g.restore();
    const W = (L - 60 - 36) / 4; SERIE.forEach((s, i) => { const x = 30 + i * (W + 12); g.fillStyle = '#2b1f55'; g.beginPath(); g.roundRect(x, 372, W, 88, 18); g.fill(); g.fillStyle = s.c; g.beginPath(); g.arc(x + 24, 398, 10, 0, 7); g.fill(); F(24, 500); g.fillStyle = '#d3c8f2'; g.fillText(s.n, x + 42, 407); F(38); g.fillStyle = '#fff'; g.fillText(s.f(trend.raw[s.k]), x + 16, 447, W - 28); });
  }
}
