# ADR 0007 — F2-2: Tax Engine e lock senza tassa (risultati)

Stato: accettato · Data: 17/12/2026 · Owner: Transfer Fee Engineer, Vault Engineer, Security Engineer

## Cosa è operativo (implementato on-chain e verificato con test sul `.so` reale in LiteSVM)

### `jar_tax_engine` (`9w92FXrS…`)
| Istruzione | Chi la firma | Note |
|---|---|---|
| `init_tax_state` | chiunque | Solo per i mint con `TokenRecord` di `jar_factory`; copia tassa e ripartizione (immutabili, ADR 0005). Crea `engine_vault` |
| `harvest` | chiunque | Da 1 a 25 conti Token-2022 (T15) → tasse nel mint |
| `distribute` | chiunque | Preleva le tasse dal mint, le ripartisce con `split_tax` (1% JAR, poi burn/ricompense/creatore/liquidità, resto al burn: I6) e **brucia subito** la quota burn |
| `claim_creator` | **solo il creatore** | Ritira `creator_pending` verso un conto a sua scelta (il trasferimento paga la tassa del token) |
| `refund_withheld` | **solo la PDA di `jar_vault`** (T24) | Restituisce a un conto la tassa trattenuta su di esso |
| `receive_jar_sweep` | **solo la PDA di `jar_vault`** (T24) | Accredita al secchio JAR la quota dell'1% dei lock, a importo pieno |

Il programma non ha admin. Tutti i token del motore stanno in un solo conto (`engine_vault`) e i "secchi" sono contatori, così le quote non pagano la tassa passando da un conto all'altro. Invariante verificata on-chain a ogni movimento: `saldo(engine_vault) ≥ jar + ricompense + creatore + liquidità`.

### `jar_vault`: modalità JAR (ADR 0003)
| Istruzione | Chi la firma | Note |
|---|---|---|
| `lock_jar(...)` | depositante | Harvest preventivo del `lock_vault` (T23), trasferimento, rimborso della tassa. Accredita `ricevuto − 1%`; l'1% va in `jar_owed`. Tassa 6%: 1000 inviati, 990 accreditati. Bloccato dalla pausa |
| `withdraw_jar(amount)` | **solo il beneficiario** | Harvest preventivo della destinazione, trasferimento, rimborso: il beneficiario riceve l'importo pieno. Non legge la pausa (I7) |
| `sweep_jar_owed` | chiunque | Versa `jar_owed` al Tax Engine; esce solo quella quota, mai le posizioni |

I1 ora è `saldo(lock_vault) ≥ total_locked + jar_owed`. `withdraw` classico resta disponibile per ogni posizione, anche aperta con `lock_jar`: è l'uscita che non dipende dal Tax Engine (paga la tassa).

## Test (13 nuovi, `tests/integration/tests/tax_engine.rs`)
I6 con importi esatti e con resti; burn che riduce l'offerta; solvibilità; `claim_creator` solo del creatore e una volta sola; **T24** (firma falsa → `ConstraintSeeds`, PDA non firmata → `AccountNotSigner`, anche per `receive_jar_sweep`); limiti di `harvest`; `init_tax_state` solo per token JAR e una volta sola; lock senza tassa (990 su 1000 al 6%); ritiro a importo pieno; **T23** (la tassa già trattenuta sul `lock_vault` o sul conto di destinazione non viene rimborsata ma va al mint); sweep; pausa; attacchi (mint non JAR, contabilità di un altro token, posizione altrui, destinazione = vault, sweep verso un conto falso o un programma falso); scenario multi-utente con **conservazione dell'offerta** (`offerta = Σ saldi + Σ trattenute`), I1 e solvibilità a ogni passo.

Prova di mutazione (5 mutanti, tutti rilevati): niente harvest preventivo nel lock (T23), refund senza vincolo sulla PDA (T24), distribute senza burn, sweep che non azzera `jar_owed`, lock senza l'1% JAR.

Campagna Trident su `jar_vault` ripetuta dopo la modifica (10 000 × 80, exit 0), con I1 esteso a `jar_owed`.

## Cosa NON è ancora operativo (dichiarato, non simulato)

> **Aggiornamento (ADR 0008, 0010):** ricompense, liquidità e quota JAR ora hanno le loro uscite. La sezione sotto descrive lo stato al momento di F2-2.

Le quote **JAR, ricompense e liquidità** si accumulano in `engine_vault` in contatori pubblici, ma **oggi non esiste alcuna istruzione che le faccia uscire**:
- JAR: lo swap verso JAR e il suo burn richiedono il pool di JAR (Fase 3);
- ricompense: arrivano con le ricompense a snapshot (F2-3);
- liquidità: richiede il pool del token, cioè la graduation (Fase 3).

Conseguenza da ricordare: `jar_tax_engine` **non va reso immutabile** finché queste uscite non sono implementate e verificate, altrimenti le quote resterebbero bloccate per sempre. Nessuno, nemmeno il team, può prelevarle nel frattempo.

## Limiti e note
1. `distribute` può essere chiamata da chiunque in qualsiasi momento: la ripartizione è deterministica, quindi chiamarla non dà vantaggi.
2. Chi chiama `refund_withheld` o `receive_jar_sweep` deve passare dal vault, che fa sempre l'harvest preventivo nella stessa istruzione; senza quell'harvest il rimborso includerebbe tasse altrui (T23). È l'unico punto in cui la correttezza del Tax Engine dipende da un altro programma.
3. `BurnStats` di `jar_vault` registra i burn volontari; i burn delle tasse sono in `TaxState.total_burned`.
