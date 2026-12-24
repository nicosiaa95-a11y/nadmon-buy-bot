// Stato del gioco e salvataggio. G.s è l'unica parte che si salva: dati semplici, con numero di versione e copia di riserva.
import { emit, clamp, hash } from './core/util.js';
import { codice, daCodice } from './data/aspetto.js';
import { aCaso } from './data/gente.js';
import { daVecchio, codiceDaVecchio } from './data/vecchio.js';
import { MOBILI, MISURE, FINITURE } from './data/furniture.js';

export const VERSION = 3, KEY = 'nebula-rift', BAK = 'nebula-rift-bak';
export const G = { s: null, t: 0, dt: 0, scena: 'titolo', world: null, home: null, pl: null, rig: null, audio: null, ui: null, gfx: null, q: null, test: false };

export const fresh = () => ({
  version: VERSION, id: Math.random().toString(36).slice(2, 12), nome: '', nato: Date.now(), agg: 0, tempo: 0,
  look: aCaso(), guardaroba: [], capo: 0, gemme: 30, semi: 0, // capo: chi amministra il Rift ha già ricevuto il suo personaggio
  tappa: 'inizio', fatti: {}, stelle: {}, salutati: 0, avviso: 0, // avviso: l'ultimo messaggio dell'admin già letto
  ricordi: [], gara: 0, side: {},
  casa: { misura: 0, muro: 0, pav: 0, est: [-1, -1, -1, -1], mobili: [], pub: 1, mod: 0 }, inv: { tappeto: 1, lampada: 1 },
  opz: { q: 'auto', hz: 60, fps: 0, musica: .7, suoni: .8, parlato: .8, sens: 1, inv: 0, segue: 1, moto: 1, testo: 1, voci: 1, perif: 1, rete: 2 }, pos: null, visti: [], nasc: [], // rete: 1 insieme, 0 da soli, 2 ancora da chiedere; nasc = giocatori nascosti
  sfas: 0, sf0: null,
  miss: { fatte: {}, tot: 0, serie: 0, ultimo: 0, link: [], conto: '', post: '', bozza: null, miei: [], bac: 2, messo: '' }, // missioni fuori dal Rift: giorno in cui si è fatta ognuna, giorni di fila, post già usati, l'ultimo del giorno, quello che si sta scrivendo; miei = i propri post recenti, bac = metterli in bacheca (1 sì, 0 no, 2 ancora da chiedere), messo = l'ultimo arrivato in archivio
  amici: {}, conta: {}, oggi: { g: 0, pacchi: 2, dest: '', presi: [], visti: [] }, // abitanti (amicizia 0–5), cose raccolte, ciò che riparte a ogni giorno del Rift
});
// Migrazioni: ognuna porta dalla versione n alla n+1. Non si cancellano mai.
const MIG = {
  1: d => { d.casa.pub ??= 1; d.guardaroba ??= []; return d; },
  2: d => { d.look = daVecchio(d.look); d.guardaroba = (Array.isArray(d.guardaroba) ? d.guardaroba : []).filter(c => typeof c === 'string').map(codiceDaVecchio); for (const k in d.side || {}) if (d.side[k] !== 'ok') delete d.side[k]; delete d.abiti; delete d.segui; return d; },
};
const num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
// est = colori di fuori (muri, tetto, porta, tende): indice delle tinte, -1 = com'era; [0,4,10,0] è il vecchio valore di partenza
export const cleanHome = h => { const c = { misura: 0, muro: 0, pav: 0, est: [-1, -1, -1, -1], mobili: [], pub: 1, mod: 0, ...(h && typeof h === 'object' ? h : {}) }; c.misura = Math.round(num(c.misura, 0, MISURE.length - 1, 0)); c.muro = Math.round(num(c.muro, 0, FINITURE.muro.length - 1, 0)); c.pav = Math.round(num(c.pav, 0, FINITURE.pav.length - 1, 0)); c.est = String(c.est) === '0,4,10,0' ? [-1, -1, -1, -1] : [0, 1, 2, 3].map(i => Math.round(num(c.est?.[i], -1, 15, -1))); c.pub = c.pub ? 1 : 0; c.mod = Math.round(num(c.mod, 0, 4, 0));
  c.mobili = (Array.isArray(c.mobili) ? c.mobili : []).filter(m => Array.isArray(m) && MOBILI[m[0]]).slice(0, 70).map(m => [m[0], num(m[1], -6, 6, 0), num(m[2], -6, 6, 0), Math.round(num(m[3], 0, 7, 0)), Math.round(num(m[4], 0, 15, 0)), ...(m[5] ? [1] : [])]); return c; };
export function validate(d) {
  const f = fresh(), o = { ...f, ...d }; o.version = VERSION; if (!/^[a-z0-9]{4,12}$/.test(o.id)) o.id = f.id; o.nome = String(o.nome || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 16); o.look = daCodice(codice(o.look && typeof o.look === 'object' ? o.look : f.look)); o.capo = o.capo ? 1 : 0; o.gemme = Math.round(num(o.gemme, 0, 999999, 0)); o.semi = Math.round(num(o.semi, 0, 99999, 0)); o.salutati = Math.round(num(o.salutati, 0, 999, 0)); o.avviso = num(o.avviso, 0, 1e14, 0); o.tempo = num(o.tempo, 0, 1e9, 0); o.gara = num(o.gara, 0, 9999, 0);
  for (const [k, m] of [['ricordi', 80], ['visti', 80], ['guardaroba', 400]]) o[k] = Array.isArray(o[k]) ? [...new Set(o[k].filter(x => typeof x === 'string' && x.length < m))] : f[k]; o.guardaroba = o.guardaroba.filter(c => c[0] === 'P').slice(0, 24);
  for (const k of ['fatti', 'stelle', 'side', 'inv']) o[k] = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : {}; for (const k in o.inv) { const n = Math.round(num(o.inv[k], 0, 99, 0)); if (n && MOBILI[k]) o.inv[k] = n; else delete o.inv[k]; } o.casa = cleanHome(o.casa); o.opz = { ...f.opz, ...(o.opz || {}) }; for (const k of ['musica', 'suoni', 'parlato', 'moto']) o.opz[k] = num(o.opz[k], 0, 1, f.opz[k]); o.opz.sens = num(o.opz.sens, .3, 2.5, 1); o.opz.testo = num(o.opz.testo, .85, 1.4, 1); if (!['auto', 'bassa', 'media', 'alta'].includes(o.opz.q)) o.opz.q = 'auto'; o.opz.hz = o.opz.hz === 0 ? 0 : 60; o.opz.voci = [0, 1, 2].includes(o.opz.voci) ? o.opz.voci : 1; o.opz.rete = [0, 1, 2].includes(o.opz.rete) ? o.opz.rete : 2; o.nasc = (Array.isArray(o.nasc) ? o.nasc : []).filter(x => typeof x === 'string' && /^[a-z0-9]{4,12}$/.test(x)).slice(-60); for (const k of ['fps', 'inv', 'segue']) o.opz[k] = o.opz[k] ? 1 : 0; o.sfas = num(o.sfas, 0, 1e7, 0); o.sf0 = num(o.sf0, 0, 24, o.sfas % 24); if (!STEPS.includes(o.tappa)) o.tappa = 'inizio'; if (!Array.isArray(o.pos) || o.pos.some(v => !Number.isFinite(v))) o.pos = null;
  for (const [k, m] of [['amici', 5], ['conta', 999]]) { const q = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : {}; o[k] = {}; for (const i in q) if (/^[a-z]{2,16}$/.test(i)) o[k][i] = num(q[i], 0, m, 0); } for (const k in o.side) if (o.side[k] !== 'ok') delete o.side[k];
  { const q = o.miss && typeof o.miss === 'object' ? o.miss : {}, n = v => Math.round(num(v, 0, 1e6, 0)); o.miss = { miei: (Array.isArray(q.miei) ? q.miei : q.post ? [q.post] : []).filter(x => typeof x === 'string' && /^\d{15,20}$/.test(x)).slice(0, 7), bac: [0, 1, 2].includes(q.bac) ? q.bac : 2, messo: /^\d{15,20}$/.test(q.messo || '') ? q.messo : '', fatte: {}, tot: n(q.tot), serie: n(q.serie), ultimo: n(q.ultimo), link: (Array.isArray(q.link) ? q.link : []).filter(x => /^\d{8,20}$/.test(x)).slice(-120), conto: /^[A-Za-z0-9_]{1,15}$/.test(q.conto || '') ? q.conto : '', post: /^\d{8,20}$/.test(q.post || '') ? q.post : '', bozza: q.bozza && typeof q.bozza.t === 'string' ? { g: n(q.bozza.g), i: n(q.bozza.i) % 9, t: q.bozza.t.slice(0, 900), fine: n(q.bozza.fine) & 3, via: q.bozza.via ? 1 : 0 } : null }; for (const k in q.fatte || {}) if (/^[a-z]{2,12}$/.test(k) && Number.isFinite(q.fatte[k])) o.miss.fatte[k] = n(q.fatte[k]); }
  { const q = o.oggi && typeof o.oggi === 'object' ? o.oggi : {}, L = (a, m) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && x.length < 24).slice(0, m); o.oggi = { g: Math.round(num(q.g, 0, 1e7, 0)), pacchi: Math.round(num(q.pacchi, 0, 4, 2)), dest: /^[a-z]{0,16}$/.test(q.dest || '') ? q.dest || '' : '', presi: L(q.presi, 200), visti: L(q.visti, 20) }; } return o;
}
export const STEPS = ['inizio', 'trova', 'colonia', 'casa', 'cuccia', 'marea', 'stelle', 'porta', 'fine'];
export function parse(txt) {
  let d; try { d = JSON.parse(txt); } catch { return { err: 'corrotto' }; } if (!d || typeof d !== 'object' || !Number.isInteger(d.version)) return { err: 'corrotto' };
  if (d.version > VERSION) return { err: 'nuovo' }; while (d.version < VERSION) { const v = d.version; if (!MIG[v]) return { err: 'corrotto' }; d = MIG[v](d); d.version = v + 1; } return { s: validate(d) };
}
let mem = {}; const ls = { get(k) { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { mem[k] = v; return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } delete mem[k]; } };
export function load() { // → {s, nota}: la copia di riserva copre un salvataggio illeggibile
  const a = ls.get(KEY), b = ls.get(BAK), A = a ? parse(a) : null, B = b ? parse(b) : null; if (A?.s) return { s: A.s }; if (A?.err === 'nuovo') { G.ro = true; return { s: fresh(), nota: 'nuovo' }; } if (B?.s) return { s: B.s, nota: 'riserva' }; return { s: fresh(), nota: a ? 'corrotto' : 'vuoto' };
}
let last = 0; export let salvato = true;
export function save(force) { // al massimo uno ogni 4 secondi, salvo richiesta esplicita
  if (!G.s || G.ro || G.scena === 'titolo' || G.scena === 'crea') return false; const n = performance.now(); if (!force && n - last < 4000) return false; last = n; G.s.agg = Date.now(); const txt = JSON.stringify(G.s); const old = ls.get(KEY); if (old && old !== txt && parse(old).s) ls.set(BAK, old); salvato = ls.set(KEY, txt); emit('saved', G.s); return salvato;
}
export const wipe = () => { ls.del(KEY); ls.del(BAK); };
export const exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(G.s))));
export const importSave = t => { try { return parse(decodeURIComponent(escape(atob(String(t).trim())))); } catch { return { err: 'corrotto' }; } };

// ---- possesso ed economia ---------------------------------------------------------------------
export function earn(n, from) { G.s.gemme += n; emit('gemme', { n, from }); }
export function spend(n) { if (G.s.gemme < n) return false; G.s.gemme -= n; emit('gemme', { n: -n }); return true; }
export function giveItem(id, n = 1, quiet) { G.s.inv[id] = (G.s.inv[id] || 0) + n; if (!quiet) emit('toast', { t: MOBILI[id].n + (n > 1 ? ' ×' + n : ''), s: 'Nuovo arredo per la casa', ic: 'sofa' }); emit('inv'); }
export const fatto = k => !!G.s.fatti[k];
export const segna = (k, v = 1) => { G.s.fatti[k] = v; };
// Gradi con i nomi dei badge del sito, qui guadagnati giocando
export const GRADI = [['NCAT', 0], ['Kitten', 3], ['Moon Cat', 8], ['Diamond Paws', 14], ['Galaxy Holder', 21], ['Nebula Legend', 30]];
export const punti = s => STEPS.indexOf(s.tappa) + Object.keys(s.stelle).length * 2 + s.ricordi.length + Object.values(s.side).filter(v => v === 'ok').length * 2 + (s.gara ? 1 : 0) + Math.floor(s.visti.length / 4) + Math.floor(s.miss.tot / 2) + Math.floor(Object.values(s.amici).reduce((a, b) => a + b, 0) / 6);
export const grado = s => { const p = punti(s); let r = 0; GRADI.forEach(([, m], i) => { if (p >= m) r = i; }); return { i: r, n: GRADI[r][0], p, next: GRADI[r + 1] }; };
