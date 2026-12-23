// Interprete dei dialoghi: legge il grafo, valuta le condizioni e passa gli effetti a una lista chiusa di comandi.
import { D } from '../data/dialogues.js';
import { STEPS } from '../state.js';
const OP = { '=': (a, b) => String(a ?? '') === b, '!=': (a, b) => String(a ?? '') !== b, '>=': (a, b) => +a >= +b, '<=': (a, b) => +a <= +b, '>': (a, b) => +a > +b, '<': (a, b) => +a < +b };
export const parseCond = c => c ? c.split(' & ').map(t => { const m = t.trim().match(/^(!?)([a-z]+(?:\.[a-zA-Z]+)?)(?:(!=|>=|<=|=|>|<)([\w-]+))?$/); if (!m || (m[1] && m[3])) throw new Error('condizione non valida: ' + c); return { no: !!m[1], v: m[2], op: m[3], b: m[4] }; }) : [];
export const check = (c, vars) => parseCond(c).every(t => { const v = vars(t.v); return t.op ? OP[t.op](v, t.b) : !!v !== t.no; });
export const VARS = ['tappa', 'passo', 'fase', 'aurora', 'grotta', 'porta', 'luna', 'arc', 'gemme', 'semi', 'salutati', 'casa'];
export function varsOf(s, trend) { return n => { const [a, k] = n.split('.'); if (k) return { f: s.fatti, s: s.stelle, q: s.side, n: s.fatti }[a]?.[a === 'n' ? 'n_' + k : k] ?? (a === 'n' ? 0 : undefined); switch (n) { case 'passo': return STEPS.indexOf(s.tappa); case 'fase': return trend.phase?.id; case 'aurora': case 'grotta': case 'porta': case 'luna': return trend.open[n]; case 'arc': return trend.source === 'arc'; case 'casa': return s.casa.mobili.length; default: return s[n]; } }; }
export async function talk(id, vars, say, run) {
  const g = D[id]; let cur = g.start.find(([c]) => check(c, vars))[1];
  while (cur) { const n = g.nodes[cur], T = [].concat(n.t); const ch = () => (n.c || []).filter(c => check(c.if, vars)); for (let i = 0; i < T.length; i++) { const last = i === T.length - 1, c = last ? ch() : []; const txt = T[i].replace(/\{([\w.]+)\}/g, (_, v) => vars(v) ?? 0), r = await say(id, txt, c); if (r === null) return; if (!last) continue; for (const d of n.do || []) run(d); if (c.length) { const k = c[r < 0 ? c.length - 1 : r]; for (const d of k.do || []) run(d); cur = k.to; } else cur = n.to || ''; } }
}
