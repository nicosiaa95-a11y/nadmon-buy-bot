// Assembla il Rift: scena, collisioni, parti mobili (porta, ponte d'aurora, totem, galleggiante) e aggiornamento per fotogramma.
import * as T from '../../vendor/three.js';
import { U, GLSL, rockTexture, bakeShadow, propMat, propUniforms, inkMat, glassMat, halos } from '../core/gfx.js';
import { Builder, MAT } from '../core/builder.js';
import { clamp, lerp, smooth, damp, TAU, noise } from '../core/util.js';
import { buildTerrain, Physics } from './physics.js';
import { buildStructures, COL } from './structures.js';
import { makeSky, makeLake, makeFalls, makeMotes, SKYF } from './sky.js';
import { GRID, LAKE, DOOR, AURORA_BRIDGE, SPOTS } from './map.js';
import { trend } from './trend.js';

const L = MAT.LIGHT;
export function starShape(s, R = 1, r = .3, n = 4) { for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, q = i % 2 ? r : R; i ? s.lineTo(Math.sin(a) * q, Math.cos(a) * q) : s.moveTo(Math.sin(a) * q, Math.cos(a) * q); } s.closePath(); }
export const mesh = (fn, mat = propMat, ink = true) => { const b = new Builder(); fn(b); const g = b.build(), o = new T.Group(); o.add(new T.Mesh(g, mat)); if (ink) { const k = new T.Mesh(g, inkMat); k.userData.ink = 1; o.add(k); } return o; };

export async function createWorld(gfx, tick = async () => {}) {
  const scene = new T.Scene(); U.uRock.value = rockTexture(); await tick(.15);
  const ter = buildTerrain(); await tick(.35); const phys = new Physics(ter.H), st = buildStructures(scene, phys, ter); await tick(.7);
  const hid = []; scene.traverse(o => { if (o.isMesh && (o.userData.ink || o.material.transparent)) { o.visible = false; hid.push(o); } });
  bakeShadow(gfx.r, scene, new T.Box3(new T.Vector3(-118, 0, -80), new T.Vector3(100, 20, 78))); hid.forEach(o => { o.visible = true; });
  const sky = makeSky(); scene.add(sky); const lake = makeLake(ter.H); scene.add(lake.mesh);
  // cascate laterali: seguono il profilo della parete
  const side = (ang, w) => { const p = []; let y = 1e9; for (let i = 0; i <= 16; i++) { const e = 1.24 - i * .028, x = LAKE.x + Math.cos(ang) * LAKE.rx * e, z = LAKE.z + Math.sin(ang) * LAKE.rz * e; y = Math.min(y, phys.height(x, z)); p.push([x, y + .28, z]); } return { p, w, yaw: -Math.atan2(Math.sin(ang) * LAKE.rz, Math.cos(ang) * LAKE.rx) + Math.PI / 2 }; };
  const falls = makeFalls([{ p: [[6, 26.4, -80], [6, 26.4, -70], [6, 26.4, -58], [6, 26.35, -46], [6, 26.1, -44.6], [6, 24.8, -43.8], [6, 21, -43.2], [6, 14, -42.8], [6, 7, -42.6], [6, 0, -42.5]], w: 4.6 }, side(-.86, 4.4), side(-2.25, 3.6), side(-.22, 3)]); scene.add(falls);
  const motes = makeMotes(Math.round(420 * gfx.q.parts)); scene.add(motes);

  // --- porta sommersa ---------------------------------------------------------------------------
  const door = new T.Group(); door.position.set(DOOR.x + .42, DOOR.y, DOOR.z); door.rotation.y = Math.PI / 2; scene.add(door); const R = DOOR.r;
  door.add(mesh(b => { b.tor(R - .12, .3, { c: COL.goldL, mat: 1, seg: 40 }); b.tor(R - .62, .26, { c: COL.navy, seg: 40, sz: .8 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.shape(s => starShape(s, .2, .07), .05, { x: Math.sin(a) * (R - .62), y: Math.cos(a) * (R - .62), z: .2, c: COL.goldL, mat: L, glow: .55, ol: false }); } }));
  const half = s => mesh(b => { b.shape(q => { q.absarc(0, 0, R - .75, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, false); q.closePath(); }, .35, { z: -.35, c: COL.stoneL, cs: 20 }); });
  const dl = half(-1), dr = half(1); door.add(dl, dr); const voidM = mesh(b => b.cyl(R - .7, R - .7, .05, { rx: Math.PI / 2, z: -.55, c: 0xffb765, mat: L, glow: 1.2, seg: 30 }), propMat, false); voidM.visible = false; door.add(voidM);
  // tre stelle e una luna, come nell'illustrazione della porta
  const keyPos = { acqua: [-1.45, .72, .62], aurora: [0, 1.12, 1.05], folla: [1.45, .58, .62], luna: [0, -.55, .8] }, keys = {};
  for (const k in keyPos) { const [x, y, s] = keyPos[k], un = propUniforms(), g = mesh(b => k === 'luna' ? b.shape(q => { q.absarc(0, 0, .62, Math.PI * .08, Math.PI * .92, false); q.absarc(0, -.16, .56, Math.PI * .86, Math.PI * .14, true); }, .08, { c: 0xffffff, mat: L, glow: 1, ol: false, cs: 14 }) : b.shape(q => { q.moveTo(0, s); q.lineTo(s * .17, s * .17); q.lineTo(s * .6, 0); q.lineTo(s * .17, -s * .17); q.lineTo(0, -s); q.lineTo(-s * .17, -s * .17); q.lineTo(-s * .6, 0); q.lineTo(-s * .17, s * .17); }, .08, { c: 0xffffff, mat: L, glow: 1, ol: false }), new T.ShaderMaterial({ uniforms: { ...un, uK: { value: .1 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: GLSL + 'varying vec3 w;uniform float uK;void main(){vec3 c=mix(vec3(.05,.11,.22),vec3(.28,1.9,2.1),uK)*(.85+.15*sin(uTime*2.));gl_FragColor=vec4(fogged(c,w),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), false); g.position.set(x, y, .02); door.add(g); keys[k] = g.children[0].material.uniforms.uK; }
  const doorGlow = halos([{ x: DOOR.x + 1.4, y: DOOR.y + .6, z: DOOR.z, s: 8, c: 0x18cfe0 }]); scene.add(doorGlow);

  // --- ponte d'aurora --------------------------------------------------------------------------------
  const A = AURORA_BRIDGE, yaw = Math.atan2(A.b[0] - A.a[0], A.b[2] - A.a[2]), steps = [], abM = new T.ShaderMaterial({ uniforms: { ...U, uK: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec3 p,w;varying vec2 u;uniform float uTime;void main(){p=position;u=uv;vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: GLSL + 'varying vec3 p,w;varying vec2 u;uniform float uK;void main(){float e=max(smoothstep(.40,.5,abs(p.x)),smoothstep(.40,.5,abs(p.z)));float r=.5+.5*sin(w.y*2.2-uTime*2.+p.x*6.);vec3 c=mix(vec3(.06,1.2,1.35),vec3(1.05,.14,1.6),smoothstep(26.,41.,w.y))*(.45+e*1.3+r*.25);gl_FragColor=vec4(fogged(c,w),uK*(.42+e*.5));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const ab = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), abM, A.n), m4 = new T.Matrix4(), q4 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), d = Math.hypot(A.b[0] - A.a[0], A.b[2] - A.a[2]) / A.n;
  for (let i = 0; i < A.n; i++) { const t = (i + .5) / A.n, x = lerp(A.a[0], A.b[0], t), y = lerp(A.a[1], A.b[1], (i + 1) / A.n), z = lerp(A.a[2], A.b[2], t); ab.setMatrixAt(i, m4.compose(new T.Vector3(x, y - .08, z), q4, new T.Vector3(3, .16, d * .9))); steps.push(phys.add({ x, z, hx: 1.5, hz: d / 2, yaw, y0: y - .3, y1: y, dynamic: 1, off: 1, pass: 1, see: 1 })); }
  ab.frustumCulled = false; ab.renderOrder = 4; scene.add(ab);

  // --- totem: il Rift in miniatura (acqua, aurora, esploratori, pianeta) ---------------------------------
  const tot = new T.Group(); tot.position.set(-44, 15.85, 10); scene.add(tot);
  const tw = new T.Mesh(new T.CylinderGeometry(1.18, 1.18, 1, 28), new T.ShaderMaterial({ uniforms: { ...U, uK: { value: .3 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 p,w,n;uniform float uK,uTime;void main(){p=position;vec3 q=position;q.y=(q.y+.5)*max(uK,.02)*3.5;if(position.y>0.)q.y+=sin(uTime*2.+q.x*3.)*.04+cos(uTime*1.7+q.z*3.)*.04;vec4 a=modelMatrix*vec4(q,1.);w=a.xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*a;}', fragmentShader: GLSL + 'varying vec3 p,w,n;uniform float uK;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(1.-abs(dot(normalize(n),v)),2.);float t=smoothstep(.38,.5,p.y);float b=smoothstep(.93,1.,sin(w.y*9.-uTime*2.+sin(w.x*7.)*.8));gl_FragColor=vec4(vec3(.03,.62,.72)*(.55+f*1.5)+vec3(.3,1.2,1.2)*(t*.7+b*.25),.72);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); tot.add(tw);
  const tg = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 3.65, 28, 1, true), glassMat); { const b = new Builder(); b.add(Object.assign(tg.geometry, {}), { mat: MAT.GLASS, c: 0x9fd8ff, ol: false }); tg.geometry = b.build(); } tg.position.y = 1.82; tg.renderOrder = 7; tot.add(tg);
  const tp = mesh(b => b.sph(.42, { c: 0x9a5bff, mat: L, glow: 1.1, seg: 16 }), propMat, false); tp.position.y = 4.9; tot.add(tp); const tr = mesh(b => b.tor(.72, .035, { rx: 1.2, c: COL.lilac, mat: L, glow: 1.4, seg: 30 }), propMat, false); tp.add(tr);
  const ta = new T.Mesh(new T.CylinderGeometry(1.75, 1.45, 1.5, 40, 1, true), new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uTime,uAurora;void main(){float r=.5+.5*sin(u.x*75.4+sin(uTime*.6+u.x*18.8)*2.);float a=smoothstep(0.,.08,u.y)*pow(1.-u.y,1.6)*(.35+.65*r)*uAurora;gl_FragColor=vec4(mix(vec3(.05,1.3,1.4),vec3(1.2,.15,1.6),u.y*1.6)*a*1.3,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); ta.position.y = 4.8; tot.add(ta);
  const tl = new T.InstancedMesh(new T.OctahedronGeometry(.075), new T.MeshBasicMaterial({ color: 0xffc04a }), 30); tl.frustumCulled = false; tot.add(tl);

  // --- idrometro: galleggiante ------------------------------------------------------------------------------
  const [hx, hz, hy] = st.hydro, flo = mesh(b => { b.tor(.52, .17, { rx: Math.PI / 2, c: 0xffb04a, seg: 18 }); b.tor(.52, .06, { y: .2, rx: Math.PI / 2, c: COL.white, seg: 18 }); }); flo.position.set(hx, 1, hz); flo.rotation.y = hy; scene.add(flo);

  const W = { scene, phys, ter, st, sky, lake, falls, motes, door, keys, ab, tot, doorOpen: 0, doorTarget: 0, doorSet: {}, wave: null, floorY: (x, z, y) => phys.ground(x, z, y) };
  W.startWave = (x, z, speed = 26) => { U.uWave.value.set(x, z, 0, 1); W.wave = { speed }; };
  W.setLit = lit => { U.uWave.value.set(lit ? 0 : 5, lit ? 0 : 61, lit ? 900 : 0, 0); W.wave = null; };
  const ax = new T.Vector3(.66, .40, -.62).normalize();
  let nx = 1e9, nz = 1e9;
  W.update = (dt, t) => {
    const cp = gfx.cam.position; if (Math.hypot(cp.x - nx, cp.z - nz) > 7) { nx = cp.x; nz = cp.z; st.nearUpdate(cp); }
    const v = trend.view; U.uTime.value = t; U.uWater.value = v.level; U.uAurora.value = v.aurora; U.uLitWin.value = clamp(.12 + v.holders / 30); U.uPlanet.value.set(ax.x, ax.y, ax.z, .115 * v.planet); lake.mesh.position.y = v.level; lake.mesh.visible = v.level > .2;
    flo.position.y = Math.max(v.level + .06 * Math.sin(t * 1.4), phys.height(hx, hz) + .1);
    const on = trend.open.aurora ? 1 : 0, k = abM.uniforms.uK; k.value = damp(k.value, on, 1.4, dt); ab.visible = k.value > .01; for (const s of steps) s.off = k.value < .45;
    tw.material.uniforms.uK.value = .06 + .92 * v.water; tp.scale.setScalar(.55 * v.planet); tp.position.y = 5 + .08 * Math.sin(t * 1.1); tp.rotation.y = t * .4; { const n = Math.min(30, v.holders); for (let i = 0; i < 30; i++) { const a = i * 2.4 + t * (.18 + (i % 3) * .06), r = i < n ? 1.75 + (i % 4) * .13 : 0; tl.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * r, .9 + (i % 7) * .42 + .07 * Math.sin(t * 2 + i), Math.sin(a) * r)); } tl.instanceMatrix.needsUpdate = true; }
    if (W.wave) { const w = U.uWave.value; w.z += W.wave.speed * dt; W.wave.speed += 9 * dt; w.w = Math.max(0, 1 - w.z / 210); if (w.z > 230) W.setLit(true); }
    for (const q in keys) keys[q].value = damp(keys[q].value, W.doorSet[q] ? 1 : .1, 3, dt); doorGlow.material.uniforms.uK.value = .25 + .75 * Object.values(W.doorSet).filter(Boolean).length / 4;
    W.doorOpen = damp(W.doorOpen, W.doorTarget, 1.1, dt); const o = smooth(0, 1, W.doorOpen); dl.position.x = -o * (R + .2); dr.position.x = o * (R + .2); dl.position.z = dr.position.z = -o * .5; voidM.visible = o > .02;
    for (const q in keyPos) { const g = door.children[4 + Object.keys(keyPos).indexOf(q)]; g.visible = o < .9; g.position.z = .02 + o * 1.2; g.scale.setScalar(1 - o); }
    motes.material.uniforms.uC.value.copy(gfx.cam.position); motes.material.uniforms.uPx.value = gfx.h * (gfx.q.post ? gfx.d * gfx.scale : gfx.r.getPixelRatio()) / 700;
  };
  await tick(.8); return W;
}
