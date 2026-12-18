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
| M2-01 | **Media** (design) | Accettato dal proprietario; verificatore indipendente fatto | Il pubblicatore può pubblicare una radice falsa; la difesa dipende dalla vigilanza dei guardian |
| M2-02 | Bassa | Corretto | Il tool non validava le cronologie dei lock di wallet esclusi |
| M2-03 | Bassa | Corretto | Il controllo di coerenza I11 era opzionale nel tool |
| M2-04 | Bassa | Corretto | Le ricevute di claim e i periodi non si chiudono: il rent resta immobilizzato |
| M2-05 | Bassa | Corretto | L'esclusione dei conti dei programmi (lock_vault, engine_vault) dipende dal file di dati |
| M2-06 | Info | Corretto | Il fuzzer Trident non copre ancora Tax Engine e istruzioni JAR |
| M2-07 | Info | Documentato | Quote JAR e liquidità senza uscita: il Tax Engine non va reso immutabile prima della Fase 3 |
| M2-08 | Info | Documentato | Lock JAR sotto 100 unità minime non pagano l'1% |
| M2-09 | Info | Documentato | Token donati all'`engine_vault` restano bloccati |
| M2-10 | Info | Corretto | Fetcher RPC del tool di snapshot non ancora implementato |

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
1. Un verificatore indipendente dal pubblicatore che ricalcola ogni radice e avvisa i guardian. **Fatto (18/12/2026):** `npm run rewards -- verifica <mint> <periodo>` (`web/scripts/epoch.ts`, `verifyEpoch`). Controlla che il file dei dati sia quello del `data_hash` on-chain, lo ricostruisce dalla blockchain e lo confronta byte per byte, poi ricalcola le quote con `jar-snapshot` e confronta radice e totale. Elenca i wallet con saldi falsi ed esce con codice 2. Test su Surfpool: `verifica indipendente: una radice falsa del publisher viene scoperta`. Resta da far girare in automatico a ogni pubblicazione (per esempio un'attività programmata dei guardian).
2. Una chiave del pubblicatore separata da quelle di admin e guardian, su un hardware wallet o un servizio di firma.
3. Valutare un tetto per periodo, per esempio al massimo il 50% della quota disponibile, per limitare il danno di una sola radice falsa. **Decisione del proprietario, aperta.**

### M2-02 — Cronologie non validate (Bassa, corretto)
Una posizione con beneficiario escluso saltava il controllo d'ordine. Dati fuori ordine potevano falsare il valore finale usato dal controllo I11. Ora ogni cronologia viene validata. Test: `i11_lock_attribuiti_ai_beneficiari`.

### M2-03 — Controllo I11 opzionale (Bassa, corretto)
L'ADR 0002 lo rende obbligatorio. Ora uno snapshot con posizioni e senza `lock_check` viene rifiutato (`MissingLockCheck`).

### M2-04 — Rent non recuperabile (Bassa, corretto)
`ClaimReceipt` (circa 0,0012 SOL per claim, pagati da chi riscuote) non si chiudeva mai.
**Correzione (18/12/2026).** Nuova istruzione permissionless `close_claim_receipt`: solo a periodo chiuso (`EpochNotClosed`), e la rent torna sempre a chi ha riscosso (`WrongClaimant`). Un periodo chiuso non riapre e il suo numero non si ripubblica, quindi senza ricevuta la riga resta non riscuotibile. Il `RewardEpoch` resta come storico. Nel sito, la pagina "Il mio wallet" mostra i SOL da recuperare e chiude le ricevute (chiudendo prima il periodo, se serve).
**Test:** `m2_04_rent_delle_ricevute_restituita_a_periodo_chiuso` (LiteSVM), `a periodo finito chi ha riscosso recupera la rent della ricevuta` (Surfpool), campagna 2.

### M2-05 — Esclusione dei conti dei programmi (Bassa, corretto)
Se il file di dati non esclude le PDA proprietarie di `lock_vault` ed `engine_vault`, queste ricevono una riga. Nessuno può riscuoterla, perché una PDA non firma, quindi la quota torna indietro dopo 30 giorni e non si perde. I veri detentori però ricevono meno in quel periodo. Proposta: il fetcher della Fase 5 aggiunge sempre queste PDA agli esclusi, con un test.
**Correzione.** Il fetcher (`web/src/lib/snapshot.ts`, `programOwners`) esclude sempre la PDA del lancio, l'autorità del vault (proprietaria del `lock_vault`), l'autorità del Tax Engine (proprietaria dell'`engine_vault`) e l'autorità del pool Raydium. Test: `quote calcolate da jar-snapshot, pubblicate e riscosse da tutti` controlla che nessuna di queste abbia una riga.

### M2-06 — Copertura del fuzzer (Info, corretto)
La campagna Trident copriva solo il `jar_vault` classico.
**Correzione.** La campagna 2 (audit M3) gira sui `.so` SBPFv3 e ora copre anche i lock in modalità JAR (`lock_jar`, `withdraw_jar`, `sweep_jar_owed`, con l'harvest del `lock_vault` lasciato a chiunque) e le ricompense (pubblicazione con `jar-snapshot`, claim, chiusura del periodo, chiusura delle ricevute), con due nuovi attacchi: ritiro del lock di un altro e claim della riga di un altro. Invarianti nuove dopo ogni operazione: I1 dei lock JAR, `total_locked` = somma delle posizioni, I4, `claimed` = somma delle righe riscosse, `rewards_reserved` = somma dei periodi attivi, liveness di ritiro e claim anche in pausa. Risultati in `docs/audit/M3-audit-interno.md`, M3-06.

### M2-07, M2-08, M2-09
- **M2-07:** vedi ADR 0007, "Cosa NON è ancora operativo".
- **M2-08:** `jar_cut` arrotonda per difetto, quindi un lock di meno di 100 unità minime non paga l'1%. Il guadagno è inferiore al costo della transazione.
- **M2-09:** come M1-07, ma per il conto del Tax Engine.

### M2-10 — Fetcher (Info, corretto)
Fatto in F5-a: `web/src/lib/snapshot.ts` ricostruisce i saldi dalla blockchain, `npm run rewards -- prepara` e `pubblica` (ADR 0008). Limite noto: un cambio di proprietario di un conto (`SetAuthority`) non viene visto.

## Verifiche senza esito negativo (sintesi)
- **T24:** nessun wallet può chiamare `refund_withheld` o `receive_jar_sweep`. Serve la firma della PDA di `jar_vault`, verificata con `seeds::program`.
- **T23:** ogni rimborso o claim senza tassa fa prima l'harvest dello stesso conto, nella stessa istruzione.
- **Solvibilità:** nessuna istruzione fa uscire token dal motore se non verso il creatore (la sua quota), i wallet della radice (entro il totale) o il mint (burn). La solvibilità è verificata on-chain dopo ogni movimento.
- **Conti duplicati:** destinazione uguale al conto di origine, bloccata dal vincolo di Anchor.
- **Factory:** nessuna autorità residua sul token (tassa, mint, metadati, freeze). Lo verificano 7 test anche contro chi possiede la keypair del mint.
- **Merkle:** prefissi distinti per foglie e nodi (niente second preimage); l'ultimo nodo dispari sale invariato e non viene duplicato; la foglia lega token, periodo, indice, wallet e importo.
