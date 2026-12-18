#!/usr/bin/env bash
# Installs pinned JAR dev toolchain from official GitHub releases / crates.io. No keys, no wallets.
# Every download is checked against a pinned SHA-256 (audit M1-10): a mismatch stops the script.
set -euo pipefail
DL="${TMPDIR:-/tmp}/jar-tools-dl"; mkdir -p "$DL"
cd "$DL"
echo "== Agave / Solana CLI v4.1.2"
curl -fsSL -o solana.tar.bz2 https://github.com/anza-xyz/agave/releases/download/v4.1.2/solana-release-x86_64-unknown-linux-gnu.tar.bz2
echo "5991d027a686eb419a709a479178b33eb83501e8a2bfbf599a81a286bfcbf770  solana.tar.bz2" | sha256sum -c -
rm -rf ~/.local/share/solana/release-4.1.2 && mkdir -p ~/.local/share/solana/release-4.1.2
tar -xjf solana.tar.bz2 -C ~/.local/share/solana/release-4.1.2 --strip-components=1
ln -sfn ~/.local/share/solana/release-4.1.2 ~/.local/share/solana/active
echo "== Anchor CLI v1.2.2"
curl -fsSL -o anchor https://github.com/solana-foundation/anchor/releases/download/v1.2.2/anchor-1.2.2-x86_64-unknown-linux-gnu
echo "e2c35a973bcfe476f3a89b120e99820f917229faf33d3e71f6625bd94199e741  anchor" | sha256sum -c -; install -m 755 anchor ~/.local/bin/anchor
echo "== Surfpool v1.10.0"
curl -fsSL -o surfpool.tar.gz https://github.com/solana-foundation/surfpool/releases/download/v1.10.0/surfpool-linux-x64.tar.gz
echo "7176fc4aef3dc5bc04890fb1a1e97521f02a4057e237bfd450c348c632b10d8e  surfpool.tar.gz" | sha256sum -c -; tar -xzf surfpool.tar.gz; install -m 755 surfpool ~/.local/bin/surfpool
echo "== Trident CLI 0.12.0 (crates.io, --locked)"
cargo install trident-cli --version 0.12.0 --locked 2>&1 | tail -3
export PATH=~/.local/share/solana/active/bin:~/.local/bin:$PATH
solana --version; anchor --version; surfpool --version; trident --version
echo DONE
# Nota: usa sempre `anchor build --tools-version v1.54` (vedi docs/00-rapporto-skill-e-strumenti.md §4).
