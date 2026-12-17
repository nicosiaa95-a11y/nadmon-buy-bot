# Sito JAR Protocol

Sito statico, senza build. Il brief di design è in `DESIGN-BRIEF.md`.

- `index.html`, `styles.css`: pagina e stile
- `js/scene.js`: scena 3D del jar (Three.js, bloom, monete, stati per modulo)
- `js/app.js`: preloader, smooth scroll, animazioni, launchpad e simulazione di lancio
- `vendor/`: Three.js r187, GSAP + ScrollTrigger, Lenis (copie locali, nessun CDN)
- `assets/`: mascotte e immagine per la condivisione sui social

Anteprima in locale (serve un server: i moduli ES non si aprono con doppio clic):

    cd site && python3 -m http.server 8000

poi apri http://localhost:8000.

Pubblicazione: carica la cartella `site/` su Vercel, Netlify, Cloudflare Pages o GitHub Pages.

Link dell'app e dei social: compila `APP_URL` e `SOCIAL` in cima a `js/app.js`.

Senza WebGL il sito mostra la mascotte al posto del jar 3D. Con "riduci movimento" attivo nel sistema, niente smooth scroll né animazioni.
