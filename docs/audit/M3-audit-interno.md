# Audit interno M3 — `jar_launchpad`, graduation su Raydium, auto-liquidità e buyback JAR

> Revisione **interna**, 18/12/2026, sul codice dei commit F3-1 (`a7b74dd`), F3-2 (`7d20991`), F3-3 (`f774c9d`) e della correzione M3-02.
> Per decisione del proprietario (ADR 0006) non ci sarà un audit indipendente. Questa revisione è fatta dallo stesso assistente che ha scritto il codice: **non è indipendente**. Prima del mainnet restano obbligatori i controlli compensativi dell'ADR 0006.

## Perimetro e metodo
- **Codice:**
  - `programs/jar_launchpad` (create_launch, buy, sell, graduate, `raydium.rs`);
  - `programs/jar_tax_engine` (add_liquidity, buyback_jar, burn_jar_share, `cpmm.rs`);
  - le modifiche a `jar_governance` (`fee_receiver`, `jar_mint` fissato una sola volta);
  - `crates/jar_common/src/curve.rs`.
- **Revisione manuale di ogni istruzione:**
  - firmatari;
  - owner, indirizzo e seed degli account, compresi quelli di Raydium letti a posizioni fisse;
  - CPI verso Raydium e chi le firma;
  - controlli prima e dopo ogni CPI;
  - aritmetica e arrotondamenti della curva;
  - conti duplicati e donazioni;
  - comportamento con la pausa.
- **Linter:** `program_autofixer` (Solana MCP) su tutto il codice nuovo. Restano solo falsi positivi "unchecked-arithmetic" su prodotti in `u128`, che non possono traboccare.
- **Test sui `.so` reali e sul programma Raydium CPMM di devnet:**

  | Area | Test |
  |---|---|
  | launchpad | 16 |
  | graduation | 9 |
  | auto-liquidità | 8 |
  | buyback | 8 |
  | campagna 2 | 2 |

- **Prova di mutazione:**
  - F3-1: 6/6 mutanti rilevati;
  - graduation: 8/8 mutanti significativi rilevati (un mutante equivalente, ADR 0009);
  - F3-3: 12/12 mutanti rilevati.
- **Campagna 2** (`tests/integration/tests/campaign2.rs`): fuzzing a stati su cinque programmi insieme, con il Raydium reale. Copre:
  - acquisti e vendite;
  - trasferimenti;
  - graduation;
  - scambi sul pool;
  - harvest e distribute;
  - auto-liquidità e buyback;
  - scelta del token JAR;
  - pause e salti di tempo;
  - cinque tipi di attacco con account sostituiti.

  Le invarianti si controllano dopo ogni operazione (vedi l'intestazione del file). Risultato: **300 sequenze da 40–120 operazioni, nessuna violazione** (vedi M3-06).

  Operazioni riuscite nella campagna completa (7 min 51 s): 1024 acquisti, 273 vendite, 363 trasferimenti, 487 curve esaurite, 471 graduation, 195 scambi sul pool, 909 raccolte di tasse, 338 auto-liquidità, 107 buyback, 84 burn della quota JAR, 188 token JAR fissati, 541 pause, 2192 attacchi respinti.

  **Estensione F3-4 (ADR 0011).** La campagna aggiunge il buyback dal tesoro SOL (`SolBuyback`), due attacchi (tesoro sostituito nell'acquisto, buyback verso il conto dell'utente), l'invariante I14 (il tesoro scende solo con il buyback) e una modalità in cui la finestra anti-sniper è attiva (commissione alta e tetto di 1M token verificati a ogni acquisto). Nuova campagna completa (300 sequenze, 7 min 31 s), **nessuna violazione**: 917 acquisti, 252 vendite, 296 trasferimenti, 472 curve esaurite, 423 graduation, 135 scambi sul pool, 737 raccolte di tasse, 251 auto-liquidità, 95 buyback, 179 buyback dal tesoro SOL, 61 burn della quota JAR, 155 token JAR fissati, 529 pause, 2002 attacchi respinti.

## Risultati

| ID | Gravità | Stato | Titolo |
|---|---|---|---|
| M3-01 | **Media** (design) | Accettato, da verificare prima del mainnet | Dipendenza da Raydium CPMM, un programma aggiornabile da terzi |
| M3-02 | Bassa | **Corretto** | Nessuno poteva fermare auto-liquidità e buyback in un'emergenza |
| M3-03 | Bassa | Documentato | Le quote liquidità e JAR restano ferme se Raydium disattiva il pool |
| M3-04 | Info | Documentato | La scelta del token JAR è un atto di fiducia nell'admin, una sola volta |
| M3-05 | Info | Documentato | Gli scambi del motore pagano la tassa del token stesso |
| M3-06 | Info | Corretto (18/12/2026) | La campagna 2 usa LiteSVM e non Trident; ora copre anche lock JAR e ricompense |
| M3-07 | Info | Documentato | Il prezzo del pool parte l'1,3% sopra l'ultimo prezzo della curva |
| M3-08 | Info | Documentato | Polvere di WSOL e affitto vanno a chi chiama; le donazioni tornano a chi le fa |
| M3-09 | **Alta** (funzionale) | **Corretto** | La graduation falliva su un cluster reale: margine per gli affitti tarato su LiteSVM |

### M3-01 — Dipendenza da Raydium CPMM (Media, accettato)
**Problema.** L'indirizzo di Raydium CPMM è fisso nel codice, ma il programma Raydium è aggiornabile dai suoi proprietari. Se fosse aggiornato in modo malevolo o con un bug:
- **Alla graduation** la PDA del lancio firma la creazione del pool e consegna tutti i SOL raccolti e i token riservati: il danno massimo è il valore di un lancio.
- **Nell'auto-liquidità e nel buyback** il danno è limitato da controlli fatti *dopo* la CPI. Il conto del motore non può scendere più del lotto (`used ≤ lot`, al massimo lo 0,2% della riserva del pool). Il motore deve restare solvibile. Il conto del motore per JAR deve tornare al saldo iniziale. Se un controllo fallisce, la transazione si annulla per intero: per ogni chiamata si rischia al massimo un lotto, mai i secchi degli altri, né le quote del creatore o delle ricompense.

**Raccomandazioni (prima del mainnet).**
1. Verificare su mainnet l'indirizzo, l'autorità di upgrade (multisig e timelock di Raydium) e la configurazione del pool.
2. Monitorare gli upgrade di Raydium e, a un upgrade non annunciato, mettere in pausa il modulo launchpad (nuovi acquisti) e il modulo Tax Engine (vedi M3-02).

La graduation resta permissionless e senza pausa (I7). Il proprietario accetta il rischio residuo.

### M3-02 — Arresto di emergenza (Bassa, corretto)
**Problema.** `add_liquidity` e `buyback_jar` non leggevano alcuna pausa. Esisteva l'account di pausa `MODULE_TAX` della governance, ma nessun programma lo usava. In un incidente su Raydium (M3-01) nessuno poteva fermare gli scambi del motore.

**Correzione.** Le due istruzioni leggono la pausa `MODULE_TAX` e falliscono con `Paused`. Valgono le regole di tutte le pause:
- la dichiarano i guardian a soglia;
- ha una scadenza;
- l'admin non può revocarla.

Non tocca fondi degli utenti, quindi I7 non si applica. `burn_jar_share` resta sempre possibile, perché non fa scambi.

**Test.** `pausa_dei_guardian_ferma_l_auto_liquidita`, `pausa_dei_guardian_ferma_il_buyback` e la campagna 2 (operazione `Pause { tax: true }`). Prima della correzione i due test fallivano.

### M3-03 — Pool disattivato (Bassa, documentato)
Se Raydium disattiva per sempre scambi o depositi su un pool, le quote liquidità e JAR di quel token restano nel motore, ferme ma al sicuro: la solvibilità resta verificata. Non è un fondo degli utenti. Una via d'uscita alternativa, per esempio il burn diretto della quota liquidità, richiederebbe una nuova decisione del proprietario.

### M3-04 — Scelta del token JAR (Info)
L'admin propone il token JAR una sola volta. Un admin in malafede potrebbe scegliere un token graduato qualsiasi, magari il suo, e far comprare quel token con i buyback. Le mitigazioni:
- timelock;
- veto dei guardian;
- il token deve essere graduato sul launchpad;
- la scelta è irreversibile, quindi non si può ripetere.

**Raccomandazione:** i guardian verificano l'indirizzo durante il timelock.

### M3-05 — Tassa sugli scambi del motore (Info)
I token che il motore manda al pool pagano la tassa del token, dall'1 al 10%. Quella tassa viene trattenuta sul vault del pool e rientra nel motore al prossimo harvest. Non è una perdita, ma una parte di ogni lotto gira in cerchio. Le quote vengono quindi consumate un po' più lentamente di quanto dica il secchio.

### M3-06 — Copertura del fuzzer (Info, corretto)
Trident 0.12 carica solo programmi SBPFv0 (M1-08) e non permette di caricare il binario Raydium insieme ai programmi JAR in modo fedele. Per questo la campagna 2 gira in LiteSVM sui **`.so` SBPFv3 che vanno su devnet**: chiude M1-08 per i programmi coperti.

Proptest genera le sequenze; il numero di casi si sceglie con `CAMPAIGN_CASES`:
- in `cargo test` si eseguono 8 casi più lo scenario guidato del ciclo completo;
- la campagna completa ne esegue 300.

**Estensione del 18/12/2026 (M2-06).** La campagna 2 carica anche `jar_vault` e aggiunge: lock in modalità JAR con durata casuale, ritiro (prima dello sblocco deve fallire, dopo deve riuscire anche in pausa e senza tassa), `sweep_jar_owed`, raccolta delle tasse anche dal `lock_vault`, pubblicazione dei periodi con `jar-snapshot` sui saldi reali, claim (deve riuscire nella finestra, per intero, una sola volta), chiusura del periodo, chiusura della ricevuta (un estraneo non può prendersi la rent). Due nuovi attacchi: ritiro del lock di un altro utente e claim della riga di un altro. Invarianti nuove dopo ogni operazione: I1 dei lock JAR, `total_locked` uguale alla somma delle posizioni, I4, `claimed` uguale alla somma delle righe riscosse, `rewards_reserved` uguale alla somma dei periodi attivi.

Prima campagna estesa: **2000 sequenze da 40–120 operazioni (build release, 2 min 18 s), nessuna violazione**. Operazioni riuscite: 5755 acquisti, 1253 vendite, 1049 trasferimenti, 2964 curve esaurite, 2110 graduation, 363 scambi sul pool, 3242 raccolte di tasse, 722 auto-liquidità, 165 buyback, 485 buyback dal tesoro SOL, 127 burn della quota JAR, 579 token JAR fissati, 2260 pause, 1422 lock JAR, 244 ritiri, 223 sweep, 877 periodi pubblicati, 181 claim, 58 periodi chiusi, 8938 attacchi respinti. La chiusura delle ricevute capita di rado nelle sequenze casuali (serve claim, poi 30 giorni, poi chiusura): la coprono lo scenario guidato `campagna_ciclo_completo`, il test LiteSVM `m2_04_*` e il test su Surfpool.

Durante l'estensione la campagna ha trovato un solo errore, **nel test e non nei programmi**: il test chiedeva a `jar-snapshot` un periodo di durata zero, che il tool giustamente rifiuta (`InvalidPeriod`).

### M3-07 — Salto di prezzo alla graduation (Info)
Il pool apre circa l'1,3% sopra l'ultimo prezzo della curva. Chi compra alla fine della curva e rivende sul pool paga una commissione dello 0,25% e la tassa del token (almeno 1%): il margine è quasi nullo. Vedi ADR 0009.

### M3-08 — Polvere e donazioni (Info)
I conti temporanei WSOL e LP si chiudono a favore di chi chiama. Chi dona WSOL al conto temporaneo se lo ritrova o lo vede trasformato in liquidità o in JAR bruciati: nessuna perdita per il protocollo. Gli LP donati vengono bruciati e non bloccano l'istruzione (test `lp_donati_al_motore_non_bloccano`).

### M3-09 — Margine della graduation tarato su LiteSVM (Alta, corretto)
Trovato dai test on-chain dell'app (F4-1) su `solana-test-validator`. La graduation tratteneva un margine fisso di 0,025 SOL per gli account che Raydium crea a spese della PDA del lancio. LiteSVM 0.18 usa però un affitto più basso di quello reale: per esempio l'account delle osservazioni (4075 byte) costa 0,0108 SOL in LiteSVM e 0,0293 SOL su mainnet e devnet. Su un cluster vero servivano ≈ 0,044 SOL, quindi la commissione di creazione del pool (0,15 SOL) non si poteva pagare e **ogni graduation sarebbe fallita**. I fondi non si sarebbero persi (dopo 7 giorni la valvola di sicurezza riapre le vendite), ma nessun token avrebbe raggiunto Raydium.

Correzione: `raydium::rent_reserve` calcola il margine con il sysvar `Rent` del cluster (affitto di ogni account in `POOL_ACCOUNT_SIZES` + 0,005 SOL). Verifica: test on-chain `uno sniper riempie la curva… poi graduation su Raydium` su validatore reale; il test LiteSVM confronta i SOL del pool con la stessa formula. Lezione: ogni importo che dipende dall'affitto va provato anche su un validatore reale, non solo in LiteSVM.

## Verifiche senza esito negativo (sintesi)
- **I10 (custodia della curva):** controllata on-chain dopo ogni buy e sell, e dalla campagna 2 dopo ogni operazione.
- **I13 (LP mai detenuti):** l'offerta del mint LP è 0 dopo la graduation e dopo ogni auto-liquidità. La curva è vuota dopo la graduation.
- **Nessuno sposta i fondi degli utenti:** nella campagna 2 nessuna operazione non firmata da un utente ha mai cambiato i suoi saldi.
- **Liveness (I7):** ogni vendita valida sulla curva è riuscita, anche in pausa. Ogni graduation di una curva esaurita è riuscita.
- **Attacchi con account sostituiti, tutti respinti senza effetti:**
  - vendita dei token di un altro utente;
  - commissione dell'acquisto dirottata;
  - commissione della graduation dirottata;
  - auto-liquidità verso un conto utente;
  - buyback verso un conto dell'attaccante;
  - tesoro del buyback sostituito in un acquisto (F3-4);
  - buyback dal tesoro SOL verso un conto dell'utente (F3-4).
- **Pool:** l'indirizzo del pool viene dal `Launch` graduato. Vault, mint LP e observation si confrontano con lo stato del pool. Programma e configurazione Raydium hanno indirizzo e owner fissi.
- **Commissioni:** metà va a `Config.fee_receiver`, che cambia solo con il timelock, e metà al tesoro del buyback JAR, che spende solo `buyback_jar_with_sol` (ADR 0011).
- **Token JAR:** fissabile una sola volta e solo se graduato. La governance verifica l'indirizzo PDA e l'owner del `Launch`, oltre allo stato.
