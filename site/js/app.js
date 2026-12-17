// JAR Protocol — logica della pagina: preloader, scroll, animazioni, launchpad
import { createJarScene } from "./scene.js";

// Quando l'app sarà online, metti qui il suo indirizzo: tutti i pulsanti
// "Lancia un token" / "Apri l'app" / "Continua nell'app" punteranno lì.
const APP_URL = "";
// Link social: compila quelli che hai, gli altri restano nascosti.
const SOCIAL = { x: "", telegram: "", discord: "", github: "" };

const root = document.documentElement;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;
if (!reduced) root.classList.add("motion");
const { gsap, ScrollTrigger, Lenis } = window;
const hasGsap = !!(gsap && ScrollTrigger);
if (hasGsap) gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Link e piccoli dettagli ---------- */
if (APP_URL) $$("[data-app-link]").forEach((a) => { a.href = APP_URL; });
$$("[data-social]").forEach((a) => {
  const url = SOCIAL[a.dataset.social];
  if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } else a.hidden = true;
});
const footNav = $(".footer nav");
if (footNav && !footNav.querySelector("a:not([hidden])")) footNav.hidden = true;
$("#year").textContent = new Date().getFullYear();

/* ---------- Scena 3D ---------- */
let jar = null;
function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

/* ---------- Preloader ---------- */
const loader = $("#loader");
const loaderN = $("#loader-n");
const loaderFill = $("#loader-fill");
let shown = 0, target = 0;
function setLoad(p) { target = Math.max(target, p); }
(function tickLoader() {
  shown += (target - shown) * 0.12;
  const v = Math.min(100, Math.round(shown));
  loaderN.textContent = v;
  loaderFill.setAttribute("y", 142 - (108 * v) / 100);
  if (v < 100 || target < 100) requestAnimationFrame(tickLoader);
})();

async function boot() {
  const t0 = performance.now();
  setLoad(20);
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
  setLoad(55);
  if (webglOK()) {
    try { jar = createJarScene($("#stage"), { reducedMotion: reduced }); }
    catch (e) { console.warn("WebGL non disponibile:", e); root.classList.add("no-webgl"); }
  } else root.classList.add("no-webgl");
  setLoad(85);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const minTime = reduced ? 0 : 1300;
  await new Promise((r) => setTimeout(r, Math.max(0, minTime - (performance.now() - t0))));
  setLoad(100);
  await new Promise((r) => setTimeout(r, reduced ? 0 : 450));
  revealPage();
}

function revealPage() {
  window.__jarBooted = true;
  if (!hasGsap || reduced) { loader.remove(); setupScroll(); return; }
  const tl = gsap.timeline();
  tl.to(".loader-inner", { scale: 0.85, opacity: 0, duration: 0.45, ease: "power2.in" })
    .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 0.9, ease: "expo.inOut" }, "-=0.1")
    .add(() => loader.remove())
    .to(".hero-title .w", { y: 0, duration: 1.1, ease: "expo.out", stagger: 0.08 }, "-=0.45")
    .to(".hero .reveal-up", { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.1 }, "-=0.8");
  setupScroll();
}

/* ---------- Scroll ---------- */
function setupScroll() {
  const nav = $(".nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // Stato del jar 3D in base alla sezione al centro dello schermo
  const zones = $$("[data-jar]");
  const progress = $$(".story-progress span");
  function activate(el) {
    const m = el.dataset.jar;
    jar?.setMode(m);
    progress.forEach((p) => p.classList.toggle("is-on", p.dataset.step === m));
  }

  if (!hasGsap) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && activate(e.target)), { rootMargin: "-50% 0px -50% 0px" });
    zones.forEach((z) => io.observe(z));
    $$(".reveal-up").forEach((el) => { el.style.opacity = 1; el.style.transform = "none"; });
    return;
  }

  if (!reduced && Lenis) {
    const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      lenis.scrollTo(t, { offset: id === "#top" ? 0 : -20, duration: 1.6 });
    }));
  }

  zones.forEach((z) => ScrollTrigger.create({
    trigger: z, start: "top 55%", end: "bottom 55%",
    onEnter: () => activate(z), onEnterBack: () => activate(z),
  }));

  // Voce attiva nella nav
  $$(".nav-links a").forEach((a) => {
    const sec = document.querySelector(a.getAttribute("href"));
    if (sec) ScrollTrigger.create({ trigger: sec, start: "top 50%", end: "bottom 50%", onToggle: (s) => a.classList.toggle("is-active", s.isActive) });
  });

  if (reduced) return;

  // Titoli che salgono parola per parola
  $$(".split-words").forEach((h) => {
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute("aria-label", h.textContent.trim());
    h.innerHTML = words.map((w) => `<span class="sw" aria-hidden="true"><span>${w}</span></span>`).join(" ");
    gsap.from(h.querySelectorAll(".sw > span"), {
      yPercent: 110, duration: 1, ease: "expo.out", stagger: 0.06,
      scrollTrigger: { trigger: h, start: "top 85%" },
    });
  });
  $$(".section-lede").forEach((p) => gsap.from(p, { opacity: 0, y: 20, duration: 1, ease: "power3.out", scrollTrigger: { trigger: p, start: "top 88%" } }));

  // Hero che si allontana mentre scorri
  gsap.to(".hero-copy", { y: -120, opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom 20%", scrub: true } });

  // Capitoli della storia
  $$(".chapter").forEach((ch) => {
    const kids = ch.children;
    gsap.timeline({ scrollTrigger: { trigger: ch, start: "top 75%", end: "bottom 25%", scrub: 0.6 } })
      .fromTo(kids, { opacity: 0, y: 70 }, { opacity: 1, y: 0, stagger: 0.06, ease: "power2.out", duration: 0.35 })
      .to(kids, { opacity: 0, y: -60, stagger: 0.04, ease: "power2.in", duration: 0.3 }, 0.7);
  });

  // Card dei moduli: in orizzontale con la sezione bloccata su desktop, in griglia su mobile
  const mm = gsap.matchMedia();
  mm.add("(min-width: 1100px)", () => {
    const sec = $(".modules"), grid = $(".mod-grid");
    sec.classList.add("is-h");
    const dist = () => Math.max(0, grid.scrollWidth - sec.clientWidth + grid.getBoundingClientRect().left * 0);
    const tw = gsap.to(grid, {
      x: () => -dist(), ease: "none",
      scrollTrigger: { trigger: sec, start: "top top", end: () => "+=" + dist() * 1.1, pin: true, scrub: 0.8, invalidateOnRefresh: true },
    });
    gsap.to(".mod-progress span", { scaleX: 1, ease: "none", scrollTrigger: { trigger: sec, start: "top top", end: () => "+=" + dist() * 1.1, scrub: true } });
    gsap.from(".mod-card", { opacity: 0, x: 120, duration: 1.1, ease: "expo.out", stagger: 0.07, scrollTrigger: { trigger: sec, start: "top 70%" } });
    return () => { sec.classList.remove("is-h"); tw.scrollTrigger?.kill(); gsap.set(grid, { clearProps: "x" }); };
  });
  mm.add("(max-width: 1099px)", () => {
    gsap.from(".mod-card", { opacity: 0, y: 60, duration: 1, ease: "expo.out", stagger: 0.08, scrollTrigger: { trigger: ".mod-grid", start: "top 85%" } });
  });

  // Linea dei passi che si disegna
  gsap.fromTo(".step-line span", { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".step-track", start: "top 75%", end: "bottom 55%", scrub: true } });
  gsap.from(".step-track li:not(.step-line)", { opacity: 0, y: 50, duration: 0.9, ease: "power3.out", stagger: 0.12, scrollTrigger: { trigger: ".step-track", start: "top 80%" } });

  // Launchpad
  gsap.from(".launch-form, .summary", { opacity: 0, y: 80, duration: 1.1, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: ".launch-grid", start: "top 80%" } });

  // Mascotte e scritta gigante
  gsap.fromTo(".faq-mascot", { y: 80, rotate: -6 }, { y: -40, rotate: 4, ease: "none", scrollTrigger: { trigger: ".faq", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.from(".faq details", { opacity: 0, x: 40, duration: 0.8, ease: "power3.out", stagger: 0.07, scrollTrigger: { trigger: ".faq-list", start: "top 80%" } });
  gsap.fromTo(".mega", { backgroundSize: "0% 100%", scale: 0.85, opacity: 0.15 }, { backgroundSize: "100% 100%", scale: 1, opacity: 0.22, ease: "none", scrollTrigger: { trigger: ".closing", start: "top bottom", end: "center center", scrub: true } });
  gsap.from(".closing .big-title, .closing .section-lede, .closing .btn", { opacity: 0, y: 40, duration: 1, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".closing", start: "top 60%" } });
}

/* ---------- Effetti del puntatore ---------- */
if (finePointer && !reduced) {
  document.body.classList.add("has-pointer");
  const glow = $(".cursor-glow");
  let gx = innerWidth / 2, gy = innerHeight / 2, cx = gx, cy = gy;
  addEventListener("pointermove", (e) => { gx = e.clientX; gy = e.clientY; }, { passive: true });
  (function loop() { cx += (gx - cx) * 0.12; cy += (gy - cy) * 0.12; glow.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(loop); })();

  // Pulsanti magnetici
  $$(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      b.style.transform = `translate(${x * 0.18}px, ${y * 0.28}px)`;
    });
    b.addEventListener("pointerleave", () => { b.style.transition = "transform .5s cubic-bezier(.2,.8,.2,1), box-shadow .3s"; b.style.transform = ""; setTimeout(() => (b.style.transition = ""), 500); });
  });

  // Card inclinabili con luce che segue il mouse
  $$(".mod-card").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      c.style.setProperty("--mx", `${px * 100}%`); c.style.setProperty("--my", `${py * 100}%`);
      c.style.setProperty("--ry", `${(px - 0.5) * 12}deg`); c.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
    });
    c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
  });
}

/* ---------- Launchpad ---------- */
const byId = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat("it-IT");
const pct = (n) => `${String(n).replace(".", ",")}%`;
const state = { supply: 1e9, a: 60, b: 80 };
const last = {};
function setDD(id, text) {
  const el = byId(id);
  if (last[id] !== undefined && last[id] !== text) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  last[id] = text; el.textContent = text;
}
function paintRange(r) { r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min)) * 100 + "%"); }

function update() {
  const name = byId("f-name").value.trim();
  const sym = byId("f-symbol").value.trim().replace(/^\$/, "").toUpperCase();
  byId("s-name").textContent = name || "Il tuo token";
  byId("s-symbol").textContent = "$" + (sym || "SIMBOLO");
  byId("s-avatar").textContent = (sym || name || "J").charAt(0).toUpperCase();

  const buy = +byId("f-buy").value, sell = +byId("f-sell").value, lock = +byId("f-lock").value;
  byId("o-buy").textContent = pct(buy); byId("o-sell").textContent = pct(sell); byId("o-lock").textContent = pct(lock);
  ["f-buy", "f-sell", "f-lock"].forEach((id) => paintRange(byId(id)));

  const reward = state.a, burn = state.b - state.a, lp = 100 - state.b;
  [["seg-reward", reward], ["seg-burn", burn], ["seg-lp", lp]].forEach(([id, v]) => {
    byId(id).style.flexBasis = v + "%";
    byId(id).firstChild.textContent = v >= 9 ? pct(v) : "";
  });
  byId("h1").style.left = state.a + "%"; byId("h2").style.left = state.b + "%";
  byId("h1").setAttribute("aria-valuenow", state.a); byId("h1").setAttribute("aria-valuetext", `Reward ${reward}%`);
  byId("h2").setAttribute("aria-valuenow", state.b); byId("h2").setAttribute("aria-valuetext", `Burn ${burn}%, liquidità ${lp}%`);

  setDD("s-supply", fmt.format(state.supply));
  setDD("s-tax", `${pct(buy)} / ${pct(sell)}`);
  setDD("s-reward", pct(reward)); setDD("s-burn", pct(burn)); setDD("s-lp", pct(lp));
  const days = byId("f-days");
  setDD("s-lock", lock === 0 ? "Nessun blocco" : `${pct(lock)} per ${days.options[days.selectedIndex].text}`);

  let note = "";
  if (buy + sell > 20) note = "Tasse totali sopra il 20%: molti trader evitano token così.";
  else if (lock === 0) note = "Senza blocco del dev la community si fiderà meno del lancio.";
  byId("s-note").textContent = note;
}
["f-name", "f-symbol", "f-buy", "f-sell", "f-lock", "f-days"].forEach((id) => byId(id).addEventListener("input", update));
$$("#supply-chips button").forEach((b) => b.addEventListener("click", () => {
  $$("#supply-chips button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  state.supply = +b.dataset.supply; update();
}));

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

/* ---------- Simulazione di lancio ---------- */
const sim = byId("sim");
let lastFocus = null, simTimer = [];
function openSim() {
  lastFocus = document.activeElement;
  const sym = byId("f-symbol").value.trim().replace(/^\$/, "").toUpperCase();
  byId("sim-token").textContent = "$" + (sym || "TOKEN");
  const steps = $$("#sim-steps li");
  steps.forEach((li) => li.className = "");
  byId("sim-done").hidden = true;
  sim.hidden = false;
  sim.querySelector(".sim-card").setAttribute("tabindex", "-1");
  sim.querySelector(".sim-card").focus();
  if (hasGsap && !reduced) gsap.fromTo(".sim-card", { y: 40, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "expo.out" });
  const stepMs = reduced ? 150 : 850;
  steps.forEach((li, i) => {
    simTimer.push(setTimeout(() => { li.className = "is-active"; }, i * stepMs));
    simTimer.push(setTimeout(() => { li.className = "is-done"; }, (i + 1) * stepMs - 80));
  });
  simTimer.push(setTimeout(() => {
    byId("sim-done").hidden = false;
    jar?.burst();
    byId("sim-continue").focus();
  }, steps.length * stepMs + 100));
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

boot();
