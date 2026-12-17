#!/usr/bin/env bash
# Campagna Trident su jar_vault. Richiede trident-cli 0.12.0 (scripts/install-tools.sh).
#
# Trident 0.12 usa il runtime Solana 2.3, che non carica SBPFv3: il fuzzing gira su una
# build SBPFv0 dello STESSO sorgente, in target/deploy-fuzz (vedi docs/audit/M1).
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/share/solana/active/bin:$HOME/.local/bin:$PATH"
cargo-build-sbf --tools-version v1.54 --arch v0 \
  --manifest-path programs/jar_vault/Cargo.toml --sbf-out-dir target/deploy-fuzz
rm -f target/deploy-fuzz/*keypair*.json
cd trident-tests
rm -f fuzz_failures.log
if ! trident fuzz run fuzz_0 --with-exit-code "$@"; then
  echo "Invarianti violate. Motivi (fuzz_failures.log):" >&2
  sort fuzz_failures.log | uniq -c | sort -rn | head -20 >&2 || true
  exit 1
fi
