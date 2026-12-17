// JAR Protocol hero scene (Three.js).
// The mascot stays the original DOM image (never rebuilt in 3D). Two transparent
// canvases share one simulation: coins behind the mascot are drawn on the back
// canvas, coins in front of it on the front canvas, so they really orbit it.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const FOV = 35, CAM_Z = 20;

export function createHeroScene({ hero, back, front, mascot, reduced = false }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const coinCount = small ? 14 : 22;
  const coinCanvas = drawCoinFace();

  function makeLayer(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.9;
    scene.add(new THREE.AmbientLight(0x6a5cff, 0.35));
    const cyan = new THREE.PointLight(0x4febfe, 260, 0, 1.6);
    const magenta = new THREE.PointLight(0xd462fd, 260, 0, 1.6);
    scene.add(cyan, magenta);

    const tex = new THREE.CanvasTexture(coinCanvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const edge = new THREE.MeshStandardMaterial({ color: 0xc9d4ff, metalness: 1, roughness: 0.2, emissive: 0x2a7d9a, emissiveIntensity: 0.6 });
    const face = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.28, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 });
    const geo = new THREE.CylinderGeometry(1, 1, 0.16, 48);
    geo.rotateX(Math.PI / 2); // face the camera by default
    const coins = new THREE.InstancedMesh(geo, [edge, face, face], coinCount);
    coins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    coins.frustumCulled = false;
    scene.add(coins);
    return { renderer, scene, coins, cyan, magenta };
  }

  const backL = makeLayer(back);
  const frontL = makeLayer(front);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  camera.position.set(0, 0, CAM_Z);

  // ---------- Back layer: stars and planet ----------
  const starCount = small ? 500 : 1100;
  const sp = new Float32Array(starCount * 3), sc = new Float32Array(starCount * 3);
  const pal = [new THREE.Color("#ffffff"), new THREE.Color("#4febfe"), new THREE.Color("#c9bfe6"), new THREE.Color("#d462fd")];
  for (let i = 0; i < starCount; i++) {
    sp.set([(Math.random() - 0.5) * 220, (Math.random() - 0.1) * 120, -60 - Math.random() * 80], i * 3);
    const c = pal[Math.random() < 0.7 ? 0 : 1 + Math.floor(Math.random() * 3)];
    sc.set([c.r, c.g, c.b], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  backL.scene.add(stars);

  const planet = new THREE.Group();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(0.7, 0.35, 0.6).normalize() } },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `uniform vec3 uLight; varying vec3 vN; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float d = max(dot(vN, uLight), 0.0);
        float b = n(vec3(vP.y*6.0, vP.x*1.2, vP.z*1.2))*0.6 + n(vP*5.0)*0.4;
        vec3 base = mix(vec3(0.16,0.06,0.36), vec3(0.55,0.32,0.95), b);
        vec3 col = base*(0.05 + d*0.95);
        float rim = pow(1.0 - max(dot(vN, vec3(0,0,1)), 0.0), 3.0);
        col += vec3(0.45,0.85,1.0)*rim*(0.1 + d)*0.7;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.12, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "varying vec3 vN; void main(){ float f = pow(0.75 - dot(vN, vec3(0,0,1.0)), 3.0); gl_FragColor = vec4(vec3(0.55,0.4,1.0)*f*1.3, f); }",
  }));
  planet.add(sphere, atmo);
  backL.scene.add(planet);

  // ---------- Front layer: sparks rising from the pedestal ----------
  const sparkCount = small ? 40 : 80;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeed = Array.from({ length: sparkCount }, () => [Math.random() * Math.PI * 2, Math.random(), 0.4 + Math.random() * 0.8]);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 2.2, 2.4), size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  frontL.scene.add(sparks);

  // ---------- Layout: map the mascot's box into world space ----------
  const L = { cx: 0, cy: 0, w: 4, h: 6 };
  function layout() {
    const hr = hero.getBoundingClientRect();
    const W = hr.width, H = hr.height;
    camera.aspect = W / H; camera.updateProjectionMatrix();
    [backL, frontL].forEach((l) => l.renderer.setSize(W, H, false));
    const unit = (2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / H; // world units per px at z=0
    const mr = mascot.getBoundingClientRect();
    L.cx = (mr.left - hr.left + mr.width / 2 - W / 2) * unit;
    L.cy = -(mr.top - hr.top + mr.height * 0.52 - H / 2) * unit;
    L.w = mr.width * unit; L.h = mr.height * unit;
    // planet behind and above the mascot, on the far side from the text
    const k = 3.4; // depth scale for z = -48
    planet.position.set((L.cx - L.w * 0.42) * k, (L.cy + L.h * 0.42) * k, -48);
    planet.scale.setScalar(L.h * 0.34 * k);
    [backL, frontL].forEach((l) => {
      l.cyan.position.set(L.cx + L.w, L.cy + L.h * 0.3, 6);
      l.magenta.position.set(L.cx - L.w, L.cy + L.h * 0.1, 6);
    });
  }

  // ---------- Coins: one simulation, split across the two canvases ----------
  const coins = Array.from({ length: coinCount }, (_, i) => ({
    a: (i / coinCount) * Math.PI * 2 + Math.random() * 0.3,
    // two rings that avoid the face and the label: around the shoes and above the lid
    band: Math.random() < 0.62 ? -0.36 + Math.random() * 0.14 : 0.4 + Math.random() * 0.1,
    speed: 0.16 + Math.random() * 0.12,
    size: 0.55 + Math.random() * 0.5,
    spin: (Math.random() - 0.5) * 2.4,
    tilt: Math.random() * Math.PI,
    r: 0.9 + Math.random() * 0.25,
  }));
  const dummy = new THREE.Object3D();
  function placeCoins(t) {
    let nb = 0, nf = 0;
    const rx = L.w * 0.52, rz = L.w * 0.5, unitSize = L.h * 0.045;
    for (const c of coins) {
      const a = c.a + t * c.speed;
      const x = L.cx + Math.cos(a) * rx * c.r;
      const z = Math.sin(a) * rz * c.r;
      const y = L.cy + c.band * L.h + Math.sin(a) * L.h * 0.04 + Math.sin(t * 0.8 + c.tilt) * 0.08;
      dummy.position.set(x, y, z);
      dummy.rotation.set(Math.sin(t * 0.5 + c.tilt) * 0.6, t * c.spin + c.tilt, 0.3);
      const s = unitSize * c.size * (1 + z / 40);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      if (z > 0) frontL.coins.setMatrixAt(nf++, dummy.matrix); else backL.coins.setMatrixAt(nb++, dummy.matrix);
    }
    backL.coins.count = nb; frontL.coins.count = nf;
    backL.coins.instanceMatrix.needsUpdate = true; frontL.coins.instanceMatrix.needsUpdate = true;
  }
  function placeSparks(t) {
    for (let i = 0; i < sparkCount; i++) {
      const [ang, ph, sp] = sparkSeed[i];
      const life = (ph + t * 0.12 * sp) % 1;
      const r = L.w * (0.25 + 0.15 * Math.sin(ang * 3));
      sparkPos[i * 3] = L.cx + Math.cos(ang) * r;
      sparkPos[i * 3 + 1] = L.cy - L.h * 0.48 + life * L.h * 0.9;
      sparkPos[i * 3 + 2] = Math.sin(ang) * r * 0.5 + 0.5;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  // ---------- Loop: only while the hero is visible ----------
  const timer = new THREE.Timer();
  let running = false, visible = true, raf = 0, t = 0;
  function render() {
    backL.renderer.render(backL.scene, camera);
    frontL.renderer.render(frontL.scene, camera);
  }
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    timer.update(ts);
    t += Math.min(timer.getDelta(), 0.05);
    placeCoins(t); placeSparks(t);
    planet.rotation.y = t * 0.03;
    stars.rotation.z = Math.sin(t * 0.02) * 0.01;
    render();
  }
  function start() { if (running || reduced) return; running = true; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function still() { layout(); placeCoins(2.2); placeSparks(2.2); render(); }

  layout(); still();
  new ResizeObserver(() => { layout(); if (!running) still(); }).observe(hero);
  // the mascot lands during the intro: measure again once it is settled
  setTimeout(() => { layout(); if (!running) still(); }, 1400);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden || !visible ? stop() : start()));
  requestAnimationFrame(() => back.classList.add("is-ready"));

  return { stop, start };
}

// Coin face matching the coins inside the mascot: purple disc, neon rim, jar icon.
function drawCoinFace() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), m = S / 2;
  const bg = g.createRadialGradient(m * 0.75, m * 0.65, 10, m, m, m);
  bg.addColorStop(0, "#5a3bc4"); bg.addColorStop(0.6, "#261468"); bg.addColorStop(1, "#0e0636");
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  const ring = g.createLinearGradient(0, 0, S, S);
  ring.addColorStop(0, "#4febfe"); ring.addColorStop(0.5, "#a063c4"); ring.addColorStop(1, "#d462fd");
  g.lineWidth = 34; g.strokeStyle = ring; g.beginPath(); g.arc(m, m, m - 24, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(m, m, m - 48, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(m, m + 8); g.scale(2, 2);
  g.shadowColor = "#4febfe"; g.shadowBlur = 14;
  g.strokeStyle = "#9ff8ff"; g.lineWidth = 9; g.lineJoin = "round"; g.lineCap = "round";
  rr(g, -30, -72, 60, 20, 6); g.stroke();
  rr(g, -52, -46, 104, 108, 24); g.stroke();
  g.beginPath(); g.moveTo(-26, 34); g.lineTo(26, 8); g.moveTo(-26, 8); g.lineTo(26, -18); g.stroke();
  g.restore();
  const sh = g.createLinearGradient(0, 0, S, S);
  sh.addColorStop(0, "rgba(255,255,255,.25)"); sh.addColorStop(0.45, "rgba(255,255,255,0)");
  g.fillStyle = sh; g.beginPath(); g.arc(m, m, m - 8, 0, Math.PI * 2); g.fill();
  return c;
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
