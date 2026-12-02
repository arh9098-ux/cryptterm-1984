---
inclusion: always
---

# CryptTerm 1984 — Project Standards

## Identity

CryptTerm 1984 is a Kiroween 2026 Resurrection entry. It resurrects the aesthetic of a 1980s CRT computer terminal into an offline-first, distraction-free study workstation that runs entirely in the browser.

## Stack

- **Framework:** React + TypeScript, bundled with Vite.
- **Styles:** Pure CSS only. No external UI frameworks (no Tailwind, no Bootstrap, no component libraries).
- **Persistence:** Browser `localStorage` as the primary store. All data must be exportable and importable as JSON.
- **Audio:** Web Audio API for optional retro beeps and chimes. No audio libraries.

## Design

- **Typography:** Monospace font throughout — no proportional fonts anywhere in the UI.
- **Phosphor glow:** Text and UI elements carry a soft phosphor glow effect matching the active theme color.
- **CRT scanlines:** Toggleable overlay. Off by default; user preference persisted in `localStorage`.
- **Themes (text color on `#070b07` black background):**
  - Green — `#33ff33`
  - Amber — `#ffb000`
  - Ghost White — `#e6edf3`
- Active theme is persisted in `localStorage`.

## Controls — Dual-Input Requirement

Every feature must be reachable via **both** of the following input paths. Implementing only one is a bug.

| Feature   | Typed command | Top button       |
|-----------|---------------|------------------|
| Notes     | `notes`       | `[F1] Notes`     |
| Focus     | `focus`       | `[F2] Focus`     |
| Cards     | `cards`       | `[F3] Cards`     |
| Theme     | `theme`       | `[F4] Theme`     |
| Sound     | `sound`       | `[F5] Sound`     |
| Stats     | `stats`       | `[F6] Stats`     |
| Compile   | `compile <note>` | `[C] Compile` (inside Notes) |
| List      | `ls`          | *(command only)* |
| Read      | `cat <title>` | *(command only)* |
| Search    | `grep <query>` | *(command only)* |
| Help      | `help`        | *(command only)* |
| Scanlines | `scanlines`   | *(command only)* |
| Export    | `export`      | *(command only)* |
| Import    | `import`      | *(command only)* |
| Clear     | `clear`       | *(command only)* |

## Repository Rules

- **Never add `.kiro/` to `.gitignore`.** Kiro configuration is part of the project and must be committed.
- **Module layout** — keep all source code under these three directories:
  - `src/components/` — React components
  - `src/utils/` — pure utility functions
  - `src/data/` — static data, default content, and type definitions
- **Build:** `npm run build` must compile cleanly (zero errors, zero unresolved imports) and produce output suitable for deployment to GitHub Pages.
