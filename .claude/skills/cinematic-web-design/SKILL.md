---
name: cinematic-web-design
description: Progettazione cinematografica e illustrata di pagine web - narrazione per scene, inquadrature, storyboard, illuminazione, profondità, keyframe illustrati, hero da film o videogioco, e specifiche di produzione per immagini, render e video mancanti. Usala quando l'utente vuole un sito "da film", epico, narrativo, illustrato come un videogioco, o quando servono asset visivi che non esistono ancora.
---

# Cinematic Web Design

Pensa la pagina come una sequenza di inquadrature, non come una pila di sezioni.

## 1. Storyboard

Per ogni scena (sezione) scrivi:
- **Battuta**: cosa deve capire o provare il visitatore.
- **Inquadratura**: campo lungo / medio / primo piano / dettaglio; punto di vista (frontale, dal basso = potenza, dall'alto = panoramica).
- **Luce e colore**: sorgente, direzione, temperatura, contrasto; colore dominante della scena.
- **Profondità**: primo piano, piano medio, sfondo (es. particelle davanti, personaggio, città/pianeta dietro).
- **Transizione** verso la scena successiva (taglio, dissolvenza, camera che si muove, match cut su forma/colore).
- **Asset necessari** ed equivalente statico per reduced motion/mobile.

## 2. Linguaggio visivo

- Una palette per atto (es. intro fredda → climax caldo → chiusura neutra), coerente con i token.
- Contrasto di scala: elementi enormi accanto a dettagli piccoli e precisi.
- Luce credibile: ombre e riflessi coerenti con la sorgente, rim light per staccare il soggetto dal fondo.
- Tipografia integrata nella scena (dietro/davanti al soggetto, con maschere), non semplicemente appoggiata.
- Elementi UI di gioco/HUD solo se il mondo del prodotto lo giustifica, realizzati con cura (cornici, angoli, stati).

## 3. Asset mancanti: non fingere

Se non disponi di uno strumento di generazione immagini, **non dire di aver generato immagini, render o video**. Prepara invece una scheda di produzione per ciascun asset:

```
ASSET: hero-keyframe-01
Uso: sfondo hero desktop (e crop mobile 9:16)
Formato: 3840×2160 WebP/AVIF + 1080×1920, PNG con trasparenza per il soggetto
Inquadratura: …   Luce: …   Palette: #… #… #…
Soggetto: … (se mascotte: rimanda alla scheda personaggio approvata, nessuna modifica)
Stile: … (riferimenti: …)
Da evitare: …
Prompt suggerito per un generatore (opzionale): …
Livelli separati richiesti: sfondo / soggetto / effetti (per parallax)
```

Nel frattempo usa un segnaposto onesto (immagine del cliente esistente, composizione CSS/SVG, scena 3D provvisoria) e indicalo come provvisorio nel report.

## 4. Implementazione

- Livelli separati per parallax (sfondo, soggetto, particelle) con `transform` e scroll legato (vedi `advanced-motion-design`).
- Video: MP4/H.264 + WebM, `muted playsinline`, poster, niente autoplay con audio; alternative statiche.
- Immagini: `<picture>` con AVIF/WebP, `srcset`, `fetchpriority="high"` sull'hero, `loading="lazy"` altrove.

## 5. Verifica

Screenshot di ogni scena a desktop e mobile; controlla che il soggetto sia leggibile, che il testo abbia contrasto sopra le immagini e che la sequenza racconti la storia anche scorrendo velocemente.
