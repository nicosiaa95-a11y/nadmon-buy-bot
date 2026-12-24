// Che cosa sanno gli altri di chi gioca, in meno di mezzo kilobyte: posizione, aspetto, gesti e frasi pronte.
// Qui si scrive e si controlla. Quello che arriva da fuori non è fidato: nel gioco entra solo ciò che esce da leggi().
import { codice, daCodice } from '../data/aspetto.js';
import { IDS } from '../data/furniture.js';
import { cleanHome } from '../state.js';
import { hashStr } from '../core/util.js';
export const VP = 2; // versione del protocollo: chi ne parla un'altra non si vede
export const EMO = ['saluta', 'balla', 'gioia', 'pensa', 'applaude', 'prende', 'mostra', 'spavento', 'dorme', 'eroe', 'fianchi'], UMORI = ['calmo', 'felice', 'triste', 'arrabbiato', 'sorpreso', 'dubbio'];
/** che cosa sta facendo: l'icona sopra la testa e le parole nell'elenco */
export const FA = [null, ['chat', 'Sta parlando con qualcuno'], ['menu', 'Guarda il menu'], ['sofa', 'Sta arredando'], ['shirt', 'Si sta cambiando'], ['moon', 'Torna subito']];
/** richieste rivolte a una persona sola */
export const A_TE = { saluto: 1, casa: 2, invito: 3 };
/** Solo frasi pronte: niente testo libero fra sconosciuti. Si trasmette il numero, quindi l'ordine non cambia mai: le nuove vanno in fondo. */
export const FRASI = [
  ['ciao', 'Ciao!'], ['ciao', 'Che bello averti qui!'], ['ciao', 'Come va?'], ['ciao', 'Bello vederti!'], ['ciao', 'A presto!'], ['ciao', 'Devo andare, ciao!'], ['ciao', 'Grazie!'], ['ciao', 'Scusa!'],
  ['idee', 'Vieni con me!'], ['idee', 'Aspettami!'], ['idee', 'Seguimi, ti faccio vedere un posto.'], ['idee', 'Facciamo una corsa?'], ['idee', 'Un tuffo?'], ['idee', 'Ci sediamo un po’?'], ['idee', 'Andiamo al molo!'], ['idee', 'Andiamo a sentire Eco!'], ['idee', 'Vieni a casa mia?'], ['idee', 'Posso venire a casa tua?'], ['idee', 'Una foto insieme?'],
  ['poi', 'Sì!'], ['poi', 'No, grazie.'], ['poi', 'Magari dopo.'], ['poi', 'Arrivo!'], ['poi', 'Che bello!'], ['poi', 'Ah ah ah!'], ['poi', 'Davvero?'], ['poi', 'Non lo so.'], ['poi', 'Un momento.'],
  ['rift', 'Guarda il lago!'], ['rift', 'Che cielo!'], ['rift', 'Il lago sta salendo.'], ['rift', 'Il lago sta scendendo.'], ['rift', 'Il pianeta è vicinissimo!'], ['rift', 'Bei vestiti!'], ['rift', 'Bello il tuo zaino!'], ['rift', 'Che bella casa!'], ['rift', 'Hai già scritto il post di oggi?'], ['rift', 'Ho trovato un seme di luce!'], ['rift', 'Non trovo più la strada.'], ['rift', 'Questo è il mio posto preferito.'],
];
export const GRUPPI = [['ciao', 'Saluti', 'hand'], ['idee', 'Proposte', 'flag'], ['poi', 'Risposte', 'chat'], ['rift', 'Il Rift', 'aurora']];
const intero = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, cl = (x, a, b) => x < a ? a : x > b ? b : x;
/** nomi leggibili: via caratteri di controllo, invisibili o che capovolgono la scrittura, e le pile di accenti */
export const nomePulito = s => [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/gu, ' ').trim()].slice(0, 16).join('');
export const idPulito = s => typeof s === 'string' && /^[a-z0-9]{4,12}$/.test(s) ? s : null;

// ---- posizione: [x, y, z in centimetri, verso in centesimi di radiante, velocità in decimi, bandiere, orologio di chi manda in millisecondi] ------
const F = { aria: 1, nuota: 2, siede: 4, dorme: 32, tiene: 64 };
export const scriviPos = (o, t) => [Math.round(o.x * 100), Math.round(o.y * 100), Math.round(o.z * 100), Math.round(o.yaw * 100), Math.round(o.vel * 10), (o.aria ? F.aria : 0) | (o.nuota ? F.nuota : 0) | (o.siede & 7) * F.siede | (o.dorme ? F.dorme : 0) | (o.tiene ? F.tiene : 0), Math.round(t)];
/** dentro una stanza si sta attorno a (400, 400); nel villaggio fra −72 e 72 */
export function leggiPos(p, dentro) {
  if (!Array.isArray(p) || p.length !== 7 || !p.every(Number.isInteger)) return null; const [x, y, z, a, v, f, t] = p, c = dentro ? 40000 : 0, r = dentro ? 800 : 7200;
  if (Math.abs(x - c) > r || Math.abs(z - c) > r || y < -800 || y > 4000 || Math.abs(a) > 700 || v < 0 || v > 120 || f < 0 || f > 127 || t < 0 || t > 1e12) return null;
  return { x: x / 100, y: y / 100, z: z / 100, yaw: a / 100, vel: v / 10, aria: !!(f & F.aria), nuota: !!(f & F.nuota), siede: Math.min(4, f / F.siede & 7), dorme: !!(f & F.dorme), tiene: !!(f & F.tiene), t };
}

// ---- casa: otto caratteri a mobile, al massimo mezzo kilobyte ------------------------------------------------------------------------------------
const B = (n, k) => Math.round(n).toString(36).padStart(k, '0'), D = s => parseInt(s, 36);
export const scriviCasa = c => '1' + B(c.misura + 3 * (c.mod || 0), 1) + B(c.muro, 1) + B(c.pav, 1) + c.est.map(i => B(i + 1, 1)).join('') + c.mobili.map(m => B(IDS.indexOf(m[0]), 2) + B(cl(m[1] * 100 + 600, 0, 1200), 2) + B(cl(m[2] * 100 + 600, 0, 1200), 2) + B(m[3] & 7, 1) + B((m[4] & 15) + (m[5] ? 16 : 0), 1)).join('');
export function leggiCasa(s) {
  if (typeof s !== 'string' || !/^1[0-9a-z]{7}([0-9a-z]{8}){0,70}$/.test(s)) return null; const c = { misura: D(s[1]) % 3, mod: D(s[1]) / 3 | 0, muro: D(s[2]), pav: D(s[3]), est: [4, 5, 6, 7].map(i => D(s[i]) - 1), mobili: [], pub: 1 };
  for (let i = 8; i < s.length; i += 8) { const id = IDS[D(s.slice(i, i + 2))], t = D(s[i + 7]); if (id) c.mobili.push([id, (D(s.slice(i + 2, i + 4)) - 600) / 100, (D(s.slice(i + 4, i + 6)) - 600) / 100, D(s[i + 6]), t & 15, ...(t & 16 ? [1] : [])]); } return cleanHome(c);
}
/** il numero che cambia quando cambia la casa; '0' = chiusa alle visite */
export const siglaCasa = s => (hashStr(s) || 1).toString(36);
export const lookCorto = codice;

// ---- bacheca: [conto X oppure '', giorni di fila, numero del post, …] dal più recente. Il link lo costruisce il gioco, quindi da fuori entrano solo un nome di conto e delle cifre --------------
export const CONTO_X = /^[A-Za-z0-9_]{1,15}$/, POST_X = /^\d{15,20}$/;
export function leggiPost(v, max = 7) {
  if (!Array.isArray(v) || v.length < 3 || v.length > 2 + max || typeof v[0] !== 'string' || !(v[0] === '' || CONTO_X.test(v[0])) || !intero(v[1], 0, 9999)) return null; const post = v.slice(2); return post.every(p => typeof p === 'string' && POST_X.test(p)) ? { conto: v[0], serie: v[1], post } : null;
}

const LUOGO = /^(m|c:[a-z0-9]{4,12}|p:[a-z]{2,16})$/, SEQ = 1e9, vuoto = [];
const coppia = (v, max) => Array.isArray(v) && intero(v[0], 0, max) && intero(v[1], 1, SEQ) ? v : null;
/** presenza grezza di un altro → dati controllati, oppure null se non è (ancora) nel gioco. era = lettura di prima: le parti rimaste uguali si riusano */
export function leggi(r, era = null) {
  if (!r || typeof r !== 'object' || r.v !== VP) return null; const g = era?.g || vuoto, id = idPulito(r.i), luogo = typeof r.d === 'string' && LUOGO.test(r.d) ? r.d : null; if (!id || !luogo) return null;
  const p = era && r.p === g.p && r.d === g.d ? era.p : leggiPos(r.p, luogo !== 'm'); if (!p) return null; const o = { g: r, id, luogo, p };
  o.nome = era && r.n === g.n ? era.nome : nomePulito(typeof r.n === 'string' ? r.n.slice(0, 80) : '') || 'Ospite'; o.lk = typeof r.l === 'string' && r.l[0] === 'P' && r.l.length <= 400 ? r.l : ''; o.look = era && era.lk === o.lk ? era.look : daCodice(o.lk);
  o.umore = intero(r.u, 0, UMORI.length - 1) ? UMORI[r.u] : 'calmo'; o.fa = intero(r.a, 0, FA.length - 1) ? r.a : 0; o.casa = typeof r.o === 'string' && /^[0-9a-z]{1,7}$/.test(r.o) ? r.o : '0';
  o.e = coppia(r.e, EMO.length - 1); o.durata = o.e && intero(r.e[2], 1, 99) ? r.e[2] / 10 : 2.4; o.f = coppia(r.f, FRASI.length - 1); o.r = Array.isArray(r.r) && typeof r.r[0] === 'string' && r.r[0].length < 40 && intero(r.r[1], 1, 3) && intero(r.r[2], 1, SEQ) ? r.r : null; o.h = typeof r.h === 'string' && r.h.length <= 600 ? r.h : null; o.x = era && r.x === g.x ? era.x : leggiPost(r.x, 3); return o;
}
