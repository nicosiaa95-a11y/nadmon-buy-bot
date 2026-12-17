---
name: immersive-3d-web
description: Esperienze 3D immersive nel browser con Three.js/WebGL (o React Three Fiber) - scene hero, prodotti 3D, ambienti realistici, materiali PBR, HDRI, luci, post-processing, modelli glTF, particelle e scroll 3D. Usala quando l'utente chiede un sito 3D, una scena WebGL, un oggetto o mondo tridimensionale, effetti "wow" in tempo reale. Include fallback obbligatori e regole di performance.
---

# Immersive 3D Web

Se esiste la skill `threejs-world`, consulta i suoi `references/` per le API; questa skill fissa gli standard di qualità.

## 1. Direzione prima della geometria

- Definisci cosa si vede, da quale inquadratura, con che luce (ora del giorno, temperatura colore, luce chiave/riempimento/controluce) e in che materiale.
- **Non sostituire ambienti o oggetti realistici con primitive** (cubi, sfere, cilindri nudi) se il brief chiede realismo. Usa:
  1. modelli glTF/GLB con licenza verificata (Poly Haven, Quaternius, Kenney, Sketchfab CC, modelli del cliente);
  2. HDRI reali per illuminazione e riflessi (Poly Haven, CC0);
  3. texture PBR (ambientCG, Poly Haven, CC0) con mappe color/normal/roughness;
  4. solo se nulla di questo è disponibile, geometria procedurale curata (bevel, dettagli, normal map) e dichiaralo come provvisorio, con le specifiche dell'asset definitivo.
- Se il soggetto è un personaggio/mascotte esistente, il 3D deve rispettarne l'identità (vedi `character-mascot-system`); altrimenti usa l'illustrazione 2D originale invece di un'approssimazione 3D sbagliata.

## 2. Qualità visiva

- `renderer.outputColorSpace = SRGBColorSpace`, tone mapping ACES/AgX, esposizione regolata a occhio con screenshot.
- `PMREMGenerator` + HDRI per l'environment; ombre solo dove contano (contact shadow o shadow map stretta).
- Post-processing moderato: bloom selettivo, vignetta, grana leggera, DOF solo se motivato.
- Composizione: l'oggetto non deve coprire testi o CTA; prevedi posizioni diverse per desktop/mobile.

## 3. Performance

- `setPixelRatio(Math.min(devicePixelRatio, 2))` (1.5 su mobile), geometrie e materiali condivisi, InstancedMesh per ripetizioni.
- Modelli compressi (Draco/Meshopt, texture KTX2/WebP), budget: hero < 3 MB totali, < 150k triangoli su mobile.
- Ferma il render loop quando la scena è fuori schermo o la scheda è nascosta; time-based con `THREE.Timer`.
- Dispose di geometrie, materiali, texture quando si rimuove la scena.

## 4. Fallback obbligatori

- Rileva WebGL (`canvas.getContext('webgl2')`); senza WebGL mostra un'immagine/illustrazione statica di qualità, non uno spazio vuoto.
- Se il CDN o i moduli non caricano: timeout di sicurezza che rimuove il loader e mostra il contenuto (`window.__booted` controllato dopo 5-7 s).
- Reduced motion: camera ferma, niente rotazioni automatiche, interazione opzionale.
- Il contenuto testuale non dipende mai dal canvas.

## 5. Verifica

Screenshot a 1920, 1440, 768, 390 px; console senza errori/avvisi di deprecazione; test con WebGL disabilitato e con le librerie bloccate. Se l'ambiente di test non ha WebGL o non raggiunge il CDN, dichiaralo: non affermare che la scena "si vede" senza averla vista.
