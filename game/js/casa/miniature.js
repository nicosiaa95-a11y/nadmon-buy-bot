// I mobili in piccolo per il catalogo, e i modelli di casa in vetrina: uno per fotogramma, con la stessa luce dei ritratti.
import * as T from '../../vendor/three.js';
import { U } from '../motore/base.js';
import { mettiOra } from '../motore/ora.js';
import { materia } from '../motore/materia.js';
import { tingi } from '../motore/pacco.js';
import { MOBILI } from '../data/furniture.js';
import { TINTE } from '../data/wardrobe.js';
import { colori } from './stanza.js';
const RAD = Math.PI / 180, Q = 900, FOV = 24;
export class Miniature {
  constructor(R, pk, n = 160) { this.R = R; this.pk = pk; this.n = n; this.sc = new T.Scene(); this.sc.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(FOV, 1, .2, 60); this.rt = new T.WebGLRenderTarget(n, n, { samples: 4, depthBuffer: true, type: T.UnsignedByteType, generateMipmaps: false }); this.buf = new Uint8Array(n * n * 4); this.coda = []; this.fatti = new Map(); this.m = null; }
  /** tela che si riempie appena la miniatura è pronta; col = indice di tinta (mobili) oppure i quattro colori di una casa */
  chiedi(id, col, fondo = 0xefe7fb) { const k = id + '|' + col + '|' + fondo, c = document.createElement('canvas'); c.width = c.height = this.n; const f = this.fatti.get(k); if (f) c.getContext('2d').putImageData(f, 0, 0); else this.coda.push({ k, id, col, fondo, c }); return c; }
  passo() { let o; while ((o = this.coda.shift()) && o.vivo && !o.c.isConnected); if (!o) return; if (!o.c.isConnected && !o.vivo) { o.vivo = 1; this.coda.push(o); return; } const f = this.fatti.get(o.k) || this._fai(o); this.fatti.set(o.k, f); if (this.fatti.size > 140) this.fatti.delete(this.fatti.keys().next().value); o.c.getContext('2d').putImageData(f, 0, 0); }
  _fai({ id, col, fondo }) {
    const r = this.R.r, C = this.cam, n = this.n, casa = Array.isArray(col), x = casa ? 0 : parseInt(TINTE[col], 16), g = tingi(this.pk.geo(id, casa ? 1 : 0), casa ? col : colori(x)), q = g.userData.h, d = casa ? { w: q[3] - q[0], h: q[4], d: q[5] - q[2] } : MOBILI[id]; if (!this.m) { this.m = new T.Mesh(g, materia({ VENTO: 1 })); this.m.matrixAutoUpdate = false; this.m.frustumCulled = false; this.sc.add(this.m); } this.m.geometry = g; this.m.matrix.makeTranslation(0, Q, 0).multiply(g.userData.Q); this.m.matrixWorld.copy(this.m.matrix);
    const [gi, al] = casa ? [-30, 11] : d.t === 'r' ? [18, 50] : d.t === 'w' ? [20, 6] : [32, 20], y = d.t === 'w' ? 0 : d.h * (casa ? .48 : .5), ra = casa ? Math.max(d.h * .57, d.w * .56) : Math.hypot(d.w, d.h, d.d) * (d.t === 'r' ? .44 : .52), D = ra / Math.sin(FOV * RAD / 2), e = Math.cos(al * RAD) * D; C.position.set(Math.sin(gi * RAD) * e, Q + y + Math.sin(al * RAD) * D, Math.cos(gi * RAD) * e); C.lookAt(0, Q + y, 0); C.updateMatrixWorld();
    const cu = U.uCur.value.clone(), ca = U.uCam.value.clone(), sp = U.uSpec.value.x, ne = U.uNeb.value.clone(), fi = U.uFinS.value.w, ve = U.uVento.value.z; mettiOra(10); U.uSole.value.set(.45, .55, .7).normalize(); U.uCur.value.set(0, 0, 0, 0); U.uCam.value.copy(C.position); U.uSpec.value.x = 0; U.uNeb.value.set(500, 900, 0, 0); U.uFinS.value.w = 0; U.uVento.value.z = 0;
    r.setRenderTarget(this.rt); r.setClearColor(new T.Color().setRGB((fondo >> 16 & 255) / 255, (fondo >> 8 & 255) / 255, (fondo & 255) / 255, 'srgb-linear'), 1); r.clear(true, true, false); r.render(this.sc, C); r.readRenderTargetPixels(this.rt, 0, 0, n, n, this.buf); r.setRenderTarget(null); U.uCur.value.copy(cu); U.uCam.value.copy(ca); U.uSpec.value.x = sp; U.uNeb.value.copy(ne); U.uFinS.value.w = fi; U.uVento.value.z = ve;
    const o = new ImageData(n, n), B = this.buf, P = o.data; for (let y = 0; y < n; y++) P.set(B.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); for (let i = 3; i < P.length; i += 4) P[i] = 255; return o;
  }
  via() { this.rt.dispose(); this.coda = []; this.fatti.clear(); }
}
