// Effetti: una sola riserva di particelle (un disegno) e i fasci di luce che segnano le mete.
import * as T from '../../vendor/three.js';
import { U, GLSL } from '../core/gfx.js';
import { TAU } from '../core/util.js';
const N = 520, C = new T.Color();
// tipi: 0 bagliore · 1 stella · 2 anello · 3 sbuffo (non additivo)
export class Fx {
  constructor(scene) {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; const at = n => { const a = new T.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(T.DynamicDrawUsage); return a; };
    g.setAttribute('iA', this.a = at(4)); g.setAttribute('iB', this.b = at(4)); g.setAttribute('iC', this.c = at(3)); g.instanceCount = 0; this.g = g; this.p = []; this.k = 1;
    const m = this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 iA,iB;attribute vec3 iC;varying vec2 u;varying vec3 c,w;varying vec2 k;void main(){u=uv*2.-1.;c=iB.rgb;k=vec2(iB.a,iC.x);w=iA.xyz;float a=iC.z;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*iA.w;vec4 p;if(iC.y>.5)p=viewMatrix*vec4(iA.xyz+vec3(q.x,.04,q.y),1.);else{p=viewMatrix*vec4(iA.xyz,1.);p.xy+=q;}gl_Position=projectionMatrix*p;}`,
      fragmentShader: GLSL + `varying vec2 u;varying vec3 c,w;varying vec2 k;void main(){float d=length(u),a;if(k.y<.5)a=pow(max(1.-d,0.),2.2);else if(k.y<1.5){vec2 q=abs(u);a=smoothstep(1.,.0,pow(q.x,.5)+pow(q.y,.5))*1.6;}else if(k.y<2.5)a=smoothstep(.14,.0,abs(d-.84));else a=smoothstep(1.,.55,d)*(.75+.25*u.y);a*=k.x;if(a<.004)discard;float n=k.y>2.5?1.:0.;vec3 q=c;if(n>.5)q=fogged(c*(uSky*1.1+uSunC*.35),w);gl_FragColor=vec4(q*a,a*n*.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
  }
  add(o) { if (this.p.length < N) this.p.push({ t: 0, vx: 0, vy: 0, vz: 0, g: 0, d: 0, s0: .2, s1: 0, a: 1, k: 0, f: 0, r: 0, w: 0, life: .7, ...o }); }
  col(c) { C.set(c); return [C.r, C.g, C.b]; }
  // o: n numero, c colori, v velocità, up spinta in alto, r raggio di partenza, g gravità, life, s dimensione, k tipo
  burst(x, y, z, o = {}) { const n = Math.max(1, Math.round((o.n ?? 10) * this.k)), cs = [].concat(o.c ?? 0x6fe9f5).map(c => this.col(c)); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, q = Math.sqrt(1 - e * e), v = (o.v ?? 2.4) * (.5 + Math.random() * .7), r = (o.r ?? .15) * Math.random(); this.add({ x: x + Math.cos(a) * r, y: y + (o.h ?? 0) * Math.random(), z: z + Math.sin(a) * r, vx: Math.cos(a) * q * v, vy: (o.flat ? 0 : e * v) + (o.up ?? 0), vz: Math.sin(a) * q * v, g: o.g ?? 3, d: o.d ?? 1.6, life: (o.life ?? .7) * (.7 + Math.random() * .6), s0: (o.s ?? .3) * (.7 + Math.random() * .6), s1: o.s1 ?? 0, col: cs[i % cs.length], k: o.k ?? (i % 3 ? 0 : 1), a: o.a ?? 1, i: o.i ?? 2, w: (Math.random() - .5) * 5, r: Math.random() * 6 }); } }
  ring(x, y, z, o = {}) { this.add({ x, y, z, s0: o.s0 ?? .3, s1: o.s ?? 4, life: o.life ?? .6, col: this.col(o.c ?? 0x6fe9f5), k: 2, f: o.v ? 0 : 1, a: o.a ?? 1, i: o.i ?? 1.5 }); }
  dust(x, y, z, n = 6, s = .5) { this.burst(x, y + .12, z, { n, c: [0x8f80cc, 0xa99add], v: 1.3, up: .5, g: -.2, d: 2.6, life: .6, s, s1: s * 1.7, k: 3, a: .5, i: 1, r: .25, flat: 1 }); }
  splash(x, y, z, s = 1) { this.burst(x, y, z, { n: 18 * s, c: [0x9ff4ff, 0x55d8ec, 0xe6fbff], v: 2.4 * s, up: 3.4 * s, g: 11, d: .4, life: .8, s: .24, k: 0, r: .4, i: 1.5 }); for (let i = 0; i < 2; i++) this.ring(x, y + .03, z, { s: 3 + 3 * s + i * 1.6, life: .8 + i * .35, c: 0xbdf8ff, a: .8, i: 1 }); }
  update(dt) {
    let n = 0; const P = this.p, A = this.a.array, B = this.b.array, E = this.c.array; for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt / p.life; if (p.t >= 1) { P[i] = P[P.length - 1]; P.pop(); i--; continue; } const e = Math.exp(-p.d * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; const t = p.k === 2 ? 1 - (1 - p.t) ** 3 : p.t, s = p.s0 + (p.s1 - p.s0) * t, a = p.a * (p.k === 2 ? 1 - p.t : p.k === 3 ? (1 - p.t) * Math.min(1, p.t * 8) : 1 - p.t * p.t), q = n * 4; A[q] = p.x; A[q + 1] = p.y; A[q + 2] = p.z; A[q + 3] = p.k < 2 && !p.s1 ? p.s0 * (1 - p.t * .6) : s; B[q] = p.col[0] * p.i; B[q + 1] = p.col[1] * p.i; B[q + 2] = p.col[2] * p.i; B[q + 3] = a; E[n * 3] = p.k; E[n * 3 + 1] = p.f; E[n * 3 + 2] = p.r; n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  clear() { this.p.length = 0; }
}
// Fascio verticale: la meta attuale si vede da lontano
export class Beam {
  constructor(scene, c = 0xffc857) { this.u = { ...U, uC: { value: new T.Color(c) }, uK: { value: 0 } }; const m = this.mesh = new T.Mesh(new T.CylinderGeometry(.7, .7, 60, 20, 1, true), new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u;varying vec3 w,n;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: GLSL + 'varying vec2 u;varying vec3 w,n;uniform vec3 uC;uniform float uK;void main(){float f=pow(abs(dot(normalize(n.xz),normalize(cameraPosition.xz-w.xz))),2.);float L=distance(cameraPosition.xz,w.xz);float a=pow(1.-u.y,3.)*f*uK*smoothstep(3.,12.,L)*(.7+.3*sin(w.y*1.4-uTime*3.));gl_FragColor=vec4(uC*a*.55,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.renderOrder = 6; m.visible = false; scene.add(m); }
  set(p, k, dt) { const u = this.u.uK; u.value += ((p ? k : 0) - u.value) * Math.min(1, dt * 4); if (p) this.mesh.position.set(p.x, p.y + 29.5, p.z); this.mesh.visible = u.value > .01; }
}
