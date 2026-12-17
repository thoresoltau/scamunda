# Scamunda

Two standalone exam trainers under one roof to get you through the **Camunda Certified Professional – Developer (Camunda 8.8)** exam (60 questions, 75 minutes, 65% to pass) without losing your mind to BPMN edge cases and FEEL quirks.

## Quick start

```bash
pnpm install
pnpm dev
```

The app is pinned to **http://localhost:8808** (`strictPort: true`) so a random port change doesn't wipe your `localStorage` progress.

Want to take it offline with zero setup? Run `pnpm bundle` and double-click `bundle/index.html` — no dev server or Node required.

## What's inside

- **`/`** — Shared launcher (Hub) with live progress for both apps and quick keyboard launch (`1` / `2`)
- **`/zeebe-drill/`** — **ZEEBE.DRILL** (Nordic Petrol / Cyan · 190 questions, 6 BPMN traps, 12 FEEL labs)
- **`/c8-trainer/`** — **c8 trainer** (Warm Carbon / Amber · 211 questions, 19 Spot-the-Trap challenges, 7 FEEL fixes + interactive sandbox)

Both trainers keep their progress under separate `localStorage` keys (`camundankbar_c88_progress_v1` and `c8-trainer`), so they won't step on each other's toes.

## Scripts

```bash
pnpm dev        # Dev server on http://localhost:8808
pnpm start      # Dev server + open browser
pnpm test       # Run all tests (Hub, ZEEBE.DRILL & c8 trainer)
pnpm typecheck  # TypeScript check across all apps
pnpm lint       # Oxlint
pnpm build      # Production MPA build into dist/
pnpm bundle     # Self-contained offline HTML bundle in bundle/
pnpm preview    # Preview the production build on http://localhost:8808
```
