# The Last Degen — Audit Request (Request for Quote)

> Documento per gli auditor esterni, in inglese perché è la lingua di lavoro degli auditor.
> In fondo c'è il testo dell'email in italiano e in inglese.

## 1. Project summary

**The Last Degen** is an anti-rug launchpad on Solana. Its purpose is to make every token launched on it safe by construction:

- tokens are immutable after creation; only social links are editable;
- launches use a fixed bonding curve and graduate to Raydium CPMM with the LP tokens burned;
- users can lock tokens with vesting, and no admin, guardian or keeper can move user funds;
- a Token-2022 transfer fee ("tax") is split on-chain between buyback & burn of the protocol token (provisional name JAR), burn, holder rewards, the creator and auto-liquidity;
- governance is minimal: there is a timelock, guardians can veto and pause, and pausing can never trap user funds.

The project is not deployed on mainnet yet. A devnet deploy is ready.

## 2. Scope

Framework: Anchor 1.2.2. Toolchain: Agave 4.1.2, SBPFv3. Token-2022 is used together with Raydium CPMM CPIs.

The table counts non-blank, non-comment lines of Rust, tests excluded.

| Component | Path | nSLOC (approx.) | Instructions | Priority |
|---|---|---|---|---|
| jar_vault | `programs/jar_vault` | 970 | 9 | **Critical**: custody of user funds |
| jar_governance | `programs/jar_governance` | 710 | 8 | **Critical**: authority model |
| jar_common | `crates/jar_common` | 1,160 | library | **Critical**: shared checks, vesting math, extension checks |
| jar_launchpad | `programs/jar_launchpad` | 880 | 4 | High: SOL custody on the curve, graduation CPI |
| jar_tax_engine | `programs/jar_tax_engine` | 2,130 | 16 | High: fee split, rewards (merkle snapshot), Raydium CPIs |
| jar_factory | `programs/jar_factory` | 410 | 2 | Medium: mint creation, immutability |
| **Total** | | **~6,260** | **42** (incl. 3 helpers) | |

### Quote options

We would like **two quotes**:

- **Option A, core custody (~2,840 nSLOC):** `jar_vault`, `jar_governance` and `jar_common`.
- **Option B, full scope (~6,260 nSLOC):** all programs.

Out of scope: the web frontend (`web/`), off-chain scripts and the tests themselves. The off-chain snapshot publisher (`web/scripts/rewards.ts`, `epoch.ts`) is optional; it matters for M2-01 below.

## 3. Security model (what must hold)

The full model is in `docs/02-modello-sicurezza.md`. Key invariants:

- **I1 Vault conservation:** `balance(lock_vault) ≥ Σ(amount − withdrawn) + jar_owed`.
- **I2 No unauthorized outflow:** only `withdraw`, `claim`, `graduate` and `refund` paths reduce custody vaults.
- **I3 Time monotonicity:** no withdrawal before unlock or beyond the vested amount.
- **I4 Solvent rewards:** for every epoch, `claimed ≤ total`, and the engine vault covers everything owed.
- **I5 Fee caps:** launchpad fees are program constants, so governance cannot set fees. The anti-sniper window has a declared exception (ADR 0011).
- **I6 Complete split:** the tax split sums exactly to the harvested amount, and rounding goes to burn.
- **I7 Pause never traps:** withdraw, claim, refund, curve sell and graduation work under any pause state.
- **I9 Launchpad supply:** after graduation, mint authority is `None`.
- **I10 Curve custody:** after every buy and sell, `lamports(launch PDA) ≥ rent + raised SOL`.
- **I11–I14:** further invariants on lock/reward weights, refunds of tax on locks, LP never held, and the buyback treasury.

## 4. Existing assurance (provided to the auditor)

| Item | Where |
|---|---|
| 181 Rust tests (LiteSVM integration on the real SBPFv3 `.so`) | `tests/integration` |
| Stateful property campaign: 2,000 random sequences of 21 operations, 8 attack families, invariant checks after each step, 0 violations | `tests/integration/tests/campaign2.rs` |
| Trident fuzzing | `trident-tests/` |
| 3 internal audits (M1–M3), with every finding fixed or explicitly accepted | `docs/audit/M1…M3-audit-interno.md` |
| Architecture and decision records (ADR 0001–0011) | `docs/01-architettura.md`, `docs/adr/` |
| Pinned toolchain with sha256-verified binaries in CI | `.github/workflows/ci.yml`, `scripts/install-tools.sh` |

All documentation is in Italian. We can provide an English walkthrough call.

## 5. Known accepted risks (please challenge them)

- **M2-01 (Medium, design):** the reward publisher can publish a false merkle root. The defence is the guardian veto window plus an independent verifier (`npm run rewards -- verifica`).
- **M3-01 (Medium, design):** the protocol depends on Raydium CPMM, which is upgradeable by a third party.
- **M1-04 (Low, design):** a guardian majority can veto governance changes indefinitely.
- **Planned before mainnet:** deposit caps, a bug bounty and a verifiable build.

## 6. Logistics

- **Repository:** private GitHub. Access is granted on request. We will freeze a commit hash for the audit.
- **Build:** `anchor build --tools-version v1.54`.
- **Tests:** `cargo test --workspace`. For the campaign: `CAMPAIGN_CASES=2000 cargo test --release -p integration --test campaign2`.
- **Budget:** limited, from a community-funded raise. Please quote Option A and Option B separately, and say whether you accept a fix-review round included in the price.
- **Timing:** flexible.

---

## Email: versione italiana (da adattare)

**Oggetto:** Richiesta preventivo audit — launchpad Solana (Anchor, ~2.800 / ~6.300 righe)

> Buongiorno,
>
> sto sviluppando The Last Degen, un launchpad anti-rug su Solana: 5 programmi Anchor, Token-2022 e Raydium CPMM.
>
> Vi chiedo un preventivo per due opzioni:
> - **A:** solo la parte di custodia (vault, governance, libreria comune), circa 2.800 righe;
> - **B:** tutto il progetto, circa 6.300 righe.
>
> In allegato trovate il documento di scope, con le invarianti, i test e i rischi noti.
>
> Il budget è limitato e arriva da una raccolta fondi della community. Mi indichereste prezzo, tempi e se il controllo delle correzioni è incluso?
>
> Grazie,
> [nome]

## Email: English version

**Subject:** Audit quote request — Solana launchpad (Anchor, ~2.8k / ~6.3k nSLOC)

> Hello,
>
> I'm building The Last Degen, an anti-rug launchpad on Solana: 5 Anchor programs, Token-2022 and Raydium CPMM.
>
> I'd like a quote for two options:
> - **A:** core custody only (vault, governance, shared library), ~2.8k nSLOC;
> - **B:** full scope, ~6.3k nSLOC.
>
> The attached scope document covers the invariants, the existing tests and the known risks.
>
> Our budget is limited and comes from a community raise. Could you share price, timeline and whether a fix review is included?
>
> Thanks,
> [name]
