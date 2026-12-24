// Interfaccia: HUD, avvisi, dialoghi, etichette e pila di schermate. Il gioco parla con la UI solo tramite eventi e questi metodi.
import { h, icon } from './icons.js';
import { globo } from './globo.js';
import { G } from '../state.js';
import { I, tap, setDevice } from '../core/input.js';
import { on, emit, clamp, fmtTime } from '../core/util.js';
import { trend, PHASE } from '../world/trend.js';
export { h, icon };
const $ = id => document.getElementById(id);
export const ui = { stack: [], panels: {}, tags: new Map(), dlg: null };
const FOC = 'button:not([disabled]),input:not([disabled]),select,textarea,summary,a[href],[tabindex="0"]';
const visibile = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';

// ---- pila di schermate -----------------------------------------------------------------------------
ui.open = (name, args) => {
  const p = ui.panels[name]; if (!p || ui.stack.some(s => s.name === name) || ui.dlg) return; const no = p.se?.(); if (no) { ui.toast(no); return; } const s = { name, p, args, prev: document.activeElement }; s.api = { close: () => ui.close(name), args };
  const el = p.make(s.api); s.el = h('div.scr' + (p.lato ? '.lato' : ''), h('div.velo', { onclick: () => ui.back() }), el); ui.stack.at(-1)?.el.setAttribute('inert', ''); $('screens').append(s.el); ui.stack.push(s); sync(); requestAnimationFrame(() => s.el.classList.add('in')); emit('ui', 'open'); focusIn(s.el); return s;
};
ui.close = name => {
  const i = name ? ui.stack.findIndex(s => s.name === name) : ui.stack.length - 1; if (i < 0) return; const [s] = ui.stack.splice(i, 1); s.p.done?.(s.api); s.el.classList.remove('in'); s.el.setAttribute('inert', ''); setTimeout(() => s.el.remove(), 200);
  const top = ui.stack.at(-1); if (top) { top.el.removeAttribute('inert'); if (s.prev?.isConnected && top.el.contains(s.prev)) s.prev.focus({ preventScroll: true }); else focusIn(top.el); } else document.activeElement?.blur?.(); sync(); emit('ui', 'close');
};
ui.closeAll = () => { while (ui.stack.length) ui.close(); };
ui.isOpen = n => ui.stack.some(s => s.name === n);
ui.top = () => ui.stack.at(-1);
/** la schermata copre il mondo? allora si può smettere di disegnarlo a ogni fotogramma */
ui.copre = () => { const t = ui.stack.at(-1); return !!t && !t.p.lato; };
function sync() { I.lock = ui.stack.length || ui.dlg || ui.modal || ui.cine ? 1 : 0; I.keys.clear(); I.tx = I.ty = 0; const c = document.body.classList; c.toggle('panel', !!ui.stack.length); c.toggle('cine', !!(ui.dlg || ui.cine)); emit('layout'); }
ui.sync = sync;
function focusIn(el) { requestAnimationFrame(() => { if (el.contains(document.activeElement)) return; const t = el.querySelector('[data-focus]') || [...el.querySelectorAll(FOC)].find(visibile); if (t && (I.device !== 'touch' || !/INPUT|TEXTAREA/.test(t.tagName))) t.focus({ preventScroll: true }); }); }
ui.focusIn = focusIn;
// Spostamento del fuoco per vicinanza geometrica: frecce e croce del gamepad
ui.nav = dir => {
  const su = ui.modal || ui.dlg ? null : ui.top(); if (su?.p.nav?.(dir, su.api)) return; // il pannello può tenere per sé le frecce (spostare un mobile)
  const root = ui.modal || ui.dlg?.el || ui.top()?.el || (G.scena === 'titolo' ? $('title') : null); if (!root) return; const list = [...root.querySelectorAll(FOC)].filter(visibile), cur = document.activeElement; if (!list.includes(cur)) { list[0]?.focus(); return; }
  if (cur.type === 'range' && (dir === 'ArrowLeft' || dir === 'ArrowRight')) { cur.value = +cur.value + (dir === 'ArrowRight' ? 1 : -1) * (cur.step || 1); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bd = 1e9;
  for (const e of list) { if (e === cur) continue; const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, f = dir === 'ArrowDown' ? dy : dir === 'ArrowUp' ? -dy : dir === 'ArrowRight' ? dx : -dx, s = dir === 'ArrowDown' || dir === 'ArrowUp' ? Math.abs(dx) : Math.abs(dy); if (f < 5) continue; const d = f + s * 2.4; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); emit('ui', 'move'); }
};
ui.confirm = () => { const su = ui.modal || ui.dlg ? null : ui.top(); if (su?.p.conferma?.(su.api)) return; if (ui.dlg && !ui.dlg.el.contains(document.activeElement)) return ui.dlg.next(); document.activeElement?.click?.(); };
ui.back = () => { if (ui.modal) return ui.modalClose(null); if (ui.dlg) return ui.dlg.skip(); if (ui.stack.length) { const s = ui.top(); if (s.p.back?.(s.api)) return; ui.close(); } };
ui.tab = d => { const su = ui.modal ? null : ui.top(); if (su?.p.tab?.(d, su.api)) return; const t = ui.top()?.el.querySelectorAll('[role=tab]'); if (!t?.length) return; const i = [...t].findIndex(e => e.getAttribute('aria-selected') === 'true'); t[(i + d + t.length) % t.length].click(); };
const SC = { KeyM: 'mappa', KeyN: 'missioni', KeyJ: 'diario', KeyP: 'andamento', KeyV: 'vestiario', KeyO: 'persone', KeyC: 'gesti', KeyK: 'posa', Escape: 'menu' };
ui.key = (code, e) => {
  if (ui.modal) { if (code === 'Escape') ui.modalClose(null); else if (code.startsWith('Arrow')) { e?.preventDefault(); ui.nav(code); } return; }
  if (ui.dlg) { if (code.startsWith('Arrow') || code === 'KeyW' || code === 'KeyS') { e?.preventDefault(); ui.nav(code === 'KeyW' ? 'ArrowUp' : code === 'KeyS' ? 'ArrowDown' : code); } else if (['Space', 'KeyE', 'Enter'].includes(code)) { if (ui.dlg.el.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' && ui.dlg.ready) { if (code === 'KeyE') document.activeElement.click(); } else { e?.preventDefault(); ui.dlg.next(); } } else if (code === 'Escape') ui.dlg.skip(); else if (/^Digit[1-6]$/.test(code)) ui.dlg.pick(+code[5] - 1); return; }
  if (ui.stack.length) { const s = ui.top(); if (s.p.key?.(code, e, s.api)) return; if (code === 'Escape') ui.back(); else if (SC[code] === s.name) ui.close(); else if (code.startsWith('Arrow')) { e?.preventDefault(); ui.nav(code); } return; }
  if (G.scena === 'titolo') { if (code.startsWith('Arrow')) { e?.preventDefault(); ui.nav(code); } return; } if (ui.cine) { if (['Escape', 'Space', 'KeyE', 'Enter'].includes(code)) ui.cine.skip?.(); return; }
  if (code === 'Enter' || code === 'KeyT') { e?.preventDefault(); ui.open('gesti', { t: 'frasi' }); return; } if (/^Digit[1-9]$/.test(code)) { emit('emote', +code[5] - 1); return; } if (code === 'KeyH') { emit('casa'); return; } if (SC[code]) ui.open(SC[code]);
};
// Finestra di conferma (niente confirm() del browser)
/** domanda con due risposte. attesa: millisecondi in cui non risponde a niente, per le domande che arrivano da sole mentre si gioca */
ui.ask = (title, text, yes = 'Sì', no = 'Annulla', danger, attesa = 0) => new Promise(ok => { const t0 = performance.now(), prev = document.activeElement, m = ui.modal = h('div.modal' + (attesa ? '.attesa' : ''), { role: 'dialog', 'aria-label': title }, h('div.box', h('h2', title), text && h('p', text), h('div.row', no && h('button.btn', { onclick: () => ui.modalClose(false) }, no), h('button.btn.' + (danger ? 'bad' : 'pri'), { 'data-focus': '', onclick: () => ui.modalClose(true) }, yes)))); ui.top()?.el.setAttribute('inert', ''); ui.modalClose = v => { if (performance.now() - t0 < attesa) return; m.remove(); ui.modal = null; ui.top()?.el.removeAttribute('inert'); sync(); prev?.focus?.({ preventScroll: true }); ok(v); }; document.body.append(m); sync(); focusIn(m); });

// ---- pannello standard ------------------------------------------------------------------------------
export function sheet(title, ic, o, ...body) { return h('section.sheet' + (o.cls ? '.' + o.cls : ''), { role: 'dialog', 'aria-label': title }, h('div.fregio', icon(ic, 24)), h('header', h('span.sx', o.extra), h('h2', title), h('span.dx', !o.fisso && h('button.x', { 'aria-label': 'Chiudi', onclick: () => ui.close() }, icon('x', 20)))), o.tabs, h('div.body', ...body), o.foot && h('footer', o.foot)); }
export function tabs(list, sel, fn) { const el = h('div.tabs', { role: 'tablist' }); const draw = s => { el.replaceChildren(...list.map(([id, t, ic]) => h('button', { role: 'tab', 'aria-selected': String(id === s), 'data-focus': id === s ? '' : null, onclick: () => { if (id === s) return; draw(id); el.querySelector('[aria-selected=true]')?.focus({ preventScroll: true }); fn(id); emit('ui', 'tab'); } }, ic && icon(ic, 18), h('span', t)))); const q = el.querySelector('[aria-selected=true]'); if (q && el.isConnected) q.scrollIntoView({ block: 'nearest', inline: 'center' }); }; draw(sel); el.set = draw; return el; }

// ---- HUD --------------------------------------------------------------------------------------------
const hud = {}; let promptK = '';
/** le schermate a portata di tasto, in basso a sinistra sul computer */
const RAPIDI = [['vestiario', 'Specchio', 'shirt', 'V'], ['missioni', 'Missioni', 'penna', 'N'], ['mappa', 'Mappa', 'map', 'M'], ['diario', 'Diario', 'book', 'J'], ['andamento', 'Andamento', 'chart', 'P']];
/** il sigillo rosso accanto a una voce: lì c'è qualcosa da fare oggi */
ui.nuovo = (id, v) => hud.rapidi?.children[RAPIDI.findIndex(r => r[0] === id)]?.classList.toggle('nuovo', !!v);
export const fascia = o => o < 5 ? 'notte' : o < 7 ? 'alba' : o < 12 ? 'mattina' : o < 17 ? 'pomeriggio' : o < 19.6 ? 'tramonto' : o < 22 ? 'sera' : 'notte';
export const fmtOra = o => { const m = Math.floor(o * 60 + 1e-6) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
ui.init = () => {
  hud.gl = globo(); hud.chip = h('button.orolo', { 'aria-label': 'Ora e andamento del Rift', title: 'Andamento del Rift (P)', onclick: () => ui.open('andamento') }, hud.gl.el, h('span.ora', h('b', hud.ora = h('span'), hud.fas = h('em')), hud.left = h('small')));
  hud.goal = h('button.goal', { hidden: true, tabIndex: -1, onclick: () => hud.apri && ui.open(hud.apri) }, h('div.arrow', hud.arrow = icon('jump', 20)), h('div', hud.gt = h('b'), hud.gd = h('small')));
  hud.gem = h('span'); $('hud').append(h('div.tl', hud.chip, hud.goal), h('div.tr', hud.gems = h('div.gems', { title: 'Cristalli: moneta di gioco, senza valore reale' }, icon('gem', 22), hud.gem), hud.arr = h('button.arr', { hidden: true, 'aria-label': 'Arreda', title: 'Arreda (H)', onclick: () => emit('casa') }, icon('sofa', 26)), h('button.ingr', { 'aria-label': 'Menu', title: 'Menu (Esc)', onclick: () => ui.open('menu') }, icon('menu', 26))));
  hud.prompt = h('button.prompt', { hidden: true, onclick: () => tap('act') }); hud.toasts = h('div.toasts', { 'aria-live': 'polite' }); hud.sub = h('div.sub', { 'aria-live': 'polite' }); hud.banner = h('div.banner'); hud.timer = h('div.timer', { hidden: true }); hud.fps = h('div.fps', { hidden: true });
  hud.hint = h('div.hint', ...[[['W', 'A', 'S', 'D'], 'cammina'], [['Maiusc'], 'corri'], [['Spazio'], 'salta'], [['E'], 'interagisci'], [['Q'], 'osserva'], [['R'], 'vista alle spalle']].map(([k, t]) => h('span', k.map(x => h('kbd', x)), t))); hud.rapidi = h('nav.rapidi', { 'aria-label': 'Schermate' }, RAPIDI.map(([id, t, ic, k]) => h('button', { 'aria-label': t, tabIndex: -1, onclick: () => ui.open(id) }, h('i', icon(ic, 24)), h('kbd', k), h('span', t)))); document.body.append(h('div.sopra', hud.toasts)); $('hud').append(hud.banner, hud.timer, hud.sub, hud.prompt, hud.rapidi, hud.hint, hud.fps);
  const tb = (id, ic, t, k, hold) => { const b = h('button.' + id, { 'aria-label': t }, icon(ic, id === 'j' ? 34 : 27)); b.addEventListener('pointerdown', e => { e.preventDefault(); setDevice('touch'); tap(k); if (hold) I.touchHold = true; b.classList.add('on'); }); const up = () => { if (hold) I.touchHold = false; b.classList.remove('on'); }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, up); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
  $('hud').append(hud.pad = h('div.pad', tb('s', 'lente', 'Osserva', 'sniff'), h('button.m', { 'aria-label': 'Gesti', onclick: () => ui.open('gesti') }, icon('smile', 26)), hud.actB = tb('a', 'hand', 'Interagisci', 'act'), tb('j', 'jump', 'Salta', 'jump', true)));
  on('gemme', d => { hud.gem.textContent = (G.s?.gemme ?? 0).toLocaleString('it-IT'); if (d?.n) { hud.gems.classList.remove('pop'); void hud.gems.offsetWidth; hud.gems.classList.add('pop'); } }); on('toast', ui.toast);
};
/** dentro casa compare il pulsante per arredare */
ui.casa = v => { hud.arr.hidden = !v; };
ui.suggerimenti = v => hud.hint.classList.toggle('via', !v);
ui.toast = d => { if (!hud.toasts) return; const el = h('div.toast', icon(d.ic || 'star', 24), h('div', h('b', d.t), d.s && h('small', d.s))); hud.toasts.append(el); while (hud.toasts.children.length > 3) hud.toasts.firstChild.remove(); setTimeout(() => el.classList.add('out'), d.ms || 3600); setTimeout(() => el.remove(), (d.ms || 3600) + 300); };
let bT = 0; ui.banner = (t, s, ms = 3000) => { hud.banner.replaceChildren(h('b', t), s ? h('span', s) : ''); hud.banner.classList.remove('in'); void hud.banner.offsetWidth; hud.banner.classList.add('in'); clearTimeout(bT); bT = setTimeout(() => hud.banner.classList.remove('in'), ms); };
let sT = 0; ui.sub = (who, t, ms) => { clearTimeout(sT); if (!t) { hud.sub.classList.remove('in'); return; } hud.sub.replaceChildren(who ? h('b', who + ' ') : '', h('span', t)); hud.sub.classList.add('in'); sT = setTimeout(() => hud.sub.classList.remove('in'), ms || 2200 + t.length * 45); };
/** fumetto con l'azione possibile, ancorato a un punto dello schermo */
ui.prompt = (label, ic, x, y, n = 1) => {
  const k = label ? label + ic + I.device + (n > 1) : ''; if (k !== promptK) { promptK = k; hud.prompt.hidden = !label; hud.actB.classList.toggle('hot', !!label); if (label) { hud.prompt.replaceChildren(I.device === 'touch' ? icon(ic || 'hand', 24) : h('kbd', I.device === 'pad' ? 'X' : 'E'), h('span', label), n > 1 && I.device !== 'touch' ? h('small', h('kbd', I.device === 'pad' ? 'RB' : 'Tab'), 'altro') : ''); hud.pw = 0; hud.actB.replaceChildren(icon(ic || 'hand', 27)); hud.actB.setAttribute('aria-label', label); } }
  if (label) { hud.pw ||= hud.prompt.offsetWidth; const m = hud.pw / 2 + 10; hud.prompt.style.transform = `translate(${clamp(x, m, innerWidth - m).toFixed(1)}px,${clamp(y, 96, innerHeight - 60).toFixed(1)}px) translate(-50%,-100%)`; }
};
ui.timer = t => { hud.timer.hidden = t === null; if (t !== null) hud.timer.textContent = t; };
ui.fps = t => { hud.fps.hidden = !t; if (t) hud.fps.textContent = t; };
let hudT = 0, goalK = '', K = {};
const testo = (e, k, t) => { if (K[k] !== t) { K[k] = t; e.textContent = t; } };
/** m = {ora}: da chiamare a ogni fotogramma, si aggiorna da sola qualche volta al secondo */
ui.hud = (dt, m, goal) => {
  hudT -= dt; if (hudT > 0) return; hudT = .12; const v = trend.view, ph = trend.phase; hud.gl.set({ water: v.water, aurora: v.aurora, planet: v.planet, ora: m.ora }); testo(hud.ora, 'ora', fmtOra(m.ora)); testo(hud.fas, 'fas', fascia(m.ora));
  testo(hud.left, 'left', trend.source === 'arc' ? 'Ultima lettura vera' : PHASE[ph.id].nome + (ph.left != null ? ', ' + PHASE[ph.next].nome.toLowerCase() + ' fra ' + fmtTime(ph.left) : ''));
  const k = goal ? goal.t : ''; if (k !== goalK) { goalK = k; hud.goal.hidden = !k; hud.gt.textContent = k; hud.apri = goal?.apri || null; hud.goal.classList.toggle('apre', !!hud.apri); hud.goal.classList.remove('new'); void hud.goal.offsetWidth; hud.goal.classList.add('new'); } if (goal) { testo(hud.gd, 'gd', goal.d != null ? Math.round(goal.d) + ' m' + (goal.nota ? ', ' + goal.nota : '') : goal.nota || ''); hud.arrow.parentElement.style.display = goal.a == null ? 'none' : ''; if (goal.a != null) hud.arrow.style.transform = `rotate(${goal.a.toFixed(2)}rad)`; }
};

// ---- etichette sopra i personaggi ----------------------------------------------------------------------
let zT = -999, zL = []; const zone = () => { const n = performance.now(); if (n - zT > 400) { zT = n; zL = /titolo|cine|panel/.test(document.body.className) ? [] : [...$('hud').querySelectorAll('.tl,.tr')].map(e => e.getBoundingClientRect()).filter(r => r.width); } return zL; };
ui.tag = (id, o) => { if (o && !o.say && ui.coperti?.has(id)) return; let t = ui.tags.get(id); if (!o) { t?.el.remove(); ui.tags.delete(id); return; } if (!t) { t = { el: h('div.tag'), k: '' }; $('tags').append(t.el); ui.tags.set(id, t); } const k = [o.n, o.r, o.say, o.mark, o.cls].join('|'); if (k !== t.k) { t.k = k; t.el.className = 'tag ' + (o.cls || ''); t.el.replaceChildren(o.say ? h('div.say', o.say) : '', o.mark ? h('i.mark', icon(o.mark, 20)) : '', o.n ? h('b', o.n) : '', o.r ? h('small', o.r) : ''); t.W = t.el.offsetWidth; t.H = t.el.offsetHeight; t.w = o.say ? t.W : 0; t.h = o.say ? t.H : 0; } t.seen = 1; const e = t.el; t.on = o.x != null; if (!t.on) { if (e.style.display !== 'none') e.style.display = 'none'; return; } if (e.style.display === 'none') e.style.display = ''; let { x, y } = o; if (t.w) { const s = o.s || 1, m = t.w * s / 2 + 8; x = Math.max(m, Math.min(innerWidth - m, x)); y = Math.max(t.h * s + 8, y); for (const z of zone()) if (x + m > z.left && x - m < z.right && y - t.h * s < z.bottom + 6) y = z.bottom + t.h * s + 10; } // un fumetto non esce mai dallo schermo e non finisce sotto ora e cristalli
  t.x = x; t.y = y; t.sc = o.s || 1; t.al = o.a ?? 1; t.d = (o.say ? -100 : 0) + (o.d || 0); e.style.zIndex = 1000 - Math.min(999, Math.round((o.d || 0) * 10)); };
/** a fine fotogramma: le etichette che si pestano si spostano in su, le più vicine restano al loro posto; se non c'è spazio, quella lontana si nasconde */
ui.tagsEnd = () => {
  const L = [], P = []; for (const [id, t] of ui.tags) { if (!t.seen) { t.el.remove(); ui.tags.delete(id); } else if (t.on) L.push(t); t.seen = 0; } if (L.length > 1) L.sort((a, b) => a.d - b.d);
  for (const t of L) { const w = t.W * t.sc / 2 + 1, H = t.H * t.sc; let y = t.y; for (let g = 0; g < 5; g++) { const q = P.find(r => Math.abs(r.x - t.x) < r.w + w && y > r.y - r.h && y - H < r.y); if (!q) break; y = q.y - q.h - 1; } const su = t.y - y, via = su > 74; if (!via) P.push({ x: t.x, y, w, h: H }); const n = via ? 0 : su; t.su = t.su === undefined ? n : t.su + (n - t.su) * .25; t.vis = t.vis === undefined ? +!via : t.vis + (+!via - t.vis) * .25; const s = t.el.style; s.transform = `translate(${t.x.toFixed(1)}px,${(t.y - t.su).toFixed(1)}px) translate(-50%,-100%) scale(${t.sc.toFixed(3)})`; s.opacity = (t.al * t.vis).toFixed(3); }
};

// ---- dialoghi --------------------------------------------------------------------------------------------
ui.say = d => new Promise(ok => { // d: {chi, ruolo, testo, tinta, scelte:[...]} → indice della scelta oppure -1
  let i = 0, done = false; const full = d.testo, txt = h('p'), list = h('div.opts'), more = h('span.more', icon('jump', 20)), foto = d.look && G.ritratti ? h('div.cammeo', { 'aria-hidden': 'true' }, G.ritratti.chiedi(d.look, 'viso', parseInt((d.tinta || '#4a3684').slice(1), 16), { n: 320, umore: d.umore })) : null, el = h('div.dlgbox' + (foto ? '' : '.solo'), { role: 'dialog', 'aria-label': d.chi || 'Dialogo' }, foto, d.chi && h('div.who', h('b', d.chi), d.ruolo && h('small', d.ruolo)), txt, list, more); if (d.tinta) el.style.setProperty('--tinta', d.tinta); const box = $('dlg'), era = box.firstChild; if (era && !era.dataset.fine) el.style.animation = 'none'; box.replaceChildren(el);
  const finish = () => { done = true; txt.textContent = full; if (d.scelte?.length) { list.replaceChildren(...d.scelte.map((c, k) => h('button.opt', { 'data-focus': k === 0 ? '' : null, onclick: () => end(k) }, c.ic && icon(c.ic, 18), h('span', c.t)))); focusIn(list); setTimeout(() => D.ready = true, 120); } else more.classList.add('in'); }, end = k => { clearInterval(iv); emit('ui', 'sel'); ui.dlg = null; ok(k); };
  const sp = G.s?.opz.voci === 2 ? 999 : G.s?.opz.voci === 0 ? 1 : 2, iv = setInterval(() => { if (done) return; i += sp; txt.textContent = full.slice(0, i); if (sp > 99) emit('voce', { d, i: 0, tutto: 1 }); else if (i % 6 < sp && /\w/.test(full[i] || '')) emit('voce', { d, i }); if (i >= full.length) { clearInterval(iv); finish(); } }, 32);
  const D = ui.dlg = { el, ready: false, next: () => { if (!done) { clearInterval(iv); finish(); } else if (!d.scelte?.length) end(-1); else if (!el.contains(document.activeElement)) focusIn(list); }, skip: () => { if (!done) { clearInterval(iv); finish(); } else if (d.scelte?.length) end(d.scelte.length - 1); else end(-1); }, pick: k => { if (done && d.scelte?.[k]) end(k); } }; el.addEventListener('click', e => { if (!e.target.closest('button')) D.next(); }); sync();
});
ui.sayEnd = () => { ui.dlg = null; $('dlg').replaceChildren(); sync(); };
ui.fade = (on, ms = 350, txt = '') => new Promise(ok => { const f = $('fade'); f.style.transitionDuration = ms + 'ms'; f.textContent = txt; f.classList.toggle('on', on); setTimeout(ok, ms + 30); });
