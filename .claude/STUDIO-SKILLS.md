# Creative Development Studio: skills

All skills live in `.claude/skills/`, so every Claude Code session opened on this repository (including cloud sessions) loads them as project skills.
To also have them in every other project on your computer, copy them to user level:

```bash
bash scripts/install-studio-skills.sh            # never overwrites existing skills
bash scripts/install-studio-skills.sh --dry-run  # show what would be installed
```

## Official skills (Anthropic, Apache 2.0)

| Skill | Source | Note |
|---|---|---|
| frontend-design | anthropics/claude-plugins-official (identical to anthropics/skills) | aesthetic direction |
| canvas-design | anthropics/skills | posters and static art in PNG/PDF; bundled fonts are OFL |
| theme-factory | anthropics/skills | 10 ready-made themes |
| webapp-testing | anthropics/skills | Playwright; needs Python + `pip install playwright` |
| web-artifacts-builder | anthropics/skills | React + Tailwind + shadcn; needs Node 18+ and pnpm (the script installs npm packages) |
| skill-creator | already available as `anthropic-skills:skill-creator` | not copied, to avoid a duplicate |
| brand-guidelines | not installed | applies Anthropic's own brand (colors, fonts), not useful for third-party projects |

From anthropics/knowledge-work-plugins (Apache 2.0): design-critique, design-system, accessibility-review, ux-copy.

## Custom skills

| Skill | Command |
|---|---|
| creative-studio-orchestrator | `/creative-studio-orchestrator` |
| master-art-director | `/master-art-director` |
| award-winning-frontend | `/award-winning-frontend` |
| typography-master | `/typography-master` |
| advanced-motion-design | `/advanced-motion-design` |
| immersive-3d-web | `/immersive-3d-web` |
| cinematic-web-design | `/cinematic-web-design` |
| character-mascot-system | `/character-mascot-system` |
| professional-web3-design | `/professional-web3-design` |
| design-system-architect | `/design-system-architect` |
| visual-qa-master | `/visual-qa-master` |
| elite-asset-research | `/elite-asset-research` |

Supporting files:
- `visual-qa-master/scripts/shoot.mjs`: screenshots at 1920/1440/768/390/360 plus a JSON report. Needs Node and Playwright.
- `character-mascot-system/references/character-sheet-template.md`
- `elite-asset-research/references/sources.md`

## Game development skills (Apache 2.0)

Source: [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), commit `2edd54a2af7234030770e862b155057df79988be`, copied unmodified.
82 skills plus `router`, which picks the right one. License and notice: `skills/LICENSE-awesome-gamedev-agent-skills`, `skills/NOTICE-awesome-gamedev-agent-skills`.

- `/router`: start here for any game task
- `/game-loop`: builds a complete playable game and refines it through playtests
- Web games: `threejs-scene-setup`, `threejs-gltf-loading`, `threejs-materials-lighting`, `phaser-core`, `phaser-arcade-physics`, `pixijs-rendering`, `web-game-playtest`

`scripts/install-studio-skills.sh` does not copy these to user level.
