# CryptTerm 1984

## Screenshots

![CryptTerm 1984 — Screenshot 1](docs/1.png)

![CryptTerm 1984 — Screenshot 2](docs/2.png)

![CryptTerm 1984 — Screenshot 3](docs/3.png)

A 1980s CRT computer terminal, resurrected as an offline-first, distraction-free study workstation that runs entirely in your browser. Built with Kiro for Kiroween 2026 (Resurrection).

## Features

- **BIOS boot screen** with a POST sequence. Press any key or click to skip.
- **Three phosphor themes:** Green `#33ff33`, Amber `#ffb000`, Ghost White `#e6edf3`, on `#070b07`.
- **CRT scanlines** overlay, off by default, toggled with `scanlines`.
- **Retro sounds** (beeps, chimes, boot tones) from the Web Audio API, off by default.
- **Study Notes:** create, edit, delete, tag, search, and export a note as `.md`.
- **Note compiler:** `compile <note>` (or the `[C] Compile` button inside Notes) turns a note into flashcards.
- **Pomodoro Focus Timer:** presets, custom length, auto break, and session history.
- **Flashcard Trainer:** decks, shuffled quiz mode, 0-5 mastery ratings, and per-deck stats.
- **SM-2 spaced repetition:** each rating schedules the card's next review. The quiz has a **Due Today** filter that shows only cards that are due.
- **ASCII stats dashboard:** `stats` shows 7-day focus bars, mastery bars, and due counts.
- **Shell commands:** `ls`, `cat <title>`, and `grep <query>` to browse and search notes from the prompt.
- **Command history and autocomplete:** Up/Down recall earlier commands, Tab completes command names.
- **Starter data** on first run: sample notes, a flashcard deck, and a timer preset.
- **Full JSON backup:** `export` downloads everything, `import` restores it with validation.
- **Installable and offline:** a service worker caches the app so it reloads with no network (see below).
- Settings and data persist in `localStorage`. No server, no network needed.

## Controls

Every feature works from both the keyboard prompt and the top bar.

| Feature   | Command            | Button                          |
|-----------|--------------------|---------------------------------|
| Notes     | `notes`            | `[F1] Notes`                    |
| Focus     | `focus`            | `[F2] Focus`                    |
| Cards     | `cards`            | `[F3] Cards`                    |
| Theme     | `theme`            | `[F4] Theme`                    |
| Sound     | `sound`            | `[F5] Sound`                    |
| Stats     | `stats`            | `[F6] Stats`                    |
| Compile   | `compile <note>`   | `[C] Compile` (inside Notes)    |
| List      | `ls`               | command only                    |
| Show note | `cat <title>`      | command only                    |
| Search    | `grep <query>`     | command only                    |
| Help      | `help`             | command only                    |
| Scanlines | `scanlines`        | command only                    |
| Export    | `export`           | command only                    |
| Import    | `import`           | command only                    |
| Clear     | `clear`            | command only                    |

Press Up/Down at the prompt to walk through command history. Press Tab to autocomplete a command.

## Compiling notes into cards

`compile <note>` reads a note and creates flashcards from three formats:

- `Term :: Definition`
- `Q:` and `A:` pairs
- `## Heading` followed by body text (the heading is the front, the body is the back)

```
Mitochondria :: The powerhouse of the cell

Q: What is 2 + 2?
A: 4

## Photosynthesis
Plants turn light into chemical energy.
```

Running `compile` again on the same note adds no duplicate cards.

## Run it

```bash
npm install
npm run dev      # local dev server
npm test         # Vitest unit tests
npm run build    # production build in dist/ (GitHub Pages ready)
```

On Windows PowerShell, script execution restricts `npm.ps1` and `npx.ps1`. Use `npm.cmd` and `npx.cmd` instead, for example `npm.cmd run build` and `npx.cmd vitest --run`.

The Vite `base` is `/cryptterm-1984/`, so `dist/` can be served from a GitHub Pages project site.

## Works offline (PWA)

CryptTerm 1984 is an installable Progressive Web App. After the first visit it loads with no network at all.

- `public/manifest.webmanifest` makes it installable (standalone window, retro green icon).
- `public/sw.js` is a small service worker. On install it precaches the app shell, including the hashed JS and CSS bundles that `index.html` references. Page loads are network-first with a cached fallback, and same-origin static files are cache-first and cached on first use.
- `src/main.tsx` registers the worker only in production builds, so local dev and hot reload are unaffected.
- It adds no dependencies and makes no external requests. All data stays in `localStorage`.

To check it yourself:

1. Build and serve the production bundle: `npm.cmd run build`, then `npm.cmd run preview`.
2. Open the printed address (it ends in `/cryptterm-1984/`) and let the page finish loading. In browser DevTools, Application > Service Workers should show `sw.js` as activated and running.
3. Tick **Offline** in that panel (or stop the preview server) and reload. The app should boot, including the BIOS screen, and your notes and cards should still be there.
4. To install, use the install icon in the address bar or the browser menu's "Install app" entry.

Service workers need HTTPS or `localhost`. GitHub Pages serves over HTTPS, so the deployed site works as is. After a deploy that changes cached files in a way the worker can't pick up, bump `CACHE_VERSION` in `public/sw.js`. The next visit drops the old cache.
## Property-based tests

Besides the example-based unit tests, the suite includes property-based tests (PBT) that check invariants against 100 generated inputs each. They use no library. `src/utils/pbt.ts` has a small seeded random generator and a `forAll` helper (plus `forAllAsync`).

- **Deterministic:** run `k` of a property uses seed `base + k`, so the same inputs are generated every time. When a property fails, the error names the seed, the run, and the generated input, so you can replay it with `forAll(gen, property, { seed })`.
- `sm2.pbt.test.ts`: ease factor never drops below 1.3, interval is at least 1, a rating below 3 resets repetitions to 0 and interval to 1, a rating of 3 or more advances them.
- `compiler.pbt.test.ts`: the note compiler never throws on arbitrary or malformed text, handles CRLF the same as LF, parses well-formed `::`, `Q:`/`A:` and `## Heading` notes cleanly, and compiling a note twice adds no duplicate cards.
- `backup.pbt.test.ts`: JSON export and import round-trips every field, accepts v1 backups (cards without SM-2 fields), restores the theme, and rejects corrupted or junk input without throwing.
- `shell.pbt.test.ts`: the command parser, router, `grep` and Tab completion stay safe on arbitrary input, including regex metacharacters.
- `pwa.test.ts`: checks the manifest and runs the real `public/sw.js` against a mocked service worker scope, covering precache, network-first navigation, cache-first assets, and offline reload.

Run them with the rest: `npm.cmd test`.
## Tech

React, TypeScript, Vite, pure CSS (no UI frameworks), `localStorage`, the Web Audio API, and a hand-written service worker. Source lives in `src/components/`, `src/utils/`, and `src/data/`.

## How Kiro built this

- **Specs** (`.kiro/specs/cryptterm-1984/`): the idea went through requirements, design, and a task list. Requirements define 14 areas with acceptance criteria. The design lists 16 correctness properties. The task list then drove the build task by task, from scaffold to utilities to components to the build gate.
- **Second spec** (`.kiro/specs/cryptterm-v2-upgrades/`): the v2 upgrades (compiler, SM-2, stats, shell commands) followed the same flow of requirements, design, and task list. v1's 75 tests and v1 data stay backward compatible.
- **Steering** (`.kiro/steering/cryptterm-standards.md`): an always-on rule file holding the stack, themes, the dual-input rule (typed command plus top button), and the module layout. Every task followed it without being reminded.
- **Hooks** (`.kiro/hooks/standards-and-tests.kiro.hook`): when a file under `src/` is saved, an agent hook runs the tests and checks the change against the steering rules.

The `.kiro/` folder is committed on purpose so the whole process is visible.
