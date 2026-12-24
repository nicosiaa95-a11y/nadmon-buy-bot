// Gli altri giocatori veri: dove sono, che aspetto hanno, che cosa dicono. Ogni personaggio segue le posizioni ricevute con un piccolo ritardo, così il passo resta liscio anche se la rete singhiozza.
// Etichetta azzurra. Si parla solo con frasi pronte; finché non si è detto di sì, nessuno vede chi gioca.
import * as T from '../../vendor/three.js';
import { G, earn, save, cleanHome } from '../state.js';
import { ui } from '../ui/ui.js';
import { I } from '../core/input.js';
import { emit, on, wrap, hashStr } from '../core/util.js';
import { Persona } from '../motore/persona.js';
import { T_ } from '../motore/effetti.js';
import { TETTO } from '../gioco/esploratori.js';
import { GALLA } from '../gioco/corpo.js';
import { zona } from '../gioco/abitanti.js';
import { TINTE } from '../data/wardrobe.js';
import { PEOPLE } from '../data/people.js';
import { apri } from './canale.js';
import { presenza, capo } from './archivio.js';
import { VP, EMO, UMORI, FRASI, FA, A_TE, leggi, scriviPos, scriviCasa, leggiCasa, siglaCasa, lookCorto, nomePulito } from './protocollo.js';
const R = Math.random, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, dm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), LONTANO = { x: 1e4, y: 0, z: 1e4 };
const RITARDO = 170, OGNI = .1, LUCI = [0x7de9f5, 0xffffff, 0xffe08a]; // millisecondi di ritardo dei personaggi altrui · secondi fra due posizioni mandate
const VOCI = { saluta: { v: .45, n: 1 }, gioia: { v: .45, n: 3, k: 1.05 }, spavento: { v: .5, n: 4, k: 1.2 } };
/** un giocatore collegato: ultima lettura buona, posizioni in arrivo, personaggio in scena (a) se è vicino e nello stesso luogo */
class Collegato { constructor(k, by) { this.k = k; this.by = by || null; // by = chi è per la pagina che ospita: serve a riconoscere l'admin
     this.raw = null; this.q = null; this.buf = []; this.sfas = null; this.a = null; this.vE = this.vF = this.vR = 0; this.tS = this.tI = this.tD = -99; this.dove = ''; } }

export class Altri {
  constructor(V, pa) {
    this.V = V; this.pa = pa; this.P = new Map(); this.r = null; this.stato = 'spento'; this.mio = null; this.t = 0; this.tC = 0; this.tP = 0; this.tI = 0; this.m = {}; this.uP = null; this.n = Date.now() % 1e9; this.vic = null; this.io = null; this.case_ = new Map(); this.attese = new Map(); this.hT = 0; this.sc = 0; this.eraE = null; this.eraT = 0; this.conosciuti = new Set(); this.tA = 0; this.giu = 0;
    this.usi(pa.az); on('frase', i => this.dici(i)); on('opz', k => { if (k === 'rete') this.cambia(); }); addEventListener('visibilitychange', () => { if (this.attivo) { this.tI = 0; this._invia(0, true); } });
  }
  /** si gioca insieme? (la stanza c'è e chi gioca ha detto di sì) */
  get attivo() { return !!this.r && G.s.opz.rete === 1; }
  /** gli altri che ci sono adesso, tranne chi è nascosto */
  lista() { return this.attivo ? [...this.P.values()].filter(p => p.q && !G.s.nasc.includes(p.q.id)) : []; }
  luogo() { const d = this.V.dentro; if (!d) return 'm'; const v = d.v; return !v ? 'c:' + G.s.id : v.gioc ? 'c:' + v.gioc : 'p:' + v.id; }

  // ---- collegarsi -----------------------------------------------------------------------------------------
  async accendi() {
    if (this.stato !== 'spento') return; this.stato = 'cerco'; let r = null; try { r = await apri(); } catch (e) { console.warn('Stanza comune', e); } if (!r) { this.stato = 'solo'; emit('rete'); return; }
    const fine = () => { this.stato = 'solo'; this.r = null; this.svuota(); this.pa.espl.ospiti = 0; this.P.clear(); emit('rete'); }; this.r = r; this.stato = 'dentro'; this.tC = this.t; r.onPeers(e => { try { this._arrivano(e.peers); } catch (x) { console.error('Stanza comune', x); } }, fine); emit('rete');
  }
  /** opzione «gioca con gli altri» cambiata: con il no si spariscono subito tutti i propri dati */
  cambia() { if (this.r && G.s.opz.rete !== 1 && this.uP) { this._manda(Object.fromEntries([...'vinldpuaoefrhx'].map(k => [k, null]))); this.m = {}; this.uP = null; } if (!this.attivo) { this.svuota(); this.pa.espl.ospiti = 0; } this.tC = this.t; this.tI = 0; emit('rete'); }
  /** se un invio non va a buon fine, poco dopo si rimanda tutto da capo */
  _manda(o) { const male = e => { if (!this.male) console.warn('Presenza', e?.code || e); this.male = this.t + 1.5; }; try { this.r.presence(o)?.catch?.(male); } catch (e) { male(e); } }
  /** una volta sola, in un momento tranquillo */
  async _chiede(dt) { if ((this.tQ = (this.tQ ?? 5) - dt) > 0 || this.chiesto || ui.stack.length || ui.dlg || ui.modal || ui.cine || this.pa.gara.viva || this.V.pl.aria || this.V.pl.nuota || G.s.tempo < 45 || !(G.s.amici.orione || G.s.tempo > 240)) return; this.chiesto = 1; const si = await ui.ask('Vuoi incontrare gli altri giocatori?', 'Chi è nel Rift vede il nome del tuo personaggio, com’è fatto e dove passeggia. Ci si parla solo con frasi pronte. Puoi cambiare idea quando vuoi, da Persone.', 'Sì, insieme', 'Gioco per conto mio', false, 900); G.s.opz.rete = si ? 1 : 0; save(true); this.cambia(); }

  // ---- ciò che arriva dagli altri ----------------------------------------------------------------------
  _arrivano(L) {
    const vivi = new Set(); for (const k of L) { if (k.sameTab) { this.mio = k.peer; continue; } if (k.kind === 'agent') continue; vivi.add(k.peer); let p = this.P.get(k.peer); if (p && p.raw === k.presence) continue; const q = leggi(k.presence, p?.q); if (!q) { if (p) this._perde(p); continue; } const nuovo = !p; if (nuovo) this.P.set(k.peer, p = new Collegato(k.peer, k.by)); p.raw = k.presence; this._legge(p, q, nuovo); }
    for (const [k, p] of this.P) if (!vivi.has(k)) this._perde(p);
  }
  _legge(p, q, nuovo) {
    const e = p.q, a = p.a, via = G.s.nasc.includes(q.id) || !this.attivo; p.q = q; if (nuovo || e.luogo !== q.luogo) { p.buf.length = 0; p.sfas = null; this._campione(p, q.p); if (!nuovo) this._sposta(p, e.luogo); } else if (q.p.t !== e.p.t) this._campione(p, q.p);
    if (nuovo) { p.vE = q.e?.[1] || 0; p.vF = q.f?.[1] || 0; p.vR = q.r?.[2] || 0; if (!via && this.t - this.tC > 4 && this.t - this.tA > 2) { this.tA = this.t; ui.toast({ t: q.nome + ' è nel Rift!', s: this.dove(p), ic: 'users' }); } return; }
    if (a) { a.nome = q.nome; if (e.lk !== q.lk) { a.g.vesti(q.look); this.V.fx.stelle(a.p.x, a.y + .8, a.p.z, 8, LUCI, 1.4); } if (!a.g.emo || e.umore !== q.umore) a.g.umore = q.umore; }
    if (q.e && q.e[1] !== p.vE) { p.vE = q.e[1]; if (a) this._gesto(a, EMO[q.e[0]], q.durata); } if (q.f && q.f[1] !== p.vF) { p.vF = q.f[1]; if (!via && this.t - p.tD > 1) { p.tD = this.t; this._dice(p, FRASI[q.f[0]][1]); } }
    if (q.r && q.r[2] !== p.vR) { p.vR = q.r[2]; if (!via && this.mio && q.r[0] === this.mio) this._riceve(p, q.r[1]); } if (q.h) { const c = q.casa !== '0' && siglaCasa(q.h) === q.casa ? leggiCasa(q.h) : null; if (c) { this.case_.set(q.id, { k: q.casa, c }); this.attese.get(q.id)?.(c); } }
  }
  /** le posizioni portano l'orologio di chi manda: lo sfasamento si stima dal pacchetto arrivato più in fretta */
  _campione(p, s) { const d = performance.now() - s.t, B = p.buf, u = B.at(-1); if (p.sfas === null || d < p.sfas || d - p.sfas > 1200) p.sfas = d; else p.sfas += (d - p.sfas) * .02; if (u && s.t <= u.t) B.length = 0; else if (u && s.t - u.t > 260) B.push({ ...u, t: s.t - 100, vel: 0 }); B.push(s); if (B.length > 14) B.splice(0, B.length - 14); } // era fermo: il passo comincia adesso, non dieci secondi fa
  _perde(p) { if (p.a) this._muore(p, true); this.P.delete(p.k); if (p.q && this.attivo && this.conosciuti.has(p.q.id) && !G.s.nasc.includes(p.q.id)) ui.toast({ t: p.q.nome + ' ha salutato il Rift', ic: 'moon', ms: 2600 }); }
  /** è passato da un luogo all'altro: se è venuto a casa di chi gioca, lo si sa */
  _sposta(p, da) { const q = p.q, casa = 'c:' + G.s.id; if (p.a) this._muore(p, true); if (!this.attivo || q.id === G.s.id || G.s.nasc.includes(q.id)) return; if (q.luogo === casa) { ui.toast({ t: q.nome + ' è a casa tua!', s: this.luogo() === casa ? null : 'Con H ci arrivi subito.', ic: 'home' }); if (this.luogo() === casa) emit('porta', null); } else if (da === casa && this.luogo() === casa) emit('porta', null); }
  _dice(p, t) { const a = p.a; if (a) { a.frase = t; a.tF = 3.4 + t.length * .05; a.g.parla = .8 + t.length * .022; if (a.d < 24) emit('battuta', a); } else if (this.conosciuti.has(p.q.id)) ui.sub(p.q.nome + ':', t); }
  _gesto(a, e, d) { if (e === 'dorme') return; a.g.fai(e, d); if (a.d > 18) return; const s = VOCI[e], A = G.audio; if (s) A?.la('voce', a.p, { k: 'voci', v: s.v, n: s.n, r: a.d0.voce * (s.k || 1), rif: 6 }); else if (e === 'applaude' && A?.S) for (let i = 0; i < 6; i++) A.la('applauso', a.p, { v: .3, q: A.S.t + .2 + i * .19, rif: 6 }); }

  // ---- saluti, inviti, visite ----------------------------------------------------------------------------
  _a(p, tipo) { this._manda({ r: this.m.r = [p.k, tipo, ++this.n] }); }
  _riceve(p, tipo) {
    const q = p.q, a = p.a; if (tipo === A_TE.casa) { if (G.s.casa.pub) { this.hT = 7; this.tI = 0; this._invia(0, true); } return; }
    if (tipo === A_TE.saluto) { this.conosciuti.add(q.id); if (a) { this.V.fx.simbolo(T_.CUORE, a.p.x, a.y + 1.55 * a.g.scala, a.p.z, 0xff7ab8, .3); emit('ciao', a); this.guarda = { a, t: 3 }; } if (this.t - p.tS > 25) ui.toast({ t: q.nome + ' ti saluta!', s: a && a.d < 3 ? null : this.dove(p), ic: 'hand', ms: 2800 }); p.tS = this.t; return; }
    if (tipo === A_TE.invito) { if (this.t - p.tI < 25) return; p.tI = this.t; this.conosciuti.add(q.id); const V = this.V; if (ui.stack.length || ui.dlg || ui.modal || ui.cine || this.pa.gara.viva || V.dentro?.occupato) return ui.toast({ t: q.nome + ' ti invita a casa', s: 'Trovi la porta in Persone.', ic: 'home', ms: 5200 }); emit('bussa', { id: 'gioc' }); ui.ask(q.nome + ' ti invita a casa sua', 'La scia conosce una scorciatoia: quando esci ti ritrovi qui.', 'Vengo!', 'Magari dopo', false, 700).then(si => si ? this.visita(p) : this.dici(21)); }
  }
  saluta(p) {
    const a = p.a, { V } = this, pl = V.pl; if (!a) return; if (!pl.seduto) pl.yaw = Math.atan2(a.p.x - pl.p.x, a.p.z - pl.p.z); pl.g.fai('saluta', 1.7); this.guarda = { a, t: 3.2 }; this._a(p, A_TE.saluto); a.tS = 25; emit('gesto', 'saluta'); if (this.conosciuti.has(p.q.id + '!')) return; this.conosciuti.add(p.q.id).add(p.q.id + '!'); V.fx.simbolo(T_.CUORE, a.p.x, a.y + 1.55 * a.g.scala, a.p.z, 0xff7ab8, .3); if (p.q.id !== G.s.id) { G.s.salutati++; earn(2, 'saluto'); }
  }
  invita(p) { if (!G.s.casa.pub) { G.s.casa.pub = 1; this.tI = 0; save(true); } this._a(p, A_TE.invito); if (p.a) this.V.pl.g.fai('mostra', 2); ui.toast({ t: 'Invito mandato a ' + p.q.nome, s: 'Se dice di sì, arriva da solo.', ic: 'home', ms: 2800 }); }
  /** frase pronta: fumetto sul proprio personaggio e su quello che vedono gli altri */
  dici(i) { const f = FRASI[i], pl = this.V.pl; if (!f || this.tM > 0) return; this.tM = 1.1; this.io = { t: f[1], T: 3.4 + f[1].length * .05 }; pl.g.parla = .8 + f[1].length * .022; if (/^(Ciao|Che bello averti|A presto|Devo andare)/.test(f[1]) && !pl.g.emo) pl.g.fai('saluta', 1.7); emit('battuta', { p: pl.p, frase: f[1], d0: { voce: 1.08 } }); if (this.attivo) this._manda({ f: this.m.f = [i, ++this.n] }); }
  /** chiede la casa a chi ci abita: la risposta arriva nella sua presenza, si controlla e si tiene */
  _casaDi(p) { const q = p.q, c = this.case_.get(q.id); if (c && c.k === q.casa) return Promise.resolve(c.c); return new Promise(ok => { const fine = v => { clearTimeout(t); this.attese.delete(q.id); ok(v); }, t = setTimeout(() => fine(null), 6000); this.attese.set(q.id, fine); this._a(p, A_TE.casa); }); }
  async visita(p) {
    const { V, pa } = this, q = p.q, N = pa.nido; if (this.bussa || N.occupato || pa.gara.viva) return; if (q.id === G.s.id) return emit('casa', 1); if (q.casa === '0') return ui.toast({ t: 'Casa chiusa', s: q.nome + ' per ora non fa entrare nessuno.', ic: 'door' }); if (this.luogo() === 'c:' + q.id) return; this.bussa = 1; ui.sub('', 'Bussi da ' + q.nome + '…', 6000); const c = await this._casaDi(p); this.bussa = 0; ui.sub(); if (!c) return ui.toast({ t: 'Non risponde nessuno', s: q.nome + ' forse ha la pagina in pausa. Riprova fra poco.', ic: 'door' });
    this.conosciuti.add(q.id); const v = { id: 'g_' + q.id, gioc: q.id, t: 'Casa di ' + q.nome, s: 'Fai come se fossi a casa tua', casa: cleanHome(c), nome: q.nome, porta: c.est[2] >= 0 ? parseInt(TINTE[c.est[2]], 16) : null, nota: () => { const n = this.lista().filter(o => o.q.luogo === 'c:' + q.id).length; return this.lista().some(o => o.q.id === q.id && o.q.luogo === 'c:' + q.id) ? 'In visita da ' + q.nome : n ? 'Siete in ' + (n + 1) : q.nome + ' è in giro'; } }; if (V.dentro) V.dentro.esci(() => N.entra(v)); else N.entra(v);
  }
  porta(p) { const s = p.a ? p.a.p : p.buf.at(-1); emit('guida', { n: p.q.nome, x: s.x, z: s.z, chi: p.k }); }
  nascondi(p) { const L = G.s.nasc; if (!L.includes(p.q.id)) L.push(p.q.id); if (L.length > 60) L.shift(); if (p.a) this._muore(p, true); save(true); emit('rete'); }
  rivedi() { G.s.nasc = []; save(true); emit('rete'); }
  /** in parole: dove sta passeggiando */
  dove(p) { const q = p.q, l = q.luogo; if (l === 'm') return zona((p.a?.p || p.buf.at(-1) || q.p)); if (l === 'c:' + q.id) return 'A casa sua.'; if (l === 'c:' + G.s.id) return 'A casa tua.'; const id = l.slice(2); if (l[0] === 'p') return PEOPLE[id] ? 'In visita da ' + PEOPLE[id].nome + '.' : 'In visita.'; for (const o of this.P.values()) if (o.q?.id === id) return 'A casa di ' + o.q.nome + '.'; return 'In visita.'; }

  // ---- ciò che si manda ------------------------------------------------------------------------------------
  _fa() { const V = this.V, p = this.pa; return document.hidden ? 5 : p.gente.parlante ? 1 : V.dentro?.off ? 3 : G.primoPiano ? 4 : ui.stack.length ? 2 : 0; }
  _invia(dt, subito) {
    if (this.male && this.t > this.male) { this.male = 0; this.m = {}; this.uP = null; this.tI = 0; }
    const { V, m } = this, s = G.s, pl = V.pl, g = pl.g, o = {}, M = (k, v) => { if (m[k] !== v) o[k] = m[k] = v; }, d = this.luogo(); this.tP -= dt; if ((this.tI -= dt) < 0 || subito) { this.tI = .45; M('v', VP); M('i', s.id); M('n', nomePulito(s.nome) || 'Ospite'); M('l', lookCorto(s.look)); M('u', Math.max(0, UMORI.indexOf(g.umore))); M('a', this._fa()); if (s.casa.pub) { const c = scriviCasa(s.casa); if (c !== this.casaT) { this.casaT = c; this.casaS = siglaCasa(c); } } M('o', s.casa.pub ? this.casaS : '0'); { const x = presenza(); if (x || m.x) M('x', x); } if (this.hT > 0 && s.casa.pub) M('h', this.casaT); }
    if (this.hT > 0 && (this.hT -= dt) <= 0 && m.h) { delete m.h; o.h = null; }
    if (this.tP <= 0 || subito || m.d !== d) { const S = pl.seduto, a = pl.aria && (pl.c.vy > .5 || pl.p.y - pl.c.q > .25), p = scriviPos({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: wrap(pl.yaw), vel: document.hidden || S ? 0 : cl(pl.vel, 0, 11), aria: a && !S, nuota: pl.nuota && !S, siede: S ? S.tipo || 1 : 0, dorme: g.emo === 'dorme', tiene: pl.tieni === 'due' }, performance.now()), u = this.uP; if (!u || m.d !== d || p.some((v, i) => i < 6 && Math.abs(v - u[i]) > (i < 3 ? 1 : i === 3 ? 2 : 0))) { o.d = m.d = d; o.p = this.uP = p; this.tP = OGNI; } }
    // ogni gesto del proprio personaggio, da qualunque parte venga: tasti, dialoghi, raccolta, concerto
    if (g.emo && g.emo !== 'dorme' && (g.emo !== this.eraE || g.emoT < this.eraT || g.emoD > 30 && this.t > (this.tE || 0) + 9.4)) { this.tE = this.t; // una posa tenuta a lungo si rimanda ogni tanto: un gesto dura al più dieci secondi
      const i = EMO.indexOf(g.emo); if (i >= 0) o.e = m.e = [i, ++this.n, cl(Math.round(g.emoD * 10), 1, 99)]; } this.eraE = g.emo; this.eraT = g.emo ? g.emoT : 0; for (const _ in o) { this._manda(o); break; }
  }

  // ---- i personaggi in scena --------------------------------------------------------------------------------------
  /** hanno un corpo i più vicini nello stesso luogo, quanti ne regge il dispositivo; uno nuovo per volta, così non scatta */
  _scegli() {
    const V = this.V, C = V.pl.p, l = this.luogo(), max = TETTO[V.R.ql] ?? 8, L = this.lista().filter(p => p.q.luogo === l && p.buf.length).map(p => { const s = p.a ? p.a.p : p.buf.at(-1); return [Math.hypot(s.x - C.x, s.z - C.z) - (p.a ? 4 : 0), p]; }).sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]); for (const p of this.P.values()) if (p.a && !L.includes(p)) this._muore(p); for (const p of L) if (!p.a) { this._nasce(p); break; } this.pa.espl.ospiti = V.dentro ? this.pa.espl.ospiti : L.length;
  }
  _nasce(p) {
    const V = this.V, q = p.q, s = p.buf.at(-1), h = hashStr(q.id), g = new Persona(V.R, V.S, q.look, { seme: (h % 997) / 10 }), a = p.a = { id: 'g_' + p.k, remoto: 1, pers: p, g, p: new T.Vector3(s.x, s.y, s.z), y: s.y, yaw: s.yaw, vel: 0, d: 99, dentro: false, sede: null, soglia: null, cammina: false, nome: q.nome, d0: { nome: q.nome, voce: .78 + (h >>> 8) % 100 / 160 }, frase: null, tF: 0, tS: 0, nasce: 0, st: s, vy: 0, nP: 0, posto: null, luogo: q.luogo };
    g.yaw = g.yp = s.yaw; g.umore = q.umore; g.scala = .01; g.pos.copy(a.p); if (!V.dentro) V.gente.push(a); a.d = Math.hypot(s.x - V.pl.p.x, s.z - V.pl.p.z); if (a.d < 40) { V.fx.stelle(s.x, s.y + .8, s.z, 14, LUCI, 2); emit('arrivo', a); }
  }
  _muore(p, effetto) { const a = p.a, V = this.V; if (!a) return; p.a = null; if (a.posto?.chi === a.id) a.posto.chi = null; const i = V.gente.indexOf(a); if (i >= 0) V.gente.splice(i, 1); if (this.vic === a) this.vic = null; if (this.guarda?.a === a) this.guarda = null; if (effetto && a.d < 40) V.fx.stelle(a.p.x, a.y + .8, a.p.z, 12, LUCI, 1.6); a.g.via(); }
  /** via tutti i corpi: prima di cambiare scena fra villaggio e stanza */
  svuota() { for (const p of this.P.values()) this._muore(p); this.tV = 0; }
  figure() { const L = []; for (const p of this.P.values()) if (p.a) L.push(p.a.g); return L; }
  _muovi(p, a, dt) {
    const V = this.V, g = a.g, B = p.buf, fx = V.fx, t = performance.now() - p.sfas - RITARDO; while (B.length > 1 && B[1].t <= t) B.shift(); const s = B[0], n = B[1]; let { x, y, z, yaw } = s, st = s;
    if (n) { const k = cl((t - s.t) / (n.t - s.t)); x += (n.x - x) * k; y += (n.y - y) * k; z += (n.z - z) * k; yaw += wrap(n.yaw - yaw) * k; if (k > .5) st = n; } else if (s.vel > .4 && !s.siede) { const k = cl((t - s.t) / 1000, 0, .22); x += Math.sin(yaw) * s.vel * k; z += Math.cos(yaw) * s.vel * k; }
    if (st.nuota && !V.dentro) y = V.W.yLago - GALLA; const ex = x - a.p.x, ez = z - a.p.z, e = Math.hypot(ex, ez), salto = e > 5 || Math.abs(y - a.y) > 4, x0 = a.p.x, z0 = a.p.z, y0 = a.y; if (salto) { if (a.d < 40) fx.stelle(a.p.x, a.y + .8, a.p.z, 10, LUCI, 1.6); a.p.set(x, y, z); a.y = y; a.yaw = g.yp = yaw; if (a.d < 40) fx.stelle(x, y + .8, z, 10, LUCI, 1.6); } else { a.p.x = dm(a.p.x, x, 20, dt); a.p.z = dm(a.p.z, z, 20, dt); a.y = dm(a.y, y, 22, dt); a.p.y = a.y; a.yaw = wrap(a.yaw + wrap(yaw - a.yaw) * (1 - Math.exp(-16 * dt))); }
    const v = salto ? 0 : Math.hypot(a.p.x - x0, a.p.z - z0) / Math.max(dt, .001), siede = st.siede, aria = st.aria && !siede, nuota = st.nuota && !siede, w = V.dentro ? -99 : V.F.acqua(a.p.x, a.p.z); a.vel = siede ? 0 : dm(a.vel, Math.min(v, 8), 14, dt); if (a.vel < .06) a.vel = 0; a.vy = dm(a.vy, salto ? 0 : (a.y - y0) / Math.max(dt, .001), 16, dt); a.d = Math.hypot(a.p.x - V.pl.p.x, a.p.z - V.pl.p.z); a.cammina = !aria && !nuota && !siede && a.vel > .5; const vicino = a.d < 26, u = a.st;
    if (st !== u) { if (aria && !u.aria) g.salta(); if (!aria && u.aria) { g.atterra(.6); if (vicino && !nuota) fx.polvere(a.p.x, a.y, a.p.z, 5, .3); } if (nuota && !u.nuota && vicino) fx.tuffo(a.p.x, w, a.p.z, u.aria ? .9 : .4); if (!siede && u.siede) g.atterra(.4); if (siede !== u.siede) { if (a.posto?.chi === a.id) a.posto.chi = null; a.posto = null; a.sede = null; if (siede === 1) { a.sede = { ay: st.y - .22 }; this._cede(a, st.x, st.z); } } a.st = st; }
    if (st.dorme && g.emo !== 'dorme') g.fai('dorme', 90); else if (!st.dorme && g.emo === 'dorme') g.emo = null; if (g.emo === 'balla' && a.vel > .6) g.emo = null;
    if (a.nasce < 1) { const k = a.nasce = Math.min(1, a.nasce + dt / .42), q = k - 1; g.scala = Math.max(.01, 1 + 2.2 * q * q * q + 1.2 * q * q) * g.misura; } if (a.frase && (a.tF -= dt) <= 0) a.frase = null; if (a.tS > 0) a.tS -= dt;
    g.guarda = null; if (a.d < 3.6 && a.vel < .4 && !nuota) { const pl = V.pl; g.guarda = { x: pl.p.x, y: pl.y + .98 * pl.g.scala, z: pl.p.z }; } g.pos.set(a.p.x, a.y, a.p.z); g.yaw = a.yaw; g.suolo = siede ? a.y - (siede === 1 ? .02 : 0) : nuota || w > a.y + .3 ? a.y - 9 : aria ? V.F.quota(a.p.x, a.p.z, a.y + .2) : a.y; g.passo(dt, { vel: aria ? a.vel * .4 : a.vel, aria, vy: a.vy, nuota, siede: siede || undefined, tiene: st.tiene ? 'due' : null });
    const np = Math.floor(g.fase / Math.PI); if (np !== a.nP) { a.nP = np; if (a.cammina && vicino) { if (w > a.y + .05) fx.anello(a.p.x, w, a.p.z, .9, .6, .5); else if (a.vel > 3.6) fx.polvere(a.p.x - Math.sin(a.yaw) * .2, a.y, a.p.z - Math.cos(a.yaw) * .2, 1, .2); } } if (nuota && vicino && (a.tO = (a.tO || 0) - dt * (1 + a.vel)) < 0) { a.tO = 1; fx.anello(a.p.x, w, a.p.z, 1.5, 1.1, .6); }
  }

  /** chi gioca davvero ha la precedenza sui posti a sedere: chi è di passaggio si alza */
  _cede(a, x, z) { const V = this.V; for (const S of V.dentro ? V.dentro.sedili : V.sedute || []) { if (Math.hypot(S.x - x, S.z - z) > .4) continue; const o = S.chi; if (o?.alzati && !V.dentro) { o.alzati(); o.prossimo?.(this.pa.espl.L, this.pa.espl.sera()); } if (!S.chi) { S.chi = a.id; a.posto = S; } return; } }

  // ---- ogni fotogramma ---------------------------------------------------------------------------------------
  passo(dt) {
    const { V, pa } = this, pl = V.pl, o = G.s.opz.rete; this.t += dt; if (this.stato === 'spento' && o) this.accendi(); if (this.tM > 0) this.tM -= dt; if (this.io && (this.io.T -= dt) <= 0) this.io = null; if (!this.r) return; if (o === 2) return void this._chiede(dt); if (o !== 1) return;
    this.giu = this.r.connected() ? 0 : this.giu + dt; if (this.giu > 8 && this.figure().length) this.svuota(); this._invia(dt); if ((this.tV = (this.tV || 0) - dt) < 0 && this.giu < 8) { this.tV = .3; this._scegli(); }
    let b = null, q = 2.05; for (const p of this.P.values()) { const a = p.a; if (!a) continue; this._muovi(p, a, dt); if (a.d < q && Math.abs(a.y - pl.y) < 1.5) { q = a.d; b = a; } } this.vic = b; const L = this.guarda; if (L) { if ((L.t -= dt) <= 0) { this.guarda = null; pl.g.guarda = null; } else if (!pa.dialogo.a) pl.g.guarda = { x: L.a.p.x, y: L.a.y + .95, z: L.a.p.z }; }
    const k = pa.meta?.chi && this.P.get(pa.meta.chi); if (pa.meta?.chi && (this.tG = (this.tG || 0) - dt) < 0) { this.tG = 1; if (!k || k.q.luogo !== 'm') { pa.meta = null; V.scia.guida(null); } else { const s = k.a ? k.a.p : k.buf.at(-1); if (Math.hypot(s.x - pa.meta.x, s.z - pa.meta.z) > 1.5) { pa.meta.x = s.x; pa.meta.z = s.z; pa.meta.y = s.y; V.scia.guida({ x: s.x, y: s.y, z: s.z }); } } } this._ora(dt);
  }
  /** in compagnia il cielo è uno solo: l'ora di ognuno scivola verso quella comune, senza toccare il conto dei giorni */
  _ora(dt) { const n = this.lista().length; if (!n || !(G.s.amici.orione || G.s.tempo > 240) || this.V.dentro?.occupato || ui.dlg) return; const e = (((-G.s.sfas - this.sc) % 24) + 36) % 24 - 12, m = Math.abs(e); if (m < .004) { this.sc += e; return; } if (m > 1 && !this.detto) { this.detto = 1; ui.toast({ t: 'Il cielo si mette all’ora di tutti', s: 'Quando siete insieme, il sole è lo stesso.', ic: 'clock', ms: 4600 }); } this.sc += Math.sign(e) * Math.min(m, cl(m * .9, .12, 1.5) * dt); }
  usi(A) { const io = this; A.aggiungi({ id: 'gioc', pos: () => { const a = io.vic; return a ? { x: a.p.x, y: a.sede ? a.sede.ay : a.y, z: a.p.z } : LONTANO; }, r: 1.95, h: 1.72, peso: -.12, t: () => (io.vic?.tS > 0 ? 'Parla con ' : 'Saluta ') + (io.vic?.nome || ''), get ic() { return io.vic?.tS > 0 ? 'chat' : 'hand'; }, se: () => !!io.vic && !io.pa.gente.parlante && !io.pa.gara.viva, fn: () => { const a = io.vic; if (!a) return; if (a.tS > 0) ui.open('gesti', { t: 'frasi', chi: a.pers.k }); else io.saluta(a.pers); } }); }
  mostra(scelto) {
    const V = this.V, pl = V.pl; if (this.pa.gente.parlante) return; const T_G = (a, y, o) => { const s = V.schermo(a.x, y, a.z); if (!s || s.x < -80 || s.x > V.R.L + 80 || s.y < 0 || s.y > V.R.A + 60) return; o(s); };
    for (const p of this.P.values()) { const a = p.a; if (!a || a.d > 26) continue; const q = p.q, f = FA[q.fa]; T_G(a.p, a.y + (a.st.siede === 1 ? 1.2 : a.st.siede ? 1.28 : a.st.nuota ? 1.62 : 1.52) * a.g.scala + (q.look.hat ? .16 : 0), s => ui.tag(a.id, { n: scelto === 'gioc' && this.vic === a ? '' : a.nome, r: f && a.d < 9 ? f[1] : capo(p) && !(scelto === 'gioc' && this.vic === a) ? 'Admin' : '', say: a.frase, cls: capo(p) ? 'ad' : 'pg', x: s.x, y: s.y, d: s.d, s: cl(13 / s.d, .66, 1), a: cl((a.frase ? 30 : 25) - a.d) })); }
    if (this.io || G.admin) T_G(pl.p, pl.y + (pl.seduto ? 1.2 : 1.52) * pl.g.scala + (G.s.look.hat ? .16 : 0), s => ui.tag('io', { say: this.io?.t, n: G.admin ? G.s.nome : '', r: G.admin && !this.io ? 'Admin' : '', cls: G.admin ? 'ad' : 'pg', x: s.x, y: s.y, d: s.d, s: cl(13 / s.d, .66, 1) })); // la propria targa la vede solo chi amministra
  }
  /** chi c'è attorno, per la vista periferica */
  vicini() { const l = this.luogo(); return this.lista().filter(p => p.q.luogo === l && p.buf.length).slice(0, 24).map(p => { const s = p.a ? p.a.p : p.buf.at(-1); return { id: p.k, x: s.x, z: s.z, look: p.q.look }; }); }
  segni() { return this.lista().filter(p => p.q.luogo === 'm').slice(0, 40).map(p => { const s = p.a ? p.a.p : p.buf.at(-1); return ['g_' + p.k, s.x, s.z, '#12a5b8']; }); }
}
