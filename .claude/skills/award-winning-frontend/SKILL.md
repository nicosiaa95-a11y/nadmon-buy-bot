---
name: award-winning-frontend
description: Implementazione frontend di livello Awwwards/FWA - HTML semantico, CSS moderno (container queries, clamp, grid, subgrid, has, view transitions), JavaScript leggero, layout editoriali, responsive perfetto, performance Core Web Vitals e accessibilità. Usala sempre prima di scrivere, riscrivere o rifinire HTML/CSS/JS di un sito, landing page, pagina prodotto o dApp (anche se il file non è ancora stato condiviso), quando il risultato deve sembrare costoso, curato, professionale o da premio, o quando il frontend esistente è disordinato, lento o rotto su mobile.
---

# Award-Winning Frontend

La differenza tra un sito da premio e un template sta nei dettagli eseguiti bene, a ogni larghezza.

## 1. Struttura

- HTML semantico: `header`, `nav`, `main`, `section` con titolo, `footer`; un solo `h1`; gerarchia di titoli corretta; link-salto al contenuto.
- Il contenuto principale funziona senza JavaScript; JS arricchisce (classe `js` su `<html>`).
- File separati e leggibili: `tokens.css`, `base.css`, componenti; JS a moduli. Niente framework se non servono.
- Versioni fissate per ogni libreria da CDN, con fallback se non carica.

## 2. Layout

- Griglia definita (12 colonne o griglia editoriale) con `grid` e `subgrid`; allineamenti precisi, non centrare tutto per default.
- Tipografia e spaziature fluide con `clamp()`; container queries per i componenti.
- Mobile progettato, non schiacciato: riordina, semplifica, sostituisci scroll orizzontali e scene pesanti.
- Testa a 1920, 1440, 1280, 1024, 768, 390, 360 px: niente overflow orizzontale (`document.documentElement.scrollWidth <= innerWidth`).

## 3. Dettagli che fanno la qualità

- Stati completi: hover, `:focus-visible` ben visibile, active, disabled, loading, errore, vuoto.
- Bersagli touch ≥ 44 px; cursori appropriati; selezione testo con colore di brand.
- Immagini: dimensioni esplicite (niente CLS), `srcset`, AVIF/WebP, lazy tranne l'hero.
- Meta: title, description, OG/Twitter image, favicon SVG + PNG, `theme-color`, lingua corretta.
- Microcopy chiaro (vedi la skill `ux-copy`).

## 4. Performance

- Obiettivi: LCP < 2.5 s, CLS < 0.1, INP < 200 ms.
- CSS critico leggero, font precaricati, script `type="module"`/`defer`, librerie pesanti caricate solo dove servono (dynamic import, IntersectionObserver).
- Nessun loop JS continuo senza necessità; pausa quando la pagina è nascosta.

## 5. Accessibilità

WCAG 2.1 AA: contrasto, tastiera completa, focus gestito nelle modali (trappola + ritorno + Esc), `aria-live` per aggiornamenti, `prefers-reduced-motion`, `prefers-contrast` dove utile. Usa la skill `accessibility-review` per l'audit.

## 6. Processo

Costruisci per sezioni complete → screenshot (`visual-qa-master`) → critica → correzione. Pulisci codice morto e console prima di consegnare.
