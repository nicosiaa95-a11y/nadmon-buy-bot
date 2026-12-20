# Come è fatto The Last Degen, spiegato semplice

> **Nomi.** Il progetto si chiama **The Last Degen**. "JAR" è il nome provvisorio del token del
> protocollo (quello ricomprato e bruciato con le commissioni): cambierà quando avrai scelto il nome.
> Nei documenti tecnici e nel codice compare ancora "JAR" (per esempio `jar_vault`): sono nomi
> interni che l'utente non vede e che non conviene cambiare.

Questa guida spiega che cosa fa ogni parte del progetto e come le parti si collegano. Serve per
decidere le modifiche. I dettagli tecnici sono negli altri documenti di `docs/`.

## L'idea in una riga

Chiunque crea un token con una tassa scelta da lui. Il token nasce su una curva di prezzo e poi
passa da solo su Raydium. Nessuno, nemmeno chi gestisce JAR, può toccare i soldi depositati dagli
utenti.

## Le tre parti

```
  ┌────────────────────────────┐
  │  SITO (web/)               │  quello che vede l'utente: legge la blockchain e prepara
  │  pagine, pulsanti, wallet  │  le transazioni da firmare. Non ha un server né un database.
  └─────────────┬──────────────┘
                │ transazioni firmate dal wallet
  ┌─────────────▼──────────────┐
  │  PROGRAMMI (programs/)     │  le regole vere, scritte sulla blockchain Solana.
  │  5 programmi               │  Il sito può cambiare, queste regole no.
  └─────────────┬──────────────┘
                │
  ┌─────────────▼──────────────┐
  │  STRUMENTI (tools/)        │  calcolo delle ricompense dei detentori, fatto fuori dalla
  │  jar-snapshot              │  blockchain e verificabile da chiunque.
  └────────────────────────────┘
```

## I 5 programmi (il cuore)

Pensali come 5 casseforti, ognuna con le sue regole.

| Programma | A cosa serve | Cosa fa l'utente |
|---|---|---|
| **Creazione token** (`jar_factory`) | Crea il token con nome, simbolo, tassa e divisione della tassa. Dopo la creazione non si cambia più nulla, tranne i link (sito, Telegram, X). | Crea un token, cambia i link |
| **Lancio** (`jar_launchpad`) | La curva di prezzo: si compra e si vende con SOL. Quando la curva è piena, il token passa su Raydium e i token LP vengono bruciati: la liquidità resta lì per sempre. | Compra, vende, avvia il passaggio su Raydium |
| **Vault** (`jar_vault`) | Blocca i token fino a una data (anche a favore di un altro, anche con sblocco graduale) e li brucia. | Blocca, preleva allo sblocco, brucia |
| **Motore delle tasse** (`jar_tax_engine`) | Raccoglie la tassa del token e la divide: buyback di JAR, token bruciati, ricompense ai detentori, quota del creatore, liquidità. Tiene anche il tesoro in SOL che compra JAR e lo brucia. | Raccoglie le tasse, riscuote quota e ricompense |
| **Governance** (`jar_governance`) | Chi è l'amministratore, chi sono i guardian, chi riceve le commissioni, chi pubblica le ricompense. Ogni modifica aspetta 48 ore e 2 guardian su 3 possono bloccarla. I guardian possono mettere in pausa per 72 ore al massimo. | Niente: la usa solo chi gestisce JAR |

`crates/jar_common` contiene i pezzi comuni: costanti, calcolo dello sblocco graduale, prove di Merkle.

## Il percorso di un token

1. **Creazione.** Il creatore sceglie la tassa (dall'1 al 10% su ogni trasferimento) e come
   dividerla in 4 parti. Costo: circa 0,025 SOL di rete.
2. **Curva.** 793,1 milioni di token su 1 miliardo sono in vendita. Il prezzo sale a ogni acquisto.
   Commissione dell'1% su acquisti e vendite: metà a chi riceve le commissioni, metà al buyback di JAR.
3. **Anti-sniper, primi 30 minuti.** La commissione d'acquisto parte dal 50% e scende fino all'1%.
   Nessun acquisto può superare 1 milione di token. Tutto l'extra va al buyback di JAR.
4. **Passaggio su Raydium.** Quando la curva è piena, chiunque può avviarlo. Commissione dell'1,5%,
   metà al buyback di JAR. I token rimasti e i SOL vanno nel pool Raydium, i token LP vengono bruciati.
5. **Vita del token.** Ogni trasferimento paga la tassa del creatore. Chiunque può raccoglierla e
   dividerla.

## Dove vanno i soldi

| Soldi | Dove finiscono | Chi li può spostare |
|---|---|---|
| SOL sulla curva | nel conto della curva, poi nel pool Raydium | solo le regole del programma |
| Token bloccati | nel vault | solo il beneficiario, alla data di sblocco |
| Tassa del token | nel motore delle tasse, divisa in 5 parti | ognuno solo la sua parte |
| Commissioni del lancio | metà a chi riceve le commissioni, metà al tesoro del buyback | il tesoro esce solo per comprare JAR e bruciarlo |
| Liquidità su Raydium | nel pool | nessuno: i token LP sono bruciati |

## Le ricompense ai detentori

1. Una parte della tassa si accumula per i detentori.
2. A periodi, lo strumento `tools/snapshot` calcola quanto spetta a ogni wallet in base al saldo
   medio del periodo. Chi compra all'ultimo minuto prende quasi zero. I token bloccati contano per
   chi li riceverà.
3. Chi è stato scelto dalla governance per questo compito pubblica sulla blockchain solo
   l'impronta (radice di Merkle) e il totale.
4. Per 24 ore i guardian possono annullare un periodo sbagliato.
5. Per i 30 giorni successivi ognuno riscuote la sua quota dal sito, senza tassa e una volta sola.
   Il sito controlla il file delle quote contro l'impronta pubblicata prima di far firmare.

Il publisher usa due comandi, nella cartella `web`:

- `npm run rewards -- prepara <token>`: ricostruisce i saldi dalla blockchain, calcola le quote e
  scrive i file nel sito (`web/public/rewards`);
- `npm run rewards -- pubblica <token> <periodo> --chiave <file>`: ricontrolla i file e pubblica
  l'impronta;
- `npm run rewards -- verifica <token> <periodo>`: lo può usare chiunque, soprattutto i guardian
  nelle 24 ore di contestazione. Rifà il calcolo dalla blockchain e dice se l'impronta pubblicata
  è onesta; se no, elenca i wallet con i saldi falsi.

Chi ha riscosso paga una piccola ricevuta (circa 0,0015 SOL) che impedisce di riscuotere due volte.
Finito il periodo, la pagina "Il mio wallet" permette di chiuderla e riavere quei SOL.

Il sito carica da solo il file dell'ultimo periodo. Limite noto: se qualcuno cambia il
proprietario di un conto del token senza trasferire token, il calcolo non lo vede.

## Il sito (`web/`)

| Pagina | Cosa mostra |
|---|---|
| Lanci (`/`) | tutti i token, con il barattolo che si riempie man mano che la curva avanza |
| Crea un token (`/crea`) | il modulo di creazione e il riepilogo di cosa si firma |
| Token (`/token/<indirizzo>`) | curva, anti-sniper, compra e vendi, passaggio su Raydium, tasse, ricompense, blocca, brucia, link |
| Il mio wallet (`/portafoglio`) | i tuoi token, i lock (anche quelli a tuo favore, con il prelievo), le quote da creatore, le ricompense aperte e i SOL delle ricevute da recuperare |
| Trasparenza (`/trasparenza`) | governance, modifiche in attesa con la data in cui diventano effettive, pause, tesoro del buyback, indirizzi dei programmi |

La parte grafica (le pagine in `web/src/app` e `web/src/components`) si può sostituire con un'altra.
La parte che parla con la blockchain va tenuta:

- `web/src/lib/actions.ts`: le transazioni;
- `web/src/lib/data.ts`: la lettura dei dati;
- `web/src/lib/rewards.ts`: le ricompense;
- `web/src/lib/curve.ts`: i preventivi;
- `web/src/clients`: generato in automatico dai programmi.

## Pubblicare su devnet

Nella cartella `web`: `npm run deploy -- --prova`. Lo script:

- rifiuta il mainnet e qualunque rete che non sia devnet o un validatore locale;
- usa chiavi di prova in `~/.jar-devnet` (fuori dal progetto, mai su git) e le crea se mancano;
- se mancano SOL di prova dice quanti ne servono (circa 7) e a quale indirizzo mandarli;
- pubblica i cinque programmi, prepara la governance e, con `--prova`, crea e compra un token
  di prova;
- scrive gli indirizzi pubblici in `deployments/devnet.json`.

Si può rilanciare quante volte si vuole: salta quello che è già fatto. Attenzione: le chiavi di
prova vivono nella macchina dove gira lo script. Se si perdono, su devnet basta generarne di
nuove (cambiano gli indirizzi dei programmi).

## Come è verificato

| Controllo | Dove | Cosa prova |
|---|---|---|
| Test dei programmi | `tests/integration`, `programs/*` | ogni regola, comprese quelle che devono rifiutare (181 test) |
| Test di attacco e invarianti | `tests/integration`, `trident-tests` | migliaia di sequenze casuali: nessun fondo esce senza permesso |
| Test del sito su blockchain locale | `web/tests/chain` | ogni pulsante funziona davvero su un validatore Solana e su Surfpool, con Raydium reale |
| Test unitari del sito | `web/tests/unit` | preventivi della curva e prove di Merkle identiche al calcolo in Rust |
| Test nel browser | `web/tests/e2e` | il sito usato come una persona, con un wallet di prova: crea, compra, blocca, brucia |
| Audit interni | `docs/audit` | tre revisioni (M1, M2, M3) con i problemi trovati e corretti |

## Cosa si può cambiare e quanto costa

| Tipo di modifica | Esempi | Cosa comporta |
|---|---|---|
| Solo grafica e testi | colori, pagine, il sito fatto con ChatGPT | basso: basta collegarlo a `web/src/lib` |
| Numeri delle regole | durata anti-sniper, tetto di 1 milione, commissioni, curva | medio: cambio nel programma, nei test e nei documenti |
| Nuove funzioni | nuovi tipi di lock, nuove destinazioni della tassa | alto: nuovo codice on-chain, nuovi test di attacco, nuovo audit interno |

Dimmi le modifiche che hai in mente: per ognuna ti dico in quale riga di questa tabella cade.
