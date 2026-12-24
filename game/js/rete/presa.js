// Il server proprio (game/server): stessa forma della stanza della pagina condivisa, su WebSocket. Si carica solo dove la pagina dichiara nc-server.
import { Cerchia } from './canale.js';
const FINE = { 4001: 'revoked', 4002: 'version' }, MUTO = 45000; // codici dopo i quali non si riprova · dopo tanto silenzio la linea si dà per persa
export class Presa extends Cerchia {
  constructor(url) { super(); this.url = url; this.proprio = true; this.err = new Set(); this.giri = 0; this.chiusa = false; this._apre(); addEventListener('online', () => { if (!this.ws) { clearTimeout(this.att); this.giri = 0; this._apre(); } }); addEventListener('pagehide', () => { try { this.ws?.close(1000); } catch { } }); }
  onPeers(fn, err) { if (err) this.err.add(err); return super.onPeers(fn); }
  _apre() {
    if (this.chiusa || this.ws) return; let ws; try { ws = this.ws = new WebSocket(this.url); } catch (e) { return this._fine('invalid_argument'); } this.sent = Date.now(); clearInterval(this.iv); this.iv = setInterval(() => { if (Date.now() - this.sent > MUTO) ws.close(); }, 5000);
    ws.onmessage = e => { this.sent = Date.now(); let d; try { d = JSON.parse(e.data); } catch { return; } this._riceve(d); };
    ws.onclose = e => { if (this.ws !== ws) return; this.ws = null; clearInterval(this.iv); this._collegata(false); if (FINE[e.code]) return this._fine(FINE[e.code]); const s = Math.min(30000, 800 * 2 ** Math.min(this.giri++, 6)) * (.6 + Math.random() * .8); this.att = setTimeout(() => this._apre(), e.code === 4003 ? 20000 + Math.random() * 20000 : s); }; // 4003: tutto pieno
  }
  _riceve(d) {
    if (d.k === 'io') { const v = new Set([d.id]); if (this.io && this.io !== d.id) this.m.delete(this.io); this.io = d.id; this._metti(d.id, this.mia); for (const [id, p] of d.L) { v.add(id); this._metti(id, p); } for (const id of [...this.m.keys()]) if (!v.has(id)) this._togli(id); this.giri = 0; this._collegata(true); if (Object.keys(this.mia).length) this._spedisce({ k: 'p', p: this.mia }); } // presenza ridetta da capo a ogni collegamento
    else if (d.k === 'g') for (const [id, p] of d.L) { if (id === this.io) continue; if (p === null) { this._togli(id); continue; } const n = { ...this.m.get(id)?.presence }; for (const k in p) if (p[k] === null) delete n[k]; else n[k] = p[k]; this._metti(id, n); }
  }
  _spedisce(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  _manda(patch) { if (this.su) this._spedisce({ k: 'u', p: patch }); }
  _fine(code) { this.chiusa = true; clearTimeout(this.att); clearInterval(this.iv); this.m.clear(); for (const f of this.err) f({ code }); }
}
