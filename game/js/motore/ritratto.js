// Ritratti: la persona vera disegnata in piccolo, una per fotogramma, per le caselle dell'editor e per i dialoghi.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { mettiOra } from './ora.js';
import { Persona } from './persona.js';
import { codice } from '../data/aspetto.js';
const RAD = Math.PI / 180, Q = 900; // sta lassù, fuori dalle ombre del villaggio
// vista: [altezza del punto guardato, distanza, giro, inclinazione, di lato]
const VISTE = { viso: [1.04, 2.14, 19, 2], occhi: [.985, .86, 9, 0], bocca: [.885, .78, 13, 1], testa: [1.10, 2.65, 26, 6], nuca: [1.05, 2.7, 206, 6], orecchio: [.97, 1.15, 74, 2], collo: [.76, 1.75, 14, 4], busto: [.60, 2.25, 18, 6], mani: [.50, 1.25, 38, 6, .28], gambe: [.31, 1.95, 20, 8], piedi: [.12, 1.4, 32, 18], posa: [.72, 3.85, 20, 6], terra: [.50, 2.95, 26, 9], schiena: [.66, 2.9, 206, 8], petto: [.60, 1.60, 12, 4], dorso: [.60, 1.65, 194, 4], tutto: [.71, 4.0, 22, 7] };
export class Ritratti {
  constructor(R, S, n = 160) {
    this.R = R; this.n = n; this.sc = new T.Scene(); this.sc.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(24, 1, .2, 40); this.lastre = {}; this.coda = []; this.fatti = new Map(); this.S = S; this.g = null;
  }
  /** tela che si riempie appena il ritratto è pronto; fondo = colore della casella, n = lato in punti, umore = la faccia che fa, posa = [gesto, a che punto, seduto], c = tela da ridipingere (tiene la vecchia immagine finché la nuova non è pronta) */
  chiedi(look, vista = 'viso', fondo = 0x45327c, { n = this.n, umore = 'calmo', posa = null, c } = {}) { const k = codice(look) + vista + fondo + (n !== this.n ? '@' + n : '') + (umore !== 'calmo' ? umore : '') + (posa ? posa.join() : ''); if (c) this.coda = this.coda.filter(o => o.c !== c); else { c = document.createElement('canvas'); c.width = c.height = n; } const f = this.fatti.get(k); if (f) c.getContext('2d').putImageData(f, 0, 0); else this.coda.push({ k, look, vista, fondo, c, n, umore, posa }); return c; }
  _lastra(n) { return this.lastre[n] ||= { rt: new T.WebGLRenderTarget(n, n, { samples: 4, depthBuffer: true, type: T.UnsignedByteType, generateMipmaps: false }), buf: new Uint8Array(n * n * 4) }; }
  pronto(look, vista, fondo) { return this.fatti.has(codice(look) + vista + fondo); }
  /** lascia perdere le tele di una griglia che non c'è più */
  scorda(C) { this.coda = this.coda.filter(o => !C.includes(o.c)); }
  /** uno per fotogramma; le caselle non più a schermo si saltano */
  passo() { let o; while ((o = this.coda.shift()) && o.vivo && !o.c.isConnected); if (!o) return; if (!o.c.isConnected && !o.vivo) { o.vivo = 1; this.coda.push(o); return; } const f = this.fatti.get(o.k) || this._fai(o); this.fatti.set(o.k, f); if (this.fatti.size > 160) this.fatti.delete(this.fatti.keys().next().value); o.c.getContext('2d').putImageData(f, 0, 0); }
  _fai({ look, vista, fondo, n, umore, posa }) {
    const { rt, buf } = this._lastra(n), r = this.R.r, C = this.cam, finto = { metti: m => (this.sc.add(m), m), togli: m => m.removeFromParent() }; if (!this.g) { this.g = new Persona(finto, this.S, look, { seme: 1.7, om: false }); this.g.occhi.t = this.g.occhi.tg = 1e9; } const g = this.g; g.mesh.visible = false; g.vesti(look); g.lod(1); g.scala = 1; g.pos.set(0, Q, 0); g.umore = umore; g.fai(posa?.[0] || null, 1e4); g.emoT = posa?.[1] || 0; for (let i = 0; i < (posa ? 12 : 6); i++) g.passo(posa ? .05 : .1, { siede: posa?.[2] || 0 }); g.mesh.visible = true;
    const [h, d, a, b, x = 0] = VISTE[vista] || VISTE.viso, e = Math.cos(b * RAD) * d; C.position.set(x + Math.sin(a * RAD) * e, Q + h + Math.sin(b * RAD) * d, Math.cos(a * RAD) * e); C.lookAt(x, Q + h, 0); C.updateMatrixWorld();
    const cu = U.uCur.value.clone(), ca = U.uCam.value.clone(), sp = U.uSpec.value.x, ne = U.uNeb.value.clone(); mettiOra(10); U.uSole.value.set(.45, .55, .7).normalize(); U.uCur.value.set(0, 0, 0, 0); U.uCam.value.copy(C.position); U.uSpec.value.x = 0; U.uNeb.value.set(500, 900, 0, 0);
    r.setRenderTarget(rt); r.setClearColor(new T.Color().setRGB((fondo >> 16 & 255) / 255, (fondo >> 8 & 255) / 255, (fondo & 255) / 255, 'srgb-linear'), 1); r.clear(true, true, false); r.render(this.sc, C); r.readRenderTargetPixels(rt, 0, 0, n, n, buf); r.setRenderTarget(null); g.mesh.visible = false; U.uCur.value.copy(cu); U.uCam.value.copy(ca); U.uSpec.value.x = sp; U.uNeb.value.copy(ne);
    const o = new ImageData(n, n), B = buf, D = o.data; for (let y = 0; y < n; y++) D.set(B.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); for (let i = 3; i < D.length; i += 4) D[i] = 255; return o;
  }
}
