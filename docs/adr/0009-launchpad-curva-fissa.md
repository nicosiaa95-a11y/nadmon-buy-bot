# ADR 0009 — Launchpad a curva fissa (decisioni e risultati F3-1 e F3-2)

Stato: accettato · Data: 17/12/2026 · Owner: Tokenomics Engineer, Rust Smart Contract Developer, Security Engineer

## Decisioni del proprietario (17/12/2026)
1. **Tipo di lancio come pump.fun:** nessuna scadenza e nessun rimborso. Finché la curva è aperta chiunque compra e rivende. Quando i token della curva sono esauriti, il lancio passa alla graduation. **Sostituisce** `deadline`, `refund` e lo stato `Failed` previsti in ADR 0001 e nel documento 01.
2. **Curva e obiettivo fissi per tutti, nel codice** (`jar_common::curve`). Nessun parametro del lancio è scelto dal creatore o dall'admin.
3. **Sulla curva vale la tassa del token** (Token-2022 Transfer Fee, la stessa di ogni trasferimento). **Sostituisce** le aliquote buy/sell distinte del §1 di ADR 0001.
4. **Commissioni del protocollo in SOL:** 1% su ogni acquisto e vendita sulla curva, 1,5% alla graduation. Vanno a `Config.fee_receiver` di `jar_governance`, che si cambia solo con il timelock dell'admin (veto dei guardian possibile, `Change::SetFeeReceiver`). Restano sotto il tetto `MAX_PROTOCOL_FEE_BPS = 300`. **Modificato da ADR 0011:** metà di queste commissioni va al tesoro del buyback JAR; nei primi 30 minuti la commissione d'acquisto parte dal 50% e c'è un tetto di 1M token per acquisto.

## La curva (costanti in `jar_common::curve`)
| Costante | Valore |
|---|---|
| Offerta di ogni lancio | 1 000 000 000 token, 6 decimali |
| Token venduti sulla curva | 793 100 000 (79,31%) |
| Token per il pool alla graduation | 206 900 000 (20,69%) |
| Riserve virtuali iniziali | 30 SOL e 1 073 000 000 token |
| SOL raccolti a curva esaurita | ≈ 85 SOL (verificato da test) |

Prodotto costante `x·y = k` sulle riserve virtuali. Gli arrotondamenti vanno sempre a favore della curva: comprare e rivendere subito non è mai in guadagno (property test); `k` non diminuisce mai; la curva resta solvibile in ogni sequenza di operazioni.

## Come funziona (`jar_launchpad`, F3-1)
1. **Creazione**, in una sola transazione: `jar_factory::create_token` con destinatario la PDA del lancio `["launch_signer", mint]`, poi `create_launch`. Il programma verifica che chi firma sia il creatore del token, che offerta e decimali siano quelli fissi, che **tutta** l'offerta sia sul conto della curva e che il mint sia accettabile (stessa regola del vault). Il creatore non riceve token: se ne vuole, li compra sulla curva come tutti.
2. **Acquisto** `buy(sol_in, min_tokens_out)`: `sol_in` comprende la commissione. I SOL vanno alla PDA del lancio, l'1% a `fee_receiver`, i token al conto scelto dal compratore, al netto della tassa del token. L'ultimo acquisto prende solo i token rimasti e paga solo il necessario; la curva diventa `COMPLETE`.
3. **Vendita** `sell(tokens_in, min_sol_out)`: la curva paga in base ai token **ricevuti davvero**, dopo la tassa (T9). Il venditore riceve i SOL meno l'1%.
4. **Pausa dei guardian:** blocca nuovi lanci e acquisti, **mai le vendite** (I7).
5. A curva esaurita compravendita ferma fino alla graduation (F3-2).

## Garanzie verificate on-chain e da test
- **I10 (nuova formulazione):** dopo ogni operazione `lamport(PDA del lancio) ≥ rent + SOL raccolti` e `token(curva) ≥ token ancora in vendita + token del pool`. Controllato alla fine di ogni `buy` e `sell`.
- SOL e token della curva sono custoditi da una PDA che firma solo dentro `buy`, `sell` e (F3-2) `graduate`. Nessuna istruzione dà poteri all'admin, ai guardian o al creatore su quei fondi.
- Le commissioni possono andare solo all'indirizzo della governance (`ConstraintAddress`).
- Test LiteSVM (`tests/integration/tests/launchpad.rs`, 16 test) sui programmi reali: flusso completo, commissioni e tassa, slippage, T9 con tassa del 10%, completamento della curva a ≈85 SOL, pausa, creatore sbagliato, parametri sbagliati, offerta non consegnata, doppio lancio, destinatario delle commissioni falso, vendita dal conto altrui, acquisto verso la curva stessa, cambio del destinatario delle commissioni solo con timelock, 40 operazioni casuali con controllo della custodia a ogni passo.
- Mutation testing manuale: 6 mutazioni su 6 rilevate (pausa, T9, commissione, completamento, slippage, vendita a curva chiusa).

## Conseguenze e limiti noti
- La tassa del token si paga anche sui 206,9 milioni di token che alla graduation passano dalla curva al pool: il pool riceve un po' meno token. Accettato.
- `fee_receiver` deve essere un conto esistente con saldo (un wallet). Un indirizzo vuoto farebbe fallire i primi trasferimenti di commissione sotto la soglia di rent.
- Senza anti-sniping dedicato: chi compra per primo paga il prezzo più basso, come in ogni curva. Le commissioni e la tassa rendono costoso lo snipe-and-dump.

## Graduation (F3-2)
`graduate` è **permissionless**: chiunque può chiamarla quando la curva è esaurita, e non sceglie nulla. Importi, pool e destinazioni sono fissati nel programma. Tutto avviene in un'unica istruzione:
1. legge dalla configurazione di Raydium (AmmConfig indice 0, indirizzo fissato nel codice e verificato come conto di Raydium) il costo di creazione del pool e il flag di disattivazione;
2. invia l'1,5% dei SOL raccolti a `fee_receiver`;
3. converte in WSOL `SOL raccolti − 1,5% − costo Raydium (0,15 SOL) − margine per gli account`. **Modificato (audit M3-09):** il margine si calcola con l'affitto del cluster (`raydium::rent_reserve`: affitto degli account di Raydium e dei conti temporanei + 0,005 SOL), ≈ 0,0516 SOL su mainnet e devnet;
4. crea il pool Raydium CPMM con quei SOL e i 206,9 milioni di token riservati. L'indirizzo del pool è la PDA `["pool", mint]` di `jar_launchpad`: **solo questo programma può firmarla**, quindi nessuno può creare quel pool prima (T14). Terzi possono creare altri pool dello stesso token, che però non bloccano la graduation;
5. **brucia il 100% degli LP ricevuti** (I13) e chiude i conti temporanei;
6. brucia i token eventualmente rimasti sulla curva (donazioni): nessuno li trattiene;
7. invia a `fee_receiver` il margine non speso (≈ 0,0077 SOL in LiteSVM) e lascia a zero la PDA del lancio.

Verificato nel sorgente di Raydium (`create_or_allocate_account`, `init` di Anchor) e da test: chi manda lamport in anticipo agli indirizzi che Raydium deve creare **non** blocca la graduation.

Prezzo: nel test il prezzo iniziale del pool è l'1,3% sopra l'ultimo prezzo della curva (la tassa del token riduce un po' i token nel pool). Nessun salto sfruttabile.

### Valvola di sicurezza (decisione tecnica, nessuna autorità coinvolta)
Se Raydium disattiva la creazione di pool, la graduation fallisce (`PoolCreationDisabled`). Per evitare che i fondi restino bloccati, **7 giorni** dopo l'esaurimento della curva senza graduation (`GRADUATION_GRACE`) le vendite sulla curva si riaprono. La prima vendita riporta il lancio in `ACTIVE` (evento `LaunchReopened`); quando la curva si esaurisce di nuovo, si può graduare. Nessun admin o guardian può forzare o impedire questo passaggio.

La pausa dei guardian non blocca la graduation (I7): è l'uscita naturale dei fondi della curva.

### Verifiche
- 9 test LiteSVM (`tests/integration/tests/graduation.rs`) con il **programma reale Raydium CPMM di devnet** (fixture della Fase 0): pool creato e LP a zero, importi esatti nei vault del pool, PDA del lancio a zero, prezzo; graduation solo a curva esaurita e una volta sola; indirizzi pre-finanziati; pool all'indirizzo canonico di Raydium rifiutato; account sostituiti (commissioni, configurazione, programma, conto LP, conto WSOL); pausa; token donati bruciati; scambi su Raydium dopo la graduation con la tassa del token; valvola di sicurezza.
- Consumo: ≈ 154 000 unità di calcolo (budget richiesto 1,4 milioni).
- Mutation testing: 8 mutazioni su 8 rilevate (LP non bruciati, stato non verificato, donazioni non bruciate, margine trattenuto, conto LP e conto WSOL non verificati, termine della valvola ignorato, curva non riaperta). Una mutazione equivalente: senza il trasferimento separato dell'1,5% gli stessi lamport arrivano a `fee_receiver` con il margine finale.

### Limiti noti
- **Indirizzi mainnet di Raydium non inclusi:** la feature `mainnet` del programma non compila finché non vengono verificati e aggiunti (prima del mainnet serve comunque la tua approvazione).
- Il margine dipende dalle dimensioni degli account di Raydium (`POOL_ACCOUNT_SIZES`): se Raydium le aumentasse oltre il margine, la graduation fallirebbe e scatterebbe la valvola di sicurezza. Da ricontrollare a ogni aggiornamento di Raydium.
- La graduation va chiamata con una transazione separata dopo l'ultimo acquisto (l'app lo farà in automatico).

## Prossimi passi
- **F3-3:** buyback & burn JAR, auto-liquidità, Trident campagna 2, audit interno M3.
