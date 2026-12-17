// JAR Protocol — interazioni del sito
(() => {
  "use strict";

  // Quando l'app sarà online, metti qui il suo indirizzo: tutti i pulsanti
  // "Lancia un token" / "Apri l'app" punteranno lì.
  const APP_URL = "";
  // Link social: compila quelli che hai, gli altri restano nascosti.
  const SOCIAL = { x: "", telegram: "", discord: "", github: "" };

  if (APP_URL) {
    document.querySelectorAll("[data-app-link]").forEach((a) => { a.href = APP_URL; });
  }
  document.querySelectorAll("[data-social]").forEach((a) => {
    const url = SOCIAL[a.dataset.social];
    if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } else { a.hidden = true; }
  });
  const footNav = document.querySelector(".footer nav");
  if (footNav && !footNav.querySelector("a:not([hidden])")) footNav.hidden = true;
  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- Jar programmabile ---------- */
  const MODS = {
    lock:          { c: "var(--c-lock)",          t: "Blocco",       d: "I token del team restano nel jar fino alla data che scegli. Nessuno può ritirarli prima." },
    reward:        { c: "var(--c-reward)",        t: "Reward",       d: "Una parte di ogni tassa viene distribuita agli holder in proporzione a quanto possiedono." },
    beneficiaries: { c: "var(--c-beneficiaries)", t: "Beneficiari",  d: "Il jar sblocca quote a wallet indicati da te, come team o partner, secondo un calendario." },
    burn:          { c: "var(--c-burn)",          t: "Burn",         d: "Una quota delle tasse viene bruciata a ogni transazione e la supply scende nel tempo." },
    liquidity:     { c: "var(--c-liquidity)",     t: "Liquidità",    d: "Parte delle tasse torna nel pool di liquidità, così chi compra e vende trova sempre spazio." },
    guardian:      { c: "var(--c-guardian)",      t: "Guardian",     d: "Controlli automatici bloccano le operazioni che violano le regole del jar, prima che avvengano." },
  };
  const list = document.getElementById("rule-list");
  const empty = document.getElementById("rule-empty");
  const core = document.querySelector(".jar-core");
  const buttons = [...document.querySelectorAll(".module")];

  function renderRules(newKey) {
    const active = buttons.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.mod);
    list.innerHTML = "";
    active.forEach((k) => {
      const m = MODS[k];
      const li = document.createElement("li");
      li.style.setProperty("--c", m.c);
      if (k === newKey) li.className = "is-new";
      li.innerHTML = `<div><strong>${m.t}</strong><span>${m.d}</span></div>`;
      list.appendChild(li);
    });
    empty.hidden = active.length > 0;
    const cols = active.map((k) => MODS[k].c);
    if (cols.length === 0) {
      core.style.setProperty("--glow-o", ".15");
      core.style.setProperty("--glow", "radial-gradient(#6a5cff, transparent)");
    } else {
      const stops = cols.length === 1 ? [cols[0], cols[0]] : cols;
      core.style.setProperty("--glow", `conic-gradient(${[...stops, stops[0]].join(",")})`);
      core.style.setProperty("--glow-o", String(0.35 + active.length * 0.07));
    }
  }
  buttons.forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    renderRules(on ? b.dataset.mod : null);
  }));
  renderRules();

  /* ---------- Simulatore di lancio ---------- */
  const $ = (id) => document.getElementById(id);
  const fmt = new Intl.NumberFormat("it-IT");
  const pct = (n) => `${String(n).replace(".", ",")}%`;
  const state = { supply: 1e9, a: 60, b: 80 }; // a = fine reward, b = fine burn

  function paintRange(r) {
    const p = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty("--p", p + "%");
  }

  function update() {
    const name = $("f-name").value.trim();
    const sym = $("f-symbol").value.trim().replace(/^\$/, "").toUpperCase();
    $("s-name").textContent = name || "Il tuo token";
    $("s-symbol").textContent = "$" + (sym || "SIMBOLO");
    $("s-avatar").textContent = (sym || name || "J").charAt(0).toUpperCase();

    const buy = +$("f-buy").value, sell = +$("f-sell").value, lock = +$("f-lock").value;
    $("o-buy").textContent = pct(buy);
    $("o-sell").textContent = pct(sell);
    $("o-lock").textContent = pct(lock);
    ["f-buy", "f-sell", "f-lock"].forEach((id) => paintRange($(id)));

    const reward = state.a, burn = state.b - state.a, lp = 100 - state.b;
    $("seg-reward").style.flexBasis = reward + "%";
    $("seg-burn").style.flexBasis = burn + "%";
    $("seg-lp").style.flexBasis = lp + "%";
    $("seg-reward").firstChild.textContent = reward >= 8 ? pct(reward) : "";
    $("seg-burn").firstChild.textContent = burn >= 8 ? pct(burn) : "";
    $("seg-lp").firstChild.textContent = lp >= 8 ? pct(lp) : "";
    $("h1").style.left = state.a + "%";
    $("h2").style.left = state.b + "%";
    $("h1").setAttribute("aria-valuenow", state.a);
    $("h1").setAttribute("aria-valuetext", `Reward ${reward}%`);
    $("h2").setAttribute("aria-valuenow", state.b);
    $("h2").setAttribute("aria-valuetext", `Burn ${burn}%, liquidità ${lp}%`);

    $("s-supply").textContent = fmt.format(state.supply);
    $("s-tax").textContent = `${pct(buy)} / ${pct(sell)}`;
    $("s-reward").textContent = pct(reward);
    $("s-burn").textContent = pct(burn);
    $("s-lp").textContent = pct(lp);
    const days = $("f-days");
    $("s-lock").textContent = lock === 0 ? "Nessun blocco" : `${pct(lock)} per ${days.options[days.selectedIndex].text}`;

    let note = "";
    if (buy + sell > 20) note = "Tasse totali sopra il 20%: molti trader le evitano.";
    else if (lock === 0) note = "Senza blocco del dev la community avrà meno fiducia nel lancio.";
    $("s-note").textContent = note;
  }

  ["f-name", "f-symbol", "f-buy", "f-sell", "f-lock", "f-days"].forEach((id) => $(id).addEventListener("input", update));

  document.querySelectorAll("#supply-chips button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#supply-chips button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    state.supply = +b.dataset.supply;
    update();
  }));

  // Barra di ripartizione a due maniglie (mouse, touch e tastiera)
  const split = $("split");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function setHandle(which, v) {
    v = Math.round(v / 5) * 5;
    if (which === "h1") state.a = clamp(v, 0, state.b);
    else state.b = clamp(v, state.a, 100);
    update();
  }
  ["h1", "h2"].forEach((id) => {
    const h = $(id);
    h.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      h.focus();
      const move = (ev) => {
        const r = split.getBoundingClientRect();
        setHandle(id, ((ev.clientX - r.left) / r.width) * 100);
      };
      const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); };
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up);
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
})();
