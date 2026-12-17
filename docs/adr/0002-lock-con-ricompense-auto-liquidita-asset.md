# ADR 0002 — Ricompense ai token bloccati, auto-liquidità, coppie con asset tokenizzati, MVP

- Data: 17/12/2026
- Stato: **accettata**, tranne il punto 2.3, che è aperto
- Decisore: proprietario del progetto. Redazione: Chief Protocol Architect, Vault Engineer, Tokenomics Engineer.
- Estende: ADR 0001.

## 1. Chi blocca i token non perde le ricompense (caratteristica distintiva di JAR)

**Problema osservato sugli altri launchpad.** Quando un utente blocca i token, questi passano in un vault di proprietà di un programma. Uno snapshot dei detentori vede il vault, non l'utente, e l'utente perde le ricompense. È esattamente il comportamento opposto a quello desiderabile: chi si impegna più a lungo viene penalizzato.

**Soluzione JAR: attribuzione delle posizioni bloccate al proprietario.**
1. Lo snapshot legge, allo stesso slot:
   - tutti i token account del mint;
   - tutte le `LockPosition` di `jar_vault` per quel mint (account on-chain, quindi verificabili).
2. Il saldo del `lock_vault` **non** viene contato come detentore. Al suo posto ogni `LockPosition` conta per il suo `beneficiary`, con l'importo ancora bloccato (`amount − withdrawn`).
3. Controllo di coerenza obbligatorio nel tool di snapshot: `saldo(lock_vault) == Σ posizioni attive` (invariante I1). Se non torna, lo snapshot viene rifiutato.
4. Un wallet con token liberi **e** token bloccati riceve la somma dei due pesi.
5. **Bonus di fedeltà (opzionale, scelto dal creatore e immutabile dopo il lancio):** moltiplicatore sul peso delle posizioni bloccate, per esempio 1,0× senza lock, 1,25× per 30 giorni, 1,5× per 90 giorni, 2× per 180 giorni o più. La tabella è costante e pubblicata.
6. Le ricompense restano **pull**: il beneficiario fa `claim` sul proprio wallet. Non deve ritirare il lock per riscuotere.

Nuova invariante **I11:** per ogni snapshot, il peso attribuito a `lock_vault` = 0 e Σ pesi delle posizioni = saldo del vault × moltiplicatori.

Estensione futura (non nell'MVP): adattatori per i locker di terze parti più diffusi, per attribuire anche i loro lock ai proprietari leggendo i loro account on-chain.

### 1.1 Interazione con la Transfer Fee: lock senza tassa
Con la tassa su tutti i trasferimenti, bloccare i token (wallet → vault) e ritirarli (vault → wallet) pagherebbe la tassa due volte.

Soluzione, possibile solo per i token creati con JAR: la `withdraw_withheld_authority` è la PDA del Tax Engine, quindi il Tax Engine può recuperare con `withdraw_withheld_tokens_from_accounts` la tassa trattenuta **sul `lock_vault`** e accreditarla alla posizione.
- La parte **personalizzabile** della tassa viene rimborsata a chi blocca.
- L'**1% JAR resta dovuto** (regola "per sempre" dell'ADR 0001).
- Esempio: il token ha una tassa del 6%. Blocco 1 000 token: il vault riceve 940 e la posizione viene accreditata con 990, cioè 1 000 meno l'1% JAR. I 50 token di differenza arrivano con il rimborso dal withheld del vault.
- Invariante: `saldo(lock_vault) + withheld rimborsabile ≥ Σ posizioni`, verificato a ogni istruzione e nel fuzzing.
- Per i token esterni (non creati con JAR) il rimborso è impossibile: la tassa si paga, e l'interfaccia lo mostra prima della firma.

## 2. Tassa 1–10% con auto-liquidità (stile SafeMoon)

### 2.1 Destinazioni della parte personalizzabile (oltre l'1% JAR fisso)
| Destinazione | Effetto | Limiti |
|---|---|---|
| Ricompense ai detentori (stesso token o SOL), tramite snapshot | Rendimento per detentori e lock | — |
| **Auto-liquidità** | Metà della quota viene scambiata con l'altra valuta del pool e aggiunta alla liquidità. **Gli LP generati vengono bruciati subito** | — |
| Burn dello stesso token | Riduce l'offerta | — |
| Wallet del creatore | Ricavo del progetto | ≤ 5% (tetto costante) |

La somma è sempre ≤ 10% (inclusa la quota JAR dell'1%). Lo split è fissato al lancio; le modifiche passano da timelock e poi dal ritardo di 2 epoch di Token-2022.

### 2.2 Lezione da SafeMoon applicata
SafeMoon ha reso popolare l'auto-liquidità, ma la liquidità generata finiva sotto il controllo del team, che poteva ritirarla (è uno dei motivi del suo crollo). In JAR:
- gli LP dell'auto-liquidità sono **bruciati nella stessa istruzione** che li crea, quindi nessuno può ritirarli;
- l'operazione è permissionless, con `min_out` e lotti massimi (anti-sandwich);
- la dashboard mostra la liquidità aggiunta e gli LP bruciati, con le transazioni.

### 2.3 Aperto
Incentivo per chi avvia le operazioni periodiche (harvest, buyback JAR, auto-liquidità, snapshot): proposta di una piccola ricompensa fissa per esecuzione, pagata dalla quota del protocollo.

## 3. Coppie con asset tokenizzati

- Alla graduation il creatore sceglie la valuta di coppia del pool Raydium CPMM: **SOL (default)**, una stablecoin oppure un **token di asset tokenizzato** in whitelist.
- Lo stesso elenco vale come valuta per le ricompense.
- **Whitelist `QuoteAssetRegistry`** (PDA di `jar_governance`, modifiche con timelock). Per ogni mint registra: emittente, tipo di asset, link alla documentazione, verifica delle estensioni Token-2022.
- Rifiuto automatico on-chain dei mint con `PermanentDelegate`, `freeze_authority` attiva, `TransferHook` o `DefaultAccountState=Frozen`. Questo protegge il vault e il pool (regola T10).
- La graduation verso una coppia non-SOL richiede che la curva raccolga in SOL e converta al momento della graduation. In alternativa la curva raccoglie direttamente nella valuta di coppia: da decidere nella Fase 0 in base alla liquidità reale di quel token.
- Responsabilità: JAR non emette asset reali. L'inclusione in whitelist è una decisione di governance documentata, e serve un parere legale per giurisdizione prima di mainnet.

## 4. MVP (prima release su devnet)

Ordine confermato: prima le fondamenta di custodia, poi il resto.

**MVP**
- Launchpad (curva, anti-sniping, graduation con LP bruciati, refund)
- Token Factory (Token-2022, tassa 1–10%, 1% JAR fisso)
- Tax Engine (harvest, buyback & burn JAR, auto-liquidità, ricompense, creatore)
- LOCK con lock senza tassa e ricompense mantenute
- BURN
- Ricompense a snapshot con radice di Merkle
- Whitelist degli asset di coppia
- Guardian
- Dashboard

**Dopo l'MVP**
- SELL condizionale
- Servizi al 3% sui token esterni
- Adattatori per locker di terze parti
- Routing Jupiter
