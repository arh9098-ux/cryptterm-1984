# Implementation Plan: CryptTerm 1984 v2 Upgrades

## Overview

Implementation is TypeScript (the design specifies TypeScript throughout). Order: shared foundations, then pure utilities each followed by their tests, a utils checkpoint, then components, then wiring in `App.tsx`/`Terminal.tsx`, then starter note, steering file, README, and a final build gate.

Rules for every task:

- Use `npm.cmd` and `npx.cmd` in all commands (PowerShell blocks `npm.ps1` and `npx.ps1`).
- Never modify an existing test file. All new tests go in new files next to the module they test.
- Add no entries to `dependencies` or `devDependencies`. Use only the installed `vitest` and `fast-check`.
- Property tests use `fc.assert(fc.property(...), { numRuns: 100 })` and carry the comment `// Feature: cryptterm-v2-upgrades, Property N: <title>`.
- Tests that touch `localStorage` install an in-memory `Storage` with `vi.stubGlobal('localStorage', fake)` in `beforeEach`, as `cardUtils.test.ts` does.
- Tests pass `today` as a parameter and never read the system clock.

## Tasks

- [x] 1. Baseline guard: confirm the existing suite passes
  - Run `npx.cmd vitest --run` and confirm the 75 existing tests pass with no edits to any test file
  - Record the passing count so later checkpoints can compare against it
  - _Requirements: 2.8, 17.8_

- [x] 2. Shared foundations: types, command list, argument parsing
  - [x] 2.1 Extend `src/data/types.ts`
    - Add optional `interval`, `easeFactor`, `repetitions`, `nextReviewDate` to `Flashcard`
    - Add exported `TextSegment { text: string; highlight: boolean }` and optional `segments?: TextSegment[]` on `OutputLine`
    - Add `'stats'` to `ActiveModule`
    - Add `history: 'ct84_history'` to `STORAGE_KEYS`
    - Do not change `JsonBackup.version` or any required field
    - _Requirements: 1.4, 2.1, 2.6, 9.1, 11.1, 13.12, 14.10_

  - [x] 2.2 Extend `src/data/commands.ts` `COMMAND_LIST`
    - Append `compile <note>`, `stats`, `ls`, `cat <title>`, `grep <query>` with one-line descriptions, in the existing entry shape
    - Keep the ten v1 entries unchanged
    - Keep argument-taking commands identifiable (for example an `args` placeholder field) so Tab completion and `help` can use it
    - _Requirements: 15.2, 16.3, 16.5, 16.6_

  - [x] 2.3 Create `src/utils/commandArgs.ts`
    - Export `ParsedCommand` and `parseCommandLine(input)`: trim, split on the first whitespace run, lowercase `name`, return trimmed case-preserved `args`, `''` when absent
    - Do not modify `commandRouter.ts`
    - _Requirements: 3.1, 3.4, 3.5, 3.8_

  - [x] 2.4 Write unit tests in `src/utils/commandArgs.test.ts`
    - Cover `"theme"`, `"theme foo"`, `"  COMPILE   My Note  "` (case of args preserved), and empty input
    - _Requirements: 3.1, 3.2, 3.4, 3.8_

  - [x] 2.5 Write backward-compatibility tests in `src/utils/commandRouterCompat.test.ts`
    - Using the existing `buildRouter` signature, assert each of the ten v1 commands still matches
    - Assert that a v1 no-argument command with arguments (for example `theme foo`) is unmatched
    - _Requirements: 2.7, 3.2, 3.3, 3.5_

  - [ ]* 2.6 Write property test for command line splitting in `src/utils/commandArgs.prop5.test.ts`
    - **Property 5: Command line splitting is first-whitespace-run based**
    - **Validates: Requirements 3.1, 3.4, 3.8**

  - [ ]* 2.7 Write property test for no-argument commands in `src/utils/commandRouterCompat.prop6.test.ts`
    - **Property 6: No-argument commands reject extra arguments**
    - **Validates: Requirements 3.2, 3.3**

- [x] 3. SM-2 scheduling and due filter
  - [x] 3.1 Create `src/utils/sm2.ts`
    - Export `DEFAULT_SM2_FIELDS`, `withSm2Defaults(card)`, `applySm2(card, rating, today)` (clamp and round rating to 0..5, formulas per design, ease floor 1.3), `addDays(date, n)` and `todayLocalDateString()` using local-time arithmetic
    - Pure functions; `today` is a parameter, only `todayLocalDateString` reads the clock
    - _Requirements: 2.1, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.8, 9.10, 11.14_

  - [x] 3.2 Create `src/utils/dueFilter.ts`
    - Export `isDue`, `isOverdue`, `filterDueCards(cards, today)`; a missing `nextReviewDate` is due; equal to today is due; after today is not due
    - _Requirements: 10.2, 10.3, 10.4, 10.5, 10.7, 11.10_

  - [x] 3.3 Write unit tests in `src/utils/sm2.test.ts`
    - Legacy card without SM-2 fields gets defaults (0, 2.5, 0, no date) and is not mutated
    - First rating of 4 yields repetitions 1, interval 1, `nextReviewDate` = today + 1 (use a fixed `today`, include a month boundary)
    - Rating below 3 resets repetitions to 0 and interval to 1
    - Out-of-range and non-integer ratings are clamped
    - _Requirements: 2.1, 9.3, 9.4, 9.5, 9.6, 9.10_

  - [x] 3.4 Write unit tests in `src/utils/dueFilter.test.ts`
    - Boundary cases: no date, date equal to today, date after today, date before today (overdue)
    - _Requirements: 10.3, 10.4, 10.5_

  - [ ]* 3.5 Write property test in `src/utils/sm2.prop1.test.ts`
    - **Property 1: SM2 defaults for legacy cards**
    - **Validates: Requirements 2.1**

  - [ ]* 3.6 Write property test in `src/utils/sm2.prop14.test.ts`
    - **Property 14: SM-2 invariants hold for all cards and ratings**
    - **Validates: Requirements 9.9, 9.10**

  - [ ]* 3.7 Write property test in `src/utils/sm2.prop15.test.ts`
    - **Property 15: SM-2 branch behavior matches quality**
    - **Validates: Requirements 9.3, 9.4, 9.6**

  - [ ]* 3.8 Write property test in `src/utils/dueFilter.prop16.test.ts`
    - **Property 16: Due filter correctness**
    - **Validates: Requirements 10.3, 10.4, 10.5**

- [x] 4. Card rating persistence and backup validation
  - [x] 4.1 Add `rateFlashcard(id, rating, today)` to `src/utils/cardUtils.ts`
    - Apply `applySm2`, set `masteryLevel` to the clamped rating, and persist `masteryLevel` and the four SM-2 fields in one `writeJson` call
    - Leave `updateMasteryLevel`, `clampMastery`, and all other exports unchanged
    - Loading a card without SM-2 fields must not rewrite it
    - _Requirements: 2.1, 2.6, 9.7_

  - [x] 4.2 Write unit tests in `src/utils/cardUtils.rate.test.ts`
    - Rating writes mastery and SM-2 fields together in a single storage write
    - Unrated legacy cards stay byte-identical in storage
    - _Requirements: 2.1, 9.7_

  - [ ]* 4.3 Write property test in `src/utils/cardUtils.prop3.test.ts`
    - **Property 3: masteryLevel stays a clamped integer**
    - **Validates: Requirements 2.6**

  - [x] 4.4 Extend `validateBackup` in `src/utils/exportImport.ts`
    - Add the optional SM-2 field check (`interval >= 0`, `easeFactor >= 1.3`, `repetitions >= 0`, `nextReviewDate` matching `YYYY-MM-DD`) to the per-card loop after the `masteryLevel` check
    - Keep `version: 1`; do not add `ct84_history` to export or import
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 14.14_

  - [x] 4.5 Write unit tests in `src/utils/exportImport.sm2.test.ts`
    - Accept a v1 backup without SM-2 fields and load its cards without SM-2 fields
    - Accept a backup with valid SM-2 fields
    - Reject wrong-type and out-of-range SM-2 fields and leave existing stored data unchanged
    - Assert the exported backup has no history key
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 14.14_

  - [ ]* 4.6 Write property test in `src/utils/exportImport.prop2.test.ts`
    - **Property 2: validateBackup accepts v1 and valid v2 backups, rejects malformed SM2 fields**
    - **Validates: Requirements 2.3, 2.4, 2.5**

  - [ ]* 4.7 Write property test in `src/utils/exportImport.prop4.test.ts`
    - **Property 4: Backup export/import round trip**
    - **Validates: Requirements 2.10**

- [x] 5. Note resolver
  - [x] 5.1 Create `src/utils/noteResolver.ts`
    - Export `ResolveResult` and `resolveNote(notes, reference)` with stages: exact id, case-insensitive exact trimmed title, case-insensitive prefix of trimmed title
    - Ambiguity lists title and first 8 characters of id
    - _Requirements: 4.1, 4.2, 4.3, 4.5_

  - [x] 5.2 Write unit tests in `src/utils/noteResolver.test.ts`
    - Stage precedence, ambiguity formatting with 8-char id prefix, not-found, input not mutated
    - _Requirements: 4.1, 4.2, 4.3, 4.5_

  - [ ]* 5.3 Write property test in `src/utils/noteResolver.prop7.test.ts`
    - **Property 7: Note resolution stage precedence and determinism**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.5**

- [x] 6. Compiler
  - [x] 6.1 Create `src/utils/compiler.ts`
    - Export `CardCandidate`, `CompileWarning`, `CompileResult`, `compileNoteBody(body)` implementing the design grammar (`::`, `Q:`/`A:`, `## ` heading blocks), normalizing `\r\n`, collecting warnings with line numbers and per-format counts
    - Pure: no storage, clock, or randomness
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 5.14_

  - [x] 6.2 Write unit tests in `src/utils/compiler.test.ts`
    - One example per format, multi-line answers, heading body swallowing `::` and `Q:` lines, orphan `Q:`, orphan `A:`, empty-side `::`, empty heading body, `\r\n` equals `\n`
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12_

  - [ ]* 6.3 Write property test in `src/utils/compiler.prop8.test.ts`
    - **Property 8: Compiler determinism and line-ending equivalence**
    - **Validates: Requirements 5.12, 5.13, 5.14**

  - [ ]* 6.4 Write property test in `src/utils/compiler.prop9.test.ts`
    - **Property 9: Term_Line and Heading_Block extraction correctness**
    - **Validates: Requirements 5.2, 5.7, 5.8**

  - [ ]* 6.5 Write property test in `src/utils/compiler.prop10.test.ts`
    - **Property 10: Malformed lines produce warnings, not candidates**
    - **Validates: Requirements 5.5, 5.6, 5.10**

- [x] 7. Compile application, CRYPT-CC log, and compile runner
  - [x] 7.1 Create `src/utils/compileLog.ts`
    - Export `applyCompile(noteTitle, candidates, existingDecks, existingCards)` and `formatCryptCcLog(deckName, counts, createdCount, duplicateCount, warnings)`
    - Deck name is the trimmed note title; reuse an existing deck case-insensitively; create a deck only when at least one new card exists; dedupe by Normalized_Front against the deck and earlier candidates; new cards get unique ids, `masteryLevel` 0, default SM-2 fields; existing cards untouched; emission order kept
    - Log starts with a `CRYPT-CC` header and lists deck, per-format counts, created, duplicates, and one warning line per warning in line order
    - Zero candidates: no deck, log contains a warning line
    - _Requirements: 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 6.13, 6.15, 7.1, 7.2, 7.3, 7.4, 7.5, 7.7_

  - [x] 7.2 Write unit tests in `src/utils/compileLog.test.ts`
    - Deck reuse with different case and whitespace, new deck creation, in-run and cross-run dedupe, zero-candidate case, existing cards unmodified, log text for the design example
    - _Requirements: 6.7, 6.8, 6.10, 6.11, 6.13, 7.1, 7.2, 7.3, 7.4, 7.5_

  - [ ]* 7.3 Write property test in `src/utils/compileLog.prop11.test.ts`
    - **Property 11: Compile is idempotent and duplicate-free**
    - **Validates: Requirements 6.10, 6.12, 6.14**

  - [ ]* 7.4 Write property test in `src/utils/compileLog.prop12.test.ts`
    - **Property 12: Deck reuse is case-insensitive and creation is conditional**
    - **Validates: Requirements 6.7, 6.8, 6.13**

  - [ ]* 7.5 Write property test in `src/utils/compileLog.prop13.test.ts`
    - **Property 13: Created-plus-duplicate count invariant**
    - **Validates: Requirements 7.3, 7.4, 7.8**

  - [x] 7.6 Create `src/utils/compileRunner.ts`
    - Export `compileAndStore(note)`: read decks and flashcards from `localStorage`, call `compileNoteBody` and `applyCompile`, write new deck and cards with `writeJson`, return `string[]` log lines
    - Single shared entry point for the `compile` command and the `[C] Compile` button
    - Write nothing when there are no new cards
    - _Requirements: 6.1, 6.2, 6.5, 6.8, 6.12, 6.13, 7.1_

  - [x] 7.7 Write unit tests in `src/utils/compileRunner.test.ts`
    - Using the in-memory storage stub: first run creates deck and cards, second run creates zero cards and zero decks, zero-candidate note writes nothing
    - _Requirements: 6.8, 6.12, 6.13, 6.14_

- [x] 8. ASCII dashboard
  - [x] 8.1 Create `src/utils/dashboard.ts`
    - Export `DashboardModel`, `buildDashboard(sessions, cards, today)`, `renderDashboard(model): string[]`
    - 7 local days ending on `today`, oldest first, 20-cell bars using `#` and `.`, scale `round(value / max * 20)` with a floor of 1 for non-zero values, mastery bars for levels 0..5, due, overdue, and total counts
    - Empty states `NO FOCUS SESSIONS RECORDED` and `NO CARDS IN ANY DECK` (with zero due counts)
    - _Requirements: 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.15, 11.16_

  - [x] 8.2 Write unit tests in `src/utils/dashboard.test.ts`
    - Fixed `today`, session sums per day, bar width always 20, both empty states, due and overdue counts
    - _Requirements: 11.4, 11.5, 11.6, 11.10, 11.11, 11.12_

  - [ ]* 8.3 Write property test in `src/utils/dashboard.prop17.test.ts`
    - **Property 17: Dashboard bar scaling bounds and zero-value floor**
    - **Validates: Requirements 11.7, 11.8**

  - [ ]* 8.4 Write property test in `src/utils/dashboard.prop18.test.ts`
    - **Property 18: Dashboard determinism and mastery-count invariant**
    - **Validates: Requirements 11.15, 11.16**

- [x] 9. Shell search (grep)
  - [x] 9.1 Create `src/utils/shellSearch.ts`
    - Export `splitSegments(text, query)` (literal, case-insensitive, no regex, left to right, non-overlapping), `grepSearch(notes, flashcards, decksById, query)` (notes first, then cards, storage order, source label per hit), and `limitGrepHits(hits, 50)` returning `{ shown, omitted }`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.9_

  - [x] 9.2 Write unit tests in `src/utils/shellSearch.test.ts`
    - Regex metacharacters in the query are literal, case-insensitive match, all fields searched, no-match returns empty, 60-hit corpus yields 50 shown and 10 omitted
    - _Requirements: 13.1, 13.2, 13.3, 13.8, 13.9_

  - [ ]* 9.3 Write property test in `src/utils/shellSearch.prop20.test.ts`
    - **Property 20: Grep segment round trip and match equality**
    - **Validates: Requirements 13.10, 13.11**

  - [ ]* 9.4 Write property test in `src/utils/shellSearch.prop21.test.ts`
    - **Property 21: Grep result grouping and ordering**
    - **Validates: Requirements 13.4**

- [x] 10. Shell listing (ls, cat)
  - [x] 10.1 Create `src/utils/shellList.ts`
    - Export `formatLs(notes, decks, flashcards)` (NOTES by creation timestamp ascending with 8-char id, title, tags; DECKS by name ascending case-insensitive with card count; `(none)` for empty sections) and `formatCat(note)` (title, tags, creation timestamp, one body line per output line)
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

  - [x] 10.2 Write unit tests in `src/utils/shellList.test.ts`
    - `(none)` sections, ordering examples, `cat` body line splitting
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

  - [ ]* 10.3 Write property test in `src/utils/shellList.prop19.test.ts`
    - **Property 19: Shell listing ordering**
    - **Validates: Requirements 12.1, 12.2**

- [x] 11. Command history
  - [x] 11.1 Create `src/utils/commandHistory.ts`
    - Export `HistoryState`, `appendHistory(history, entry)` (skip empty, skip duplicate of most recent, cap 50), `navigateHistory(history, state, currentText, direction)`, `loadHistory()` (guard against missing, unparsable, or non-string-array values), `saveHistory(history)` using `STORAGE_KEYS.history`
    - Do not touch `loadAllData` or `saveAllData`
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12, 14.13, 14.15_

  - [x] 11.2 Write unit tests in `src/utils/commandHistory.test.ts`
    - Up and Down navigation, draft stored and restored, oldest entry held, Down when not browsing, malformed storage returns `[]`, cap at 50
    - _Requirements: 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.12, 14.13_

  - [ ]* 11.3 Write property test in `src/utils/commandHistory.prop22.test.ts`
    - **Property 22: History append dedup and ring cap**
    - **Validates: Requirements 14.2, 14.10, 14.13**

  - [ ]* 11.4 Write property test in `src/utils/commandHistory.prop23.test.ts`
    - **Property 23: History navigation round trip**
    - **Validates: Requirements 14.3, 14.6, 14.7**

  - [ ]* 11.5 Write property test in `src/utils/commandHistory.prop24.test.ts`
    - **Property 24: Malformed stored history falls back safely**
    - **Validates: Requirements 14.12**

- [x] 12. Tab completion
  - [x] 12.1 Create `src/utils/autocomplete.ts`
    - Export `CompletionResult` and `completeCommand(text, commandNames)`: only when text has no whitespace and is non-empty; case-insensitive prefix match; single match returns the name (trailing-space handling is left to the caller via the `COMMAND_LIST` args flag, or add an `argCommands` parameter); multiple matches return the longest common prefix when longer than the text, with sorted candidates; no match returns the text unchanged
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.9_

  - [x] 12.2 Write unit tests in `src/utils/autocomplete.test.ts`
    - Single match with and without trailing space, shared prefix, sorted candidates, zero match, empty text, text containing whitespace
    - _Requirements: 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_

  - [ ]* 12.3 Write property test in `src/utils/autocomplete.prop25.test.ts`
    - **Property 25: Tab completion prefix rules and idempotence**
    - **Validates: Requirements 15.1, 15.3, 15.10**

- [x] 13. Checkpoint: utilities complete
  - Run `npx.cmd vitest --run` and confirm all tests pass, including the 75 original tests with no edits to existing test files
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 2.8, 17.8_

- [x] 14. Output rendering for grep highlighting
  - [x] 14.1 Update `src/components/OutputPane.tsx`
    - Render `line.segments` as `<span>` children, with highlight spans using class `output-line__highlight`; fall back to `line.text` when `segments` is absent
    - Never use `dangerouslySetInnerHTML`
    - _Requirements: 12.6, 13.6, 13.7, 13.12_

  - [x] 14.2 Add `.output-line__highlight` to `src/index.css`
    - `background-color: var(--theme-color); color: #070b07;` using the existing theme variable; monospace and glow unchanged
    - _Requirements: 13.6_

  - [ ]* 14.3 Write a source check in `src/components/OutputPane.test.ts`
    - Read `OutputPane.tsx` as text and assert it does not contain `dangerouslySetInnerHTML` and does reference `output-line__highlight`
    - _Requirements: 13.6, 13.7_

- [x] 15. Command input: history and Tab completion
  - [x] 15.1 Add Up/Down history to `src/components/CommandInput.tsx`
    - Load history with `loadHistory`, append and save on submit, reset browsing state on submit, wire ArrowUp and ArrowDown to `navigateHistory`
    - Keep the existing cursor and width fix (`style={{ width: ... }}`, no border or outline, transparent caret) untouched
    - _Requirements: 14.1, 14.2, 14.3, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11_

  - [x] 15.2 Add Tab completion to `src/components/CommandInput.tsx`
    - Handle `Tab` with `e.preventDefault()`, call `completeCommand` with `COMMAND_LIST` names, replace text, and call a new optional `onShowCandidates(candidates)` prop when more than one candidate exists
    - Keep the existing cursor and width fix untouched
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8_

- [x] 16. Stats module component
  - [x] 16.1 Create `src/components/StatsModule.tsx` and `src/components/StatsModule.css`
    - Read sessions and flashcards from storage, call `buildDashboard` and `renderDashboard` with `todayLocalDateString()`, render lines in a monospace `<pre>`, provide a close control calling `onClose`
    - No canvas, no image, no chart library
    - _Requirements: 1.3, 11.3, 11.14, 11.17_

- [x] 17. Cards module: SM-2 rating and Due Today
  - [x] 17.1 Update quiz rating in `src/components/CardsModule.tsx`
    - Replace the rating write with `rateFlashcard(id, rating, todayLocalDateString())`; the full-deck quiz still includes every card
    - _Requirements: 9.7, 10.8_

  - [x] 17.2 Add Due Today options in `src/components/CardsModule.tsx`
    - Add `[Due Today]` per deck and `[Due Today (All)]` in the deck list; use `filterDueCards` then the existing shuffle and quiz view
    - When nothing is due, show "No cards are due today." and do not change view
    - _Requirements: 10.1, 10.2, 10.6, 10.8_

- [x] 18. Notes module: compile button
  - [x] 18.1 Add `[C] Compile` to `src/components/NotesModule.tsx`
    - Add an optional `onCompile(noteId: string)` prop and a button labeled `[C] Compile`
    - With a selected note, call `onCompile`; with none, show an inline error that no note is selected and write nothing
    - _Requirements: 6.2, 6.3, 6.4, 16.2_

- [x] 19. Top bar: Stats button
  - [x] 19.1 Add `[F6] Stats` to `src/components/TopBar.tsx`
    - Append `{ label: '[F6] Stats', module: 'stats' }` after `[F5] Sound`; keep the five v1 buttons unchanged
    - _Requirements: 11.1, 11.2, 16.1, 16.9_

- [x] 20. Terminal wiring
  - [x] 20.1 Update `src/components/Terminal.tsx`
    - Render `StatsModule` when `activeModule === 'stats'` with `onClose` returning to the terminal
    - Pass `onCompile` through to `NotesModule` and `onShowCandidates` through to `CommandInput`
    - _Requirements: 6.2, 11.1, 11.17, 15.4_

- [x] 21. App command dispatch
  - [x] 21.1 Add the argument seam, `stats`, and `ls` in `src/App.tsx`
    - Use `parseCommandLine`; a `Set` of `compile`, `cat`, `grep` is dispatched before `router(input)`; empty arguments print the usage errors `compile <note>`, `cat <title>`, `grep <query>`
    - Register `stats: () => setActiveModule('stats')` and `ls` (prints `formatLs`) in the existing registry; `buildRouter` is unchanged
    - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 3.7, 3.8, 11.1, 12.1, 12.2, 12.3, 16.1, 16.3_

  - [x] 21.2 Add `compile` and `cat` handlers in `src/App.tsx`
    - Resolve with `resolveNote`; ambiguous or not-found prints one error-styled line and writes nothing
    - `compile`: call `compileAndStore`, print the CRYPT-CC lines, make the Terminal the active module; also provide the `onCompile(noteId)` handler used by the Notes button
    - `cat`: print `formatCat` lines as text
    - _Requirements: 4.4, 6.1, 6.2, 6.5, 7.1, 7.6, 12.4, 12.5, 12.6, 16.2_

  - [x] 21.3 Add the `grep` handler in `src/App.tsx`
    - Call `grepSearch` and `limitGrepHits`; emit `OutputLine`s with `segments`; print `grep: no matches for "<query>"` for no hits and a final omitted-count line when over 50
    - _Requirements: 13.1, 13.3, 13.5, 13.8, 13.9_

  - [x] 21.4 Update `help` output in the file that renders it
    - Print every `COMMAND_LIST` entry including the five v2 entries with `<note>`, `<title>`, `<query>` placeholders
    - _Requirements: 16.5, 16.6_

  - [x] 21.5 Pass new props from `src/App.tsx` to `Terminal`
    - Pass `onCompile` and an `onShowCandidates` callback that appends one output line of sorted candidates
    - Play the existing optional beep behavior for new commands as v1 does
    - _Requirements: 6.2, 15.4, 16.9_

- [x] 22. Checkpoint: components and wiring complete
  - Run `npx.cmd vitest --run` and `npm.cmd run build`; confirm zero failures, zero TypeScript errors, and the 75 original tests unchanged
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 2.8, 17.7, 17.8_

- [x] 23. Starter data
  - [x] 23.1 Add a compilable starter note to `src/data/defaultContent.ts`
    - Add a new `Note` with a new unique id whose body mixes `::`, `Q:`/`A:`, and `## ` content and yields at least 3 candidates and 0 warnings
    - Append it to `STARTER_NOTES`; keep the existing starter ids, titles, and bodies unchanged; do not pre-create a deck or cards
    - Leave the `ct84_initialized` early return in `starterData.ts` untouched
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [x] 23.2 Write unit tests in `src/data/defaultContent.test.ts`
    - The new note compiles to at least 3 candidates and 0 warnings
    - Starter note ids are unique and the original ids still exist
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 24. Update the steering file
  - Edit `.kiro/steering/cryptterm-standards.md` controls table only: add rows for `stats` / `[F6] Stats`, `compile <note>` / `[C] Compile` (inside Notes), and `ls`, `cat <title>`, `grep <query>` marked command only
  - Leave the ten v1 rows, front matter, and all other sections unchanged; do not touch `.gitignore`
  - _Requirements: 16.7, 16.8_

- [x] 25. Update the README
  - Document `compile`, `stats`, `ls`, `cat`, `grep`, history, and Tab completion, the `[F6] Stats` and `[C] Compile` buttons, the note formats (`::`, `Q:`/`A:`, `## `), and SM-2 Due Today
  - State that `npm.cmd` and `npx.cmd` are required on the development machine because PowerShell script execution restricts `npm.ps1` and `npx.ps1`
  - _Requirements: 18.1, 18.2_

- [x] 26. Final build gate
  - [x] 26.1 Run the full build and test gate
    - Run `npm.cmd run build` and confirm zero TypeScript errors and zero unresolved imports
    - Run `npx.cmd vitest --run` and confirm zero failures, with the 75 original tests passing and no existing test file modified (check `git status`)
    - _Requirements: 2.8, 17.7, 17.8_

  - [x] 26.2 Verify repository constraints
    - Confirm `package.json` `dependencies` and `devDependencies` have no new entries compared with `git diff`
    - Confirm `.gitignore` does not contain `.kiro`
    - Confirm all new source files are under `src/components/`, `src/utils/`, or `src/data/`
    - _Requirements: 1.2, 1.7, 17.7_

## Notes

- Tasks marked with `*` are optional property tests and can be skipped for a faster MVP
- Unit tests that guard backward compatibility (tasks 2.5, 4.2, 4.5) are required
- Each property test file is separate so tasks in one wave never write to the same file
- Checkpoints 1, 13, 22, and 26 re-run `npx.cmd vitest --run` to confirm the 75 original tests are untouched

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["2.4", "2.5", "2.6", "2.7", "3.1", "3.2", "4.4", "5.1", "6.1", "9.1", "10.1", "11.1", "12.1"] },
    { "id": 3, "tasks": ["3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "4.1", "4.5", "4.6", "4.7", "5.2", "5.3", "6.2", "6.3", "6.4", "6.5", "7.1", "8.1", "9.2", "9.3", "9.4", "10.2", "10.3", "11.2", "11.3", "11.4", "11.5", "12.2", "12.3"] },
    { "id": 4, "tasks": ["4.2", "4.3", "7.2", "7.3", "7.4", "7.5", "7.6", "8.2", "8.3", "8.4"] },
    { "id": 5, "tasks": ["7.7"] },
    { "id": 6, "tasks": ["13"] },
    { "id": 7, "tasks": ["14.1", "14.2", "15.1", "16.1", "17.1", "18.1", "19.1"] },
    { "id": 8, "tasks": ["14.3", "15.2", "17.2", "21.1"] },
    { "id": 9, "tasks": ["20.1", "21.2"] },
    { "id": 10, "tasks": ["21.3"] },
    { "id": 11, "tasks": ["21.4"] },
    { "id": 12, "tasks": ["21.5"] },
    { "id": 13, "tasks": ["22"] },
    { "id": 14, "tasks": ["23.1", "24", "25"] },
    { "id": 15, "tasks": ["23.2"] },
    { "id": 16, "tasks": ["26.1", "26.2"] }
  ]
}
```
