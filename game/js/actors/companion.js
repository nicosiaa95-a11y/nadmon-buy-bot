// Nebula ti segue da sola: cammina, corre, salta fin dove sei, si siede se ti fermi, ti guida quando fiuta, viaggia sulla tua testa in acqua.
import * as T from '../../vendor/three.js';
import { clamp, damp, dampAngle, lerp, emit, wrap } from '../core/util.js';
import { U } from '../core/gfx.js';
import { Nebula } from './nebula.js';
const V = new T.Vector3(), W = new T.Vector3();
export class Companion {
  constructor(phys) { this.n = new Nebula(); this.phys = phys; this.p = new T.Vector3(); this.v = [0, 0]; this.yaw = 0; this.state = 'wait'; this.idle = 0; this.lead = null; this.hop = null; this.petT = 0; this.meowT = 0; this.alive = true; this.lamp = 0; this.fireK = 1; }
  get group() { return this.n.group; }
  place(x, z, y, yaw) { this.p.set(x, y ?? this.phys.ground(x, z).y, z); if (yaw !== undefined) this.yaw = yaw; this.v = [0, 0]; this.hop = null; }
  meow(d = .7) { this.meowT = d; emit('meow'); }
  pet(d = 3) { this.petT = d; }
  jumpTo(x, y, z, dur) { const d = Math.hypot(x - this.p.x, z - this.p.z); this.hop = { a: this.p.clone(), b: new T.Vector3(x, y, z), t: 0, d: dur ?? clamp(d * .09, .34, .8), h: .7 + d * .12 }; this.yaw = Math.atan2(x - this.p.x, z - this.p.z); }
  update(dt, pl, env) {
    const P = this.p, ph = this.phys, lvl = env.level ?? -99; let sp = 0, pose = 'stand', ground = true, vy = 0, extra = {}; this.meowT -= dt; this.petT -= dt;
    const dx = pl.p.x - P.x, dz = pl.p.z - P.z, dist = Math.hypot(dx, dz), dy = pl.p.y - P.y;
    if (this.state === 'fixed') pose = this.pose || 'sit';
    else if (this.petT > 0) { pose = 'pet'; this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt); this.idle = 3; }
    else if (pl.swim || (pl.glide && pl.air > .5) || this.ride) { // sulla testa: Nebula non si bagna
      if (!this.ride) { this.ride = 1; this.rk = 0; this.from = P.clone(); } this.rk = Math.min(1, this.rk + dt * 2.6); const hd = pl.av.bones[3]; hd.updateWorldMatrix(true, false); V.set(0, .42, .02); hd.localToWorld(V); P.lerpVectors(this.from, V, this.rk); P.y += Math.sin(this.rk * Math.PI) * 1.1; this.yaw = pl.yaw; pose = this.rk < 1 ? 'stand' : 'ride'; ground = this.rk >= 1; vy = 2; this.riding = true; if (this.rk >= 1) P.copy(V);
      if (!pl.swim && !(pl.glide && pl.air > .5) && pl.ground) { this.ride = 0; this.riding = false; const a = pl.yaw + 2.4, x = pl.p.x + Math.sin(a) * 1.3, z = pl.p.z + Math.cos(a) * 1.3, g = ph.ground(x, z, pl.p.y + 1); this.jumpTo(x, g.y < pl.p.y - 1.2 || g.y < lvl - .1 ? pl.p.y : g.y, z, .45); }
    } else if (this.hop) { const h = this.hop; h.t += dt / h.d; const k = Math.min(1, h.t); P.lerpVectors(h.a, h.b, k); P.y += Math.sin(k * Math.PI) * h.h; vy = Math.cos(k * Math.PI) * 5; ground = false; sp = 5; if (k >= 1) { this.hop = null; P.copy(h.b); } }
    else {
      let tx, tz, stop = 1.9; const L = this.lead && Math.hypot(this.lead.x - pl.p.x, this.lead.z - pl.p.z) > 2.5 ? this.lead : null;
      if (L) { const a = Math.atan2(L.x - pl.p.x, L.z - pl.p.z), r = Math.min(5.5, Math.hypot(L.x - pl.p.x, L.z - pl.p.z)); tx = pl.p.x + Math.sin(a) * r; tz = pl.p.z + Math.cos(a) * r; stop = .8; } else { const a = pl.yaw + 2.5, m = clamp(pl.speed / 4) * 1.1; tx = pl.p.x + Math.sin(a) * m; tz = pl.p.z + Math.cos(a) * m; }
      const ex = tx - P.x, ez = tz - P.z, e = Math.hypot(ex, ez);
      if (dist > 19 || Math.abs(dy) > 9) { if (pl.ground) { this.puff(); const a = pl.yaw + 2.6, x = pl.p.x + Math.sin(a) * 1.6, z = pl.p.z + Math.cos(a) * 1.6, g = ph.ground(x, z, pl.p.y + 1); this.place(x, z, Math.abs(g.y - pl.p.y) > 1.4 || g.y < lvl ? pl.p.y : g.y, pl.yaw); if (g.y < lvl) this.place(pl.p.x, pl.p.z, pl.p.y); this.puff(); } }
      else if (e > (this.moving ? stop * .55 : stop)) {
        this.moving = true; this.idle = 0; const want = clamp(e * 2.1, 1.6, Math.max(5.6, pl.speed + 1.5, L ? 7.6 : 0)); this.v[0] = damp(this.v[0], ex / e * want, 7, dt); this.v[1] = damp(this.v[1], ez / e * want, 7, dt);
        const q = { x: P.x + this.v[0] * dt, y: P.y, z: P.z + this.v[1] * dt }; ph.push(q, .22, .6, .5); const g = ph.ground(q.x, q.z, P.y + .7), ahead = ph.ground(P.x + ex / e * .8, P.z + ez / e * .8, P.y + 1), bad = g.y < lvl - .08 || g.y - P.y > .55 || P.y - g.y > 1.1 || ahead.y < lvl - .08 || P.y - ahead.y > 1.3 || ph.slope(q.x, q.z)[2] > 1.7 && !g.s, moved = Math.hypot(q.x - P.x, q.z - P.z);
        this.stuck = moved < Math.hypot(this.v[0], this.v[1]) * dt * .4 ? (this.stuck || 0) + dt : 0;
        if ((bad || this.stuck > .35) && pl.ground && !L && dist > 1.1) { const a = pl.yaw + Math.PI, x = pl.p.x + Math.sin(a) * .9, z = pl.p.z + Math.cos(a) * .9, gy = ph.ground(x, z, pl.p.y + .8).y; const ok = gy > lvl && Math.abs(gy - pl.p.y) < 1; this.jumpTo(ok ? x : pl.p.x, ok ? gy : pl.p.y, ok ? z : pl.p.z); this.stuck = 0; }
        else if (bad) { this.v = [0, 0]; if (L) { this.idle = 1; } } else { P.x = q.x; P.z = q.z; P.y = damp(P.y, g.y, 18, dt); }
        sp = Math.hypot(this.v[0], this.v[1]); if (sp > .4) this.yaw = dampAngle(this.yaw, Math.atan2(this.v[0], this.v[1]), 11, dt);
      } else { this.moving = false; this.v[0] = damp(this.v[0], 0, 10, dt); this.v[1] = damp(this.v[1], 0, 10, dt); sp = Math.hypot(this.v[0], this.v[1]); P.y = damp(P.y, ph.ground(P.x, P.z, P.y + .7).y, 14, dt); this.idle += dt; if (L) { this.yaw = dampAngle(this.yaw, Math.atan2(L.x - P.x, L.z - P.z), 5, dt); pose = 'sniff'; } else { pose = this.idle > 34 ? 'sleep' : this.idle > 2.6 ? 'sit' : 'stand'; if (this.idle > 1 && this.idle < 2.2) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 3, dt); } }
    }
    let look = null; if (dist < 6 && pose !== 'sniff' && !this.riding && sp < 1) { const a = wrap(Math.atan2(dx, dz) - this.yaw); if (Math.abs(a) < 1.7) look = [a, clamp(-(pl.p.y + 1 - P.y - .6) / Math.max(1, dist) * .6, -.5, .3)]; } this.n.look = this.gaze || look;
    this.group.position.copy(P); this.group.rotation.y = this.yaw; this.n.vel = this.riding ? [pl.v.x, pl.v.z] : this.v; this.n.update(dt, { speed: ground ? sp : 0, pose, ground, vy, meow: this.meowT > 0, fire: this.fireK, ...extra, ...(this.fx || {}) });
    this.lamp = damp(this.lamp, this.fireK > .1 ? 1 : 0, 2, dt); this.n.flamePos(W); U.uLamp.value.set(W.x, W.y, W.z, this.lamp * (env.lampK ?? 1) * (.92 + .08 * Math.sin(this.n.t * 9)));
  }
  puff() { emit('puff', { x: this.p.x, y: this.p.y + .5, z: this.p.z }); }
}
