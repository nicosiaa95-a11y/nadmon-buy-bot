# Audit interno M2 — `jar_factory`, `jar_tax_engine`, modalità JAR di `jar_vault`, ricompense

> Revisione **interna**, 17/12/2026, sul codice dei commit F2-1 (`6c3ca85`), F2-2 (`60af173`, `f4bcd97`) e F2-3.
> Per decisione del proprietario (ADR 0006) non ci sarà un audit indipendente. Questa revisione è fatta dallo stesso assistente che ha scritto il codice: **non è indipendente**. Prima del mainnet restano obbligatori i controlli compensativi dell'ADR 0006.

## Perimetro e metodo
- Codice: `programs/jar_factory`, `programs/jar_tax_engine`, `programs/jar_vault` (`lock_jar`, `withdraw_jar`, `sweep_jar_owed`), le modifiche a `jar_governance` (pubblicatore delle ricompense), `crates/jar_common` (`token_params`, `merkle`), `tools/snapshot`.
- Revisione manuale di ogni istruzione: firmatari, owner e seed degli account (anche quelli di altri programmi, con `seeds::program`), CPI e chi le firma, aritmetica checked, conti duplicati, ordine harvest → trasferimento → rimborso, contabilità dei secchi.
- Linter `program_autofixer` (Solana MCP) su tutto il codice nuovo: nessun problema.
- Test sul `.so` reale: factory 7, tax engine e modalità JAR 13, ricompense 8. In tutto il workspace i test sono 115.
- Prova di mutazione: 5 mutanti F2-2 (ADR 0007) e 7 mutanti F2-3 (ADR 0008), tutti rilevati.
- Campagna Trident su `jar_vault` ripetuta dopo la modifica F2-2 (10 000 × 80, nessuna violazione). Le istruzioni JAR e il Tax Engine non sono ancora nel fuzzer: vedi M2-06.

## Risultati

| ID | Gravità | Stato | Titolo |
|---|---|---|---|
| M2-01 | **Media** (design) | Accettato dal proprietario, mitigazione da completare | Il pubblicatore può pubblicare una radice falsa; la difesa dipende dalla vigilanza dei guardian |
| M2-02 | Bassa | Corretto | Il tool non validava le cronologie dei lock di wallet esclusi |
| M2-03 | Bassa | Corretto | Il controllo di coerenza I11 era opzionale nel tool |
| M2-04 | Bassa | Aperto | Le ricevute di claim e i periodi non si chiudono: il rent resta immobilizzato |
| M2-05 | Bassa | Aperto | L'esclusione dei conti dei programmi (lock_vault, engine_vault) dipende dal file di dati |
| M2-06 | Info | Aperto | Il fuzzer Trident non copre ancora Tax Engine e istruzioni JAR |
| M2-07 | Info | Documentato | Quote JAR e liquidità senza uscita: il Tax Engine non va reso immutabile prima della Fase 3 |
| M2-08 | Info | Documentato | Lock JAR sotto 100 unità minime non pagano l'1% |
| M2-09 | Info | Documentato | Token donati all'`engine_vault` restano bloccati |
| M2-10 | Info | Aperto | Fetcher RPC del tool di snapshot non ancora implementato |

### M2-01 — Radice falsa del pubblicatore (Media, accettato)
**Problema.** Un programma non può ricalcolare on-chain lo snapshot: la correttezza della radice si verifica solo fuori catena. Un pubblicatore compromesso, o in malafede, può assegnare a sé tutta la quota ricompense di un token.
**Limiti già in vigore.**
- Il totale non supera la quota ricompense di quel token (on-chain).
- Il pubblicatore non tocca le altre quote, i depositi o i lock.
- La radice e l'hash del file sono pubblici.
- Per 24 h la soglia dei guardian può annullarla.
- Il pubblicatore si cambia solo con timelock.

**Rischio residuo.** Se i guardian non controllano entro 24 h, la radice falsa viene pagata.
**Raccomandazioni (Fase 5).**
1. Un verificatore automatico indipendente dal pubblicatore che ricalcola ogni radice e avvisa i guardian.
2. Una chiave del pubblicatore separata da quelle di admin e guardian, su un hardware wallet o un servizio di firma.
3. Valutare un tetto per periodo, per esempio al massimo il 50% della quota disponibile, per limitare il danno di una sola radice falsa.

### M2-02 — Cronologie non validate (Bassa, corretto)
Una posizione con beneficiario escluso saltava il controllo d'ordine. Dati fuori ordine potevano falsare il valore finale usato dal controllo I11. Ora ogni cronologia viene validata. Test: `i11_lock_attribuiti_ai_beneficiari`.

### M2-03 — Controllo I11 opzionale (Bassa, corretto)
L'ADR 0002 lo rende obbligatorio. Ora uno snapshot con posizioni e senza `lock_check` viene rifiutato (`MissingLockCheck`).

### M2-04 — Rent non recuperabile (Bassa, aperto)
`ClaimReceipt` (circa 0,0012 SOL per claim, pagati da chi riscuote) e `RewardEpoch` (pagato dal pubblicatore) non si chiudono mai. Proposta: `close_claim_receipt` dopo la chiusura del periodo, con il rent restituito a chi l'ha pagato. Il periodo chiuso resterebbe invece come storico.

### M2-05 — Esclusione dei conti dei programmi (Bassa, aperto)
Se il file di dati non esclude le PDA proprietarie di `lock_vault` ed `engine_vault`, queste ricevono una riga. Nessuno può riscuoterla, perché una PDA non firma, quindi la quota torna indietro dopo 30 giorni e non si perde. I veri detentori però ricevono meno in quel periodo. Proposta: il fetcher della Fase 5 aggiunge sempre queste PDA agli esclusi, con un test.

### M2-06 — Copertura del fuzzer (Info, aperto)
La campagna Trident copre solo il `jar_vault` classico. Prima del mainnet (ADR 0006) servono flussi multi-programma (factory, tax engine, lock JAR, ricompense) sull'architettura SBPF che verrà pubblicata. Questo vale anche per M1-08.

### M2-07, M2-08, M2-09
- **M2-07:** vedi ADR 0007, "Cosa NON è ancora operativo".
- **M2-08:** `jar_cut` arrotonda per difetto, quindi un lock di meno di 100 unità minime non paga l'1%. Il guadagno è inferiore al costo della transazione.
- **M2-09:** come M1-07, ma per il conto del Tax Engine.

### M2-10 — Fetcher (Info, aperto)
Vedi ADR 0008, "Cosa NON è ancora operativo".

## Verifiche senza esito negativo (sintesi)
- **T24:** nessun wallet può chiamare `refund_withheld` o `receive_jar_sweep`. Serve la firma della PDA di `jar_vault`, verificata con `seeds::program`.
- **T23:** ogni rimborso o claim senza tassa fa prima l'harvest dello stesso conto, nella stessa istruzione.
- **Solvibilità:** nessuna istruzione fa uscire token dal motore se non verso il creatore (la sua quota), i wallet della radice (entro il totale) o il mint (burn). La solvibilità è verificata on-chain dopo ogni movimento.
- **Conti duplicati:** destinazione uguale al conto di origine, bloccata dal vincolo di Anchor.
- **Factory:** nessuna autorità residua sul token (tassa, mint, metadati, freeze). Lo verificano 7 test anche contro chi possiede la keypair del mint.
- **Merkle:** prefissi distinti per foglie e nodi (niente second preimage); l'ultimo nodo dispari sale invariato e non viene duplicato; la foglia lega token, periodo, indice, wallet e importo.
