// Movimento in terza persona: camminare, correre, saltare, planare, nuotare. Lo stesso corpo vale nel Rift e in casa.
import * as T from '../../vendor/three.js';
import { clamp, damp, dampAngle, lerp, wrap, smooth } from '../core/util.js';
import { emit } from '../core/util.js';
import { Avatar } from './avatar.js';
export const MOVE = { walk: 4.9, run: 7.9, swim: 3.5, swimRun: 4.9, jump: 7.8, g: 22, step: .46, r: .33, h: 1.35, glide: 2.7, slope: 1.28 };
export class Player {
  constructor(phys, outfit) { this.phys = phys; this.av = new Avatar(outfit); this.p = new T.Vector3(); this.v = new T.Vector3(); this.yaw = 0; this.ground = true; this.coy = 0; this.buf = 0; this.air = 0; this.vy = 0; this.safe = null; this.safeT = 0; this.noSwim = 0; this.s = {}; }
  teleport(x, y, z, yaw) { this.p.set(x, y ?? this.phys.ground(x, z).y, z); this.v.set(0, 0, 0); this.ground = true; this.swim = false; if (yaw !== undefined) this.yaw = yaw; this.vis = this.p.y; this.sync(); }
  sync() { this.av.group.position.set(this.p.x, this.vis ?? this.p.y, this.p.z); this.av.group.rotation.y = this.yaw; }
  // w: {x,z} direzione voluta nel mondo (0..1), run, jump, hold · env: {level, gravity, speed}
  update(dt, w, env, st = {}) {
    if (w.jump) this.buf = .14; const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n; for (let i = 0; i < n; i++) this.sub(h, w, env);
    const V = this.v, sp = Math.hypot(V.x, V.z); if (sp > .5 && !st.face) this.yaw = dampAngle(this.yaw, Math.atan2(V.x, V.z), 13, dt); if (st.face) this.yaw = dampAngle(this.yaw, Math.atan2(st.face.x - this.p.x, st.face.z - this.p.z), 9, dt);
    this.vis = this.ground || this.swim ? damp(this.vis ?? this.p.y, this.p.y, 22, dt) : this.p.y; if (Math.abs(this.vis - this.p.y) > .6) this.vis = this.p.y; this.sync(); this.speed = sp;
    Object.assign(this.s, { speed: this.blocked ? sp * .3 : sp, ground: this.ground, vy: V.y, swim: this.swim, glide: this.glide, ...st }); this.av.update(dt, this.s);
    const f = this.av.phase, k = Math.floor(f / Math.PI); if (this.ground && !this.swim && sp > 1 && k !== this.stepK) { this.stepK = k; emit('step', { p: this.p, run: sp > 6, s: this.on }); }
    this.safeT -= dt; if (this.ground && !this.swim && !this.on?.dynamic && this.safeT < 0) { this.safe = [this.p.x, this.p.y, this.p.z]; this.safeT = .8; }
    if (this.p.y < -12 || !Number.isFinite(this.p.x + this.p.y + this.p.z)) { const q = this.safe || [5, 10, 58]; this.teleport(...q); emit('respawn'); }
  }
  sub(h, w, env) {
    const P = this.p, V = this.v, ph = this.phys, wasG = this.ground, wasS = this.swim; this.buf -= h; this.noSwim -= h; this.coy = this.ground ? .12 : this.coy - h; const lvl = env.level ?? -99, fl = ph.ground(P.x, P.z, P.y + MOVE.step).y;
    this.swim = this.noSwim <= 0 && lvl - P.y > .70 && lvl - fl > .74; const L = Math.min(1, Math.hypot(w.x, w.z)), top = (this.swim ? (w.run ? MOVE.swimRun : MOVE.swim) : (w.run ? MOVE.run : MOVE.walk)) * (env.speed ?? 1) * L, acc = this.ground || this.swim ? 12 : 4.2, k = 1 - Math.exp(-acc * h), nx = L > .01 ? w.x / L : 0, nz = L > .01 ? w.z / L : 0;
    V.x += (nx * top - V.x) * k; V.z += (nz * top - V.z) * k;
    if (this.swim) { V.y = damp(V.y, clamp((lvl - .74 - P.y) * 5, -4, 4), 9, h); this.ground = false; this.glide = false; this.air = 0; if (this.buf > 0) { this.buf = 0; V.y = 7; this.swim = false; this.noSwim = .45; emit('splash', { p: P, s: .8 }); } }
    else {
      if (this.buf > 0 && this.coy > 0) { this.buf = this.coy = 0; V.y = MOVE.jump; this.ground = false; this.rise = true; this.air = 0; emit('jump', { p: P }); }
      const g = MOVE.g * (env.gravity ?? 1); if (!this.ground) { this.air += h; const cut = this.rise && !w.hold && V.y > 2.6 ? 2.1 : 1; V.y -= g * h * (V.y < 0 ? 1.12 : cut); if (V.y < 0) this.rise = false; this.glide = w.hold && V.y < -.8 && this.air > .22; if (this.glide) V.y = Math.max(V.y, -MOVE.glide); V.y = Math.max(V.y, -26); } else this.glide = false;
    }
    // spostamento orizzontale con pendenze troppo ripide respinte
    const ox = P.x, oz = P.z; let mx = V.x * h, mz = V.z * h; const [gx, gz, sl] = ph.slope(P.x + mx, P.z + mz), th = ph.height(P.x + mx, P.z + mz), onT = th > P.y - .35;
    if (sl > MOVE.slope && onT) { const ux = gx / sl, uz = gz / sl, d = mx * ux + mz * uz; if (d > 0) { mx -= ux * d; mz -= uz * d; const q = V.x * ux + V.z * uz; if (q > 0) { V.x -= ux * q; V.z -= uz * q; } } if (this.ground && !this.on && sl > 1.6) { V.x -= ux * 14 * h; V.z -= uz * 14 * h; } }
    if (ph.height(P.x + mx, P.z + mz) > P.y + .75) { if (ph.height(P.x + mx, P.z) <= P.y + .75) mz = 0; else if (ph.height(P.x, P.z + mz) <= P.y + .75) mx = 0; else mx = mz = 0; } P.x += mx; P.z += mz; if (ph.box) { P.x = clamp(P.x, ph.box[0] + .32, ph.box[1] - .32); P.z = clamp(P.z, ph.box[2] + .32, ph.box[3] - .32); } else { P.x = clamp(P.x, -120, 104); P.z = clamp(P.z, -86, 86); }
    this.blocked = ph.push(P, MOVE.r, MOVE.h, this.ground ? MOVE.step : .30) && Math.hypot(P.x - ox, P.z - oz) < Math.hypot(V.x, V.z) * h * .35;
    const G = ph.ground(P.x, P.z, P.y + MOVE.step + .02); if (this.swim) { P.y += V.y * h; if (P.y < G.y) P.y = G.y; } else if (this.ground) { if (G.y >= P.y - (.42 + Math.hypot(V.x, V.z) * h * 1.6)) { P.y = G.y; V.y = 0; this.on = G.s; } else { this.ground = false; this.air = 0; this.rise = false; } }
    else { P.y += V.y * h; if (V.y <= 0 && P.y <= G.y) { const f = -V.y; P.y = G.y; V.y = 0; this.ground = true; this.on = G.s; this.glide = false; if (f > 3) emit('land', { p: P, f }); } else if (P.y < ph.height(P.x, P.z)) { P.y = ph.height(P.x, P.z); if (V.y < 0) { V.y = 0; this.ground = true; this.on = null; } } if (this.on?.y0 > P.y + .9 && V.y > 0 && P.y + MOVE.h > this.on.y0) V.y = 0; }
    if (this.swim && !wasS) emit('splash', { p: P, s: clamp(-V.y / 9, .35, 1.4) }); if (wasS && !this.swim && this.noSwim <= 0) emit('exitwater', { p: P });
  }
}

export class Rig { // telecamera
  constructor(cam) { this.cam = cam; this.yaw = Math.PI; this.pitch = .30; this.dist = 6.2; this.want = 6.2; this.t = new T.Vector3(); this.free = 1e9; this.idle = 9; this.cur = 6.2; this.shot = null; this.k = 1; this.pos = new T.Vector3(); this.look = new T.Vector3(); this.trauma = 0; this.limits = [2.6, 11]; this.auto = 1; }
  snap(p, yaw) { this.t.set(p.x, p.y + 1.15, p.z); if (yaw !== undefined) this.yaw = yaw; this.cut = 1; }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  forward() { return [Math.sin(this.yaw), Math.cos(this.yaw)]; }
  // Inquadratura guidata: {pos,look} con dissolvenza morbida, usata da dialoghi e scene
  setShot(s, rate = 3.2) { this.shot = s; this.rate = rate; }
  update(dt, pl, look, phys, o = {}) {
    const [lx, ly, z] = look; if (Math.abs(lx) + Math.abs(ly) > 1e-4) this.idle = 0; else this.idle += dt; this.yaw = wrap(this.yaw - lx); this.pitch = clamp(this.pitch + ly, o.pmin ?? -.42, o.pmax ?? 1.25); this.want = clamp(this.want + z, ...this.limits);
    const sp = pl.speed || 0; if (this.auto && !o.fixed && this.idle > 1.1 && sp > 1.5) { const d = wrap(Math.atan2(pl.v.x, pl.v.z) - this.yaw); if (Math.abs(d) < 2.5) this.yaw = wrap(this.yaw + d * (1 - Math.exp(-dt * .95 * smooth(1.5, 7, sp) * (1 - Math.abs(d) / 3.6)))); if (this.idle > 2) this.pitch = damp(this.pitch, .28, .5, dt); }
    const head = pl.swim ? .95 : 1.18, k = this.cut ? 1 : 1 - Math.exp(-14 * dt), ky = this.cut ? 1 : 1 - Math.exp(-(pl.ground ? 9 : 6) * dt), lead = o.fixed ? 0 : .10; this.t.x += (pl.p.x + pl.v.x * lead - this.t.x) * k; this.t.z += (pl.p.z + pl.v.z * lead - this.t.z) * k; this.t.y += ((pl.vis ?? pl.p.y) + head - this.t.y) * ky; if (o.target) this.t.lerp(o.target, 1);
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp; let D = this.want; if (phys && !o.fixed) { const f = phys.ray(this.t.x, this.t.y, this.t.z, dx, dy, dz, D, .28); D = Math.min(D, f); } this.cur = D < this.cur ? damp(this.cur, D, 22, dt) : damp(this.cur, D, 3.2, dt); if (this.cut) this.cur = D;
    this.pos.set(this.t.x + dx * this.cur, this.t.y + dy * this.cur, this.t.z + dz * this.cur); if (o.level !== undefined && this.pos.y < o.level + .35 && this.pos.y > o.level - 2.2) this.pos.y = o.level + .35; this.look.copy(this.t);
    const tk = this.shot ? 1 : 0; this.k2 = this.cut ? tk : damp(this.k2 || 0, tk, this.rate || 3.2, dt); if (this.shot) { this.sp ||= new T.Vector3(); this.sl ||= new T.Vector3(); const s = this.shot.fn ? this.shot.fn(dt) : this.shot, q = this.k2 < .02 || this.shot.hard ? 1 : 1 - Math.exp(-5 * dt); this.sp.lerp(s.pos, q); this.sl.lerp(s.look, q); }
    if (this.k2 > .002) { const e = smooth(0, 1, this.k2); this.pos.lerp(this.sp, e); this.look.lerp(this.sl, e); } this.cut = 0;
    if (this.trauma > 0) { const s = this.trauma ** 2 * .22 * (o.motion ?? 1), t = performance.now() / 1000; this.pos.x += Math.sin(t * 71) * s; this.pos.y += Math.sin(t * 83 + 1) * s; this.trauma = Math.max(0, this.trauma - dt * 1.6); }
    this.cam.position.copy(this.pos); this.cam.lookAt(this.look);
  }
}
