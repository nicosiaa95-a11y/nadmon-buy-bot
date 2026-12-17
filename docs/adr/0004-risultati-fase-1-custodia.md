# ADR 0004 — Fase 1: governance e custodia (risultati)

Stato: accettato · Data: 17/12/2026 · Owner: Vault Engineer, Security Engineer

## Cosa è operativo (implementato on-chain e verificato con test sul `.so` reale in LiteSVM)

### `jar_governance` (`J4tZv7Qu…`), 18 test
- `initialize` consentito solo all'upgrade authority (niente front-running dell'inizializzazione).
- Admin: può solo **mettere in coda** modifiche, eseguibili dopo il timelock (24 h–30 giorni, costanti del codice).
- Guardian M-di-N: veto sulle modifiche in coda; pausa delle **sole nuove entrate** di un modulo, al massimo 72 h, con scadenza automatica e al massimo 3 pause consecutive. Solo la soglia dei guardian può revocare una pausa in anticipo.
- Registro degli asset di coppia (T10) con allowlist delle estensioni.

### `jar_vault` (`6YZHpcFp…`), 18 test
| Istruzione | Chi la firma | Note |
|---|---|---|
| `init_mint_vault` | chiunque | Il mint deve rispettare la regola T10 `MintUse::Vault`: nessuna freeze authority, nessun PermanentDelegate/TransferHook o altra estensione fuori allowlist, transfer fee non modificabile |
| `lock(nonce, amount, cliff_ts, unlock_ts, beneficiary)` | depositante | Lock semplice (`cliff = unlock`) o vesting lineare. Accredita il **ricevuto** (T9). Bloccato dalla pausa del modulo vault. Registra il bonus di durata (1,00×/1,25×/1,50×/2,00×) |
| `withdraw(amount)` | **solo il beneficiario** | Fino alla quota sbloccata non ritirata (I3). **Non legge la pausa** (I7). Unica istruzione di uscita (I2) |
| `close_position` | proprietario o beneficiario | Solo a posizione vuota; il rent torna sempre al proprietario |
| `init_burn_stats` / `burn(amount)` | chiunque / il detentore | Burn dei propri token; `BurnStats` verifica che l'offerta sia scesa esattamente di `amount` |

Il programma **non ha admin né configurazione**. I1 (`saldo(lock_vault) ≥ total_locked`) è verificata on-chain alla fine di ogni `lock` e `withdraw`.

### Test di attacco coperti
T1 (firmatario diverso, incluso admin, guardian e upgrade authority), T2 (custodia di un altro mint, pausa falsa), T4 (type cosplay), T7 (reinizializzazione), T8 (destinazione = vault: bloccata dal vincolo `dup` di Anchor 1.x), T9 (token con tassa al 5%), T10 (freeze authority, PermanentDelegate, TransferHook), I7 (pausa attiva, ritiro possibile), donazioni dirette al vault, sequenza pseudo-casuale di 60 passi con controllo di I1 e di `total_locked == Σ posizioni`.

Prova di mutazione manuale: togliendo il controllo della quota sbloccata da `withdraw`, 4 test falliscono.

## Limiti noti (da risolvere nelle fasi successive)
1. **Tassa in uscita:** per i token con transfer fee, `withdraw` paga la tassa del token. Per i token JAR è risolto da `lock_jar`/`withdraw_jar` (ADR 0007); per gli altri token tassati resta così.
2. **Donazioni:** chi trasferisce token direttamente al `lock_vault` li perde (nessuno può reclamarli). Lo snapshot delle ricompense (I11) deve usare Σ posizioni, non il saldo.
3. **Beneficiario immutabile** nel MVP (scelta prudente).
4. **Fuzzing Trident e audit interno M1:** completati, vedi `docs/audit/M1-audit-interno.md` (2 problemi corretti, 3 aperti di gravità bassa).
5. **CI:** ora compila i programmi SBF prima dei test. I file scaricati (Agave, Anchor) non sono ancora verificati con hash fissati.
