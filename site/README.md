# Sito JAR Protocol

Sito statico: `index.html`, `styles.css`, `script.js` e la cartella `assets/`. Non serve nessuna build.

- Anteprima in locale: `cd site && python3 -m http.server 8000`, poi apri http://localhost:8000
- Pubblicazione: carica la cartella `site/` su Vercel, Netlify, Cloudflare Pages o GitHub Pages.
- Link dell'app e dei social: compila `APP_URL` e `SOCIAL` in cima a `script.js`. I social lasciati vuoti restano nascosti.
