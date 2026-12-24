// Persone: chi altro c'è adesso nel Rift, dove sta, che cosa si può fare insieme. E come si vuole giocare: con gli altri o per conto proprio, casa aperta o chiusa.
import { h, icon, ui, sheet } from './ui.js';
import { scelta, voce } from './pannelli.js';
import { G, save } from '../state.js';
import { FA } from '../rete/protocollo.js';
import { capo } from '../rete/archivio.js';
const quanti = n => n === 1 ? 'c’è un altro giocatore' : 'ci sono altri ' + n + ' giocatori';
function stato(A, n) {
  if (!A || A.stato === 'solo') return 'In questa pagina il collegamento con gli altri non c’è: giochi per conto tuo, e del Rift non ti perdi niente.'; if (G.s.opz.rete !== 1) return A.stato === 'dentro' ? 'Adesso giochi per conto tuo. Se vuoi incontrare gli altri, accendi «Gioca con gli altri» qui sotto.' : 'Cerco la stanza comune…';
  if (A.stato !== 'dentro' || A.giu > 2) return A.giu > 2 ? 'Il collegamento si è interrotto. Riprovo da solo: intanto il gioco continua.' : 'Mi collego…'; return n ? 'Nel Rift ' + quanti(n) + '. Il cielo e il lago sono gli stessi per tutti.' : 'Il collegamento c’è, ma per ora sei da solo. Manda il link a qualcuno: appena entra, lo vedi arrivare.';
}
function carta(A, p) {
  const foto = h('div.foto'), nome = h('h3'), fa = h('small'), dove = h('p'), t = (ic, l, fn) => h('button.tondo', { 'aria-label': l, title: l, onclick: fn }, icon(ic, 22)), via = fn => () => { ui.closeAll(); fn(); }, c = { p, el: h('article.volto', { vars: { t: '#12a5b8' } }, foto) };
  c.va = t('cometa', 'Portami da ' + p.q.nome, via(() => A.porta(p))); c.casa = t('home', 'Vai a casa di ' + p.q.nome, via(() => A.visita(p))); c.no = t('x', 'Nascondi ' + p.q.nome, async () => { if (await ui.ask('Nascondere ' + p.q.nome + '?', 'Non vedrai più il suo personaggio né quello che dice. Puoi ripensarci da questa pagina.', 'Nascondi', 'Annulla')) A.nascondi(p); }); c.el.append(h('div', nome, fa, dove), h('div.tasti3', c.va, c.casa, c.no));
  c.agg = () => { const q = p.q, l = A.luogo(), T = (e, v) => { if (e.textContent !== v) e.textContent = v; }; if (c.lk !== q.lk) { c.lk = q.lk; if (G.ritratti) foto.replaceChildren(G.ritratti.chiedi(q.look, 'viso', 0x0d6f80)); } T(nome, q.nome); T(dove, A.dove(p)); { const ad = capo(p), t = [ad && 'Admin del Rift', FA[q.fa]?.[1]].filter(Boolean).join(', '); T(fa, t); fa.hidden = !t; c.el.classList.toggle('capo-rift', ad); } c.va.disabled = q.luogo !== 'm' && !(q.luogo === l); c.va.hidden = c.va.disabled || q.luogo !== 'm'; c.casa.hidden = q.casa === '0' || q.id === G.s.id || l === 'c:' + q.id; }; return c;
}
ui.panels.persone = {
  make(api) {
    const A = G.partita?.altri, st = h('p.vuoto', { role: 'status' }), link = location.origin + location.pathname, copia = h('button.btn.pri', { hidden: true, onclick: () => { const no = () => ui.toast({ t: 'Il link è questo', s: link, ic: 'copy', ms: 9000 }); navigator.clipboard ? navigator.clipboard.writeText(link).then(() => ui.toast({ t: 'Link copiato', s: 'Mandalo a chi vuoi incontrare qui.', ic: 'copy' }), no) : no(); } }, icon('copy', 20), 'Copia il link per invitare'), volti = h('div.volti'), C = new Map(), vis = h('div.riga'), porta = h('div.scelta', { role: 'group' }), aperta = () => porta.replaceChildren(...[[1, 'Aperta'], [0, 'Chiusa']].map(([v, t]) => h('button', { 'aria-pressed': String(G.s.casa.pub === v), onclick: () => { G.s.casa.pub = v; save(true); aperta(); porta.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); } }, t))); aperta();
    const agg = () => {
      const L = A?.lista() || [], v = new Set(L.map(p => p.k)), t = stato(A, L.length); if (st.textContent !== t) st.textContent = t; for (const [k, c] of C) if (!v.has(k)) { c.el.remove(); C.delete(k); } copia.hidden = !(A?.r?.proprio && A.attivo); for (const p of L) { let c = C.get(p.k); if (!c) { C.set(p.k, c = carta(A, p)); volti.append(c.el); } c.agg(); }
      const n = G.s.nasc.length; if (api.n !== n) { api.n = n; vis.replaceChildren(...(n ? [h('small', n === 1 ? 'C’è un giocatore nascosto.' : 'Ci sono ' + n + ' giocatori nascosti.'), h('button.btn', { onclick: () => A.rivedi() }, 'Mostra di nuovo tutti')] : [])); }
    }; agg(); api.iv = setInterval(agg, 400);
    return sheet('Persone', 'users', { cls: 'perg' }, st, h('claude-share', { hidden: true }, h('button.btn.pri', icon('users', 20), 'Invita qualcuno')), copia, volti, vis, h('div.voci', voce('Gioca con gli altri', 'Vedono il nome del tuo personaggio, com’è fatto e dove passeggia', scelta('rete', [[1, 'Sì'], [0, 'No']], () => setTimeout(agg))), voce('Casa tua', 'Aperta: chi è nel Rift può entrare a guardare. Spostare i mobili, no', porta)));
  }, done(api) { clearInterval(api.iv); },
};
