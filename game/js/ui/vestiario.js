// Vestiario: si prova tutto dal vivo, si compra con i cristalli, si tengono da parte i completi preferiti. Ciò che non è pagato torna a posto quando si chiude.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { caselle, colori } from './gatto.js';
import { G, owns, give, spend, save } from '../state.js';
import { SLOTS, IDEE, clean, encode, decode, randomOutfit } from '../data/wardrobe.js';
import { emit, on } from '../core/util.js';
const CAPI = ['hat', 'face', 'neck', 'top', 'back', 'feet'], VESTE = [...CAPI, 'hatC', 'faceC', 'neckC', 'topC', 'topD', 'backC', 'feetC', 'luce'], MAX = 9;
// scheda: nome, icona, come si ritrae la casella, come guarda la vista, colori da scegliere
const SCHEDE = {
  hat: ['Testa', 'cappello', 'v_testa', 'viso', [['hatC', 'Colore']]], face: ['Viso', 'occhiali', 'v_viso', 'viso', [['faceC', 'Colore']]], neck: ['Collo', 'fiocco', 'v_collo', 'busto', [['neckC', 'Colore']]],
  top: ['Corpo', 'shirt', 'v_corpo', 'tutto', [['topC', 'Colore'], ['topD', 'Secondo colore'], ['luce', 'Luci']]], back: ['Schiena', 'zaino', 'v_schiena', 'schiena', [['backC', 'Colore']]], feet: ['Piedi', 'stivale', 'v_piedi', 'piedi', [['feetC', 'Colore']]],
};
const nudo = (k, i) => k === 'feet' ? i === 1 : k !== 'top' && !i, voce = (k, i) => SLOTS[k].items[i], solo = L => Object.fromEntries(VESTE.map(k => [k, L[k]]));
let ultima = 'top';
export const gemme = () => { const n = h('span', (G.s.gemme).toLocaleString('it-IT')), el = h('div.gems', { title: 'Cristalli: moneta di gioco, senza valore reale' }, icon('gem', 20), n); el.via = on('gemme', () => { n.textContent = G.s.gemme.toLocaleString('it-IT'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }); return el; };
ui.panels.vestiario = {
  lato: 1, se: () => G.vill.pl.nuota ? { t: 'Prima torna a riva', s: 'Con il pelo bagnato non si prova niente.', ic: 'wave' } : G.partita?.gara.viva ? { t: 'Prima finisci la corsa', s: 'Pixel ti sta aspettando.', ic: 'flag' } : null,
  make(api) {
    const s = G.s, pl = G.vill.pl, L = api.L = { ...s.look }, mio = api.mio = { ...s.look }, corpo = h('div.contento'), conto = h('div.conto', { 'aria-live': 'polite' }), tasti = h('div.tasti'), gem = api.gem = gemme(); let sez = ultima, quale = 0, t = 0, idea = '', griglia = null, tinte = null;
    const veste = () => { pl.g.vesti({ ...L }); for (const k of VESTE) if (!CAPI.includes(k) || owns(k, L[k])) mio[k] = L[k]; s.look = clean(mio); piede(); };
    const prove = () => CAPI.map(k => [k, L[k]]).filter(([k, i]) => !owns(k, i));
    const cambia = k => { if (k !== 'completo') idea = ''; veste(); pl.g.atterra(.5); emit('ui', 'sel'); tinte?.classList.toggle('spento', nudo(sez, L[sez])); if (!CAPI.includes(k)) { clearTimeout(t); t = setTimeout(() => griglia?.ridai(), 170); } };
    const cartellino = (k, i) => owns(k, i) ? null : h('span.prezzo', icon(voce(k, i).q ? 'lock' : 'gem', 14), voce(k, i).q ? '' : String(voce(k, i).p));
    /** in basso: che cosa si sta provando e quanto costa */
    function piede() {
      const P = prove(), C = P.filter(([k, i]) => !voce(k, i).q), tot = C.reduce((a, [k, i]) => a + voce(k, i).p, 0), manca = tot - s.gemme, q = P.find(([k]) => k === sez) || P[0], capo = SCHEDE[sez] && voce(sez, L[sez]);
      conto.replaceChildren(...(!P.length ? [h('b', capo ? capo.n : idea ? '«' + idea + '»' : 'I tuoi completi'), h('small', capo ? nudo(sez, L[sez]) ? 'Così com’è' : 'È tuo' : s.guardaroba.length ? s.guardaroba.length + ' su ' + MAX : 'Salva qui le combinazioni che ti piacciono')]
        : C.length ? [h('b', idea ? '«' + idea + '»' : C.length > 1 ? 'In prova: ' + C.length + ' capi' : voce(...C[0]).n), h('small', manca > 0 ? 'Ti mancano ' + manca + ' cristalli' : C.length > 1 ? C.map(c => voce(...c).n).join(', ') : 'Ti piace?')] : [h('b', voce(...q).n), h('small', 'Si ottiene giocando: ' + voce(...q).q[0].toLowerCase() + voce(...q).q.slice(1))]));
      tasti.replaceChildren(...(C.length ? [h('button.btn', { 'aria-label': 'Togli ciò che stai provando', title: 'Togli ciò che stai provando', onclick: () => { for (const [k] of prove()) L[k] = mio[k]; cambia(sez); vai(sez); } }, icon('undo', 20)), h('button.btn.pri', { disabled: manca > 0, onclick: compra }, icon('gem', 20), 'Compra · ' + tot)] : [h('button.btn', { 'aria-label': 'Vestimi a caso', title: 'Vestimi a caso', onclick: caso }, icon('dice', 20)), h('button.btn.pri', { onclick: () => ui.close('vestiario') }, 'Fatto')]));
    }
    function compra() { const C = prove().filter(([k, i]) => !voce(k, i).q), tot = C.reduce((a, [k, i]) => a + voce(k, i).p, 0); if (!C.length || !spend(tot)) return; for (const [k, i] of C) give(k, i, true); veste(); pl.g.fai('gioia', 1.4); G.vill.fx.stelle(pl.p.x, pl.y + 1.2, pl.p.z, 16); emit('compra', C); ui.toast({ t: C.length > 1 ? C.length + ' capi nuovi' : voce(...C[0]).n, s: 'Nel tuo vestiario', ic: 'shirt' }); save(true); vai(sez); }
    function caso() { const R = randomOutfit(Math.random, owns); for (const k of VESTE) L[k] = R[k]; cambia('caso'); vai(sez); }
    const mette = o => { Object.assign(L, solo(clean({ ...L, ...o }))); cambia('completo'); };
    /** i completi messi da parte, poi le idee di Vega */
    function completi() {
      const codice = encode(clean(mio)), stessi = c => { const a = decode(c); return VESTE.every(k => a[k] === mio[k]); }, foto = o => G.ritratti.chiedi(clean({ ...L, ...o }), 'v_tutto', 0xefe7fb);
      const mi = h('div.griglia.alta', s.guardaroba.length < MAX && h('button.capo.piu', { 'aria-label': 'Salva il completo che indossi', onclick: () => { if (s.guardaroba.some(stessi)) return ui.toast({ t: 'C’è già', s: 'Questo completo è fra i tuoi.', ic: 'gruccia' }); s.guardaroba.push(codice); save(true); emit('ui', 'sel'); vai('completi'); } }, icon('plus', 30), h('small', 'Salva questo')), ...s.guardaroba.map((c, i) => { const o = solo(decode(c)); return h('div.capo.set', h('button', { 'aria-label': 'Indossa il completo ' + (i + 1), onclick: () => { idea = ''; mette(o); } }, foto(o)), h('button.via', { 'aria-label': 'Elimina il completo ' + (i + 1), onclick: () => { s.guardaroba.splice(i, 1); save(true); vai('completi'); } }, icon('x', 14))); }));
      const idee = h('div.griglia.alta', IDEE.map(([n, o]) => { const c = CAPI.filter(k => o[k] !== undefined && !owns(k, o[k])).reduce((a, k) => a + voce(k, o[k]).p, 0); return h('button.capo', { 'aria-label': n + (c ? ', ' + c + ' cristalli' : ''), title: n, onclick: () => { idea = n; mette({ hat: 0, face: 0, neck: 0, back: 0, ...o }); } }, foto({ hat: 0, face: 0, neck: 0, back: 0, ...o }), c > 0 && h('span.prezzo', icon('gem', 14), String(c))); }));
      return [h('h3.cap', 'I tuoi completi'), mi, h('h3.cap', 'Idee di Vega'), idee];
    }
    function vai(z) {
      const cambio = z !== sez; sez = ultima = z; if (cambio) quale = 0; const S = SCHEDE[z]; griglia = tinte = null; G.primoPiano = S ? S[3] : 'tutto'; if (!S) { corpo.replaceChildren(...completi()); piede(); return; } const [, , vista, , T] = S; tinte = h('div.tinte'); const col = () => tinte.replaceChildren(...[T.length > 1 && h('div.pasti', { role: 'group', 'aria-label': 'Che cosa colorare' }, T.map(([, n], i) => h('button', { 'aria-pressed': String(i === quale), onclick: () => { quale = i; col(); } }, n))), colori(T[quale][0], L, cambia)].filter(Boolean)); col(); tinte.classList.toggle('spento', nudo(z, L[z])); griglia = caselle(z, L, vista, cambia, () => true, cartellino); corpo.replaceChildren(tinte, griglia); piede();
    }
    const T = tabs([...Object.entries(SCHEDE).map(([k, [n, ic]]) => [k, n, ic]), ['completi', 'Completi', 'gruccia']], sez, vai); T.classList.add('strette'); vai(sez);
    const gatto = h('button.x', { 'aria-label': 'Cambia pelo, muso e coda', title: 'Pelo, muso e coda', onclick: () => { ui.close('vestiario'); ui.open('creatore', { fine: () => { save(true); ui.open('vestiario'); } }); } }, icon('paw', 22));
    return sheet('Vestiario', 'shirt', { tabs: T, extra: [gem, gatto], foot: [conto, tasti] }, corpo);
  },
  done(api) { api.gem.via?.(); const via = CAPI.filter(k => !owns(k, api.L[k])); G.s.look = clean(api.mio); G.primoPiano = null; G.vill.pl.g.vesti({ ...G.s.look }); save(true); emit('vestito'); if (via.length) ui.toast({ t: via.length > 1 ? via.length + ' capi rimessi a posto' : voce(via[0], api.L[via[0]]).n, s: via.length > 1 ? 'Erano solo in prova' : 'Era solo in prova', ic: 'shirt' }); },
};
