# ADR 0006 — Governance minima, immutabilità del protocollo e audit

- Data: 17/12/2026
- Stato: **accettata**
- Decisore: proprietario del progetto.

## Decisioni
1. **Guardian invariati** (audit M1-04, opzione c). Il veto dei guardian può bloccare solo le impostazioni del protocollo, mai i fondi né i prelievi. *Estensione (ADR 0008):* la soglia dei guardian può anche annullare una radice delle ricompense durante le sue 24 h di contestazione. Non sposta token: la quota torna nelle ricompense.
2. **L'unica impostazione del protocollo modificabile è la lista degli asset di coppia** (più l'indirizzo pubblicatore delle ricompense, una chiave operativa che si gestisce come admin e guardian, ADR 0008; l'indirizzo che riceve le commissioni, ADR 0009; e il token JAR, fissabile **una sola volta** e solo se graduato sul launchpad, ADR 0010) (per esempio gli asset tokenizzati come SpaceX), con timelock e veto dei guardian. Restano anche la pausa a tempo delle nuove entrate e il cambio di admin e guardian, che servono a gestire le emergenze e le chiavi.
3. **`jar_vault` (e in seguito gli altri programmi che custodiscono fondi) diventerà immutabile:** prima del mainnet l'upgrade authority viene rimossa (`solana program set-upgrade-authority --final`), dopo la revisione finale.
4. **Niente audit indipendente esterno:** il proprietario ha scelto di affidare la revisione a Claude.

## Nota di trasparenza (registrata su richiesta del team)
Claude ha scritto questo codice, quindi **la sua revisione non è indipendente**: gli stessi presupposti sbagliati possono ripetersi sia nel codice sia nella revisione. Un audit esterno resta la raccomandazione del team. Senza audit esterno, prima di qualsiasi mainnet servono i controlli compensativi qui sotto, e **resta obbligatoria l'approvazione esplicita del proprietario**, data al momento del deploy.

## Controlli compensativi obbligatori prima del mainnet
1. Audit interno finale eseguito in una **sessione nuova**, senza il contesto di sviluppo, dall'agente `smart-contract-auditor`, con le skill `auditor-skill`, `tob-solana-vulnerability-scanner`, `tob-differential-review` e `tob-fp-check`.
2. Fuzzing Trident su ogni programma, ripetuto sull'architettura SBPF effettivamente pubblicata (M1-08); mutation testing con mutanti rilevati al 100% sulle istruzioni che muovono fondi.
3. Tutti i finding di gravità media o superiore corretti; quelli bassi corretti o accettati per iscritto.
4. Verifiable build pubblicata e codice sorgente pubblico.
5. **Lancio graduale:** tetti massimi sui depositi (per esempio per lock e per mint) nelle prime settimane, rimossi solo con timelock.
6. Bug bounty pubblico, anche piccolo, prima di rimuovere i tetti.
7. Periodo su devnet pubblica con utenti di test prima del mainnet.
