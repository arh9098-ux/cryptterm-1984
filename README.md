# CryptTerm 1984

A 1980s CRT computer terminal, resurrected as an offline-first, distraction-free study workstation that runs entirely in your browser. Built with Kiro for Kiroween 2026 (Resurrection).

## Features

- **BIOS boot screen** with a POST sequence. Press any key or click to skip.
- **Three phosphor themes:** Green `#33ff33`, Amber `#ffb000`, Ghost White `#e6edf3`, on `#070b07`.
- **CRT scanlines** overlay, off by default, toggled with `scanlines`.
- **Retro sounds** (beeps, chimes, boot tones) from the Web Audio API, off by default.
- **Study Notes:** create, edit, delete, tag, search, and export a note as `.md`.
- **Pomodoro Focus Timer:** presets, custom length, auto break, and session history.
- **Flashcard Trainer:** decks, shuffled quiz mode, 0-5 mastery ratings, and per-deck stats.
- **Starter data** on first run: sample notes, a flashcard deck, and a timer preset.
- **Full JSON backup:** `export` downloads everything, `import` restores it with validation.
- Settings and data persist in `localStorage`. No server, no network needed.

## Controls

Every feature works from both the keyboard prompt and the top bar.

| Feature   | Command     | Button        |
|-----------|-------------|---------------|
| Notes     | `notes`     | `[F1] Notes`  |
| Focus     | `focus`     | `[F2] Focus`  |
| Cards     | `cards`     | `[F3] Cards`  |
| Theme     | `theme`     | `[F4] Theme`  |
| Sound     | `sound`     | `[F5] Sound`  |
| Help      | `help`      | command only  |
| Scanlines | `scanlines` | command only  |
| Export    | `export`    | command only  |
| Import    | `import`    | command only  |
| Clear     | `clear`     | command only  |

## Run it

```bash
npm install
npm run dev      # local dev server
npm test         # Vitest unit tests
npm run build    # production build in dist/ (GitHub Pages ready)
```

The Vite `base` is `/cryptterm-1984/`, so `dist/` can be served from a GitHub Pages project site.

## Tech

React, TypeScript, Vite, pure CSS (no UI frameworks), `localStorage`, and the Web Audio API. Source lives in `src/components/`, `src/utils/`, and `src/data/`.

## How Kiro built this

- **Specs** (`.kiro/specs/cryptterm-1984/`): the idea went through requirements, design, and a task list. Requirements define 14 areas with acceptance criteria. The design lists 16 correctness properties. The task list then drove the build task by task, from scaffold to utilities to components to the build gate.
- **Steering** (`.kiro/steering/cryptterm-standards.md`): an always-on rule file holding the stack, themes, the dual-input rule (typed command plus top button), and the module layout. Every task followed it without being reminded.
- **Hooks** (`.kiro/hooks/standards-and-tests.kiro.hook`): when a file under `src/` is saved, an agent hook runs the tests and checks the change against the steering rules.

The `.kiro/` folder is committed on purpose so the whole process is visible.
