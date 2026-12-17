---
name: visual-qa-master
description: Controllo qualità visivo reale di siti e interfacce - screenshot automatici con Playwright a 1920, 1440, 768, 390 e 360 px, verifica di overflow, errori console, reduced motion, fallback senza WebGL o CDN, contrasto e confronto prima/dopo. Usala dopo ogni implementazione o modifica di UI, prima di dichiarare un design completato, o quando l'utente dice che non vede il sito o che qualcosa non funziona.
---

# Visual QA Master

Non dichiarare completato un design senza averlo effettivamente visualizzato e verificato.

## 1. Screenshot obbligatori

Usa lo script incluso (Playwright, Chromium preinstallato o `npx playwright`):

```bash
node .claude/skills/visual-qa-master/scripts/shoot.mjs <url-o-file.html> <cartella-output> [--full] [--reduced] [--block=cdn.jsdelivr.net]
```

Produce `w1920.png`, `w1440.png`, `w768.png`, `w390.png`, `w360.png` e un `report.json` con errori console, errori di pagina, richieste fallite e overflow orizzontale per ogni larghezza. Per file locali avvia prima un server (`python3 -m http.server`) o passa il percorso del file.

Poi **apri e guarda ogni immagine** (strumento di lettura immagini). Un report senza errori non significa che il design sia bello o corretto.

## 2. Checklist di critica

Per ogni larghezza:
- Gerarchia: l'elemento principale si capisce in 3 secondi?
- Testi: tagliati, sovrapposti, righe orfane, contrasto basso sopra immagini?
- Layout: overflow orizzontale, elementi fuori griglia, spazi incoerenti, elementi che coprono CTA?
- Immagini/mascotte: distorte, sfocate, tagliate, identità alterata?
- 3D/canvas: vuoto, nero, sovraesposto, oggetto che copre il contenuto?
- Stati: hover, focus-visible (naviga con Tab e cattura), modali aperte, errori.
- Motion: screenshot a più punti dello scroll; con `--reduced` tutto deve essere visibile.
- Fallback: con `--block=<cdn>` o WebGL assente la pagina deve restare leggibile.

Scrivi i difetti in ordine di gravità (bloccante, grave, minore), correggi, rifai gli screenshot. Ripeti finché non restano difetti bloccanti o gravi.

## 3. Prima/dopo

Salva gli screenshot di partenza in `qa/before/` e quelli finali in `qa/after/`; per confronti pixel usa un diff (es. `pixelmatch`) solo se utile.

## 4. Onestà del report

- Indica cosa non hai potuto verificare (es. "CDN bloccato nell'ambiente di test: verificato con librerie locali", "WebGL non disponibile nel browser headless").
- Non descrivere ciò che non hai visto. Allega o cita gli screenshot su cui basi il giudizio.
- Mostra all'utente almeno gli screenshot desktop e mobile finali.
