// In posa: la cartolina è già davanti a chi gioca, con il mondo vivo dentro. Si scelgono posa, faccia e luce, si gira intorno trascinando, si scatta.
// Poi la cartolina si copia, si salva e si mostra in un post: X non può prendere l'immagine da qui, quindi la aggiunge chi gioca.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { G } from '../state.js';
import { I } from '../core/input.js';
import { on, emit } from '../core/util.js';
import { MISSIONI, CONTO, fatta, fra, scrivi } from '../gioco/missioni.js';
import { fuori, prova } from './missioni.js';
import { LUOGHI } from './mappa.js';
import { Gruppo } from '../gioco/gruppo.js';
import { CW, CH, FOTO, prepara, disegna, stampa, data } from './cartolina.js';

/** [gesto, nome, a che punto del gesto si guarda il ritratto, seduto] */
const POSE = [['', 'Naturale', 0], ['saluta', 'Ciao!', .55], ['gioia', 'Evviva', .3], ['eroe', 'Vittoria', .3], ['fianchi', 'Con stile', .3], ['balla', 'Balla', .85], ['applaude', 'Applausi', .1], ['pensa', 'Penso', .3], ['spavento', 'Ooh!', .6], ['mostra', 'Guarda qui', .3], ['siedi', 'A terra', 0, 2], ['dorme', 'Pisolino', .3, 2]];
const FACCE = [['calmo', 'Serena'], ['felice', 'Felice'], ['sorpreso', 'Sorpresa'], ['dubbio', 'Dubbiosa'], ['triste', 'Triste'], ['arrabbiato', 'Imbronciata']];
const LUCI = [['', 'Adesso', null], ['alba', 'Alba', 5.9], ['giorno', 'Giorno', 11], ['tramonto', 'Tramonto', 18.5], ['notte', 'Notte', 22.6]];
const VERSI = [['me', 'Guarda qui'], ['lato', 'Di lato'], ['fermo', 'Così']];
const DOVE = { colonia: 'alla Colonia', piazza: 'in piazza', sartoria: 'davanti alla Sartoria', emporio: 'all’Emporio', approdo: 'all’Approdo', molo: 'sul molo', isolotto: 'sull’isolotto', arco: 'sotto il Grande Arco', palco: 'al Palco di Eco', osservatorio: 'all’Osservatorio', terrazze: 'sulle Terrazze', soglia: 'davanti alla Soglia', cascata: 'sotto la cascata', casa: 'a casa mia', visita: 'a casa di amici', rift: 'in giro per i sentieri' };
const TESTI = [d => 'Una cartolina dal Rift di Nebula Cat: eccomi ' + d + '.', d => 'Saluti dal Rift! Oggi sono ' + d + '.', d => 'Questa l’ho scattata ' + d + ', nel mondo di Nebula Cat.'];
const FONDO = 0x45327c;
/** il luogo che finisce sulla targhetta: la casa in cui si è, o il posto più vicino */
function luogo(V) {
  if (V.dentro) return V.dentro.v ? { id: 'visita', n: 'Casa di ' + V.dentro.v.nome } : { id: 'casa', n: 'Casa mia' };
  let b = null, q = 15; for (const l of LUOGHI) { const d = Math.hypot(l.x - V.pl.p.x, l.z - V.pl.p.z); if (d < q) { q = d; b = l; } } return b || { id: 'rift', n: 'Il Rift' };
}
/** la foto è ciò che si vede nella finestra della cartolina, ridisegnato alla sua misura; poi il mondo torna com'era nello stesso istante */
function foto(V) {
  const { R } = V, C = R.cam, [, , w, a] = FOTO, v = C.view?.enabled ? { ...C.view } : null, era = [R.fissa, R.scala, C.fov], c = h('canvas', { width: w, height: a });
  try { C.clearViewOffset(); R.fissa = [w, a, R.ql === 'bassa' ? 1 : 1.5]; R.scala = 1; C.fov = G.posa.fov || 34; R.taglia(true); V.disegna(0); c.getContext('2d').drawImage(R.r.domElement, 0, 0, w, a); }
  finally { [R.fissa, R.scala, C.fov] = era; R.taglia(true); if (v) C.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height); V.disegna(0); } return c;
}
/** salvare un file: nella pagina pubblicata lo offre chi la ospita, altrove basta un link */
let scarica = null, chiesto = 0; const chiedi = async () => { if (chiesto) return; chiesto = 1; if (!window.claude?.use) { scarica = 'qui'; return; } try { scarica = await window.claude.use('downloads'); } catch { } emit('scarica'); };
const tela = (c, tipo, q) => new Promise(ok => c.toBlob(ok, tipo, q));

ui.panels.posa = {
  lato: 1,
  se() { const V = G.vill, pa = G.partita; if (G.scena !== 'mondo' || pa?.gara?.viva) return { t: 'Prima finisci la gara', s: 'Poi ti metti in posa.', ic: 'cam' }; if (V.dentro?.off || V.dentro?.occhiale || V.dentro?.occupato || V.pl.aria) return { t: 'Un attimo ancora', s: 'Riprova fra un momento.', ic: 'cam' }; return null; },
  make(api) {
    const V = G.vill, { pl } = V, L = luogo(V), sede = pl.seduto?.tipo === 1, q = G.posa = { posa: '', faccia: 'felice', ora: null, luce: '', verso: 'me', tasti: new Set(), quadro: null }; chiedi();
    const d = { luogo: L.n, nome: G.s.nome || 'Un saluto', quando: data() }, vivo = h('canvas', { width: CW * .75, height: CH * .75, 'aria-hidden': 'true' }), carta = api.carta = h('div.cartolina', vivo), lampo = h('div.lampo'); document.getElementById('screens').append(carta, lampo); prepara().then(m => { if (!carta.isConnected) return; const g = vivo.getContext('2d'); g.scale(.75, .75); disegna(g, m, d, null); carta.classList.add('in'); });
    // ---- davanti all'obiettivo ----
    const posa = id => {
      const giu = id === 'siedi' || id === 'dorme'; q.posa = id; if (giu && !pl.seduto && !pl.nuota) { pl.siediti({ x: pl.p.x, y: pl.y, z: pl.p.z, yaw: pl.yaw, tipo: 2 }); q.mio = 1; } else if (!giu && q.mio) { pl.alzati(); q.mio = 0; }
      pl.g.emo = null; if (id && id !== 'siedi') pl.g.fai(id, 1e5); if (id && id !== 'siedi') emit('gesto', id);
    };
    const gruppo = (nome, cls, L, ora, fn, fa) => { const el = h('div.' + cls, { role: 'radiogroup', 'aria-label': nome }), B = L.map(o => { const b = h('button' + (cls === 'provini' ? '.capo' : ''), { role: 'radio', 'aria-checked': String(ora() === o[0]), 'aria-label': o[1], title: o[1], onclick: () => { fn(o); B.forEach((e, i) => e.setAttribute('aria-checked', String(L[i][0] === ora()))); emit('ui', 'sel'); } }, ...fa(o)); return b; }); el.append(...B); return el; };
    const ritratto = (vista, opz) => G.ritratti ? G.ritratti.chiedi(G.s.look, vista, FONDO, { n: 176, ...opz }) : icon('smile', 30);
    const VISTE = {
      posa: () => [h('div.fianco', gruppo('Da che parte guardi', 'pasti', VERSI, () => q.verso, o => { q.verso = o[0]; }, o => [o[1]]), !V.dentro && !pl.nuota && h('button.tondo.compagnia', { 'aria-pressed': String(!!q.gruppo), 'aria-label': 'Foto di gruppo', title: 'Foto di gruppo', onclick: e => insieme(e.currentTarget) }, icon('users', 24))), gruppo('Posa', 'provini', POSE.filter(o => !o[3] || !pl.nuota && !sede), () => q.posa, o => posa(o[0]), o => [ritratto(o[3] ? 'terra' : 'posa', { umore: 'felice', posa: [o[0] === 'siedi' ? '' : o[0], o[2], o[3] || 0] }), h('span.nome', o[1])])],
      faccia: () => [gruppo('Faccia', 'provini', FACCE, () => q.faccia, o => { q.faccia = o[0]; }, o => [ritratto('viso', { umore: o[0] }), h('span.nome', o[1])])],
      luce: () => [gruppo('Luce', 'luci', LUCI, () => q.luce, o => { q.luce = o[0]; q.ora = o[2]; }, o => [h('i.' + (o[0] || 'ora')), h('span', o[1])]), h('p.nota', 'Cambia solo per la foto. Il lago, il pianeta e l’aurora restano quelli di adesso: raccontano l’andamento.')],
    };
    const insieme = b => { if (q.gruppo) { q.gruppo.sciogli(); q.gruppo = null; dico(); } else { const g = new Gruppo(V, q.giro ?? pl.yaw); if (g.L.length) { q.gruppo = g; q.lontano = 1; dico(g.L.length === 1 ? 'Arriva ' + (g.L[0].a.d0.nome || 'qualcuno') + '.' : 'Arrivano in ' + g.L.length + '. Dai loro un attimo.'); } else dico('Qui intorno non c’è nessuno. Prova in piazza o al molo.'); } b.setAttribute('aria-pressed', String(!!q.gruppo)); emit('ui', q.gruppo ? 'sel' : 'back'); };
    const corpo = h('div.in-posa'), linguette = tabs([['posa', 'Posa', 'cam'], ['faccia', 'Faccia', 'smile'], ['luce', 'Luce', 'moon']], 'posa', t => vai(t)), piede = h('div.piede'), aiuto = h('p.guida', { role: 'status' }), dico = t => { aiuto.textContent = t || (I.device === 'touch' ? 'Trascina la cartolina per girare intorno.' : 'Trascina o usa W A S D per girare, la rotella per lo zoom.'); }, zoom = (t, ic, k) => h('button.tondo', { 'aria-label': t, title: t, onclick: () => { I.zoom += k; emit('ui', 'tab'); } }, icon(ic, 22));
    const vai = t => { api.t = t; corpo.replaceChildren(...VISTE[t]()); }, scatta = h('button.btn.pri.scatta', { onclick: () => api.scatta() }, icon('cam', 26), h('span', 'Scatta'), h('kbd', 'E'));
    const prima = () => { api.due = 0; foglio.classList.remove('perg', 'fatta'); linguette.hidden = false; carta.classList.remove('fatta'); carta.querySelector('img')?.remove(); if (api.url) URL.revokeObjectURL(api.url); api.url = null; dico(); piede.replaceChildren(aiuto, h('div.otturatore', zoom('Allontanati', 'meno', 2.2), scatta, zoom('Avvicinati', 'plus', -2.2))); vai(api.t || 'posa'); };
    // ---- la cartolina è pronta ----
    const dopo = async c => {
      const [png, jpg] = await Promise.all([tela(c, 'image/png'), tela(c, 'image/jpeg', .93)]); if (!carta.isConnected) return; const nome = 'cartolina-' + L.id + '.jpg', nota = h('p.nota', { role: 'status' }, 'X non può prendere l’immagine da qui: copiala o salvala, poi aggiungila al post.'), dice = (t, male) => { nota.textContent = t; nota.classList.toggle('male', !!male); };
      api.url = URL.createObjectURL(jpg); carta.append(h('img', { src: api.url, alt: 'La tua cartolina: ' + d.nome + ', ' + L.n + ', ' + d.quando, draggable: true })); carta.classList.add('fatta'); foglio.classList.add('perg', 'fatta'); linguette.hidden = true; api.due = 1;
      const tieni = I.device === 'touch' ? 'Tieni premuta la cartolina: da lì puoi copiarla o salvarla.' : 'Fai clic col destro sulla cartolina: da lì puoi copiarla o salvarla.';
      const copia = h('button.btn', { onclick: async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); dice('Copiata. Nel post, incollala.'); emit('ui', 'sel'); } catch { dice(tieni); emit('ui', 'back'); } } }, icon('copy', 20), 'Copia l’immagine');
      const salva = h('button.btn', { hidden: !scarica, onclick: async () => { if (scarica === 'qui') { h('a', { href: api.url, download: nome }).click(); dice('Salvata fra i file scaricati.'); return; } try { await scarica.save({ filename: nome, data: jpg }); dice('Salvata.'); emit('ui', 'sel'); } catch { dice(tieni); } } }, icon('right', 20), 'Salva'); salva.querySelector('svg').style.transform = 'rotate(90deg)'; api.via?.(); api.via = on('scarica', () => { salva.hidden = !scarica; });
      const f = TESTI[Math.floor(Math.random() * TESTI.length)](DOVE[L.id]) + ' @' + CONTO, fatto = fatta('foto'), g = fra('foto'), m = h('div.dopo');
      const premio = () => m.replaceChildren(...(fatta('foto') ? [h('div.fare', h('i.cera', { 'aria-hidden': 'true' }), h('b', api.festa ? 'Fatto! Hai guadagnato ' + MISSIONI.foto.gemme + ' cristalli.' : 'La foto di questa settimana l’hai già mostrata. Ne vale un’altra ' + (g === 1 ? 'domani.' : 'fra ' + g + ' giorni.')))] : [h('h3', 'Hai pubblicato?'), h('p', 'Il primo post con una cartolina, ogni settimana, vale ' + MISSIONI.foto.gemme + ' cristalli.'), prova('foto', () => { api.festa = 1; premio(); ui.focusIn(corpo); }).el])); premio();
      corpo.replaceChildren(nota, h('div.tasti-lettera', copia, salva, fuori('.btn.pri', scrivi(f), 'penna', 'Scrivi su X')), m); if (fatto) m.classList.add('gia'); piede.replaceChildren(h('button.btn', { onclick: () => { prima(); ui.focusIn(corpo); } }, icon('cam', 20), 'Un’altra foto')); foglio.querySelector('.body').scrollTo(0, 0); copia.focus({ preventScroll: true });
    };
    api.scatta = async () => {
      if (api.due || api.occupata || !q.quadro) return; api.occupata = 1; emit('scatto'); const c = foto(V); if (G.s.opz.moto) { lampo.classList.remove('via'); void lampo.offsetWidth; lampo.classList.add('via'); } try { await dopo(await stampa(c, d)); } finally { api.occupata = 0; }
    };
    api.prima = prima; const foglio = sheet('Cartolina', 'cam', { cls: 'posa', tabs: linguette, foot: piede }, corpo); prima(); posa(''); if (sede) q.verso = 'fermo';
    // ---- dove sta la cartolina ----
    const piazza = api.piazza = () => {
      if (!foglio.isConnected) return; const W = innerWidth, H = innerHeight, sotto = foglio.offsetWidth > W * .9, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), m = Math.min(W, H) < 480 ? 10 : 1.8 * rem, x1 = sotto ? W : foglio.offsetLeft - .4 * rem, y1 = sotto ? foglio.offsetTop - 1.9 * rem : H, w = Math.max(120, Math.min(x1 - 2 * m, (y1 - 2 * m) * CW / CH, 1080)), a = w * CH / CW, x = (x1 - w) / 2, y = (y1 - a) / 2, k = w / CW;
      Object.assign(carta.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: a + 'px' }); q.quadro = { x: x + (FOTO[0] + FOTO[2] / 2) * k, y: y + (FOTO[1] + FOTO[3] / 2) * k, h: FOTO[3] * k };
    };
    api.ro = new ResizeObserver(piazza); api.ro.observe(foglio); addEventListener('resize', piazza); requestAnimationFrame(piazza);
    api.ku = e => q.tasti.delete(e.code); addEventListener('keyup', api.ku); api.blur = () => q.tasti.clear(); addEventListener('blur', api.blur); ui.togli = () => api.scatta(); return foglio;
  },
  back(api) { if (!api.due) return false; api.prima(); ui.focusIn(ui.top().el); return true; },
  key(code, e, api) { if (api.due) return false; if (code === 'KeyE') { api.scatta(); return true; } if (/^(Key[WASD]|Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(code)) { G.posa.tasti.add(code); return true; } return false; },
  done(api) {
    const q = G.posa, { pl, fx } = G.vill; G.posa = null; ui.togli = null; q.gruppo?.sciogli(); api.ro.disconnect(); removeEventListener('resize', api.piazza); removeEventListener('keyup', api.ku); removeEventListener('blur', api.blur); api.via?.(); api.carta.classList.remove('in'); const e = [api.carta, api.carta.nextElementSibling]; setTimeout(() => { e.forEach(x => x?.remove()); if (api.url) URL.revokeObjectURL(api.url); }, 220);
    pl.g.emo = null; pl.g.umore = 'calmo'; if (q.mio && pl.seduto) pl.alzati(); if (api.festa) setTimeout(() => { if (!pl.nuota) pl.g.fai('gioia', 2.6); fx.stelle(pl.p.x, pl.y + 1.3, pl.p.z, 18, [0xf7e3ae, 0x7de9f5, 0xffb3e0], 3.6); }, 300);
  },
};
