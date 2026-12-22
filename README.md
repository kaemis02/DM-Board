# DM Board

A self-hosted workspace for game masters. Organize your campaign, run encounters, roll dice, and share live board content with players — all from a single Docker container with no external accounts or internet connection required.

Built on [DM Hero](https://github.com/Flo0806/dm-hero) by Florian Heuberger, DM Board adds a full encounter tracker, PDF library, 3D dice system, player viewer, multi-system support, and two polished visual themes. Supports D&D 5e, Pathfinder 2e, Savage Worlds, and generic campaigns.

This project was developed with generative AI assistance (fully AI TBH). If you find bugs feel free to report them or fix them. 


![Campaign dashboard](docs/screenshots/campaign-dashboard.png)

## Features

**Campaign organization**
- NPCs, player characters, locations, items, factions, lore, notes, and sessions in one place
- Rich detail pages with stat blocks, image galleries, documents, and entity relations
- Portable `.eboard` export and import for backup or migration

**Combat tracker**
- Initiative order with health, conditions, legendary actions, and lair turns
- Attack panel with direct damage application between participants
- Concentration reminders with auto-calculated DCs and status effects with round counters
- Offline monster compendiums for D&D 5e, Pathfinder 2e, and Savage Worlds

**Campaign board**
- Freeform canvas with text, images, PDFs, zones, and linked campaign entities
- Share selected tiles with players in real time through Viewer mode
- Dice tiles with 3D physics — results appear on the board and in the player viewer

**Reference**
- System-specific stat blocks for NPCs and player characters
- Local reference tables (conditions, spells, equipment) auto-populated per game system
- PDF library for GM manuals with auto-generated cover thumbnails

**General**
- Two visual themes: Fantasy Dark and Fantasy Light
- English and Spanish interface
- Runs locally; no cloud services, no authentication, no subscriptions

## Run with Docker

Install Docker with Compose, clone this repository, then run from the repository root:

```bash
docker compose up -d
```

The image is built on first launch. Open <http://localhost:3000>. The database and uploaded files are stored in named Docker volumes and persist across restarts and rebuilds.

To stop: `docker compose down`. To rebuild after a code update: `docker compose up --build -d`.

## Develop locally

Requires Node.js 24+, pnpm 10.34.0, and a native build toolchain for `better-sqlite3`.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>. Before submitting a change, run:

```bash
pnpm lint
pnpm typecheck
pnpm --filter @dm-hero/app exec vitest run
```

## License

[MIT](LICENSE) — Copyright (c) 2024–2026 DM Board contributors.

DM Hero (the upstream project) is also MIT-licensed by Florian Heuberger. Its copyright notice is preserved in [docs/licenses/DM-HERO-MIT.txt](docs/licenses/DM-HERO-MIT.txt).
