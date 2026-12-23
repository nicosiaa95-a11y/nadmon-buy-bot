// Le case: capsule sulle Terrazze, ingresso e uscita, uso degli arredi, visite ai vicini. La stanza sotto il ponte usa lo stesso interno.
import * as T from '../../vendor/three.js';
import { U } from '../core/gfx.js';
import { I } from '../core/input.js';
import { on, emit, clamp, damp, TAU, fmtTime, wrap } from '../core/util.js';
import { PLOTS, DOOR } from '../world/map.js';
import { trend, PHASE } from '../world/trend.js';
import { G, cleanHome, save, fatto, segna, STEPS } from '../state.js';
import { MOBILI } from '../data/furniture.js';
import { HOMES, VICINI } from '../data/homes.js';
import { PEOPLE } from '../data/people.js';
import { ui } from '../ui/ui.js';
import { Capsule } from './capsule.js';
import { Interior } from './interior.js';
import { Editor } from './editor.js';
const USO = { neb: ['Nebula, a nanna', 'paw'], dormi: ['Riposa', 'bed'], siedi: ['Siediti', 'sofa'], vesti: ['Cambiati', 'shirt'], trend: ['Guarda l’andamento', 'chart'], guarda: ['Guarda il Rift', 'scope'], musica: ['Accendi il jukebox', 'music'], suona: ['Suona', 'music'], marea: ['Leggi la marea', 'clock'], neb2: ['Nebula, salta', 'paw'] };
const LIBERO = [2, 1, 2, 3], V3 = (x, y, z) => new T.Vector3(x, y, z);
export class Houses {
  constructor(W) {
    this.W = W; this.scene = new T.Scene(); this.scene.background = new T.Color(0x0b0620); this.int = new Interior(this.scene); this.cur = null; this.editing = null; this.seat = null; this.scope = null; this.slot = new Map(); this.camOpts = { pmin: .22, pmax: 1.3 };
    this.caps = PLOTS.map((p, i) => { const c = new Capsule(p, i); W.scene.add(c.group); W.phys.add({ x: p.x, z: p.z, r: 2.95, y0: p.y - 1, y1: p.y + 3.1 }); return c; }); this.mine = this.caps[0]; this.ext = new Capsule({ x: 60, y: 0, z: 0 }, 0); this.scene.add(this.ext.group); this.editor = new Editor(this); this.refresh();
  }
  // a chi appartiene ogni capsula: la prima è tua, poi i PNG; chi si collega prende le ultime
  refresh() {
    this.caps[0].owner = { kind: 'mia', nome: 'Casa tua' }; this.caps[0].set(G.s.casa.est); VICINI.forEach((id, k) => { this.caps[k + 1].owner = { kind: 'png', id, nome: 'Casa di ' + PEOPLE[id].nome, h: HOMES[id] }; }); for (const k of [10, 11]) this.caps[k].owner = { kind: 'libera', nome: 'Capsula libera' };
    const L = G.net?.list?.() || [], ids = new Set(L.map(p => p.id)); for (const [id] of this.slot) if (!ids.has(id)) this.slot.delete(id); const order = [10, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1], used = new Set(this.slot.values()); for (const p of L) { if (!p.house) continue; if (!this.slot.has(p.id)) { const s = order.find(q => !used.has(q)); if (!s) break; used.add(s); this.slot.set(p.id, s); } this.caps[this.slot.get(p.id)].owner = { kind: 'pg', id: p.id, nome: 'Casa di ' + p.nome, h: p.house, pub: p.house.pub }; }
    for (const c of this.caps) c.set(c.owner.h ? c.owner.h.est : c.owner.kind === 'libera' ? LIBERO : G.s.casa.est);
  }
  get own() { return this.cur?.kind === 'mia'; }
  light(casa, st) {
    const set = o => { for (const k in o) { const v = U[k].value; typeof v === 'number' ? U[k].value = o[k] : v.set(...o[k]); } }; if (casa) { if (!this.sv) this.sv = { uSunC: U.uSunC.value.toArray(), uSky: U.uSky.value.toArray(), uGnd: U.uGnd.value.toArray(), uAurC: U.uAurC.value.toArray(), uSun: U.uSun.value.toArray(), uWave: U.uWave.value.toArray(), uLampC: U.uLampC.value.toArray(), uFogD: U.uFogD.value, uShK: U.uShK.value, uLitWin: U.uLitWin.value }; const s = V3(.42, .8, .55).normalize(); set({ uSunC: st ? [.42, .30, .30] : [.66, .56, .74], uSky: st ? [.40, .27, .33] : [.52, .45, .78], uGnd: st ? [.26, .15, .18] : [.34, .24, .44], uAurC: [.02, .10, .13], uSun: s.toArray(), uWave: [0, 0, 900, 0], uLampC: [.18, .38, .7], uFogD: 0, uShK: 0, uLitWin: 1 }); } else if (this.sv) { set(this.sv); this.sv = null; }
  }
  into(scene) { scene.add(G.pl.av.group, G.neb.group, G.fx.mesh); }
  enter(kind, o = {}) { // cambio istantaneo: la dissolvenza la fa chi chiama
    const h = kind === 'mia' ? G.s.casa : cleanHome(o.h || HOMES[kind]), st = kind === 'stanza', { pl, neb, rig } = G; this.cur = { kind, id: o.id, nome: o.nome || (kind === 'mia' ? 'Casa tua' : ''), cap: o.cap }; this.seat = null; G.scena = 'casa'; this.light(true, st); this.int.load(h, st ? 'stanza' : 'casa'); this.scene.background.set(st ? 0x120806 : 0x0b0620); const [w, d] = this.int.size(h); G.fx.clear(); pl.phys = neb.phys = this.int.phys; this.into(this.scene); G.things.ring.visible = false;
    pl.teleport(0, 0, d / 2 - 1, Math.PI); neb.state = 'wait'; neb.place(.8, d / 2 - 1.2, 0, Math.PI); rig.limits = [3.2, 6 + w * .6]; rig.want = rig.cur = 4.4 + w * .42; rig.pitch = .52; rig.snap(pl.p, Math.PI - .42); this.napT = 9; document.body.classList.add('casa'); document.body.classList.toggle('mia', kind === 'mia'); emit('scena', this.cur); if (kind === 'mia' && G.s.tappa === 'casa') { G.story.go('cuccia'); }
  }
  async visit(cap) {
    const o = cap.owner; if (o.kind === 'libera') return ui.toast({ t: 'Capsula libera', s: 'Aspetta il prossimo esploratore.', ic: 'home' }); if (o.kind === 'mia' && STEPS.indexOf(G.s.tappa) < STEPS.indexOf('casa')) return ui.toast({ t: 'La porta è chiusa', s: 'Parla con Orione, in colonia.', ic: 'lock' }); if (o.kind === 'pg' && !o.pub) return ui.toast({ t: 'Porta chiusa', s: 'Chi abita qui non riceve visite.', ic: 'lock' });
    G.freeze = true; emit('sfx', 'door2'); await ui.fade(true, 260); this.enter(o.kind, { ...o, cap }); await ui.fade(false, 320); G.freeze = false; if (o.kind !== 'mia') ui.banner(o.nome, o.kind === 'pg' ? 'Sei in visita' : 'Bussa piano', 2200); else if (!fatto('primaCasa')) { segna('primaCasa'); ui.banner('Casa vostra', 'Per ora è vuota. Ancora per poco.', 3200); } else ui.banner('Casa vostra', '', 1400);
  }
  async leave(quiet) {
    if (G.scena !== 'casa') return; const { pl, neb, rig } = G, k = this.cur; if (this.editing) this.editor.close(); if (!quiet) { G.freeze = true; emit('sfx', 'door2'); await ui.fade(true, 240); } this.seat = null; this.scopeOff(); G.scena = 'rift'; this.light(false); G.fx.clear(); pl.phys = neb.phys = this.W.phys; this.into(this.W.scene); rig.limits = [2.6, 11]; rig.want = rig.cur = 6.2; rig.pitch = .3; document.body.classList.remove('casa', 'mia');
    if (k.kind === 'stanza') { pl.teleport(DOOR.x + 5.2, 1.15, DOOR.z, Math.PI / 2); } else { const [x, y, z] = (k.cap || this.mine).door; pl.teleport(x + .8, y, z, Math.PI / 2); } neb.state = 'wait'; neb.place(pl.p.x + .4, pl.p.z + 1.1, pl.p.y, Math.PI / 2); rig.snap(pl.p, Math.PI / 2 + .3); this.cur = null; emit('scena', null); if (k.kind === 'stanza') emit('musica', 'gioco'); if (!quiet) { await ui.fade(false, 300); G.freeze = false; } save(true);
  }
  async goHome() { if (G.cine || G.freeze || G.story.race) return; if (G.scena === 'casa') return this.leave(); if (STEPS.indexOf(G.s.tappa) < STEPS.indexOf('casa')) return ui.toast({ t: 'Non hai ancora una casa', s: 'Parla con Orione, in colonia.', ic: 'home' }); return this.visit(this.mine); }
  // ---- arredi in uso
  sit(u) { const { pl } = G, D = u.D, s = Math.sin(u.a), c = Math.cos(u.a), id = u.m[0]; let lx = 0, lz = .06, y = .30; if (id === 'divano') { const dx = pl.p.x - u.x, dz = pl.p.z - u.z; lx = dx * c - dz * s < 0 ? -.39 : .39; lz = .12; } if (id === 'poltrona') y = .36; if (id === 'pouf') y = .26; if (id === 'sedia') y = .34; if (D.uso === 'dormi') { y = id === 'amaca' ? .5 : .62; lz = id === 'amaca' ? 0 : .15; } this.seat = { u, x: u.x + lx * c + lz * s, z: u.z - lx * s + lz * c, y, yaw: u.a + (id === 'amaca' ? Math.PI / 2 : 0), dorme: D.uso === 'dormi', t: 0, from: pl.p.clone() }; pl.v.set(0, 0, 0); pl.speed = 0; if (this.seat.dorme) { pl.av.play('dormi', 1e9); emit('sfx', 'cloth'); } }
  stand() { const s = this.seat; if (!s) return; this.seat = null; const { pl } = G, u = s.u, r = (u.D.d / 2 + .55), [w, d] = this.int.size(); let best = null; for (const a of [u.a, u.a + Math.PI / 2, u.a - Math.PI / 2, u.a + Math.PI]) { const q = { x: clamp(u.x + Math.sin(a) * (a === u.a ? r : u.D.w / 2 + .5), -w / 2 + .4, w / 2 - .4), y: 0, z: clamp(u.z + Math.cos(a) * (a === u.a ? r : u.D.w / 2 + .5), -d / 2 + .4, d / 2 - .4) }, p = { ...q }; this.int.phys.push(p, .33, 1.3, .1); const e = Math.hypot(p.x - q.x, p.z - q.z); if (!best || e < best.e - .05) best = { ...p, e, a }; } pl.av.stop(); pl.av.group.rotation.x = 0; pl.teleport(best.x, 0, best.z, best.a); }
  sitUpdate(dt, w) { const s = this.seat, { pl } = G; s.t = Math.min(1, s.t + dt * 3.4); const k = s.t * s.t * (3 - 2 * s.t); pl.p.set(s.from.x + (s.x - s.from.x) * k, 0, s.from.z + (s.z - s.from.z) * k); pl.yaw += wrap(s.yaw - pl.yaw) * Math.min(1, dt * 9); pl.vis = s.y * k + Math.sin(k * Math.PI) * .25; pl.sync(); pl.vis = s.y * k * .6; pl.ground = true; pl.swim = pl.glide = false; pl.speed = 0; pl.av.update(dt, { speed: 0, ground: true, sit: !s.dorme }); if (s.t >= 1 && (Math.hypot(w.x, w.z) > .3 || w.jump)) this.stand(); }
  use(u) {
    const { neb } = G, id = u.D.uso; switch (id) {
      case 'siedi': case 'dormi': this.sit(u); if (id === 'dormi') ui.sub('', 'Un attimo solo. Giusto un attimo.', 2600); break;
      case 'vesti': ui.open('vestiario'); break; case 'trend': ui.open('andamento'); break; case 'musica': ui.open('menu', { tab: 'suono' }); break;
      case 'marea': { const p = trend.phase; ui.sub('', p.left != null ? PHASE[p.id].breve + '. ' + PHASE[p.next].nome + ' fra ' + fmtTime(p.left) + '.' : PHASE[p.id].breve + '.', 4200); break; }
      case 'suona': { G.pl.av.play('balla', 2.6); [0, 2, 3, 1, 2].forEach((n, i) => G.wait(i * .24).then(() => emit('nota', n))); break; }
      case 'guarda': this.scopeOn(); break; case 'neb': this.nap(u); break; case 'neb2': neb.state = 'wait'; neb.jumpTo(u.x - .2 * Math.cos(u.a) - .1 * Math.sin(u.a), 1.48, u.z + .2 * Math.sin(u.a) - .1 * Math.cos(u.a), .6); G.wait(.62).then(() => { if (G.scena === 'casa') { neb.state = 'fixed'; neb.pose = 'sit'; } }); this.napT = 12; emit('sfx', 'hop'); break;
    }
  }
  nap(u, scene) { const { neb } = G; neb.state = 'wait'; neb.jumpTo(u.x, .14, u.z, .5); emit('sfx', 'hop'); return G.wait(.52).then(() => { if (G.scena !== 'casa') return; neb.state = 'fixed'; neb.pose = scene ? 'sit' : 'sleep'; neb.p.set(u.x, .14, u.z); neb.yaw = u.a; }); }
  wake() { const { neb } = G; neb.state = 'wait'; neb.idle = 0; neb.meow(.5); this.napT = 14; }
  acts(add, pl) {
    if (G.scena !== 'casa') { if (G.s.tappa === 'trova') return; for (const c of this.caps) { const [x, y, z] = c.door; if (Math.abs(pl.p.x - x) > 3 || Math.abs(pl.p.z - z) > 3) continue; const o = c.owner; add(x, y, z, 2.1, o.kind === 'mia' ? 'Entra in casa' : o.kind === 'libera' ? 'Capsula libera' : 'Entra da ' + o.nome.replace('Casa di ', ''), 'home', () => this.visit(c), 2); } return; }
    if (this.seat) { add(pl.p.x, pl.p.y, pl.p.z, 1, 'Alzati', 'jump', () => this.stand(), 0); return; } const [, d] = this.int.size(); add(0, 0, d / 2 - .35, 1.05, 'Esci', 'door', () => this.leave(), 1); if (G.neb.state === 'fixed') add(G.neb.p.x, 0, G.neb.p.z, 1.7, 'Chiama Nebula', 'paw', () => this.wake(), 1);
    for (const u of this.int.uses) { if (u.m[0] === 'q_vera' && this.cur.kind === 'stanza') { add(u.x, 0, u.z, 1.6, 'Guarda la foto', 'heart', () => G.story.finale(), 0); continue; } const q = USO[u.D.uso]; if (!q || (u.D.uso === 'neb' && G.neb.state === 'fixed')) continue; add(u.x, 0, u.z, Math.max(u.D.w, u.D.d) / 2 + .85, q[0], q[1], () => this.use(u), 3); }
  }
  // ---- telescopio: il Rift dal vivo, inquadrato dalle Terrazze
  scopeOn() { this.scope = { yaw: 1.7, pitch: -.02, z: 24 }; G.freeze = true; this.light(false); document.body.classList.add('scope'); ui.sub('', 'Trascina per guardarti intorno. Rotella per avvicinare. E per smettere.', 5200); emit('sfx', 'dial'); }
  scopeOff() { if (!this.scope) return; this.scope = null; G.freeze = false; G.gfx.resize(true); if (G.scena === 'casa') this.light(true, this.cur.kind === 'stanza'); document.body.classList.remove('scope'); }
  scopeCam(dt, look) { const s = this.scope, c = G.gfx.cam, k = s.z / 60; s.yaw -= look[0] * k; s.pitch = clamp(s.pitch - look[1] * k, -.5, .9); s.z = clamp(s.z + look[2] * 3, 9, 46); s.yaw -= I.mx * dt * k; c.position.set(-61, 23.4, 41); c.fov = s.z; c.updateProjectionMatrix(); const p = Math.cos(s.pitch); c.lookAt(-61 + Math.sin(s.yaw) * p, 23.4 + Math.sin(s.pitch), 41 + Math.cos(s.yaw) * p); if (I.act || I.jump || Math.abs(I.my) > .5) this.scopeOff(); }
  editCam(dt, look) { this.editor.cam(dt, look); }
  update(dt, pl) {
    if (G.scena === 'casa') {
      const v = trend.view; U.uWater.value = v.level; U.uAurora.value = v.aurora; U.uPlanet.value.w = .115 * v.planet; this.int.update(G.gfx.cam, dt, !!this.editing); this.editor.update(dt); if (pl.speed > .5) this.napT = Math.max(this.napT, 8); else if (!this.editing) this.napT -= dt; if (this.napT < 0 && G.neb.state === 'wait' && !G.cine) { this.napT = 40; const u = this.int.uses.find(q => q.D.uso === 'neb'); if (u) this.nap(u); }
      if (this.own && !this.editing && ['casa', 'cuccia'].includes(G.s.tappa) && G.s.casa.mobili.some(m => m[0] === 'cuccia') && !G.cine) G.story.firstNight();
    } else if (!G.cine) for (const c of this.caps) { const p = c.plot, d = Math.hypot(p.x + 3 - pl.p.x, p.z - pl.p.z); if (d > 15 || Math.abs(p.y - pl.p.y) > 3) continue; const q = G.project(p.x + 2.6, p.y + 3.5, p.z); if (q) ui.tag('c:' + c.i, { n: c.owner.nome, cls: c.owner.kind === 'pg' ? 'pg' : c.owner.kind === 'mia' ? 'mia' : 'png', x: q.x, y: q.y, d: d + 3, s: .92, a: clamp((15 - d) / 4) }); }
  }
}
