// Le stanze: chi è collegato e che cosa mostra di sé. Tutto in memoria: quando una persona esce non ne resta traccia.
import { leggi } from '../js/rete/protocollo.js';
export const LIMITI = { perStanza: 60, stanze: 20, perIndirizzo: 12, messaggio: 4096, presenza: 4096, alSecondo: 30, scorta: 90, tic: 66, battito: 20000, coda: 1 << 20 };
const semplice = v => v !== null && typeof v === 'object' && !Array.isArray(v), CAMPO = /^[a-z]$/;
let numero = 0;
class Persona {
  constructor(ws, ip) { this.ws = ws; this.ip = ip; this.id = 'g' + (++numero).toString(36) + Math.random().toString(36).slice(2, 7); this.p = {}; this.q = null; this.gettoni = LIMITI.scorta; this.t = Date.now(); this.colpe = 0; this.vivo = true; }
  /** secchiello: fino a tanti messaggi al secondo, con una scorta per i momenti fitti */
  puo() { const t = Date.now(); this.gettoni = Math.min(LIMITI.scorta, this.gettoni + (t - this.t) / 1000 * LIMITI.alSecondo); this.t = t; if (this.gettoni < 1) return false; this.gettoni--; return true; }
}
class Stanza { constructor() { this.P = new Map(); this.nuove = new Map(); } }
export class Stanze {
  constructor(L = {}) { this.L = { ...LIMITI, ...L }; this.S = [new Stanza()]; this.ip = new Map(); this.iv = setInterval(() => this.tic(), this.L.tic); this.bv = setInterval(() => this.battito(), this.L.battito); }
  chiudi() { clearInterval(this.iv); clearInterval(this.bv); for (const s of this.S) for (const p of s.P.values()) p.ws.terminate(); }
  conta() { return { stanze: this.S.length, persone: this.S.reduce((n, s) => n + s.P.size, 0) }; }
  entra(ws, ip) {
    const L = this.L, n = this.ip.get(ip) || 0; if (n >= L.perIndirizzo) return ws.close(4003, 'troppe pagine'); let s = this.S.find(s => s.P.size < L.perStanza); if (!s) { if (this.S.length >= L.stanze) return ws.close(4003, 'pieno'); this.S.push(s = new Stanza()); }
    const p = new Persona(ws, ip); this.ip.set(ip, n + 1); ws.send(JSON.stringify({ k: 'io', id: p.id, L: [...s.P.values()].filter(o => o.q).map(o => [o.id, o.p]) })); s.P.set(p.id, p);
    ws.on('pong', () => { p.vivo = true; }); ws.on('message', (b, bin) => { p.vivo = true; if (bin) return this._colpa(p, 5); if (!p.puo()) return this._colpa(p, 1); let d; try { d = JSON.parse(b); } catch { return this._colpa(p, 5); } this._legge(s, p, d); }); ws.on('error', () => {});
    ws.on('close', () => { if (!s.P.delete(p.id)) return; const k = this.ip.get(ip) - 1; if (k > 0) this.ip.set(ip, k); else this.ip.delete(ip); if (p.q) s.nuove.set(p.id, null); else s.nuove.delete(p.id); if (!s.P.size && this.S.length > 1) this.S.splice(this.S.indexOf(s), 1); });
  }
  _colpa(p, n) { if ((p.colpe += n) > 200) p.ws.close(1008, 'troppi messaggi'); }
  /** entra solo ciò che il gioco stesso accetterebbe: stesse regole di chi legge, applicate una volta per tutti */
  _legge(s, p, d) {
    if (!semplice(d) || (d.k !== 'p' && d.k !== 'u') || !semplice(d.p)) return this._colpa(p, 5); const n = d.k === 'p' ? {} : { ...p.p }, c = {}; for (const k of Object.keys(d.p)) { if (!CAMPO.test(k)) return this._colpa(p, 5); c[k] = d.p[k]; if (d.p[k] === null) delete n[k]; else n[k] = d.p[k]; }
    if (!Object.keys(n).length) { if (p.q) { p.q = null; s.nuove.set(p.id, null); } p.p = {}; return; } const q = JSON.stringify(n).length <= this.L.presenza ? leggi(n, p.q || undefined) : null; if (!q) return this._colpa(p, 5);
    if (d.k === 'p') for (const k in p.p) if (!(k in n)) c[k] = null; const gia = p.q && s.nuove.get(p.id) !== null ? s.nuove.get(p.id) : undefined; s.nuove.set(p.id, p.q && gia !== undefined ? { ...gia, ...c } : p.q && !s.nuove.has(p.id) ? c : n); p.p = n; p.q = q;
  }
  /** tutte le novità insieme, una volta ogni tic: lo stesso testo per tutti */
  tic() { for (const s of this.S) { if (!s.nuove.size) continue; const t = JSON.stringify({ k: 'g', L: [...s.nuove] }); s.nuove.clear(); for (const p of s.P.values()) { if (p.ws.readyState !== 1) continue; if (p.ws.bufferedAmount > this.L.coda * 4) p.ws.terminate(); else if (p.ws.bufferedAmount > this.L.coda) p.indietro = true; else if (p.indietro) { p.indietro = false; p.ws.send(JSON.stringify({ k: 'io', id: p.id, L: [...s.P.values()].filter(o => o.q && o !== p).map(o => [o.id, o.p]) })); } else p.ws.send(t); } } }
  battito() { for (const s of this.S) for (const p of s.P.values()) { if (!p.vivo) { p.ws.terminate(); continue; } p.vivo = false; p.ws.ping(); if (p.ws.readyState === 1) p.ws.send('{"k":"t"}'); p.colpe = Math.max(0, p.colpe - 60); } }
}
