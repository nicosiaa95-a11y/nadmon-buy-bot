// Avvio: carica il villaggio, mostra il titolo, poi tiene il ritmo dei fotogrammi.
import { Villaggio } from './gioco/scena.js';
import { Partita } from './gioco/partita.js';
import { Ritmo } from './gioco/ritmo.js';
import { Ritratti } from './motore/ritratto.js';
import { I, initInput, pollInput, takeLook } from './core/input.js';
import { ui, h, icon, fascia } from './ui/ui.js';
import { globo } from './ui/globo.js';
import './ui/pannelli.js';
import './ui/mappa.js';
import './ui/specchio.js';
import './ui/missioni.js';
import './ui/diario.js';
import './ui/arreda.js';
import './ui/persone.js';
import { G, load, save, fresh, wipe } from './state.js';
import { trend } from './world/trend.js';
import { Regia } from './audio/regia.js';
import { on, emit, damp } from './core/util.js';
const P = new URLSearchParams(location.search), $ = id => document.getElementById(id), test = G.test = P.get('test') === '1', RAD = Math.PI / 180;
let V, ri, partita, regia = null, ripresa = 0;

// ---- opzioni ---------------------------------------------------------------------------------------
const OPZ = {
  q: v => { if (!ri || test) return; ri.auto = v === 'auto'; V.R.scala = 1; if (v !== 'auto') V.R.livello(v); else ri.riparti(); }, hz: v => { if (ri) ri.limite = v; }, testo: v => document.documentElement.style.setProperty('--testo', v), moto: v => { document.body.classList.toggle('quieto', !v); if (V?.occ) V.occ.moto = v ? 1 : 0; },
  sens: v => { I.sens = v; }, inv: v => { I.inv = v ? -1 : 1; }, segue: v => { if (V?.occ) V.occ.auto = v; }, fps: v => { if (!v) ui.fps(null); },
  musica: () => G.audio?.volumi('musica'), suoni: () => G.audio?.volumi('suoni'), parlato: () => G.audio?.volumi('parlato'),
}; const applica = k => OPZ[k]?.(G.s.opz[k]);
on('opz', applica);

// ---- orologio: un minuto vero vale un'ora del Rift -----------------------------------------------------
const oreRift = () => Date.now() / 60000 + G.s.sfas; const oraDi = h0 => ((h0 - Date.now() / 60000) % 24 + 24) % 24; G.giorno = () => Math.max(1, Math.floor(oreRift() / 24) - Math.floor((G.s.nato / 60000 + (G.s.sf0 ?? G.s.sfas)) / 24) + 1); // dormire sposta sfas in avanti, il giorno di nascita resta fermo a sf0

// ---- inquadrature speciali ----------------------------------------------------------------------------
/** titolo: chi gioca seduto sul molo, il villaggio dall'altra parte dell'acqua */
const POSA = { x: -1.2, z: 31.04, y: 1.795, yaw: Math.PI };
function regiaTitolo() { let t = 0; V.pl.siediti({ x: POSA.x, y: POSA.y, z: POSA.z, yaw: POSA.yaw, tipo: 1 }); V.pl.yaw = POSA.yaw; V.occ.k = 1; return dt => { t += dt; const v = innerWidth < innerHeight; V.occ.scarto = v ? [0, -.24] : [-.17, -.09]; V.occ.gira({ c: [POSA.x, 2.62, POSA.z - .3], giro: 8 + Math.sin(t * .06) * 9, alto: 7.5 + Math.sin(t * .045) * 2, dist: v ? 9.2 : 7.6, fov: v ? 46 : 38 }); }; }
/** primo piano mentre si cambia aspetto; si può girare attorno trascinando */
function regiaPersona(max = 99, ferma = null) { let g = 24, z = 0; if (max > 90) V.occ.k = 1; const Q = { viso: [1.0, 2.35, 4], occhi: [.985, 1.62, 3], bocca: [.93, 1.62, 3], orecchio: [1.0, 2.0, 5], testa: [1.10, 2.75, 7], nuca: [1.06, 2.85, 8], tutto: [.68, 4.9, 8], busto: [.62, 2.85, 7], mani: [.50, 2.5, 9], gambe: [.33, 2.6, 10], piedi: [.15, 2.0, 17], schiena: [.66, 3.3, 10] }, lato = m => m === 'nuca' || m === 'schiena' ? 200 : m === 'orecchio' ? 74 : 24, a = [.68, 4.9, 8]; let era = '', meta = null; return (dt, look) => { const m = G.primoPiano || 'tutto', q = Q[m], b = document.querySelector('.scr.lato .sheet')?.getBoundingClientRect(); if (m !== era) { if (era && lato(m) !== lato(era)) meta = g + ((lato(m) - g) % 360 + 540) % 360 - 180; era = m; } if (look[0]) meta = null; if (meta !== null) { g = damp(g, meta, 5.5, dt); if (Math.abs(g - meta) < .3) meta = null; } g -= look[0] / RAD; z = Math.max(-1, Math.min(1.6, z + look[2] * .5)); for (let i = 0; i < 3; i++) a[i] = damp(a[i], q[i], 5, dt); const basso = b && b.width > innerWidth * .9; V.occ.scarto = b ? basso ? [0, b.height / innerHeight / 2] : [b.width / innerWidth / 2, 0] : [0, 0]; const p = V.pl.p; if (ferma !== null) V.pl.yaw = (ferma - g) * RAD; V.occ.gira({ c: [p.x, V.pl.y + a[0] * V.pl.g.scala, p.z], giro: ferma ?? V.pl.yaw / RAD + g, alto: a[2], dist: Math.min(max, Math.max(1.3, a[1] + z * (a[1] > 2 ? 1 : .5) + (basso ? a[1] * .5 : 0))), fov: 30, vede: max < 90 }); }; }
/** specchio aperto nel villaggio: la vista scende dalla parte più libera e resta lì, a girarsi è il personaggio */
function regiaSpecchio() {
  const { pl, occ } = V, p = pl.p, c = [p.x, pl.y + .8, p.z]; let b = occ.g, bl = 6.4, bc = 1e9; if (!pl.seduto) { for (const k of [0, 25, -25, 50, -50, 80, -80, 115, -115, 150, -150, 180]) { const g = occ.g + k * RAD, l = partita.dialogo._libera(c, g, 8 * RAD, 6.2), q = (6.4 - l) * 1.6 + Math.abs(k) / 60; if (q < bc) { bc = q; b = g; bl = l; } } pl.vx = pl.vz = 0; }
  const r = regiaPersona(Math.max(2.4, bl - .3), pl.seduto ? null : b / RAD); r.mondo = pl.seduto ? 2 : 1; return r;
}
function specchio() { if (G.scena !== 'mondo') return; if (G.primoPiano && !regia) regia = regiaSpecchio(); else if (!G.primoPiano && regia?.mondo) { regia = null; V.occ.gira(null); V.occ.scarto = [0, 0]; } }

// ---- titolo ---------------------------------------------------------------------------------------------
/** si carica l'orologio: il lago sale, l'aurora si accende, la lancetta fa il giro */
function orme() { const el = document.querySelector('#load .orme'), o = globo(); el?.replaceChildren(o.el); const su = x => o.set({ water: x, aurora: x, planet: 1 + x * .86, ora: 18 + x * 12 - .01 }); su(0); return su; }
function menu() { const c = !!G.s.nome, b = (t, ic, fn, pri) => h('button.btn' + (pri ? '.pri' : ''), { 'data-focus': pri ? '' : null, onclick: fn }, icon(ic, 24), t); $('menu').replaceChildren(...[c && b('Continua con ' + G.s.nome, 'play', continua, 1), b(c ? 'Nuova partita' : 'Gioca', c ? 'plus' : 'play', nuova, !c), b('Opzioni', 'gear', () => ui.open('opzioni'))].filter(Boolean)); ui.focusIn($('menu')); }
function titolo() { G.scena = 'titolo'; ui.cine = {}; ui.sync(); document.body.classList.add('titolo'); $('title').classList.remove('via'); regia = regiaTitolo(); menu(); }
let avviando = false;
async function entra(fn) { if (avviando) return; avviando = true; await ui.fade(true, 420); fn(); $('title').classList.add('via'); document.body.classList.remove('titolo'); avviando = false; await ui.fade(false, 520); }
function gioco(p) { regia = null; V.occ.gira(null); V.occ.k = 0; V.occ.scarto = [0, 0]; V.occ.sc = [0, 0]; const s = V.pl.seduto; if (s) V.pl.alzati(); V.pl.g.atterra(0); if (p) { V.pl.metti(p[0], p[2], p[1], p[3]); V.occ.giro = V.occ.g = p[3] + Math.PI; V.occ.subito(V.pl.p); } ui.cine = null; ui.sync(); G.scena = 'mondo'; ui.suggerimenti(true); setTimeout(() => ui.suggerimenti(false), 42000); }
const PIAZZA = [-20.6, 2, 6.4, Math.PI * .92];
function continua() { entra(() => { gioco(G.s.pos || PIAZZA); ui.banner('Giorno ' + G.giorno() + ', ' + fascia(V.ora), 'Il Rift ti aspettava'); emit('gemme'); }); }
async function nuova() {
  if (G.s.nome && !await ui.ask('Ricominciare da capo?', 'La partita di ' + G.s.nome + ' verrà cancellata da questo browser.', 'Ricomincia', 'Annulla', true)) return; if (G.s.nome) { const o = G.s.opz; wipe(); G.s = fresh(); G.s.opz = o; } G.s.sfas = G.s.sf0 = oraDi(9.4);
  entra(() => { V.pl.alzati(); V.pl.g.vesti({ ...G.s.look }); V.pl.metti(-20.9, 6.2, 2, .5); regia = regiaPersona(); G.scena = 'crea'; ui.cine = null; ui.sync(); ui.open('creatore', { nuovo: 1, fine: () => { V.pl.g.fai('saluta', 2); setTimeout(() => entra(() => { gioco([-20.9, 2, 6.2, Math.PI * .86]); save(true); emit('gemme'); emit('inizio'); }), 1100); } }); });
}

// ---- fotogramma --------------------------------------------------------------------------------------------
function passo(dt) {
  pollInput(dt, ui); const look = takeLook(); trend.update(dt); const v = trend.view; V.lago(P.has('lago') ? +P.get('lago') : v.water); V.aurora = P.has('aurora') ? +P.get('aurora') : v.aurora; V.pianeta = P.has('pianeta') ? +P.get('pianeta') : v.planet; V.pl.leggero = v.gravity; V.ora = P.has('ora') ? +P.get('ora') : G.scena === 'titolo' ? 18.9 : ((oreRift() + partita.altri.sc) % 24 + 24) % 24;
  specchio(); regia?.(dt, look); V.passo(dt, I, regia ? [0, 0, 0] : look); partita.passo(dt); G.audio?.passo(dt); ui.hud(dt, { ora: V.ora }, partita.traguardo());
}
function disegna(dt) { G.ritratti.passo(); V.disegna(dt); if (G.scena === 'mondo' && !G.primoPiano) { if (V.dentro) { partita.oss.mostra(); V.dentro.mostra(); } else { partita.oss.mostra(); partita.az.mostra(); partita.gente.mostra(); partita.espl.mostra(); partita.altri.mostra(partita.az.scelto?.id); } } ui.tagsEnd(); }
function ciclo() {
  let u = 0, cop = 0, tF = 0; const tic = t => {
    requestAnimationFrame(tic); const ms = t - u; if (ri.limite && ri.hz > 75 && ms < 1000 / 66) return; u = t; if (!ui.copre()) ri.passo(ms); const dt = Math.min(.05, ms / 1000), a = performance.now(); passo(dt); if (ui.copre() && (cop += ms) < 170) return; cop = 0; disegna(dt); ri.lavoro(performance.now() - a);
    if (G.s.opz.fps && (tF -= ms) < 0) { tF = 400; const R = V.R; ui.fps(Math.round(ri.fps) + ' fps · ' + ri.ms.toFixed(1) + ' ms\n' + R.q.nome + ' · ' + R.rS.width + '×' + R.rS.height + '\n' + Math.round(R.st.tri / 1000) + 'k triangoli · ' + R.st.dis + ' disegni'); }
  }; requestAnimationFrame(tic);
}
function errore(t, s) { document.body.classList.remove('carica'); $('menu').replaceChildren(h('div.errore', { role: 'alert' }, h('h2', t), h('p', s), h('div.row', h('button.btn.pri', { onclick: () => location.reload() }, 'Riprova')))); }

async function avvio() {
  const { s, nota } = load(); G.s = s; const passi = orme(); ui.init(); for (const k of ['testo', 'moto', 'sens', 'inv']) applica(k); const fisso = P.get('q') || (s.opz.q !== 'auto' ? s.opz.q : null);
  try { V = G.vill = window.V = new Villaggio($('c'), fisso || 'media'); } catch (e) { console.error(e); return errore('Qui il mondo 3D non si apre', 'Serve un browser con WebGL 2 e l’accelerazione grafica accesa. Prova con l’ultima versione di Chrome, Edge, Firefox o Safari.'); }
  if (!fisso) { const l = Ritmo.primo(V.R.gl); if (l !== 'media') V.R.livello(l); } ri = G.ritmo = window.ri = new Ritmo(V.R, { auto: !test && !fisso }); ri.limite = s.opz.hz; $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); save(true); document.body.classList.add('titolo'); $('title').classList.remove('via'); errore('La scheda grafica si è fermata', 'Capita quando il dispositivo è sotto sforzo. La partita è salva: ricarica per continuare.'); });
  await V.carica(passi); V.gioca({ ...s.look }); applica('segue'); applica('moto'); G.ritratti = new Ritratti(V.R, V.S); partita = G.partita = new Partita(V); trend.update(0, true); G.audio = window.AudioContext && (!test || P.has('audio')) ? new Regia(V, partita) : null; initInput($('c'), $('stick'), ui); window.I = I; window.G = G; window.ui = ui;
  addEventListener('visibilitychange', () => { if (document.hidden) partita.salva(true); }); addEventListener('pagehide', () => partita.salva(true)); await document.fonts?.ready;
  window.__passo = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) passo(dt); }; window.__disegna = (dt = .016) => { disegna(dt); return { ...V.R.st }; };
  if (P.get('dove') === 'mondo') { gioco(PIAZZA); G.s.nome ||= 'Prova'; $('title').classList.add('via'); document.body.classList.remove('titolo'); } else titolo(); passo(.016); await V.prepara(); emit('gemme'); document.body.classList.remove('carica'); if (nota === 'riserva') ui.toast({ t: 'Partita recuperata', s: 'Ho usato la copia di riserva.', ic: 'check' }); if (nota === 'corrotto') ui.toast({ t: 'Salvataggio illeggibile', s: 'Si riparte da capo.', ic: 'info' }); if (nota === 'nuovo') ui.toast({ t: 'Salvataggio più recente', s: 'Ricarica la pagina per avere l’ultima versione del gioco.', ic: 'info', ms: 9000 }); window.__pronto = 1; G.audio?.prepara(); window.claude?.hot?.snapshot?.(() => { partita.salva(true); return { dove: G.scena }; }); if (!test) ciclo(); if (ripresa && G.s.nome && G.scena === 'titolo') continua();
}
// se la pagina viene aggiornata mentre si gioca, si riparte da dove si era
const via = st => { ripresa = st && st.dove === 'mondo' ? 1 : 0; avvio().catch(e => { window.__err = e.stack || String(e); console.error(e); errore('Qualcosa è andato storto', 'Non sono riuscito a caricare il villaggio. Controlla la connessione e riprova.'); }); }, hot = window.claude?.hot; if (hot?.ready) hot.ready(via); else via(hot?.data);
