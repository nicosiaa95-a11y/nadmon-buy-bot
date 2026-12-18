# ADR 0010 — Buyback & burn JAR e auto-liquidità (decisioni e risultati F3-3)

Stato: accettato · Data: 18/12/2026 · Owner: Tokenomics Engineer, DeFi Integration Engineer, Security Engineer

## Decisioni del proprietario (18/12/2026)
1. **Il token JAR nasce sul launchpad JAR**, come ogni altro token. Il suo pool Raydium è quindi quello creato dalla sua graduation, a un indirizzo che i programmi conoscono e verificano da soli.
2. **Il token JAR si fissa nella governance una sola volta** (`Config.jar_mint`, `Change::SetJarMint`): proposta dell'admin, timelock, possibile veto dei guardian. In esecuzione la governance richiede il `Launch` del token sul launchpad, **già graduato**. Poi l'indirizzo non si può più cambiare (`JarMintAlreadySet`). Finché non è fissato, la quota JAR di ogni token si accumula e nessuno la può toccare.

Estende ADR 0006: oltre alla lista degli asset di coppia, la governance può impostare una volta il token JAR.

## Auto-liquidità (`jar_tax_engine::add_liquidity`, permissionless)
Per un token **graduato sul launchpad** (il pool è quello registrato nel `Launch`):
1. lotto = minimo tra il secchio liquidità e lo **0,2% della riserva di token del pool** (`MAX_LOT_BPS = 20`);
2. vende metà del lotto per SOL sul pool, con uscita minima calcolata on-chain dalle riserve (tolleranza 2%);
3. deposita nel pool i SOL ottenuti e i token restanti (LP calcolati dal lato più scarso);
4. **brucia tutti gli LP** sul conto LP del motore, anche quelli che qualcuno vi avesse mandato prima (così una donazione non può bloccare l'istruzione);
5. chiude i conti temporanei: chi chiama recupera l'affitto e paga solo la transazione;
6. dal secchio escono solo i token usati davvero; il resto rimane per la volta dopo.

Al massimo una esecuzione ogni **15 minuti** per token. I guardian possono sospendere auto-liquidità e buyback con la pausa del modulo Tax Engine (audit M3-02); la pausa scade da sola e non tocca fondi degli utenti.

## Buyback & burn JAR (`jar_tax_engine::buyback_jar`, permissionless)
Per un token graduato diverso da JAR, con il token JAR fissato e graduato:
1. lotto = minimo tra il secchio JAR, lo 0,2% della riserva di token del pool del token e (convertito in SOL) lo 0,2% della riserva SOL del pool di JAR;
2. vende il lotto per SOL sul pool del token, poi compra JAR con quei SOL sul pool di JAR. Le uscite minime sono calcolate on-chain, compresa la tassa del token JAR;
3. i JAR arrivano sul conto del motore per JAR e **vengono bruciati subito**, esattamente quelli ricevuti: il saldo di quel conto torna identico a prima (verificato on-chain).

Al massimo una esecuzione ogni 15 minuti per token.

Per il **token JAR stesso** la quota JAR si brucia direttamente, senza scambi (`burn_jar_share`, permissionless).

## Perché i sandwich non convengono (T22)
Un sandwich su uno scambio di dimensione `s` in un pool con riserva `R` rende all'attaccante circa `s/R` del capitale mosso. Gli costa invece la commissione del pool (0,25%) e la tassa del token (≥ 1%) **su entrambe le gambe**. Con `s ≤ 0,2% · R` il guadagno resta sotto il costo, e l'intervallo di 15 minuti impedisce di sommare più lotti nello stesso blocco. L'uscita minima calcolata on-chain è solo un controllo di coerenza, non la difesa principale.

## Verifiche (programma reale Raydium CPMM di devnet in LiteSVM)
- `tests/integration/tests/liquidity.rs` (8 test, compresa la pausa M3-02): aggiunta al pool con LP bruciati e altre quote invariate; intervallo minimo; token non graduato e lancio di un altro token; account del pool sostituiti; secchio vuoto; 26 esecuzioni che svuotano il secchio; LP donati che non bloccano.
- `tests/integration/tests/buyback.rs` (8 test, compresa la pausa M3-02): buyback con offerta di JAR ridotta esattamente dei JAR bruciati; quota ferma senza token JAR; token JAR fissabile una sola volta, solo se graduato, solo dopo il timelock; burn diretto per il token JAR; lotti e intervallo; account sostituiti (pool di JAR, mint di JAR, conto di destinazione, conto WSOL, vault invertiti); 25 esecuzioni che svuotano il secchio.
- Consumo: ≈ 140 000 unità di calcolo (auto-liquidità) e ≈ 135 000 (buyback).
- Mutation testing: 12 mutazioni su 12 rilevate (LP non bruciati, intervallo, tetto al lotto, secchio non scalato, conto LP non verificato, JAR comprati non bruciati, `burn_jar_share` senza azzerare, token JAR non graduato accettato, token JAR cambiabile). Il test sulle donazioni di LP fallisce con il controllo precedente (`==`) e passa con quello attuale.

## Limiti noti
- Funziona solo per i token **graduati sul launchpad**. I token creati con la factory e mai lanciati non hanno un pool noto: le loro quote JAR e liquidità restano accumulate.
- Le istruzioni vanno chiamate da qualcuno (keeper, app o chiunque) ogni 15 minuti o più. Non danno ricompensa a chi le chiama, oltre al recupero dell'affitto.
- Restano piccoli residui: polvere di WSOL alla chiusura del conto temporaneo (pochi lamport, a chi chiama) e i token del lotto non usati nel deposito (restano nel secchio).
- Formato di `PoolState` di Raydium letto a posizioni fisse (verificato sul sorgente e sul programma di devnet): da ricontrollare a ogni aggiornamento di Raydium.
