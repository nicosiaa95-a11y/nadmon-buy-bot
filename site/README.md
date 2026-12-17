# Sito JAR Protocol

Sito statico, senza build. Concept e decisioni: `../docs/jar/PIANO-MIGLIORAMENTO.md`. Mascotte: `../brand/characters/jar/CHARACTER.md`.

- `index.html`: pagina (hero con mascotte, regole, moduli, console Launch Token, FAQ, chiusura)
- `css/tokens.css`: design token (colori presi dalla mascotte, tipografia, spazi, raggi, motion)
- `css/site.css`: componenti e layout
- `js/app.js`: skyline, intro, regole, moduli, console di lancio (solo simulazione), dialogo
- `js/scene.js`: monete 3D che orbitano attorno alla mascotte, pianeta e stelle (Three.js 0.187.0 da cdn.jsdelivr.net)
- `assets/`: mascotte (scontorno dell'originale approvato), favicon, immagine social
- Licenze di font, icone e librerie: `ASSETS.md`

Anteprima in locale (serve un server: i moduli ES non si aprono con doppio clic):

    cd site && python3 -m http.server 8000

poi apri http://localhost:8000.

Pubblicazione: carica la cartella `site/` su Vercel, Netlify, Cloudflare Pages o GitHub Pages.
Quando hai il dominio, metti l'URL assoluto in `og:image` dentro `index.html`.

Link dell'app e dei social: compila `APP_URL` e `SOCIAL` in cima a `js/app.js`.

Robustezza: la pagina non dipende da librerie esterne per apparire. Three.js viene caricato dopo, solo se c'è WebGL;
se il CDN non risponde o WebGL manca, resta tutto uguale tranne le monete in orbita.
Con "riduci movimento" attivo: niente intro, niente orbite, niente animazioni continue.

Il launchpad è una simulazione: nessun wallet, nessuna transazione. La "Fee piattaforma JAR 3%" è segnata come esempio.
