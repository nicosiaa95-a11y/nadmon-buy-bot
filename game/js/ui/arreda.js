// Arredare la casa: il catalogo con le miniature vere, le finiture, i colori di fuori, lo spazio. La stanza resta viva accanto al pannello; ciò che non è pagato torna al negozio quando si chiude.
// In fondo il telescopio: si guarda il villaggio di fuori, si gira e si avvicina.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { gemme } from './pannelli.js';
import { LUOGHI } from './mappa.js';
import { G, spend, save } from '../state.js';
import { I } from '../core/input.js';
import { MOBILI, IDS, CATEGORIE, MISURE, FINITURE } from '../data/furniture.js';
import { TINTE, TINTE_NOMI } from '../data/wardrobe.js';
import { parete, pavimento } from '../casa/disegni.js';
import { emit } from '../core/util.js';
const FONDO = 0x4a3782, MAX = 70, esa = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0'), nido = () => G.partita.nido;
const FUORI = [['Muri', 'home'], ['Tetto', 'dome'], ['Porta', 'door'], ['Tende', 'wave']];
let scheda = 'mobili', cat = 'riposo', parte = 0; const viste = {}, fila = [];
/** anteprime di carte e pavimenti: un disegno per fotogramma, poi restano pronte */
function anteprima(k, i) {
  const n = 176, c = h('canvas', { width: n, height: n }), id = k + i, copia = s => c.getContext('2d').drawImage(s, 0, 0); if (viste[id]) { copia(viste[id]); return c; }
  const F = FINITURE[k][i]; fila.push(() => { if (!viste[id]) { const t = k === 'muro' ? parete(i, F[1], F[2], 512) : pavimento(i, F[1], F[2], 512), m = viste[id] = document.createElement('canvas'); m.width = m.height = n; const g = m.getContext('2d'); g.fillStyle = esa(F[2]); g.fillRect(0, 0, n, n); /* sotto le parti che fanno luce da sé, semitrasparenti */ g.drawImage(t, 0, 0, 288, 288, 0, 0, n, n); } copia(viste[id]); }); if (fila.length === 1) requestAnimationFrame(function giro() { fila[0]?.(); fila.shift(); if (fila.length) requestAnimationFrame(giro); }); return c;
}
/** si può colorare solo ciò che ha almeno una parte dipinta */
const dipinto = {}; const tinge = id => dipinto[id] ??= !MOBILI[id].art && (() => { const s = nido().st.pk.geo(id, 0).userData.slot; return !!s && s.includes(1); })();
const pastiglie = (nome, L, sel, fn) => { const el = h('div.colori', { role: 'group', 'aria-label': nome }, L.map(([n, c, v]) => h('button' + (v < 0 ? '.era' : ''), { vars: { c }, 'aria-pressed': String(v === sel), 'aria-label': n, title: n, onclick: e => { for (const b of el.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fn(v); } }))); return el; };
const sedici = TINTE.map((c, i) => [TINTE_NOMI[i], '#' + c, i]);

ui.panels.arreda = {
  lato: 1, se: () => nido()?.st && !nido().occupato && !nido().v ? null : { t: 'Prima entra in casa', s: 'Si arreda da dentro, con la porta chiusa.', ic: 'home' },
  make(api) {
    const N = nido(), corpo = h('div.contento'), conto = h('div.conto', { 'aria-live': 'polite' }), tasti = h('div.tasti'), gem = api.gem = gemme(), colori = h('div.tinte.mobile'); let griglia = null, scelta = G.s.casa.misura, visto = '', ultima = null;
    const off = api.off = N.cantiere(() => aggiorna()); const casa = G.s.casa;
    /** prezzo, copie libere o lucchetto */
    const bollo = id => { const n = off.liberi(id), D = MOBILI[id]; return n > 0 ? h('span.prezzo.ho', '×' + n) : D.q ? h('span.prezzo', icon('lock', 14)) : h('span.prezzo', icon('gem', 14), String(D.p)); };
    const casella = id => { const D = MOBILI[id], el = h('button.capo', { 'aria-label': D.n, title: D.n, onclick: e => { ultima = e.currentTarget; prendi(id); } }, D.art ? h('span.tela', h('img', { src: 'assets/art/' + D.art + '.webp', alt: '', loading: 'lazy' })) : G.miniature.chiedi(id, D.c, FONDO), bollo(id)); el.id_ = id; return el; };
    function prendi(id) {
      const r = off.mette(id), D = MOBILI[id]; if (r.q) { if (I.device !== 'touch') document.activeElement?.blur?.(); return; } if (r.chiave) return ui.toast({ t: D.n, s: 'Si ottiene giocando: ' + r.chiave[0].toLowerCase() + r.chiave.slice(1) + '.', ic: 'lock' });
      ui.toast(r.pieno ? { t: 'La casa è piena', s: 'Ci stanno al massimo ' + MAX + ' mobili: mettine via qualcuno.', ic: 'box' } : { t: 'Non c’è posto', s: D.t === 'w' ? 'Le pareti in vista sono occupate: gira la stanza o togli qualcosa.' : 'Sposta o metti via qualcosa, poi riprova.', ic: 'box' });
    }
    const posa = () => { off.seleziona(null); emit('ui', 'back'); if (I.device !== 'touch') (ultima?.isConnected ? ultima : null)?.focus({ preventScroll: true }); }, via = () => { const q = off.sel; if (!q) return; const prova = off.prova.has(q); off.riponi(); if (!prova) return; };
    const btn = (ic, nome, fn, o = {}) => h('button.btn', { 'aria-label': nome, title: nome, onclick: fn, ...o }, icon(ic, 20));
    function compra() { const n = off.compra(); if (n) ui.toast({ t: n > 1 ? n + ' mobili nuovi' : 'È tuo', s: 'La casa ha già un altro aspetto', ic: 'sofa' }); }
    /** in basso: che cosa si ha in mano, che cosa è solo in prova */
    function piede() {
      const s = G.s, q = off.sel, n = off.prova.size, tot = off.costo(), manca = tot - s.gemme, C = n && h('button.btn.pri', { disabled: manca > 0, onclick: compra }, icon('gem', 20), 'Compra · ' + tot), fine = h('button.btn.pri', { onclick: () => ui.close('arreda') }, 'Fatto'); let t, d, B;
      if (scheda === 'misura') { const M = MISURE[scelta], qui = casa.misura === scelta, m = M.p - s.gemme; t = M.n; d = qui ? 'È la tua casa di adesso' : scelta < casa.misura ? 'Hai già più spazio di così' : m > 0 ? 'Ti mancano ' + m + ' cristalli' : 'I mobili restano dove sono'; B = [qui || scelta < casa.misura ? fine : h('button.btn.pri', { disabled: m > 0, onclick: allarga }, icon('gem', 20), 'Allarga · ' + M.p)]; }
      else if (scheda === 'fuori') { t = 'La tua casa da fuori'; d = I.device === 'touch' ? 'Trascina per girarle intorno' : 'Trascina il mondo per girarle intorno'; B = [btn('undo', 'Colori di partenza', () => { casa.est = [-1, -1, -1, -1]; N.dipingi(); off.cose++; emit('ui', 'back'); vai('fuori'); }, { disabled: casa.est.every(i => i < 0) }), fine]; }
      else if (q) { const prova = off.prova.has(q); t = q.d.n; d = !off.ok ? 'Qui non ci sta' : prova ? (manca > 0 ? 'Ti mancano ' + manca + ' cristalli' : 'In prova') : I.device === 'touch' ? 'Trascinalo, o toccalo per girarlo' : I.device === 'pad' ? 'Croce sposta, LB e RB girano' : 'Trascinalo · R lo gira'; B = [btn('rot', q.d.t === 'w' ? 'Cambia parete' : 'Gira', () => off.gira(2)), btn('box', prova ? 'Togli' : 'Metti via', via), C || h('button.btn.pri', { onclick: posa }, icon('check', 20), 'Posa')]; }
      else { t = n ? 'In prova: ' + (n > 1 ? n + ' mobili' : [...off.prova][0].d.n) : scheda === 'muro' ? FINITURE.muro[casa.muro][0] : scheda === 'pav' ? FINITURE.pav[casa.pav][0] : 'La tua casa'; d = manca > 0 && n ? 'Ti mancano ' + manca + ' cristalli' : n ? 'Ciò che non compri torna al negozio' : scheda !== 'mobili' ? 'Cambia quando vuoi, non costa niente' : N.st.pezzi.length + ' mobili su ' + MAX; B = [btn('undo', 'Annulla l’ultima modifica', () => off.annulla(), { disabled: !off.storia.length }), C || fine]; }
      conto.replaceChildren(h('b', t), h('small', d)); tasti.replaceChildren(...B);
    }
    function tavolozza() { const q = off.sel, k = q && scheda === 'mobili' && tinge(q.id) ? q.id + q.m[4] + off.storia.length : ''; if (k === visto && k) return; if (k && visto && colori.firstChild && colori.q === q) { [...colori.firstChild.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === q.m[4]))); visto = k; return; } visto = k; colori.q = q; colori.hidden = !k; colori.replaceChildren(...(k ? [pastiglie('Colore: ' + q.d.n, sedici, q.m[4], i => off.colora(i))] : [])); if (k) colori.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    function aggiorna() { tavolozza(); if (griglia) for (const el of griglia.children) if (el.id_) el.lastChild.replaceWith(bollo(el.id_)); piede(); if (scheda === 'muro' || scheda === 'pav') [...(griglia?.children || [])].forEach((b, i) => b.setAttribute('aria-pressed', String(i === casa[scheda]))); }
    const miei = () => IDS.filter(id => (G.s.inv[id] || 0) > 0 && off.liberi(id) > 0);
    function catalogo() {
      const L = cat === 'miei' ? miei() : IDS.filter(id => MOBILI[id].cat === cat && !(MOBILI[id].nas && !G.s.inv[id])); griglia = h('div.griglia', { role: 'group', 'aria-label': 'Catalogo' }, L.map(casella)); const chip = h('div.pasti.scorri', { role: 'group', 'aria-label': 'Categorie' }, [['miei', 'Ripostiglio'], ...CATEGORIE].map(([k, n]) => h('button', { 'aria-pressed': String(k === cat), onclick: () => { cat = k; catalogo(); emit('ui', 'tab'); corpo.querySelector('.pasti [aria-pressed=true]')?.focus({ preventScroll: true }); } }, n)));
      corpo.replaceChildren(colori, chip, L.length ? griglia : h('p.vuoto', 'Il ripostiglio è vuoto: i mobili che metti via finiscono qui.')); corpo.querySelector('.pasti [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); aggiorna();
    }
    async function allarga() { const M = MISURE[scelta]; if (N.occupato || !spend(M.p)) return; const el = corpo.closest('.sheet'); el.inert = true; emit('compra', [['misura', scelta]]); await N.allarga(scelta); el.inert = false; if (api.off) vai('misura'); }
    function vai(z) {
      scheda = z; off._chiudi(); if (z !== 'mobili') off.seleziona(null); off.fuori = z === 'fuori'; N.esterno = z === 'fuori' ? N.esterno || { g: 0 } : null; griglia = null; visto = '';
      if (z === 'mobili') return catalogo();
      if (z === 'muro' || z === 'pav') { griglia = h('div.griglia.larga', { role: 'group', 'aria-label': z === 'muro' ? 'Carte da parati' : 'Pavimenti' }, FINITURE[z].map(([n], i) => h('button.capo', { 'aria-pressed': String(casa[z] === i), 'aria-label': n, title: n, onclick: () => off.finitura(z, i) }, anteprima(z, i), h('span.nome', n)))); corpo.replaceChildren(griglia); }
      else if (z === 'fuori') { const k = parte, L = [['Com’era', esa(N.orig[k]), -1], ...sedici]; corpo.replaceChildren(h('div.pasti', { role: 'group', 'aria-label': 'Che cosa colorare' }, FUORI.map(([n], i) => h('button', { 'aria-pressed': String(i === parte), onclick: () => { parte = i; vai('fuori'); emit('ui', 'tab'); } }, n))), pastiglie(FUORI[k][0], L, casa.est[k], i => { casa.est[k] = i; N.dipingi(); off.cose++; emit('ui', 'sel'); piede(); })); }
      else { corpo.replaceChildren(h('div.misure', { role: 'group', 'aria-label': 'Grandezza della casa' }, MISURE.map((M, i) => h('button.misura', { 'aria-pressed': String(i === scelta), onclick: () => { scelta = i; vai('misura'); emit('ui', 'sel'); } }, h('span.pianta', h('i', { style: { width: M.w * 9 + '%', height: M.d * 9 + '%' } })), h('span', h('b', M.n), h('small', M.w + ' × ' + M.d + ' m')), i === casa.misura ? h('span.prezzo.ho', icon('check', 14), 'Tua') : i > casa.misura && h('span.prezzo', icon('gem', 14), String(M.p)))))); }
      piede();
    }
    const T = tabs([['mobili', 'Mobili', 'sofa'], ['muro', 'Pareti', 'frame'], ['pav', 'Pavimento', 'rug'], ['fuori', 'Fuori', 'home'], ['misura', 'Spazio', 'size']], scheda, vai); T.classList.add('strette'); api.posa = posa; api.via = via;
    ui.canvasDown = e => off.giu(e); ui.canvasMove = e => off.muovi(e); ui.canvasUp = e => off.su(e); ui.dragging = () => off.trascina; ui.togli = () => via(); ui.altro = () => altro(1); const altro = api.altro = k => { if (scheda !== 'mobili') return; const L = N.st.pezzi, i = L.indexOf(off.sel); if (L.length) off.seleziona(L[(i + k + L.length) % L.length]); document.activeElement?.blur?.(); };
    vai(scheda); return sheet('Arreda', 'sofa', { tabs: T, extra: gem, foot: [conto, tasti] }, corpo);
  },
  nav(dir, api) { return !!api.off.sel && api.off.freccia(dir); },
  conferma(api) { if (!api.off.sel || document.activeElement?.closest('footer,.colori')) return false; api.posa(); return true; },
  tab(d, api) { if (!api.off.sel) return false; api.off.gira(d); return true; },
  back(api) { if (nido().occupato) return true; if (api.off.sel) { api.posa(); return true; } return false; },
  annulla(api) { api.off.annulla(); },
  key(code, e, api) {
    const o = api.off, F = document.activeElement?.closest('footer,.colori,.tabs,.pasti,header'); if (nido().occupato) return true; if (code === 'KeyH') { ui.close('arreda'); return true; } if (code === 'KeyZ') { o.annulla(); return true; } if (code === 'KeyE' || code === 'KeyQ') { api.altro(code === 'KeyE' ? 1 : -1); return true; }
    if (!o.sel) return false; if (code === 'KeyR') { o.gira(e?.shiftKey ? 1 : 2); return true; } if (code === 'Delete' || code === 'Backspace' || code === 'KeyX') { api.via(); return true; } if ((code === 'Enter' || code === 'Space') && !F) { e?.preventDefault(); api.posa(); return true; } return false;
  },
  done(api) { const n = nido().finito(); api.off = null; api.gem.via?.(); ui.canvasDown = ui.canvasMove = ui.canvasUp = ui.dragging = ui.togli = ui.altro = null; if (n) ui.toast({ t: n > 1 ? n + ' mobili tornati al negozio' : 'Un mobile è tornato al negozio', s: 'Erano solo in prova', ic: 'sofa' }); },
};

// ---- telescopio ------------------------------------------------------------------------------------------
const QUOTE = { osservatorio: 13, soglia: 9, cascata: 9, arco: 7, palco: 5, terrazze: 6, colonia: 5, isolotto: 1.5, molo: 1, approdo: 3 };
ui.panels.telescopio = {
  lato: 1,
  make(api) {
    const N = nido(), nome = h('b', { 'aria-live': 'polite' }, ''), zoom = d => { const r = N.occhiale?.r; if (r) { r.fov = Math.max(5, Math.min(26, r.fov + d)); emit('ui', 'move'); } }; N.punta(true);
    const giro = () => { if (!N.occhiale) return; const o = N.occhiale, p = o.r.p; let t = '', m = Math.max(.05, o.r.fov * .0044); for (const l of LUOGHI) { const y = QUOTE[l.id]; if (y === undefined) continue; const dx = l.x - p[0], dz = l.z - p[2], d = Math.hypot(dx, dz); if (d < 14) continue; const a = Math.atan2(dx, -dz) - o.g, b = Math.atan2(y - p[1], d) - o.a, e = Math.hypot(Math.atan2(Math.sin(a), Math.cos(a)), b); if (e < m) { m = e; t = l.n; } } if (nome.textContent !== t) nome.textContent = t; api.t = setTimeout(giro, 250); }; giro();
    return h('section.tele', { role: 'dialog', 'aria-label': 'Telescopio' }, h('button.x', { 'aria-label': 'Chiudi', 'data-focus': '', onclick: () => ui.close() }, icon('x', 24)), h('div.sotto', h('button.btn', { 'aria-label': 'Allontana', onclick: () => zoom(3) }, '−'), h('span.che', nome, h('small', I.device === 'touch' ? 'Trascina per guardarti intorno' : 'Trascina o usa le frecce')), h('button.btn', { 'aria-label': 'Avvicina', onclick: () => zoom(-3) }, icon('plus', 20))));
  },
  nav(dir) { const o = nido().occhiale; if (!o) return false; const k = o.r.fov * .006; if (dir === 'ArrowLeft') o.g -= k; if (dir === 'ArrowRight') o.g += k; if (dir === 'ArrowUp') o.a += k; if (dir === 'ArrowDown') o.a -= k; return true; },
  key(code) { if (code === 'KeyE') { ui.close('telescopio'); return true; } return false; },
  done(api) { clearTimeout(api.t); nido().punta(false); },
};
