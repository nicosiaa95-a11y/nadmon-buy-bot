# ADR 0005 — Token immutabili dopo il lancio; modificabili solo i link social

- Data: 17/12/2026
- Stato: **accettata**
- Decisore: proprietario del progetto ("una volta scelto e partita la transazione è immutabile; l'unica cosa mutabile sono sito web, Telegram e X collegati alla moneta").
- Modifica: ADR 0001 §1 (il creatore **non** può più cambiare la tassa dopo la creazione).

## Decisione
Ogni parametro di un token creato con JAR viene fissato nella transazione di creazione e **non può più cambiare, per nessuno** (creatore, admin JAR, guardian):

| Parametro | Come viene reso immutabile on-chain |
|---|---|
| Tassa totale (1–10%, incluso l'1% JAR) e aliquote buy/sell della curva | `transfer_fee_config_authority = None` in Token-2022; aliquote della curva salvate in `Launch` senza istruzione di modifica |
| Ripartizione della tassa (burn, ricompense, creatore, auto-liquidità) | `TaxPolicy` senza istruzione di modifica |
| Offerta | `mint_authority = None` dopo il mint iniziale o la graduation (I9) |
| Nome, simbolo, immagine | `TokenMetadata` con `update_authority = None` dopo la creazione |
| Bonus di durata dei lock | Tabella costante nel codice (`jar_common::lock_bonus`) |

**Unica eccezione modificabile:** i link al **sito web, Telegram e X** del token.
- Stanno in un account separato `TokenLinks` PDA `["links", mint]` di `jar_factory`, non nei metadati del token.
- Solo il creatore del token può modificarli. Ogni modifica emette un evento, quindi lo storico è pubblico.
- Il programma valida i link: lunghezza massima, solo `https://`, domini `t.me` per Telegram e `x.com`/`twitter.com` per X.
- I link non toccano fondi né parametri economici.

## Conseguenze
- **Più sicurezza per chi compra e per chi blocca:** nessuno può alzare la tassa dopo il lancio. È anche il motivo del finding M1-01: con questa scelta i token JAR soddisfano già la regola del vault (tassa non modificabile), quindi non serve un'eccezione per il Tax Engine.
- La `withdraw_withheld_authority` resta la PDA del Tax Engine. Serve solo a **raccogliere** le tasse già trattenute per distribuirle secondo lo split fisso, non a cambiarle.
- Il timelock per le modifiche della tassa e il doppio preavviso di 2 epoch (ADR 0001 §1) non servono più per i token JAR.
- Errori del creatore non sono correggibili: l'interfaccia deve mostrare un riepilogo chiaro e chiedere una conferma esplicita prima della firma.

## Stato dell'implementazione (17/12/2026)
`jar_factory` (`2muRa6C6…`) implementa la decisione: `create_token` e `set_links`, con 7 test di integrazione e di attacco sul `.so` reale. I test verificano anche che nessuno, né il creatore né chi ha la keypair del mint, possa cambiare tassa, offerta, nome o freeze authority, e che i token creati si possano bloccare in `jar_vault`. La PDA `["withheld_authority"]` di `jar_tax_engine` (`9w92FXrS…`) è l'unica autorità di raccolta delle tasse.
