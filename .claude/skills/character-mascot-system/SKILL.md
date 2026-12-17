---
name: character-mascot-system
description: Gestione rigorosa di mascotte e personaggi di brand - analisi dell'identità, scheda personaggio, archivio dei riferimenti approvati, pose ed espressioni coerenti, uso in 2D/3D/animazione e specifiche per nuove illustrazioni. Usala ogni volta che un progetto contiene una mascotte, un personaggio, un avatar o un logo animato, prima di ritagliarlo, ridisegnarlo, animarlo, rifarlo in 3D o crearne nuove pose.
---

# Character & Mascot System

La mascotte approvata è un asset di brand. La regola principale: **non modificare autonomamente l'identità di un personaggio già approvato.**

## 1. Analisi e scheda personaggio

Prima di usarla, crea (o aggiorna) `brand/characters/<nome>/CHARACTER.md` partendo da `references/character-sheet-template.md`:
- anatomia e proporzioni (rapporti testa/corpo, numero di dita, forma della silhouette);
- abbigliamento, accessori, materiali (vetro, metallo, tessuto…) e loro resa;
- palette esatta (hex campionati dall'originale);
- occhi ed espressione di base;
- stile (linea, ombreggiatura, rendering, livello di dettaglio);
- elementi distintivi irrinunciabili (es. "pugno alzato", "etichetta con occhi", "coperchio con simbolo");
- cosa NON fare (colori vietati, deformazioni, pose fuori carattere).

## 2. Archivio dei riferimenti approvati

- Salva gli originali del cliente in `brand/characters/<nome>/approved/` senza modificarli (file sorgente, data, provenienza).
- Ogni variante derivata (ritaglio, scontorno, ridimensionamento, nuova posa) va in `derived/` con nota di come è stata ottenuta.
- Una variante entra in `approved/` solo dopo conferma esplicita dell'utente.

## 3. Cosa è permesso senza chiedere

- Ritagliare, scontornare, ridimensionare, ottimizzare il formato (WebP/AVIF/PNG) mantenendo i pixel del personaggio.
- Animazioni che non deformano il personaggio: comparsa, galleggiamento, parallax, luce/ombra esterna, leggero tilt 3D dell'immagine intera.
- Posizionamento, scala, sfondi e luci della scena intorno.

## 4. Cosa richiede approvazione

- Nuove pose, espressioni, abiti, colori, versioni 3D o vettoriali ridisegnate.
- Qualsiasi modifica a proporzioni, occhi, simboli, materiali.
- Per questi casi prepara una **specifica di produzione** (vedi `cinematic-web-design`) che citi la scheda personaggio, e mostra il risultato all'utente prima di usarlo.

## 5. Uso nel web

- Usa l'originale ad alta risoluzione, non un'approssimazione disegnata in CSS/SVG/Three.js.
- Se una scena 3D deve "contenere" la mascotte, integra l'immagine originale (piano con trasparenza, luce coerente) invece di ricostruirla con primitive.
- Testo alternativo descrittivo; se decorativa, `alt=""`.
- Verifica negli screenshot che non sia tagliata, distorta (aspect ratio), sfocata o coperta.

## 6. Controllo di coerenza

Confronta affiancati originale e uso finale: silhouette, colori, occhi, elementi distintivi. Se qualcosa differisce, correggi o segnala.
