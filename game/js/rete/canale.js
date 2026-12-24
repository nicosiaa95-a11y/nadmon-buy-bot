// La stanza comune: chi è collegato e che cosa mostra di sé. Tre strade con la stessa forma: la stanza della pagina condivisa su claude.ai,
// un server proprio (game/server), due schede dello stesso browser (?rete=locale, per le prove). Senza nessuna delle tre si gioca da soli.
/** la parte comune ai canali nostri: presenze intere, unite campo per campo, consegnate al massimo una volta ogni 16 millisecondi */
export class Cerchia {
  constructor() { this.m = new Map(); this.f = new Set(); this.c = new Set(); this.io = null; this.mia = {}; this.su = false; this.agg = 0; }
  peers() { return [...this.m.values()]; }
  connected() { return this.su; }
  onPeers(fn) { this.f.add(fn); this._avvisa(); return () => this.f.delete(fn); }
  onConnection(fn) { this.c.add(fn); return () => this.c.delete(fn); }
  /** null toglie un campo; oltre 4 KB si rifiuta tutto, come fa la pagina condivisa */
  async presence(patch) { const n = { ...this.mia }; for (const k in patch) if (patch[k] === null) delete n[k]; else n[k] = patch[k]; if (JSON.stringify(n).length > 4096) throw Object.assign(new Error('Presenza troppo grande'), { code: 'invalid_argument' }); this.mia = n; this._manda(patch); if (this.io) this._metti(this.io, n); }
  _metti(id, presence) { const io = id === this.io; this.m.set(id, Object.freeze({ peer: id, by: null, isMe: io, sameTab: io, kind: 'viewer', guest: false, presence, updatedAt: Date.now() })); this._avvisa(); }
  _togli(id) { if (this.m.delete(id)) this._avvisa(); }
  _collegata(v) { if (this.su === v) return; this.su = v; for (const f of this.c) f(v); }
  _avvisa() { this.agg ||= setTimeout(() => { this.agg = 0; const peers = this.peers(); for (const f of this.f) f({ peers }); }, 16); }
}
/** due schede dello stesso browser si vedono senza passare dalla rete */
class Schede extends Cerchia {
  constructor(n) {
    super(); this.io = 's' + Math.random().toString(36).slice(2, 10); this.visti = new Map(); const c = this.ch = new BroadcastChannel(n); c.onmessage = e => this._riceve(e.data); this._metti(this.io, {}); this._collegata(true); c.postMessage({ k: 'ciao', id: this.io });
    this.iv = setInterval(() => { this._manda(); const t = Date.now(); for (const [id, v] of this.visti) if (t - v > 9000) { this.visti.delete(id); this._togli(id); } }, 3000); addEventListener('pagehide', () => this.via());
  }
  _manda() { if (!this.fine) this.ch.postMessage({ k: 'p', id: this.io, p: this.mia }); }
  _riceve(d) { if (typeof d?.id !== 'string') return; if (d.k === 'via') { this.visti.delete(d.id); return this._togli(d.id); } this.visti.set(d.id, Date.now()); if (d.k === 'ciao') this._manda(); else if (JSON.stringify(this.m.get(d.id)?.presence) !== JSON.stringify(d.p)) this._metti(d.id, d.p || {}); }
  via() { if (this.fine) return; this.fine = 1; clearInterval(this.iv); this.ch.postMessage({ k: 'via', id: this.io }); this.ch.close(); }
}
/** cerca una stanza; null = qui si gioca da soli */
export async function apri() {
  if (new URLSearchParams(location.search).get('rete') === 'locale') return new Schede('nebula-rift');
  const s = document.querySelector('meta[name="nc-server"]')?.content; if (s) { const { Presa } = await import('./presa.js'); return new Presa(s === 'auto' ? location.origin.replace(/^http/, 'ws') + '/rift' : s); }
  return await window.claude?.use?.('room') || null;
}
