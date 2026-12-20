# The Last Degen — Piano di sviluppo

> Stato: proposta v0.1 (17/12/2026). Ambienti: **solo localnet (LiteSVM, Surfpool) e devnet**. Nessun mainnet senza un audit indipendente e la tua approvazione esplicita.

## Team e responsabilità

Definizioni degli agenti in `.claude/agents/` (uno per ruolo, con le skill di riferimento).

| Ruolo | Owner di |
|---|---|
| Chief Protocol Architect | Architettura, ADR, confini dei programmi, invarianti |
| Solana Blockchain Engineer | Toolchain, localnet e devnet, deploy su devnet, CU, verifiable build |
| Rust Smart Contract Developer | Implementazione TDD delle istruzioni Anchor |
| Tokenomics Engineer | Curva, split, ricompense, simulazioni in `sim/` |
| Transfer Fee Engineer | Token-2022 Transfer Fee, harvest/withdraw, Factory |
| Vault Engineer | `jar_vault` (LOCK/BURN/REWARD) ed escrow SELL |
| Security Engineer | Modello delle minacce, test di attacco, fuzzing, supply chain |
| Smart Contract Auditor | Revisione interna in sola lettura a ogni milestone |
| DeFi Integration Engineer | Raydium CPMM, Jupiter, matrice di compatibilità |
| Frontend Engineer | App Next.js e Dashboard, client da IDL |
| UI/UX Designer | Flussi, design system, trasparenza prima della firma |
| QA Engineer | Quality gate, CI, E2E, mutation testing |

## Struttura del repository (prevista)

```
programs/  jar_governance  jar_factory  jar_tax_engine  jar_vault  jar_sell  jar_launchpad
tests/     unit/ (LiteSVM)  integration/  invariants/ (proptest)  attacks/  surfpool/
trident-tests/   fuzz harness multi-istruzione con invarianti I1–I10
sim/       simulazioni economiche (Python/Rust), parametri e risultati
app/       Next.js + @solana/kit (dashboard e flussi utente)
clients/   client TS e Rust generati dall'IDL (Codama)
docs/      architettura, sicurezza, ADR, report di audit interni
```

## Fasi (MVP, vedi ADR 0002 §4)

### Fase 0 — Fondazioni e spike (≈1 settimana)
- S0-1 Matrice di versioni: Anchor 1.2.2 + LiteSVM (opzioni a/b/c in architettura §9), con `cargo tree -d` pulito. **Gate:** build e test di esempio verdi.
- S0-2 Workspace Anchor, CI (build, clippy, fmt, test, `cargo audit`, scansione dei segreti), `.gitignore` per le keypair.
- S0-3 **Compatibilità DEX su devnet**: mint Token-2022 con Transfer Fee, pool Raydium CPMM su devnet (coppia SOL e coppia token-token), swap, add liquidity e burn LP. Sostituisce le righe [DA VERIFICARE].
- S0-4 **Prova del lock senza tassa**: `withdraw_withheld_tokens_from_accounts` dal `lock_vault` con la PDA del Tax Engine (ADR 0002 §1.1).

### Fase 1 — Custodia e governance (≈2–3 settimane)
1. `jar_governance`: Config, timelock, GuardianSet, PauseState con scadenza, `QuoteAssetRegistry` (whitelist degli asset). Test: T12, T13, T10, I7.
2. `jar_vault` LOCK + BURN: lock, withdraw, vesting, burn con statistiche, bonus di durata. Test: I1–I3, T1–T9.
3. Campagna Trident 1 + audit interno M1.

### Fase 2 — Token, tasse e ricompense (≈3 settimane)
1. ✅ (ADR 0005) `jar_factory`: mint Token-2022 atomico, tassa 1–10% con l'1% JAR fisso, metadati, autorità alle PDA. Test: T10, I5.
2. ✅ (ADR 0007: harvest, split, burn, quota del creatore, lock senza tassa; JAR, ricompense e liquidità accumulate ma senza uscita fino a F2-3/Fase 3) `jar_tax_engine`: TaxPolicy e split; harvest; buyback & burn JAR (con `JarBurnReserve` finché JAR non ha un pool); auto-liquidità con LP bruciati; quota del creatore; rimborso della tassa sui lock. Test: I5, I6, I12, ritardo di 2 epoch.
3. ✅ (ADR 0008) **Ricompense a snapshot**: tool `snapshot/` deterministico (con attribuzione delle `LockPosition` ai proprietari), `RewardEpoch` con radice di Merkle, finestra di contestazione, `claim` con prova. Test: I4, I11, T19–T21.
4. ✅ Audit interno M2 (`docs/audit/M2-audit-interno.md`).

### Fase 3 — Launchpad (≈3 settimane)
1. ✅ F3-1 (ADR 0009) `jar_launchpad`: curva fissa come pump.fun (niente scadenza né rimborsi), creazione del lancio, buy e sell con la tassa del token e commissione dell'1%, pausa solo sugli acquisti. Test: I7, I10, T9.
1b. ✅ F3-2 (ADR 0009): graduation atomica e permissionless su Raydium CPMM con **LP bruciati al 100%**, commissione dell'1,5%, pool a indirizzo PDA, valvola di sicurezza a 7 giorni. Test sul programma reale di Raydium: I7, I13, T14. Da fare: smoke test su fork Surfpool/devnet (Fase 5).
1c. ✅ F3-3 (ADR 0010): buyback & burn JAR e auto-liquidità permissionless, a lotti ≤ 0,2% del pool e ogni 15 minuti, LP e JAR bruciati nella stessa istruzione; token JAR fissato una sola volta dalla governance.
1d. ✅ F3-4 (ADR 0011): anti-sniper al lancio (commissione dal 50% all'1% in 30 minuti, massimo 1M token per acquisto) e 50% delle commissioni della piattaforma al buyback & burn di JAR, eseguito da un'istruzione permissionless.
2. ✅ Campagna 2 multi-programma (LiteSVM + proptest sui `.so` SBPFv3 e Raydium reale, 300 sequenze senza violazioni) + audit interno M3 (`docs/audit/M3-audit-interno.md`; M3-02 corretto).

### Fase 4 — Prodotto (≈3 settimane, in parallelo dalla Fase 2)
1. ✅ Client Codama, app Next.js: crea e lancia, compra e vendi sulla curva, lock, burn, claim.
   - Fatto (`npm run test:chain`, 14 test): pagine Lanci, Crea un token, Token (curva, anti-sniper, compra/vendi, graduation, lock con vesting e beneficiario, prelievo, burn, raccolta tasse, quota del creatore, link) e Trasparenza (governance, pause, tesoro del buyback). Ogni azione è verificata su un `solana-test-validator` reale con Raydium CPMM ; `npm run localnet` avvia una rete locale con due token di prova.
   - Ricompense dei detentori: pannello di riscossione che ricalcola la radice dal file delle righe e la confronta con quella on-chain (`web/src/lib/rewards.ts`, prove identiche a `tools/snapshot`, verificato da `tests/unit/rewards.test.ts`). Flusso completo su Surfpool con il tempo che avanza (`tests/chain/rewards.test.ts`: pubblicazione, finestra di 24 ore, claim senza tassa, doppio claim e riga altrui rifiutati).
   - Ricompense operative: `npm run rewards -- prepara|pubblica` ricostruisce i saldi dalla blockchain, calcola con `jar-snapshot` e pubblica; il sito carica il file da `public/rewards`.
2. ✅ DASHBOARD: pagina "Il mio wallet" (token, lock come proprietario o beneficiario con prelievo, quote del creatore, ricompense aperte), Trasparenza con le modifiche della governance in attesa (data di esecuzione, pulsante "Applica" permissionless), pagina del token con totali di buyback JAR, JAR bruciati, liquidità aggiunta e LP bruciati, periodi con radice e link ai file. Dati in `web/src/lib/dashboard.ts`, verificati da `tests/chain/app.test.ts` e `tests/chain/governance.test.ts` (Surfpool: attesa di 48 ore).
3. ✅ E2E nel browser (`npm run test:e2e`): Playwright contro un validatore locale con un wallet Wallet Standard di prova (chiave usa-e-getta in memoria, iniettato solo dal test). Collegamento, creazione, acquisto, lock, burn, pagine wallet e trasparenza. Devnet: in Fase 5.

### Fase 5 — Devnet pubblica e preparazione all'audit
- ✅ Punti aperti degli audit interni chiusi (18/12/2026): M1-03 (modifiche in coda invalidate dal cambio di admin), M1-05 (asset duplicato rifiutato in coda), M1-10 (impronte SHA-256 fissate in CI), M2-04 (`close_claim_receipt` e recupero della rent dal sito), M2-05 e M2-10 (fetcher), M2-06 e M1-08 (campagna 2 sui `.so` SBPFv3 estesa a lock JAR e ricompense), M2-01 (verificatore indipendente `npm run rewards -- verifica`). Restano decisioni del proprietario: tetto per periodo (M2-01), M1-04, M3-01.
- ✅ Script di deploy `npm run deploy` (`web/scripts/deploy.ts`): rifiuta ogni rete che non sia devnet o un validatore locale (controllo del genesis hash), controlla program ID e formato SBPFv3, verifica che Raydium CPMM esista, pubblica i cinque programmi via RPC, inizializza governance (2 guardian su 3, attesa 48 ore) e tesoro del buyback, e con `--prova` crea e compra un token di prova. Si può rilanciare: salta ciò che è già fatto. Chiavi usa-e-getta in `~/.jar-devnet`, fuori dal repository; rapporto pubblico in `deployments/<rete>.json`. Prova generale completa su un validatore locale con Raydium. Su devnet tutti i controlli passano; **in attesa di circa 6,8 SOL di devnet** sul deployer (il faucet rifiuta le richieste da questo ambiente).
- Deploy su devnet con keypair di sviluppo, keeper di test e documentazione per gli auditor (skill `tob-audit-prep-assistant`), freeze del codice.
- Controlli compensativi di ADR 0006 (audit interno finale in una sessione nuova, tetti sui depositi, bug bounty).
- **Stop.** Il mainnet richiede la tua approvazione esplicita, data al momento. Resta consigliato un parere legale.

### Dopo l'MVP
`jar_sell` (SELL condizionale), servizi al 3% sui token esterni, adattatori per locker di terze parti, routing Jupiter.

## Definition of Done (per ogni funzione)
1. Istruzione on-chain implementata, senza mock.
2. Test unitari e di integrazione LiteSVM sia per i percorsi felici sia per quelli d'errore.
3. Invarianti coinvolte coperte da property test e fuzzing.
4. Test di attacco della relativa minaccia che falliscono in modo atteso.
5. Eventi emessi e letti dalla dashboard.
6. Verifica su devnet con la firma della transazione registrata nel PR.
7. Revisione del Security Engineer e nota dell'auditor interno.

## Decisioni

> Le decisioni 1–5 sono state prese il 17/12/2026: vedi `docs/adr/0001-decisioni-tokenomics-e-launchpad.md` (tassa 1–10% con 1% fisso per il buyback & burn di JAR, 3% di servizio sui token esterni, LP bruciati, ricompense nello stesso token). Restano aperti: snapshot delle ricompense, asset reali e destinazioni della tassa (ADR 0001 §5–7), più i punti 6–7 qui sotto.

### Elenco originale
1. **Commissione JAR:** confermi il 3% come *tetto* massimo, con valori per azione più bassi (proposta in architettura §6.1)? Oppure vuoi il 3% applicato a un'azione specifica?
2. **Tetto della tassa sui token** creati dalla Factory: proposta 5% (500 bps) con `maximum_fee` obbligatorio.
3. **LP alla graduation:** bruciati (irreversibile) oppure bloccati a tempo in `jar_vault`?
4. **Modello del launchpad:** bonding curve (proposta), oppure fair launch o presale a prezzo fisso?
5. **Quota JAR sulle tasse dei token:** prevista (es. una parte dello split) oppure zero, con ricavi solo dalle azioni JAR?
6. **Governance:** multisig Squads con quanti firmatari e quale timelock (proposta 48 h)?
7. **Jupiter:** basta Raydium CPMM per la Fase 3, con Jupiter come miglioramento successivo?
