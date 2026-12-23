// Il tuo gatto: nome, pelo, muso, coda, tuta. Lo si vede cambiare dal vivo nel mondo, accanto al pannello.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { G, owns, save } from '../state.js';
import { SLOTS, TINTE, TINTE_NOMI, PELO, OCCHI, DEFAULT, clean } from '../data/wardrobe.js';
import { emit } from '../core/util.js';
const FONDO = 0xefe7fb;
const tavola = { pelo: PELO, occhi: OCCHI, tinta: TINTE.map((c, i) => [TINTE_NOMI[i], c]) };
/** fila di pastiglie di colore per una voce dell'aspetto */
export function colori(k, L, cambia) { const t = SLOTS[k].tipo, el = h('div.colori', { role: 'group', 'aria-label': SLOTS[k].nome }), d = () => el.replaceChildren(...tavola[t].map(([n, c], i) => h('button', { vars: { c: '#' + c }, 'aria-pressed': String(L[k] === i), 'aria-label': n, title: n, onclick: () => { L[k] = i; cambia(k); d(); el.children[i].focus({ preventScroll: true }); } }))); d(); return el; }
/** caselle con il ritratto vero del gatto per ogni scelta */
export function caselle(k, L, vista, cambia, solo = () => true, bollo = () => null) { const el = h('div.griglia', { role: 'group', 'aria-label': SLOTS[k].nome }), d = () => el.replaceChildren(...SLOTS[k].items.map((it, i) => solo(i) && h('button.capo', { 'aria-pressed': String(L[k] === i), 'aria-label': it.n, title: it.n, onclick: e => { L[k] = i; cambia(k); for (const b of el.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, G.ritratti ? G.ritratti.chiedi(clean({ ...L, [k]: i, ...(k === 'tail' ? { back: 0 } : {}) }), vista, FONDO) : it.n, bollo(k, i))).filter(Boolean)); d(); el.ridai = d; return el; }
const cap = t => h('h3.cap', t);
const SEZ = {
  pelo: (L, c) => { const m = caselle('pat', L, 'viso', c, i => owns('pat', i)); c.dopo = m.ridai; return [cap('Colore del pelo'), colori('fur', L, c), cap('Mantello'), m, cap('Colore delle macchie'), colori('mark', L, c)]; },
  muso: (L, c) => { const a = caselle('eyeS', L, 'viso', c), b = caselle('ears', L, 'viso', c); c.dopo = () => { a.ridai(); b.ridai(); }; return [cap('Colore degli occhi'), colori('eyeC', L, c), cap('Sguardo'), a, cap('Orecchie'), b]; },
  coda: (L, c) => { c.dopo = null; return [cap('Coda'), caselle('tail', L, 'coda', c, i => owns('tail', i))]; },
  tuta: (L, c) => { c.dopo = null; return [cap('Tuta'), colori('topC', L, c), cap('Bande'), colori('topD', L, c), cap('Luci'), colori('luce', L, c), cap('Stivali'), colori('feetC', L, c)]; },
};
/** args: {fine(nome), nuovo} */
ui.panels.creatore = {
  lato: 1, make(api) {
    const L = { ...G.s.look }, pl = G.vill.pl, corpo = h('div', { style: { display: 'contents' } }); let t = 0; let sez = 'pelo'; const veste = () => pl.g.vesti({ ...L, ...(sez === 'coda' ? { back: 0 } : {}) }), cambia = k => { veste(); pl.g.atterra(.55); emit('ui', 'sel'); if (cambia.dopo && /fur|mark|eyeC/.test(k)) { clearTimeout(t); t = setTimeout(cambia.dopo, 160); } }; api.L = L; G.primoPiano = 'tutto';
    const nome = h('input', { type: 'text', maxLength: 16, autocomplete: 'off', spellcheck: 'false', placeholder: 'Scegli un nome', 'aria-label': 'Nome del tuo gatto', value: G.s.nome, oninput: () => { nome.style.borderColor = ''; } }); nome.value = G.s.nome; const vai = s => { const z = sez; sez = s; if ((z === 'coda') !== (s === 'coda')) veste(); G.primoPiano = s === 'coda' ? 'coda' : s === 'tuta' ? 'tutto' : 'viso'; corpo.replaceChildren(...SEZ[s](L, cambia)); };
    const T = tabs([['pelo', 'Pelo', 'paw'], ['muso', 'Muso', 'eye'], ['coda', 'Coda', 'wave'], ['tuta', 'Tuta', 'shirt']], 'pelo', vai); vai('pelo');
    const caso = () => { const r = n => Math.floor(Math.random() * n), P = r(PELO.length); Object.assign(L, { fur: P, mark: (P + 1 + r(PELO.length - 1)) % PELO.length, pat: r(6), eyeC: r(OCCHI.length), eyeS: r(4), ears: r(4), tail: r(4), topC: r(16), topD: r(16), luce: 7 + r(8), feetC: r(16) }); cambia('fur'); vai(sez); };
    const fatto = () => { const n = nome.value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16); if (!n) { nome.style.borderColor = 'var(--rosso)'; nome.focus(); ui.toast({ t: 'Manca il nome', s: 'Scrivi come si chiama il tuo gatto.', ic: 'paw' }); return; } G.s.nome = n; G.s.look = clean(L); api.ok = 1; pl.g.vesti({ ...G.s.look }); ui.close('creatore'); save(true); api.args?.fine?.(); };
    nome.addEventListener('keydown', e => { if (e.key === 'Enter') nome.blur(); });
    return sheet('Il tuo gatto', 'paw', { tabs: T, fisso: api.args?.nuovo, foot: [h('button.btn', { onclick: caso }, icon('dice', 20), 'Sorpresa'), h('button.btn.pri', { onclick: fatto }, api.args?.nuovo ? 'Entra nel Rift' : 'Fatto')] }, h('div', { style: { marginBottom: '.4rem' } }, nome), corpo);
  },
  back(api) { return !!api.args?.nuovo; }, // alla prima creazione non si esce a metà
  done(api) { G.primoPiano = null; if (!api.ok) G.vill.pl.g.vesti({ ...G.s.look }); },
};
