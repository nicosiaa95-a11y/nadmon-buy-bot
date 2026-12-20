# The Last Degen — Modello di sicurezza

> Stato: proposta v0.1 (17/12/2026). Owner: Security Engineer. Revisione: Smart Contract Auditor. Ogni minaccia elencata deve avere un test di attacco in `tests/attacks/` che **fallisce in modo atteso** prima che il modulo sia dichiarato operativo.

## 1. Asset da proteggere

| Asset | Dove vive | Chi può farlo uscire |
|---|---|---|
| Token in LOCK | `lock_vault` (proprietario: PDA `VaultAuthority`) | Solo il `beneficiary`, dopo lo sblocco |
| Ricompense | `reward_vault` | Solo l'utente con `claim`, in proporzione al peso |
| Escrow SELL | `order_escrow` PDA | Il proprietario (`cancel`), oppure `execute` con controllo degli esiti |
| SOL della curva del launchpad | `curve_vault` PDA | `graduate` (verso il pool Raydium) oppure `refund` agli acquirenti |
| LP della graduation | Bruciati, oppure in `jar_vault` senza percorso di uscita revocabile | Nessuno (se bruciati) |
| Tasse trattenute | Account dei detentori → mint → PDA del Tax Engine | Solo `distribute`, secondo `TaxPolicy` |
| Tesoreria del protocollo | `ProtocolTreasury` PDA | Governance con timelock verso destinazioni pubblicate |

## 2. Attori e fiducia

| Attore | Fiducia | Poteri |
|---|---|---|
| Utente | Nessuna | Solo sulle proprie posizioni |
| Keeper (esegue SELL, harvest, graduation) | Nessuna | Istruzioni permissionless, con esiti verificati on-chain |
| Creatore di token o di lancio | Nessuna | Parametri entro i tetti, fissati alla creazione |
| Guardian (M-di-N) | Limitata | Pausa con scadenza delle nuove entrate e degli scambi del Tax Engine sul pool (auto-liquidità, buyback JAR), veto sulle modifiche in coda |
| Admin (multisig) | Limitata e ritardata | Modifiche di parametri entro i tetti, con timelock |
| Upgrade authority | **Massima: rischio residuo principale** | Sostituire il codice. Mitigazione: multisig, timelock, verifiable build e immutabilità di `jar_vault` prima del mainnet (ADR 0006) |

## 3. Invarianti (da verificare con test di proprietà e fuzzing Trident)

- **I1 Conservazione del vault:** per ogni mint, `saldo(lock_vault) ≥ Σ (amount − withdrawn) + jar_owed` (posizioni più la quota JAR dei `lock_jar` non ancora versata).
- **I2 Nessuna uscita non autorizzata:** ogni diminuzione di un vault di custodia corrisponde a `withdraw`, `claim`, `cancel`, `execute` (con esiti verificati), `graduate` o `refund`. Nessun'altra istruzione riduce i vault.
- **I3 Monotonicità del tempo:** `withdraw` prima di `unlock_ts` (o oltre la quota di vesting) fallisce sempre.
- **I4 Ricompense solvibili:** per ogni periodo `claimed ≤ total`; `saldo(engine_vault) ≥ Σ quote in attesa + ricompense messe da parte` (ADR 0008).
- **I5 Tetti delle commissioni:** le commissioni del launchpad sono costanti del programma, che nessuno può cambiare: 1% su acquisti e vendite, 1,5% alla graduation; per ogni token, `transfer_fee_bps ≤ MAX_TOKEN_TAX_BPS`. **Eccezione dichiarata (ADR 0011):** nei primi 30 minuti di un lancio la commissione d'acquisto parte dal 50% e scende in modo lineare all'1% (`buy_fee_bps`); l'extra va solo al buyback di JAR. Il tetto generico `MAX_PROTOCOL_FEE_BPS` proposto in 01 §6.1 non è implementato: non serve, perché la governance non può impostare commissioni.
- **I6 Split completo:** nella distribuzione delle tasse, `jar + burn + rewards + creator + liquidity = prelevato` (resto di arrotondamento verso il burn, mai verso il protocollo). Il Tax Engine resta solvibile: `saldo(engine_vault) ≥ Σ quote in attesa`.
- **I7 La pausa non intrappola:** con qualsiasi `PauseState`, `withdraw`, `cancel`, `claim`, `refund`, la vendita sulla curva del launchpad e la graduation restano eseguibili. Una curva esaurita e non graduata entro 7 giorni riapre le vendite (ADR 0009).
- **I8 Ordini SELL:** dopo `execute`, `Δescrow ≤ amount` e `Δoutput_utente ≥ min_out`. Altrimenti la transazione è annullata.
- **I9 Offerta del launchpad:** dopo la graduation `mint_authority == None`; i token creati non superano mai l'offerta dichiarata.
- **I11 Lock e ricompense:** in ogni snapshot il peso di `lock_vault` è 0 e le `LockPosition` contano per i loro beneficiari; `saldo(lock_vault) == Σ posizioni attive`, altrimenti lo snapshot viene rifiutato.
- **I12 Tassa sui lock:** `saldo(lock_vault) + withheld rimborsabile ≥ Σ posizioni`; il rimborso non tocca mai l'1% JAR.
- **I13 LP mai detenuti:** dopo la graduation e dopo ogni auto-liquidità, i token LP detenuti da JAR, dal creatore o dal keeper sono 0 (verificato da test: offerta del mint LP = 0 dopo ogni esecuzione, ADR 0009 e 0010).
- **I14 Tesoro del buyback:** il saldo del tesoro SOL di `jar_tax_engine` diminuisce solo con `buyback_jar_with_sol`, e i SOL usciti diventano JAR bruciati nella stessa istruzione (ADR 0011).
- **I10 Custodia della curva:** dopo ogni `buy` e `sell`, `lamport(PDA del lancio) ≥ rent + SOL raccolti` e `token(curva) ≥ token in vendita + token del pool`. **Modificata da ADR 0009:** niente scadenza né rimborsi; chi vuole uscire vende sulla curva.

## 4. Minacce e mitigazioni (tassonomia Solana)

| # | Minaccia | Mitigazione | Test di attacco |
|---|---|---|---|
| T1 | Firma mancante (missing signer) | `Signer<'info>` e `has_one = owner` / `beneficiary` | Ritiro con un firmatario diverso |
| T2 | Owner check mancante / account falsificato | Tipi Anchor `Account`/`InterfaceAccount`, `owner =`, discriminatori | Passare un account forgiato con gli stessi byte |
| T3 | PDA con seed collidenti o bump non canonico | Prefissi letterali distinti e bump salvato | Seed costruiti per collidere tra moduli |
| T4 | Type cosplay | Discriminatori Anchor; zero-copy rifiutato se sottodimensionato | Un `SellOrder` passato come `LockPosition` |
| T5 | CPI arbitraria (program ID non verificato) | `Program<T>` / `address = ID` e allowlist dei venue | Un finto "Raydium" che ruba l'escrow |
| T6 | Overflow o arrotondamenti | `checked_*`, u128 per i prodotti, arrotondamento a favore del protocollo e mai a sfavore dei vault | Fuzzing su valori estremi |
| T7 | Reinizializzazione | `init` (non `init_if_needed`) sugli account di stato | Re-init di una posizione esistente |
| T8 | Account duplicati mutabili | Vincolo `dup` di Anchor 1.x e controlli di chiavi distinte | Stesso account come sorgente e destinazione |
| T9 | Importo con transfer fee non contabilizzato | Contabilizzare il saldo ricevuto (dopo − prima) e usare `transfer_checked` | Deposito di un token con il 5% di tassa |
| T10 | Mint con estensioni pericolose (PermanentDelegate, Freeze, Hook malevolo) | La Factory non le crea; il vault rifiuta i mint con estensioni non in allowlist, con freeze authority o con transfer fee modificabile da un'autorità esterna (audit M1-01) | Lock di un mint con PermanentDelegate |
| T11 | Manipolazione del prezzo / sandwich su SELL e graduation | `min_out` firmato dall'utente; graduation con rapporto della curva; niente oracoli spot | Sandwich simulato in LiteSVM o Surfpool |
| T12 | Abuso dei poteri del guardian | Pausa con scadenza e solo sulle entrate; revocabile solo dalla soglia dei guardian, non dall'admin (audit M1-02); eventi; set di guardian sotto timelock | Un guardian prova a congelare i ritiri |
| T13 | Takeover dell'admin | Multisig, timelock e veto dei guardian; tetti costanti | Modifica dei parametri fuori tetto o senza attesa |
| T14 | Front-running della graduation o snipe del pool | Graduation atomica (creazione del pool e della liquidità nella stessa istruzione); indirizzo del pool = PDA del launchpad, che solo il programma può firmare (ADR 0009) | `t14_indirizzi_prefinanziati_non_bloccano_la_graduation`, `t14_pool_su_indirizzo_diverso_rifiutato` |
| T15 | DoS su `remaining_accounts` / limiti di CU | Limiti massimi di account per chiamata e harvest a lotti | Harvest con 1 000 account |
| T16 | Supply chain (crate o npm malevoli) | `Cargo.lock` e lockfile committati, `cargo audit`/`cargo deny`, versioni fissate, skill ToB supply-chain | Revisione in CI |
| T17 | Fuga di chiavi | Nessuna chiave nel repo; `.gitignore` per `*.json` keypair; keypair usa-e-getta; regole di diniego di Claude per `~/.config/solana` | Scansione dei segreti in CI |
| T19 | Radice di Merkle fraudolenta nello snapshot | Tool deterministico e pubblico, hash del file on-chain, finestra di contestazione, veto dei guardian, totale ≤ saldo del vault verificato on-chain | Radice con importi gonfiati per un wallet; `t19_*` in `rewards.rs`. Pubblicatore unico registrato in governance; verifica indipendente `npm run rewards -- verifica` (ricostruzione dalla blockchain, test con radice falsa); rischio residuo in audit M2-01 |
| T20 | Gioco dello snapshot (compra prima, vendi dopo) | Slot non annunciato o media di più snapshot; soglia minima | Saldo medio nel periodo (ADR 0008): `t20_comprare_alla_fine_non_conviene` |
| T21 | Doppio claim o claim con prova altrui | Bitmap dei claim per epoch; foglia legata al wallet firmatario | `t21_claim_unico_e_legato_al_wallet` (ricevuta per riga, foglia legata al firmatario) |
| T22 | Sandwich su buyback JAR e auto-liquidità | Lotti ≤ 0,2% della riserva del pool, intervallo minimo di 15 minuti, uscita minima calcolata on-chain; con commissione 0,25% e tassa ≥ 1% su entrambe le gambe il sandwich non rende (ADR 0010) | `intervallo_minimo_tra_esecuzioni`, `intervallo_e_lotti_limitati`; sandwich simulato con Surfpool (Fase 5) |
| T23 | Rimborso della tassa sui lock che incassa tasse altrui | Harvest obbligatorio dell'account di destinazione nella stessa istruzione (ADR 0003) | `t6b` nello spike; `t23_harvest_preventivo_sul_vault` e `withdraw_jar_importo_pieno` (ADR 0007) |
| T24 | Abuso dell'istruzione di rimborso del Tax Engine | Chiamabile solo con la firma della PDA di `jar_vault`; sorgente e destinazione vincolate | Chiamata diretta da un wallet: `t24_rimborso_solo_dal_vault` (ADR 0007) |
| T25 | Sniping al lancio | Nei primi 30 minuti commissione d'acquisto dal 50% all'1% in modo lineare e massimo 1M token per acquisto; l'extra va al buyback JAR. Limite: più acquisti o più wallet restano possibili, ma ognuno paga la commissione alta (ADR 0011) | `anti_sniper.rs`; campagna 2 con finestra attiva |
| T18 | Rischi del frontend (phishing, transazione diversa da quella mostrata) | Simulazione prima della firma; visualizzazione di tutti i trasferimenti; CSP | Test E2E di confronto tra transazione e riepilogo |

## 5. Simulazioni di attacco previste

1. **Drain del vault**: ogni istruzione chiamata con account avversari (fuzzing Trident con flussi multi-istruzione e invarianti I1–I4).
2. **Keeper malevolo**: `execute` con route verso un programma falso, con slippage estremo e con account di output sostituiti.
3. **Governance ostile**: admin compromesso che prova a spostare fondi o ad alzare le tasse oltre il tetto; guardian compromesso che prova a intrappolare gli utenti.
4. **Token ostili**: mint con PermanentDelegate, Freeze authority attiva, transfer hook che fallisce sempre, decimali estremi.
5. **Economici**: sandwich sulla curva e sulla graduation, manipolazione del peso delle ricompense (lock e unlock ripetuti, flash deposit prima della distribuzione).
6. **Fork di mainnet con Surfpool**: test di integrazione contro gli account reali di Raydium CPMM in un ambiente locale (nessun fondo reale).

## 6. Processo

- Ogni PR su `programs/` richiede: test verdi (LiteSVM **e** test on-chain dell'app su `solana-test-validator`, `cd web && npm run test:chain`: LiteSVM usa un affitto più basso di quello reale, audit M3-09), test di attacco aggiornati, revisione del Security Engineer e report del Smart Contract Auditor (skill `auditor-skill`, `tob-solana-vulnerability-scanner`, `tob-differential-review`).
- Prima di un'eventuale proposta di mainnet: freeze del codice, controlli compensativi di ADR 0006 (audit interno in una sessione nuova, fuzzing sull'architettura pubblicata, tetti sui depositi, bug bounty), verifiable build, upgrade authority rimossa dai programmi di custodia e approvazione esplicita del proprietario. L'audit esterno resta raccomandato, ma il proprietario vi ha rinunciato (ADR 0006).

## 7. Rischi residui dichiarati

- L'upgrade authority può cambiare il codice finché non viene resa immutabile o sottoposta a timelock: va dichiarato nella dashboard.
- Il comportamento di Raydium e Jupiter con Token-2022 dipende da terzi e può cambiare: test di compatibilità periodici su devnet.
- Le tasse di trasferimento sono visibili ma restano un costo per gli utenti; il tetto le limita ma non le elimina.
