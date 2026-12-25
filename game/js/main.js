// Avvio: carica il villaggio, mostra il titolo, poi tiene il ritmo dei fotogrammi.
import { Villaggio } from './gioco/scena.js';
import { ALTO } from './gioco/occhio.js';
import { chi, investi } from './rete/chi.js';
import { apriArchivio } from './rete/archivio.js';
import { CAPO } from './data/aspetto.js';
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
import './ui/posa.js';
import './ui/diario.js';
import './ui/arreda.js';
import './ui/persone.js';
import './ui/nuova.js';
import { G, load, save, fresh } from './state.js';
import { MODELLI } from './data/modelli.js';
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
/** partita nuova: la casa in mostra, le si gira intorno trascinando; ogni modello spunta con un rimbalzo. Per la firma la vista scivola su chi gioca, davanti al suo cancello */
const CANCELLO = [-37.9, -6.3, 4.6], VERSO = 58;
function regiaNuova() {
  const o = V.W.posti.casa1, q = {}; let modo = 'casa', giro = 0, z = 0, t = 9, mai = 1; V.occ.k = 1;
  const r = (dt, look) => {
    const b = document.querySelector('.scr.in>.vetrina,.scr.in>.sheet,.scr>.vetrina,.scr>.sheet')?.getBoundingClientRect(), L = innerWidth, A = innerHeight, asp = L / A, p = V.pl.p, casa = modo === 'casa', lato = b && b.width < L * .7 && b.height > A * .6, fx = lato ? b.left / L : 1, fy = b && !lato ? b.top / A : 1; giro = Math.max(casa ? -34 : -60, Math.min(casa ? 28 : 60, giro - look[0] / RAD)); z = Math.max(-.35, Math.min(.35, z + look[2] * .07)); if (b) V.occ.scarto = [(1 - fx) / 2, (1 - fy) / 2];
    const alt = o.g.alto, f = casa ? asp < .8 ? 46 : 36 : 32, T = 2 * Math.tan(f * RAD / 2), m = casa ? { x: o.p[0] + .3, y: o.p[1] + alt * .45, z: o.p[2] + .2, g: VERSO + giro, a: 11, d: Math.max((alt + 1.5) * 1.12 / (T * fy), 8.4 / (T * asp * fx)) / (asp < .8 ? 1.25 : 1), f } : { x: p.x, y: V.pl.y + .74, z: p.z, g: VERSO + 6 + giro, a: 7, d: (asp < .8 ? 5.4 : 4.9), f }; m.d *= 1 + z;
    for (const k in m) q[k] = mai ? m[k] : damp(q[k], m[k], look[0] && k === 'g' ? 14 : 3.6, dt); mai = 0; V.occ.gira({ c: [q.x, q.y, q.z], giro: q.g, alto: q.a, dist: q.d, fov: q.f });
    if (t < 1) { t = Math.min(1, t + dt / .62); const e = 1 + 2.5 * (t - 1) ** 3 + 1.5 * (t - 1) ** 2; V.W.spunta('casa1', 1 + .15 * (1 - e), .42 + .58 * e); }
  };
  r.modo = m => { modo = m; giro = z = 0; }; r.spunta = () => { const [x, y, w] = o.p, alt = o.g.alto; if (G.s.opz.moto) t = 0; V.fx.spruzza(x, y + .2, w, { n: 30, c: [0xffffff, 0xe9e2ff, 0xffe9f4], v: 2.4, su: 1, vita: .95, s: 1.3, s1: 1.9, a: .92, r: 2.7, h: alt * .55 }); V.fx.stelle(x + .8, y + alt * .62, w + .5, 20, [0xf7e3ae, 0x7de9f5, 0xffb3e0], 4.4); }; r.gradi = () => q.g; return r;
}
function specchio() {
  if (G.scena !== 'mondo') return; const m = G.posa ? 3 : G.primoPiano ? 1 : 0; if (regia?.mondo && (regia.mondo === 3) !== (m === 3) || !m && regia?.mondo) { regia = null; V.occ.gira(null); V.occ.scarto = [0, 0]; } if (m && !regia) regia = m === 3 ? regiaPosa() : regiaSpecchio();
}
/** in posa: chi gioca sta al centro della cartolina (G.posa.quadro = centro e altezza della foto in pixel). Trascinando si gira intorno; più giù del suolo l'obiettivo si alza verso il cielo */
function regiaPosa() {
  const q = G.posa, { pl, occ } = V, F = V.F, dentro = !!V.dentro, o = { g: occ.g, a: 9 * RAD, d: 4.1, su: 0 }, m = { ...o }; let l = 9, qa = 0, y0 = pl.yaw; m.a = occ.a; m.d = Math.min(9, occ.d);
  // si parte da dove si guardava, a meno che lì davanti non ci sia una parete o qualcuno
  if (!dentro) { const p = pl.p, c0 = [p.x, pl.y + .8, p.z], gente = V.gente.filter(a => !a.dentro && a.d < 6); let bc = 1e9; for (const k of [0, 18, -18, 36, -36, 60, -60, 90, -90, 125, -125, 160, -160]) { const g = occ.g + k * RAD, s = Math.sin(g), c = Math.cos(g); let q = (4.4 - Math.min(4.4, partita.dialogo._libera(c0, g, 9 * RAD, 4.4))) * 1.4 + Math.abs(k) / 75; for (const a of gente) { const x = a.p.x - p.x, z = a.p.z - p.z, t = x * s + z * c; if (t > .35 && t < 4.6 && Math.abs(x * c - z * s) < .34 + .10 * t) q += 1.5; } if (q < bc) { bc = q; o.g = g; } } }
  const r = (dt, look) => {
    const K = q.tasti, k = c => K.has(c) ? dt : 0; if (K.size) look = [look[0] + (k('KeyA') - k('KeyD')) * 1.7, look[1] + (k('KeyW') - k('KeyS')) * 1.1, look[2] + (k('Minus') + k('NumpadSubtract') - k('Equal') - k('NumpadAdd')) * 8];
    if (q.lontano) { q.lontano = 0; o.d = Math.max(o.d, 5.6); } q.giro = m.g; const p = pl.p, s = q.quadro, W = innerWidth, H = innerHeight, sede = pl.seduto?.tipo === 1, basso = pl.seduto || pl.nuota; if (!s) return; o.g -= look[0]; let a = o.a + look[1] * .8; o.su = Math.max(0, Math.min(1, o.su + (a < 0 && look[1] < 0 ? -look[1] * .9 : 0))); if (look[1] > 0 && o.su > 0) { o.su = Math.max(0, o.su - look[1] * .9); a = o.a; } o.a = Math.max(-.14, Math.min(1.15, a)); o.d = Math.max(1.5, Math.min(dentro ? 9 : 15, o.d * Math.exp(look[2] * .13)));
    const c = [p.x, pl.y + ((pl.nuota ? 1.02 : basso ? .52 : .80) + .2 * Math.max(0, Math.min(2.6, m.d - 3.4))) * pl.g.scala, p.z], lib = dentro ? 99 : partita.dialogo._libera(c, o.g, Math.max(.05, m.a), o.d) - .2; l = lib < l ? damp(l, lib, 14, dt) : damp(l, Math.min(lib, 16), 3, dt); const d = Math.max(1.3, Math.min(o.d, l)); m.g += Math.atan2(Math.sin(o.g - m.g), Math.cos(o.g - m.g)) * (1 - Math.exp(-14 * dt)); m.d = damp(m.d, d, 9, dt); m.su = damp(m.su, o.su, 9, dt);
    const e = Math.cos(m.a) * m.d, t = F.terreno(c[0] + Math.sin(m.g) * e, c[2] + Math.cos(m.g) * e), suolo = Math.max(t > 90 ? -9 : t, dentro ? .1 : V.lagoY) + .42; qa = Math.asin(Math.max(-1, Math.min(1, (suolo - c[1]) / m.d))); m.a = damp(m.a, Math.max(o.a, qa), 11, dt); // mai sotto terra né sott'acqua
    if (!sede) { if (q.verso === 'me') y0 = m.g; else if (q.verso === 'lato') y0 = m.g - .62; pl.yaw = y0; if (pl.seduto) pl.seduto.yaw = y0; } pl.g.umore = q.faccia; pl.g.occhi.t = Math.max(pl.g.occhi.t, .4); const f = q.fov = 34; // niente occhi chiusi nella foto
    occ.k = Math.max(occ.k, .02); occ.scarto = [.5 - s.x / W, .5 - s.y / H];
    occ.gira({ c: [c[0], c[1] + m.su * .24 * m.d, c[2]], giro: m.g / RAD, alto: m.a / RAD, dist: m.d / (W / H < .8 ? 1.25 : 1), fov: Math.atan(Math.tan(f * RAD / 2) * H / s.h) * 2 / RAD, terra: .2 });
  };
  r.mondo = 3; return r;
}

// ---- titolo ---------------------------------------------------------------------------------------------
/** si carica l'orologio: il lago sale, l'aurora si accende, la lancetta fa il giro */
function orme() { const el = document.querySelector('#load .orme'), o = globo(); el?.replaceChildren(o.el); const su = x => o.set({ water: x, aurora: x, planet: 1 + x * .86, ora: 18 + x * 12 - .01 }); su(0); return su; }
function menu() { const c = !!G.s.nome, b = (t, ic, fn, pri) => h('button.btn' + (pri ? '.pri' : ''), { 'data-focus': pri ? '' : null, onclick: fn }, icon(ic, 24), t); $('menu').replaceChildren(...[c && b('Continua con ' + G.s.nome, 'play', continua, 1), b(c ? 'Nuova partita' : 'Gioca', c ? 'plus' : 'play', nuova, !c), b('Opzioni', 'gear', () => ui.open('opzioni'))].filter(Boolean)); ui.focusIn($('menu')); }
function titolo() { G.scena = 'titolo'; ui.cine = {}; ui.sync(); document.body.classList.add('titolo'); $('title').classList.remove('via'); regia = regiaTitolo(); menu(); }
let avviando = false;
async function entra(fn) { if (avviando) return; avviando = true; await ui.fade(true, 420); fn(); $('title').classList.add('via'); document.body.classList.remove('titolo'); avviando = false; await ui.fade(false, 520); }
function gioco(p) { regia = null; V.occ.gira(null); V.occ.k = 0; V.occ.scarto = [0, 0]; V.occ.sc = [0, 0]; const s = V.pl.seduto; if (s) V.pl.alzati(); V.pl.g.atterra(0); if (p) { V.pl.metti(p[0], p[2], p[1], p[3]); V.occ.giro = V.occ.g = p[3] + Math.PI; V.occ.subito(V.pl.p); } ui.cine = null; ui.sync(); G.scena = 'mondo'; ui.suggerimenti(true); setTimeout(() => ui.suggerimenti(false), 42000); }
const PIAZZA = [-20.6, 2, 6.4, Math.PI * .92];
function continua() { entra(() => { investi(); gioco(G.s.pos || PIAZZA); ui.banner('Giorno ' + G.giorno() + ', ' + fascia(V.ora), 'Il Rift ti aspettava'); emit('gemme'); }); }
// ---- partita nuova: chi sei, dove abiti, la firma ----------------------------------------------------------
// Si può tornare indietro a ogni passo. La partita di prima resta salvata finché non si firma il registro.
/** la luce scelta in posa: il cielo ci scivola per la via più corta, e alla fine torna all'ora vera */
function luce(dt) { const s = G.posa?.ora ?? null; if (s === null && V.luce == null) return; const m = s ?? V.ora, da = V.luce ?? V.ora, d = ((m - da) % 24 + 36) % 24 - 12; if (Math.abs(d) < .02) V.luce = s; else V.luce = ((da + d * (1 - Math.exp(-3.4 * dt))) % 24 + 24) % 24; }
let prima = null, cambiando = false, passoN = '', oraN = 9.6, buioN = 0;
async function nuova() {
  if (avviando || G.s.nome && !await ui.ask('Ricominciare da capo?', 'La partita di ' + G.s.nome + ' verrà sostituita appena firmi il registro della colonia.', 'Ricomincia', 'Annulla', true)) return;
  prima = G.s; if (prima.nome) { G.s = fresh(); G.s.opz = prima.opz; if (G.admin) G.s.look = { ...CAPO }; } entra(() => { V.pl.alzati(); V.pl.g.vesti({ ...G.s.look }); G.scena = 'crea'; ui.cine = null; oraN = 9.6; buioN = 0; partita.nido.modello(); PASSI.chi(); });
}
const PASSI = {
  chi() { passoN = 'chi'; V.pl.metti(-20.9, 6.2, 2, .5); regia = regiaPersona(); ui.open('creatore', { nuovo: 1, avanti: () => vai('casa'), indietro: lascia }); },
  casa() {
    const c = G.s.casa, nuovo = i => { const M = MODELLI[i]; c.mod = i; c.muro = M.muro; c.pav = M.pav; partita.nido.modello(); }; if (passoN === 'firma') regia.modo('casa'); else { V.pl.metti(CANCELLO[0], CANCELLO[1], CANCELLO[2], (VERSO - 8) * RAD); nuovo(c.mod); regia = regiaNuova(); } passoN = 'casa';
    ui.open('dimora', { cambia: i => { nuovo(i); regia.spunta(); V.pl.g.fai('gioia', .9); emit('casa-modello', i); }, notte: v => { buioN = v; }, avanti: () => vai('firma'), indietro: () => vai('chi') });
  },
  firma() { passoN = 'firma'; buioN = 0; regia.modo('firma'); ui.open('registro', { avanti: inizia, indietro: () => vai('casa') }); },
};
/** da un passo all'altro: la tendina quando si cambia luogo, altrimenti la vista scivola */
async function vai(n) { if (cambiando) return; cambiando = true; const taglio = n === 'chi' || passoN === 'chi'; ui.cine = {}; ui.sync(); if (taglio) await partita.nido._iride(false); ui.closeAll(); PASSI[n](); if (taglio) await partita.nido._iride(true); ui.cine = null; ui.sync(); cambiando = false; }
/** ci si ripensa: si torna al titolo e, se c'era, alla partita di prima */
async function lascia() { if (cambiando || !await ui.ask('Tornare al titolo?', 'Il personaggio che stai creando non viene salvato.', 'Al titolo', 'Resto qui')) return; cambiando = true; await ui.fade(true, 380); ui.closeAll(); G.s = prima; V.pl.g.vesti({ ...G.s.look }); partita.nido.modello(); titolo(); await ui.fade(false, 460); cambiando = false; }
/** firmato: un saluto e si comincia, davanti alla propria casa */
function inizia() {
  ui.cine = {}; ui.closeAll(); ui.sync(); V.occ.scarto = [0, 0]; V.pl.g.fai('saluta', 1.6); setTimeout(() => {
    const s = G.s, g = regia.gradi() * RAD, o = V.occ; s.nato = Date.now(); if (G.admin) s.capo = 1; s.sfas = s.sf0 = oraDi(oraN); regia = null; o.gira(null); o.giro = g; o.alto = ALTO; o.dist = 9.6; o.subito({ x: V.pl.p.x, y: V.pl.y, z: V.pl.p.z }); G.scena = 'mondo'; ui.cine = null; ui.sync(); ui.suggerimenti(true); setTimeout(() => ui.suggerimenti(false), 42000); save(true); emit('gemme'); emit('inizio'); ui.banner(MODELLI[s.casa.mod].n, 'Da oggi abiti qui, ' + s.nome); G.casine?.via(); G.casine = null;
  }, 1500);
}

// ---- fotogramma --------------------------------------------------------------------------------------------
function passo(dt) {
  pollInput(dt, ui); const look = takeLook(); trend.update(dt); const v = trend.view; V.lago(P.has('lago') ? +P.get('lago') : v.water); V.aurora = P.has('aurora') ? +P.get('aurora') : v.aurora; V.pianeta = P.has('pianeta') ? +P.get('pianeta') : v.planet; V.pl.leggero = v.gravity; V.ora = P.has('ora') ? +P.get('ora') : G.scena === 'titolo' ? 18.9 : G.scena === 'crea' ? (oraN = damp(oraN, buioN ? 21.6 : 9.6, 2.4, dt)) : ((oreRift() + partita.altri.sc) % 24 + 24) % 24;
  luce(dt); specchio(); regia?.(dt, look); V.passo(dt, I, regia ? [0, 0, 0] : look); partita.passo(dt); G.posa?.gruppo?.passo(dt, G.posa); G.audio?.passo(dt); ui.hud(dt, { ora: V.ora }, partita.traguardo());
}
function disegna(dt) { G.ritratti.passo(); G.casine?.passo(); V.disegna(dt); if (G.scena === 'mondo' && !G.primoPiano && !G.posa) { if (V.dentro) { partita.oss.mostra(); V.dentro.mostra(); } else { partita.oss.mostra(); partita.az.mostra(); partita.gente.mostra(); partita.espl.mostra(); partita.altri.mostra(partita.az.scelto?.id); } } ui.tagsEnd(); }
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
  if (P.get('dove') === 'mondo') { gioco(PIAZZA); G.s.nome ||= 'Prova'; $('title').classList.add('via'); document.body.classList.remove('titolo'); } else titolo(); passo(.016); await V.prepara(); emit('gemme'); document.body.classList.remove('carica'); if (nota === 'riserva') ui.toast({ t: 'Partita recuperata', s: 'Ho usato la copia di riserva.', ic: 'check' }); if (nota === 'corrotto') ui.toast({ t: 'Salvataggio illeggibile', s: 'Si riparte da capo.', ic: 'info' }); if (nota === 'nuovo') ui.toast({ t: 'Salvataggio più recente', s: 'Ricarica la pagina per avere l’ultima versione del gioco.', ic: 'info', ms: 9000 }); window.__pronto = 1; apriArchivio(chi()); G.audio?.prepara(); window.claude?.hot?.snapshot?.(() => { partita.salva(true); return { dove: G.scena }; }); if (!test) ciclo(); if (ripresa && G.s.nome && G.scena === 'titolo') continua();
}
// se la pagina viene aggiornata mentre si gioca, si riparte da dove si era
const via = st => { ripresa = st && st.dove === 'mondo' ? 1 : 0; avvio().catch(e => { window.__err = e.stack || String(e); console.error(e); errore('Qualcosa è andato storto', 'Non sono riuscito a caricare il villaggio. Controlla la connessione e riprova.'); }); }, hot = window.claude?.hot; if (hot?.ready) hot.ready(via); else via(hot?.data);
