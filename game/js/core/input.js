// Comandi: tastiera, mouse, tocco e gamepad finiscono nello stesso stato "I". I menu bloccano il gioco con I.lock.
import { clamp } from './util.js';
export const I = { mx: 0, my: 0, run: false, jump: false, hold: false, act: false, sniff: false, cambia: false, dietro: false, tocco: null, lx: 0, ly: 0, zoom: 0, lock: 0, device: 'kb', touch: false, sens: 1, inv: 1, keys: new Set(), pad: null, hot: null };
const press = {}, K = I.keys;
export const pressed = k => { const v = press[k]; press[k] = false; return !!v; };
const KEY = { Space: 'jump', KeyE: 'act', KeyF: 'act', KeyQ: 'sniff', Tab: 'cambia', KeyR: 'dietro' };
export const setDevice = d => { if (I.device === d) return; I.device = d; document.documentElement.dataset.dev = d; I.onDevice?.(d); };
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');

export function initInput(canvas, stick, ui) {
  addEventListener('keydown', e => {
    if (typing(e)) { if (e.key === 'Escape') e.target.blur(); return; } if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.code === 'KeyY') && ui.top?.()?.p.annulla) { e.preventDefault(); ui.top().p.annulla(ui.top().api, e.shiftKey || e.code === 'KeyY'); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; setDevice('kb');
    if (I.lock) { if (!e.repeat || e.code.startsWith('Arrow') && ui.top?.()?.p.nav) ui.key(e.code, e); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; K.add(e.code); if (KEY[e.code]) press[KEY[e.code]] = true; ui.key(e.code, e);
  });
  addEventListener('pointerdown', e => setDevice(e.pointerType === 'touch' ? 'touch' : 'kb'), true); if (globalThis.matchMedia?.('(hover:none) and (pointer:coarse)').matches) setDevice('touch');
  addEventListener('keyup', e => K.delete(e.code)); addEventListener('blur', () => { K.clear(); I.touchHold = false; });
  // Mouse: trascina per girare la telecamera
  let drag = null, giu = null, ult = 0; const T = new Map(); // giu: per riconoscere un tocco secco (una persona, una cosa, il terreno) da un trascinamento
  const secco = e => { const g = giu; giu = null; if (!g || g.id !== e.pointerId || g.via || e.timeStamp - g.t > 320 || I.lock) return; const d = e.timeStamp - ult < 340; ult = d ? 0 : e.timeStamp; I.tocco = { x: e.clientX, y: e.clientY, doppio: d, dito: e.pointerType === 'touch' }; };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture?.(e.pointerId); giu = giu || T.size || e.button > 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; ui.canvasDown?.(e); if (e.pointerType !== 'touch') { setDevice('kb'); drag = { x: e.clientX, y: e.clientY }; return; } setDevice('touch'); I.touch = true;
    const left = e.clientX < innerWidth * .45 && ![...T.values()].some(t => t.j); T.set(e.pointerId, { j: left && !I.lock, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); if (left && !I.lock) { stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); }
  });
  canvas.addEventListener('pointermove', e => {
    if (giu && giu.id === e.pointerId && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > (e.pointerType === 'touch' ? 12 : 6)) giu.via = 1; ui.canvasMove?.(e); if (e.pointerType !== 'touch') { if (drag && !ui.dragging?.()) { I.lx += (e.clientX - drag.x) * .0052; I.ly += (e.clientY - drag.y) * .0045; } if (drag) drag = { x: e.clientX, y: e.clientY }; return; }
    const t = T.get(e.pointerId); if (!t) return; if (t.j) { const dx = e.clientX - t.x0, dy = e.clientY - t.y0, d = Math.hypot(dx, dy), R = 52, k = d > R ? R / d : 1; I.tx = dx * k / R; I.ty = -dy * k / R; stick.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; } else if (!ui.dragging?.()) { const o = [...T.values()].filter(q => !q.j); if (o.length === 2) { const [a, b] = o, d0 = Math.hypot(a.x - b.x, a.y - b.y); t.x = e.clientX; t.y = e.clientY; I.zoom += (d0 - Math.hypot(a.x - b.x, a.y - b.y)) * .02; return; } I.lx += (e.clientX - t.x) * .0068; I.ly += (e.clientY - t.y) * .0055; } t.x = e.clientX; t.y = e.clientY;
  });
  const up = e => { if (e.type === 'pointerup') secco(e); else giu = null; ui.canvasUp?.(e); drag = null; const t = T.get(e.pointerId); T.delete(e.pointerId); if (t?.j) { I.tx = I.ty = 0; stick.classList.remove('on'); stick.firstElementChild.style.transform = ''; } };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); I.zoom += clamp(e.deltaY, -120, 120) * .006; }, { passive: false });
}
export const tap = k => { press[k] = true; };
let padB = [];
export function pollInput(dt, ui) {
  let x = 0, y = 0; const k = c => K.has(c) ? 1 : 0; if (!I.lock) { x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); }
  let run = k('ShiftLeft') || k('ShiftRight'), hold = k('Space') || I.touchHold; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
  if (!I.lock && (I.tx || I.ty)) { x = I.tx; y = I.ty; run = Math.hypot(x, y) > .93; }
  let p = null; try { p = [...(navigator.getGamepads?.() || [])].find(q => q?.connected && q.buttons.length >= 12); } catch { }
  if (p) { const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, B = p.buttons.map(b => b.pressed), hit = i => B[i] && !padB[i], ax = p.axes.map(dz); if (ax.some(v => v) || B.some(Boolean)) setDevice('pad'); if (I.device === 'pad') {
    if (I.lock) { for (const [i, d] of [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight']]) if (hit(i)) ui.nav(d); if (hit(0)) ui.confirm(); if (hit(1)) ui.back(); if (hit(2)) ui.togli?.(); if (hit(3)) ui.altro?.(); if (hit(4)) ui.tab?.(-1); if (hit(5)) ui.tab?.(1); const q = Math.abs(ax[1]) > .6 ? (ax[1] > 0 ? 'ArrowDown' : 'ArrowUp') : Math.abs(ax[0]) > .6 ? (ax[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : ''; I.navT = (I.navT || 0) - dt; if (q && I.navT <= 0) { ui.nav(q); I.navT = .22; } if (!q) I.navT = 0; }
    else { x = ax[0] || 0; y = -(ax[1] || 0); run = B[1] || B[7] || Math.hypot(x, y) > .97; hold = B[0]; if (hit(0)) press.jump = true; if (hit(2)) press.act = true; if (hit(3)) press.sniff = true; if (hit(5)) press.cambia = true; if (hit(11)) press.dietro = true; if (B[4]) I.zoom += (ax[3] || 0) * dt * 9; if (hit(9)) ui.key('Escape'); if (hit(8)) ui.key('KeyM'); if (hit(12)) ui.key('KeyP'); if (hit(13)) ui.key('KeyC'); if (hit(14)) ui.key('KeyV'); if (hit(15)) ui.key('KeyJ'); }
    I.lx += (ax[2] || 0) * dt * 2.7; if (!B[4]) I.ly += (ax[3] || 0) * dt * 1.8; } padB = B; }
  if (!I.lock) { I.lx += (k('KeyZ') - k('KeyX')) * dt * 2.1 / (I.sens || 1); I.zoom += (k('Minus') + k('NumpadSubtract') + k('PageDown') - k('Equal') - k('NumpadAdd') - k('PageUp')) * dt * 8; }
  I.cambia = pressed('cambia') && !I.lock; I.dietro = pressed('dietro') && !I.lock;
  I.mx = x; I.my = y; I.run = !!run; I.hold = !!hold && !I.lock; I.jump = pressed('jump') && !I.lock; I.act = pressed('act') && !I.lock; I.sniff = pressed('sniff') && !I.lock;
}
export function takeLook() { const r = [I.lx * I.sens, I.ly * I.sens * I.inv, I.zoom]; I.lx = I.ly = I.zoom = 0; return r; }
