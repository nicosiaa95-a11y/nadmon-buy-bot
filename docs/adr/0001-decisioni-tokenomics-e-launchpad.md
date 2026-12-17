# ADR 0001 — Tassa dei token, commissioni, LP e modello del launchpad

- Data: 17/12/2026
- Stato: **accettata** per i punti 1–4; **aperta** per i punti 5–7
- Decisore: proprietario del progetto. Redazione: Chief Protocol Architect.
- Sostituisce: architettura §6.1 (proposta iniziale sulle commissioni) e le decisioni aperte 1–5 del piano.

## Decisioni accettate

### 1. Tassa dei token creati con il launchpad JAR: 1% fisso per sempre più una parte personalizzabile
- La tassa totale è personalizzabile dall'**1% al 10%** (100–1 000 bps). Il tetto `MAX_TOKEN_TAX_BPS = 1000` è una costante del programma.
- Di questa tassa, **1% (100 bps) è fisso e per sempre**: serve a comprare il token JAR sul mercato e a bruciarlo (buyback & burn).
  - Le costanti `JAR_BURN_BPS = 100` e la destinazione "buyback & burn JAR" sono nel codice di `jar_tax_engine`, non in parametri modificabili.
  - La tassa viene scelta alla creazione (100–1 000 bps, verificato on-chain) e poi è **immutabile**: `transfer_fee_config_authority = None`. **Modificato da ADR 0005:** il creatore non può più cambiarla.
- **La tassa si applica su tutti i trasferimenti** (Token-2022 Transfer Fee). Dopo la graduation non c'è distinzione tra buy, sell e trasferimento tra wallet. Il Transfer Hook non si usa, per mantenere la compatibilità con Raydium e Jupiter.
- **Fino alla graduation** (bonding curve gestita da `jar_launchpad`) il programma distingue buy e sell. Qui le aliquote buy e sell possono essere diverse, ciascuna entro 1–10%, con l'1% JAR incluso in entrambe.
- **Buyback & burn:** `harvest` e `distribute` sono permissionless. La quota JAR viene scambiata con il token JAR via CPI su Raydium CPMM, con `min_out` calcolato dal pool e lotti di dimensione massima (anti-sandwich). I JAR ottenuti vengono bruciati con `burn` ed emettono l'evento `JarBuybackBurned`.
- **Finché il token JAR non esiste o non ha un pool**, la quota si accumula nel `JarBurnReserve` PDA, che non ha alcuna istruzione di uscita salvo lo swap e burn.

### 2. Commissione di servizio JAR del 3% sui token esterni
- Si applica solo quando i servizi JAR (LOCK, BURN, REWARD, SELL e così via) vengono usati su token **non** creati con il launchpad JAR.
- I token creati con il launchpad JAR non la pagano, perché contribuiscono già con l'1% di buyback & burn.
- `MAX_PROTOCOL_FEE_BPS = 300` resta il tetto costante. Il valore per ogni servizio è visibile prima della firma.
- Nota dell'architetto (non vincolante): per LOCK e BURN il mercato usa spesso un costo fisso in SOL. Da rivalutare con le simulazioni del Tokenomics Engineer.

### 3. LP della graduation: bruciati completamente
- Alla graduation il 100% dei token LP del pool Raydium CPMM viene bruciato nella stessa istruzione che crea il pool. L'invariante I9 diventa: dopo la graduation, LP in circolazione detenuti da JAR o dal creatore = 0.

### 4. Ricompense collegate allo stesso token
- Il creatore può destinare una parte della tassa personalizzabile alle ricompense dei detentori, **pagate nello stesso token** (nessuno swap necessario) oppure in SOL.

## Decisioni aperte

### 5. Ricompense a snapshot per tutti i detentori

> **Aggiornamento 17/12/2026:** design con radice di Merkle pubblicata on-chain e finestra di contestazione **accettato** dal proprietario. **Decisioni prese e implementate nell'ADR 0008**: pubblica un indirizzo dedicato del protocollo, annulla la soglia dei guardian, il peso è il saldo medio nel periodo.
Richiesta: in un dato momento si fa uno snapshot di tutti i detentori e si distribuiscono le ricompense.

Limite tecnico: un programma Solana non può leggere da solo l'elenco dei detentori. Lo snapshot va calcolato off-chain. Design proposto, il più verificabile possibile:
1. Un tool open source e deterministico (`snapshot/`) legge tutti i token account del mint a uno **slot** dichiarato e calcola i pesi. Esclude pool, vault JAR, indirizzi di burn e account del creatore dichiarati.
2. Costruisce un albero di Merkle (indirizzo, importo) e pubblica il file completo.
3. La radice viene registrata on-chain in `RewardEpoch` PDA con slot, hash del file e totale. Il totale deve essere ≤ saldo del reward vault, verificato on-chain.
4. **Finestra di contestazione** (es. 24 h): chiunque ricalcola la radice dallo slot pubblico; i guardian possono annullarla se non corrisponde.
5. Poi ogni detentore fa `claim` con la prova di Merkle (pull). Le quote non reclamate tornano al pool del round successivo.

Rischi da decidere:
- **Chi pubblica la radice.** Proposta: chiunque può proporla con un deposito; vince la prima non contestata. In alternativa il creatore del token.
- **Gioco dello snapshot** (comprare poco prima e vendere subito dopo). Proposta: slot dello snapshot non annunciato in anticipo, oppure media di più snapshot casuali nel periodo.
- **Soglia minima** di saldo, per evitare migliaia di claim minuscoli.

### 6. Collegare i token ad asset reali (es. SpaceX)
- Creare token che "replicano" il valore di aziende o azioni (in particolare società private come SpaceX) significa probabilmente emettere strumenti finanziari regolamentati e usare marchi di terzi. Serve un **parere legale** prima di qualsiasi sviluppo. Inoltre per una società privata non esiste un prezzo on-chain affidabile (oracolo).
- Alternativa proposta, a rischio molto più basso: permettere di pagare le **ricompense** in un token di asset tokenizzato **già esistente** su Solana ed emesso da un emittente regolamentato, se disponibile. JAR non creerebbe esposizione sintetica, userebbe solo quel token come valuta delle ricompense.
- Nota del proprietario: esistono già token di esposizione ad asset come SpaceX su Solana; l'idea è solo accoppiarli (come valuta di ricompensa o di pool), non crearli. Da verificare per ciascun token: emittente, natura dell'esposizione (azione tokenizzata reale o memecoin con lo stesso nome), restrizioni geografiche e KYC, estensioni Token-2022 (PermanentDelegate o Freeze sono incompatibili con la regola T10 del vault).
- Stato: **in attesa di decisione e di parere legale**. Non incluso nelle Fasi 1–3.

### 7. Destinazioni della parte personalizzabile della tassa
Proposta: ricompense ai detentori (stesso token o SOL), burn dello stesso token, treasury del creatore (con tetto, es. ≤ 5%), liquidità. Da confermare.
