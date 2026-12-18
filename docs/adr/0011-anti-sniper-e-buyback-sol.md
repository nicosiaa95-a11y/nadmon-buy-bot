# ADR 0011 — Anti-sniper al lancio e buyback JAR con il 50% delle commissioni (F3-4)

Stato: accettato · Data: 18/12/2026 · Owner: Tokenomics Engineer, Rust Smart Contract Developer, Security Engineer

## Richiesta del proprietario
"Nessuno nella prima mezza ora può comprare più di un milione di token", con un sistema che scoraggi gli sniper. Inoltre "un agente AI che riceve parte delle commissioni della piattaforma: metà compra il token a mercato e lo brucia, l'altra metà manda piccole quantità a tutti gli utenti che fanno trading su pump.fun".

## Decisioni (18/12/2026)
1. **Anti-sniper: commissione che scende + tetto.** Sulla curva del launchpad, nei primi **30 minuti** dalla creazione del lancio (`SNIPER_WINDOW_SECS`):
   - la commissione d'acquisto parte dal **50%** (`SNIPER_START_FEE_BPS = 5000`) e scende in modo lineare, secondo per secondo, fino all'**1%** normale (`buy_fee_bps(elapsed)` in `jar_common::curve`);
   - un singolo acquisto non può ricevere più di **1 000 000 token** (`SNIPER_MAX_TOKENS`, errore `SniperCap`).
   Dopo i 30 minuti valgono le regole normali (1%, nessun tetto). Le vendite pagano sempre l'1%: chi ha comprato può uscire in ogni momento (I7). Il tempo è quello del cluster (`Clock`), non lo sceglie nessuno.
2. **La commissione extra degli sniper va al buyback & burn di JAR.** La parte oltre l'1% va per intero al tesoro del buyback.
3. **Il 50% delle commissioni della piattaforma va al buyback & burn di JAR** (`BUYBACK_SHARE_BPS = 5000`, `split_fee`): metà dell'1% su acquisti e vendite e metà dell'1,5% alla graduation. L'altra metà va a `Config.fee_receiver` come prima. La somma è sempre esatta, l'arrotondamento va al buyback.
4. **Niente "agente AI" con una chiave.** Il buyback lo fa un'istruzione on-chain **permissionless** (`jar_tax_engine::buyback_jar_with_sol`): chiunque può chiamarla (un bot, l'app, un utente), nessuno decide dove vanno i SOL. Un agente con una chiave privata potrebbe essere rubato o usare i fondi male; il programma invece fa solo quello che c'è scritto.
5. **L'airdrop ai trader di pump.fun non si fa.** Motivi:
   - crea holder finti: il numero di holder sembra crescere, ma sono wallet che non hanno scelto il token. Gli investitori leggono quel numero come interesse reale: è fuorviante e assomiglia a manipolazione e spam;
   - ogni destinatario nuovo richiede un conto token: circa **0,002 SOL di affitto** a testa, più la tassa del token su ogni invio. Con migliaia di wallet il costo supera presto il valore inviato;
   - mandare token non richiesti a wallet di altre piattaforme può esporre il progetto a problemi legali e di reputazione.
   Alternative già presenti o possibili: le ricompense agli holder veri (ADR 0008, anche per chi blocca i token, ADR 0002) e, se il proprietario lo vuole, ricompense **su richiesta** (opt-in) per chi fa trading sul launchpad JAR.

## Come funziona
### Tesoro SOL (`jar_tax_engine`)
- `init_sol_buyback` (permissionless, una volta sola): crea i contatori `SolBuyback` (PDA `["sol_buyback"]`) e finanzia con l'affitto minimo il **tesoro**, una PDA di sistema senza dati (`["sol_treasury"]`). Il launchpad conosce l'indirizzo del tesoro e lo verifica (`seeds::program = TAX_ENGINE_ID`): non si può sostituire.
- Il tesoro può spendere solo firmando con i semi della PDA, e solo `buyback_jar_with_sol` lo fa.

### `buyback_jar_with_sol` (permissionless)
1. Controlla la pausa del modulo Tax Engine e l'intervallo minimo di **15 minuti**.
2. Verifica il pool di JAR: è quello registrato nel `Launch` di JAR, già graduato.
3. lotto = minimo tra (saldo del tesoro − affitto del tesoro − affitto di un conto WSOL) e lo **0,2% della riserva SOL del pool di JAR**.
4. Sposta il lotto in WSOL, compra JAR su Raydium con uscita minima calcolata on-chain (tassa del token JAR compresa, tolleranza 2%).
5. **Brucia tutti i JAR comprati**; il conto del motore per JAR torna al saldo di prima (verificato on-chain). Chiude il conto WSOL restituendo l'affitto al tesoro.
6. Aggiorna i contatori (SOL spesi, JAR bruciati, numero di buyback) ed emette `SolBuybackBurned`.
Finché il token JAR non è fissato, i SOL restano nel tesoro e nessuno li può toccare.

## Sicurezza
- **I5 modificata:** la commissione d'acquisto della finestra anti-sniper (fino al 50%) supera il tetto del 3% proposto in 01 §6.1. È un valore fisso nel programma, uguale per tutti e visibile prima della firma; la governance non lo può cambiare.
- **I14 Tesoro del buyback:** il saldo del tesoro diminuisce solo con `buyback_jar_with_sol`, e i SOL usciti diventano JAR bruciati nella stessa istruzione. Nessun admin, guardian o keeper può prelevarlo.
- **T25 Sniping al lancio:** commissione al 50% e tetto di 1M token per acquisto nei primi 30 minuti. Limite dichiarato: il tetto vale per acquisto, quindi uno sniper può fare più acquisti o usare più wallet. Ogni acquisto però paga la commissione alta e alza il prezzo per il successivo: comprare molto subito costa molto di più che aspettare. Bloccare davvero i wallet multipli richiederebbe un'identità, che il protocollo non ha.
- **T22 esteso:** il buyback dal tesoro usa lo stesso schema anti-sandwich (lotti ≤ 0,2%, intervallo di 15 minuti, uscita minima on-chain).
- La pausa dei guardian ferma il buyback ma non tocca il tesoro; vendite e graduation restano libere (I7).

## Verifica
- `crates/jar_common`: commissione che scende dal 50% all'1% in 30 minuti, ripartizione esatta (test e proptest).
- `tests/integration/tests/anti_sniper.rs` (7 test): 50% al secondo 0, commissione che scende, tetto di 1M token, anche il creatore paga il 50% se compra subito, vendite all'1% ripartite, tesoro non sostituibile, indirizzo del Tax Engine coerente.
- `tests/integration/tests/sol_buyback.rs` (6 test, Raydium CPMM reale): compra e brucia JAR; senza JAR fissato i SOL restano; intervallo, pausa, tesoro vuoto (13 buyback consecutivi lo svuotano fino all'affitto); account vincolati (pool, mint, contatori e tesoro falsi, conto di destinazione dell'utente); `init` una volta sola; le commissioni finanziano il tesoro.
- Campagna 2 estesa: operazione `SolBuyback`, attacchi "tesoro sostituito nell'acquisto" e "buyback verso il conto dell'utente", invariante I14, modalità con la finestra anti-sniper attiva. Risultati in `docs/audit/M3-audit-interno.md`.
- Mutation testing: 8 mutazioni su 8 rilevate (tetto rimosso, commissione fissa all'1%, quota buyback dirottata a `fee_receiver`, finestra calcolata dal tempo zero invece che dalla creazione del lancio, JAR comprati non bruciati, intervallo ignorato, lotto senza limite dello 0,2%, pausa ignorata). La mutazione "tempo zero" all'inizio sopravviveva perché in LiteSVM l'orologio parte da 0: i test anti-sniper ora fissano l'orologio a una data reale prima del lancio.
- Circa 103 000 CU per `buyback_jar_with_sol`.
