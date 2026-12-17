# JAR — Piano di sviluppo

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

## Fasi

### Fase 0 — Fondazioni e spike (≈1 settimana)
- S0-1 Matrice di versioni: Anchor 1.2.2 + LiteSVM (opzioni a/b/c in architettura §9), con `cargo tree -d` pulito. **Gate:** build e test di esempio verdi.
- S0-2 Workspace Anchor, CI (build, clippy, fmt, test, `cargo audit`, scansione dei segreti), `.gitignore` per le keypair.
- S0-3 **Compatibilità DEX su devnet**: crea un mint Token-2022 con Transfer Fee, un pool Raydium CPMM su devnet, uno swap; prova del routing Jupiter dove possibile. Sostituisce le righe [DA VERIFICARE].
- S0-4 ADR sulle decisioni aperte (vedi sotto).

### Fase 1 — Nucleo di custodia (≈2–3 settimane)
1. `jar_governance`: Config, timelock, GuardianSet, PauseState (con scadenza). Test: T12, T13, I7.
2. `jar_vault` LOCK + BURN: lock, withdraw, vesting lineare, burn con statistiche. Test: I1–I3, T1–T9.
3. `jar_vault` REWARD: pool con accumulatore, deposit, claim. Test: I4 e fuzzing.
4. Campagna Trident 1 + audit interno M1.

### Fase 2 — Token e tasse (≈2 settimane)
1. `jar_factory`: mint Token-2022 atomico con Transfer Fee, metadati e assegnazione delle autorità. Test: T10, I5.
2. `jar_tax_engine`: TaxPolicy, harvest, distribute (burn, rewards, treasury, protocollo). Test: I5, I6 e ritardo di 2 epoch.
3. Audit interno M2.

### Fase 3 — Mercato (≈3 settimane)
1. `jar_launchpad`: curva, acquisto e vendita, deadline, refund, graduation atomica su Raydium CPMM con LP bruciati o bloccati. Test: I9, I10, T11, T14 e fork Surfpool.
2. `jar_sell`: ordini con escrow, cancel, execute permissionless verso Raydium CPMM con esiti verificati. Spike Jupiter via CPI (limiti di account e CU). Test: I8, T5, T11.
3. Campagna Trident 2 (multi-programma) + audit interno M3.

### Fase 4 — Prodotto (≈2–3 settimane, in parallelo dalla Fase 2)
1. Client Codama, app Next.js: crea token, lancia, lock, burn, claim, ordini SELL.
2. DASHBOARD: autorità, tasse attuali e programmate, split, TVL per vault, bruciati, ricompense e azioni dei guardian, con link all'account o alla transazione per ogni valore.
3. E2E (Playwright) contro Surfpool e devnet.

### Fase 5 — Devnet pubblica e preparazione all'audit
- Deploy su devnet con keypair di sviluppo, keeper di test e documentazione per gli auditor (skill `tob-audit-prep-assistant`), freeze del codice.
- **Stop.** Il passo successivo (audit indipendente, bug bounty, eventuale mainnet) richiede la tua approvazione esplicita.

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
