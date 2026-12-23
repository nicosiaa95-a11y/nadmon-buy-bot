// Il regolatore: tiene i 60 fotogrammi al secondo abbassando prima la risoluzione, poi il livello; risale piano quando c'è margine.
const ORD = ['bassa', 'media', 'alta'];
export class Ritmo {
  constructor(R, { auto = true, max = 'alta' } = {}) { this.R = R; this.auto = auto; this.max = max; this.a = new Float32Array(48); this.n = 0; this.fps = 60; this.ms = 16.7; this.hz = 60; this.att = 90; this.buoni = 0; this.serve = 6; this.ult = 0; this.cambi = 0; }
  /** scelta del primo livello in base al dispositivo */
  static primo(gl) { const n = navigator, m = n.deviceMemory || 4, c = n.hardwareConcurrency || 4, tel = matchMedia('(pointer:coarse)').matches; let g = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); g = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { } if (/swiftshader|llvmpipe|basic render/i.test(g)) return 'bassa'; if (tel) return /Apple/.test(g) || /Adreno \(TM\) [78]\d\d|Mali-G7[1-9]|Mali-G[67]1\d|Immortalis|Xclipse/i.test(g) ? 'media' : m >= 6 && c >= 8 ? 'media' : 'bassa'; return /RTX|GTX 1[0-9]|Radeon (RX|Pro)|Apple M|Arc/i.test(g) ? 'alta' : 'media'; }
  /** da chiamare a ogni fotogramma con l'intervallo reale in millisecondi */
  passo(ms) {
    if (ms > 400 || ms <= 0) { this.n = 0; this.att = 30; return; } this.a[this.n % 48] = ms; this.n++; if (this.n % 12 === 0) { const k = Math.min(48, this.n); let s = 0; for (let i = 0; i < k; i++) s += this.a[i]; this.ms = s / k; this.fps = 1000 / this.ms; } if (this.n < 48 || !this.auto) return; if (this.att-- > 0) return; if (this.n % 24) return;
    const b = [...this.a].sort((x, y) => x - y), med = b[24], p80 = b[38], R = this.R; if (med < 9.5) this.hz = Math.max(this.hz, 1000 / med > 130 ? 144 : 120);
    if (med > 18.4 || p80 > 24) { this.buoni = 0; this.serve = Math.min(60, this.serve * 1.6); const k = Math.max(.62, Math.min(.92, 16.4 / med)); if (R.scala * k > .62) R.scala = Math.max(.62, R.scala * k); else if (ORD.indexOf(R.ql) > 0) this._liv(-1); else if (R.scala > .5) R.scala = Math.max(.5, R.scala * .9); else { this.att = 240; return; } this.att = 60; this.n = 0; this.cambi++; }
    else if (med < 17.2 && p80 < 18.5) { if (++this.buoni >= this.serve) { this.buoni = 0; if (R.scala < .995) { R.scala = Math.min(1, R.scala * 1.10); this.att = 60; this.n = 0; } else if (ORD.indexOf(R.ql) < ORD.indexOf(this.max) && this.margine > .35) this._liv(1); } } else this.buoni = 0;
  }
  /** torna a decidere da solo, partendo da adesso */
  riparti() { this.auto = true; this.n = 0; this.att = 60; this.buoni = 0; this.serve = 6; }
  _liv(d) { const R = this.R, i = ORD.indexOf(R.ql) + d; R.scala = d < 0 ? .85 : .75; R.livello(ORD[i]); this.att = 90; this.n = 0; this.cambia?.(ORD[i]); }
  /** quanto resta libero in ogni fotogramma, stimato dal lavoro del processore */
  lavoro(ms) { this.cpu = (this.cpu ?? ms) * .95 + ms * .05; this.margine = 1 - this.cpu / 16.7; }
}
