#!/usr/bin/env bash
# Installs the design-studio skills of this repo into ~/.claude/skills (user level).
# Never overwrites a skill that already exists there unless --force is given.
# Usage: bash scripts/install-studio-skills.sh [--force] [--dry-run]
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.claude/skills"
DEST="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
FORCE=0; DRY=0
for a in "$@"; do
  case "$a" in
    --force) FORCE=1 ;;
    --dry-run) DRY=1 ;;
    *) echo "Unknown option: $a"; exit 1 ;;
  esac
done

SKILLS=(
  creative-studio-orchestrator master-art-director award-winning-frontend
  typography-master advanced-motion-design immersive-3d-web cinematic-web-design
  character-mascot-system professional-web3-design design-system-architect
  visual-qa-master elite-asset-research
  canvas-design theme-factory webapp-testing web-artifacts-builder frontend-design
)

mkdir -p "$DEST"
installed=0; skipped=0
for s in "${SKILLS[@]}"; do
  if [ ! -f "$SRC/$s/SKILL.md" ]; then echo "missing in repo: $s"; continue; fi
  if [ -e "$DEST/$s" ] && [ "$FORCE" -ne 1 ]; then
    echo "skip (already installed): $s"; skipped=$((skipped+1)); continue
  fi
  echo "install: $s -> $DEST/$s"
  if [ "$DRY" -ne 1 ]; then rm -rf "$DEST/$s"; cp -R "$SRC/$s" "$DEST/$s"; fi
  installed=$((installed+1))
done
echo "done: $installed installed, $skipped skipped. Restart Claude Code to load them."
