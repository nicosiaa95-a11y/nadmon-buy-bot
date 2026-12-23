// Ritratti: il gatto vero disegnato in piccolo, uno per fotogramma, per le caselle del guardaroba e per i dialoghi.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { mettiOra } from './ora.js';
import { Gatto } from './gatto.js';
import { encode } from '../data/wardrobe.js';
const RAD = Math.PI / 180, Q = 900; // sta lassù, fuori dalle ombre del villaggio
// vista: [altezza del punto guardato, distanza, giro, inclinazione]
const VISTE = { viso: [.93, 3.3, 20, 3], tutto: [.66, 5.0, 24, 8], coda: [.42, 3.2, 212, 12], schiena: [.62, 4.2, 200, 8], busto: [.52, 3.4, 18, 6], piedi: [.20, 2.5, 26, 14], testa: [1.05, 3.5, 22, 4], v_testa: [1.06, 3.05, 22, 4], v_viso: [.84, 2.55, 20, 3], v_collo: [.62, 2.25, 18, 6], v_corpo: [.47, 2.55, 18, 6], v_schiena: [.58, 3.0, 200, 8], v_piedi: [.20, 1.95, 28, 14], v_tutto: [.74, 4.35, 24, 8] };
export class Ritratti {
  constructor(R, S, n = 160) {
    this.R = R; this.n = n; this.sc = new T.Scene(); this.sc.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(24, 1, .2, 40); this.rt = new T.WebGLRenderTarget(n, n, { samples: 4, depthBuffer: true, type: T.UnsignedByteType, generateMipmaps: false }); this.buf = new Uint8Array(n * n * 4); this.coda = []; this.fatti = new Map(); this.S = S; this.g = null;
  }
  /** tela che si riempie appena il ritratto è pronto; fondo = colore della casella */
  chiedi(look, vista = 'viso', fondo = 0xe9e0fb) { const k = encode(look) + vista + fondo, c = document.createElement('canvas'); c.width = c.height = this.n; const f = this.fatti.get(k); if (f) c.getContext('2d').putImageData(f, 0, 0); else this.coda.push({ k, look, vista, fondo, c }); return c; }
  /** dimentica le richieste di caselle non più a schermo */
  passo() { let o; while ((o = this.coda.shift()) && o.vivo && !o.c.isConnected); if (!o) return; if (!o.c.isConnected && !o.vivo) { o.vivo = 1; this.coda.push(o); return; } const f = this.fatti.get(o.k) || this._fai(o); this.fatti.set(o.k, f); if (this.fatti.size > 160) this.fatti.delete(this.fatti.keys().next().value); o.c.getContext('2d').putImageData(f, 0, 0); }
  _fai({ look, vista, fondo }) {
    const r = this.R.r, C = this.cam, n = this.n, finto = { metti: m => (this.sc.add(m), m), togli: m => m.removeFromParent() }; if (!this.g) { this.g = new Gatto(finto, this.S, look, { seme: 1.7, om: false }); this.g.occhi.t = this.g.occhi.tg = 1e9; } const g = this.g; g.mesh.visible = false; g.vesti(look); g.lod(0); g.pos.set(0, Q, 0); g.umore = 'calmo'; for (let i = 0; i < 6; i++) g.passo(.1, {}); g.mesh.visible = true;
    const [h, d, a, b] = VISTE[vista] || VISTE.viso, e = Math.cos(b * RAD) * d; C.position.set(Math.sin(a * RAD) * e, Q + h + Math.sin(b * RAD) * d, Math.cos(a * RAD) * e); C.lookAt(0, Q + h, 0); C.updateMatrixWorld();
    const cu = U.uCur.value.clone(), ca = U.uCam.value.clone(), sp = U.uSpec.value.x, ne = U.uNeb.value.clone(); mettiOra(10); U.uSole.value.set(.45, .55, .7).normalize(); U.uCur.value.set(0, 0, 0, 0); U.uCam.value.copy(C.position); U.uSpec.value.x = 0; U.uNeb.value.set(500, 900, 0, 0);
    r.setRenderTarget(this.rt); r.setClearColor(new T.Color().setRGB((fondo >> 16 & 255) / 255, (fondo >> 8 & 255) / 255, (fondo & 255) / 255, 'srgb-linear'), 1); r.clear(true, true, false); r.render(this.sc, C); r.readRenderTargetPixels(this.rt, 0, 0, n, n, this.buf); r.setRenderTarget(null); g.mesh.visible = false; U.uCur.value.copy(cu); U.uCam.value.copy(ca); U.uSpec.value.x = sp; U.uNeb.value.copy(ne);
    const o = new ImageData(n, n), B = this.buf, D = o.data; for (let y = 0; y < n; y++) D.set(B.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); for (let i = 3; i < D.length; i += 4) D[i] = 255; return o;
  }
}
