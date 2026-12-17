---
name: advanced-motion-design
description: Motion design avanzato per il web - coreografie di caricamento, animazioni legate allo scroll, transizioni di stato, micro-interazioni, testo animato, parallax e scene pinnate con GSAP, ScrollTrigger, Lenis, CSS e Web Animations API. Usala quando l'utente chiede un sito animato, fluido, cinematografico, "che si muova", effetti allo scroll o transizioni curate. Rispetta sempre prefers-reduced-motion.
---

# Advanced Motion Design

Il movimento serve a guidare l'attenzione e a spiegare cosa è cambiato. Non è decorazione continua.

## 1. Piano motion (prima del codice)

Scrivi una tabella: momento → cosa si muove → perché → durata/easing → equivalente in reduced motion.
- **Un solo momento orchestrato** forte (es. ingresso dell'hero o reveal del prodotto). Il resto è discreto.
- Movimento in risposta all'utente (apertura, conferma, hover, drag): sì, mostra il cambio di stato.
- Evita il fade-and-slide-up identico su ogni sezione e l'hover che solleva ogni card.

## 2. Strumenti

- **CSS** transizioni/keyframes per stati semplici; `@starting-style` e View Transitions dove supportati.
- **GSAP 3 + ScrollTrigger** per timeline e scroll; **Lenis** per scroll morbido (disattivalo con reduced motion). Fissa sempre la versione nel CDN o nel package.
- Anima solo `transform` e `opacity` (e `filter` con parsimonia). Mai `top/left/width/height` in loop.
- `will-change` solo durante l'animazione.

## 3. Linguaggio

- Durate: micro 120-200 ms, stati 250-400 ms, ingressi orchestrati 600-1200 ms.
- Easing: uscite `power2.in`, ingressi `power3.out`/`expo.out`; niente `linear` se non per loop continui.
- Stagger brevi (30-80 ms). Le cose pesanti si muovono più lente, le leggere più veloci.
- Scroll pinnato: sezione con altezza proporzionata al contenuto; `scrub: 0.5-1`; prevedi layout statico su mobile se lo scroll orizzontale è scomodo.
- Testo: split per righe/parole solo sui titoli principali; mantieni il testo selezionabile e leggibile dagli screen reader (`aria-label` sul contenitore o testo originale nascosto visivamente).

## 4. Reduced motion (obbligatorio)

```js
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduce) { /* stati finali subito, niente Lenis, niente parallax, niente loop */ }
```
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
```
Il contenuto deve essere completamente visibile e usabile senza animazioni. Nessun elemento deve restare a `opacity: 0` se lo script non parte (usa una classe `js` sull'html e un timeout di sicurezza).

## 5. Performance e robustezza

- Un solo `requestAnimationFrame` condiviso; ferma i loop quando la scheda è nascosta o la sezione è fuori schermo (IntersectionObserver).
- `ScrollTrigger.refresh()` dopo il caricamento di font e immagini.
- Pulisci timeline e listener quando smonti componenti.
- Controlla con screenshot a fasi diverse dello scroll e con `reducedMotion: 'reduce'` in Playwright (vedi `visual-qa-master`).
