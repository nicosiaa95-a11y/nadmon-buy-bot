# Rapporto: skill, plugin e strumenti installati per The Last Degen (codice: JAR)

> Data: 17/12/2026. Ambiente: container cloud Linux x86_64, glibc 2.39, Rust 1.97.0, Node 22.

## 1. Metodo di verifica

Per ogni repository ho:
1. clonato in un'area separata (shallow, fissando il commit) e registrato SHA e data;
2. controllato la licenza;
3. esaminato manifest di plugin, **hook** (`hooks.json`), server MCP (`.mcp.json`) e permessi pre-approvati (`allowed-tools`, `settings.json`);
4. cercato pattern rischiosi negli script: `curl | sh`, `eval`, `base64 -d`, `subprocess`, accesso a keypair, `.env`;
5. installato **solo** le skill utili a JAR, copiandole in `.claude/skills/` del progetto (vendoring) senza hook e senza permessi pre-approvati.

**Scelta di fondo:** nessun plugin è stato abilitato come plugin, cioè con hook che si eseguono automaticamente. Le skill sono file Markdown (con alcuni script opzionali) che si caricano solo quando servono. Gli hook di terze parti avrebbero eseguito codice a ogni sessione o a ogni chiamata di strumento: permesso non necessario.

## 2. Repository esaminati

| Repository | Commit (SHA) | Data | Licenza | Esito |
|---|---|---|---|---|
| solana-foundation/solana-dev-skill | `a21c280e` | 2026-12-03 | MIT | ✅ Installata `solana-dev` (riferimento principale: Anchor 1.x, Token-2022, Kit, testing, sicurezza, matrice di compatibilità) |
| trailofbits/skills | `c8b88217` | 2026-12-10 | CC BY-SA 4.0 | ✅ 20 skill installate (prefisso `tob-`), ❌ le altre ~80 sono fuori ambito |
| solanabr/auditor-skill | `15dd243a` | 2026-12-02 | MIT | ✅ Installata `auditor-skill` (+ `dnr-analyze` annidata); rimossi i fixture di test (3,4 MB con campioni malevoli finti) e i permessi pre-approvati |
| solanabr/ai-kit | `72246c1d` | 2026-12-13 | MIT | ⚠️ Solo `token-extensions`. **Non** installati: plugin con hook `SessionStart`/`PreToolUse`/`SubagentStop`, `settings.json` con `cargo install *`, `solana airdrop *` e altri permessi ampi, server MCP `helius`/`context7`/`context-mode` via `npx` non richiesti. I 15 agenti sono stati usati come riferimento per i 12 ruoli JAR |
| obra/superpowers | `522986da` | 2026-12-11 | MIT | ⚠️ 8 skill di metodo installate; **non** installato l'hook `SessionStart` né `using-superpowers` (bootstrap automatico) |
| anthropics/skills | `c82f95bc` | 2026-12-04 | Apache-2.0 (per skill) | ✅ `frontend-design`, `webapp-testing`. ❌ `docx`, `pdf`, `pptx`, `xlsx`, `skill-creator`, `claude-api`: già disponibili nella sessione (duplicati) |
| belumume/solana-fuzz | `f3c241d9` | 2026-12-01 | MIT | ✅ Installata `solana-fuzz` (metodologia Trident + esempio vault) |
| solana-foundation/anchor | `bcc23b3d` | 2026-12-10 | Apache-2.0 | ✅ Strumento: **Anchor CLI 1.2.2** (binario ufficiale di release) |
| Ackee-Blockchain/trident | `05365663` | 2025-11-27 (HEAD) | MIT | ✅ Strumento: **trident-cli 0.12.0** (crates.io, `--locked`) |
| LiteSVM/litesvm | `3caa7675` | 2026-12-13 | Apache-2.0 | ✅ Libreria di test: si aggiunge come dev-dependency nel workspace (versione decisa nello spike S0-1) |
| txtx/surfpool (ora solana-foundation/surfpool) | `1db1d50e` | 2026-12-17 | Apache-2.0 | ✅ Strumento: **surfpool 1.10.0**. La 1.11.0 è stata taggata oggi ma non ha ancora binari. ✅ Skill `surfpool-anchor-smoke` |

## 3. Skill installate (35 file SKILL.md in `.claude/skills/`)

| Area | Skill | Ruoli principali |
|---|---|---|
| Solana core | `solana-dev`, `token-extensions`, `surfpool-anchor-smoke` | Architect, Blockchain, Rust Dev, Transfer Fee |
| Audit Solana | `auditor-skill` (+ `dnr-analyze`), `tob-solana-vulnerability-scanner`, `tob-token-integration-analyzer` | Security, Auditor |
| Audit generale | `tob-audit-context-building`, `tob-entry-point-analyzer`, `tob-differential-review`, `tob-variant-analysis`, `tob-fp-check`, `tob-sharp-edges`, `tob-spec-to-code-compliance`, `tob-code-maturity-assessor`, `tob-audit-prep-assistant`, `tob-guidelines-advisor`, `tob-secure-workflow-guide`, `tob-rust-review` | Auditor, Security |
| Test | `solana-fuzz`, `tob-property-based-testing`, `tob-mutation-testing`, `webapp-testing` | QA, Vault, Security |
| Analisi statica e supply chain | `tob-semgrep`, `tob-sarif-parsing`, `tob-supply-chain-risk-auditor` | Security |
| Metodo | `test-driven-development`, `systematic-debugging`, `writing-plans`, `executing-plans`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `brainstorming` | Tutti |
| Frontend | `frontend-design` | Frontend, UI/UX |

**Modifiche ai file di terze parti** (dichiarate anche per la licenza CC BY-SA delle skill Trail of Bits):
- rimossa la chiave `allowed-tools` dal frontmatter di 12 skill: alcune pre-approvavano `Bash` senza limiti; ora valgono i normali permessi;
- `auditor-skill`: rimossi `scripts/tests/`, `assets/`, `.claude-plugin/`, `.github/`;
- le skill superpowers citano altre skill come `superpowers:<nome>`; qui sono installate senza prefisso (es. `writing-plans`).

**Risultati della scansione:** le occorrenze di `curl … | sh` e i riferimenti a `id.json` si trovano solo in fixture di test (rimossi) o in controlli che *rilevano* questi pattern. `subprocess` è usato da script di analisi locali (supply-chain, smoke Surfpool, runner dell'auditor) che si eseguono solo su richiesta. Nessun download remoto eseguito automaticamente.

## 4. Strumenti installati (fuori dal repository, in `~/.local`)

| Strumento | Versione | Fonte | SHA-256 dell'artefatto |
|---|---|---|---|
| Agave / Solana CLI (`solana`, `solana-keygen`, `solana-test-validator`, `cargo-build-sbf`, `spl-token`) | 4.1.2 | github.com/anza-xyz/agave release | `5991d027…cbf770` |
| Anchor CLI | 1.2.2 | github.com/solana-foundation/anchor release | `e2c35a97…99e741` |
| Surfpool | 1.10.0 | github.com/solana-foundation/surfpool release | `7176fc4a…10d8e` |
| Trident CLI | 0.12.0 | crates.io (`cargo install --locked`) | lockfile del crate |
| Platform-tools SBF | v1.54 (integrata in cargo-build-sbf 4.1.0) | github.com/anza-xyz/platform-tools | scaricata al primo build |

Gli strumenti stanno nel container effimero: in una nuova sessione vanno reinstallati. Lo script `scripts/install-tools.sh` (nel repo) lo fa con le stesse versioni.

### Verifica funzionale (eseguita)
Progetto di prova `anchor init` (fuori dal repo), con questi risultati:
- `anchor build --tools-version v1.54` → `.so` e IDL generati ✅
- `solana-test-validator` locale + programma caricato + test Rust (`anchor-client`) → **1 passed** ✅ (keypair usa-e-getta, SOL da airdrop locale, nessun fondo reale)

### Problemi trovati e soluzioni
1. **`cargo-build-sbf` va in panic** (`unexpected character 'l'`) se la versione delle platform-tools richiesta è diversa da quella integrata: prova a leggere `releases/latest` di GitHub e, dietro il proxy, riceve "latest" invece di un numero. **Soluzione:** usare sempre `--tools-version v1.54` (o fissarla in `Anchor.toml`).
2. **Surfpool** all'avvio contatta `cloud.txtx.run` e, per il fork, un RPC remoto: entrambi non sono permessi dalla rete del container. **Soluzione:** `surfpool start --offline` oppure `anchor test --validator legacy`. Per il fork di mainnet/devnet servirebbe abilitare gli host RPC (non necessario adesso).
3. Il controllo di porta di `anchor test` segnala la 8899 "in uso" anche quando è libera. **Soluzione:** avviare il validator a mano e lanciare `cargo test` con `ANCHOR_WALLET` e `ANCHOR_PROVIDER_URL`.

## 5. Server MCP ufficiale di Solana

- Configurato in `.mcp.json` come `solana-mcp` (HTTP, `https://mcp.solana.com/mcp`), senza credenziali.
- **Stato: verificato.** L'host `mcp.solana.com` è stato aggiunto agli host consentiti dell'ambiente (con la tua approvazione). La richiesta MCP `initialize` risponde HTTP 200 con `serverInfo: solana-mcp 2.0.0` (capability: tools). Gli strumenti del server saranno disponibili a Claude dalla prossima sessione che carica `.mcp.json`.

## 6. Permessi del progetto (`.claude/settings.json`)

- **Consentiti senza prompt:** solo comandi locali di build e test (`anchor build/test`, `cargo build/test/check/clippy/fmt/tree`, `trident fuzz run`, `surfpool start`) e la lettura della configurazione di Solana.
- **Negati:** lettura di `~/.config/solana/**`, `id.json`, `*keypair*.json` e `.env*`; qualsiasi `deploy` o `upgrade` verso mainnet; `set-upgrade-authority`; `solana-keygen recover`.
- I deploy su devnet restano soggetti al prompt di conferma.
