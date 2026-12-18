# Audit interno M1 — `jar_governance` e `jar_vault`

> Revisione **interna** (Smart Contract Auditor + Security Engineer del team), 17/12/2026, commit di partenza `4c8d825`.
> **Non sostituisce l'audit indipendente**, obbligatorio prima di qualsiasi deploy su mainnet.

## Perimetro e metodo
- Codice: `programs/jar_governance`, `programs/jar_vault`, `crates/jar_common`.
- Revisione manuale di ogni istruzione: firmatari, owner e discriminatori, seed e bump, CPI, aritmetica, chiusura degli account, poteri di admin e guardian.
- Test sul `.so` reale (LiteSVM): 36 test di integrazione e di attacco, 18 test di logica (con proptest).
- **Campagna Trident 1** (`trident-tests/fuzz_0`, `scripts/fuzz.sh`): 10 000 iterazioni da 80 operazioni (lock, ritiri, chiusure, burn, salti di tempo, pause), circa 800 000 operazioni, confrontate con un modello di riferimento. Invarianti controllate: I1, I2, I3, I7, T9, pausa sui lock, coerenza di `BurnStats` e dell'offerta. Esito: **nessuna violazione**.
- **Verifica che il fuzzer trovi i bug.** Ogni mutante inserito di proposito viene rilevato, con il messaggio dell'invariante corretta:

| Mutante | Rilevato da |
|---|---|
| `withdraw` senza limite della quota sbloccata | I2/I3 |
| `withdraw` senza `has_one = beneficiary` | I2/I3 |
| `lock` accredita l'inviato invece del ricevuto | T9 |
| `lock` ignora la pausa | pausa sui lock |

## Risultati

| ID | Gravità | Stato | Titolo |
|---|---|---|---|
| M1-01 | **Alta** | Corretto | Una transfer fee modificabile permette all'autorità del token di confiscare i token bloccati |
| M1-02 | **Media** | Corretto | Un admin compromesso può annullare le pause dei guardian ed esaurirne il limite |
| M1-03 | Bassa | Corretto | Le modifiche in coda sopravvivono alla rotazione dell'admin |
| M1-04 | Bassa (design) | Accettato (ADR 0006) | Una maggioranza di guardian può bloccare per sempre la governance con il veto |
| M1-05 | Bassa | Corretto | `AddQuoteAsset` su un mint già registrato resta in coda non eseguibile |
| M1-06 | Info | Risolto per i token JAR (ADR 0007) | Il ritiro di un token tassato paga la tassa del token |
| M1-07 | Info | Documentato | I token donati direttamente al `lock_vault` restano bloccati |
| M1-08 | Info | Corretto | Il fuzzing gira su una build SBPFv0; l'artefatto di produzione è SBPFv3 |
| M1-09 | Info | Rischio residuo | Upgrade authority |
| M1-10 | Info | Corretto | Gli strumenti scaricati in CI non sono verificati con hash fissati |
| M1-11 | Info | Accettato | Dipendenze vulnerabili di Trident, solo nell'harness di fuzzing locale |

### M1-01 — Transfer fee modificabile (Alta, corretto)
**Problema.** Un mint Token-2022 di terzi con `transfer_fee_config_authority` può essere bloccato nel vault. Dopo il lock l'autorità alza la tassa fino al 100% (attiva dopo 2 epoch). Al `withdraw` la tassa viene trattenuta sul conto di destinazione e l'autorità di prelievo la incassa. Il risultato è che un'autorità esterna a JAR sottrae i fondi bloccati, violando la regola "nessun admin può sottrarre i fondi".
**Correzione.** `jar_common::mint_policy` rifiuta per `MintUse::Vault` ogni mint con `transfer_fee_config_authority` impostata (`MutableTransferFee`). Il registro degli asset di coppia la accetta, ma la segnala (`QuoteAsset.has_mutable_transfer_fee`).
**Test:** `transfer_fee_modificabile_vietata_nel_vault` (unit) e `t10_mint_pericolosi_rifiutati` (integrazione).
**Fase 2.** I token del launchpad JAR hanno come autorità della tassa la PDA del Tax Engine, con tetto 1–10% (ADR 0001). Il vault dovrà ammettere **solo** quella autorità, con un test dedicato.

### M1-02 — Revoca della pausa da parte dell'admin (Media, corretto)
**Problema.** `unpause` era consentito all'admin. Un admin compromesso poteva annullare subito ogni pausa d'emergenza. Le nuove pause dei guardian arrivano al limite di 3 consecutive in poche ore, e l'azzeramento del contatore passa dal timelock dell'admin: i guardian restano senza difese.
**Correzione.** `unpause` richiede la soglia dei guardian; l'admin non ha più questo potere. L'evento `Unpaused` registra il numero di guardian firmatari.
**Test:** `sblocco_anticipato_solo_dalla_soglia_dei_guardian`.

### M1-03 — Modifiche in coda dopo la rotazione dell'admin (Bassa, corretto)
Se la chiave dell'admin è compromessa e viene sostituita con `SetAdmin`, le modifiche già messe in coda dall'attaccante restavano eseguibili. La mitigazione era solo il veto dei guardian.
**Correzione (18/12/2026).** `Config.admin_epoch` cresce a ogni `SetAdmin` eseguito. Ogni `PendingChange` salva il valore al momento della proposta, e le tre istruzioni di esecuzione rifiutano una modifica proposta prima della sostituzione (`StaleAdminEpoch`). Le modifiche vecchie restano visibili finché i guardian non le annullano con il veto, che restituisce la rent.
**Test:** `m1_03_rotazione_admin_invalida_le_modifiche_in_coda`.

### M1-04 — Veto illimitato dei guardian (design, decisione del proprietario)
Una maggioranza di guardian collusi può porre il veto a ogni modifica, compresa la propria sostituzione. I fondi degli utenti non sono a rischio: i guardian non muovono fondi e i ritiri non sono mai bloccati. Il rischio è il blocco della governance.
Opzioni possibili:
- (a) `SetGuardians` non soggetto a veto, ma con timelock più lungo;
- (b) un numero massimo di veti per finestra di tempo;
- (c) lasciare tutto com'è (scelta prudente per l'MVP).

### M1-05 — `AddQuoteAsset` duplicato (Bassa, corretto)
Se il mint era già nel registro, `execute_add_quote_asset` falliva all'`init` e la `PendingChange` restava in coda finché non riceveva il veto. Non era sfruttabile.
**Correzione (18/12/2026).** `queue_change` per `AddQuoteAsset` richiede come primo account extra la PDA del registro di quel mint e rifiuta la proposta se esiste già (`QuoteAssetAlreadyRegistered`).
**Test:** `m1_05_asset_duplicato_rifiutato_in_coda`.

### M1-06, M1-07 — vedi ADR 0004, "Limiti noti".

### M1-08 — Architettura SBPF (Info, corretto)
`anchor build` produce SBPFv3 (`e_flags = 3`). Il runtime di Trident 0.12 (Solana 2.3) carica solo v0–v2, quindi la campagna Trident usa una build v0 dello stesso sorgente.
**Correzione.** La campagna 2 (`tests/integration/tests/campaign2.rs`, audit M3 e M2-06) gira in LiteSVM sui `.so` SBPFv3 che vanno su devnet e copre tutti e cinque i programmi. **Verifica su devnet (18/12/2026, `solana feature status`):** il deploy SBPFv3 è attivo dall'epoch 1069 (SIMD-0178/0189/0377) e il deploy di SBPF v0–v2 è disattivato dall'epoch 1224 (SIMD-0500). Devnet accetta quindi solo il formato su cui gira la campagna 2. Lo script di deploy rifiuta un `.so` che non sia SBPFv3.

### M1-09 — Upgrade authority (Info, rischio residuo)
Chi detiene l'upgrade authority può sostituire il codice. Per la Fase 5: multisig, timelock sugli upgrade, verifiable build e, dopo l'audit indipendente, valutare `jar_vault` immutabile.

### M1-10 — Download in CI (Info, corretto)
La CI scaricava Agave 4.1.2 e Anchor 1.2.2 dalle release ufficiali su GitHub senza confrontarli con hash SHA-256 fissati.
**Correzione (18/12/2026).** La CI e `scripts/install-tools.sh` confrontano ogni file scaricato con l'impronta SHA-256 fissata (`sha256sum -c`): se non coincide, si fermano. Le impronte sono quelle registrate all'installazione iniziale (rapporto 00) e ricontrollate con un nuovo download.

### M1-11 — Dipendenze di Trident (Info, accettato)
`cargo audit -f trident-tests/Cargo.lock` segnala RUSTSEC-2024-0344 (curve25519-dalek), RUSTSEC-2022-0093 (ed25519-dalek) e RUSTSEC-2026-0258 (h2), più alcune librerie non mantenute. Arrivano tutte da Trident 0.12 / Solana 2.3 e stanno **solo** nell'harness di fuzzing, eseguito in locale su dati generati. Non entrano nei programmi on-chain né nella CI. Da rivalutare quando uscirà Trident 0.13 stabile.

## Note sugli strumenti
- `trident init` prova a usare `rustfmt +nightly` e installa da solo una toolchain nightly. Ho rimosso la nightly e usato un adattatore temporaneo che chiama il rustfmt stabile.
- In modalità parallela Trident 0.12 non stampa il motivo delle asserzioni fallite. Il fuzzer lo scrive in `trident-tests/fuzz_failures.log`, ignorato da git.
- TridentSVM non verifica le firme crittografiche: conta il flag `is_signer` degli account. I controlli dei programmi (`Signer`, `has_one`) restano verificati, mentre la crittografia delle firme è coperta dai test LiteSVM.
