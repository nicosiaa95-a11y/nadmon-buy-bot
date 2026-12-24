// Partita nuova, dopo il personaggio: la casa si sceglie una volta sola, con il mondo vivo al centro; poi si firma il registro della colonia.
import { h, icon, ui, sheet } from './ui.js';
import { G } from '../state.js';
import { I } from '../core/input.js';
import { MODELLI } from '../data/modelli.js';
import { MOBILI } from '../data/furniture.js';
import { NOMI } from '../gioco/esploratori.js';
import { nomePulito } from '../rete/protocollo.js';
import { Miniature } from '../casa/miniature.js';
import { emit } from '../core/util.js';

ui.panels.dimora = {
  lato: 1, back(api) { api.args.indietro(); return true; }, tab(d, api) { api.gira(d); },
  nav(dir, api) { if ((dir !== 'ArrowLeft' && dir !== 'ArrowRight') || !document.activeElement?.closest?.('.fila')) return; api.gira(dir === 'ArrowLeft' ? -1 : 1); return true; },
  key(code, e, api) { const d = { KeyA: -1, KeyQ: -1, KeyD: 1, KeyE: 1 }[code]; if (d) { api.gira(d); return true; } },
  make(api) {
    const A = api.args, V = G.vill; let i = G.s.casa.mod, buio = 0; G.casine ||= new Miniature(V.R, V.W.pk.casa, 240); const nome = h('b'), testo = h('span'), aiuto = h('p.aiuto', I.device === 'touch' ? 'Trascina per girarle intorno' : 'Trascina il mondo per girarle intorno');
    const B = MODELLI.map((M, k) => h('button', { role: 'radio', 'aria-label': M.n, title: M.n, 'data-focus': k === i ? '' : null, onfocus: () => scegli(k), onclick: e => { if (k !== i) return scegli(k); if (e.detail === 0) A.avanti(); else A.cambia(k); } }, G.casine.chiedi(M.m, M.c, 0x4a3782)));
    const scrivi = () => { B.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; }); nome.textContent = MODELLI[i].n; testo.textContent = MODELLI[i].t; }, scegli = k => { if (k === i) return; i = k; scrivi(); A.cambia(k); };
    api.gira = d => { const k = (i + d + B.length) % B.length; scegli(k); B[k].focus({ preventScroll: true }); }; const luna = h('button.tondo.luna', { 'aria-pressed': 'false', 'aria-label': 'Guardala di notte', title: 'Guardala di notte', onclick: () => { buio = 1 - buio; luna.setAttribute('aria-pressed', String(!!buio)); A.notte(buio); emit('ui', 'tab'); } }, icon('moon', 24));
    scrivi(); setTimeout(() => aiuto.classList.add('via'), 9000);
    return h('section.vetrina', { role: 'dialog', 'aria-label': 'Scegli la tua casa' }, h('h2', 'Scegli la tua casa'), h('button.btn.prima-di', { onclick: A.indietro }, icon('left', 20), h('span', 'Indietro')), h('div.fila', { role: 'radiogroup', 'aria-label': 'Modelli di casa' }, B), h('button.btn.pri', { onclick: A.avanti }, icon('home', 20), h('span', 'Abito qui')), h('p.che', { 'aria-live': 'polite' }, nome, testo, h('small', 'Il modello si sceglie solo adesso. Colori, stanze e mobili li cambi quando vuoi.')), luna, aiuto);
  },
};

const elenco = L => { const N = [...new Set(L.map(m => MOBILI[m[0]].n.split(' · ')[0]).map(n => n[0].toLowerCase() + n.slice(1)))]; return N.slice(0, -1).join(', ') + ' e ' + N.at(-1); };
ui.panels.registro = {
  lato: 1, back(api) { if (!api.fatto) api.args.indietro(); return true; },
  make(api) {
    const A = api.args, M = MODELLI[G.s.casa.mod], campo = h('input', { type: 'text', id: 'firma', maxLength: 16, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', 'data-focus': '', 'aria-describedby': 'firma-nota', oninput: () => segna(0), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); firma(); } } }); campo.value = G.s.nome || '';
    const nota = h('small', { id: 'firma-nota', role: 'status' }), segna = v => { campo.classList.toggle('male', !!v); campo.setAttribute('aria-invalid', String(!!v)); nota.classList.toggle('male', !!v); nota.textContent = v ? 'Serve un nome per firmare. Se non ti viene in mente, tocca il dado.' : 'È il nome che leggono gli altri giocatori.'; }; segna(0);
    const dado = h('button.tondo', { 'aria-label': 'Un nome a caso', title: 'Un nome a caso', onclick: () => { let n; do n = NOMI[Math.random() * NOMI.length | 0]; while (n === campo.value); campo.value = n; segna(0); emit('ui', 'tab'); } }, icon('dice', 24)), timbro = h('button.sigillo', { onclick: () => firma() }, h('i'), h('span', 'Firma ed entra'));
    function firma() { if (api.fatto) return; const n = nomePulito(campo.value); if (!n) { segna(1); campo.focus(); emit('ui', 'back'); return; } api.fatto = 1; G.s.nome = n; campo.value = n; campo.blur(); timbro.classList.add('giu'); emit('firma'); setTimeout(A.avanti, 620); }
    const riga = (t, d) => [h('dt', t), h('dd', d)];
    return sheet('Registro della colonia', 'book', { cls: 'perg.registro', fisso: true, foot: [h('button.btn', { onclick: () => ui.back() }, icon('left', 20), h('span', 'Indietro')), timbro] },
      h('div.chi', h('div.cammeo', { 'aria-hidden': 'true' }, G.ritratti.chiedi(G.s.look, 'viso', 0x6a55b0, { n: 320, umore: 'felice' })), h('div', h('label', { for: 'firma' }, 'Come ti chiami?'), h('div.con-dado', campo, dado), nota)),
      h('dl', riga('Casa', M.n), riga('Dentro trovi', elenco(M.mobili)), riga('In tasca', G.s.gemme + ' cristalli')), h('p', 'Il villaggio è vivo anche quando non ci sei: passa a salutare.'));
  },
};
