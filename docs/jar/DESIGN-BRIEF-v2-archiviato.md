# JAR Protocol — Brief di design v2

> Il "prompt" che ho scritto per me prima di costruire il sito. Skill usate: frontend-design (direzione), design-system (token), ux-copy (testi), threejs-world (3D), design-critique e accessibility-review (controllo finale).

## Obiettivo

Chi apre il sito deve pensare in tre secondi: "questi hanno speso tantissimo". Il riferimento sono i siti di lancio dei prodotti di fascia alta: una scena 3D viva, scroll cinematografico, dettagli curati ovunque. Il materiale del cliente fissa la direzione visiva: spazio viola, neon ciano e magenta, Solana, la mascotte barattolo-robot. Si segue quella, ma con il livello di finitura di uno studio.

## L'idea centrale (dove spendere il coraggio)

**Il jar è un oggetto 3D vero che accompagna tutta la pagina.** Un barattolo di vetro (WebGL, vetro fisico con rifrazione) pieno di monete JAR luminose, sospeso su un anello neon. È fisso dietro il contenuto e lo scroll lo "programma":

| Momento dello scroll | Cosa fa il jar 3D |
|---|---|
| Hero | Ruota piano, le monete fluttuano dentro, segue il mouse |
| Lock | Il coperchio scende e si chiude con un anello ciano, le monete si fermano |
| Reward | Le monete escono a spirale verso l'esterno, come pagamenti agli holder |
| Burn | Le monete salgono e si dissolvono in scintille magenta |
| Liquidità | Le monete formano un flusso circolare continuo attorno al jar |
| Launch | Il jar si sposta di lato e lascia spazio al launchpad |

Tutto il resto della pagina resta disciplinato: tipografia forte, pannelli di vetro, nessuna decorazione inutile.

## Token (design-system)

**Colore**
- Void `#05041A`: sfondo, un indaco profondo e non nero
- Nebula `#140F3D`: superfici
- Violet `#9B5CFF`: colore del brand
- Cyan `#2EE6E6`: azione e "vivo"
- Magenta `#E040FB`: energia, burn
- Ice `#EEEBFF`: testo, con il grigio-viola `#A9A3D6` per i testi secondari

Gradiente Solana (cyan → violet → magenta) **solo** su azioni primarie, numeri chiave e la parola-marchio. Mai come decorazione di sfondo generica.

**Tipografia**
- Unbounded 800 per i titoli: larga e pesante come il logo. Titoli hero fino a 140px, tracking stretto.
- Manrope per testo e interfaccia.
- Scala 1.25: 14 / 16 / 18 / 22 / 28 / 36 / 46 / 72 / 140.

**Forma**: raggi 12 / 20 / 32 e 999 per i pulsanti. Vetro: blur 18px, bordo 1px viola al 20%.

**Movimento**: easing `cubic-bezier(.2,.8,.2,1)` per gli ingressi; durate 0.6s / 0.9s / 1.4s. Ogni movimento risponde allo scroll o al gesto; l'unico movimento autonomo è il jar che respira.

## Layout

```
[ preloader: il jar si riempie di monete 0→100% ]
┌──────────────────────────────────────────────┐
│ NAV vetro                                    │
│                                              │
│  NON BLOCCARE          ╭─────╮               │
│  I TUOI TOKEN.         │ JAR │ ← 3D, mouse   │
│  PROGRAMMALI.          ╰─────╯               │
│  [Lancia un token] [Guarda come funziona]    │
├──────── nastro scorrevole: moduli ───────────┤
│ STORIA FISSATA (pinned) — 4 capitoli         │
│  testo a sinistra · jar 3D che cambia stato  │
│  barra di avanzamento dei capitoli           │
├──────────────────────────────────────────────┤
│ MODULI: griglia di 6 card con bordo vivo,    │
│ inclinazione 3D al passaggio del mouse       │
├──────────────────────────────────────────────┤
│ 4 PASSI: linea che si disegna con lo scroll  │
├──────────────────────────────────────────────┤
│ LAUNCHPAD: form + riepilogo con bordo conico │
│ animato, numeri che contano, "Simula lancio" │
│ → sequenza di lancio animata                 │
├──────────────────────────────────────────────┤
│ MASCOTTE gigante + FAQ                       │
│ CHIUSURA: "JAR" enorme in outline, CTA       │
└──────────────────────────────────────────────┘
```

Allineamento a sinistra per il testo, il jar a destra. Su mobile il jar sta in alto, più piccolo e con meno particelle.

## Dettagli "da tanti soldi"

1. Preloader con contatore e jar che si riempie, poi una tendina che si apre.
2. Titolo hero rivelato parola per parola con maschera.
3. Bloom vero (post-processing) sul neon del jar e delle monete.
4. Smooth scroll (Lenis) e animazioni guidate dallo scroll (GSAP ScrollTrigger).
5. Pulsanti magnetici che seguono leggermente il cursore, con alone del cursore sui pannelli.
6. Card con bordo a gradiente conico che gira solo al passaggio del mouse.
7. Simulazione di lancio: passi che si completano uno dopo l'altro e "token in orbita".
8. Grana leggera sopra tutto, per un aspetto da film e non da template.

## Testi (ux-copy)

Frasi brevi, verbi attivi, niente slogan vuoti. Ogni pulsante dice cosa succede ("Lancia un token", "Simula il lancio"). Nessun numero inventato (TVL, utenti): dove servirebbero, si mostrano dati del lancio simulato.

## Livello minimo garantito (accessibility-review)

- Contrasto AA su tutti i testi, focus visibile e tutto usabile da tastiera.
- `prefers-reduced-motion`: niente smooth scroll né animazioni di scroll, jar fermo, tutto subito visibile.
- Se WebGL non c'è, si mostra l'immagine della mascotte al posto della scena 3D.
- Pixel ratio limitato, meno particelle su mobile, rendering in pausa quando la scheda non è visibile.

## Revisione del piano contro i default

- *Sfondo scuro con accento neon* è un default (tratto 2), ma qui è imposto dal brand del cliente: si tiene, con tre colori e la profondità del 3D invece di un accento piatto.
- *Card SaaS tutte uguali*: evitate. I moduli sono card, ma con colore proprio, icona luminosa e bordo vivo solo al passaggio del mouse; la storia usa capitoli a schermo intero, non card.
- *Etichette in maiuscolo sopra ogni titolo*: tolte. Nessun eyebrow, nessuna freccia "→" nei pulsanti.
- *Numerazione 01/02/03*: usata solo per i 4 passi del lancio, che sono davvero una sequenza.
