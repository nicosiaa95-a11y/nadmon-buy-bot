# ADR 0008 — Ricompense a snapshot (decisioni e risultati F2-3)

Stato: accettato · Data: 17/12/2026 · Owner: Tokenomics Engineer, Transfer Fee Engineer, Security Engineer

## Decisioni del proprietario (17/12/2026)
Chiude le decisioni aperte del §5 dell'ADR 0001.
1. **Chi pubblica la radice:** un indirizzo del protocollo JAR con questo solo compito (`Config.reward_publisher` in `jar_governance`). Non ha poteri sui fondi. Si cambia solo con il timelock dell'admin, quindi con possibilità di veto dei guardian (`Change::SetRewardPublisher`).
2. **Chi annulla una radice sbagliata:** la soglia M-di-N dei guardian, solo durante la finestra di contestazione di 24 h. L'annullamento non sposta token: la quota torna nelle ricompense e il periodo si ripubblica. È un'estensione del veto previsto dall'ADR 0006.
3. **Difesa dal gioco dello snapshot (T20):** il peso è il **saldo medio nel periodo**, ricostruito dallo storico. Chi compra un attimo prima della fine pesa quasi zero.

Valuta delle ricompense: lo stesso token (la quota ricompense delle tasse). SOL o asset tokenizzati restano fuori dall'MVP.

## Come funziona
1. Il tool pubblico `tools/snapshot` (`jar-snapshot dati.json risultato.json`) calcola da un file di dati:
   - il peso di ogni wallet, cioè il saldo medio nel periodo, sommando tutti i suoi conti;
   - le posizioni di `jar_vault`, attribuite al **beneficiario** con il bonus di durata, mentre il `lock_vault` è escluso (ADR 0002, I11). Con posizioni presenti il controllo `saldo(lock_vault) = Σ posizioni + jar_owed` è **obbligatorio**, altrimenti lo snapshot viene rifiutato;
   - le quote `⌊totale × peso / Σ pesi⌋` e l'albero di Merkle; il resto dell'arrotondamento resta nelle ricompense.

   È deterministico: stessi dati, stessa radice, qualunque sia l'ordine delle righe nel file.
2. Il pubblicatore chiama `publish_reward_epoch` con: numero del periodo (consecutivo), radice, hash del file di dati, fine del periodo e totale. Il periodo inizia dove finiva il precedente (il primo dalla nascita del token), dura almeno 1 giorno e finisce nel passato. Il **totale non può superare la quota ricompense** del token (verificato on-chain) e viene messo da parte subito.
3. Per **24 h** i guardian possono annullare (`cancel_reward_epoch`). Nel frattempo non si pubblica un altro periodo.
4. Per **30 giorni** ogni wallet riscuote la propria riga con `claim_reward`, firmando lui e scegliendo il conto di destinazione. Il claim è **senza tassa** (harvest preventivo, trasferimento e recupero della tassa nella stessa istruzione) e una ricevuta per riga impedisce il doppio claim (T21). Chi ha bloccato i token riscuote **senza ritirare il lock**.
5. Poi chiunque chiama `close_reward_epoch` e le quote non riscosse tornano nelle ricompense per i periodi successivi.

Foglia di Merkle: `sha256(0x00 ‖ mint ‖ periodo ‖ indice ‖ wallet ‖ importo)`; nodo: `sha256(0x01 ‖ min ‖ max)` (`jar_common::merkle`). Una prova vale solo per quel wallet, quel periodo e quel token.

## Garanzie verificate on-chain
- I4: `claimed ≤ total` per ogni periodo; `saldo(engine_vault) ≥ Σ quote in attesa + ricompense messe da parte` a ogni movimento.
- Nessuno, nemmeno il pubblicatore, i guardian o l'admin, può spostare token del motore se non verso i wallet della radice, entro il totale pubblicato.

## Test
- `tools/snapshot`: 10 test, tra cui proptest sulla divisione a 256 bit e sulla ripartizione mai oltre il totale, T20, I11, determinismo, prove verificabili e dati non validi.
- `jar_common::merkle`: 5 test, tra cui un proptest su prove valide e non falsificabili.
- `tests/integration/tests/rewards.rs`: 8 test sul `.so` reale, con radici calcolate dal tool reale. Coprono:
  - il flusso completo con claim a importo pieno;
  - T21: doppio claim, riga altrui, importo gonfiato, prova troppo lunga;
  - T19: pubblicatore non autorizzato (admin, creatore, guardian), totale oltre la quota, numero sbagliato, periodo futuro o troppo corto, pubblicazione durante la finestra;
  - l'annullamento: admin, pubblicatore e un solo guardian non possono; la soglia può; il periodo si ripubblica; dopo la finestra non si annulla più;
  - le quote non riscosse che tornano indietro;
  - il cambio del pubblicatore con timelock;
  - I11 end-to-end, con posizioni lette dalla catena e claim di chi ha bloccato;
  - T23 sul claim.
- Prova di mutazione: 7 mutanti, tutti rilevati: prova non verificata, pubblicatore non controllato, annullamento senza soglia, claim durante la finestra, totale oltre la quota, chiusura che non restituisce, claim senza harvest preventivo. L'ultimo era sopravvissuto alla prima suite e ha portato a un nuovo test.

## Cosa NON è ancora operativo (dichiarato, non simulato)
- **Il fetcher RPC** che produce il file di dati dalla storia delle transazioni del mint (`getSignaturesForAddress` sul mint, più `preTokenBalances`/`postTokenBalances`; i trasferimenti dei mint con transfer fee usano sempre `transfer_checked`, che include il mint). ✅ Fatto in `web/src/lib/snapshot.ts` (eventi `Locked`/`Withdrawn`/`JarLockFee`/`JarOwedSwept` per i lock e il controllo I11; proprietari dei conti dei programmi esclusi). Verificato su Surfpool (`web/tests/chain/rewards-pipeline.test.ts`): file identico a ogni ricostruzione, quote calcolate da `jar-snapshot`, pubblicate e riscosse. Limite noto: un cambio di proprietario di un conto (SetAuthority) non tocca il mint e non viene visto.
- Il servizio che esegue periodicamente snapshot e pubblicazione con la chiave del pubblicatore, e il controllo automatico che avvisa i guardian se una radice non torna (audit M2-01). Il controllo esiste come comando: `npm run rewards -- verifica <mint> <periodo>` ricostruisce i dati dalla blockchain e confronta radice, totale e `data_hash` (test su Surfpool con una radice falsa scoperta). Manca solo l'esecuzione automatica a ogni pubblicazione.
- ✅ Recupero della rent delle ricevute (audit M2-04): `close_claim_receipt`, permissionless, solo a periodo chiuso, rent sempre a chi ha riscosso. Nel sito: "Il mio wallet", sezione "SOL da recuperare".

## Rischio residuo (da conoscere)
Il pubblicatore può pubblicare una radice falsa, per esempio assegnando a sé la quota ricompense. Limiti: il totale non supera la quota ricompense di quel token, la radice è pubblica e verificabile, e i guardian possono annullarla per 24 h. **Se i guardian non controllano, la radice falsa viene pagata.** Gli altri fondi non sono a rischio: depositi, lock e le altre quote del motore. Vedi audit M2-01.
