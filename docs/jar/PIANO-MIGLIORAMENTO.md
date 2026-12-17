# JAR Protocol: analisi del sito e piano di miglioramento

Data: 17/12/2026. Versione analizzata: commit `b429a4a` (cartella `site/`).
Fasi: **RICERCA ✅ · DIREZIONE ARTISTICA ✅ · PROGETTAZIONE ✅ · IMPLEMENTAZIONE ✅ · SCREENSHOT ✅ · CRITICA ✅ · CORREZIONE ✅ · VERIFICA FINALE ✅** (vedi sezione 7)

Ogni sezione è firmata dal ruolo (skill) che l'ha prodotta.
Il codice non è stato modificato.

---

## 1. Ricerca: cosa c'è oggi (creative-studio-orchestrator)

- **Soggetto**: launchpad per token su Solana. Ogni token nasce con un "jar", un vault on-chain che applica regole automatiche: lock, reward ai holder, burn, liquidità, beneficiari.
- **Pubblico**: creator di token e community crypto, abituati a pump.fun, Phantom, siti di meme coin e game UI.
- **Compito della pagina**: far capire in 10 secondi cosa fa il jar e portare a "Lancia un token".
- **Materiale del cliente**: mascotte con i pugni, mockup "Launch Token", poster "The Programmable Token Vault". Archiviati in `brand/`.
- **Stack attuale**:
  - HTML/CSS/JS statico, circa 97 KB di codice.
  - Three.js 0.187, GSAP 3.15.1, ScrollTrigger e Lenis 1.3.29 da jsDelivr.
  - Asset: `jar-mascot.webp` (240 KB), `og.jpg`.
- **Da non toccare**: nel sito non ci sono logica blockchain, firme o contratti (il simulatore non firma nulla). Il codice on-chain vive in un'altra chat/repo e resta fuori da questa revisione.

### QA del "prima" (visual-qa-master)

Screenshot reali a 1920, 1440, 768, 390 e 360 px, 7 punti di scroll ciascuno, in `docs/jar/qa-before/`.
Limiti del test:
- il CDN è bloccato in questo ambiente, quindi le librerie sono state servite da copie npm locali identiche;
- WebGL era software (SwiftShader).

| Controllo | Esito |
|---|---|
| Errori console / pagina | 0 a tutte le larghezze |
| Overflow orizzontale | 0 px a tutte le larghezze |
| Tempo prima di vedere il contenuto | **3,8-4,4 s** (loader con 1,3 s minimi + attesa font fino a 2,5 s) |
| Con CDN irraggiungibile | il loader resta **7 s** prima del fallback |

---

## 2. Punti deboli, in ordine di gravità

### Bloccanti
1. **La mascotte non è la protagonista** *(character-mascot-system, master-art-director)*.
   - L'hero mostra un barattolo di vetro 3D generico: senza braccia, senza pugni, senza occhi a fessura, senza sneaker.
   - È un personaggio diverso dalla mascotte approvata.
   - La mascotte vera compare solo, piccola, accanto alle FAQ.
   - Il cliente ha mandato un mockup dove la mascotte occupa un terzo dello schermo: il sito tradisce il riferimento.
2. **Testo coperto dal barattolo 3D su mobile e tablet** *(visual-qa-master)*.
   - A 390 e 768 px, nella sezione "Un jar. Quattro regole…", il barattolo luminoso passa sopra titolo e paragrafo, che diventano illeggibili.
   - Vedi `qa-before/sheet-390.jpg`, seconda colonna, e `sheet-768.jpg`.
3. **Il sito non somiglia al mockup** *(master-art-director)*.
   - Il riferimento è una console di gioco: pannelli numerati con cornice neon, icone per ogni riga, mascotte a sinistra, riepilogo a destra con CTA enorme "Crea Token", città notturna.
   - Il sito è una landing "space" scura e vuota, con testi piccoli e grigi.

### Gravi
4. **Look da AI generica** *(master-art-director)*:
   - gradiente viola-ciano su una sola parola del titolo ("Programmali.");
   - pianeta viola glow sempre nello stesso angolo in tutte le sezioni;
   - card dei moduli tutte uguali con metà superiore vuota;
   - griglia prospettica "synthwave" sotto tutto.
5. **Testo secondario troppo debole** *(typography-master)*.
   - Il colore `#a9a3d6` ha un contrasto sufficiente (7,6:1 sulle superfici), ma i paragrafi sono piccoli e di peso leggero, e su desktop "spariscono" accanto ai titoli enormi.
   - Le descrizioni dei passi e dei moduli sono a 11-12 px.
   - Il rapporto tra titolo e testo è sbilanciato.
6. **Font da cliché crypto** *(typography-master)*.
   - Unbounded è il font più usato nei siti di token degli ultimi anni.
   - Non richiama il logo "JAR" del cliente, che è un corsivo pesante e largo.
7. **Moduli in scroll orizzontale su desktop** *(advanced-motion-design)*.
   - La terza card è tagliata dal bordo.
   - Bisogna "scoprire" che lo scroll muove in orizzontale.
   - 6 card × 1 riga di testo non giustificano una sezione pinnata.
8. **Palette senza regole** *(design-system-architect)*.
   - 29 colori hex diversi nel CSS (5 viola/blu quasi uguali: `#7d6bff #6a7dff #6f9bff #7da3ff #8f6bff`).
   - 12 `backdrop-filter` e 41 `box-shadow`.
   - Raggi: 999px, 50%, 32, 20, 12, 10, 6 e 4 px senza gerarchia.
   - Gli stati `:focus-visible` compaiono solo 2 volte.
9. **Simulatore non dichiarato abbastanza** *(professional-web3-design)*.
   - "È un'anteprima" è scritto solo in un paragrafo.
   - Il pannello sembra un'app vera: manca un badge "Simulazione" fisso sul pannello e uno stile distinto (es. bordo tratteggiato).
   - Il riepilogo mostra "Commissione piattaforma 3%" come se fosse un dato reale (correzione: nella prima versione dell'analisi avevo scritto che mancava). Va chiesto al cliente se è reale; finché non lo conferma va marcato come esempio.

### Minori
10. Favicon WebP (non supportata ovunque); manca favicon SVG/PNG 32 e `apple-touch-icon` *(award-winning-frontend)*.
11. `og:image` con percorso relativo: alcune piattaforme richiedono l'URL assoluto *(award-winning-frontend)*.
12. Loader di 1,3 s minimi anche quando tutto è già pronto *(advanced-motion-design)*.
13. Nessun registro delle licenze (`ASSETS.md`); le librerie CDN non hanno SRI *(elite-asset-research)*.
14. Mockup e sito non concordano sulle chain: il mockup mostra Ethereum, Monad e Base, la FAQ dice "si parte da Solana". Domanda per il cliente *(professional-web3-design)*.

---

## 3. Direzione artistica: concept "Il Guardiano del Jar" (master-art-director)

> **Frase guida**: *la mascotte è il prodotto. Il sito è la sua console di comando.*

- **Riferimenti**:
  - splash screen e menu di picchiaduro e giochi mobile (selezione personaggio, pannelli HUD);
  - insegne neon di città notturne;
  - packaging dei barattoli ermetici (gancio metallico, etichetta).
- **Un solo elemento memorabile**: la mascotte a figura intera, enorme, illuminata come in una splash art, che "presenta" ogni sezione da sinistra. È sempre lo stesso personaggio, mai un barattolo generico.
- **Cosa resta disciplinato**: pannelli, griglia, testi. Niente glow su ogni bordo: il neon si accende solo sul pannello attivo o in hover, come nel mockup dove il bordo forte segna lo step corrente.
- **Come tratto il neon del cliente** (che è nella lista di veto): lo tengo perché è del brand, ma con qualità:
  - una sola sorgente di luce coerente (ciano da destra, magenta da sinistra, come sulla mascotte);
  - bordi a 1 px con luce solo sugli angoli;
  - superfici scure quasi opache invece del vetro sfocato ovunque.

### Palette (dalla mascotte, design-system-architect)
| Token | Hex | Ruolo | Contrasto su `#07051a` |
|---|---|---|---|
| `--ink-950` | `#07051a` | fondo | — |
| `--ink-800` | `#141033` | superficie pannelli | — |
| `--text` | `#f6e5fa` | testo principale | 16,7:1 |
| `--text-2` | `#c9bfe6` | testo secondario, più chiaro di `#a9a3d6` | 11,6:1 |
| `--neon-cyan` | `#4febfe` | accento primario, azioni, LED | 14,0:1 |
| `--neon-magenta` | `#d462fd` | accento secondario, burn, highlight | 6,7:1 |
| `--violet` | `#6a1e9a` | profondità, ombre colorate | (non per testo) |
| `--steel` | `#2c5386` | linee, cromo, bordi inattivi | (non per testo) |

Contrasti calcolati con la formula WCAG 2.1. Tutti superano AA (4,5:1).
Colori di stato separati dal brand: successo `#3ef0a8`, avviso `#ffc857`, errore `#ff5d73`.

### Tipografia (typography-master)
| Ruolo | Proposta | Perché | Licenza |
|---|---|---|---|
| Display | **Anybody** (variabile: larghezza 50-150, corsivo) | larga, pesante e inclinata come il logo "JAR"; l'asse width permette titoli espansi su desktop e compressi su mobile senza cambiare font | Google Fonts, OFL (da verificare) |
| Testo e UI | **Familjen Grotesk** | grottesco leggibile con carattere, cifre chiare | Google Fonts, OFL (da verificare) |
| Dati (indirizzi, hash) | **JetBrains Mono** | solo per indirizzi e valori tecnici | OFL (da verificare) |

Le alternative restano in valutazione: Big Shoulders Display, oppure Clash Display (Fontshare, non ridistribuibile).
Scala 1.333, corpo 18 px, `tabular-nums` su tutti i numeri. Titoli senza parole evidenziate in colore.

---

## 4. Progettazione

### 4.1 Storyboard (cinematic-web-design)

```
SCENA 1 · HERO "Il Guardiano"                  [campo medio, dal basso]
┌──────────────────────────────────────────────────────────────┐
│ [logo JAR]   Home Launch Vault Holders Rewards  [Connetti]   │
│                                                              │
│   ███ MASCOTTE ███      Non bloccare i tuoi token.           │
│   ███ (originale) █     Programmali.                         │
│   ███ su pedana LED     testo 2 righe                        │
│   città neon dietro     [Lancia un token]  [Come funziona]   │
└──────────────────────────────────────────────────────────────┘
Luce: rim ciano da destra, magenta da sinistra. Profondità: particelle/monete davanti, mascotte, città e pianeta dietro.

SCENA 2 · "Dentro il jar"                       [primo piano sul vetro]
La camera "entra" nel barattolo: le monete diventano le 4 regole
(Lock, Reward, Burn, Liquidità), una per schermata, con un'icona-moneta grande e una frase.
Mobile: le 4 regole come lista verticale, nessuna sovrapposizione con il testo.

SCENA 3 · "I sei moduli"                        [griglia 3×2, niente scroll orizzontale]
Pannelli HUD con icona-moneta; quello in hover si accende come lo step attivo del mockup.

SCENA 4 · "Launch Token" = il mockup del cliente, funzionante
┌────────────┬──────────────────────────────┬──────────────────┐
│ mascotte   │ ① Informazioni token         │ Riepilogo lancio │
│ (posa che  │ ② Blockchain e coppia        │ righe con icona  │
│ indica, se │ ③ Tokenomics e tasse         │ …                │
│ approvata) │ ④ Opzioni avanzate           │ [ CREA TOKEN ]   │
└────────────┴──────────────────────────────┴──────────────────┘
Badge fisso "SIMULAZIONE · nessuna transazione" + bordo tratteggiato sul riepilogo.

SCENA 5 · FAQ: mascotte piccola che "risponde", fumetto sulla domanda aperta.
SCENA 6 · Chiusura: mascotte a pugni alzati, CTA grande, social.
```

### 4.2 Motion (advanced-motion-design)
| Momento | Cosa si muove | Perché | Durata/easing | Reduced motion |
|---|---|---|---|---|
| Ingresso hero (l'unico momento orchestrato) | la pedana si accende, la mascotte scende con un piccolo atterraggio, si accendono gli occhi | presentare il personaggio | 900 ms, `expo.out` | immagine ferma già accesa |
| Scroll scena 2 | zoom nel vetro, monete che si separano nelle 4 regole | spiegare il prodotto | scrub 0,8 | 4 blocchi statici |
| Hover pannelli | bordo neon si accende | mostrare l'elemento attivo | 200 ms | nessuna transizione |
| Simulatore | step che si completano uno dopo l'altro | feedback | 250-400 ms | stati finali subito |
| Mascotte idle | respiro e galleggiamento di 4 px, LED che pulsano | vita | loop 4 s, fermo fuori schermo | fermo |

Il loader va tolto. Mostrare subito l'hero statico (immagine) e accendere il 3D quando è pronto. Senza CDN, contenuto visibile in meno di 1 s.

### 4.3 3D (immersive-3d-web)
- **La mascotte non si rifà in 3D con primitive.** Nella scena WebGL entra l'**immagine originale** su un piano con trasparenza, con particelle e luce attorno. Il 3D fa ambiente: pedana LED, monete in volo, pianeta, città.
- Il barattolo 3D attuale esce dall'hero. Si può tenere solo come "interno del jar" nella scena 2, se non contraddice la mascotte. Da decidere in fase di critica.
- Una versione 3D vera della mascotte (GLB riggato) va commissionata a un 3D artist con la scheda personaggio e approvata dal cliente. Specifica al punto 4.5.
- Fallback invariati e migliorati: niente WebGL o niente CDN → immagine hero completa e contenuto subito visibile.

### 4.4 Frontend e design system (award-winning-frontend, design-system-architect)
- `site/css/tokens.css` con i token del punto 3. Raggi in 3 livelli: controlli 10 px, pannelli 18 px, pill solo per i chip. 3 livelli di elevazione. `focus-visible` ciano su tutti gli elementi interattivi.
- Componenti da documentare in `docs/jar/DESIGN-SYSTEM.md`: pannello HUD (stati: inattivo, attivo, hover, simulazione), bottone primario/secondario, chip, slider, barra di ripartizione, riga del riepilogo, badge di stato, accordion FAQ.
- Pagina "kitchen sink" per controllarli tutti.
- Favicon SVG e PNG da 32 px, `apple-touch-icon`, OG assoluto, SRI sulle librerie CDN e `ASSETS.md` con le licenze.

### 4.5 Asset (elite-asset-research, cinematic-web-design)
| Asset | Stato | Come |
|---|---|---|
| Mascotte "pugni alzati" | ✅ c'è (originale + scontorno) | già in uso, va confermato lo scontorno |
| Mascotte "indica" (dal mockup) | ⚠️ esiste solo dentro il mockup, a bassa risoluzione | serve il file originale dal cliente, o una nuova illustrazione con scheda di produzione e approvazione |
| Sfondo città neon notturna (hero/launch) | ❌ manca | scheda sotto; nel frattempo un segnaposto dichiarato (sfumatura e skyline SVG semplice) |
| Icone UI (razzo, lucchetto, regalo, fiamma, livelli) | da scegliere | **Lucide** (ISC) o **Phosphor** (MIT), da verificare |
| Font | da scaricare | Google Fonts, licenza da verificare e registrare in `ASSETS.md` |
| HDRI per riflessi del 3D | facoltativo | Poly Haven, CC0 |

```
ASSET: hero-city-01
Uso: sfondo hero e launch, desktop 3840×2160 + crop mobile 1080×1920
Livelli separati: cielo e pianeta / skyline lontano / edifici vicini con insegne / foschia
Inquadratura: dal basso, orizzonte al 30% dell'altezza, spazio libero a destra per i testi
Luce: notte, insegne ciano #4febfe e magenta #d462fd, foschia viola #6a1e9a
Stile: coerente con la mascotte (splash art digitale, rim light, nessun contorno nero)
Da evitare: loghi o marchi reali, testo leggibile sulle insegne, figure umane
```

```
ASSET: mascot-pointing-01 (richiede approvazione)
Soggetto: mascotte JAR secondo brand/characters/jar/CHARACTER.md, posa del mockup:
mano destra che indica lo spettatore, sinistra a pugno. Nessuna altra modifica.
Formato: PNG trasparente 2400 px di lato, più WebP 1200 px
```

### 4.6 Web3 (professional-web3-design)
- Badge "Simulazione" permanente sul launchpad, bordo tratteggiato, CTA "Simula il lancio" (mai "Crea token" finché non c'è l'app vera).
- Nel modale, gli stati dello step "Firma la transazione" vanno etichettati come simulati.
- **Da chiedere al cliente prima di mostrarli**:
  - fee piattaforma 3%: è reale o no?
  - chain supportate: Solana sola, o anche Ethereum, Monad, Base come nel mockup?
  - link all'app, social, indirizzo del contratto e audit.
- Nessun numero inventato (holder, TVL, volumi).

---

## 5. Piano di lavoro (fasi successive)

| # | Lavoro | Skill responsabili | Risultato |
|---|---|---|---|
| 1 | Conferme del cliente (domande sotto) | orchestrator | decisioni bloccate |
| 2 | Token, font, icone, `ASSETS.md` | design-system-architect, typography-master, elite-asset-research | `tokens.css`, licenze verificate |
| 3 | Hero con la mascotte originale, senza loader | award-winning-frontend, character-mascot-system, advanced-motion-design | scena 1 completa |
| 4 | Launch Token in stile mockup | award-winning-frontend, professional-web3-design | scena 4 completa |
| 5 | Scene 2, 3, 5, 6 e scena 3D d'ambiente | immersive-3d-web, cinematic-web-design | pagina completa |
| 6 | Screenshot a 5 larghezze, critica, correzione (almeno 2 cicli) | visual-qa-master, master-art-director | `docs/jar/qa-after/` |
| 7 | Verifica finale: console, tastiera, reduced motion, senza WebGL, senza CDN, accessibilità | visual-qa-master, accessibility-review | report finale e aggiornamento artifact |

## 6. Domande per il cliente
1. Posso fare della mascotte la protagonista dell'hero al posto del barattolo 3D attuale?
2. Hai il file originale della mascotte che indica (quella del mockup)? Altrimenti va prodotta: la approvi prima tu.
3. La fee piattaforma del 3% è un dato reale da mostrare?
4. Chain: solo Solana al lancio, o anche quelle del mockup?
5. Hai già link dell'app, social, contratto e audit?
6. Font: va bene la proposta Anybody + Familjen Grotesk, o il logo usa un font specifico che vuoi mantenere?

---

## 7. Esecuzione (17/12/2026, carta bianca del cliente)

Risposte alle domande, decise in modo prudente in assenza di risposta:
1. Mascotte protagonista: **sì**, l'originale approvato, mai ricostruito.
2. Posa che indica: **non prodotta** (manca il file originale; servirà approvazione).
3. Fee 3%: mostrata **solo come "esempio"** dentro la simulazione.
4. Chain: Solana attiva, Ethereum/Monad/Base **"presto"** e non selezionabili (coerente con la FAQ).
5. Link: restano vuoti in `APP_URL` / `SOCIAL`.
6. Font: Anybody + Familjen Grotesk (licenze OFL verificate sul repo ufficiale Google Fonts).

Cosa è stato fatto:
- Riscritti `index.html`, `css/tokens.css`, `css/site.css`, `js/app.js`, `js/scene.js`; rimosso `styles.css`.
- Tolti preloader, GSAP e Lenis: la pagina non dipende più da CDN per apparire. Three.js solo come miglioramento, caricato dopo.
- Hero: mascotte originale sul piedistallo LED, monete del jar in orbita reale (davanti e dietro, due canvas), pianeta, skyline segnaposto.
- Sezione "steps" assorbita dalla console Launch Token in stile mockup (4 pannelli numerati, riepilogo con icone, CTA grande), badge "Simulazione" fisso e riepilogo con bordo tratteggiato.
- Moduli con interruttori, regole con moneta che cambia colore e icona, FAQ, chiusura con mascotte.
- Favicon SVG/PNG, apple-touch-icon, `ASSETS.md` con le licenze.

Verifica (screenshot in `qa-after/`, stesso metodo e stessi limiti del "prima"):
| Controllo | Prima | Dopo |
|---|---|---|
| Contenuto visibile | 3,8-4,4 s (7 s senza CDN) | ~1 s con intro, 0,3 s con riduci movimento, ~1 s senza CDN |
| Errori di pagina | 0 | 0 |
| Overflow orizzontale | 0 | 0 a 1920/1440/768/390/360 |
| Testo coperto dal 3D su mobile | sì | no |
| Senza WebGL / senza CDN | loader 7 s | pagina completa, solo senza monete in orbita |
| Tastiera | ok | focus visibile su tutti i controlli, dialogo con trappola del focus ed Esc |

Difetti trovati e corretti durante il ciclo critica → correzione:
- "Programmali." usciva dallo schermo → dimensione legata alla colonna (container query).
- Monete davanti a titolo, pulsante e occhi della mascotte → livelli riordinati e orbite su due anelli (scarpe e sopra il coperchio).
- Mascotte del launchpad sopra i pannelli → spostata dietro.
- Bordo netto dello skyline su tablet/mobile → maschera sfumata.
- Passo "Blocco token del dev" visibile anche a blocco spento → corretto.

Ancora da fare (serve il cliente o un illustratore):
- Illustrazione `hero-city-01` al posto dello skyline generato in codice.
- Posa "indica" della mascotte, se approvata.
- Dati reali: link app/social, fee, contratto, audit; dominio per `og:image` assoluto.
- Verifica su GPU reale e dispositivi fisici (qui WebGL era software).
