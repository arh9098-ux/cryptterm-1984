# Design Document: CryptTerm 1984

## Overview

CryptTerm 1984 is a single-page React + TypeScript application that emulates a 1980s phosphor CRT terminal as an offline-first study workstation. All state lives in `localStorage`; there is no server. The application bundles three study modules — Study Notes, Pomodoro Focus Timer, and Flashcard Trainer — reachable through typed commands or function-key buttons. Visual authenticity is achieved through pure CSS: monospace typography, a phosphor glow text-shadow, and an optional scanline overlay. Audio feedback is generated entirely by the Web Audio API.

### Key Design Decisions

- **CSS custom properties for theming.** A single `--theme-color` variable on `:root` drives every color reference — text, glow, borders, button highlights. Switching themes requires updating one variable; no class toggling or style injection.
- **Command router as a pure function map.** The router is a `Record<string, () => void>` lookup; adding a new command is one line. This keeps the router stateless and trivially testable.
- **Module as a discriminated-union enum.** The active module is `'terminal' | 'notes' | 'focus' | 'cards' | 'theme' | 'sound'`. React renders a single branch based on this value.
- **localStorage with namespaced keys.** All keys carry the prefix `ct84_` to avoid collisions. Reads and writes go through a typed `storage` utility that isolates the serialization boundary — one place to handle quota errors.
- **Web Audio tone generation.** Each sound effect is synthesized on demand from an `OscillatorNode` chain. No audio files are needed and the Audio_Context is created lazily on first user gesture to satisfy browser autoplay policy.
- **Starter data guarded by a sentinel key.** `ct84_initialized` in localStorage controls whether starter data is injected; this check is performed once at boot before any render.

---

## Architecture

```mermaid
graph TD
    subgraph Browser
        A[index.html / Vite entry] --> B[App.tsx]
        B --> C[BiosScreen.tsx]
        B --> D[Terminal.tsx]
        D --> E[TopBar.tsx]
        D --> F[OutputPane.tsx]
        D --> G[CommandInput.tsx]
        D --> H{ActiveModule}
        H --> I[NotesModule.tsx]
        H --> J[FocusModule.tsx]
        H --> K[CardsModule.tsx]
        H --> L[ThemeModule.tsx]
        H --> M[SoundModule.tsx]
    end

    subgraph Utils
        N[storage.ts]
        O[commandRouter.ts]
        P[audioEngine.ts]
        Q[exportImport.ts]
        R[starterData.ts]
    end

    subgraph Data
        S[types.ts]
        T[defaultContent.ts]
        U[commands.ts]
    end

    B --> N
    B --> R
    D --> O
    D --> P
    I --> N
    J --> N
    K --> N
    Q --> N
```

### Data Flow

1. `App.tsx` boots: reads `ct84_initialized` from storage; if absent, writes starter data and sets the sentinel. Reads persisted theme and scanlines state.
2. The BIOS_Screen plays (or is skipped). On completion, `App` transitions to `Terminal`.
3. `Terminal` renders `TopBar`, `OutputPane`, and `CommandInput`. `CommandInput` calls `commandRouter` on submit.
4. `commandRouter` resolves the command string to an action. Module-activation actions set `activeModule` state in `App` via a callback.
5. The active module renders in place of (or overlaying) `OutputPane`. All module mutations go through `storage.ts`.
6. `audioEngine.ts` holds a lazy `AudioContext` reference. Any component can call `playBeep()` or `playChime()` without managing the context lifecycle.

---

## Components and Interfaces

### `App.tsx`

Top-level component. Owns global state: `activeModule`, `theme`, `scanlines`, `audioEnabled`, `biosComplete`.

```typescript
interface AppState {
  biosComplete: boolean;
  activeModule: ActiveModule;
  theme: Theme;
  scanlines: boolean;
  audioEnabled: boolean;
}
```

Passes `setTheme`, `setScanlines`, `setAudioEnabled`, and `setActiveModule` down as props or via a lightweight context (`AppContext`).

### `BiosScreen.tsx`

Props: `onComplete: () => void`, `theme: Theme`, `audioEnabled: boolean`

Renders a sequence of POST diagnostic lines with a typewriter animation driven by `setInterval`. Listens for `keydown` and `click` to skip. On complete or skip, calls `onComplete`.

### `Terminal.tsx`

Props: `theme: Theme`, `scanlines: boolean`, `activeModule: ActiveModule`, `onCommand: (cmd: string) => void`

Renders `TopBar`, `OutputPane`, and `CommandInput`. When `activeModule` is not `'terminal'`, renders the appropriate module component instead of `OutputPane`.

### `TopBar.tsx`

Props: `onActivate: (module: ActiveModule) => void`, `theme: Theme`

Five buttons: `[F1] Notes`, `[F2] Focus`, `[F3] Cards`, `[F4] Theme`, `[F5] Sound`. Each calls `onActivate` with the matching module name.

### `OutputPane.tsx`

Props: `lines: OutputLine[]`

Renders the scrollable output history. Each `OutputLine` has a `text` string and an optional `isError: boolean` flag.

```typescript
interface OutputLine {
  id: string;
  text: string;
  isError?: boolean;
}
```

### `CommandInput.tsx`

Props: `onSubmit: (value: string) => void`, `theme: Theme`

Controlled input with a blinking cursor. Submits on Enter, clears on submit.

### `NotesModule.tsx`

Props: `theme: Theme`, `onClose: () => void`

Manages internal view state: `'list' | 'edit' | 'new' | 'search'`. Reads/writes via `storage.ts`. Exposes a markdown export action via `exportImport.ts`.

### `FocusModule.tsx`

Props: `theme: Theme`, `audioEnabled: boolean`, `onClose: () => void`

Owns timer state: `phase: 'idle' | 'work' | 'break'`, `remaining: number`. Uses `setInterval` for countdown. On phase transitions, calls `audioEngine.playChime()` when audio is enabled.

### `CardsModule.tsx`

Props: `theme: Theme`, `onClose: () => void`

Manages internal view state: `'deckList' | 'deckDetail' | 'quiz' | 'quizSummary'`. Implements Fisher-Yates shuffle for quiz card order.

### `ThemeModule.tsx`

Props: `currentTheme: Theme`, `onSelect: (t: Theme) => void`, `onClose: () => void`

Renders three theme options as selectable terminal lines.

### `SoundModule.tsx`

Props: `audioEnabled: boolean`, `onToggle: () => void`, `onClose: () => void`

Single-screen toggle display. Calls `audioEngine.resume()` on first enable (satisfies autoplay policy).

---

## Data Models

All types live in `src/data/types.ts`.

```typescript
// ---- Themes ----
export type Theme = 'green' | 'amber' | 'ghost';

export const THEME_COLORS: Record<Theme, string> = {
  green: '#33ff33',
  amber: '#ffb000',
  ghost: '#e6edf3',
};

// ---- Active Module ----
export type ActiveModule = 'terminal' | 'notes' | 'focus' | 'cards' | 'theme' | 'sound';

// ---- Notes ----
export interface Note {
  id: string;           // uuid v4
  title: string;
  body: string;
  tags: string[];
  createdAt: string;    // ISO 8601
}

// ---- Focus Timer ----
export interface PomodoroPreset {
  id: string;
  name: string;
  workMinutes: number;
  breakMinutes: number;
}

export interface SessionRecord {
  id: string;
  workMinutes: number;
  startTime: string;    // ISO 8601
  endTime: string;      // ISO 8601
}

// ---- Flashcards ----
export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  masteryLevel: number; // 0–5 inclusive
}

export interface Deck {
  id: string;
  name: string;
  createdAt: string;    // ISO 8601
}

// ---- App Settings ----
export interface AppSettings {
  theme: Theme;
  scanlines: boolean;
  audioEnabled: boolean;
}

// ---- Backup Envelope ----
export interface JsonBackup {
  version: 1;
  exportedAt: string;   // ISO 8601
  settings: AppSettings;
  notes: Note[];
  presets: PomodoroPreset[];
  sessions: SessionRecord[];
  decks: Deck[];
  flashcards: Flashcard[];
}
```

### LocalStorage Key Map

All keys prefixed `ct84_` per Requirement 13.3.

| Key | Type | Description |
|---|---|---|
| `ct84_initialized` | `'1'` | Sentinel; presence means starter data was loaded |
| `ct84_theme` | `Theme` | Active theme name |
| `ct84_scanlines` | `'0' \| '1'` | Scanlines on/off |
| `ct84_audio` | `'0' \| '1'` | Audio on/off |
| `ct84_notes` | `Note[]` JSON | All notes |
| `ct84_presets` | `PomodoroPreset[]` JSON | All presets |
| `ct84_sessions` | `SessionRecord[]` JSON | All session records |
| `ct84_decks` | `Deck[]` JSON | All decks |
| `ct84_flashcards` | `Flashcard[]` JSON | All flashcards |

### `storage.ts` Interface

```typescript
// Generic typed reads/writes
function readJson<T>(key: string, fallback: T): T
function writeJson<T>(key: string, value: T): void

// App-level convenience
function loadAllData(): JsonBackup
function saveAllData(backup: JsonBackup): void
function isStorageAvailable(): boolean
```

`readJson` wraps `JSON.parse` in a try/catch, returning `fallback` on any error. `writeJson` wraps `JSON.stringify` + `localStorage.setItem`; on `QuotaExceededError` it re-throws a typed `StorageError` for the caller to surface in the Terminal.

### `exportImport.ts` Interface

```typescript
function exportToJson(data: JsonBackup): void   // triggers download
function importFromJson(file: File): Promise<JsonBackup>  // throws on bad schema
function exportNoteAsMarkdown(note: Note): void // triggers .md download
function validateBackup(raw: unknown): raw is JsonBackup
```

`validateBackup` performs structural validation: checks `version === 1`, presence of all required arrays, and that each item conforms to its type (id, required strings, numeric mastery 0–5). Returns `false` rather than throwing so the caller can decide the error message.

### `audioEngine.ts` Interface

```typescript
function resume(): Promise<void>         // resumes AudioContext after user gesture
function playBeep(): void                // short 880 Hz square wave, ~80 ms
function playChime(): void               // descending two-tone 880→660 Hz, ~300 ms
function playBootSequence(): void        // multi-tone POST sequence, ~2 s
function isEnabled(): boolean
function setEnabled(on: boolean): void
```

The `AudioContext` is created once on the first `resume()` call. All subsequent calls reuse the same context. Each sound is built from `OscillatorNode` + `GainNode` with an `exponentialRampToValueAtTime` envelope to avoid clicking.

### `commandRouter.ts` Interface

```typescript
type CommandAction = () => void;
type CommandRegistry = Record<string, { action: CommandAction; description: string }>;

function buildRouter(registry: CommandRegistry): (input: string) => CommandResult;

interface CommandResult {
  matched: boolean;
  errorMessage?: string;
}
```

The router normalizes input to lowercase, strips leading/trailing whitespace, then looks up in the registry map. On miss, it returns `matched: false` with an error listing registered command names. This is a pure function with no side effects beyond calling the matched action.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: JSON Backup Round-Trip

*For any* valid application state (arbitrary sets of notes, decks, flashcards, sessions, presets, and settings), serializing that state to a `JsonBackup` and then deserializing and importing it SHALL produce application state structurally equivalent to the original — all notes, cards, decks, sessions, presets, and settings fields equal.

**Validates: Requirements 10.5**

### Property 2: Command Router — Registered Commands Always Match

*For any* string in the set of registered command names, any case permutation of that string submitted to the command router SHALL return `matched: true`.

**Validates: Requirements 1.6**

### Property 3: Command Router — Unrecognized Inputs Always Miss

*For any* input string that is not a member of the registered command name set, the command router SHALL return `matched: false` and include a non-empty `errorMessage`.

**Validates: Requirements 1.7**

### Property 4: Mastery Level Clamping Invariant

*For any* integer rating (including negative values and values above 5) applied to a flashcard via `updateMasteryLevel`, the resulting `masteryLevel` persisted to localStorage SHALL be in the closed integer range [0, 5].

**Validates: Requirements 8.8**

### Property 5: Note Search — Inclusion Consistency

*For any* non-empty array of notes and any non-empty search query string, every note returned by `searchNotes` SHALL contain the query string as a case-insensitive substring in its `title`, `body`, or at least one element of its `tags` array.

**Validates: Requirements 6.7**

### Property 6: Note Search — Exclusion Consistency

*For any* non-empty array of notes and any non-empty search query string, every note NOT returned by `searchNotes` SHALL NOT contain the query string as a case-insensitive substring in its `title`, `body`, or any element of its `tags` array.

**Validates: Requirements 6.7**

### Property 7: Starter Data Idempotence

*For any* application state stored in localStorage where `ct84_initialized` is set, calling the starter-data initialization routine SHALL leave every existing localStorage value unchanged.

**Validates: Requirements 9.5**

### Property 8: Storage Read-Write Round-Trip

*For any* serializable `JsonBackup` object, writing it via `writeJson` and immediately reading it back via `readJson` SHALL produce a structurally equivalent object with all fields preserved.

**Validates: Requirements 13.1, 13.2**

### Property 9: Note Creation Round-Trip

*For any* valid note input (non-empty title, any body text, any array of tag strings), after the note is saved, reading all notes from localStorage SHALL yield a collection containing a note with equal `title`, `body`, `tags`, and a valid ISO 8601 `createdAt` timestamp.

**Validates: Requirements 6.2, 6.3**

### Property 10: Note Deletion Removes from Storage

*For any* note that exists in the notes collection, after the user deletes it, the note's `id` SHALL NOT appear in the notes array read from localStorage.

**Validates: Requirements 6.8**

### Property 11: Note Edit Preserves Creation Timestamp

*For any* saved note and any new body text, after the user edits and saves the note, the `createdAt` field read from localStorage SHALL be identical to the original `createdAt` value before the edit.

**Validates: Requirements 6.6**

### Property 12: Deck Deletion Cascades to Flashcards

*For any* deck and any set of flashcards belonging to that deck, after the deck is deleted, no flashcard with that deck's `id` as its `deckId` SHALL remain in the flashcards array in localStorage.

**Validates: Requirements 8.5**

### Property 13: Quiz Order Is a Permutation

*For any* deck containing N flashcards, the sequence of flashcards presented in a quiz session SHALL be a permutation of those N flashcards — containing exactly the same cards, each appearing exactly once, in some order.

**Validates: Requirements 8.6**

### Property 14: Invalid Import Leaves Storage Unchanged

*For any* string that is either not valid JSON or does not conform to the `JsonBackup` schema, calling `importFromJson` with that string SHALL throw an error and leave all existing localStorage values unchanged.

**Validates: Requirements 10.4**

### Property 15: Clear Command Preserves LocalStorage

*For any* application state in localStorage, executing the `clear` terminal command SHALL leave every localStorage key-value pair unchanged while removing all output lines from the Terminal viewport.

**Validates: Requirements 12.2**

### Property 16: Mastery Statistics Correctness

*For any* array of flashcards belonging to a deck (each with a `masteryLevel` in [0, 5]), the per-deck statistics object produced by `computeDeckStats` SHALL contain, for each level L in {0, 1, 2, 3, 4, 5}, a count exactly equal to the number of flashcards in that array whose `masteryLevel` equals L.

**Validates: Requirements 8.9**

---

## Error Handling

### Storage Errors

`storage.ts` catches `QuotaExceededError` from `localStorage.setItem` and rethrows a `StorageError`. Every call site that writes to storage is wrapped in a try/catch that posts an error `OutputLine` to the Terminal. The user sees: `[ERROR] Storage unavailable — data could not be saved.`

If `localStorage` is entirely absent (e.g., private browsing with strict settings), `isStorageAvailable()` returns `false` and the App renders a persistent banner in the Terminal on boot: `[WARN] Persistence unavailable. Data will not survive a page refresh.`

### Import Validation Errors

`importFromJson` calls `validateBackup` before touching localStorage. If validation fails, `importFromJson` throws with a human-readable message. The Terminal catches this and displays: `[ERROR] Import failed — file is not a valid CryptTerm backup.` Existing localStorage data is untouched.

### Audio Context Errors

`audioEngine.resume()` is called inside a user-gesture handler. If the `AudioContext` construction throws (unsupported browser), `isEnabled()` returns `false` permanently and the Sound_Module displays: `[WARN] Web Audio API not supported in this browser.`

### Command Not Found

The command router returns an error message string on miss. The Terminal appends this as an error `OutputLine`: `[ERROR] Unknown command: "<input>". Type 'help' for available commands.`

### Timer Edge Cases

`FocusModule` guards against negative `remaining` values: the `setInterval` callback exits early if `remaining <= 0` to prevent double-firing the phase-transition logic. Starting a timer while one is already running is prevented by disabling the start button when `phase !== 'idle'`.

---

## Testing Strategy

### Dual Testing Approach

Unit tests cover specific examples, edge cases, and integration points. Property-based tests verify universal invariants across randomly generated inputs. Both are complementary: unit tests catch concrete regressions, property tests find unexpected edge cases.

### Unit Tests (Vitest + @testing-library/react)

**Utility functions (`src/utils/`):**

| Utility | Example tests |
|---|---|
| `commandRouter.ts` | Exact match, case-insensitive match, whitespace trimming, unrecognized input returns error listing all commands |
| `storage.ts` | `readJson` returns fallback on bad JSON, `isStorageAvailable` returns false when API absent |
| `exportImport.ts` | `validateBackup` accepts valid backup; rejects missing `version` field; rejects note with no `id`; rejects flashcard with mastery -1 |
| `audioEngine.ts` | `isEnabled()` returns false before `setEnabled(true)`; `playBeep` is a no-op when disabled |
| `searchNotes` | Title match; body match; tag match; empty query returns all; query with no matches returns empty array |
| `clampMastery` | clamp(−1) → 0; clamp(6) → 5; clamp(3) → 3; clamp(0) → 0; clamp(5) → 5 |
| Fisher-Yates shuffle | shuffle([]) → []; shuffle([x]) → [x]; shuffle(arr) has same length and same elements |

**Component tests:**

- BIOS screen: keydown fires `onComplete`; advancing fake timers to completion fires `onComplete`
- TopBar: clicking each button calls `onActivate` with the correct module name
- CommandInput: Enter submits and clears; non-Enter does not submit
- Theme selection: selecting Amber writes `ct84_theme = 'amber'` to localStorage and updates CSS variable
- Scanlines: initial render has scanlines disabled; `scanlines` command flips to enabled
- `clear` command: `OutputLine[]` state becomes empty; localStorage is unchanged
- `help` command: output contains all nine command names
- Notes list: renders all notes with title, tags, and timestamp visible
- Note edit: saves updated body; `createdAt` in localStorage is unchanged
- Focus timer: starts counting down; stop button discards session; completing full cycle writes `SessionRecord`
- Cards quiz: back face hidden on mount; show button reveals back face

### Property-Based Tests (fast-check)

Library: [fast-check](https://github.com/dubzzz/fast-check)
Minimum iterations: **100 per property**
Configuration:

```typescript
// In each property test file, or globally in vitest setup:
fc.configureGlobal({ numRuns: 100 });
```

Each property test carries a tag comment:
`// Feature: cryptterm-1984, Property N: <property_title>`

---

**Property 1 — JSON Backup Round-Trip**
`// Feature: cryptterm-1984, Property 1: JSON Backup Round-Trip`

Generator: arbitrary `JsonBackup` — random note arrays (string title, body, tag arrays), random deck/flashcard pairs (masteryLevel drawn from [0–5]), random session records, random settings. Assert `deepEqual(parseAndLoad(serialize(state)), state)`.

---

**Property 2 — Command Router: Registered Commands Always Match**
`// Feature: cryptterm-1984, Property 2: Command Router — Registered Commands Always Match`

Generator: arbitrary element from the fixed set of nine registered command names; arbitrary case permutation (map each character to upper/lower randomly). Assert `router(permutation).matched === true`.

---

**Property 3 — Command Router: Unrecognized Inputs Always Miss**
`// Feature: cryptterm-1984, Property 3: Command Router — Unrecognized Inputs Always Miss`

Generator: arbitrary string filtered to exclude all nine registered command names. Assert `router(input).matched === false` and `router(input).errorMessage.length > 0`.

---

**Property 4 — Mastery Level Clamping**
`// Feature: cryptterm-1984, Property 4: Mastery Level Clamping Invariant`

Generator: arbitrary integer including values outside [0, 5] (use `fc.integer({ min: -1000, max: 1000 })`). Assert `0 <= clampMastery(n) && clampMastery(n) <= 5`.

---

**Property 5 — Note Search Inclusion**
`// Feature: cryptterm-1984, Property 5: Note Search — Inclusion Consistency`

Generators: arbitrary array of `Note` objects; arbitrary non-empty string query. Assert: for every note in `searchNotes(notes, query)`, `containsQueryCI(note, query) === true`.

---

**Property 6 — Note Search Exclusion**
`// Feature: cryptterm-1984, Property 6: Note Search — Exclusion Consistency`

Same generators as Property 5. Assert: for every note in `notes` that is NOT in `searchNotes(notes, query)`, `containsQueryCI(note, query) === false`.

---

**Property 7 — Starter Data Idempotence**
`// Feature: cryptterm-1984, Property 7: Starter Data Idempotence`

Generator: arbitrary `JsonBackup`; mock localStorage with this state and set `ct84_initialized = '1'`. Snapshot all key-value pairs. Run `initStarterData()`. Assert all snapshotted pairs are unchanged.

---

**Property 8 — Storage Read-Write Round-Trip**
`// Feature: cryptterm-1984, Property 8: Storage Read-Write Round-Trip`

Generator: arbitrary `JsonBackup`. Call `writeJson('ct84_test', data)`, then `readJson('ct84_test', null)`. Assert `deepEqual(result, data)`.

---

**Property 9 — Note Creation Round-Trip**
`// Feature: cryptterm-1984, Property 9: Note Creation Round-Trip`

Generator: arbitrary non-empty `title` string, arbitrary `body` string, arbitrary `tags` string array. After `createNote({ title, body, tags })`, read notes from localStorage. Assert the returned collection contains a note with matching title, body, tags, and a string `createdAt` that parses as a valid ISO date.

---

**Property 10 — Note Deletion Removes from Storage**
`// Feature: cryptterm-1984, Property 10: Note Deletion Removes from Storage`

Generator: arbitrary array of one or more notes; arbitrary index to select for deletion. After `deleteNote(id)`, read notes from localStorage. Assert no note with that `id` is present.

---

**Property 11 — Note Edit Preserves Creation Timestamp**
`// Feature: cryptterm-1984, Property 11: Note Edit Preserves Creation Timestamp`

Generator: arbitrary saved note; arbitrary new body string. Record `createdAt` before edit. After `updateNote(id, { body: newBody })`, read the note from localStorage. Assert `note.createdAt === original.createdAt`.

---

**Property 12 — Deck Deletion Cascades to Flashcards**
`// Feature: cryptterm-1984, Property 12: Deck Deletion Cascades to Flashcards`

Generator: arbitrary deck; arbitrary non-empty array of flashcards all with `deckId = deck.id`. After `deleteDeck(deck.id)`, read flashcards from localStorage. Assert no flashcard has `deckId === deck.id`.

---

**Property 13 — Quiz Order Is a Permutation**
`// Feature: cryptterm-1984, Property 13: Quiz Order Is a Permutation`

Generator: arbitrary non-empty array of flashcards. Call `shuffleCards(cards)`. Assert result has the same length as input, every input card appears exactly once in the output (by `id`), and no extra cards appear.

---

**Property 14 — Invalid Import Leaves Storage Unchanged**
`// Feature: cryptterm-1984, Property 14: Invalid Import Leaves Storage Unchanged`

Generators: arbitrary malformed string (non-JSON, or JSON that fails `validateBackup`); arbitrary existing localStorage state. Attempt `importFromJson(badInput)`, expect it to throw. Assert all localStorage values are unchanged.

---

**Property 15 — Clear Command Preserves LocalStorage**
`// Feature: cryptterm-1984, Property 15: Clear Command Preserves LocalStorage`

Generator: arbitrary `JsonBackup` written to localStorage. Execute the `clear` command action. Assert every localStorage key-value pair is unchanged.

---

**Property 16 — Mastery Statistics Correctness**
`// Feature: cryptterm-1984, Property 16: Mastery Statistics Correctness`

Generator: arbitrary array of flashcards each with `masteryLevel` in [0, 5]. Call `computeDeckStats(cards)`. For each level L in {0,1,2,3,4,5}, assert `stats[L] === cards.filter(c => c.masteryLevel === L).length`.

---

### Build Gate

`npm run build` is the final integration gate. `vite.config.ts` must set `base: '/cryptterm-1984/'` for GitHub Pages asset resolution. The build must produce zero TypeScript errors and zero unresolved imports.

Browser-only behaviors (AudioContext autoplay gating, file download via `URL.createObjectURL`, localStorage quota errors) are verified manually in a browser after build, as they depend on browser APIs that are not reliably mockable in a Vitest environment.
