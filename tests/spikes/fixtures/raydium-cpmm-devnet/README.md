# Fixture Raydium CPMM (devnet)

Scaricati il 17/12/2026 da `api.devnet.solana.com` in sola lettura, per eseguire il **programma reale** Raydium CPMM in LiteSVM (spike S0-3). Nessuna transazione è stata inviata.

| File | Origine | Note |
|---|---|---|
| `cpmm.so` | `solana -u d program dump DRaycpLY18LhpbydsBWbVJtxpNv9oXPgjRSfpF2bWpYb` | sha256 `30a9273dda17d7b3513889af1dab1185d9facc4756a6edf36c42f30ba228d8d1` |
| `5MxLgy9o…s7wy.json` | `solana -u d account … --output json-compact` | AmmConfig indice 0: trade fee 0,25%, creazione pool 0,15 SOL |
| `3oE58BKV…eYy.json` | idem | Conto WSOL che riceve la commissione di creazione del pool |

Sorgente di riferimento: github.com/raydium-io/raydium-cp-swap, commit `3d691227` (2026-11-01), licenza Apache-2.0.

Per aggiornarli, rieseguire gli stessi comandi e poi `cargo test -p jar-spikes --test s0_3_raydium_cpmm`.
