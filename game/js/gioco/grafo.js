// Interprete dei dialoghi, senza grafica: legge il grafo, valuta le condizioni, pesca le frasi e passa gli effetti a una lista chiusa di comandi. Lo usano il gioco e i test.
import { D, SALUTI, CHIACCHIERE, PACCHI } from '../data/dialogues.js';
const OP = { '=': (a, b) => String(a ?? '') === b, '!=': (a, b) => String(a ?? '') !== b, '>=': (a, b) => (+a || 0) >= +b, '<=': (a, b) => (+a || 0) <= +b, '>': (a, b) => (+a || 0) > +b, '<': (a, b) => (+a || 0) < +b };
export const parseCond = c => c ? c.split(' & ').map(t => { const m = t.trim().match(/^(!?)([a-z]+(?:\.[a-zA-Z]+)?)(?:(!=|>=|<=|=|>|<)([\w-]+))?$/); if (!m || (m[1] && m[3])) throw new Error('condizione non valida: ' + c); return { no: !!m[1], v: m[2], op: m[3], b: m[4] }; }) : [];
export const check = (c, vars) => parseCond(c).every(t => { const v = vars(t.v); return t.op ? OP[t.op](v, t.b) : !!v !== t.no; });
export const VARS = ['fase', 'fascia', 'aurora', 'luna', 'arc', 'nome', 'noti', 'mancano', 'semi', 'gemme', 'dest', 'oggi', 'consegna', 'pacchi', 'pronto', 'giu', 'record', 'suona', 'missione'], GRUPPI = ['a', 'n', 'q', 'f'];
export const COMANDI = ['q', 'gemme', 'semi', 'prendi', 'segna', 'apri', 'pacco', 'consegna', 'gara', 'arc', 'mobile'];
const dette = new Map(); // ultime frasi sentite, per non ripetersi
export function frase(id, che, vars, R = Math.random) {
  let L; if (che === 'saluto') { const s = SALUTI[id], f = vars('fascia'), k = f === 'mattina' || f === 'alba' ? 'mattina' : f === 'pomeriggio' ? 'giorno' : 'sera'; L = [...(s[k] || s.giorno), ...(vars('a.' + id) >= 3 ? s.amico || [] : [])]; }
  else { const T = CHIACCHIERE[id].filter(([c]) => check(c, vars)), S = T.filter(([c]) => c); L = (S.length && R() < .62 ? S : T).map(x => x[1]); }
  const k = id + che, v = dette.get(k) || [], N = L.filter(t => !v.includes(t)), t = (N.length ? N : L)[Math.floor(R() * (N.length || L.length))]; dette.set(k, [...v, t].slice(-Math.min(6, Math.max(1, L.length - 1)))); return t;
}
/** say(testo, scelte, nodo) → indice della scelta, -1 per andare avanti, null per interrompere */
export async function talk(id, vars, say, run) {
  const g = D[id], met = t => t.replace(/\{([\w.]+)\}/g, (_, v) => vars(v) ?? 0); let cur;
  if (vars('consegna')) { if (await say(met(PACCHI[id]), [], { u: 'felice', e: 'prende' }) === null) return; run('consegna'); if (vars('a.' + id)) return; }
  cur = g.start.find(([c]) => check(c, vars))[1];
  while (cur) { const n = g.nodes[cur], T = [].concat(n.t); for (let i = 0; i < T.length; i++) { const last = i === T.length - 1, c = last ? (n.c || []).filter(c => check(c.if, vars)) : [], t = T[i][0] === '@' ? frase(id, T[i].slice(1), vars) : T[i], r = await say(met(t), c, i ? { u: n.u } : n); if (r === null) return; if (!last) continue; for (const d of n.do || []) run(d); if (c.length) { const k = c[r < 0 ? c.length - 1 : r]; for (const d of k.do || []) run(d); cur = k.to; } else cur = n.to || ''; } }
}
/** controllo del grafo: destinazioni mancanti, vicoli ciechi, variabili o comandi sconosciuti, nodi mai raggiunti */
export function valida() {
  const E = [], cond = (dove, c) => { try { for (const t of parseCond(c)) { const [a, k] = t.v.split('.'); if (k ? !GRUPPI.includes(a) : !VARS.includes(a)) E.push(dove + ': variabile ' + t.v); } } catch (e) { E.push(dove + ': ' + e.message); } }, testo = (dove, t) => { for (const m of String(t).matchAll(/\{([\w.]+)\}/g)) { const [a, k] = m[1].split('.'); if (k ? !GRUPPI.includes(a) : !VARS.includes(a)) E.push(dove + ': testo con ' + m[0]); } if (/['"]/.test(t)) E.push(dove + ': apostrofo dritto in «' + t + '»'); if (t.length > 210) E.push(dove + ': battuta lunga ' + t.length); }, com = (dove, L) => { for (const d of L || []) if (!COMANDI.includes(d.split(' ')[0])) E.push(dove + ': comando ' + d); };
  for (const [id, g] of Object.entries(D)) { const R = new Set(), S = []; if (g.start.at(-1)[0] !== '') E.push(id + ': manca l’inizio di riserva'); for (const [c, n] of g.start) { cond(id + '.start', c); S.push(n); } while (S.length) { const k = S.pop(); if (!k || R.has(k)) continue; R.add(k); const n = g.nodes[k], q = id + '.' + k; if (!n) { E.push(q + ': nodo mancante'); continue; } for (const t of [].concat(n.t)) testo(q, t); com(q, n.do); if (n.c) { if (!n.c.some(c => !c.if)) E.push(q + ': nessuna scelta sempre disponibile'); for (const c of n.c) { cond(q, c.if); testo(q, c.t); com(q, c.do); if (c.to === undefined) E.push(q + ': scelta senza destinazione'); S.push(c.to); } } else if (n.to) S.push(n.to); } for (const k in g.nodes) if (!R.has(k)) E.push(id + '.' + k + ': mai raggiunto');
    if (!SALUTI[id] || !CHIACCHIERE[id]?.some(c => !c[0])) E.push(id + ': frasi mancanti'); for (const [c, t] of CHIACCHIERE[id] || []) { cond(id + '.chiacchiera', c); testo(id + '.chiacchiera', t); } for (const L of Object.values(SALUTI[id] || {})) for (const t of L) testo(id + '.saluto', t); if (id !== 'bullone') testo(id + '.pacco', PACCHI[id] || (E.push(id + ': pacco senza frase'), '')); }
  return E;
}
