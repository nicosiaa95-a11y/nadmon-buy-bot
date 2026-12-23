// I PNG: corpo, sguardo, saluti, battute secondo l'andamento, etichette. (I PG, cioè i giocatori veri, stanno in net/peers.js)
import { Avatar } from '../actors/avatar.js';
import { PEOPLE } from '../data/people.js';
import { clean } from '../data/wardrobe.js';
import { trend } from '../world/trend.js';
import { clamp, damp, dampAngle, wrap, emit, smooth } from '../core/util.js';
import { G } from '../state.js';
import { ui } from '../ui/ui.js';
export const SEGNO = s => { // chi ha qualcosa di nuovo da dire: stella = storia principale, fumetto = novità
  const p = s.fatti, q = s.side, o = {}; if (s.tappa === 'colonia') o.orione = 'star'; if (s.tappa === 'marea') o.marea = 'star'; if (['stelle'].includes(s.tappa) && !s.stelle.folla && s.salutati >= 5) o.orione = 'star';
  for (const k of ['vega', 'bullone', 'parallasse', 'cometa', 'pixel', 'eco', 'ruggine']) if (!p[k] && s.tappa !== 'inizio' && s.tappa !== 'trova') o[k] = 'chat'; if (q.fili === 'on' && s.semi >= 8) o.vega = 'star'; if (q.zuppa === 'on' && p.n_bacche >= 5) o.cometa = 'star'; if (q.lettura === 'on' && p.n_lettura >= 3) o.parallasse = 'star'; if (q.rottami === 'on' && p.n_rottami >= 4) o.ruggine = 'star'; return o;
};
export class Npcs {
  constructor(W) { this.W = W; this.list = Object.entries(PEOPLE).map(([id, d]) => { const y = d.y ?? W.phys.ground(d.x, d.z).y, av = new Avatar(clean(d.look)); av.group.position.set(d.x, y, d.z); av.group.rotation.y = d.yaw; W.scene.add(av.group); if (!d.solo) W.phys.add({ x: d.x, z: d.z, r: .34, y0: y - 1, y1: y + 1.5, see: 1 }); if (d.emo) av.play(d.emo, 1e9); return { id, ...d, y, av, a: d.yaw, k: 0, seen: 0, bark: 4 + Math.random() * 9, say: '', sayT: 0 }; }); }
  get(id) { return this.list.find(n => n.id === id); }
  update(dt, pl, project) {
    const seg = SEGNO(G.s); for (const n of this.list) {
      const dx = pl.p.x - n.x, dz = pl.p.z - n.z, d = Math.hypot(dx, dz, (pl.p.y - n.y) * .7), on = !n.solo || trend.open[n.solo]; n.on = on; n.k = damp(n.k, on ? 1 : 0, 3, dt); n.av.fade(n.k > .98 ? 1 : n.k); if (d > 95 || n.k < .03) { n.av.group.visible = false; ui.tag('n:' + n.id, null); continue; } n.av.group.visible = true; if (d > 60) { ui.tag('n:' + n.id, null); continue; }
      const talk = this.talking === n.id, want = d < 6.5 || talk ? Math.atan2(dx, dz) : n.a; if (Math.abs(wrap(want - n.a)) < 2.2 || talk) n.av.group.rotation.y = dampAngle(n.av.group.rotation.y, n.a + wrap(want - n.a) * (talk ? 1 : .55), 4, dt); const lk = clamp(wrap(want - n.av.group.rotation.y), -.8, .8); n.av.look = d < 9 ? [lk, clamp((n.y - pl.p.y) * .2, -.3, .3)] : null;
      if (d < 5 && !n.seen && on) { n.seen = 1; if (!n.emo) n.av.play('saluta'); } if (d > 22) n.seen = 0;
      n.av.update(dt, { speed: 0, ground: true, talk: talk && ui.dlg && !ui.dlg.ready }); n.sayT -= dt; if (n.sayT <= 0) n.say = ''; n.bark -= dt; if (d < 9 && n.bark < 0 && on && !talk && !G.cine) { const L = n.batt[trend.phase?.id] || []; n.bark = 16 + Math.random() * 14; if (L.length) { n.last = ((n.last ?? -1) + 1) % L.length; n.say = L[n.last]; n.sayT = 2.6 + n.say.length * .055; emit('voce', { chi: n.nome, voce: n.voce, d }); } }
      const near = d < 24, q = near ? project(n.x, n.y + 1.72, n.z) : null; if (!q) { ui.tag('n:' + n.id, null); continue; } ui.tag('n:' + n.id, { n: n.nome, r: d < 10 ? n.ruolo : '', mark: seg[n.id], say: talk ? '' : n.say, cls: 'png', x: q.x, y: q.y, d, s: clamp(1.12 - d * .02, .72, 1), a: smooth(24, 18, d) * n.k });
    }
  }
}
