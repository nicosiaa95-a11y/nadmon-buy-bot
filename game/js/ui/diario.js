// Il diario: che cosa c'è da fare, chi si conosce, che cosa si ha nello zaino.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { G, grado, GRADI, save } from '../state.js';
import { SLOTS } from '../data/wardrobe.js';
import { MOBILI } from '../data/furniture.js';
import { RICORDI } from '../gioco/ricordi.js';
import { PEOPLE, IDP } from '../data/people.js';
import { RICHIESTE, aperte, noti } from '../gioco/richieste.js';
import { trend } from '../world/trend.js';
import { emit } from '../core/util.js';
import { tempo } from '../gioco/dialogo.js';
const barra = (n, m, t) => h('div.barra', { role: 'img', 'aria-label': t || n + ' su ' + m, vars: { n: Math.min(1, n / m) } }, h('i'));
const portami = (n, x, z) => { ui.closeAll(); emit('guida', { n, x, z }); };
const premio = r => h('div.premi', ...r.premio.map(([k, i]) => h('span', icon('shirt', 16), SLOTS[k].items[i].n)), r.mobile && h('span', icon('sofa', 16), MOBILI[r.mobile].n), r.gemme && h('span', icon('gem', 16), String(r.gemme)));
/** verso la persona: se è in casa, davanti alla sua porta */
const verso = id => { const a = G.partita.gente.per[id], o = a.edificio, r = o.r * Math.PI / 180; return a.dentro ? [o.p[0] + Math.sin(r) * 4, o.p[2] + Math.cos(r) * 4] : [a.p.x, a.p.z]; };
const cuori = n => h('div.cuori', { role: 'img', 'aria-label': 'Amicizia ' + Math.floor(n) + ' su 5' }, ...[0, 1, 2, 3, 4].map(i => h('i' + (n >= i + 1 ? '.si' : n >= i + .5 ? '.meta' : ''), icon('heart', 18), n >= i + .5 && n < i + 1 && icon('heart', 18))));
function fare(ridai) {
  const s = G.s, g = grado(s), L = aperte(), ok = Object.keys(RICHIESTE).filter(k => s.side[k] === 'ok'), voci = Object.keys(RICHIESTE).filter(k => !s.side[k] && (k !== 'orione' || !s.amici.orione)), a = G.partita?.traguardo?.();
  const scheda = id => { const r = RICHIESTE[id], n = Math.min(r.n, r.ha(s)), fatto = n >= r.n; return h('article.scheda' + (fatto ? '.pronta' : ''), h('span.bollo', { vars: { t: PEOPLE[id].tinta } }, icon(fatto ? 'check' : r.ic, 26)), h('div', h('h3', r.t), h('p', fatto ? 'Fatto! Torna da ' + PEOPLE[id].nome + '.' : r.d), h('div.quanto', barra(n, r.n), h('b', n + ' su ' + r.n)), premio(r)), h('div.lato2', h('button.btn' + (s.segui === id ? '.pri' : ''), { 'aria-pressed': String(s.segui === id), onclick: () => { s.segui = s.segui === id ? '' : id; save(); ridai(); } }, s.segui === id ? 'La segui' : 'Segui'), fatto && h('button.btn', { onclick: () => portami(PEOPLE[id].nome, ...verso(id)) }, icon('paw', 18), 'Portami'))); };
  return [h('div.grado', h('span.stemma', icon('star', 26)), h('div', h('b', g.n), h('small', g.next ? 'Ancora ' + (g.next[1] - g.p) + (g.next[1] - g.p === 1 ? ' punto' : ' punti') + ' per diventare ' + g.next[0] : 'Il grado più alto del Rift'), barra(g.next ? g.p - GRADI[g.i][1] : 1, g.next ? g.next[1] - GRADI[g.i][1] : 1, 'Grado ' + g.n)), h('div.passi', ...GRADI.map(([n], i) => h('i' + (i <= g.i ? '.si' : ''), { title: n })))),
  s.oggi.dest && h('article.scheda.pronta', h('span.bollo', { vars: { t: '#c0562b' } }, icon('gift', 26)), h('div', h('h3', 'Un pacco per ' + PEOPLE[s.oggi.dest].nome), h('p', 'Ce l’hai in braccio. Bullone si raccomanda di non agitarlo.')), h('div.lato2', h('button.btn', { onclick: () => portami(PEOPLE[s.oggi.dest].nome, ...verso(s.oggi.dest)) }, icon('paw', 18), 'Portami'))),
  ...L.map(scheda), !L.length && !s.oggi.dest && h('p.vuoto', a ? 'Nessuna richiesta aperta. Fai due chiacchiere in giro: qualcuno ha sempre bisogno di qualcosa.' : 'Per oggi hai fatto tutto. Goditi il lago.'),
  voci.length > 0 && h('h3.cap', 'Voci in giro'), voci.length > 0 && h('ul.voci2', ...voci.slice(0, 5).map(k => h('li', icon(RICHIESTE[k].ic, 20), RICHIESTE[k].voce))), ok.length > 0 && h('details', h('summary', 'Richieste concluse: ' + ok.length), h('ul.voci2', ...ok.map(k => h('li', icon('check', 20), RICHIESTE[k].t + ' · ' + PEOPLE[k].nome))))].filter(Boolean);
}
function gente() {
  const s = G.s, V = G.partita.gente; return [h('p.vuoto', noti(s) < IDP.length ? 'Ne conosci ' + noti(s) + ' su ' + IDP.length + '. Chi manca è da qualche parte nel Rift.' : 'Li conosci tutti. Una visita al giorno fa bene all’amicizia.'), h('div.volti', ...IDP.map(id => { const d = PEOPLE[id], n = s.amici[id] || 0, a = V.per[id], c = h('article.volto' + (n ? '' : '.ignoto'), { vars: { t: d.tinta } }); c.append(h('div.foto', n && G.ritratti ? G.ritratti.chiedi(d.look, 'viso', 0xf3ecfd) : h('span', '?')), h('div', h('h3', n ? d.nome : '???'), h('small', n ? d.ruolo : 'Non vi conoscete ancora'), n ? cuori(n) : '', h('p', n ? V.dove(a) : 'Prova ' + ({ orione: 'in piazza', vega: 'davanti alla sartoria', bullone: 'all’emporio', marea: 'al molo', parallasse: 'all’Osservatorio, di sera', cometa: 'sulle Terrazze', pixel: 'sulla spiaggia a est', eco: 'al palco, dal tardo pomeriggio', ruggine: 'dietro l’emporio' })[id] + '.')), h('button.tondo', { 'aria-label': 'Portami da ' + (n ? d.nome : 'questa persona'), title: 'Nebula ti ci porta', onclick: () => portami(n ? d.nome : 'qualcuno di nuovo', ...verso(id)) }, icon('paw', 22))); return c; }))];
}
const ZAINO = [['cristallo', 'Cristalli', 'gem', s => s.gemme, 'Galleggiano sui prati e sul fondale. Servono per vestiti e arredi. Sono solo del gioco: non hanno valore reale.', '#c4eff2'], ['seme', 'Semi d’oro', 'star', s => s.semi, 'Cadono quando si accende l’aurora. Si spengono presto.', '#fde6b8'], ['conchiglia', 'Conchiglie', 'shell', s => s.conta.conchiglia || 0, 'Lungo la riva. A lago basso ce ne sono altre sul fondo.', '#ffd9e6'], ['bacca', 'Bacche di luna', 'berry', s => s.conta.bacca || 0, 'Crescono sulle Terrazze.', '#f7d5ea'], ['rottame', 'Rottami', 'cog', s => s.conta.rottame || 0, 'Sul fondo del lago, quando l’acqua si ritira.', '#e3dafb']];
function zaino() { const s = G.s; return [h('div.zaino', ...ZAINO.map(([, n, ic, q, t, c]) => h('article', { vars: { t: c } }, h('span.bollo', icon(ic, 30)), h('b', q(s).toLocaleString('it-IT')), h('h3', n), h('p', t)))), h('h3.cap', 'Ricordi di viaggio'), h('ul.voci2', h('li', icon('map', 20), 'Luoghi scoperti: ' + s.visti.length), h('li', icon('frame', 20), 'Quadri ricordo per casa: ' + s.ricordi.length + ' su ' + Object.keys(RICORDI).length), s.fatti.pacchi ? h('li', icon('gift', 20), 'Pacchi consegnati: ' + s.fatti.pacchi) : null, s.gara ? h('li', icon('flag', 20), 'Giro della spiaggia: ' + tempo(s.gara)) : null, h('li', icon('shirt', 20), 'Capi nel vestiario: ' + s.abiti.length))]; }
const VISTE = { fare, gente, zaino };
ui.panels.diario = {
  make(api) { const corpo = h('div.diario'), vai = t => { api.t = t; corpo.replaceChildren(...VISTE[t](() => vai(t)).filter(Boolean)); }; vai(api.args?.tab || 'fare'); return sheet('Diario', 'book', { tabs: tabs([['fare', 'Da fare', 'check'], ['gente', 'Abitanti', 'heart'], ['zaino', 'Zaino', 'box']], api.args?.tab || 'fare', vai) }, corpo); },
};
export { trend };
