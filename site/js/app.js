// JAR Protocol: page logic. No external dependencies; the 3D scene is loaded
// on demand and the page works fully without it.

// When the app is online, put its address here: every "Lancia un token" /
// "Apri l'app" / "Continua nell'app" button will point to it.
const APP_URL = "";
// Social links: fill in the ones you have, the others stay hidden.
const SOCIAL = { x: "", telegram: "", discord: "", github: "" };

window.__jar = true;
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const byId = (id) => document.getElementById(id);

/* ---------- Links ---------- */
if (APP_URL) $$("[data-app-link]").forEach((a) => { a.href = APP_URL; });
$$("[data-social]").forEach((a) => {
  const url = SOCIAL[a.dataset.social];
  if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } else a.hidden = true;
});
const footNav = $(".footer nav");
if (footNav && !footNav.querySelector("a:not([hidden])")) footNav.hidden = true;
byId("year").textContent = new Date().getFullYear();

/* ---------- Nav: scrolled state and current section ---------- */
const nav = $(".nav");
const onScroll = () => nav.classList.toggle("is-scrolled", scrollY > 24);
addEventListener("scroll", onScroll, { passive: true }); onScroll();
const navLinks = $$(".nav-links a");
const sectionObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const id = e.target.id ? "#" + e.target.id : "";
    navLinks.forEach((a) => a.setAttribute("aria-current", String(!!id && a.getAttribute("href") === id)));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
$$("main > section").forEach((s) => sectionObs.observe(s));

/* ---------- City skyline (procedural placeholder, see docs/jar) ---------- */
const city = byId("city");
function drawCity() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = city.clientWidth, h = city.clientHeight;
  if (!w || !h) return;
  city.width = Math.round(w * dpr); city.height = Math.round(h * dpr);
  const g = city.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  let seed = 20261217;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const neon = ["#4febfe", "#d462fd", "#a063c4", "#79a8ff"];

  const haze = g.createLinearGradient(0, 0, 0, h);
  haze.addColorStop(0, "rgba(106,30,154,0)"); haze.addColorStop(0.55, "rgba(106,30,154,0.32)"); haze.addColorStop(1, "rgba(44,83,134,0.22)");
  g.fillStyle = haze; g.fillRect(0, 0, w, h);

  const layers = [
    { minH: 0.35, maxH: 0.8, minW: 26, maxW: 64, color: "#151040", win: 0.05, alpha: 0.8 },
    { minH: 0.25, maxH: 0.62, minW: 40, maxW: 110, color: "#0e0a2c", win: 0.08, alpha: 1 },
    { minH: 0.12, maxH: 0.36, minW: 70, maxW: 170, color: "#07051a", win: 0.035, alpha: 1 },
  ];
  layers.forEach((L, li) => {
    let x = -20;
    while (x < w + 20) {
      const bw = L.minW + rnd() * (L.maxW - L.minW);
      const bh = h * (L.minH + rnd() * (L.maxH - L.minH));
      const y = h - bh;
      g.globalAlpha = L.alpha;
      g.fillStyle = L.color; g.fillRect(x, y, bw, bh);
      g.fillStyle = li === 2 ? "rgba(79,235,254,0.12)" : "rgba(160,99,196,0.14)";
      g.fillRect(x, y, bw, 1.5);
      for (let wy = y + 8; wy < h - 6; wy += 9) {
        for (let wx = x + 6; wx < x + bw - 6; wx += 8) {
          if (rnd() < L.win) {
            g.globalAlpha = 0.25 + rnd() * 0.55;
            g.fillStyle = rnd() < 0.7 ? "#c9bfe6" : neon[Math.floor(rnd() * 4)];
            g.fillRect(wx, wy, 3, 4);
          }
        }
      }
      if (li > 0 && rnd() < 0.22) {
        const c = neon[Math.floor(rnd() * 2)];
        const sx = x + bw * (0.2 + rnd() * 0.5), sy = y + 14 + rnd() * 30, sh = 30 + rnd() * 60;
        g.globalAlpha = 1; g.shadowColor = c; g.shadowBlur = 14; g.fillStyle = c;
        g.fillRect(sx, sy, 3, sh);
        g.shadowBlur = 0;
      }
      g.globalAlpha = 1;
      x += bw + (li === 2 ? rnd() * 30 : rnd() * 6);
    }
  });
}
let cityT; new ResizeObserver(() => { clearTimeout(cityT); cityT = setTimeout(drawCity, 120); }).observe(city);

/* ---------- Hero intro: the one orchestrated moment ---------- */
function intro() {
  if (reduced || !root.classList.contains("intro") || !Element.prototype.animate) { root.classList.remove("intro"); return; }
  const ease = "cubic-bezier(0.16, 1, 0.3, 1)";
  const run = (el, kf, delay, dur = 900) => el && el.animate(kf, { duration: dur, delay, easing: ease, fill: "backwards" });
  run($(".hero-stage .pedestal"), [{ opacity: 0, transform: "translateX(-50%) scaleX(0.4)" }, { opacity: 1, transform: "translateX(-50%) scaleX(1)" }], 0, 800);
  run(byId("hero-mascot"), [{ opacity: 0, translate: "0 -90px" }, { opacity: 1, translate: "0 6px", offset: 0.7 }, { opacity: 1, translate: "0 0" }], 200, 1100);
  $$(".hero-copy > *").forEach((el, i) => run(el, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], 450 + i * 70, 800));
  root.classList.remove("intro");
}
intro();

/* ---------- Rules: the big coin follows the active rule ---------- */
const coin = byId("big-coin"), coinUse = byId("coin-use"), coinLabel = byId("coin-label");
const rules = $$(".rule");
function setRule(r) {
  rules.forEach((x) => x.classList.toggle("is-active", x === r));
  const c = getComputedStyle(r).getPropertyValue("--c").trim();
  coin.style.setProperty("--c", c); coinLabel.style.setProperty("--c", c);
  coinUse.setAttribute("href", "#" + r.dataset.icon);
  coinLabel.textContent = r.dataset.label;
}
setRule(rules[0]);
const ruleObs = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setRule(e.target)), { rootMargin: "-45% 0px -45% 0px" });
rules.forEach((r) => ruleObs.observe(r));

/* ---------- Modules: switches ---------- */
function paintModules() {
  let on = 0;
  $$(".module").forEach((m) => { const v = $(".switch", m).getAttribute("aria-checked") === "true"; m.classList.toggle("is-on", v); on += v; });
  byId("mod-on").textContent = on;
}
$$(".module .switch").forEach((s) => s.addEventListener("click", () => { s.setAttribute("aria-checked", String(s.getAttribute("aria-checked") !== "true")); paintModules(); }));
paintModules();

/* ---------- Launch console (simulation only: nothing is signed or sent) ---------- */
const fmt = new Intl.NumberFormat("it-IT");
const pct = (n) => `${String(n).replace(".", ",")}%`;
const state = { supply: 1e9, a: 60, b: 80, lockOn: true, burnOn: false };
const last = {};
function setDD(id, text) {
  const el = byId(id);
  if (last[id] !== undefined && last[id] !== text && !reduced) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  last[id] = text; el.textContent = text;
}
const paintRange = (r) => r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min)) * 100 + "%");

function update() {
  const name = byId("f-name").value.trim();
  const sym = byId("f-symbol").value.trim().replace(/^\$/, "").toUpperCase();
  byId("s-name").textContent = name || "Il tuo token";
  byId("s-symbol").textContent = "$" + (sym || "SIMBOLO");
  const av = byId("s-avatar");
  if (!av.dataset.img) av.textContent = (sym || name || "J").charAt(0).toUpperCase();

  const buy = +byId("f-buy").value, sell = +byId("f-sell").value, lock = +byId("f-lock").value, iburn = +byId("f-iburn").value;
  byId("o-buy").textContent = pct(buy); byId("o-sell").textContent = pct(sell);
  byId("o-lock").textContent = pct(lock); byId("o-iburn").textContent = pct(iburn);
  ["f-buy", "f-sell", "f-lock", "f-iburn"].forEach((id) => paintRange(byId(id)));

  const reward = state.a, burn = state.b - state.a, lp = 100 - state.b;
  [["seg-reward", reward], ["seg-burn", burn], ["seg-lp", lp]].forEach(([id, v]) => {
    byId(id).style.flexBasis = v + "%";
    byId(id).firstChild.textContent = v >= 10 ? pct(v) : "";
  });
  byId("h1").style.left = state.a + "%"; byId("h2").style.left = state.b + "%";
  byId("h1").setAttribute("aria-valuenow", state.a); byId("h1").setAttribute("aria-valuetext", `Reward ${reward}%`);
  byId("h2").setAttribute("aria-valuenow", state.b); byId("h2").setAttribute("aria-valuetext", `Burn ${burn}%, liquidità ${lp}%`);

  setDD("s-supply", fmt.format(state.supply));
  setDD("s-buy", pct(buy)); setDD("s-sell", pct(sell));
  setDD("s-reward", pct(reward)); setDD("s-burn", pct(burn)); setDD("s-lp", pct(lp));
  const days = byId("f-days");
  setDD("s-lock", state.lockOn ? `${pct(lock)} (${days.options[days.selectedIndex].text})` : "No");
  setDD("s-iburn", state.burnOn ? pct(iburn) : "No");

  let note = "";
  if (buy + sell > 20) note = "Tasse totali sopra il 20%: molti trader evitano token così.";
  else if (!state.lockOn) note = "Senza blocco del dev la community si fiderà meno del lancio.";
  byId("s-note").textContent = note;
}
["f-name", "f-symbol", "f-buy", "f-sell", "f-lock", "f-days", "f-iburn"].forEach((id) => byId(id).addEventListener("input", update));
$$("#supply-chips .chip").forEach((b) => b.addEventListener("click", () => {
  $$("#supply-chips .chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  state.supply = +b.dataset.supply; update();
}));
function toggle(id, key, inputs) {
  byId(id).addEventListener("click", (e) => {
    state[key] = !state[key];
    e.currentTarget.setAttribute("aria-checked", String(state[key]));
    inputs.forEach((i) => { byId(i).disabled = !state[key]; });
    update();
  });
}
toggle("t-lock", "lockOn", ["f-lock", "f-days"]);
toggle("t-burn", "burnOn", ["f-iburn"]);

// The image preview stays in the browser (object URL): nothing is uploaded.
byId("f-image").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const av = byId("s-avatar");
  av.dataset.img = "1"; av.textContent = ""; av.style.backgroundImage = `url("${url}")`;
  const drop = byId("drop");
  const img = new Image(); img.src = url; img.alt = "";
  drop.replaceChildren(img, Object.assign(document.createElement("span"), { textContent: "Cambia immagine" }));
});

const split = byId("split");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function setHandle(which, v) {
  v = Math.round(v / 5) * 5;
  if (which === "h1") state.a = clamp(v, 0, state.b); else state.b = clamp(v, state.a, 100);
  update();
}
["h1", "h2"].forEach((id) => {
  const h = byId(id);
  h.addEventListener("pointerdown", (e) => {
    e.preventDefault(); h.setPointerCapture(e.pointerId); h.focus();
    split.classList.add("dragging");
    const move = (ev) => { const r = split.getBoundingClientRect(); setHandle(id, ((ev.clientX - r.left) / r.width) * 100); };
    const up = () => { split.classList.remove("dragging"); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up);
  });
  h.addEventListener("keydown", (e) => {
    const cur = id === "h1" ? state.a : state.b;
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
    if (step !== undefined) { e.preventDefault(); setHandle(id, cur + step); }
    if (e.key === "Home") { e.preventDefault(); setHandle(id, 0); }
    if (e.key === "End") { e.preventDefault(); setHandle(id, 100); }
  });
});
update();

/* ---------- Simulation dialog ---------- */
const sim = byId("sim");
let lastFocus = null, simTimer = [];
function openSim() {
  lastFocus = document.activeElement;
  const sym = byId("f-symbol").value.trim().replace(/^\$/, "").toUpperCase();
  byId("sim-token").textContent = "$" + (sym || "TOKEN");
  const steps = $$("#sim-steps li");
  steps.forEach((li) => { li.className = ""; });
  steps[2].hidden = !state.lockOn;
  byId("sim-done").hidden = true;
  sim.hidden = false;
  const card = $(".sim-card", sim);
  card.setAttribute("tabindex", "-1"); card.focus();
  if (!reduced) card.animate([{ opacity: 0, transform: "translateY(24px) scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  const visible = steps.filter((li) => !li.hidden);
  const stepMs = reduced ? 120 : 800;
  visible.forEach((li, i) => {
    simTimer.push(setTimeout(() => { li.className = "is-active"; }, i * stepMs));
    simTimer.push(setTimeout(() => { li.className = "is-done"; }, (i + 1) * stepMs - 80));
  });
  simTimer.push(setTimeout(() => { byId("sim-done").hidden = false; byId("sim-continue").focus(); }, visible.length * stepMs + 100));
}
function closeSim() {
  simTimer.forEach(clearTimeout); simTimer = [];
  sim.hidden = true;
  lastFocus?.focus();
}
byId("simulate").addEventListener("click", openSim);
byId("sim-close").addEventListener("click", closeSim);
sim.addEventListener("click", (e) => { if (e.target === sim) closeSim(); });
sim.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSim();
  if (e.key === "Tab") {
    const f = $$("a, button", sim).filter((x) => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  }
});
byId("sim-continue").addEventListener("click", () => { if (!APP_URL) closeSim(); });

/* ---------- 3D: coins orbiting the mascot (optional enhancement) ---------- */
function webglOK() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}
async function startScene() {
  if (!webglOK()) { root.classList.add("no-webgl"); return; }
  try {
    const { createHeroScene } = await import("./scene.js");
    window.__jarScene = createHeroScene({ hero: $(".hero"), back: byId("gl-back"), front: byId("gl-front"), mascot: byId("hero-mascot"), reduced });
    root.classList.add("has-webgl");
  } catch (err) {
    console.warn("3D scene unavailable, the page stays complete without it:", err.message);
    root.classList.add("no-webgl");
  }
}
if (document.readyState === "complete") startScene(); else addEventListener("load", startScene, { once: true });
