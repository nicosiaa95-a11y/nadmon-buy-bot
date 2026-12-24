// L'archivio del Rift: ciò che resta quando si chiude la pagina. La bacheca con i post di tutti, il tema scelto dall'admin, il suo messaggio.
// Tre strade, come per la stanza: il database della pagina su claude.ai, il server proprio (game/server), oppure niente. Senza archivio la bacheca mostra il proprio post e quelli di chi è collegato adesso.
// Da fuori non entra nulla così com'è: nomi puliti, cifre, testi corti. I link ai post li costruisce il gioco.
import { G, save } from '../state.js';
import { ui } from '../ui/ui.js';
import { emit, on } from '../core/util.js';
import { codice, daCodice } from '../data/aspetto.js';
import { oggi, serie, nato } from '../gioco/missioni.js';
import { nomePulito, leggiPost } from './protocollo.js';

/** stato: cerco · tardi (non risponde da un po') · dentro · solo (qui non c'è). capo = chi amministra; scrive = si può lasciare il proprio post in archivio? (null = non si sa ancora) */
export const B = { stato: 'cerco', post: new Map(), temi: {}, avviso: null, tolti: new Set(), capo: null, scrive: null };
let D = null, io = null, tAv = 0, firmo = 0, eraP = '', miei = null;
const semplice = v => v !== null && typeof v === 'object' && !Array.isArray(v), avvisa = () => emit('bacheca');
/** testo scritto dall'admin: una riga, senza caratteri invisibili, lungo quanto deve */
export const riga = (t, max) => [...String(t ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/gu, ' ').trimStart()].slice(0, max).join('');

// ---- ciò che arriva --------------------------------------------------------------------------------------
const voce = (k, r) => { if (!semplice(r)) return null; const p = leggiPost(r.x); if (!p) return null; const lk = typeof r.l === 'string' && r.l[0] === 'P' && r.l.length <= 400 ? r.l : ''; return { k, i: typeof r.i === 'string' ? r.i : '', nome: nomePulito(typeof r.n === 'string' ? r.n.slice(0, 80) : '') || 'Ospite', lk, ...p }; };
const LETTURE = {
  capo: r => semplice(r) && typeof r.id === 'string' ? { id: r.id, nome: nomePulito(r.n) || 'Admin', lk: typeof r.l === 'string' && r.l[0] === 'P' && r.l.length <= 400 ? r.l : '' } : null,
  temi: r => { const o = {}; if (semplice(r)) for (const g in r) { const q = r[g]; if (!/^\d{5}$/.test(g) || !semplice(q)) continue; const t = riga(q.t, 40), a = (Array.isArray(q.a) ? q.a : []).slice(0, 3).map(x => riga(x, 140)).filter(x => x.trim()); if (t && a.length) o[g] = [t, a]; } return o; },
  avviso: r => { const t = semplice(r) && Number.isFinite(r.d) ? riga(r.t, 160) : ''; return t ? { t, d: r.d } : null; },
  tolti: r => new Set((Array.isArray(r?.l) ? r.l : []).filter(x => typeof x === 'string' && /^\d{15,20}$/.test(x)).slice(-400)),
};
/** il registro dell'admin: un documento per argomento */
function registro(k, r) { if (!LETTURE[k]) return; B[k] = LETTURE[k](r); if (k === 'temi') G.temi = B.temi; if (k === 'avviso') annuncia(); }
function posti(L) { B.post = new Map(); for (const [k, r] of L) { const v = voce(k, r); if (v) B.post.set(k, v); } }
/** il messaggio dell'admin si legge una volta, in un momento tranquillo; poi resta in cima alla bacheca */
function annuncia() {
  const a = B.avviso; clearTimeout(tAv); if (!a || !G.s || a.d <= G.s.avviso || Date.now() - a.d > 6048e5) return; if (G.admin) { G.s.avviso = a.d; return; }
  if (G.scena !== 'mondo' || G.s.tempo < 30 || document.hidden || ui.stack.length || ui.dlg || ui.modal || ui.cine) { tAv = setTimeout(annuncia, 1500); return; } G.s.avviso = a.d; save(true); emit('avviso'); ui.toast({ t: (B.capo?.nome || 'L’admin') + ' a tutto il Rift', s: a.t, ic: 'star', ms: 9000 });
}

// ---- le due strade: ognuna ascolta, scrive il proprio post e, per l'admin, il registro -------------------------------
function pagina(db) {
  const viste = new Set(), confermata = (k, s) => { if (s.metadata.fromCache || viste.has(k)) return; viste.add(k); if (viste.size === 2) { B.stato = 'dentro'; dopo(); } }, rotta = e => { console.warn('Archivio', e?.code || e); if (B.stato !== 'dentro') B.stato = 'solo'; B.scrive = false; D = null; avvisa(); };
  db.collection('rift').onSnapshot(s => { const M = new Map(s.docs.map(d => [d.id, d.data()])); for (const k in LETTURE) registro(k, M.get(k)); confermata('rift', s); avvisa(); }, rotta);
  db.collection('posts').orderBy('d', 'desc').limit(200).onSnapshot(s => { posti(s.docs.map(d => [d.id, d.data()])); confermata('posts', s); avvisa(); }, rotta);
  return { mio: v => db.doc('posts/' + io).set({ ...v, d: Date.now() }), via: () => db.doc('posts/' + io).delete(), registro: (k, v) => v ? db.doc('rift/' + k).set(v) : db.doc('rift/' + k).delete(), cancella: k => db.doc('posts/' + k).delete() };
}
/** cerca l'archivio, dopo aver saputo chi guarda: la risposta può tardare, il gioco non la aspetta */
export async function apriArchivio(prima) {
  const t = setTimeout(() => { if (B.stato === 'cerco') { B.stato = 'tardi'; avvisa(); } }, 10000); let db = null, u = null; await prima;
  try { const s = document.querySelector('meta[name="nc-server"]')?.content; if (s) { const { proprio } = await import('./registro.js'); D = await proprio(s, { registro, posti, dopo, avvisa }); io = D?.io || null; } else { [db, u] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (db) { io = G.io; B.scrive = io ? await Promise.resolve(u?.can?.('data.write')).catch(() => null) ?? null : false; D = pagina(db); } } } catch (e) { console.warn('Archivio', e?.code || e); }
  if (!D) { clearTimeout(t); B.stato = 'solo'; B.scrive = false; } avvisa();
}
/** la prima lettura completa: l'admin firma il registro, chi ha un post rimasto indietro lo consegna */
function dopo() { avvisa(); firma(); const q = G.s.miss; if (q.bac === 1 && q.miei[0] && q.messo !== q.miei[0]) metti(); }
/** chi amministra si fa riconoscere: gli altri confrontano questo nome con quello di chi è nella stanza. Si riscrive solo se è cambiato */
async function firma() { if (!G.admin || !io || !D || B.stato !== 'dentro' || !G.s.nome || firmo) return; const n = nomePulito(G.s.nome), l = codice(G.s.look), c = B.capo; if (c && c.id === io && c.nome === n && c.lk === l) return; firmo = 1; try { await D.registro('capo', { id: io, n, l }); } catch (e) { console.warn('Archivio', e?.code || e); } setTimeout(() => { firmo = 0; }, 20000); }
on('saved', () => { if (!ui.stack.length) firma(); }); // aspetto o nome cambiati: la firma segue, al massimo ogni venti secondi

// ---- il proprio post -------------------------------------------------------------------------------------
const mia = (q = G.s.miss) => ({ i: G.s.id, n: nomePulito(G.s.nome) || 'Ospite', l: codice(G.s.look), x: [q.conto, serie(), ...q.miei] });
/** ciò che vede chi è collegato: gli ultimi tre post, solo se si è detto di sì. Sempre lo stesso oggetto finché non cambia */
export function presenza() { const q = G.s.miss; if (q.bac !== 1 || !q.miei.length) return null; const L = [q.conto, serie(), ...q.miei.slice(0, 3)], k = L.join(); if (k !== eraP) { eraP = k; miei = L; } return miei; }
/** sì alla bacheca: da adesso ogni post timbrato ci va da solo. Torna vero se è rimasto in archivio */
export async function metti() {
  const q = G.s.miss; if (q.bac !== 1) { q.bac = 1; save(true); } avvisa(); if (!D || !io || !q.miei.length || B.scrive === false) return false; const id = q.miei[0];
  try { await D.mio(mia()); B.scrive = true; q.messo = id; save(true); return true; } catch (e) { if (e?.code === 'invalid_argument') B.scrive = false; console.info('Bacheca', e?.code || e); return false; } finally { avvisa(); }
}
export async function togli() { const q = G.s.miss; q.bac = 0; q.messo = ''; save(true); avvisa(); if (D && io && B.post.has(io)) try { await D.via(); } catch (e) { console.warn('Bacheca', e?.code || e); } }
on('missione', d => { if (G.s.miss.bac === 1 && G.s.miss.miei[0] === d.link?.id) metti(); });

// ---- la bacheca: archivio, chi è collegato adesso, il proprio ----------------------------------------------
/** una voce a persona, dalla più recente: {k, nome, look, conto, serie, post, mia, capo} */
export function bacheca() {
  const M = new Map(), visti = new Set(), nasc = G.s.nasc, s = v => BigInt(v.post[0]), entra = v => { if (nasc.includes(v.i) && !v.mia) return; const post = v.post.filter(p => !B.tolti.has(p)); if (!post.length) return; const e = M.get(v.k), n = { ...v, post }; if (!e || v.mia || s(n) > s(e)) M.set(v.k, n); };
  for (const v of B.post.values()) entra(v); for (const p of G.partita?.altri?.lista() || []) if (p.q.x) entra({ k: p.by || 'g_' + p.q.id, i: p.q.id, nome: p.q.nome, lk: p.q.lk, ...p.q.x, vivo: 1 });
  if (io) M.delete(io); if (G.s.miss.bac === 1 && G.s.miss.miei.length) { const v = voce(io || 'io', mia()); if (v) entra({ ...v, mia: 1 }); } // il proprio si legge dal salvataggio: è sempre il più aggiornato
  return [...M.values()].sort((a, b) => s(a) < s(b) ? 1 : -1).filter(v => { const c = v.post[0]; if (visti.has(c)) return false; visti.add(c); return Date.now() - nato(c) < 2592e6; }).slice(0, 90).map(v => ({ ...v, look: daCodice(v.lk), capo: !!B.capo && v.k === B.capo.id }));
}
/** la persona collegata è l'admin? Lo dice chi ospita la stanza, non lei */
export const capo = p => !!(p.by && B.capo && p.by === B.capo.id);

// ---- strumenti dell'admin: ogni scrittura può fallire, e chi chiama lo dice accanto al bottone --------------------------
const serve = () => { if (!D || !G.admin) throw Object.assign(new Error('Archivio non raggiungibile'), { code: 'unavailable' }); return D; };
/** titolo e inizi del tema di un giorno; senza titolo si torna allo spunto di serie. Si tengono solo i giorni da ieri in poi */
export async function salvaTema(g, t, a) { const d = serve(), o = {}; for (const k in B.temi) if (+k >= oggi() - 1 && +k !== g) o[k] = { t: B.temi[k][0], a: B.temi[k][1] }; if (t) o[g] = { t: riga(t, 40).trim(), a: a.map(x => riga(x, 140)).filter(x => x.trim()) }; await d.registro('temi', Object.keys(o).length ? o : null); firma(); }
export async function manda(t) { const d = serve(), v = riga(t, 160).trim(); await d.registro('avviso', v ? { t: v, d: Date.now() } : null); firma(); }
/** via dalla bacheca, per tutti: i numeri dei post restano segnati, così non tornano da soli */
export async function rimuovi(v) { const d = serve(); await d.registro('tolti', { l: [...B.tolti, ...v.post].slice(-400) }); if (B.post.has(v.k)) await d.cancella(v.k); }
