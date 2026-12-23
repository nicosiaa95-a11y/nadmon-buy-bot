// Avvio, ciclo di gioco e passaggio fra Rift e interni.
import * as T from '../vendor/three.js';
import { Gfx, U, QUALITY } from './core/gfx.js';
import { I, initInput, pollInput, takeLook } from './core/input.js';
import { clamp, damp, on, emit, smooth } from './core/util.js';
import { createWorld } from './world/world.js';
import { trend } from './world/trend.js';
import { SPOTS, PLOTS } from './world/map.js';
import { Boards } from './world/boards.js';
import { Player, Rig } from './actors/player.js';
import { Companion } from './actors/companion.js';
import { Crowd } from './actors/crowd.js';
import { Npcs } from './game/npc.js';
import { Things } from './game/things.js';
import { Fx, Beam } from './game/fx.js';
import { Story } from './game/story.js';
import { Houses } from './home/houses.js';
import { Net } from './net/net.js';
import { Audio } from './audio.js';
import { ui } from './ui/ui.js';
import './ui/panels.js';
import './ui/trendpanel.js';
import { G, load, save, fresh } from './state.js';
import { title } from './ui/title.js';

const P = new URLSearchParams(location.search), $ = id => document.getElementById(id), nap = ms => new Promise(r => setTimeout(r, ms));
G.test = P.get('test') === '1'; const V = new T.Vector3();
// Punto del mondo → pixel dello schermo (null se dietro o fuori)
G.project = (x, y, z) => { V.set(x, y, z).project(G.gfx.cam); if (V.z > 1 || V.z < -1 || Math.abs(V.x) > 1.15 || Math.abs(V.y) > 1.2) return null; return { x: (V.x * .5 + .5) * innerWidth, y: (-V.y * .5 + .5) * innerHeight }; };
// Attese legate al tempo di gioco: servono alle scene e si possono saltare
const timers = []; G.wait = s => new Promise(ok => timers.push({ t: s, ok })); G.skip = () => { for (const t of timers) t.t = 0; };

function autoQuality() { const q = P.get('q'); if (QUALITY[q]) return q; const o = G.s.opz.q; if (QUALITY[o]) return o; let n = ''; try { const c = document.createElement('canvas').getContext('webgl2'), e = c.getExtension('WEBGL_debug_renderer_info'); n = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { } return /swiftshader|llvmpipe|software/i.test(n) ? 'bassa' : matchMedia('(pointer:coarse)').matches ? 'media' : 'alta'; }

async function boot() {
  const L = $('load'), prog = async (p, t) => { L.firstElementChild.style.setProperty('--p', Math.round(p * 100) + '%'); if (t) L.lastElementChild.textContent = t; await nap(0); };
  try { document.fonts.load('italic 800 20px "Exo 2"'); document.fonts.load('700 20px "Exo 2"'); } catch { }
  const r = load(); G.s = r.s; G.nota = r.nota; G.hasSave = r.nota !== 'vuoto' && r.nota !== 'corrotto' && r.nota !== 'nuovo';
  try { G.gfx = new Gfx($('c'), autoQuality()); } catch (e) { L.lastElementChild.textContent = 'Questo browser non riesce ad aprire il 3D (WebGL 2). Prova con un browser aggiornato.'; $('fade').classList.remove('on'); return; }
  $('fade').classList.remove('on'); await prog(.05, 'Disegno la roccia…'); trend.update(1, true); G.world = await createWorld(G.gfx, p => prog(.05 + p * .6, p > .6 ? 'Riempio il lago…' : p > .3 ? 'Accendo le lanterne…' : null)); const W = G.world;
  G.fx = new Fx(W.scene); G.beam = new Beam(W.scene); G.things = new Things(W, G.fx); await prog(.72, 'Chiamo gli esploratori…'); G.boards = new Boards(W.scene, W.phys); G.crowd = new Crowd(W.phys); W.scene.add(G.crowd.group); G.crowd.setCount(trend.view.holders, true); await prog(.78); G.npc = new Npcs(W); await prog(.88, 'Sveglio Nebula…');
  G.pl = new Player(W.phys, G.s.look); W.scene.add(G.pl.av.group); G.rig = new Rig(G.gfx.cam); G.neb = new Companion(W.phys); W.scene.add(G.neb.group); G.houses = new Houses(W); G.story = new Story(); G.audio = new Audio(); G.net = new Net(); await prog(.96);
  ui.init(); initInput($('c'), $('stick'), ui); I.onDevice = () => emit('device'); options(); wire(); addEventListener('resize', () => G.gfx.resize()); addEventListener('visibilitychange', () => { if (document.hidden) { save(true); G.audio.pause(); } else G.audio.resume(); }); addEventListener('pagehide', () => save(true));
  G.gfx.resize(); W.setLit(G.s.tappa !== 'inizio' && G.s.tappa !== 'trova'); step(.016); G.gfx.render(W.scene); await prog(1); title(); G.net.start(); $('title').dataset.pronto = 1; let last = performance.now(); if (!G.test) G.gfx.r.setAnimationLoop(now => { const dt = clamp((now - last) / 1000, 0, .1); last = now; step(dt); draw(); G.gfx.govern(dt); });
  else Object.assign(window, { G, ui, trend, I, U, T, __step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) step(dt); }, __draw: draw }); window.__pronto = 1;
}
export function options() { const o = G.s.opz; I.sens = o.sens; I.inv = o.inv ? -1 : 1; document.documentElement.style.setProperty('--ts', o.testo); G.audio?.volumes(o.musica, o.suoni); if (o.q !== 'auto') { G.gfx.setQuality(o.q); } }
G.options = options;
function wire() {
  const fx = G.fx, rig = G.rig; on('land', d => { if (d.f > 9) { fx.dust(d.p.x, d.p.y, d.p.z, Math.min(14, d.f), .5); rig.shake(Math.min(.35, (d.f - 9) * .03)); } }); on('jump', d => fx.dust(d.p.x, d.p.y, d.p.z, 4, .34)); on('step', d => { if (d.run) fx.dust(d.p.x, d.p.y, d.p.z, 2, .3); });
  on('splash', d => fx.splash(d.p.x, trend.view.level, d.p.z, d.s)); on('puff', d => fx.burst(d.x, d.y, d.z, { n: 14, c: [0x6fe9f5, 0xb95cff, 0xff6ad5], v: 2, s: .34 })); on('home', () => G.houses.goHome()); on('emote', i => G.story.emote(i)); on('saved', () => { });
}
export const draw = () => { G.gfx.render(G.scena === 'casa' ? G.houses.scene : G.world.scene); };
const env = {}; let saveT = 0, fov = 0;
export function step(dt) {
  G.dt = dt; G.t += dt; for (let i = timers.length - 1; i >= 0; i--) { const q = timers[i]; q.t -= dt; if (q.t <= 0) { timers.splice(i, 1); q.ok(); } }
  pollInput(dt, ui); trend.update(dt); const W = G.world, pl = G.pl, rig = G.rig, neb = G.neb, casa = G.scena === 'casa', play = G.scena === 'rift' || casa, free = play && !G.cine && !ui.dlg; if (play && !G.cine) G.s.tempo += dt;
  if (G.scena === 'titolo') { title.update?.(dt); W.update(dt, G.t); G.crowd.setCount(trend.view.holders); G.crowd.update(dt, null); G.boards.update(dt, G.gfx.cam.position); G.audio.update(dt); G.fx.update(dt); return; }
  // --- giocatore
  const look = takeLook(), [fx, fz] = rig.forward(), mx = free && !G.freeze ? I.mx : 0, my = free && !G.freeze ? I.my : 0, w = { x: fx * my - fz * mx, z: fz * my + fx * mx, run: I.run, jump: I.jump && free && !G.freeze, hold: I.hold && free }; env.level = casa ? -99 : trend.view.level; env.gravity = casa ? 1 : trend.view.gravity; env.speed = 1; if ((mx || my || w.jump) && pl.av.emote && !G.cine) pl.av.stop();
  if (!G.houses.editing) pl.update(dt, w, env, { face: G.face, talk: G.story.talking }); pl.av.look = null;
  const edit = G.houses.editing; rig.update(dt, pl, G.cine || ui.dlg || edit ? [0, 0, 0] : look, casa ? null : W.phys, casa ? G.houses.camOpts : { level: trend.view.level, motion: G.s.opz.moto }); if (edit) G.houses.editCam(dt, look);
  const near = rig.cur < 1.25 && !rig.shot; pl.av.fade(damp(pl.av.mat.uniforms.uFade.value, near ? .0 : 1, 10, dt)); const want = pl.glide ? 1 : 0; fov = damp(fov, want, 3, dt); // --- compagni e mondo
  neb.update(dt, pl, { level: env.level, lampK: casa ? .5 : 1 }); if (neb.riding && !near) neb.n.fade(1); if (!casa) { W.update(dt, G.t); G.crowd.setCount(trend.view.holders); G.crowd.update(dt, pl); G.npc.update(dt, pl, G.project); G.things.update(dt, pl, free); G.boards.update(dt, pl.p); } else { U.uTime.value = G.t; }
  G.houses.update(dt, pl); G.net.update(dt, pl); G.story.update(dt, pl, free); G.fx.update(dt); G.audio.update(dt); ui.tagsEnd(); ui.hud(dt, G.story.hud(dt, pl, rig));
  saveT += dt; if (saveT > 12 && free) { saveT = 0; if (!casa && pl.ground && !pl.swim) G.s.pos = [pl.p.x, pl.p.y, pl.p.z, pl.yaw].map(v => +v.toFixed(2)); save(); }
}
boot();
