# Design Document

## Overview

CryptTerm 1984 v2 adds three features to the existing React + TypeScript + Vite terminal shell without introducing new runtime dependencies, without changing the visual identity, and without breaking any of the 75 existing unit tests:

1. **Note-to-Flashcard Compiler** — a deterministic pure parser (`::` term lines, `Q:`/`A:` blocks, `## ` headings) that turns a Note body into deduplicated Flashcards inside a Deck, triggered by `compile <note>` or `[C] Compile`, reporting a CRYPT-CC log.
2. **SM-2 Spaced Repetition + ASCII Dashboard** — optional SM-2 fields on `Flashcard`, a pure scheduling function, a "Due Today" quiz scope, and a text-only analytics dashboard reachable via `stats` / `[F6] Stats`.
3. **Power-user shell** — argument-aware command parsing (`compile`, `cat`, `grep`), `ls`/`cat`/`grep`, persisted command history with Up/Down recall, and Tab completion.

All new logic lives in pure, dependency-free TypeScript modules under `src/utils/` and `src/data/`, exercised by `vitest` + `fast-check` (both already installed). Components under `src/components/` are updated only to wire these utilities to the UI; no new component introduces HTML injection, canvas, or non-monospace text.

The guiding constraint throughout is **non-breakage**: `buildRouter`'s signature, `OutputLine`'s required fields, `JsonBackup.version`, and the ten v1 commands/five v1 buttons keep their exact v1 behavior. Every new capability is purely additive.

## Architecture

```mermaid
graph TD
    subgraph Components
        App[App.tsx]
        Terminal[Terminal.tsx]
        TopBar[TopBar.tsx]
        CommandInput[CommandInput.tsx]
        OutputPane[OutputPane.tsx]
        NotesModule[NotesModule.tsx]
        CardsModule[CardsModule.tsx]
        StatsModule[StatsModule.tsx - new]
    end

    subgraph "src/utils - pure logic"
        commandRouter[commandRouter.ts]
        argParser[commandArgs.ts - new]
        noteResolver[noteResolver.ts - new]
        compiler[compiler.ts - new]
        compileLog[compileLog.ts - new]
        sm2[sm2.ts - new]
        dueFilter[dueFilter.ts - new]
        dashboard[dashboard.ts - new]
        shellSearch[shellSearch.ts - new]
        shellList[shellList.ts - new]
        history[commandHistory.ts - new]
        autocomplete[autocomplete.ts - new]
        cardUtils[cardUtils.ts - extended]
        exportImport[exportImport.ts - extended]
        storage[storage.ts]
    end

    subgraph "src/data"
        types[types.ts - extended]
        commands[commands.ts - extended]
        defaultContent[defaultContent.ts - extended]
    end

    App --> commandRouter
    App --> argParser
    App --> noteResolver
    App --> compiler
    App --> compileLog
    App --> history
    App --> exportImport
    CommandInput --> history
    CommandInput --> autocomplete
    NotesModule --> compiler
    NotesModule --> noteResolver
    CardsModule --> sm2
    CardsModule --> dueFilter
    StatsModule --> dashboard
    OutputPane --> types
    Terminal --> StatsModule
    Terminal --> TopBar
    cardUtils --> sm2
    exportImport --> types
    App -. reads/writes .-> storage
```

### New module list

| File | Kind | Purpose |
|---|---|---|
| `src/utils/commandArgs.ts` | pure util | Splits a `Command_Line` into `Command_Name` + `Command_Args` on the first whitespace run (Req 3). |
| `src/utils/noteResolver.ts` | pure util | Resolves a `Note_Reference` to a Note, ambiguity, or not-found result (Req 4). |
| `src/utils/compiler.ts` | pure util | Parses a Note body into `Card_Candidate[]` + warnings (Req 5). |
| `src/utils/compileLog.ts` | pure util | Formats the CRYPT-CC summary string and applies dedupe/deck-placement given existing cards (Req 6, 7). |
| `src/utils/sm2.ts` | pure util | SM-2 scheduling function + SM2 field defaults helper (Req 2.1, 9). |
| `src/utils/dueFilter.ts` | pure util | `Due Today` filter over a card list and `today` (Req 10). |
| `src/utils/dashboard.ts` | pure util | Builds the ASCII dashboard model/text from sessions, flashcards, today (Req 11). |
| `src/utils/shellSearch.ts` | pure util | `grep` literal substring search + segment splitting for highlighting (Req 13). |
| `src/utils/shellList.ts` | pure util | `ls`/`cat` formatting helpers (Req 12). |
| `src/utils/commandHistory.ts` | pure util | History append/navigation reducer + ring persistence helpers (Req 14). |
| `src/utils/autocomplete.ts` | pure util | Tab-completion prefix logic (Req 15). |
| `src/components/StatsModule.tsx` | component | Renders the ASCII dashboard; reachable by `stats` / `[F6] Stats`. |
| `src/data/types.ts` (extended) | types | Optional SM2 fields on `Flashcard`; optional `segments` on `OutputLine`; `'stats'` added to `ActiveModule`; `ct84_history` storage key. |
| `src/data/commands.ts` (extended) | data | Adds `compile`, `stats`, `ls`, `cat`, `grep` entries with argument placeholders. |
| `src/data/defaultContent.ts` (extended) | data | Adds one new compilable starter Note (new id), existing starter data untouched. |

`cardUtils.ts` and `exportImport.ts` are extended in place (no new files) since they already own Flashcard/backup logic.

## Components and Interfaces

### `commandArgs.ts`

```ts
export interface ParsedCommand {
  name: string;   // Command_Name, lowercased
  args: string;   // Command_Args, original case, trimmed, '' when absent
}

/** Splits on the first whitespace run. Pure, no side effects. */
export function parseCommandLine(input: string): ParsedCommand;
```

`parseCommandLine` trims the input first (producing the `Command_Line`), then finds the first whitespace run via `/\s+/`. Everything before is lowercased into `name`; everything after is trimmed and returned verbatim (case preserved) as `args`. When there is no whitespace, `args` is `''`.

### Backward-compatible dispatch in `App.tsx`

`buildRouter`'s `CommandRegistry` stays `Record<string, () => void>` and its lookup stays a whole-string, trim+lowercase match — **unchanged**. This preserves Req 3.5 (`buildRouter` keeps its v1 call signature) and Req 3.2/3.3 (no-argument commands match the whole input; supplying args to a v1 no-arg command is unrecognized, exactly as today, because `"theme foo"` lowercases to `"theme foo"` which is not a registry key).

`App.tsx`'s `handleCommand` is restructured as a two-stage dispatch that runs **before** falling back to `router()`:

```ts
const ARG_COMMANDS = new Set(['compile', 'cat', 'grep']);

function handleCommand(input: string) {
  echo(input);
  const { name, args } = parseCommandLine(input);

  if (ARG_COMMANDS.has(name)) {
    dispatchArgCommand(name, args);   // new v2 handlers, see below
    playBeepIfEnabled();
    return;
  }

  const result = router(input);      // unchanged v1 path, handles the other 10 commands incl. args-rejection
  if (!result.matched) {
    appendError(result.errorMessage);
  }
  playBeepIfEnabled();
}
```

`dispatchArgCommand` performs its own usage/empty-args validation (Req 3.6, 3.7) and calls the v2 pure utilities (`noteResolver`, `compiler`, `shellSearch`). Because `ARG_COMMANDS` is checked by `name` (already lowercased by `parseCommandLine`), matching is case-insensitive (Req 3.8) independent of `buildRouter`'s own case handling. `ls` and `stats` (no arguments) are added as ordinary zero-arg entries directly in the `CommandRegistry` passed to `buildRouter`, so they reuse the existing v1 matching path unchanged — this also means `ls foo` or `stats foo` correctly falls through to "unrecognized command" per Req 3.3, since the router does a whole-string match.

This gives one cheap, explicit seam (`ARG_COMMANDS`) rather than modifying `buildRouter`'s matching algorithm, which keeps every existing router unit test valid.

### `noteResolver.ts`

```ts
export type ResolveResult =
  | { kind: 'found'; note: Note }
  | { kind: 'ambiguous'; candidates: { title: string; idPrefix: string }[] }
  | { kind: 'not-found'; reference: string };

export function resolveNote(notes: Note[], reference: string): ResolveResult;
```

Stage order per Req 4.1: (1) exact `id` match, (2) case-insensitive exact trimmed-title match, (3) case-insensitive prefix trimmed-title match. The first stage yielding ≥1 match decides the outcome; >1 match at that stage returns `ambiguous` with `idPrefix` = first 8 characters of each candidate's id. No match at any stage returns `not-found`. Pure function, no mutation, so repeated calls with the same arguments are identical (Req 4.5).

### `compiler.ts`

```ts
export interface CardCandidate { front: string; back: string; format: '::' | 'qa' | 'heading'; line: number; }
export interface CompileWarning { line: number; reason: string; }
export interface CompileResult {
  candidates: CardCandidate[];
  counts: { term: number; qa: number; heading: number };
  warnings: CompileWarning[];
}

export function compileNoteBody(body: string): CompileResult;
```

Grammar (see "Compiler Grammar" below for the full algorithm). Pure function: no imports from `storage.ts`, no `Date.now()`, no randomness (Req 5.14).

### `compileLog.ts`

```ts
export interface ApplyCompileResult {
  deckId: string;
  deckName: string;
  createdCards: Flashcard[];   // in candidate emission order
  duplicateCount: number;
}

export function applyCompile(
  noteTitle: string,
  candidates: CardCandidate[],
  existingDecks: Deck[],
  existingCards: Flashcard[],
): ApplyCompileResult;

export function formatCryptCcLog(
  deckName: string,
  counts: CompileResult['counts'],
  createdCount: number,
  duplicateCount: number,
  warnings: CompileWarning[],
): string[];  // one string per output line
```

`applyCompile` is pure — it takes the current decks/cards and returns the *new* deck (if needed) and *new* cards; `App.tsx`/`NotesModule.tsx` are responsible for writing them via `cardUtils`/`storage`. This keeps the dedupe and deck-naming logic unit-testable without touching `localStorage`.

### `sm2.ts`

```ts
export interface Sm2Fields {
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewDate?: string; // YYYY-MM-DD
}

export const DEFAULT_SM2_FIELDS: Sm2Fields = { interval: 0, easeFactor: 2.5, repetitions: 0 };

/** Fills in default SM2 fields for a card that lacks them; does not mutate input. */
export function withSm2Defaults(card: Flashcard): Flashcard & Sm2Fields;

/** Pure SM-2 step. `today` is injectable (YYYY-MM-DD, local). */
export function applySm2(card: Flashcard, rating: number, today: string): Flashcard;
```

### `dueFilter.ts`

```ts
export function isDue(card: Flashcard, today: string): boolean;
export function isOverdue(card: Flashcard, today: string): boolean;
export function filterDueCards(cards: Flashcard[], today: string): Flashcard[];
```

### `dashboard.ts`

```ts
export interface DashboardModel {
  focusBars: { date: string; minutes: number; filled: number }[]; // 7 entries, oldest first
  masteryBars: { level: 0|1|2|3|4|5; count: number; filled: number }[];
  dueToday: number;
  overdue: number;
  totalCards: number;
  hasFocusData: boolean;
  hasCards: boolean;
}

export function buildDashboard(sessions: SessionRecord[], cards: Flashcard[], today: string): DashboardModel;
export function renderDashboard(model: DashboardModel): string[]; // text lines, used by StatsModule
```

### `shellSearch.ts`

```ts
export interface TextSegment { text: string; highlight: boolean; }
export interface SearchHit { source: string; segments: TextSegment[]; kind: 'note' | 'flashcard'; }

export function splitSegments(text: string, query: string): TextSegment[];
export function grepSearch(notes: Note[], flashcards: Flashcard[], decksById: Map<string, Deck>, query: string): SearchHit[];
```

`splitSegments` scans `text` left to right doing case-insensitive literal substring matches (never regex) and returns alternating plain/match segments that, concatenated, reproduce `text` exactly.

### `shellList.ts`

```ts
export function formatLs(notes: Note[], decks: Deck[], flashcards: Flashcard[]): string[];
export function formatCat(note: Note): string[];
```

### `commandHistory.ts`

```ts
export interface HistoryState { position: number | null; draft: string; }

export function appendHistory(history: string[], entry: string): string[]; // dedupe-adjacent, cap 50
export function navigateHistory(
  history: string[],
  state: HistoryState,
  currentText: string,
  direction: 'up' | 'down',
): { text: string; state: HistoryState };
export function loadHistory(): string[];  // reads ct84_history, falls back to []
export function saveHistory(history: string[]): void;
```

### `autocomplete.ts`

```ts
export interface CompletionResult { text: string; candidates: string[]; }
export function completeCommand(text: string, commandNames: string[]): CompletionResult;
```

## Data Models

### `Flashcard` (extended, all new fields optional)

```ts
export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  masteryLevel: number;      // 0–5, unchanged
  interval?: number;         // days, >= 0
  easeFactor?: number;       // >= 1.3
  repetitions?: number;      // >= 0
  nextReviewDate?: string;   // YYYY-MM-DD, local date
}
```

Existing v1 cards (no SM2 fields) continue to satisfy this type unchanged — the fields are optional, so `STARTER_FLASHCARDS` and every existing fixture in `cardUtils.test.ts` still type-checks with zero edits. `withSm2Defaults` is the single place that materializes `{interval:0, easeFactor:2.5, repetitions:0}` for a card missing them; it is called at read time (by `sm2.ts`, `dueFilter.ts`, `dashboard.ts`), never by a background migration, so a stored card without SM2 fields is **not rewritten** until the user rates it (Req 2.1). `updateMasteryLevel`'s sibling, a new `rateFlashcard(id, rating, today)` in `cardUtils.ts`, writes `masteryLevel` and the four SM2 fields together in one `writeJson` call (Req 9.7).

### `OutputLine` (extended, new field optional)

```ts
export interface OutputLine {
  id: string;
  text: string;
  isError?: boolean;
  segments?: TextSegment[];   // optional; when present, OutputPane renders segments instead of text
}
```

Every existing call site constructs `{ id, text, isError }` and keeps compiling and rendering identically, since `segments` is optional and `OutputPane` falls back to plain `text` when it is absent (Req 13.12).

### `ActiveModule` (extended)

```ts
export type ActiveModule = 'terminal' | 'notes' | 'focus' | 'cards' | 'theme' | 'sound' | 'stats';
```

### `JsonBackup` / `validateBackup`

`JsonBackup.version` **stays `1`**. The v2 additions (`interval`, `easeFactor`, `repetitions`, `nextReviewDate` on flashcards) are additive optional fields on an existing array entry, and command history is deliberately excluded from the backup schema (see below) — so the backup's *shape* has not changed in a way that requires a new version discriminator. Bumping to `version: 2` would force `validateBackup` to reject every existing v1 backup outright, which Req 2.3 forbids; keeping `version: 1` and validating fields structurally (presence-independent) is what makes both v1 and v2 backups valid under one schema.

`validateBackup` is extended only to *tolerate* the new optional fields, never to *require* them:

```ts
function isValidSm2Field(card: Record<string, unknown>): boolean {
  const { interval, easeFactor, repetitions, nextReviewDate } = card;
  if (interval !== undefined && !(typeof interval === 'number' && interval >= 0)) return false;
  if (easeFactor !== undefined && !(typeof easeFactor === 'number' && easeFactor >= 1.3)) return false;
  if (repetitions !== undefined && !(typeof repetitions === 'number' && repetitions >= 0)) return false;
  if (nextReviewDate !== undefined && !(typeof nextReviewDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(nextReviewDate))) return false;
  return true;
}
```

This check is added to the existing per-card loop in `validateBackup` right after the existing `masteryLevel` check. A v1 backup (no SM2 fields on any card) passes every `!== undefined` guard trivially — Req 2.3. A v2 backup with valid fields passes — Req 2.4. A backup with an out-of-range or wrong-typed SM2 field is rejected and `importFromJson` already rejects before any `saveAllData` call, so existing storage is left untouched — Req 2.5.

### Command history storage

`STORAGE_KEYS.history = 'ct84_history'` is added to `types.ts`. `commandHistory.ts` owns reads/writes to this key directly (via `readJson`/`writeJson`), independent of `loadAllData`/`saveAllData`. Because `loadAllData` (used by `export`) and `saveAllData` (used by `import`) are never touched to include `STORAGE_KEYS.history`, the exported `JsonBackup` JSON schema is unchanged by history (Req 14.14) — this is a straightforward omission rather than an explicit exclusion step.

## Output rendering for grep highlighting

`OutputPane.tsx` is extended, not replaced:

```tsx
{lines.map((line) => (
  <div key={line.id} className={`output-line${line.isError ? ' output-line--error' : ''}`}>
    {line.isError && <span className="output-line__error-prefix">[ERROR] </span>}
    {line.segments
      ? line.segments.map((seg, i) =>
          seg.highlight
            ? <span key={i} className="output-line__highlight">{seg.text}</span>
            : <span key={i}>{seg.text}</span>)
      : line.text}
  </div>
))}
```

Every segment is rendered as a React text child inside a `<span>`; no `dangerouslySetInnerHTML`, no HTML string ever constructed (Req 13.6, 13.7). `.output-line__highlight` inverts foreground/background using the existing `--theme-color` CSS variable already set on `.terminal`:

```css
.output-line__highlight {
  background-color: var(--theme-color);
  color: #070b07;
}
```

`grepSearch` builds `OutputLine`s with `segments` set; every other command (`ls`, `cat`, `help`, etc.) continues to build plain `{ text }` lines, so `line.text` stays authoritative wherever `segments` is absent.

## CommandInput changes (history + Tab completion)

`CommandInput.tsx` keeps its existing DOM structure and the v1 cursor/width fix untouched: `style={{ width: `${value.length}ch` }}`, no border/outline, transparent caret color (already in `index.css`/component CSS, unaffected by this change). Internally it adds:

```ts
const [historyState, setHistoryState] = useState<HistoryState>({ position: null, draft: '' });
const historyRef = useRef<string[]>(loadHistory());

function handleKeyDown(e) {
  if (e.key === 'Enter') { /* unchanged submit, then: */
    historyRef.current = appendHistory(historyRef.current, trimmed);
    saveHistory(historyRef.current);
    setHistoryState({ position: null, draft: '' });
    return;
  }
  if (e.key === 'ArrowUp') {
    const { text, state } = navigateHistory(historyRef.current, historyState, value, 'up');
    setValue(text); setHistoryState(state);
    return;
  }
  if (e.key === 'ArrowDown') {
    const { text, state } = navigateHistory(historyRef.current, historyState, value, 'down');
    setValue(text); setHistoryState(state);
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    const { text, candidates } = completeCommand(value, COMMAND_LIST.map(c => c.name));
    setValue(text);
    if (candidates.length > 1) onShowCandidates(candidates); // prints one output line via onSubmit-adjacent callback
    return;
  }
}
```

All branching logic (what the new text/position should be) lives in the pure `commandHistory.ts`/`autocomplete.ts` functions; `CommandInput.tsx` only wires key events to them and never duplicates the decision logic, keeping the component a thin, easily-testable shell wrapper. `onShowCandidates` is a new optional prop that appends a single `OutputLine` to the Terminal's output (Req 15.4), implemented by having `Terminal.tsx` pass a callback through from `App.tsx`'s `setLines`.

## Compiler Grammar

The compiler scans the Note body line by line, tracking a "current heading" region:

1. Split on `\r\n` or `\n` uniformly (normalize `\r\n` → `\n` first, so both produce identical output — Req 5.12).
2. Walk lines top to bottom with a 1-based line number and a `pendingQ: {front: string, line: number} | null` state, plus a `headingActive: boolean` flag.
3. **Heading_Block**: a line matching `/^## (.+)/` starts a heading. Its body is every subsequent line up to (not including) the next `## ` line or end-of-body, trimmed and joined with `\n`. If the trimmed body is empty, skip the heading and warn with its line number (Req 5.9); otherwise emit a `heading` candidate (front = trimmed heading text, back = trimmed body) and mark all consumed body lines as "inside this heading" so they are never independently scanned as Term_Lines or QA_Blocks (Req 5.8).
4. Outside any Heading_Block:
   - A line containing `::` is a **Term_Line** candidate if trimmed text exists on both sides of the first `::`; emit `{front, back}` immediately (Req 5.2). If either side is empty after trimming, skip and warn with the line number (Req 5.10).
   - A line matching `/^Q:(.+)/` sets `pendingQ = {front: trimmed text, line}`. If a `pendingQ` was already set and unconsumed when a new `Q:` line arrives, the old one is skipped with a warning before being replaced (Req 5.5).
   - A line matching `/^A:(.+)/` with `pendingQ` set consumes it: the back is `A:`'s trailing text plus every following line (outside headings) joined by `\n`, trimmed, stopping before a blank line, a new `Q:` line, a `## ` line, or body end (Req 5.4); emits the `qa` candidate and clears `pendingQ`. An `A:` line with no pending `Q:` is skipped with a warning (Req 5.6).
   - Any other line is ignorable text (Req 5.11).
5. Candidates are emitted in order of first appearance (Req 5.1); counts are tallied per format for the CRYPT-CC log (Req 7.3).

Because the function only reads its `body: string` argument and returns new objects, calling it twice with the same string always yields identical `candidates`/`counts`/`warnings` (Req 5.13), and it never touches `localStorage` (Req 5.14).

**Dedupe identity**: `normalizeFront(text) = text.trim().replace(/\s+/g, ' ').toLowerCase()`. In `applyCompile`, a candidate is a duplicate if its `normalizeFront(front)` equals the normalized front of (a) any existing Flashcard already in the target deck, or (b) any earlier candidate accepted *within the same compile run* (Req 6.10).

**Deck naming**: the target deck name is the resolved Note's **trimmed** title (Req 6.6). `applyCompile` looks for an existing deck whose trimmed name matches case-insensitively; if found, new cards are appended there (Req 6.7); otherwise, a deck is created **only if** at least one new (non-duplicate) card will be added (Req 6.8, 6.13).

### CRYPT-CC log example

For a note titled `Networking Basics` compiled with 5 term-lines, 2 QA blocks, 1 heading, 1 warning (orphan `A:` at line 14), 1 duplicate:

```
=== CRYPT-CC v1.0 ===
DECK: Networking Basics
SCAN  :: 5   Q/A 2   ## 1
CREATED 7   DUPLICATE 1
WARN line 14: orphan A: with no preceding Q:
=== END CRYPT-CC ===
```

`formatCryptCcLog` returns this as an array of `OutputLine`-ready strings; the Terminal prepends/appends them verbatim to `lines` (Req 7.1, 7.2, 7.5). If `resolveNote` returns `ambiguous` or `not-found`, the Terminal prints only the resolver's error line as an error-styled `OutputLine` and never calls `applyCompile`/`formatCryptCcLog` (Req 7.6).

## SM-2 Algorithm

Given `card`, integer `rating` (clamped: `Math.round(Math.min(5, Math.max(0, rating)))`, satisfying Req 9.10), and `today` (`YYYY-MM-DD` local, injected):

1. `quality = clampedRating` (Req 9.2 — no separate conversion table; ratings 0–5 map 1:1 to SM-2 quality 0–5).
2. Prior fields default via `withSm2Defaults` (`interval=0, easeFactor=2.5, repetitions=0`) when absent.
3. **Repetitions/interval**:
   - If `quality >= 3`: `repetitions' = repetitions + 1`; `interval' = 1` if `repetitions' === 1`, `6` if `repetitions' === 2`, else `round(interval * easeFactor)`.
   - Else (`quality < 3`): `repetitions' = 0`, `interval' = 1`.
4. **Ease factor** (always recomputed, regardless of branch):
   `easeFactor' = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))`, then `easeFactor' = max(1.3, easeFactor')`.
5. **Next review date**: `nextReviewDate' = addDays(today, interval')`, computed by local-date arithmetic (parse `today` as a local `Date` at midnight, add `interval'` days, format back to `YYYY-MM-DD`) — no UTC/timezone drift across DST boundaries beyond what `Date`'s local-day arithmetic already guarantees.
6. The function returns a new `Flashcard` object; `cardUtils.rateFlashcard` separately sets `masteryLevel = quality` (same clamp as `clampMastery`) and persists both in one `writeJson` call (Req 9.7).

This guarantees, for every input, `easeFactor' >= 1.3`, `interval' >= 1`, `repetitions' >= 0` (Req 9.9), satisfied structurally by the `max(1.3, ...)` floor and the fact that both interval branches produce values `>= 1`.

### Due Today filter wiring in `CardsModule.tsx`

`CardsModule` gains a scope selector next to the existing `[Quiz]` button inside deck detail view: `[Due Today]` (per-deck) and, in the deck-list view, `[Due Today (All)]`. Both call `filterDueCards(cards, todayLocalDateString())` — `cards` scoped to the deck or to all decks respectively — then `shuffleCards(...)` on the result (reusing the existing shuffle), and enter the existing `quiz` view unchanged. If the filtered scope is empty, `CardsModule` shows a "No cards are due today." message and does not change `view` (Req 10.6). The existing full-deck `[Quiz]` button is untouched and still includes every card (Req 10.8).

## ASCII Dashboard Layout

`renderDashboard` produces lines like:

```
[ STATS DASHBOARD ]

FOCUS ACTIVITY (last 7 days)
2024-11-20  ##..................  5m
2024-11-21  ....................  0m
2024-11-22  ####################  100m
2024-11-23  ##########..........  50m
2024-11-24  ...#................  7m
2024-11-25  ........................  0m
2024-11-26  ##..................  10m

MASTERY LEVELS
L0  ########............  12
L1  ####................  6
L2  ##..................  3
L3  ..................... 0
L4  ##..................  3
L5  ####################  28

DUE CARDS
Due today:  14
Overdue:    3
Total:      52
```

(Bar width is fixed at 20 cells regardless of label width, correcting the stray extra `.` in a hand-typed example above — the implementation always emits exactly 20 characters per bar, per Req 11.4.)

**Scaling rule** (Req 11.7, 11.8): within a section, `maxValue` = the largest raw value among that section's bars. `filled = round(value / maxValue * 20)` when `maxValue > 0`; every bar in the section renders `0` filled cells when `maxValue === 0` for *every* bar in that section (e.g., no focus minutes any day). A non-zero `value` always renders at least 1 filled cell even if rounding would give 0 (clamped: `filled = max(1, round(...))` whenever `value > 0`).

**Empty states**: if `sessions` is `[]`, the focus section becomes the single line `NO FOCUS SESSIONS RECORDED` (Req 11.11). If `flashcards` is `[]`, the mastery section becomes `NO CARDS IN ANY DECK` and the due-card section shows `0`/`0`/`0` (Req 11.12).

`buildDashboard` is a pure function of `(sessions, flashcards, today)`; `StatsModule.tsx` calls it with `sessions`/`flashcards` freshly read from storage and `today = todayLocalDateString()` derived from the system clock at render time (Req 11.14), then passes the model to `renderDashboard` for display. Repeated calls with the same arguments return identical output (Req 11.15), and `sum(masteryBars[].count) === flashcards.length` always holds (Req 11.16) because every flashcard's `masteryLevel` is clamped into exactly one of the 6 buckets.

## Starter Data Update

`defaultContent.ts` adds one new `Note` constant, e.g. `STARTER_NOTE_COMPILABLE` with a **new** UUID (not reusing or mutating the two existing ids), whose body mixes at least 3 of `::`, `Q:`/`A:`, and `## ` lines so it compiles to ≥3 candidates and 0 warnings (Req 8.1). `STARTER_NOTES` becomes `[...existing two, STARTER_NOTE_COMPILABLE]` — the existing two entries are copied verbatim, unchanged id/title/body (Req 8.2, 8.3). `starterData.ts`'s `initStarterData()` keeps its existing early-return on `ct84_initialized` (Req 8.4) — the new note is simply part of what gets seeded on a *fresh* install. No Deck or Flashcard is pre-created for this note; the first time a user runs `compile <note>` (or clicks `[C] Compile`) against it, `applyCompile` creates a Deck named after the note's title (Req 8.5), demonstrating the compiler end-to-end for new users.

## Top Bar: `[F6] Stats`

**Decision: extend `ActiveModule` with `'stats'` and add a dedicated `StatsModule` component, rendered the same way `ThemeModule`/`SoundModule` are** — rather than printing the dashboard as `OutputLine`s into the Terminal's scrolling output.

Justification:
- The dashboard needs a close control (Req 11.17) and the existing module pattern (`onClose` prop, `terminal__body` wrapper) already provides exactly that, consistent with every other module.
- Printing lines on each `stats` invocation would otherwise accumulate dozens of stale dashboard snapshots in the scroll history every time the user re-runs `stats`, degrading the terminal's own purpose as a command log — a dedicated transient view avoids that pollution.
- `Terminal.tsx` already branches on `activeModule` with an `if/else if` chain per module; adding `stats` is a one-line addition symmetric with `theme`/`sound`/`notes`/`focus`/`cards`.
- Dual input is preserved identically to existing modules: `TopBar.tsx`'s `BUTTONS` array gains `{ label: '[F6] Stats', module: 'stats' }` after `[F5] Sound` (Req 11.2), and `App.tsx`'s `CommandRegistry` gains `stats: () => setActiveModule('stats')`, matched by the unchanged `buildRouter` whole-string path (Req 16.1).

## Steering File Update Plan (deliverable description only — not performed in this document)

When v2 implementation begins, `.kiro/steering/cryptterm-standards.md`'s "Controls — Dual-Input Requirement" table gains three rows, inserted after `Sound` to keep the five v1 button rows first:

| Feature   | Typed command     | Top button        |
|-----------|-------------------|--------------------|
| Stats     | `stats`           | `[F6] Stats`       |
| Compile   | `compile <note>`  | `[C] Compile` (inside Notes_Module) |
| List      | `ls`              | *(command only)*   |
| Read      | `cat <title>`     | *(command only)*   |
| Search    | `grep <query>`    | *(command only)*   |

The ten existing v1 rows, every other section (Identity, Stack, Design, Repository Rules), and the file's front-matter are left byte-for-byte unchanged (Req 16.8). This edit is implementation work for the tasks phase, not performed as part of this design document.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: SM2 defaults for legacy cards

For any Flashcard lacking one or more SM2 fields, `withSm2Defaults` SHALL return a card with `interval = 0`, `easeFactor = 2.5`, `repetitions = 0`, and no `nextReviewDate`, while leaving `id`, `deckId`, `front`, `back`, and `masteryLevel` unchanged, and SHALL NOT write to storage.

**Validates: Requirements 2.1**

### Property 2: validateBackup accepts v1 and valid v2 backups, rejects malformed SM2 fields

For any backup object with `version: 1` and flashcards whose SM2 fields are either entirely absent or each within their valid type/range, `validateBackup` SHALL return `true`; for any otherwise-valid such backup where at least one flashcard has an SM2 field of the wrong type or out of range, `validateBackup` SHALL return `false`.

**Validates: Requirements 2.3, 2.4, 2.5**

### Property 3: masteryLevel stays a clamped integer

For any number, `clampMastery` SHALL return an integer in the range 0 to 5 inclusive.

**Validates: Requirements 2.6**

### Property 4: Backup export/import round trip

For any valid `JsonBackup` object, including one with SM2 fields populated, exporting then importing SHALL produce state equivalent to the state before export.

**Validates: Requirements 2.10**

### Property 5: Command line splitting is first-whitespace-run based

For any Command_Line, `parseCommandLine` SHALL return a `name` equal to the lowercased text before the first whitespace run and an `args` equal to the trimmed, case-preserved text after that whitespace run, or an empty `args` when no whitespace run exists.

**Validates: Requirements 3.1, 3.4, 3.8**

### Property 6: No-argument commands reject extra arguments

For any v1 no-argument Command_Name and any non-empty Command_Args appended to it, `buildRouter`'s route function SHALL report the input as unmatched, identically to v1.

**Validates: Requirements 3.2, 3.3**

### Property 7: Note resolution stage precedence and determinism

For any list of Notes and any Note_Reference, `resolveNote` SHALL return a `found` result only when exactly one Note matches at the first stage (id, then exact title, then prefix title) that yields any match, an `ambiguous` result listing every candidate at that stage when more than one matches, and a `not-found` result when no stage matches; calling `resolveNote` repeatedly with the same arguments SHALL always return an equal result.

**Validates: Requirements 4.1, 4.2, 4.3, 4.5**

### Property 8: Compiler determinism and line-ending equivalence

For any Note body, `compileNoteBody` SHALL return identical candidates, counts, and warnings on repeated calls with the same input, and replacing every `\n` in the body with `\r\n` SHALL NOT change the result.

**Validates: Requirements 5.12, 5.13, 5.14**

### Property 9: Term_Line and Heading_Block extraction correctness

For any line outside a Heading_Block containing `::` with non-empty trimmed text on both sides, `compileNoteBody` SHALL emit a Card_Candidate whose front and back equal that trimmed text; for any line starting with `## ` followed by non-empty text, `compileNoteBody` SHALL emit a heading Card_Candidate and SHALL exclude every line of that heading's body from being independently scanned as a Term_Line or QA_Block.

**Validates: Requirements 5.2, 5.7, 5.8**

### Property 10: Malformed lines produce warnings, not candidates

For any line containing `::` with an empty trimmed side, and for any `Q:` line without an immediately following `A:` line, and for any `A:` line without a preceding consumed `Q:` line, `compileNoteBody` SHALL skip the line and SHALL record a warning containing that line's number, and SHALL NOT emit a Card_Candidate for it.

**Validates: Requirements 5.5, 5.6, 5.10**

### Property 11: Compile is idempotent and duplicate-free

For any Note body, applying `applyCompile` twice in sequence against the same starting Decks/Flashcards SHALL leave the stored Flashcards after the second application equal to the stored Flashcards after the first application, and within a single application, no two created Flashcards SHALL share a Normalized_Front with each other or with a pre-existing Flashcard in the target Deck.

**Validates: Requirements 6.10, 6.12, 6.14**

### Property 12: Deck reuse is case-insensitive and creation is conditional

For any resolved Note title and any list of existing Decks, `applyCompile` SHALL add new cards to an existing Deck whose trimmed name matches the title case-insensitively when one exists, and SHALL create a new Deck only when no such Deck exists and at least one new (non-duplicate) card is produced.

**Validates: Requirements 6.7, 6.8, 6.13**

### Property 13: Created-plus-duplicate count invariant

For any compile result, the number of created Flashcards plus the number of duplicates skipped SHALL equal the total number of Card_Candidates.

**Validates: Requirements 7.3, 7.4, 7.8**

### Property 14: SM-2 invariants hold for all cards and ratings

For any Flashcard (with or without prior SM2 fields) and any integer or non-integer Rating (in or out of the 0–5 range), `applySm2` SHALL return a card with `easeFactor >= 1.3`, `interval >= 1`, and `repetitions >= 0`.

**Validates: Requirements 9.9, 9.10**

### Property 15: SM-2 branch behavior matches quality

For any Flashcard and any clamped Quality, `applySm2` SHALL set `repetitions` to the prior value plus 1 and `interval` to 1, 6, or `round(previous interval × prior easeFactor)` (depending on the new repetitions count) when Quality is 3 or greater, and SHALL set `repetitions` to 0 and `interval` to 1 when Quality is below 3; in both cases `nextReviewDate` SHALL equal Today plus the new `interval` days.

**Validates: Requirements 9.3, 9.4, 9.6**

### Property 16: Due filter correctness

For any Flashcard list and any Today, `filterDueCards` SHALL include exactly the cards with no `nextReviewDate` or with `nextReviewDate` on or before Today, and SHALL exclude every card whose `nextReviewDate` is after Today.

**Validates: Requirements 10.3, 10.4, 10.5**

### Property 17: Dashboard bar scaling bounds and zero-value floor

For any section of values and any maximum, `buildDashboard`'s scaling SHALL produce a filled-cell count between 0 and 20 inclusive for every bar, SHALL produce 0 for every bar when the section's maximum is 0, and SHALL produce at least 1 for any bar whose raw value is greater than 0.

**Validates: Requirements 11.7, 11.8**

### Property 18: Dashboard determinism and mastery-count invariant

For any Session_Records, Flashcards, and Today, `buildDashboard` SHALL return identical output on repeated calls with the same arguments, and the sum of the mastery section's counts SHALL equal the total Flashcard count.

**Validates: Requirements 11.15, 11.16**

### Property 19: Shell listing ordering

For any list of Notes, `formatLs` SHALL order the `NOTES` section by creation timestamp ascending; for any list of Decks, `formatLs` SHALL order the `DECKS` section by name ascending case-insensitively.

**Validates: Requirements 12.1, 12.2**

### Property 20: Grep segment round trip and match equality

For any text and any query, concatenating the segments returned by `splitSegments` SHALL reproduce the original text exactly; for any text and any non-empty query, every segment marked as a match SHALL equal the query when compared case-insensitively.

**Validates: Requirements 13.10, 13.11**

### Property 21: Grep result grouping and ordering

For any Notes and Flashcards containing matches for a query, `grepSearch` SHALL return all Note-derived hits before all Flashcard-derived hits, with each group in storage order.

**Validates: Requirements 13.4**

### Property 22: History append dedup and ring cap

For any history list and any submitted entry, `appendHistory` SHALL NOT add a duplicate entry when the entry equals the most recent existing entry, and the returned history SHALL never exceed 50 entries, discarding the oldest when the cap would otherwise be exceeded.

**Validates: Requirements 14.2, 14.10, 14.13**

### Property 23: History navigation round trip

For any non-empty history list and any Draft, pressing Up until the oldest entry is shown and then pressing Down the same number of times SHALL restore the original Draft.

**Validates: Requirements 14.3, 14.6, 14.7**

### Property 24: Malformed stored history falls back safely

For any value stored at `ct84_history` that is missing, unparsable, or not an array of strings, `loadHistory` SHALL return an empty array.

**Validates: Requirements 14.12**

### Property 25: Tab completion prefix rules and idempotence

For any registered Command_Names list and any input text containing no whitespace, `completeCommand` SHALL return only names that start with that text case-insensitively; when more than one matches, the returned text SHALL be the longest common prefix of the matches; completing a text that already equals a full registered Command_Name exactly SHALL return that name unchanged.

**Validates: Requirements 15.1, 15.3, 15.10**

## Error Handling

- **Argument commands with empty args**: `dispatchArgCommand` checks `args.trim().length === 0` for `compile`, `cat`, `grep` before calling any resolver and prints a single error `OutputLine` with the exact usage string (`compile <note>`, `cat <title>`, `grep <query>`), never touching storage (Req 3.6, 3.7).
- **Note resolution failures**: `resolveNote` returning `ambiguous` or `not-found` is translated by the Terminal into one error-styled `OutputLine` listing candidates (title + 8-char id prefix) or the original reference; no Deck/Flashcard write occurs (Req 4.4, 7.6, 12.5).
- **Compiler zero-candidate result**: if `compileNoteBody` returns an empty `candidates` array, `applyCompile` is not called, no Deck is created, and `formatCryptCcLog` still prints a warning line stating no cards were found (Req 6.13, 7.1).
- **Backup import validation failure**: unchanged from v1 — `importFromJson` rejects before `saveAllData` runs, so a malformed v2-shaped backup (e.g., `easeFactor: 0.5`) leaves existing `localStorage` state untouched (Req 2.5).
- **Corrupt/missing `ct84_history`**: `loadHistory` wraps its `readJson` call with an `Array.isArray` + `every(typeof x === 'string')` guard and returns `[]` on any failure, mirroring the existing `readJson` fallback pattern already used by `cardUtils`/`storage.ts` (Req 14.12).
- **Grep with no matches**: `grepSearch` returning `[]` causes the Terminal to print `grep: no matches for "<query>"` as a single plain line (Req 13.8).
- **Grep result overflow**: the Terminal (not `shellSearch.ts`) truncates the hit list to 50 and appends a final summary line stating the omitted count, keeping `shellSearch.ts` itself free of a hard limit so it stays simple and fully testable (Req 13.9).
- **Due Today with zero due cards**: `CardsModule` checks `filterDueCards(...).length === 0` before entering quiz view and shows an inline message instead (Req 10.6).
- **Tab completion with zero matches**: `completeCommand` returns `{ text: original, candidates: [] }`; `CommandInput` leaves the field untouched and prints nothing (Req 15.5).

## Testing Strategy

**Dual approach.** Unit tests (vitest) cover concrete examples, UI wiring, and edge/error conditions; property tests (`fast-check`, already a devDependency) cover the 25 universal properties above, each configured for a minimum of 100 runs and tagged with a comment in the form `// Feature: cryptterm-v2-upgrades, Property N: <text>` directly above the `fc.assert` call, so each test traces back to this document.

**Per-module plan:**

| Module | Unit tests | Property tests |
|---|---|---|
| `commandArgs.ts` | exact v1 passthrough examples (`"theme"`, `"theme foo"`) | Property 5, Property 6 |
| `noteResolver.ts` | ambiguous-id-prefix formatting example | Property 7 |
| `compiler.ts` | one example per grammar form (`::`, `Q:/A:`, `## `), the CRYPT-CC example from this doc | Property 8, 9, 10 |
| `compileLog.ts` (`applyCompile`/`formatCryptCcLog`) | deck-reuse example, zero-candidate example | Property 11, 12, 13 |
| `sm2.ts` | the worked SM-2 example from Req 9 (first-ever rating of 4) | Property 14, 15 |
| `dueFilter.ts` | boundary example: `nextReviewDate === today` | Property 16 |
| `dashboard.ts` | the worked dashboard example from this doc; both empty-state strings | Property 17, 18 |
| `shellList.ts` | `(none)` section example | Property 19 |
| `shellSearch.ts` | the 50-result-cap example (built in `App.tsx`/Terminal, unit-tested with a mocked 60-line corpus) | Property 20, 21 |
| `commandHistory.ts` | malformed-storage example | Property 22, 23, 24 |
| `autocomplete.ts` | zero-match and whitespace-text examples | Property 25 |
| `exportImport.ts` (extended `validateBackup`) | existing v1-fixture test (already present) plus one v2-fixture example | Property 2 |
| `cardUtils.ts` (extended) | `rateFlashcard` writes both masteryLevel and SM2 fields in one call | Property 1, 3 |
| `OutputPane.tsx` | snapshot/example test asserting no `dangerouslySetInnerHTML` usage and that highlighted text renders as separate `<span>` elements | — (UI rendering, not PBT) |
| `TopBar.tsx` / `StatsModule.tsx` / button wiring | example test: clicking `[F6] Stats` and typing `stats` both set `activeModule` to `'stats'` | — (UI wiring, not PBT) |

All new property tests use `fast-check`'s `fc.assert(fc.property(...), { numRuns: 100 })` (or higher), consistent with the "minimum 100 iterations" rule. Pure functions with no I/O (`compiler`, `sm2`, `dueFilter`, `dashboard`, `shellSearch`, `commandHistory`, `autocomplete`, `noteResolver`, `commandArgs`) need no mocks. Tests touching `localStorage` (`cardUtils`, `exportImport`, `commandHistory`'s `loadHistory`/`saveHistory`) reuse the existing Node workaround already present in `cardUtils.test.ts` — a hand-rolled in-memory `Storage` object installed via `vi.stubGlobal('localStorage', fakeStorage)` in a `beforeEach`, since Node 26's built-in `localStorage` stub is non-configurable and jsdom cannot override it.

**Non-regression guarantee**: the existing 75 tests (unchanged files) must continue to pass unmodified (Req 2.8, 17.8). This is achievable because every data-model change is an optional field addition, `buildRouter`'s matching algorithm and signature are untouched, and every new command is dispatched through a seam (`ARG_COMMANDS`) that sits in front of, not inside, the existing router.

**Commands**: on this machine, always invoke `npm.cmd run build` and `npx.cmd vitest --run` (not `npm`/`npx`), because PowerShell's execution policy blocks the `.ps1` shims (Req 18.1, 18.2).
