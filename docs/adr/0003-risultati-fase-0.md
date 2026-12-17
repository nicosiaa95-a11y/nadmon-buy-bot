# ADR 0003 — Risultati della Fase 0 (toolchain e lock senza tassa)

- Data: 17/12/2026
- Stato: **accettata**: S0-1, S0-2, S0-3 e S0-4 completate.
- Redazione: Solana Blockchain Engineer, Transfer Fee Engineer, QA Engineer.

## S0-1 — Matrice delle versioni: decisa

| Opzione (architettura §9) | Esito |
|---|---|
| (a) Anchor `solana-v3` + LiteSVM 0.12 (linea 3.x) | ❌ **Scartata.** LiteSVM 0.12 (runtime Agave 3.x) rifiuta il `.so` prodotto dalle platform-tools v1.54 (`add_program_from_file` → `InvalidAccountData`) |
| (b) Anchor `solana-v4` + LiteSVM 0.18 | Non necessaria |
| **(b') Anchor default `solana-v3` + LiteSVM 0.18.4 + Rust host 1.97.1** | ✅ **Scelta.** Il programma Anchor viene caricato ed eseguito, e lo stato deserializzato con i tipi Anchor viene verificato nel test (`count == 0`, `authority == payer`) |
| (c) LiteSVM npm | Non necessaria |

Note:
- LiteSVM 0.18.4 usa `solana-instruction ~3.5`, `solana-keypair 3.1` e `solana-signer 3.0`, la stessa linea di Anchor 1.2.2. Per questo i tipi `Instruction`/`Pubkey` dei client Anchor passano direttamente a LiteSVM.
- `cargo tree -d` mostra ancora duplicati (`solana-address` 1.x/2.x, `solana-hash` 3/4, `solana-clock` 3/4 e simili) che provengono da LiteSVM (runtime 4.3). Non causano errori di tipo nei test; il criterio "nessun duplicato" è sostituito da "compila e i test eseguono il `.so` reale".
- LiteSVM 0.18.4 include **Token-2022 v11.0.0** e applica i limiti di rent come mainnet.
- Il Rust host è fissato a **1.97.1** in `rust-toolchain.toml`. I programmi si compilano con la toolchain SBF delle platform-tools **v1.54** (`anchor build --tools-version v1.54`).

## S0-2 — Workspace e CI: fatto

- `Cargo.toml` di workspace (`overflow-checks = true` in release), `rust-toolchain.toml`, crate `tests/spikes`.
- `.github/workflows/ci.yml`: fmt, clippy `-D warnings`, test, `cargo audit`, controllo che nessuna keypair o `.env` sia tracciata. Permessi del workflow: `contents: read`; `persist-credentials: false`.
- La build SBF dei programmi entrerà nella CI con la Fase 1, insieme al primo programma.

## S0-4 — Lock senza tassa: **verificato** (8/8 test su Token-2022 reale)

File: `tests/spikes/tests/s0_4_lock_senza_tassa.rs` (`cargo test -p jar-spikes`).

| # | Comportamento verificato | Conseguenza sul design |
|---|---|---|
| t1 | La tassa resta trattenuta nell'account del destinatario (1 000 inviati → 940 + 60 withheld al 6%) | Il deposito nel vault genera withheld sul vault |
| t2 | La `withdraw_withheld_authority` riporta il withheld nel vault **senza la firma del vault e senza nuova tassa** | Rimborso del deposito possibile: il vault arriva a 1 000 |
| t3 | La stessa autorità **non** può prelevare il saldo disponibile né trasferire da conti altrui | Il potere del Tax Engine è limitato al withheld: coerente con il principio 1 |
| t4 | `harvest_withheld_tokens_to_mint` è **permissionless** | Chiunque può spostare il withheld di un account nel mint: il rimborso deve essere **atomico** |
| t5 | Deposito + recupero nella stessa transazione → zero residui | Il `lock` di `jar_vault` farà transfer + CPI di rimborso nella stessa istruzione |
| t6 | Uscita: harvest preventivo dell'account utente, poi transfer, poi recupero → **rimborsata solo la tassa di quel trasferimento** | Anche il `withdraw` dal lock può essere senza tassa |
| t6b | Senza harvest preventivo l'utente incasserebbe anche tasse non sue (30 token) | **L'harvest preventivo è obbligatorio** (nuova minaccia T23) |
| t7 | Una nuova tassa vale solo da **epoch +2**: a +1 il trasferimento con la nuova tassa è rifiutato con `FeeMismatch` | Il preavviso di 2 epoch è garantito da Token-2022 |

### Design risultante per `jar_vault` + `jar_tax_engine` (sostituisce ADR 0002 §1.1 negli esempi)
- **`lock`** (istruzione unica):
  1. `transfer_checked_with_fee` dall'utente al `lock_vault`;
  2. CPI `jar_tax_engine::refund_lock_fee` (chiamabile solo dalla PDA del vault), che esegue `withdraw_withheld_tokens_from_accounts(source = lock_vault, destination = lock_vault)`;
  3. la posizione viene accreditata con `importo − 1%`;
  4. l'1% resta nel vault come `jar_owed` (contabile) e viene spostato periodicamente verso `JarBurnReserve`. La tassa di quel trasferimento interno è recuperata sul `JarBurnReserve` con la stessa tecnica, quindi senza perdite.
- **`withdraw`** (istruzione unica): `harvest` dell'ATA dell'utente → transfer dal vault all'utente → recupero del withheld sull'ATA dell'utente. L'utente riceve l'importo pieno.
- Questo vale **solo per i token creati con JAR**, in cui la `withdraw_withheld_authority` è la PDA del Tax Engine. Per i token esterni la tassa si paga e viene mostrata prima della firma.

### Nuove voci nel modello di sicurezza
- **T23** Rimborso che incassa tasse altrui (senza harvest preventivo). Mitigazione: harvest obbligatorio nella stessa istruzione; test t6b come test di regressione.
- **T24** Abuso di `refund_lock_fee`. Mitigazione: chiamabile solo con la firma della PDA di `jar_vault` (verifica del signer PDA e del program ID chiamante), `source` e `destination` vincolati al `lock_vault` o all'ATA del beneficiario in uscita.

## S0-3 — Compatibilità con Raydium CPMM: **verificata** (2/2 test sul programma reale)

File: `tests/spikes/tests/s0_3_raydium_cpmm.rs`. Programma reale Raydium CPMM di devnet (`DRaycpLY…`) e account di configurazione scaricati in sola lettura (`tests/spikes/fixtures/raydium-cpmm-devnet/`), eseguiti in LiteSVM.

**Dalla sorgente** (`raydium-cp-swap` @ `3d691227`, `utils/token.rs::is_supported_mint`): CPMM accetta mint Token-2022 solo con `TransferFeeConfig`, `MetadataPointer`, `TokenMetadata`, `InterestBearingConfig` o `ScaledUiAmount`. Qualsiasi altra estensione (compresi **TransferHook** e **PermanentDelegate**) è rifiutata, salvo una whitelist (`SupportMintAssociated`) gestita dall'admin di Raydium. Il mint degli LP è SPL Token classico.

**Verificato con i test:**
| Verifica | Risultato |
|---|---|
| Creazione del pool: token Token-2022 al 6% + token SPL | ✅ accettata; il vault del pool riceve 940 000 + 60 000 trattenuti; CPMM usa l'importo netto |
| Burn del 100% degli LP del creatore | ✅ supply LP = 0 dopo il burn: Raydium non conia mai le 100 unità "bloccate", quindi nessuno può più ritirare la liquidità |
| Vendita (token tassato → quote) | ✅ la tassa del 6% è trattenuta sul vault del pool (600 su 10 000) |
| Acquisto (quote → token tassato) | ✅ la tassa è trattenuta sul conto dell'acquirente |
| `min_out` irraggiungibile | ✅ lo swap è rifiutato (protezione usata da `jar_sell` e dal buyback) |
| Mint con TransferHook / PermanentDelegate | ✅ rifiutati con `NotSupportMint` |

**Conseguenze:**
- La tabella §5.2 dell'architettura è aggiornata: Raydium CPMM + Transfer Fee **verificato**; Transfer Hook **non supportato** (verificato).
- Il withheld che si accumula sul vault del pool (lato vendita) e sui conti degli acquirenti è recuperabile dal Tax Engine con `harvest` + `withdraw`, come previsto.
- **Jupiter** resta [DA VERIFICARE]: il routing è un servizio off-chain e non si prova in LiteSVM. Il test su devnet/mainnet è rinviato a dopo l'MVP (fuori perimetro, ADR 0002 §4).
- Nota: i test girano sul programma devnet di Raydium. Prima di un'eventuale fase mainnet va ripetuto con il binario mainnet (`CPMMoo8L…`), che ha gli stessi sorgenti ma configurazioni diverse.

## Supply chain — `cargo audit` (17/12/2026)
- 1 vulnerabilità: **RUSTSEC-2026-0620** (`curve25519-dalek` 4.1.3, bug nel backend AVX-512). Si trova solo nelle dipendenze di test (`litesvm → solana-keypair → ed25519-dalek`) e non entra nei programmi on-chain. Ignorata in modo esplicito in `.cargo/audit.toml`, con l'obbligo di rimuovere l'eccezione appena esiste un aggiornamento a monte.
- 5 avvisi "unmaintained" (`ansi_term`, `bincode`, `derivative`, `libsecp256k1`, `paste`), tutti transitivi dall'ecosistema Solana. Nessuna correzione disponibile; da rivalutare a ogni milestone.
- Con la Fase 1 la CI controllerà separatamente l'albero delle dipendenze dei programmi on-chain (`cargo tree -e normal -p <programma>`), che deve restare privo di vulnerabilità senza eccezioni.
