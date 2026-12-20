# The Last Degen — Architettura del protocollo

> Stato: **proposta v0.1 da approvare** (17/12/2026). Nessun codice on-chain è ancora scritto. Le affermazioni marcate **[DA VERIFICARE]** vanno confermate con test su devnet nella Fase 0 prima di diventare requisiti.

> **Decisioni successive che prevalgono su questo documento:** `docs/adr/0001-…` (tassa 1–10% con l'1% JAR fisso, 3% sui token esterni, LP bruciati) e `docs/adr/0002-…` (lock con ricompense mantenute, lock senza tassa, auto-liquidità, coppie con asset tokenizzati, perimetro MVP).

## 1. Obiettivi e principi non negoziabili

1. **Custodia non sottraibile.** Nessuna autorità (admin, guardian, multisig, upgrade authority in esercizio normale) ha un'istruzione che sposti token depositati dagli utenti verso un indirizzo diverso dal proprietario della posizione.
2. **Uscita sempre disponibile.** Una posizione LOCK scaduta si ritira sempre, anche con il protocollo in pausa. La pausa blocca solo le *nuove* entrate.
3. **Parametri limitati nel codice.** Commissioni e tasse hanno tetti massimi che sono costanti del programma, non parametri. Ogni modifica dei parametri entro i tetti passa da un timelock ed emette un evento.
4. **Verificabilità.** Ogni autorità, condizione di sblocco, commissione e flusso di fondi è leggibile on-chain (account PDA deterministici + eventi). La dashboard mostra solo dati on-chain, con link all'account o alla transazione.
5. **Niente simulazioni nel prodotto.** Una funzione è "operativa" solo se è implementata on-chain e coperta da test (LiteSVM + devnet). Ciò che non è pronto è marcato come tale nell'interfaccia.

## 2. Toolchain (fissata)

| Componente | Versione | Motivo |
|---|---|---|
| Anchor CLI / anchor-lang / anchor-spl | 1.2.2 | Ultima stabile; feature di default `solana-v3` |
| Agave / Solana CLI | 4.1.2 | Coppia testata nella CI di Anchor 1.2.x |
| Rust host | 1.97.0 (già presente) | ≥ MSRV 1.89 di Anchor 1.2 |
| Token-2022 | programma `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` | Transfer Fee, Metadata |
| LiteSVM (Rust) | da decidere nello spike S0 | Deve combaciare con la linea `solana-*` dei crate (vedi §9) |
| Trident | 0.12.0 | Fuzzing stateful |
| Surfpool | 1.10.0 (1.11.0 non ha ancora binari) | Localnet con fork di mainnet/devnet |

## 3. Mappa dei programmi

JAR è diviso in **programmi Anchor separati**, così un bug in un modulo non dà accesso alla custodia degli altri. Le CPI tra programmi JAR passano solo da ID fissati nel codice (`address = ...`).

```
                    ┌────────────────────┐
                    │   jar_governance   │  config, timelock, guardian set,
                    │ (Config + Guardian)│  tetti, registro moduli
                    └─────────┬──────────┘
          legge Config / stato pausa (solo lettura, nessuna CPI di fondi)
   ┌──────────────┬───────────┼─────────────┬────────────────┐
   ▼              ▼           ▼             ▼                ▼
┌────────┐  ┌───────────┐ ┌─────────┐ ┌────────────┐  ┌────────────┐
│jar_    │  │jar_tax_   │ │jar_vault│ │jar_        │  │jar_sell    │
│factory │─▶│engine     │ │LOCK     │ │launchpad   │  │ordini SELL │
│TOKEN   │  │TAX ENGINE │ │BURN     │ │LAUNCHPAD   │  │escrow +    │
│FACTORY │  │harvest/   │ │REWARD   │ │curva +     │  │esecuzione  │
│        │  │split      │ │         │ │migrazione  │  │verificata  │
└────────┘  └───────────┘ └─────────┘ └─────┬──────┘  └─────┬──────┘
                                            │ CPI           │ CPI
                                            ▼               ▼
                                   Raydium CPMM      Raydium CPMM / Jupiter
                                                     (allowlist di ID)
```

DASHBOARD = frontend (Next.js + `@solana/kit`) + indicizzatore in sola lettura. Non è un programma.

### 3.1 `jar_governance` — Config, Timelock, GUARDIAN

**Account**
- `Config` PDA `["config"]`: `admin` (multisig Squads su devnet di test, mai una chiave personale), `pending_changes`, `protocol_fee_bps` per azione, `fee_recipient` (PDA `ProtocolTreasury`), `timelock_secs`, versione.
- `GuardianSet` PDA `["guardians"]`: lista di guardian (max N), soglia M-di-N.
- `PauseState` PDA `["pause", module_id]`: `paused_until` (unix ts), `reason_code`, `set_by`.
- `PendingChange` PDA `["change", id]`: nuova configurazione, `eta`. Si esegue solo dopo `eta`, e chiunque può leggerla prima.

**Poteri del GUARDIAN (limitati e verificabili)**

| Può | Non può |
|---|---|
| Mettere in pausa le **nuove** entrate di un modulo (nuovi lock, nuovi ordini, nuovi lanci, acquisti sulla curva) | Spostare, congelare o bruciare fondi degli utenti |
| Pausa con durata massima `MAX_PAUSE_SECS` (costante, es. 72 h), che scade da sola | Bloccare il ritiro di LOCK scaduti, l'annullamento di ordini SELL o i rimborsi del launchpad |
| Annullare una `PendingChange` durante il timelock (veto) | Cambiare commissioni o parametri, o nominare altri guardian |
| — | Rinnovare una pausa oltre il limite senza un voto M-di-N; dopo `MAX_CONSECUTIVE_PAUSES` serve l'admin con timelock |

Ogni azione emette `GuardianAction { guardian, module, action, until, slot }`.

### 3.2 `jar_factory` — TOKEN FACTORY

Crea mint Token-2022 personalizzabili in **una sola transazione atomica**, così il mint non resta mai in uno stato intermedio.

- Estensioni supportate di default: `TransferFeeConfig`, `MetadataPointer` + `TokenMetadata` (metadati nel mint), opzionale `NonTransferable` per badge.
- **Escluse di default:** `PermanentDelegate` (permetterebbe di prelevare token da qualsiasi wallet: incompatibile con il principio 1), `DefaultAccountState=Frozen`, `TransferHook` (vedi §5.3), `ConfidentialTransfer`. Una `freeze_authority` non è mai impostata.
- Assegnazione delle autorità alla creazione:
  - `mint_authority`: PDA del launchpad (se il token è lanciato) oppure **revocata** dopo il mint dell'offerta totale. Mai al creatore.
  - `transfer_fee_config_authority`: PDA di `jar_tax_engine` con `TaxPolicy` che fissa `max_bps` per quel token. In alternativa è `None` (tassa immutabile per sempre).
  - `withdraw_withheld_authority`: PDA di `jar_tax_engine`, così le tasse escono solo secondo la policy pubblicata.
  - `metadata update_authority`: creatore, oppure `None` (immutabile).
- Registra `TokenRecord` PDA `["token", mint]` con configurazione, autorità e hash della policy, letto dalla dashboard.

### 3.3 `jar_tax_engine` — TAX ENGINE

Distingue nettamente i due tipi di prelievo (vedi §6).

- `TaxPolicy` PDA `["policy", mint]`: `transfer_fee_bps`, `maximum_fee`, split in bps verso `burn`, `rewards`, `project_treasury` e `jar_protocol` (somma = 10 000), `max_bps` (tetto). Le modifiche passano dal timelock; in più **Token-2022 applica la nuova tassa solo dopo 2 epoch**, quindi c'è un doppio preavviso.
- `harvest(mint, accounts[])`: **permissionless**. Raccoglie con `harvest_withheld_tokens_to_mint` i token trattenuti negli account dei detentori e li porta nel mint.
- `distribute(mint)`: permissionless. Esegue `withdraw_withheld_tokens_from_mint` verso la PDA del motore e ripartisce in base allo split: brucia la quota burn, deposita la quota rewards nel `RewardPool` di `jar_vault` e trasferisce le quote treasury e protocollo. Emette `TaxDistributed`.
- Nota: anche la distribuzione dei token tassati paga la transfer fee. Il motore lo calcola con `calculate_epoch_fee` e lo tiene in conto negli importi; i test delle invarianti lo verificano.

### 3.4 `jar_vault` — LOCK, BURN, REWARD

**LOCK**
- `LockPosition` PDA `["lock", owner, mint, nonce]`: `amount`, `start_ts`, `unlock_ts`, opzionale `cliff_ts`/`vesting` lineare, `beneficiary` (immutabile o modificabile solo dal proprietario), `withdrawn`.
- Custodia: token account `["lock_vault", mint]` di proprietà della PDA `VaultAuthority`. **L'unica istruzione che trasferisce in uscita è `withdraw`**, firmata dal `beneficiary`, con importo ≤ sbloccato − già ritirato. Nessuna istruzione admin di uscita.
- Il ritiro non controlla `PauseState`.
- Il deposito di token con transfer fee registra l'importo **effettivamente ricevuto** (saldo dopo − saldo prima), non quello inviato.

**BURN**
- `burn(amount)`: l'utente brucia i propri token con la `burn` di Token-2022 (firma l'utente; nessun intermediario custodisce). Aggiorna `BurnStats` PDA `["burn_stats", mint]` (totale bruciato, conteggio) ed emette `Burned`.
- La quota burn del Tax Engine usa lo stesso contatore. L'offerta circolante è verificabile da `mint.supply`.

**REWARD**
- `RewardPool` PDA `["rewards", mint]`: accumulatore `acc_reward_per_share` (scala 1e12, u128), `total_weight`.
- Peso = importo bloccato × moltiplicatore di durata (tabella costante e pubblica). L'utente fa `claim` in modo pull. Nessuno può fare push verso terzi.
- Invariante: Σ ricompense reclamabili ≤ saldo del reward vault (test di invarianti e fuzzing).

### 3.5 `jar_sell` — SELL con condizioni autorizzate dall'utente

L'utente autorizza la vendita **depositando** in un escrow PDA e firmando condizioni esplicite:
- `SellOrder` PDA `["order", owner, nonce]`: `input_mint`, `amount`, `output_mint`, `min_out` (prezzo limite implicito), `expiry_ts`, `max_slippage` opzionale, `allowed_venues` (bitmask di DEX in allowlist), `keeper_fee` massima.
- `cancel`: sempre disponibile per il proprietario, anche in pausa. Restituisce l'intero escrow.
- `execute`: **permissionless** (keeper). Il programma esegue la CPI verso un venue in allowlist (Raydium CPMM in Fase 1; Jupiter in Fase 3 [DA VERIFICARE la fattibilità CPI con i limiti di account e CU]). Poi **verifica gli esiti**:
  1. diminuzione dell'escrow ≤ `amount`;
  2. aumento dell'ATA di output del proprietario ≥ `min_out`;
  3. nessun altro account dell'escrow è stato toccato.

  Se un controllo fallisce, la transazione è annullata. In questo modo anche un keeper malevolo non può danneggiare l'utente oltre le condizioni che l'utente ha firmato.
- Commissione JAR sulla vendita: dedotta in modo esplicito dall'output, entro il tetto, visibile nell'ordine prima della firma.

### 3.6 `jar_launchpad` — LAUNCHPAD

Decisioni e dettagli in ADR 0009 (curva fissa come pump.fun, niente scadenza né rimborsi).
- `Launch` PDA `["launch", mint]`: riserve virtuali e reali della curva (uguale per tutti, costanti in `jar_common::curve`), stato `ACTIVE → COMPLETE → GRADUATED`, commissioni pagate, numero di operazioni.
- PDA di sistema `["launch_signer", mint]`: custodisce i SOL raccolti e possiede il conto dei token della curva (ATA). Firma solo dentro `buy`, `sell` e `graduate`.
- `create_launch`: solo il creatore del token, nella stessa transazione di `jar_factory::create_token`, con offerta (1 miliardo) e decimali (6) fissi e l'intera offerta sulla curva. Nessuna allocazione al creatore.
- `buy` / `sell`: prodotto costante sulle riserve virtuali, `min_out` scelto dall'utente, commissione dell'1% in SOL, metà a `Config.fee_receiver` e metà al tesoro del buyback JAR (ADR 0011); nei primi 30 minuti commissione d'acquisto dal 50% all'1% e massimo 1M token per acquisto (anti-sniper), tassa del token applicata dal Token-2022 (la vendita è pagata sui token ricevuti). La pausa blocca lanci e acquisti, mai le vendite.
- **Graduation** (F3-2, permissionless a curva esaurita): commissione 1,5% (metà al buyback JAR), CPI a Raydium CPMM con pool all'indirizzo PDA `["pool", mint]`, SOL in WSOL, 100% degli LP bruciati nella stessa istruzione.
- **Valvola di sicurezza:** se la graduation non avviene entro 7 giorni dall'esaurimento della curva (es. Raydium ha disattivato la creazione di pool), le vendite sulla curva si riaprono da sole.

### 3.7 DASHBOARD

- Legge `Config`, `TokenRecord`, `TaxPolicy`, `LockPosition`, `RewardPool`, `BurnStats`, `Launch` ed eventi via RPC/websocket. Un indicizzatore opzionale (es. Postgres) è solo una cache: ogni valore riporta lo slot e il link all'account, e il client può ricalcolarlo da RPC.
- Mostra per ogni token: autorità attuali (o "revocata"), tassa attuale e programmata con l'epoch di attivazione, split, tetti, stato della pausa e storico delle azioni dei guardian.

## 4. PDA e CPI — regole

- Seed sempre con un prefisso letterale più le chiavi (`b"lock", owner, mint, nonce`). Bump canonico salvato nell'account e verificato con `bump = x.bump`.
- Ogni CPI verso programmi esterni usa `Program<'info, T>` oppure `address = ID` costante. Nessun programma è passato come `UncheckedAccount` senza verifica.
- Per i token: `InterfaceAccount<'info, Mint>` / `TokenAccount` con `token::token_program = token_program` e `transfer_checked` (obbligatorio per Token-2022, con decimali e fee).
- Firme PDA solo con seed del programma stesso. Un account che firma come PDA non viene mai passato a un programma fuori allowlist.
- Gli account remaining (`remaining_accounts`) sono validati uno per uno (owner, chiave attesa).

## 5. Studio: Token-2022, Transfer Fee, Transfer Hook, compatibilità DEX

### 5.1 Transfer Fee (estensione nativa)
- La tassa è trattenuta **nell'account del destinatario** (`withheld_amount`), non trasferita altrove durante il trasferimento: zero CPI e CU minimi.
- Parametri: `transfer_fee_basis_points` (≤ 10 000) e `maximum_fee` (tetto assoluto per trasferimento).
- Le modifiche diventano efficaci **dopo 2 epoch** (Token-2022 conserva `older` e `newer` fee config): preavviso on-chain verificabile.
- Il recupero richiede `harvest` (permissionless) e `withdraw` (solo con la `withdraw_withheld_authority`). Per questo in JAR quella autorità è una PDA del Tax Engine con regole pubbliche.
- I trasferimenti devono usare `transfer_checked` (o `transfer_checked_with_fee`). Gli integratori devono calcolare l'importo netto.

### 5.2 Compatibilità con Jupiter e Raydium
| Venue | Token-2022 + Transfer Fee | Transfer Hook | Note |
|---|---|---|---|
| Raydium CPMM | ✅ **Verificato** (ADR 0003, test sul programma reale) | ❌ Rifiutato (`NotSupportMint`, verificato) | Venue di destinazione per la graduation; anche PermanentDelegate è rifiutato |
| Raydium AMM v4 | Non supportato (solo SPL Token) | No | Da non usare |
| Raydium CLMM | Supporto parziale delle estensioni [DA VERIFICARE] | No | Fuori dall'MVP |
| Jupiter (aggregatore) | Instrada token con transfer fee tramite AMM compatibili [DA VERIFICARE, dopo l'MVP] | Solo programmi hook in whitelist [DA VERIFICARE] | La tassa si applica a ogni hop del percorso |

Righe di Raydium CPMM verificate nella Fase 0 (ADR 0003, `tests/spikes/tests/s0_3_raydium_cpmm.rs`).

### 5.3 Transfer Hook — decisione proposta
**Non usare Transfer Hook di default.** Motivi:
- compatibilità DEX ridotta (sopra);
- ogni trasferimento esegue codice arbitrario: richiede account extra (`ExtraAccountMetaList`), aumenta il consumo di CU ed è un rischio di DoS se l'hook fallisce;
- la tassa si ottiene già con Transfer Fee nativa.

Riserva: un hook *opzionale e in sola lettura* (es. statistiche) potrà essere valutato in Fase 3 con un ADR dedicato.

## 6. Commissioni: protocollo JAR ≠ tassa del token

| | Commissione di protocollo JAR | Tassa di trasferimento del token |
|---|---|---|
| Chi la decide | Governance JAR (timelock), entro un tetto costante | Il creatore del token, entro il tetto della Token Factory |
| Quando si applica | Solo sulle **azioni JAR**: acquisto/vendita sulla curva, esecuzione di SELL, graduation, creazione del token | **Ogni trasferimento** del token, ovunque (wallet, DEX) |
| Meccanismo | Calcolo esplicito nell'istruzione e trasferimento a `ProtocolTreasury` | Estensione Transfer Fee di Token-2022, trattenuta nell'account destinatario |
| Dove finisce | `ProtocolTreasury` PDA (uscite solo via governance con timelock, verso indirizzi pubblicati) | Split della `TaxPolicy`: burn, rewards, treasury del progetto ed eventuale quota JAR |

> **Aggiornamento:** le decisioni finali su tassa e commissioni sono in `docs/adr/0001-decisioni-tokenomics-e-launchpad.md` e prevalgono su §6.1.

### 6.1 Valutazione della commissione JAR del 3%
- **Come tetto massimo assoluto (`MAX_PROTOCOL_FEE_BPS = 300`)**: ragionevole e trasparente.
- **Come valore applicato a ogni azione**: sconsigliato. Esempio di una vendita SELL su DEX di un token con tassa del 3%: 3% (tassa del token) + 3% (JAR) + ~0,25% (DEX) ≈ **6,2% di costo**. Con Jupiter multi-hop la tassa del token si applica più volte. Questo spinge gli utenti fuori dal protocollo e peggiora il routing.
- **Proposta iniziale** (da validare con le simulazioni del Tokenomics Engineer): curva del launchpad 1%, graduation 1,5% della liquidità, esecuzione SELL 0,3%, creazione di token come costo fisso in SOL, LOCK/BURN/REWARD gratuiti. Tetto per azione 3% fissato nel codice.
- Tassa del token: tetto della Factory `MAX_TOKEN_TAX_BPS` da decidere (proposta 500 = 5%), con `maximum_fee` obbligatorio.

## 7. Upgrade authority e ciclo di vita

- Localnet e devnet: upgrade authority = keypair usa-e-getta di sviluppo (mai fondi reali).
- Prima di un eventuale mainnet (fuori dallo scope attuale): verifiable build (`anchor build --verifiable`), upgrade authority su multisig con timelock pubblico. Per `jar_vault`: valutare l'immutabilità dopo l'audit indipendente.

## 8. Eventi (per la dashboard)

`TokenCreated`, `TaxPolicyChanged`, `TaxHarvested`, `TaxDistributed`, `Locked`, `Withdrawn`, `Burned`, `RewardDeposited`, `RewardClaimed`, `OrderCreated`, `OrderExecuted`, `OrderCancelled`, `LaunchCreated`, `CurveTrade`, `LaunchGraduated`, `LaunchRefunded`, `GuardianAction`, `ChangeQueued`, `ChangeExecuted`, `ChangeVetoed`.

## 9. Rischio di compatibilità del toolchain (spike S0-1)

Anchor 1.2.2 usa di default i crate `solana-*` 3.x. LiteSVM 0.17/0.18 usa i crate 4.x di Agave 4.3 e richiede MSRV 1.97.1. Le opzioni da provare in S0-1:
- (a) Anchor default `solana-v3` + LiteSVM Rust della linea 3.x (≤ 0.12) in un crate di test separato che carica i `.so`;
- (b) Anchor con feature `solana-v4` + LiteSVM 0.18 (Rust ≥ 1.97.1);
- (c) test di integrazione in TypeScript con `litesvm` npm 1.6, che carica i `.so` compilati e disaccoppia le versioni dei crate.

Criterio di scelta: `cargo tree -d` senza duplicati `solana-*` e Token-2022 incluso con le estensioni necessarie.
