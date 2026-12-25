// Lo specchio: ogni parte del personaggio ha una forma, le sue misure e i suoi colori, e cambia dal vivo accanto al pannello.
// La stessa schermata serve a creare il personaggio (creatore) e a cambiarsi quando si vuole (vestiario). Le parti sono descritte da una tabella.
import { h, icon, ui, sheet } from './ui.js';
import { G, save } from '../state.js';
import { emit } from '../core/util.js';
import { TIPO, codice, daCodice } from '../data/aspetto.js';
import { CAPI, CAPELLI, BARBE, ORECCHIE, ORECCHINI, FANTASIE, FINITURE_T, PARTI, EMBLEMI, LINEE, CAPPUCCI, TINTE_E, TINTE_A, CORREDO } from '../data/capi.js';
import { OCCHI_F, SOPRA_F, BOCCA_F, NASO_F, PUPILLE, RIFLESSI, IRIDI, GUANCE, LENTIGGINI, SEGNI, LATI, PELLE_F, CIGLIA } from '../data/viso.js';
import { FAMIGLIE, PELLI, CHIOME, nomeTinta } from '../data/tinte.js';
import { COMPLETI, aCaso } from '../data/gente.js';

const FONDO = 0x4a3782, ARMADIO = 24, nomi = L => L.map(x => typeof x === 'string' ? x : x.n), esa = c => '#' + c.toString(16).padStart(6, '0');
/* ---- le parti ------------------------------------------------------------------------------------------------
   v = inquadratura dal vivo · f = inquadratura delle caselle · m = modelli [campo, nomi] · q = cursori [campo, nome, 1 se parte da zero]
   s = scelte brevi [campo, nomi, etichetta] · c = canali di colore [campo, nome, tinte in più, quando si vede] · via = campi azzerati mentre si lavora qui */
const pelle = ['pel', 'Pelle', 'pelli'], occhi = [['iSA', 'Sopra'], ['iSB', 'Sotto']], chioma = [['caA', 'Capelli', 'chiome'], ['caP', 'Punte', 'chiome'], ['caS', 'Ciocche', 'chiome']];
const conE = L => L.emF || L.emD, stampa = { q: [['emG', 'Grandezza'], ['emL', 'Luce', 1]], c: [['emA', 'Stampa sopra', 0, conE], ['emB', 'Stampa sotto', 0, conE]] };
const capo = (s, v, f = v, via = []) => ({ id: s, n: CAPI[s].n, cap: s, v, f, via, m: [s, nomi(CAPI[s].v)] });
const SEZIONI = [
  { id: 'idee', n: 'Idee', ic: 'gruccia', p: [{ id: 'completi', n: 'Completi', v: 'tutto' }, { id: 'salvati', n: 'I tuoi', v: 'tutto' }] },
  { id: 'corpo', n: 'Corpo', ic: 'corpo', p: [
    { id: 'misure', n: 'Proporzioni', v: 'tutto', q: [['alt', 'Altezza'], ['cor', 'Corporatura'], ['tes', 'Testa'], ['spa', 'Spalle'], ['bra', 'Braccia'], ['man', 'Mani'], ['gam', 'Gambe'], ['pie', 'Piedi']] },
    { id: 'pelle', n: 'Pelle', v: 'tutto', f: 'tutto', via: ['glo'], s: [['peF', PELLE_F, 'Finitura']], m: ['peP', FANTASIE.map((x, i) => i ? x.n : 'Senza disegno')], mostra: { top: 11, leg: 2, fee: 7, bac: 0, nec: 0 }, c: [pelle, ['pe2', 'Disegno', 0, L => L.peP > 0]] },
    { id: 'orecchie', n: 'Orecchie', v: 'orecchio', f: 'orecchio', via: ['hat'], m: ['ore', nomi(ORECCHIE)] }] },
  { id: 'viso', n: 'Viso', ic: 'smile', p: [
    { id: 'bocca', n: 'Bocca', v: 'bocca', f: 'bocca', m: ['boc', nomi(BOCCA_F)], q: [['boL', 'Larghezza'], ['ros', 'Rossetto', 1]], c: [['roC', 'Labbra']] },
    { id: 'naso', n: 'Naso', v: 'bocca', f: 'bocca', m: ['nas', NASO_F] },
    { id: 'sopracciglia', n: 'Sopracciglia', v: 'occhi', f: 'occhi', via: ['eye'], m: ['sop', nomi(SOPRA_F)], q: [['soH', 'Altezza'], ['soS', 'Spessore']], c: [['soC', 'Sopracciglia', 'chiome']] },
    { id: 'guance', n: 'Guance', v: 'viso', f: 'viso', m: ['gua', GUANCE], q: [['guQ', 'Intensità', 1]], s: [['len', LENTIGGINI, 'Lentiggini']], c: [['guC', 'Guance']] },
    { id: 'segni', n: 'Segni', v: 'viso', f: 'viso', m: ['seg', SEGNI], s: [['seL', LATI, 'Dove']], c: [['seC', 'Segno']] },
    { id: 'barba', n: 'Barba', v: 'viso', f: 'viso', m: ['bar', nomi(BARBE)], c: [['baC', 'Barba', 'chiome', L => L.bar > 0]] }] },
  { id: 'occhi', n: 'Occhi', ic: 'eye', p: [
    { id: 'forma', n: 'Forma', v: 'occhi', f: 'occhi', via: ['eye'], m: ['occ', nomi(OCCHI_F)], q: [['ocG', 'Grandezza'], ['ocD', 'Distanza'], ['ocH', 'Altezza'], ['ocI', 'Inclinazione'], ['ocA', 'Apertura']] },
    { id: 'iride', n: 'Iride', v: 'occhi', f: 'occhi', via: ['eye'], m: ['iri', IRIDI], q: [['irG', 'Grandezza'], ['ocL', 'Luce', 1]], c: 'iride' },
    { id: 'pupilla', n: 'Pupilla', v: 'occhi', f: 'occhi', via: ['eye'], m: ['pup', PUPILLE], q: [['puG', 'Grandezza']], c: [['puC', 'Pupilla'], ['ocB', 'Bianco']] },
    { id: 'riflesso', n: 'Riflesso', v: 'occhi', f: 'occhi', via: ['eye'], m: ['lus', RIFLESSI] },
    { id: 'ciglia', n: 'Ciglia', v: 'occhi', f: 'occhi', via: ['eye'], q: [['cig', 'Ciglia'], ['omb', 'Ombretto', 1]], s: [['cgB', CIGLIA, 'Ciglia di sotto']], c: [['cgC', 'Ciglia'], ['omC', 'Ombretto']] }] },
  { id: 'capelli', n: 'Capelli', ic: 'pettine', p: [
    { id: 'davanti', n: 'Davanti', v: 'testa', f: 'testa', via: ['hat'], m: ['caF', nomi(CAPELLI.caF.v)], c: chioma },
    { id: 'dietro', n: 'Dietro', v: 'nuca', f: 'nuca', via: ['hat', 'bac'], m: ['caD', nomi(CAPELLI.caD.v)], c: chioma },
    { id: 'dettaglio', n: 'Dettaglio', v: 'testa', f: 'testa', via: ['hat'], m: ['caX', nomi(CAPELLI.caX.v)], c: chioma },
    { id: 'sfumature', n: 'Sfumature', v: 'testa', f: 'testa', via: ['hat'], q: [['caQ', 'Punte colorate', 1], ['caL', 'Luce', 1]], c: chioma }] },
  { id: 'vestiti', n: 'Vestiti', ic: 'shirt', p: [{ ...capo('top', 'busto', 'busto', ['bac']), togli: { nec: 0 } }, capo('leg', 'gambe'), capo('fee', 'piedi'), capo('glo', 'mani'), { id: 'finiture', n: 'Calze e luci', v: 'tutto', c: [['cal', 'Calze'], ['luc', 'Luci'], ['fer', 'Metallo']] }] },
  { id: 'stampe', n: 'Stampe e neon', ic: 'stemma', p: [
    { id: 'petto', n: 'Davanti', v: 'busto', f: 'petto', via: ['bac', 'nec'], m: ['emF', nomi(EMBLEMI)], s: [['emP', ['Al centro', 'Sul cuore'], 'Dove']], ...stampa },
    { id: 'retro', n: 'Sulla schiena', v: 'schiena', f: 'dorso', via: ['bac'], m: ['emD', nomi(EMBLEMI)], ...stampa },
    { id: 'linee', n: 'Linee al neon', v: 'tutto', f: 'busto', via: ['bac'], m: ['led', LINEE], c: [['leA', 'Neon sopra', 0, L => L.led], ['leB', 'Neon sotto', 0, L => L.led]] },
    { id: 'cappuccio', n: 'Cappuccio', v: 'testa', f: 'testa', via: ['hat'], m: ['cap', CAPPUCCI], c: [['topA', 'Tessuto'], ['topB', 'Fodera']] }] },
  { id: 'accessori', n: 'Accessori', ic: 'cappello', p: [capo('hat', 'testa'), capo('eye', 'viso'), capo('nec', 'busto', 'collo'), { id: 'orecchini', n: 'Orecchini', v: 'orecchio', f: 'orecchio', via: ['hat'], m: ['orn', nomi(ORECCHINI)], c: [['orC', 'Orecchini', 0, L => L.orn > 0]] }, capo('bac', 'schiena')] },
];
// chi mette un accessorio per la prima volta lo trova già in tinta, non bianco
const PRIME = { hat: [0x3a2a8c, 0xf5c542, 0x39dcff], eye: [0x16151a, 0x39dcff, 0xf5c542], nec: [0x8a2ff0, 0xf5c542, 0x1d9bf0], glo: [0x23213a, 0xf5c542, 0xffffff], bac: [0x3a2a8c, 0xf5c542, 0x39dcff] };
const lontano = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255)) > 90, stacca2 = (L, s, i) => { if (!i || lontano(L[s + 'A'], L[s + 'B'])) return {}; const c = L[s + 'C']; return { [s + 'B']: lontano(L[s + 'A'], c) ? c : lontano(L[s + 'A'], 0x7a4be0) ? 0x7a4be0 : 0x39dcff }; };
const uguali = (L, s, c) => [0, 1, 2].every(j => L[s + 'ABC'[j]] === c[j]), prime = (L, s, i) => { if (!i || !PRIME[s] || !(!L[s] && uguali(L, s, [0xffffff, 0xffffff, 0xffffff]) || [PRIME[s], ...Object.values(TINTE_A[s] || {})].some(c => uguali(L, s, c)))) return {}; const c = TINTE_A[s]?.[i] || PRIME[s]; return { [s + 'A']: c[0], [s + 'B']: c[1], [s + 'C']: c[2] }; };
// un capo a tema arriva con il suo corredo; tornando a un capo qualunque si ritrovano tessuto e stampa di prima. Una stampa mai ritoccata cambia colori insieme al disegno
const TEMA = Object.keys(CORREDO.top[17]), buio = (c, k) => [16, 8, 0].reduce((v, s) => v | Math.round((c >> s & 255) * k) << s, 0), chiaro = c => (c >> 16) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11 > 176, dueE = (i, c) => chiaro(c) ? [buio(TINTE_E[i][1], .92), buio(TINTE_E[i][1], .52)] : TINTE_E[i]; // su un tessuto chiaro la stampa si scurisce
const tinge = (L, i) => { if (!i) return {}; const a = conE(L), n = dueE(i, L.topA); return !a || [TINTE_E[a], dueE(a, L.topA)].some(c => L.emA === c[0] && L.emB === c[1]) ? { emA: n[0], emB: n[1], ...(a || L.emL ? {} : { emL: 45 }) } : {}; };
// dove si tocca il corpo: sezione e parte, punto a riposo in metri (x vale da tutti e due i lati), raggio; il cappello vince sui capelli se c'è
const TOCCHI = [['occhi', 'forma', .12, .975, .25, .062], ['viso', 'sopracciglia', .11, 1.062, .24, .034], ['viso', 'naso', 0, .914, .28, .026], ['viso', 'bocca', 0, .862, .27, .036], ['viso', 'guance', .185, .895, .20, .042], ['corpo', 'orecchie', .285, .955, -.01, .046], ['capelli', 'davanti', 0, 1.19, .20, .10], ['capelli', 'davanti', .19, 1.15, .10, .10], ['capelli', 'dietro', 0, 1.06, -.27, .17], ['capelli', 'dietro', .25, 1.02, -.12, .10], ['accessori', 'nec', 0, .745, .12, .034], ['vestiti', 'top', 0, .60, .14, .09], ['vestiti', 'top', .17, .60, 0, .07], ['accessori', 'bac', 0, .60, -.15, .12], ['vestiti', 'glo', .26, .43, .02, .06], ['vestiti', 'leg', .085, .27, .05, .09], ['vestiti', 'leg', .085, .27, -.06, .09], ['vestiti', 'fee', .09, .06, .07, .07], ['vestiti', 'fee', .09, .06, -.06, .06]];

// ---- colori ----------------------------------------------------------------------------------------------------
const hsl = c => { const r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l * 100]; const s = d / (1 - Math.abs(2 * l - 1)); return [((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60, s * 100, l * 100]; };
const daHsl = (H, S, L) => { const s = S / 100, l = L / 100, a = s * Math.min(l, 1 - l), f = n => { const k = (n + H / 30) % 12; return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); }; return f(0) << 16 | f(8) << 8 | f(4); };
const EXTRA = { pelli: ['Carnagioni', PELLI], chiome: ['Chiome', CHIOME] };

/** una fila che continua oltre il bordo sfuma da quella parte; la rotella la fa scorrere di lato */
function sfuma(el) { const v = () => { const d = el.scrollWidth - el.clientWidth; el.classList.toggle('poi', d - el.scrollLeft > 6); el.classList.toggle('prima', el.scrollLeft > 6); }; if (!el.sfuma) { el.sfuma = v; el.addEventListener('scroll', v, { passive: true }); el.addEventListener('wheel', e => { if (!e.deltaX && el.scrollWidth > el.clientWidth) { el.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); } requestAnimationFrame(v); }

/** l'atelier: args {nuovo} = si crea il personaggio, si va avanti con la casa */
function atelier(api, titolo) {
  const V = G.vill, pl = V.pl, L = { ...G.s.look }, S = V.S, nuovo = !!api.args?.nuovo, passato = [], futuro = [], ultima = {}; let sez = SEZIONI[nuovo ? 1 : 5], par = sez.p[0], asp = 'm', can = null, fam = '', griglia = [], due = 0, sporco = 0, tG = 0, ultG = '', ultT = 0, resto = null;
  api.L = L; const corpo = h('div.atelier'), scheda = h('div.scheda-parte'), tav = h('div.tavolozza'), aspetti = h('div.pasti.aspetti', { role: 'group', 'aria-label': 'Che cosa cambiare', hidden: true });
  // dal vivo: al massimo un cambio per fotogramma
  const via = p => ({ ...Object.fromEntries((p.via || []).map(k => [k, 0])), ...(p.mostra || {}) }), vesti = () => { sporco = 0; pl.g.vesti({ ...L, ...via(par) }); }, dopo = () => { if (!sporco) sporco = requestAnimationFrame(vesti); };
  api.ferma = () => { cancelAnimationFrame(sporco); clearTimeout(tG); };
  const ricorda = g => { const t = performance.now(); if (g !== ultG || t - ultT > 900) { passato.push(codice(L)); if (passato.length > 80) passato.shift(); futuro.length = 0; tasti(); } ultG = g; ultT = t; };
  const torna = api.torna = (da, a) => { if (!da.length) return; a.push(codice(L)); Object.assign(L, daCodice(da.pop())); ultG = ''; due = 0; vesti(); parte(); tasti(); emit('ui', 'back'); }; api.annulla = () => torna(passato, futuro); api.rifai = () => torna(futuro, passato);
  const bI = h('button.tondo', { 'aria-label': 'Annulla', title: 'Annulla (Ctrl+Z)', onclick: api.annulla }, icon('undo', 22)), bA = h('button.tondo', { 'aria-label': 'Rifai', title: 'Rifai (Ctrl+Maiusc+Z)', onclick: api.rifai }, icon('rifai', 22)), tasti = () => { bI.disabled = !passato.length; bA.disabled = !futuro.length; }; tasti();
  // le caselle si ridipingono da sole poco dopo l'ultimo cambio di colore o di misura, solo quelle a schermo
  const ritrai = () => { for (const q of griglia) G.ritratti.chiedi(q.look(), q.f, FONDO, { c: q.c }); }, poi = (ms = 420) => { clearTimeout(tG); tG = setTimeout(ritrai, ms); };
  const casella = (f, look, o, ...altro) => { const c = G.ritratti.chiedi(look(), f, FONDO); griglia.push({ f, look, c }); return h('button.capo', o, c, h('span.nome', o['aria-label']), ...altro); };
  const segna = (el, b) => { for (const x of el.querySelectorAll('[aria-pressed]')) x.setAttribute('aria-pressed', String(x === b)); };
  const usa = (k, v, g) => { ricorda(g || k); if (k === 'top' && CORREDO.top[v] && !CORREDO.top[L.top]) resto = Object.fromEntries(TEMA.map(q => [q, L[q]])); Object.assign(L, cambi(k, v)); dopo(); }, cambi = (k, i) => ({ ...(k === 'top' ? i === L.top ? {} : CORREDO.top[i] || CORREDO.top[L.top] && resto || {} : k === 'emF' || k === 'emD' ? tinge(L, i) : CAPI[k] ? prime(L, k, i) : /P$/.test(k) && CAPI[k.slice(0, -1)] ? stacca2(L, k.slice(0, -1), i) : {}), [k]: i });

  // ---- modelli, misure, scelte brevi
  const modelli = (k, N, f, altri = {}) => { const el = h('div.griglia', { role: 'group', 'aria-label': par.n }, N.map((n, i) => casella(f, () => ({ ...L, ...via(par), ...par.togli, ...altri, ...cambi(k, i) }), { 'aria-pressed': String(L[k] === i), 'aria-label': n, title: n, onclick: e => { if (L[k] === i) return; usa(k, i); segna(el, e.currentTarget); pl.g.atterra(.45); emit('ui', 'sel'); viste(); tavolozza(); nota(); } }))); return el; };
  const cursore = ([k, n, zero]) => { const i = h('input', { type: 'range', min: 0, max: 100, step: 1, value: L[k], 'aria-label': n }), p = () => i.style.setProperty('--p', i.value + '%'); i.addEventListener('input', () => { let v = +i.value; if (!zero && Math.abs(v - 50) < 3 && i.matches(':active')) i.value = v = 50; usa(k, v); p(); poi(700); if (k === 'ros' || k === 'omb') tavolozza(); }); p(); return h('label.cursore' + (zero ? '' : '.centro'), h('span', n), i); };
  const brevi = ([k, N, t]) => { const el = h('div.pasti.scorri', { role: 'group', 'aria-label': t }, N.map((n, i) => h('button', { 'aria-pressed': String(L[k] === i), onclick: e => { usa(k, i); segna(el, e.currentTarget); poi(150); emit('ui', 'tab'); } }, n))); return h('div.breve', h('span', t), el); };
  const avviso = h('p.avviso', { hidden: true }), nota = () => { const i = par.cap === 'leg' && S.info('top' + L.top).intero; avviso.hidden = !i; if (i) avviso.textContent = '«' + CAPI.top.v[L.top].n + '» copre anche le gambe: cambia il capo sopra per vedere questi.'; };

  /** di un capo si cambia il modello, la fantasia o la finitura (senza capo resta solo il modello); per l'iride si sceglie se i due occhi sono uguali */
  const due2 = () => due || L.iSA !== L.iDA || L.iSB !== L.iDB;
  function viste() { const s = par.cap, tinto = s && (L[s] || !PRIME[s]); if (par.c === 'iride') return aspetti.replaceChildren(...['Occhi uguali', 'Occhi diversi'].map((n, i) => h('button', { 'aria-pressed': String(!!i === !!due2()), onclick: () => { if (!i === !due2()) return; if (i) due = 1; else { ricorda('uguali'); L.iDA = L.iSA; L.iDB = L.iSB; due = 0; dopo(); poi(100); } can = 'iSA'; viste(); aspetti.children[i].focus({ preventScroll: true }); tavolozza(); emit('ui', 'tab'); } }, n))); if (!s) return; if (!tinto) asp = 'm'; aspetti.replaceChildren(...[['m', 'Modello'], ['P', 'Fantasia'], ['F', 'Finitura']].map(([a, n]) => h('button', { 'aria-pressed': String(asp === a), disabled: a !== 'm' && !tinto, onclick: () => { asp = a; parte(); emit('ui', 'tab'); aspetti.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); } }, n))); }
  /** la parte scelta: modelli, fantasie o finiture, poi misure e scelte */
  function parte() {
    G.ritratti.scorda(griglia.map(q => q.c)); griglia = []; clearTimeout(tG); const s = par.cap, B = []; G.primoPiano = par.v; aspetti.hidden = !s && par.c !== 'iride'; viste();
    if (par.id === 'completi') B.push(h('div.griglia.alta', COMPLETI.map(c => casella('tutto', () => ({ ...L, ...c.o }), { 'aria-label': c.n, title: c.n, onclick: () => { ricorda('completo'); Object.assign(L, c.o); vesti(); pl.g.atterra(.7); pl.g.fai('gioia', 1.2); emit('ui', 'sel'); } }))));
    else if (par.id === 'salvati') B.push(armadio());
    else {
      nota(); B.push(avviso);
      if (s && asp !== 'm') { B.push(modelli(s + asp, nomi(asp === 'P' ? FANTASIE : FINITURE_T), par.f)); }
      else if (par.m) B.push(modelli(...par.m, par.f, s === 'leg' && S.info('top' + L.top).intero ? { top: 0 } : {}));
      if (par.s) B.push(...par.s.map(brevi)); if (par.q && !(s && asp !== 'm')) B.push(h('div.cursori', par.q.map(cursore)));
    }
    scheda.replaceChildren(...B); corpo.scrollTop = 0; corpo.parentElement && (corpo.parentElement.scrollTop = 0); tavolozza();
  }
  /** i propri aspetti messi da parte */
  function armadio() {
    const W = G.s.guardaroba, el = h('div.griglia.alta'); el.append(h('button.capo.piu', { onclick: () => { metti(); parte(); } }, icon('plus', 28), h('small', 'Salva questo')), ...W.map((c, i) => { const o = daCodice(c), b = casella('tutto', () => o, { 'aria-label': 'Aspetto ' + (i + 1), onclick: () => { ricorda('salvato'); Object.assign(L, o); vesti(); pl.g.fai('gioia', 1.2); emit('ui', 'sel'); } }); b.className = ''; return h('div.capo.set', b, h('button.via', { 'aria-label': 'Togli l’aspetto ' + (i + 1), onclick: () => { W.splice(W.indexOf(c), 1); save(true); parte(); emit('ui', 'back'); } }, icon('x', 14))); })); return el;
  }
  const metti = () => { const W = G.s.guardaroba, c = codice(L); if (W.includes(c)) return ui.toast({ t: 'Ce l’hai già', s: 'Questo aspetto è tra i tuoi.', ic: 'heart' }); if (W.length >= ARMADIO) return ui.toast({ t: 'Armadio pieno', s: 'Togli un aspetto per salvarne un altro.', ic: 'gruccia' }); W.unshift(c); save(true); emit('ui', 'sel'); ui.toast({ t: 'Aspetto salvato', s: 'Lo ritrovi in Idee, tra i tuoi.', ic: 'heart' }); };

  // ---- tavolozza: prima il canale, poi la famiglia, poi la tinta
  const canali = (p = par) => { if (p.cap) { const s = p.cap; if (!L[s] && PRIME[s]) return []; const u = S.canali(s + L[s]), o = [0, 1, 2].filter(i => u.has(3 + i) || i === 1 && L[s + 'P']).map(i => [s + 'ABC'[i], PARTI[s][i]]); if (u.has(6)) o.push(['luc', 'Luci']); if (u.has(7)) o.push(['fer', 'Metallo']); if (u.has(9)) o.push(['cal', 'Calze']); return o; }
    if (p.c === 'iride') return due2() ? [['iSA', 'Sin. sopra'], ['iSB', 'Sin. sotto'], ['iDA', 'Des. sopra'], ['iDB', 'Des. sotto']] : [...occhi, ['ocB', 'Bianco']]; return (p.c || []).filter(c => !c[3] || c[3](L)); };
  const usati = () => { const o = new Map(); for (const s of SEZIONI) for (const p of s.p) for (const [k, n] of canali(p)) if (!o.has(L[k])) o.set(L[k], n + ', ' + nomeTinta(L[k])); return [...o].map(([c, n]) => [n, c]); };
  /** colora un canale; le parti che prima erano uguali restano uguali */
  const colora = (k, c, g) => { ricorda(g || 'c' + k); const era = L[k]; L[k] = c; if (k === 'caA') for (const q of ['caP', 'caS']) if (L[q] === era) L[q] = c; if (!due && par.c === 'iride') { if (k === 'iSA') L.iDA = c; if (k === 'iSB') L.iDB = c; } if (k === 'caP' && L.caQ < 8) L.caQ = 45; if (k === 'roC' && L.ros < 8) L.ros = 55; if (k === 'omC' && L.omb < 8) L.omb = 55; dopo(); poi(); };
  function tavolozza() {
    const C = canali(); if (!C.length) { const t = par.id === 'completi' ? 'Prova un completo: colori e dettagli si cambiano dopo, pezzo per pezzo.' : par.id === 'salvati' ? 'Tieni qui fino a ' + ARMADIO + ' aspetti e torna a quello che vuoi con un tocco.' : par.c || par.cap ? 'Scegli un modello e potrai colorarlo.' : ''; can = null; tav.hidden = !t; tav.replaceChildren(t ? h('p.vuoto', t) : ''); return; } tav.hidden = false;
    if (!C.some(c => c[0] === can)) can = ultima[par.id] && C.some(c => c[0] === ultima[par.id]) ? ultima[par.id] : C[0][0]; const cx = C.find(c => c[0] === can), extra = EXTRA[cx[2]];
    const chip = ([k, n]) => h('button.canale', { 'aria-pressed': String(k === can), vars: { c: esa(L[k]) }, onclick: () => { can = ultima[par.id] = k; tavolozza(); tav.querySelector('.canale[aria-pressed=true]')?.focus({ preventScroll: true }); emit('ui', 'tab'); } }, h('i'), h('span', h('b', n), h('small', nomeTinta(L[k]))));
    const barra = h('div.canali', { role: 'group', 'aria-label': 'Che cosa colorare' }, C.map(chip));
    const F = [['libero', 'Libero'], extra && [cx[2], extra[0]], ...FAMIGLIE.map(f => [f.id, f.n]), ['uso', 'In uso']].filter(Boolean); if (!F.some(f => f[0] === fam) || fam in EXTRA && fam !== cx[2]) fam = F[1][0]; if (extra && !ultima['f' + can]) fam = cx[2]; else if (ultima['f' + can]) fam = ultima['f' + can];
    const posto = h('div.posto-tinte'), aggiorna = () => { const b = barra.querySelector('.canale[aria-pressed=true]'); b.style.setProperty('--c', esa(L[can])); b.querySelector('small').textContent = nomeTinta(L[can]); for (const [i, c] of C.entries()) barra.children[i].style.setProperty('--c', esa(L[c[0]])); };
    const riempi = () => {
      if (fam === 'libero') { posto.replaceChildren(libero(can, aggiorna)); return; } const T = fam === 'uso' ? usati() : EXTRA[fam]?.[1] || FAMIGLIE.find(f => f.id === fam).c;
      const el = h('div.colori', { role: 'group', 'aria-label': 'Tinte' }, T.map(([n, c]) => h('button', { vars: { c: esa(c) }, 'aria-pressed': String(L[can] === c), 'aria-label': n, title: n, onclick: e => { colora(can, c); segna(el, e.currentTarget); aggiorna(); pl.g.atterra(.25); emit('ui', 'sel'); } }))); posto.replaceChildren(el); sfuma(el); const s = el.querySelector('[aria-pressed=true]'); if (s && el.scrollWidth > el.clientWidth) el.scrollLeft = s.offsetLeft - el.clientWidth / 2;
    };
    const fila = h('div.famiglie', { role: 'group', 'aria-label': 'Famiglie di tinte' }, F.map(([id, n]) => h('button' + (id === 'libero' ? '.arco' : ''), { 'aria-pressed': String(id === fam), onclick: e => { fam = ultima['f' + can] = id; segna(fila, e.currentTarget); riempi(); emit('ui', 'tab'); } }, n))); tav.replaceChildren(barra, fila, posto); riempi(); const a = fila.querySelector('[aria-pressed=true]'); if (a && tav.isConnected) fila.scrollLeft = a.offsetLeft - fila.clientWidth / 2 + a.offsetWidth / 2; for (const x of [barra, fila]) sfuma(x);
  }
  /** colore libero: tinta, vivacità, luce, oppure il codice scritto a mano */
  function libero(k, aggiorna) {
    let [H, Z, Y] = hsl(L[k]); const riga = (n, max, v, fn) => { const i = h('input', { type: 'range', min: 0, max, step: 1, value: Math.round(v), 'aria-label': n }); i.addEventListener('input', () => { fn(+i.value); metti(); }); return [h('label.cursore', h('span', n), i), i]; };
    const [a, iH] = riga('Tinta', 360, H, v => { H = v; if (Z < 4) Z = 70; if (Y < 6 || Y > 96) Y = 52; }), [b, iZ] = riga('Vivacità', 100, Z, v => { Z = v; }), [c, iY] = riga('Luce', 100, Y, v => { Y = v; }), campo = h('input', { type: 'text', maxLength: 7, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Codice del colore' }), mostra = h('i.campione');
    const piste = () => { iZ.value = Math.round(Z); iY.value = Math.round(Y); iH.style.setProperty('--pista', 'linear-gradient(90deg,#f33,#ff3,#3f3,#3ff,#33f,#f3f,#f33)'); iZ.style.setProperty('--pista', `linear-gradient(90deg,hsl(${H} 0% ${Y}%),hsl(${H} 100% ${Y}%))`); iY.style.setProperty('--pista', `linear-gradient(90deg,#000,hsl(${H} ${Z}% 50%),#fff)`); mostra.style.background = esa(L[k]); if (document.activeElement !== campo) campo.value = esa(L[k]).toUpperCase(); }, metti = () => { colora(k, daHsl(H, Z, Y), 'libero' + k); piste(); aggiorna(); };
    campo.addEventListener('input', () => { const m = /^#?([0-9a-f]{6})$/i.exec(campo.value.trim()); campo.classList.toggle('male', !m); if (!m) return; const v = parseInt(m[1], 16); [H, Z, Y] = hsl(v); colora(k, v, 'codice' + k); iH.value = Math.round(H); piste(); aggiorna(); }); campo.addEventListener('blur', () => { campo.classList.remove('male'); piste(); }); piste(); return h('div.libero', h('div.cursori', a, b, c), h('div.codice', mostra, campo));
  }

  // ---- medaglie delle sezioni e linguette delle parti
  const pezzi = h('div.pasti.scorri.parti', { role: 'group', 'aria-label': 'Parti' }), linguette = () => pezzi.replaceChildren(...sez.p.map(p => h('button', { 'aria-pressed': String(p === par), onclick: e => { segna(pezzi, e.currentTarget); vai(sez, p); emit('ui', 'tab'); } }, p.n)));
  const medaglie = h('div.medaglie', { role: 'tablist', 'aria-label': 'Parti del personaggio' }, SEZIONI.map(s => h('button', { role: 'tab', 'aria-selected': String(s === sez), 'aria-label': s.n, 'data-focus': s === sez ? '' : null, onclick: () => { vai(s, s.p.find(p => p.id === ultima['s' + s.id]) || s.p[0]); emit('ui', 'tab'); } }, icon(s.ic, 26), h('span', s.n))));
  function vai(s, p) { const cambia = s !== sez; sez = s; par = p; ultima['s' + s.id] = p.id; asp = 'm'; if (cambia || !pezzi.childElementCount) linguette(); else [...pezzi.children].forEach((b, i) => b.setAttribute('aria-pressed', String(s.p[i] === p))); [...medaglie.children].forEach((b, i) => { b.setAttribute('aria-selected', String(SEZIONI[i] === s)); b.toggleAttribute('data-focus', SEZIONI[i] === s); }); titoloEl && (titoloEl.textContent = s.n); vesti(); parte(); const a = pezzi.querySelector('[aria-pressed=true]'); if (a && pezzi.isConnected) pezzi.scrollLeft = a.offsetLeft - pezzi.clientWidth / 2 + a.offsetWidth / 2; sfuma(pezzi); }
  let titoloEl = null; api.gira = d => vai(SEZIONI[(SEZIONI.indexOf(sez) + d + SEZIONI.length) % SEZIONI.length], (s => s.p.find(p => p.id === ultima['s' + s.id]) || s.p[0])(SEZIONI[(SEZIONI.indexOf(sez) + d + SEZIONI.length) % SEZIONI.length]));

  // ---- si tocca il personaggio: si apre la parte che sta sotto il dito
  let giu = null; const cerca = (x, y) => {
    const g = pl.g, C = V.R.cam.position, k = V.R.A / (2 * Math.tan(V.R.cam.fov * Math.PI / 360)), te = .88 + .25 * L.tes / 100, al = g.K.alza, c = Math.cos(g.yaw), s = Math.sin(g.yaw), dx = C.x - g.pos.x, dz = C.z - g.pos.z, dl = Math.hypot(dx, dz) || 1, lx = (dx * c - dz * s) / dl, lz = (dx * s + dz * c) / dl; let q = 1.9, b = null;
    for (const [sz, pz, px, py, pzz, r] of TOCCHI) for (const m of px ? [1, -1] : [1]) { let X = px * m, Y = py, Z = pzz; const n = Math.hypot(X, Z) || 1; if ((X * lx + Z * lz) / n < -.12) continue; if (Y > .785) { X *= te; Z *= te; Y = .785 + (Y - .785) * te; } Y += al * Math.min(1, py / .4); const o = V.schermo(g.pos.x + (X * c + Z * s) * g.scala, g.pos.y + Y * g.scala, g.pos.z + (Z * c - X * s) * g.scala); if (!o) continue; const d = Math.hypot(o.x - x, o.y - y) / Math.max(r * g.scala * k / o.d, 14); if (d < q) { q = d; b = [sz, pz]; } }
    if (b && b[0] === 'capelli' && L.hat && !par.via?.includes('hat')) b = ['accessori', 'hat']; return b;
  };
  api.giu = e => { giu = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }; api.muovi = e => { if (giu && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 9) { giu = null; aiuto.classList.add('via'); } };
  api.su = e => { const g = giu; giu = null; if (!g || e.type !== 'pointerup' || e.timeStamp - g.t > 380) return; const b = cerca(e.clientX, e.clientY); if (!b) return; aiuto.classList.add('via'); const s = SEZIONI.find(q => q.id === b[0]), p = s.p.find(q => q.id === b[1]); if (p === par) { pl.g.atterra(.5); return; } vai(s, p); pl.g.atterra(.6); emit('ui', 'tab'); };
  const aiuto = h('p.aiuto', 'Tocca una parte del corpo per cambiarla.\nTrascina per girarti intorno.');

  /** a caso, ma solo la sezione aperta; dalle idee si cambia tutto */
  const campi = s => { const o = []; for (const p of s.p) { if (p.cap) o.push(p.cap, ...[...'ABCFP'].map(x => p.cap + x)); if (p.m && !p.cap) o.push(p.m[0]); for (const q of [...(p.q || []), ...(p.s || []), ...(Array.isArray(p.c) ? p.c : [])]) o.push(q[0]); if (p.c === 'iride') o.push('iSA', 'iSB', 'iDA', 'iDB'); } return o; };
  const caso = () => { ricorda('caso' + performance.now()); const R = aCaso(); if (sez.id === 'idee') Object.assign(L, R); else for (const k of campi(sez)) if (k in TIPO && k !== 'pel' || sez.id === 'corpo') L[k] = R[k] ?? L[k]; due = 0; vesti(); parte(); pl.g.atterra(.7); const p = pl.p; V.fx.stelle(p.x, pl.y + 1.1 * pl.g.scala, p.z, 8, 0xf7e3ae, 1.4); emit('ui', 'sel'); };
  const fine = () => { if (nuovo) { G.s.look = { ...L }; api.args.avanti(); } else ui.close(); };
  corpo.append(scheda); const el = sheet(titolo, 'specchio', { cls: 'editor', fisso: nuovo, extra: h('span.due', bI, bA), foot: [h('button.btn', { 'aria-label': 'A caso', title: 'A caso', onclick: caso }, icon('dice', 22), h('span', 'A caso')), h('button.btn', { 'aria-label': 'Salva questo aspetto', title: 'Salva questo aspetto', onclick: metti }, icon('heart', 22), h('span', 'Salva')), h('button.btn.pri', { onclick: fine }, icon(nuovo ? 'right' : 'check', 22), h('span', nuovo ? 'Avanti' : 'Fatto'))] }, corpo);
  titoloEl = el.querySelector('h2'); titoloEl.textContent = sez.n; el.querySelector('.fregio').remove(); el.prepend(medaglie); el.querySelector('header').after(pezzi, aspetti); el.querySelector('.body').after(tav); el.append(aiuto); setTimeout(() => aiuto.classList.add('via'), 14000);
  ui.canvasDown = api.giu; ui.canvasMove = api.muovi; ui.canvasUp = api.su; vai(sez, par); return el;
}
const comune = {
  lato: 1, annulla: (api, avanti) => avanti ? api.rifai() : api.annulla(),
  key(code, e, api) { if (code === 'KeyQ' || code === 'KeyE') { api.gira(code === 'KeyE' ? 1 : -1); emit('ui', 'tab'); return true; } return false; },
};
const stacca = api => { api.ferma?.(); ui.canvasDown = ui.canvasMove = ui.canvasUp = null; G.primoPiano = null; };
/** args: {nuovo, avanti()} */
ui.panels.creatore = { ...comune, make(api) { const el = atelier(api, 'Il tuo personaggio'); el.classList.add('nuovo'); el.querySelector('header .dx').append(h('button.x', { 'aria-label': 'Torna al titolo', title: 'Torna al titolo', onclick: () => api.args.indietro() }, icon('x', 20))); return el; }, back(api) { api.args.indietro(); return true; }, done(api) { stacca(api); G.s.look = { ...api.L }; G.vill.pl.g.vesti({ ...G.s.look }); } };
ui.panels.vestiario = {
  ...comune, make: api => atelier(api, 'Specchio'),
  se() { if (G.vill.pl.nuota) return { t: 'Prima esci dall’acqua', s: 'Poi potrai cambiarti.', ic: 'wave' }; if (G.partita?.gara.viva) return { t: 'Adesso stai correndo', s: 'Ti cambi dopo il traguardo.', ic: 'clock' }; },
  done(api) { stacca(api); const nuovo = codice(api.L) !== codice(G.s.look); G.s.look = { ...api.L }; G.vill.pl.g.vesti({ ...G.s.look }); save(true); if (nuovo) { const { pl, fx } = G.vill, p = pl.p; pl.g.fai('gioia', 1.2); fx.stelle(p.x, pl.y + 1.1 * pl.g.scala, p.z, 10, 0xf7e3ae, 1.5); emit('vestito'); } },
};
