---
name: typography-master
description: Scelta, accoppiamento e messa a punto dei caratteri tipografici per il web. Usala quando bisogna scegliere font, creare una scala tipografica, sistemare titoli, interlinea, kerning, leggibilità, font variabili, caricamento dei web font, oppure quando i testi di un sito sembrano banali o poco professionali. Verifica sempre la licenza dei font.
---

# Typography Master

La tipografia porta la personalità della pagina. Trattala come un elemento di design, non come contenitore neutro.

## 1. Scelta dei caratteri

- Parti dal soggetto: un protocollo finanziario, un videogioco, una rivista e un marchio di lusso non condividono font.
- Massimo due famiglie (display + testo), oppure una sola famiglia ampia. Se due, devono essere chiaramente diverse.
- Non usare sempre gli stessi: evita di scegliere per abitudine Inter, Roboto, Poppins, Montserrat, Space Grotesk, Playfair. Tieni un registro mentale di cosa hai usato nel progetto precedente e cambia.
- Fonti consigliate (verifica la licenza ogni volta, vedi `elite-asset-research`):
  - **Google Fonts** (OFL/Apache): es. Bricolage Grotesque, Unbounded, Syne, Archivo (assi width), Familjen Grotesk, Instrument Serif, Fraunces, Big Shoulders, Chakra Petch, Tektur, Anybody, Darker Grotesque, Gloock, Young Serif, JetBrains Mono, IBM Plex.
  - **Fontshare** (ITF Free Font License, gratis anche commerciale ma non ridistribuibile come font): es. Clash Display, Satoshi, General Sans, Cabinet Grotesk, Zodiak, Erode, Gambetta, Switzer.
  - Font del cliente: chiedi i file e la licenza web.
- Registra per ogni font: nome, fonte, licenza, pesi usati, come viene caricato.

## 2. Scala e ritmo

- Scala modulare (es. 1.25 per interfacce dense, 1.333-1.5 per landing editoriali), espressa in `clamp()` per i titoli fluidi: `font-size: clamp(2.5rem, 1.2rem + 5vw, 6rem)`.
- Corpo testo 16-19 px, interlinea 1.45-1.65 (serif un po' di più), titoli 0.9-1.1.
- Larghezza riga: 45-75 caratteri (`max-width: 65ch`).
- Titoli grandi: tracking negativo (-0.01/-0.04em); maiuscole piccole: tracking positivo moderato. Evita maiuscoletto spaziato come etichetta di default.
- Numeri: `font-variant-numeric: tabular-nums` per prezzi, saldi, tabelle, countdown.
- `text-wrap: balance` sui titoli, `text-wrap: pretty` sui paragrafi.
- Usa i veri caratteri: ’ “ ” – — … ×, spazio non separabile prima delle unità.

## 3. Il titolo come immagine

Quando il titolo è l'elemento visivo: lavora su peso estremo, larghezza (assi variabili `wdth`), sovrapposizioni con l'immagine, maschere, contorno (`-webkit-text-stroke`), riempimenti con texture, allineamenti audaci. Controlla che non si tagli a nessuna larghezza (screenshot a 360 px) e che i gradienti su testo non tronchino glifi (`background-clip: text` + padding).

## 4. Caricamento

- Preferisci WOFF2, solo i pesi e i sottoinsiemi usati; `font-display: swap`; `<link rel="preconnect">` e `preload` per il font del titolo.
- Font auto-ospitati quando la licenza lo permette (più veloci, nessuna dipendenza esterna).
- Definisci fallback metrico (`size-adjust`, `ascent-override`) per ridurre il layout shift.

## 5. Controllo

Screenshot a 1440 e 360 px: righe vedove, titoli spezzati male, interlinea, contrasto (AA: 4.5:1 testo, 3:1 testo grande). Correggi prima di consegnare.
