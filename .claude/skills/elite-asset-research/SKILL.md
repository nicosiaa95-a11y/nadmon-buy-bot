---
name: elite-asset-research
description: Ricerca e selezione di asset di qualità con licenza verificata per siti e app - font (Google Fonts, Fontshare), HDRI e texture PBR (Poly Haven, ambientCG), modelli 3D (Quaternius, Kenney, Poly Haven), icone (Lucide, Phosphor), librerie e snippet da GitHub. Usala quando servono font, immagini, texture, modelli, icone o librerie per un progetto, o per verificare che gli asset usati si possano usare commercialmente.
---

# Elite Asset Research

Un asset senza licenza chiara non entra nel progetto.

## 1. Fonti preferite

Vedi `references/sources.md` per la tabella completa con licenze e URL. In sintesi:

| Tipo | Fonte | Licenza tipica |
|---|---|---|
| Font | Google Fonts | SIL OFL 1.1 / Apache 2.0 |
| Font | Fontshare (Indian Type Foundry) | ITF Free Font License (uso commerciale gratuito, non rivendibile) |
| HDRI, texture, modelli | Poly Haven | CC0 |
| Texture PBR | ambientCG | CC0 |
| Modelli low-poly, UI, audio | Kenney | CC0 |
| Modelli low-poly animati | Quaternius | CC0 |
| Icone | Lucide | ISC |
| Icone | Phosphor | MIT |
| Codice/librerie | GitHub | quella del repository (MIT, Apache, GPL…) |

## 2. Procedura di verifica

Per ogni asset:
1. Apri la pagina ufficiale dell'asset o del repository (non mirror o aggregatori).
2. Leggi la licenza attuale (file LICENSE, pagina licenza del sito). Le licenze possono cambiare: non fidarti della memoria.
3. Controlla: uso commerciale, modifica, ridistribuzione (es. font Fontshare non ridistribuibili come file sorgente in un repo pubblico), obbligo di attribuzione.
4. Registra in `ASSETS.md` del progetto: nome, fonte (URL), autore, licenza, data di verifica, file usati, modifiche fatte, attribuzione richiesta.
5. Se la licenza non è chiara o è "solo uso personale", scarta e cerca un'alternativa.

## 3. Sicurezza

- Non installare pacchetti npm/pip, script o plugin non verificati: controlla autore, download, data dell'ultimo rilascio, repository collegato, e leggi gli script di installazione (`postinstall`) prima di eseguirli.
- Fissa le versioni (package lock, URL CDN con versione esatta, eventualmente SRI).
- Scarica i file in una cartella dedicata e controllali prima di usarli; non eseguire codice contenuto negli asset.
- Se la rete dell'ambiente blocca una fonte, dillo e proponi un'alternativa raggiungibile; non inventare file.

## 4. Qualità

- Risoluzione adeguata (HDRI 2k-4k per riflessi, texture 1k-2k per web), formati web (WebP/AVIF, KTX2, GLB compresso).
- Coerenza stilistica tra asset di fonti diverse (stesso livello di dettaglio, stessa luce).
- Ottimizza dopo il download (gltf-transform, squoosh/sharp, subset dei font) e annota le modifiche.
