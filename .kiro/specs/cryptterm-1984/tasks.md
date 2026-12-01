# Implementation Plan: CryptTerm 1984

## Overview

Build the CryptTerm 1984 single-page React + TypeScript application from the ground up. Tasks follow the dependency order established in the design: scaffold → types and storage → utilities → components → module by module → wiring → build gate. Each step produces code that integrates immediately into the previous step; nothing is left orphaned.

---

## Tasks

- [x] 1. Scaffold the Vite + React + TypeScript project
  - Run `npm create vite@latest . -- --template react-ts` (or equivalent) to initialize the project in the workspace root.
  - Add Vitest and `@testing-library/react` as dev dependencies: `npm install -D vitest @testing-library/react @testing-library/user-event jsdom fast-check`.
  - Configure `vite.config.ts`: set `base: '/cryptterm-1984/'`, add a Vitest `test` block with `environment: 'jsdom'` and `globals: true`.
  - Create the directory structure `src/components/`, `src/utils/`, `src/data/`.
  - Delete Vite's template boilerplate (`src/App.css`, `src/assets/react.svg`, content of `src/index.css`) and replace `src/index.css` with a minimal reset that sets `* { box-sizing: border-box; margin: 0; padding: 0; }`.
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

- [x] 2. Define core types, constants, and default content
  - [x] 2.1 Create `src/data/types.ts` with all exported types and constants
    - Define `Theme`, `THEME_COLORS`, `ActiveModule`, `Note`, `PomodoroPreset`, `SessionRecord`, `Flashcard`, `Deck`, `AppSettings`, `JsonBackup`, `OutputLine` exactly as specified in the design.
    - Export `STORAGE_KEYS` as a `const` object mapping each logical key name to its `ct84_`-prefixed string.
    - _Requirements: 3.1, 13.3_

  - [x] 2.2 Create `src/data/defaultContent.ts` with starter data
    - Export `STARTER_NOTES`: two sample `Note` objects with titles, body text, and tags.
    - Export `STARTER_DECK` and `STARTER_FLASHCARDS`: one deck with at least four flashcards.
    - Export `STARTER_PRESET`: one `PomodoroPreset` (e.g., 25/5).
    - _Requirements: 9.2, 9.3, 9.4_

  - [x] 2.3 Create `src/data/commands.ts` with command metadata
    - Export a `COMMAND_LIST` array of `{ name: string; description: string }` objects covering all nine commands: `notes`, `focus`, `cards`, `theme`, `sound`, `help`, `scanlines`, `export`, `clear`.
    - _Requirements: 11.2_

- [x] 3. Implement `storage.ts` utility
  - [x] 3.1 Write `src/utils/storage.ts`
    - Implement `isStorageAvailable(): boolean` — attempts a test write/read/delete; returns `false` on any exception.
    - Implement `readJson<T>(key: string, fallback: T): T` — wraps `JSON.parse(localStorage.getItem(key))` in try/catch; returns `fallback` on missing key or parse error.
    - Implement `writeJson<T>(key: string, value: T): void` — stringifies and writes; re-throws a typed `StorageError` on `QuotaExceededError`.
    - Implement `loadAllData(): JsonBackup` — reads all `ct84_*` keys and assembles a `JsonBackup`.
    - Implement `saveAllData(backup: JsonBackup): void` — writes all fields of the backup to their respective keys.
    - _Requirements: 13.1, 13.2, 13.3, 13.4_

  - [ ]* 3.2 Write property test for storage read-write round-trip
    - **Property 8: Storage Read-Write Round-Trip**
    - **Validates: Requirements 13.1, 13.2**
    - Use `fc.anything()` constrained to valid `JsonBackup` shapes; write then read and assert `deepEqual`.

- [x] 4. Implement `starterData.ts` utility
  - [x] 4.1 Write `src/utils/starterData.ts`
    - Implement `initStarterData(): void` — reads `ct84_initialized`; returns immediately if present. Otherwise writes `STARTER_NOTES`, `STARTER_DECK`, `STARTER_FLASHCARDS`, and `STARTER_PRESET` to their respective keys, then sets `ct84_initialized = '1'`.
    - _Requirements: 9.1, 9.5_

  - [ ]* 4.2 Write property test for starter data idempotence
    - **Property 7: Starter Data Idempotence**
    - **Validates: Requirements 9.5**
    - Mock localStorage; seed with arbitrary data and `ct84_initialized = '1'`. Run `initStarterData()`. Assert all pre-existing key-value pairs are unchanged.

- [x] 5. Implement `commandRouter.ts` utility
  - [x] 5.1 Write `src/utils/commandRouter.ts`
    - Implement `buildRouter(registry: CommandRegistry): (input: string) => CommandResult`.
    - Normalize input: trim whitespace, convert to lowercase.
    - On match, call the registered action and return `{ matched: true }`.
    - On miss, return `{ matched: false, errorMessage: \`[ERROR] Unknown command: "...". Type 'help' for available commands.\` }`.
    - _Requirements: 1.6, 1.7_

  - [ ]* 5.2 Write property test for command router — registered commands always match
    - **Property 2: Command Router — Registered Commands Always Match**
    - **Validates: Requirements 1.6**
    - Generator: pick a registered command name; map each character to random upper/lower. Assert `matched === true`.

  - [ ]* 5.3 Write property test for command router — unrecognized inputs always miss
    - **Property 3: Command Router — Unrecognized Inputs Always Miss**
    - **Validates: Requirements 1.7**
    - Generator: arbitrary string filtered to exclude all nine command names. Assert `matched === false` and `errorMessage.length > 0`.

- [x] 6. Implement `exportImport.ts` utility
  - [x] 6.1 Write `src/utils/exportImport.ts`
    - Implement `validateBackup(raw: unknown): raw is JsonBackup` — checks `version === 1`, presence and correct types of all required arrays, `masteryLevel` in [0, 5] for every flashcard.
    - Implement `exportToJson(data: JsonBackup): void` — serializes to UTF-8 JSON, constructs a `Blob`, triggers download via `URL.createObjectURL`.
    - Implement `importFromJson(file: File): Promise<JsonBackup>` — reads file text, parses JSON, calls `validateBackup`; throws with a human-readable message on failure.
    - Implement `exportNoteAsMarkdown(note: Note): void` — formats the note body as a `.md` file and triggers download.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

  - [ ]* 6.2 Write property test for JSON backup round-trip
    - **Property 1: JSON Backup Round-Trip**
    - **Validates: Requirements 10.5**
    - Generator: arbitrary `JsonBackup` with random note arrays, deck/flashcard pairs (masteryLevel in [0–5]), session records, and settings. Assert `deepEqual(parseAndLoad(serialize(state)), state)`.

  - [ ]* 6.3 Write property test for invalid import leaves storage unchanged
    - **Property 14: Invalid Import Leaves Storage Unchanged**
    - **Validates: Requirements 10.4**
    - Generator: arbitrary malformed string (non-JSON or JSON that fails `validateBackup`). Seed localStorage. Expect `importFromJson` to throw. Assert all localStorage values unchanged.

- [x] 7. Implement `audioEngine.ts` utility
  - Write `src/utils/audioEngine.ts`.
  - Export module-level `let _enabled = false` and `let _ctx: AudioContext | null = null`.
  - Implement `resume(): Promise<void>` — creates `AudioContext` on first call; calls `.resume()` on subsequent calls.
  - Implement `setEnabled(on: boolean): void` and `isEnabled(): boolean`.
  - Implement `playBeep(): void` — 880 Hz square wave, ~80 ms, `exponentialRampToValueAtTime` gain envelope.
  - Implement `playChime(): void` — descending 880→660 Hz two-tone, ~300 ms.
  - Implement `playBootSequence(): void` — multi-tone POST sequence, ~2 s.
  - All play functions are no-ops when `!_enabled` or `_ctx === null`.
  - _Requirements: 5.1, 5.3, 5.4, 5.5_

- [x] 8. Implement note-management utilities
  - [x] 8.1 Write note CRUD and search helpers in `src/utils/noteUtils.ts`
    - Implement `createNote(input: { title: string; body: string; tags: string[] }): Note` — generates a UUID v4 `id`, records `createdAt` as ISO 8601, writes to `ct84_notes` via `storage.ts`.
    - Implement `updateNote(id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'tags'>>): void` — reads notes, applies patch without altering `createdAt`, writes back.
    - Implement `deleteNote(id: string): void` — filters note by `id` from the array and writes back.
    - Implement `searchNotes(notes: Note[], query: string): Note[]` — returns notes whose `title`, `body`, or any `tags` element contains `query` as a case-insensitive substring.
    - _Requirements: 6.2, 6.3, 6.4, 6.6, 6.7, 6.8_

  - [ ]* 8.2 Write property test for note search inclusion consistency
    - **Property 5: Note Search — Inclusion Consistency**
    - **Validates: Requirements 6.7**
    - Generator: arbitrary `Note[]` and non-empty query string. Assert every result note contains the query (case-insensitive) in title, body, or a tag.

  - [ ]* 8.3 Write property test for note search exclusion consistency
    - **Property 6: Note Search — Exclusion Consistency**
    - **Validates: Requirements 6.7**
    - Generator: same as Property 5. Assert every note NOT in the result does NOT contain the query.

  - [ ]* 8.4 Write property test for note creation round-trip
    - **Property 9: Note Creation Round-Trip**
    - **Validates: Requirements 6.2, 6.3**
    - Generator: arbitrary non-empty title, body string, tags array. After `createNote`, read notes from localStorage. Assert a note with matching title, body, tags exists and `createdAt` parses as a valid ISO date.

  - [ ]* 8.5 Write property test for note deletion removes from storage
    - **Property 10: Note Deletion Removes from Storage**
    - **Validates: Requirements 6.8**
    - Generator: arbitrary non-empty notes array; arbitrary index to delete. After `deleteNote(id)`, assert no note with that id remains.

  - [ ]* 8.6 Write property test for note edit preserves creation timestamp
    - **Property 11: Note Edit Preserves Creation Timestamp**
    - **Validates: Requirements 6.6**
    - Generator: arbitrary saved note; arbitrary new body string. Record `createdAt` before edit. After `updateNote`, assert `createdAt` is unchanged.

- [x] 9. Implement flashcard and deck utilities
  - [x] 9.1 Write deck/card CRUD, shuffle, and stats helpers in `src/utils/cardUtils.ts`
    - Implement `createDeck(name: string): Deck`.
    - Implement `deleteDeck(deckId: string): void` — removes the deck and all flashcards with matching `deckId` from their respective localStorage keys.
    - Implement `createFlashcard(input: { deckId: string; front: string; back: string }): Flashcard` — initializes `masteryLevel: 0`.
    - Implement `deleteFlashcard(id: string): void`.
    - Implement `clampMastery(n: number): number` — returns `Math.min(5, Math.max(0, Math.round(n)))`.
    - Implement `updateMasteryLevel(id: string, rating: number): void` — applies `clampMastery` and persists.
    - Implement `shuffleCards(cards: Flashcard[]): Flashcard[]` — Fisher-Yates in-place shuffle; returns a new array.
    - Implement `computeDeckStats(cards: Flashcard[]): Record<0|1|2|3|4|5, number>` — counts cards at each mastery level.
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6, 8.8, 8.9_

  - [ ]* 9.2 Write property test for mastery level clamping invariant
    - **Property 4: Mastery Level Clamping Invariant**
    - **Validates: Requirements 8.8**
    - Generator: `fc.integer({ min: -1000, max: 1000 })`. Assert `0 <= clampMastery(n) && clampMastery(n) <= 5`.

  - [ ]* 9.3 Write property test for deck deletion cascades to flashcards
    - **Property 12: Deck Deletion Cascades to Flashcards**
    - **Validates: Requirements 8.5**
    - Generator: arbitrary deck; arbitrary non-empty array of flashcards all with `deckId = deck.id`. After `deleteDeck(deck.id)`, assert no flashcard with that `deckId` remains.

  - [ ]* 9.4 Write property test for quiz order is a permutation
    - **Property 13: Quiz Order Is a Permutation**
    - **Validates: Requirements 8.6**
    - Generator: arbitrary non-empty flashcard array. Assert `shuffleCards(cards)` has the same length, every input card appears exactly once by `id`, no extra cards appear.

  - [ ]* 9.5 Write property test for mastery statistics correctness
    - **Property 16: Mastery Statistics Correctness**
    - **Validates: Requirements 8.9**
    - Generator: arbitrary flashcard array with `masteryLevel` in [0, 5]. For each level L, assert `stats[L] === cards.filter(c => c.masteryLevel === L).length`.

- [x] 10. Checkpoint — core utilities complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement shell components: `App.tsx`, `BiosScreen.tsx`, `Terminal.tsx`
  - [x] 11.1 Create `src/components/BiosScreen.tsx`
    - Accept props `onComplete: () => void`, `theme: Theme`, `audioEnabled: boolean`.
    - Render POST diagnostic lines one at a time using `setInterval` typewriter animation.
    - Call `audioEngine.playBootSequence()` on mount when `audioEnabled` is true.
    - Attach `keydown` and `click` listeners to `window`; call `onComplete` on any event.
    - On animation completion, call `onComplete`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 5.5_

  - [x] 11.2 Create `src/components/TopBar.tsx`
    - Accept props `onActivate: (module: ActiveModule) => void`, `theme: Theme`.
    - Render five buttons: `[F1] Notes`, `[F2] Focus`, `[F3] Cards`, `[F4] Theme`, `[F5] Sound`.
    - Each button calls `onActivate` with the matching module name on click.
    - Style with monospace font, phosphor glow, `#070b07` background.
    - _Requirements: 1.4, 1.8_

  - [x] 11.3 Create `src/components/OutputPane.tsx`
    - Accept props `lines: OutputLine[]`.
    - Render lines in a scrollable container; auto-scroll to the bottom on new lines.
    - Apply error styling (distinct color or prefix) when `line.isError === true`.
    - _Requirements: 1.2, 1.3_

  - [x] 11.4 Create `src/components/CommandInput.tsx`
    - Accept props `onSubmit: (value: string) => void`, `theme: Theme`.
    - Render a controlled `<input>` with a blinking CSS cursor prompt.
    - On Enter key: call `onSubmit(value)` then clear the input.
    - On any other key: update controlled value only.
    - _Requirements: 1.5, 1.6_

  - [x] 11.5 Create `src/components/Terminal.tsx`
    - Accept props `theme`, `scanlines`, `activeModule`, `onCommand`, and module activation/close callbacks.
    - Render `TopBar`, then conditionally render the active module component or `OutputPane` + `CommandInput`.
    - Apply `--theme-color` CSS custom property to `:root` via inline style on the root element.
    - Conditionally render the scanlines overlay div when `scanlines === true`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 3.3, 4.1_

  - [x] 11.6 Create `src/App.tsx`
    - Own global state: `biosComplete`, `activeModule`, `theme`, `scanlines`, `audioEnabled`.
    - On mount: call `isStorageAvailable()` — if false, enqueue a warn `OutputLine`; call `initStarterData()`; read persisted `theme`, `scanlines`, `audioEnabled` from storage and set state.
    - Build the command registry and `commandRouter` using `buildRouter`.
    - Register actions for all nine commands: `notes`, `focus`, `cards`, `theme`, `sound`, `help`, `scanlines`, `export`, `clear`.
    - Persist `theme`, `scanlines`, and `audioEnabled` to storage whenever those values change.
    - Render `BiosScreen` until `biosComplete`; then render `Terminal`.
    - _Requirements: 2.1, 3.4, 3.5, 3.6, 4.2, 4.3, 4.4, 4.5, 5.6, 5.7, 5.8, 9.1, 13.4_

- [x] 12. Implement `ThemeModule.tsx` and `SoundModule.tsx`
  - [x] 12.1 Create `src/components/ThemeModule.tsx`
    - Accept props `currentTheme: Theme`, `onSelect: (t: Theme) => void`, `onClose: () => void`.
    - Render three selectable terminal lines for Green, Amber, and Ghost White with their hex values.
    - On selection, call `onSelect(theme)` then `onClose()`.
    - _Requirements: 3.2, 3.3_

  - [x] 12.2 Create `src/components/SoundModule.tsx`
    - Accept props `audioEnabled: boolean`, `onToggle: () => void`, `onClose: () => void`.
    - Render current audio state and a toggle action.
    - On toggle: call `audioEngine.resume()` when enabling (satisfies autoplay policy), then call `onToggle()`.
    - If `AudioContext` construction failed, display `[WARN] Web Audio API not supported in this browser.`
    - _Requirements: 5.2, 5.1_

- [x] 13. Implement `NotesModule.tsx`
  - [x] 13.1 Create `src/components/NotesModule.tsx` with list and new-note views
    - Manage internal view state: `'list' | 'edit' | 'new' | 'search'`.
    - List view: render all notes from storage showing title, tags, and creation timestamp; provide actions to open edit view, delete, or enter search.
    - New-note view: render title, body, and tags input fields; on save call `createNote` and return to list.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 13.2 Add edit and search views to `NotesModule.tsx`
    - Edit view: load selected note; render editable body; on save call `updateNote` preserving `createdAt`; on cancel return to list.
    - Search view: render query input; display filtered results using `searchNotes`; selecting a result opens edit view.
    - Wire markdown export button in edit view to `exportNoteAsMarkdown`.
    - _Requirements: 6.5, 6.6, 6.7, 6.9_

- [x] 14. Implement `FocusModule.tsx`
  - [x] 14.1 Create `src/components/FocusModule.tsx` with preset selection and countdown
    - Accept props `theme`, `audioEnabled`, `onClose`.
    - Render two built-in presets and a custom duration input (whole minutes only).
    - On start: set `phase = 'work'`, `remaining = workMinutes * 60`; start a `setInterval` that decrements `remaining` every second; guard against `remaining <= 0` double-fire.
    - Render the countdown formatted as `MM:SS`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 14.2 Add phase transitions, session recording, and history to `FocusModule.tsx`
    - When `phase === 'work'` and `remaining` hits zero: call `playChime()` if audio enabled; switch to `phase = 'break'`.
    - When `phase === 'break'` and `remaining` hits zero: call `playChime()` if audio enabled; write a `SessionRecord` to storage; set `phase = 'idle'`.
    - Disable the start button when `phase !== 'idle'`.
    - Render session history list showing work duration, start time, and end time.
    - Implement stop button: clears the interval, sets `phase = 'idle'` without writing a `SessionRecord`.
    - _Requirements: 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_

- [x] 15. Implement `CardsModule.tsx`
  - [x] 15.1 Create `src/components/CardsModule.tsx` with deck list and deck detail views
    - Manage internal view state: `'deckList' | 'deckDetail' | 'quiz' | 'quizSummary'`.
    - Deck list view: list all decks with card count; provide create-deck and delete-deck actions (delete calls `deleteDeck` which cascades to flashcards).
    - Deck detail view: list all flashcards in the deck showing front face, mastery level badge; provide add-card and delete-card actions; show `computeDeckStats` summary.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.9_

  - [x] 15.2 Add quiz and quiz-summary views to `CardsModule.tsx`
    - Quiz view: call `shuffleCards` on entry; display one card's front face at a time; show back face only when user requests; render rating buttons (0–5) after reveal; call `updateMasteryLevel` on rating; advance to next card.
    - Quiz summary view: show count of cards reviewed and distribution of ratings given.
    - _Requirements: 8.6, 8.7, 8.8, 8.10_

- [x] 16. Checkpoint — all modules complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 17. Wire global CSS and theme system
  - Write `src/index.css` with:
    - CSS custom property `--theme-color` on `:root` (default `#33ff33`).
    - Global rule applying `font-family: monospace` to every element.
    - `.phosphor-glow` class with `text-shadow` using `--theme-color`.
    - `.scanlines` overlay class: fixed-position pseudo-element with repeating linear gradient at ~2 px pitch, `pointer-events: none`, `mix-blend-mode: overlay`.
    - `body` background `#070b07`.
    - Base button and input styles consistent with the monospace phosphor aesthetic.
  - Audit every component to ensure no proportional fonts slip in and all visible text carries the glow class.
  - _Requirements: 1.1, 1.2, 1.3, 3.3, 4.1_

- [x] 18. Implement `help` and `export` command actions in `App.tsx`
  - `help` action: build an `OutputLine[]` from `COMMAND_LIST` and append to terminal output.
  - `export` action: call `loadAllData()` then `exportToJson(backup)`.
  - Wire the file-import trigger: render a hidden `<input type="file" accept=".json">` in `App.tsx`; the import flow reads the file, calls `importFromJson`, replaces storage via `saveAllData`, and reloads module state; on failure, appends an error `OutputLine`.
  - _Requirements: 10.1, 10.3, 10.6, 11.1, 11.2, 11.3_

- [x] 19. Final checkpoint — build gate
  - Run `npm run build` and confirm zero TypeScript errors and zero unresolved imports.
  - Run `npx vitest --run` and confirm all tests pass.
  - Verify `vite.config.ts` has `base: '/cryptterm-1984/'` for GitHub Pages.
  - Ensure `.kiro/` is not listed in `.gitignore`.
  - _Requirements: 14.4, 14.5, 14.6_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP; all property-based tests are in this category.
- Each task references the specific requirements it satisfies for traceability.
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with a minimum of 100 runs per property (`fc.configureGlobal({ numRuns: 100 })`).
- Each property test file must carry a tag comment: `// Feature: cryptterm-1984, Property N: <property_title>`.
- Browser-only behaviors (AudioContext autoplay gating, file download via `URL.createObjectURL`, localStorage quota) are verified manually in a browser after build.
- The dual-input requirement (typed command + Top_Bar button) must be verified for every module; implementing only one path is a bug per project standards.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2", "4.1"] },
    { "id": 4, "tasks": ["4.2", "5.1"] },
    { "id": 5, "tasks": ["5.2", "5.3", "6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3", "7"] },
    { "id": 7, "tasks": ["8.1"] },
    { "id": 8, "tasks": ["8.2", "8.3", "8.4", "8.5", "8.6", "9.1"] },
    { "id": 9, "tasks": ["9.2", "9.3", "9.4", "9.5"] },
    { "id": 10, "tasks": ["10"] },
    { "id": 11, "tasks": ["11.1", "11.2", "11.3", "11.4"] },
    { "id": 12, "tasks": ["11.5"] },
    { "id": 13, "tasks": ["11.6"] },
    { "id": 14, "tasks": ["12.1", "12.2"] },
    { "id": 15, "tasks": ["13.1"] },
    { "id": 16, "tasks": ["13.2", "14.1"] },
    { "id": 17, "tasks": ["14.2", "15.1"] },
    { "id": 18, "tasks": ["15.2"] },
    { "id": 19, "tasks": ["16"] },
    { "id": 20, "tasks": ["17"] },
    { "id": 21, "tasks": ["18"] },
    { "id": 22, "tasks": ["19"] }
  ]
}
```
