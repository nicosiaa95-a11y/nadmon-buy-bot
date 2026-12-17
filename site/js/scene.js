// JAR Protocol — scena 3D del jar (Three.js)
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const C = {
  void: 0x05041a,
  cyan: new THREE.Color("#2ee6e6"),
  violet: new THREE.Color("#9b5cff"),
  magenta: new THREE.Color("#e040fb"),
  blue: new THREE.Color("#5a7bff"),
  mint: new THREE.Color("#39f0c8"),
};

export function createJarScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.void);
  scene.fog = new THREE.FogExp2(C.void, 0.018);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.02).texture;
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0.35, 10);

  // ---------- Luci ----------
  scene.add(new THREE.AmbientLight(0x6a5cff, 0.25));
  const keyL = new THREE.PointLight(C.violet, 40, 20); keyL.position.set(-3, 3, 4); scene.add(keyL);
  const rimL = new THREE.PointLight(C.cyan, 35, 20); rimL.position.set(4, -1, 2); scene.add(rimL);
  const innerL = new THREE.PointLight(C.violet, 2.2, 2.4); innerL.position.set(0, -0.3, 0);

  // ---------- Cielo stellato ----------
  const starCount = small ? 900 : 2200;
  const sp = new Float32Array(starCount * 3), sc = new Float32Array(starCount * 3);
  const palette = [new THREE.Color("#ffffff"), C.cyan, new THREE.Color("#c8b8ff"), C.magenta];
  for (let i = 0; i < starCount; i++) {
    const r = 18 + Math.random() * 45, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    sp.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 4], i * 3);
    const col = palette[Math.random() < 0.75 ? 0 : 1 + Math.floor(Math.random() * 3)];
    sc.set([col.r, col.g, col.b], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
  scene.add(stars);

  // ---------- Mondo: pianeta, nebulose, pavimento neon ----------
  const world = new THREE.Group(); scene.add(world);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(7, 64, 48), new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(-0.6, 0.5, 0.6).normalize() } },
    vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uLight; varying vec3 vN; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float d = max(dot(vN, uLight), 0.0);
        float bands = n(vec3(vP.y*0.9, vP.x*0.15, vP.z*0.15)) * 0.6 + n(vP*0.8) * 0.4;
        vec3 base = mix(vec3(0.10,0.04,0.30), vec3(0.45,0.25,0.95), bands);
        vec3 col = base * (0.08 + d*0.9);
        float rimF = pow(1.0 - max(dot(vN, vec3(0,0,1)), 0.0), 3.0);
        col += vec3(0.55,0.35,1.0) * rimF * (0.15 + d) * 0.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  planet.position.set(31, 17, -75);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(7.9, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vN; void main(){ float f = pow(0.72 - dot(vN, vec3(0,0,1.0)), 3.0); gl_FragColor = vec4(vec3(0.55,0.35,1.0)*f*1.1, f); }`,
  }));
  atmo.position.copy(planet.position);
  world.add(planet, atmo);

  const nebulaTex = makeNebulaTexture();
  const nebulae = [
    [-16, 4, -40, 34, "#7b3cff", 0.55], [10, -2, -46, 40, "#e040fb", 0.32], [-4, 10, -50, 44, "#2ee6e6", 0.18], [20, 12, -55, 30, "#5a7bff", 0.35],
  ].map(([x, y, z, s, col, o], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.7), new THREE.MeshBasicMaterial({ map: nebulaTex, color: new THREE.Color(col), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z); m.rotation.z = i * 1.3; world.add(m); return m;
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uFog: { value: new THREE.Color(C.void) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uT; varying vec3 vW;
      float line(float x, float w){ float d = abs(fract(x) - 0.5); return smoothstep(w, 0.0, 0.5 - d) ; }
      void main(){
        vec2 p = vW.xz * 0.5; p.y += uT * 0.15;
        float g = max(line(p.x, 0.018), line(p.y, 0.018));
        float dist = length(vW.xz - vec2(0.0, 0.0));
        float fade = exp(-dist * 0.09);
        vec3 c = mix(vec3(0.18,0.9,0.9), vec3(0.6,0.35,1.0), smoothstep(2.0, 18.0, dist));
        float a = g * fade * 0.32 + exp(-dist*0.25)*0.1;
        gl_FragColor = vec4(c * a * 1.4, a);
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  world.add(floor);

  // ---------- Il jar ----------
  const jar = new THREE.Group();
  scene.add(jar);
  jar.add(innerL);

  const profile = [
    [0.0, -1.12], [0.86, -1.12], [0.98, -1.06], [1.04, -0.92], [1.06, -0.7],
    [1.06, 0.62], [1.02, 0.82], [0.92, 0.96], [0.82, 1.04], [0.8, 1.12],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bodyGeo = new THREE.LatheGeometry(profile, 96);

  // Interno scuro (come la mascotte): dà profondità e fa risaltare monete ed etichetta
  const innerVol = new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ color: 0x10053a, transparent: true, opacity: 0.86, side: THREE.BackSide, depthWrite: false }));
  innerVol.scale.setScalar(0.985); innerVol.renderOrder = 0; jar.add(innerVol);
  // Vetro: riflessi d'ambiente, clearcoat, leggermente viola
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#8f74ff"), metalness: 0, roughness: 0.04,
    transparent: true, opacity: 0.14, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55, specularIntensity: 0.8, ior: 1.5,
  });
  const body = new THREE.Mesh(bodyGeo, glass);
  body.renderOrder = 3;
  jar.add(body);
  // Riflessi verticali sul vetro (il trucco dei render di prodotto)
  const streakTex = makeStreakTexture();
  [[-0.62, 0.3, 0.55], [0.5, 0.1, 0.3]].forEach(([th, w, o]) => {
    const st = new THREE.Mesh(
      new THREE.CylinderGeometry(1.07, 1.07, 1.55, 24, 1, true, th, w),
      new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    st.position.y = -0.02; st.renderOrder = 5; st.userData.streak = true;
    jar.add(st);
  });

  // Bordo neon (fresnel) attorno al vetro
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: C.cyan.clone() }, uB: { value: C.magenta.clone() }, uI: { value: 1.6 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 wp = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-wp.xyz); vY = position.y; gl_Position = projectionMatrix*wp; }`,
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uI; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 4.0); vec3 c = mix(uA, uB, smoothstep(-1.1, 1.1, vY)); gl_FragColor = vec4(c * f * uI, f); }`,
  });
  const rim = new THREE.Mesh(bodyGeo, rimMat);
  rim.scale.setScalar(1.012); rim.renderOrder = 4;
  jar.add(rim);

  // Etichetta: occhi e logo sul vetro
  const labelTex = makeLabelTexture();
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(1.075, 1.075, 1.3, 64, 1, true, -0.9, 1.8),
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.05, 1.05, 1.1), side: THREE.FrontSide })
  );
  label.position.y = 0.12;
  jar.add(label);

  // Collo e coperchio metallico
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfd3ff, metalness: 1, roughness: 0.22, envMapIntensity: 1.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1640, metalness: 0.9, roughness: 0.35 });
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.035, 16, 96), metal);
  neck.rotation.x = Math.PI / 2; neck.position.y = 1.1; jar.add(neck);
  const neck2 = neck.clone(); neck2.position.y = 1.17; jar.add(neck2);

  const lid = new THREE.Group();
  lid.position.y = 1.36;
  const lidSide = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.3, 96, 1, true), metal);
  const lidTop = new THREE.Mesh(new THREE.CircleGeometry(0.93, 96), darkMetal);
  lidTop.rotation.x = -Math.PI / 2; lidTop.position.y = 0.15;
  const lidLip = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.03, 12, 96), metal);
  lidLip.rotation.x = Math.PI / 2; lidLip.position.y = 0.15;
  const lidGlow = new THREE.Mesh(new THREE.TorusGeometry(0.935, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.2), toneMapped: false }));
  lidGlow.rotation.x = Math.PI / 2; lidGlow.position.y = -0.12;
  lid.add(lidSide, lidTop, lidLip, lidGlow);
  // Logo Solana sul coperchio: tre barre inclinate
  [[C.cyan, 0.2], [C.violet, 0], [C.magenta, -0.2]].forEach(([col, z]) => {
    const s = new THREE.Shape();
    s.moveTo(-0.38, -0.05); s.lineTo(0.3, -0.05); s.lineTo(0.38, 0.05); s.lineTo(-0.3, 0.05); s.closePath();
    const bar = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), toneMapped: false }));
    bar.rotation.x = -Math.PI / 2; bar.position.set(0, 0.155, z);
    lid.add(bar);
  });
  jar.add(lid);

  // Anelli di blocco (modulo Lock)
  const lockMat = new THREE.MeshBasicMaterial({ color: C.cyan.clone().multiplyScalar(2.4), toneMapped: false, transparent: true, opacity: 1 });
  const lockRings = [-0.45, 0.15, 0.7].map((y) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.022, 10, 120), lockMat);
    r.rotation.x = Math.PI / 2; r.position.y = y; r.scale.setScalar(0.001);
    jar.add(r); return r;
  });

  // Piattaforma neon
  const pad = new THREE.Group(); pad.position.y = -1.32; jar.add(pad);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.02, 8, 160), new THREE.MeshBasicMaterial({ color: C.cyan.clone().multiplyScalar(2.6), toneMapped: false }));
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.008, 8, 160), new THREE.MeshBasicMaterial({ color: C.magenta.clone().multiplyScalar(2.2), toneMapped: false }));
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.005, 8, 160), new THREE.MeshBasicMaterial({ color: C.violet.clone().multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0.6 }));
  [ringA, ringB, ringC].forEach((r) => { r.rotation.x = Math.PI / 2; pad.add(r); });
  const padDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.MeshBasicMaterial({ map: makeRadialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  padDisc.rotation.x = -Math.PI / 2; padDisc.position.y = -0.01; pad.add(padDisc);
  // Fascio di luce sotto il jar
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.55, 3.2, 64, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uC: { value: C.cyan.clone() } },
    vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uC; varying float vY; void main(){ float a = pow(1.0 - smoothstep(-1.6, 1.6, vY), 3.0) * 0.12; gl_FragColor = vec4(uC*a, a); }`,
  }));
  beam.position.y = 1.6; pad.add(beam);

  // ---------- Monete ----------
  const coinCount = small ? 44 : 72;
  const coinTex = makeCoinTexture();
  const coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.055, 48);
  const coinMats = [
    new THREE.MeshStandardMaterial({ color: 0xb9c2ff, metalness: 1, roughness: 0.18, emissive: C.cyan, emissiveIntensity: 0.55 }),
    new THREE.MeshStandardMaterial({ map: coinTex, metalness: 0.75, roughness: 0.22, emissive: 0xffffff, emissiveMap: coinTex, emissiveIntensity: 0.38 }),
    new THREE.MeshStandardMaterial({ map: coinTex, metalness: 0.75, roughness: 0.22, emissive: 0xffffff, emissiveMap: coinTex, emissiveIntensity: 0.38 }),
  ];
  const coins = new THREE.InstancedMesh(coinGeo, coinMats, coinCount);
  coins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  jar.add(coins);

  const coinData = [];
  for (let i = 0; i < coinCount; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 0.72;
    const home = new THREE.Vector3(Math.cos(a) * rr, -0.95 + Math.pow(Math.random(), 1.6) * 1.25, Math.sin(a) * rr);
    coinData.push({
      home, pos: home.clone(), rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      spin: new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2),
      phase: Math.random(), speed: 0.6 + Math.random() * 0.8, scale: 1, lane: Math.random(),
    });
  }
  const dummy = new THREE.Object3D();
  const tmp = new THREE.Vector3();

  // ---------- Scintille (modulo Burn) ----------
  const sparkCount = small ? 160 : 320;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkLife = new Float32Array(sparkCount).map(() => Math.random());
  const sparkSeed = Array.from({ length: sparkCount }, () => [Math.random() * Math.PI * 2, Math.random() * 0.8, 0.5 + Math.random()]);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ color: new THREE.Color(2.4, 0.6, 1.8), size: 0.06, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  jar.add(sparks);

  // ---------- Post-processing ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.38, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- Stati ----------
  const MODES = {
    hero:      { coins: "idle",   rim: [C.cyan, C.magenta], lock: 0, burn: 0, glow: 1.6 },
    lock:      { coins: "still",  rim: [C.cyan, C.cyan],    lock: 1, burn: 0, glow: 2.0 },
    reward:    { coins: "reward", rim: [C.mint, C.cyan],    lock: 0, burn: 0, glow: 1.8 },
    burn:      { coins: "burn",   rim: [C.magenta, new THREE.Color("#ff5fa8")], lock: 0, burn: 1, glow: 2.1 },
    liquidity: { coins: "flow",   rim: [C.blue, C.violet],  lock: 0, burn: 0, glow: 1.8 },
    rest:      { coins: "idle",   rim: [C.violet, C.magenta], lock: 0, burn: 0, glow: 1.2 },
    launch:    { coins: "idle",   rim: [C.cyan, C.magenta], lock: 0, burn: 0, glow: 1.6 },
  };
  let mode = MODES.hero, modeName = "hero";
  const place = { x: 0, y: 0, z: 0, s: 1, dim: 1 };
  const placeTarget = { ...place };
  let burstT = -1;

  function layoutFor(name) {
    const w = window.innerWidth, mobile = w < 860;
    if (mobile) {
      const map = { hero: [0, 1.35, 0, 0.62, 1], rest: [6, 1.4, -6, 0.75, 0.25], launch: [6, 1.4, -6, 0.75, 0.25] };
      const v = map[name] || [0, 1.25, 0, 0.6, 1];
      return { x: v[0], y: v[1], z: v[2], s: v[3], dim: v[4] };
    }
    const side = Math.min(2.6, (w / window.innerHeight) * 1.25);
    const map = {
      hero: [side, -0.1, 0, 1, 1],
      lock: [side, -0.05, 0, 1.02, 1], reward: [side, -0.05, 0, 1.02, 1], burn: [side, -0.05, 0, 1.02, 1], liquidity: [side, -0.05, 0, 1.02, 1],
      rest: [side * 5, 0.2, -7, 1, 0.3],
      launch: [side * 5, -0.2, -7, 1, 0.3],
    };
    const v = map[name] || map.hero;
    return { x: v[0], y: v[1], z: v[2], s: v[3], dim: v[4] };
  }

  function setMode(name) {
    if (!MODES[name]) return;
    modeName = name; mode = MODES[name];
    Object.assign(placeTarget, layoutFor(name));
    if (reduced) Object.assign(place, placeTarget);
  }
  setMode("hero");
  Object.assign(place, placeTarget);
  place.y -= 3; place.s = 0.6; // entrata dal basso all'avvio

  // ---------- Interazione ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false); composer.setSize(w, h);
    Object.assign(placeTarget, layoutFor(modeName));
  }
  window.addEventListener("resize", resize);

  // ---------- Loop ----------
  const timer = new THREE.Timer();
  let running = true, t = 0, lockAmt = 0, burnAmt = 0;
  const rimA = C.cyan.clone(), rimB = C.magenta.clone();

  function frame(time) {
    if (!running) return;
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.05);
    const speed = reduced ? 0 : 1;
    t += dt * speed;
    const k = (r) => 1 - Math.exp(-dt * r);

    for (const key of ["x", "y", "z", "s", "dim"]) place[key] += (placeTarget[key] - place[key]) * k(reduced ? 60 : 2.6);
    jar.position.set(place.x, place.y + Math.sin(t * 1.1) * 0.06, place.z);
    jar.scale.setScalar(place.s);

    mouse.x += (mouse.tx - mouse.x) * k(3); mouse.y += (mouse.ty - mouse.y) * k(3);
    jar.rotation.y = t * 0.18 + mouse.x * 0.45 - 0.35;
    jar.rotation.x = mouse.y * 0.12;
    label.rotation.y = -jar.rotation.y; // l'etichetta guarda sempre verso chi visita
    stars.rotation.y = t * 0.008 + mouse.x * 0.03;
    stars.rotation.x = mouse.y * 0.02;

    rimA.lerp(mode.rim[0], k(3)); rimB.lerp(mode.rim[1], k(3));
    rimMat.uniforms.uA.value.copy(rimA); rimMat.uniforms.uB.value.copy(rimB);
    rimMat.uniforms.uI.value += (mode.glow * place.dim - rimMat.uniforms.uI.value) * k(3);
    innerL.color.copy(rimB);
    bloom.strength = 0.3 + 0.45 * place.dim;
    renderer.toneMappingExposure = 0.45 + 0.6 * place.dim;

    lockAmt += (mode.lock - lockAmt) * k(4);
    lockRings.forEach((r, i) => { const s = 0.001 + lockAmt * (1 + Math.sin(t * 2 + i) * 0.01); r.scale.setScalar(s); r.rotation.z = t * (i % 2 ? -0.6 : 0.6); });
    lid.position.y = 1.36 - lockAmt * 0.03;
    lidGlow.material.color.setRGB(0.4 + lockAmt * 1.6, 2.2, 2.2);

    burnAmt += (mode.burn - burnAmt) * k(3);
    sparkMat.opacity = burnAmt;
    if (burnAmt > 0.01) {
      for (let i = 0; i < sparkCount; i++) {
        sparkLife[i] += dt * 0.5 * sparkSeed[i][2];
        if (sparkLife[i] > 1) sparkLife[i] = 0;
        const L = sparkLife[i], a = sparkSeed[i][0] + L * 3, r = sparkSeed[i][1] * (1 + L);
        sparkPos.set([Math.cos(a) * r, 1.5 + L * 2.4, Math.sin(a) * r], i * 3);
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }
    ringA.rotation.z = t * 0.3; ringB.rotation.z = -t * 0.2;
    floor.position.set(place.x, place.y - 1.33 * place.s, place.z);
    floor.material.uniforms.uT.value = t;
    planet.rotation.y = t * 0.02;
    nebulae.forEach((m, i) => { m.rotation.z += dt * 0.004 * (i % 2 ? 1 : -1); });
    world.position.x = -mouse.x * 0.6; world.position.y = mouse.y * 0.3;

    // Monete
    const cm = mode.coins;
    const burst = burstT >= 0 ? Math.min(1, (performance.now() - burstT) / 2600) : -1;
    for (let i = 0; i < coinCount; i++) {
      const d = coinData[i];
      let target = tmp, sc = 1;
      if (burst >= 0 && burst < 1) {
        const p = (burst + d.lane * 0.25) % 1;
        const a = d.phase * Math.PI * 2 + p * 6;
        target.set(Math.cos(a) * (0.3 + p * 2.8), 1 + p * 6, Math.sin(a) * (0.3 + p * 2.8));
        sc = 1 - p * 0.6;
      } else if (cm === "idle") {
        target.copy(d.home); target.y += Math.sin(t * d.speed + d.phase * 6) * 0.08;
      } else if (cm === "still") {
        target.copy(d.home); target.y = d.home.y * 0.85 - 0.12;
      } else if (cm === "reward") {
        const p = (t * 0.18 * d.speed + d.phase) % 1;
        const a = d.phase * Math.PI * 2 + p * 4;
        const r = 0.2 + p * 3.6;
        target.set(Math.cos(a) * r, 0.9 + Math.sin(p * Math.PI) * 1.2 - p * 0.8, Math.sin(a) * r);
        sc = p < 0.08 ? p / 0.08 : 1 - Math.max(0, p - 0.8) * 5;
      } else if (cm === "burn") {
        const p = (t * 0.22 * d.speed + d.phase) % 1;
        const a = d.phase * 20 + p * 2;
        target.set(Math.cos(a) * 0.45 * (1 - p), -0.6 + p * 3.8, Math.sin(a) * 0.45 * (1 - p));
        sc = Math.max(0, 1 - Math.pow(p, 1.4) * 1.2);
      } else if (cm === "flow") {
        const a = t * 0.5 * (0.8 + d.lane * 0.4) + d.phase * Math.PI * 2;
        const r = 1.8 + d.lane * 0.7;
        target.set(Math.cos(a) * r, -0.6 + Math.sin(a * 2 + d.lane * 6) * 0.35 + d.lane * 0.4, Math.sin(a) * r);
      }
      d.pos.lerp(target, k(reduced ? 60 : 3.2));
      d.scale += (sc - d.scale) * k(6);
      d.rot.x += d.spin.x * dt * speed; d.rot.y += d.spin.y * dt * speed; d.rot.z += d.spin.z * dt * speed * 0.3;
      dummy.position.copy(d.pos); dummy.rotation.copy(d.rot); dummy.scale.setScalar(Math.max(0.001, d.scale));
      dummy.updateMatrix(); coins.setMatrixAt(i, dummy.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
    if (burst >= 1) burstT = -1;

    composer.render(dt);
  }

  renderer.setAnimationLoop(frame);
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) timer.reset?.();
  });

  return {
    setMode,
    burst() { burstT = performance.now(); },
    renderOnce: frame,
  };
}

// ---------- Texture disegnate a mano ----------
function makeLabelTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 740;
  const g = c.getContext("2d");
  g.translate(c.width / 2, 0);
  // Occhi arrabbiati
  g.shadowColor = "#b9a6ff"; g.shadowBlur = 40; g.fillStyle = "#ffffff";
  [[-1, -150], [1, 150]].forEach(([s, x]) => {
    g.beginPath();
    g.moveTo(x - 95 * s, 150); g.lineTo(x + 95 * s, 205); g.quadraticCurveTo(x + 80 * s, 300, x, 300); g.quadraticCurveTo(x - 90 * s, 290, x - 95 * s, 150);
    g.closePath(); g.fill();
  });
  // Scritta
  g.shadowColor = "#9b5cff"; g.shadowBlur = 30;
  g.font = "italic 900 210px Unbounded, 'Arial Black', sans-serif";
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = "#ffffff"; g.fillText("JAR", 0, 560);
  g.shadowBlur = 0;
  g.font = "700 50px Manrope, Arial, sans-serif";
  g.letterSpacing = "18px";
  g.fillStyle = "#ffffff"; g.fillText("PROTOCOL", 10, 640);
  const grad = g.createLinearGradient(-330, 0, 330, 0);
  grad.addColorStop(0, "#2ee6e6"); grad.addColorStop(1, "#e040fb");
  g.fillStyle = grad; g.fillRect(-330, 622, 70, 8); g.fillRect(260, 622, 70, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function makeCoinTexture() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), m = S / 2;
  const bg = g.createRadialGradient(m * 0.8, m * 0.7, 10, m, m, m);
  bg.addColorStop(0, "#4b33b8"); bg.addColorStop(0.6, "#22126b"); bg.addColorStop(1, "#0e0636");
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // bordo smussato
  const ring = g.createLinearGradient(0, 0, S, S);
  ring.addColorStop(0, "#7ff6f6"); ring.addColorStop(0.5, "#b08cff"); ring.addColorStop(1, "#f07bff");
  g.lineWidth = 30; g.strokeStyle = ring; g.beginPath(); g.arc(m, m, m - 22, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(m, m, m - 44, 0, Math.PI * 2); g.stroke();
  // tacche sul bordo
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 3;
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.beginPath(); g.moveTo(m + Math.cos(a) * (m - 12), m + Math.sin(a) * (m - 12)); g.lineTo(m + Math.cos(a) * (m - 30), m + Math.sin(a) * (m - 30)); g.stroke(); }
  // icona barattolo
  g.save(); g.translate(m, m + 6); g.scale(1.9, 1.9);
  g.shadowColor = "#2ee6e6"; g.shadowBlur = 12;
  g.strokeStyle = "#8ffcfc"; g.lineWidth = 9; g.lineJoin = "round"; g.lineCap = "round";
  roundRect(g, -30, -72, 60, 20, 6); g.stroke();
  roundRect(g, -52, -46, 104, 108, 24); g.stroke();
  g.beginPath(); g.moveTo(-26, 34); g.lineTo(26, 8); g.moveTo(-26, 8); g.lineTo(26, -18); g.stroke();
  g.restore();
  // lucentezza
  const sh = g.createLinearGradient(0, 0, S, S);
  sh.addColorStop(0, "rgba(255,255,255,.22)"); sh.addColorStop(0.45, "rgba(255,255,255,0)");
  g.fillStyle = sh; g.beginPath(); g.arc(m, m, m - 8, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function makeStreakTexture() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256;
  const g = c.getContext("2d");
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(0.35, "rgba(255,255,255,0.55)"); h.addColorStop(0.5, "rgba(255,255,255,0.9)"); h.addColorStop(0.65, "rgba(255,255,255,0.55)"); h.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = h; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = "destination-in";
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(0.15, "rgba(0,0,0,0.5)"); v.addColorStop(0.5, "rgba(0,0,0,0.35)"); v.addColorStop(0.85, "rgba(0,0,0,0.6)"); v.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = v; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeNebulaTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const x = 256 + (rnd() - 0.5) * 300, y = 256 + (rnd() - 0.5) * 220, r = 40 + rnd() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.08})`); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  }
  g.globalCompositeOperation = "destination-in";
  const m = g.createRadialGradient(256, 256, 60, 256, 256, 256);
  m.addColorStop(0, "rgba(0,0,0,1)"); m.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = m; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeRadialTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "rgba(46,230,230,0.55)"); r.addColorStop(0.45, "rgba(155,92,255,0.22)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
