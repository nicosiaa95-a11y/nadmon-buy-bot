// Il diario: chi si conosce, a che grado si è, che cosa si ha nello zaino. Le missioni hanno una pagina loro (missioni.js).
import { h, icon, ui, sheet, tabs } from './ui.js';
import { G, grado, GRADI, save } from '../state.js';
import { GENTE } from '../data/gente.js';
import { RICORDI } from '../gioco/ricordi.js';
import { PEOPLE, IDP } from '../data/people.js';
import { noti, SCAMBI, pronto } from '../gioco/scambi.js';
import { trend } from '../world/trend.js';
import { emit } from '../core/util.js';
import { tempo } from '../gioco/dialogo.js';
const barra = (n, m, t) => h('div.barra', { role: 'img', 'aria-label': t || n + ' su ' + m, vars: { n: Math.min(1, n / m) } }, h('i'));
const portami = (n, x, z) => { ui.closeAll(); emit('guida', { n, x, z }); };
/** verso la persona: se è in casa, davanti alla sua porta */
const verso = id => { const a = G.partita.gente.per[id], o = a.edificio, r = o.r * Math.PI / 180; return a.dentro ? [o.p[0] + Math.sin(r) * 4, o.p[2] + Math.cos(r) * 4] : [a.p.x, a.p.z]; };
const cuori = n => h('div.cuori', { role: 'img', 'aria-label': 'Amicizia ' + Math.floor(n) + ' su 5' }, ...[0, 1, 2, 3, 4].map(i => h('i' + (n >= i + 1 ? '.si' : n >= i + .5 ? '.meta' : ''), icon('heart', 18), n >= i + .5 && n < i + 1 && icon('heart', 18))));
/** il grado: cresce scoprendo, conoscendo gente e facendo le missioni */
function gradi() {
  const s = G.s, g = grado(s); return [h('div.grado', h('span.stemma', icon('star', 26)), h('div', h('b', g.n), h('small', g.next ? 'Ancora ' + (g.next[1] - g.p) + (g.next[1] - g.p === 1 ? ' punto' : ' punti') + ' per diventare ' + g.next[0] : 'Il grado più alto del Rift'), barra(g.next ? g.p - GRADI[g.i][1] : 1, g.next ? g.next[1] - GRADI[g.i][1] : 1, 'Grado ' + g.n)), h('div.passi', ...GRADI.map(([n], i) => h('i' + (i <= g.i ? '.si' : ''), { title: n }))))];
}
function gente() {
  const s = G.s, V = G.partita.gente, o = s.oggi.dest; return [...gradi(), o && h('article.scheda.pronta', h('span.bollo', {}, icon('gift', 26)), h('div', h('h3', 'Un pacco per ' + PEOPLE[o].nome), h('p', 'Ce l’hai in braccio. Bullone si raccomanda di non agitarlo.')), h('div.lato2', h('button.btn', { onclick: () => portami(PEOPLE[o].nome, ...verso(o)) }, icon('cometa', 18), 'Portami'))), h('p.vuoto', noti(s) < IDP.length ? 'Ne conosci ' + noti(s) + ' su ' + IDP.length + '. Chi manca è da qualche parte nel Rift.' : 'Li conosci tutti. Una visita al giorno fa bene all’amicizia.'), h('div.volti', ...IDP.map(id => { const d = PEOPLE[id], n = s.amici[id] || 0, a = V.per[id], c = h('article.volto' + (n ? '' : '.ignoto'), { vars: { t: d.tinta } }); c.append(h('div.foto', n && G.ritratti ? G.ritratti.chiedi(GENTE[id], 'viso', parseInt(d.tinta.slice(1), 16)) : h('span', '?')), h('div', h('h3', n ? d.nome : '???'), h('small', n ? d.ruolo : 'Non vi conoscete ancora'), n ? cuori(n) : '', n && pronto(id, s) ? h('p.offri', icon(SCAMBI[id].ic, 16), 'Hai qualcosa che gli serve') : '', h('p', n ? V.dove(a) : 'Prova ' + ({ orione: 'in piazza', vega: 'davanti alla sartoria', bullone: 'all’emporio', marea: 'al molo', parallasse: 'all’Osservatorio, di sera', cometa: 'sulle Terrazze', pixel: 'sulla spiaggia a est', eco: 'al palco, dal tardo pomeriggio', ruggine: 'dietro l’emporio' })[id] + '.')), h('button.tondo', { 'aria-label': 'Portami da ' + (n ? d.nome : 'questa persona'), title: 'Una scia ti ci porta', onclick: () => portami(n ? d.nome : 'qualcuno di nuovo', ...verso(id)) }, icon('cometa', 22))); return c; }))];
}
const ZAINO = [['cristallo', 'Cristalli', 'gem', s => s.gemme, 'Galleggiano sui prati e sul fondale. Servono per gli arredi di casa. Sono solo del gioco: non hanno valore reale.', '#c4eff2'], ['seme', 'Semi d’oro', 'star', s => s.semi, 'Cadono quando si accende l’aurora. Otto alla volta, Vega li scambia volentieri.', '#fde6b8'], ['conchiglia', 'Conchiglie', 'shell', s => s.conta.conchiglia || 0, 'Lungo la riva, e sul fondo a lago basso. Marea ne raccoglie cinque alla volta.', '#ffd9e6'], ['bacca', 'Bacche di luna', 'berry', s => s.conta.bacca || 0, 'Crescono sulle Terrazze. Cinque fanno una zuppa di Nonna Cometa.', '#f7d5ea'], ['rottame', 'Rottami', 'cog', s => s.conta.rottame || 0, 'Sul fondo del lago, quando l’acqua si ritira. Ruggine ne vuole quattro.', '#e3dafb']];
function zaino() { const s = G.s; return [h('div.zaino', ...ZAINO.map(([, n, ic, q, t, c]) => h('article', { vars: { t: c } }, h('span.bollo', icon(ic, 30)), h('b', q(s).toLocaleString('it-IT')), h('h3', n), h('p', t)))), h('h3.cap', 'Ricordi di viaggio'), h('ul.voci2', h('li', icon('map', 20), 'Luoghi scoperti: ' + s.visti.length), h('li', icon('frame', 20), 'Quadri ricordo per casa: ' + s.ricordi.length + ' su ' + Object.keys(RICORDI).length), s.fatti.pacchi ? h('li', icon('gift', 20), 'Pacchi consegnati: ' + s.fatti.pacchi) : null, s.gara ? h('li', icon('flag', 20), 'Giro della spiaggia: ' + tempo(s.gara)) : null, s.miss.tot ? h('li', icon('penna', 20), 'Missioni fatte: ' + s.miss.tot) : null)]; }
const VISTE = { gente, zaino };
ui.panels.diario = {
  make(api) { const corpo = h('div.diario'), vai = t => { api.t = t; corpo.replaceChildren(...VISTE[t](() => vai(t)).filter(Boolean)); }; vai(api.args?.tab || 'gente'); return sheet('Diario', 'book', { cls: 'perg', tabs: tabs([['gente', 'Abitanti', 'heart'], ['zaino', 'Zaino', 'box']], api.args?.tab || 'gente', vai) }, corpo); },
};
export { trend };
