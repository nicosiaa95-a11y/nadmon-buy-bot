# The Last Degen — istruzioni per Claude

> Nome del progetto: **The Last Degen**. "JAR" resta il nome provvisorio del token del protocollo (buyback & burn) e il prefisso interno del codice (`jar_*`), che l'utente non vede.

- Rispondi in italiano. Codice, identificatori e commit seguono le convenzioni del repo.
- Documenti di riferimento: `docs/00-rapporto-skill-e-strumenti.md`, `docs/01-architettura.md`, `docs/02-modello-sicurezza.md`, `docs/03-piano-sviluppo.md`.
- Team: agenti in `.claude/agents/` (12 ruoli). Skill vendorizzate in `.claude/skills/` (provenienza nel rapporto 00).

## Regole non negoziabili
1. Mai fondi reali, chiavi private personali o wallet di produzione. Solo keypair usa-e-getta per localnet e devnet, mai committate.
2. Mai deploy su mainnet senza l'approvazione esplicita del proprietario, data al momento. Il proprietario ha rinunciato all'audit esterno: prima del mainnet servono i controlli compensativi di `docs/adr/0006-governance-minima-e-audit.md`.
3. Nessun admin, guardian o keeper può spostare fondi depositati dagli utenti. Vedi le invarianti I1–I10 in `docs/02-modello-sicurezza.md`.
4. Niente funzionalità simulate nel prodotto: "operativo" significa implementato on-chain e verificato da test.
5. TDD: test (LiteSVM), invarianti e test di attacco prima di dichiarare completa una funzione.

## Toolchain
Anchor 1.2.2 · Solana/Agave CLI 4.1.2 · Trident 0.12.0 · Surfpool 1.10.0. Installa con `scripts/install-tools.sh`.
- Build: `anchor build --tools-version v1.54` (altrimenti cargo-build-sbf va in panic dietro il proxy).
- Surfpool senza rete: `surfpool start --offline`.
