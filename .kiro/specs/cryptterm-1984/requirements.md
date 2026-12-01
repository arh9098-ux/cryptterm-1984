# Requirements Document

## Introduction

CryptTerm 1984 is a browser-based, offline-first study workstation styled as a 1980s CRT computer terminal. It runs entirely in the browser with no server dependency, persists all data in `localStorage`, and ships three study modules — Study Notes, Pomodoro Focus Timer, and Flashcard Trainer — reachable through both typed terminal commands and clickable function-key buttons. The UI presents a phosphor-glow aesthetic on a near-black background with an optional scanline overlay and three switchable color themes. An optional Web Audio layer adds retro beeps and chimes using the browser's built-in Audio API.

## Glossary

- **App**: The CryptTerm 1984 single-page React application.
- **Terminal**: The main UI shell that accepts typed commands and renders output in a monospace, phosphor-glow style.
- **Command_Input**: The text field at the bottom of the Terminal where the user types commands.
- **Command_Router**: The logic layer that maps typed command strings to their corresponding module actions.
- **Top_Bar**: The row of clickable function-key buttons (`[F1]`–`[F5]`) displayed at the top of the Terminal.
- **Notes_Module**: The Study Notes feature (typed command `notes`, button `[F1] Notes`).
- **Focus_Module**: The Pomodoro Focus Timer feature (typed command `focus`, button `[F2] Focus`).
- **Cards_Module**: The Flashcard Trainer feature (typed command `cards`, button `[F3] Cards`).
- **Theme_Module**: The color theme switcher (typed command `theme`, button `[F4] Theme`).
- **Sound_Module**: The optional retro audio toggle (typed command `sound`, button `[F5] Sound`).
- **Active_Module**: The module currently displayed in the Terminal viewport.
- **Theme**: One of three phosphor color schemes — Green (`#33ff33`), Amber (`#ffb000`), or Ghost White (`#e6edf3`) — applied as text color over the `#070b07` background.
- **Scanlines**: A CSS overlay that simulates CRT horizontal scan lines.
- **Phosphor_Glow**: A CSS text-shadow effect that replicates the soft luminous halo of a phosphor CRT display.
- **BIOS_Screen**: The skippable startup animation shown when the App first loads, imitating a 1980s BIOS POST sequence.
- **LocalStorage**: The browser's `localStorage` API used as the sole persistence layer.
- **Export_File**: A UTF-8 JSON file downloaded to the user's device containing all App data.
- **Note**: A text document with a title, body, one or more tags, and a creation timestamp.
- **Deck**: A named collection of Flashcards.
- **Flashcard**: A card with a front (question) face and a back (answer) face belonging to exactly one Deck.
- **Mastery_Level**: An integer from 0 to 5 assigned to each Flashcard representing recall confidence.
- **Session_Record**: A persisted record of one completed Focus timer session, storing duration, start time, and end time.
- **Pomodoro_Preset**: A named pair of work-duration and break-duration values selectable in the Focus_Module.
- **Audio_Context**: An instance of the browser's `AudioContext` created by the Web Audio API.
- **Starter_Data**: A set of pre-populated sample Notes, Decks, Flashcards, and a Pomodoro_Preset bundled with the App and loaded into LocalStorage on first launch only.
- **JSON_Backup**: The serialized representation of all App state written to an Export_File.

---

## Requirements

### Requirement 1: Application Shell and Terminal UI

**User Story:** As a user, I want to interact with a browser-based terminal emulator, so that all study tools feel like a unified retro workstation.

#### Acceptance Criteria

1. THE App SHALL render all text using a monospace font with no proportional fonts anywhere in the UI.
2. THE App SHALL apply Phosphor_Glow to all visible text and UI elements using the active Theme color.
3. THE App SHALL render the Terminal on a `#070b07` background at all times.
4. THE Terminal SHALL display the Top_Bar containing buttons `[F1] Notes`, `[F2] Focus`, `[F3] Cards`, `[F4] Theme`, and `[F5] Sound`.
5. THE Terminal SHALL display the Command_Input at the bottom of the viewport.
6. WHEN the user submits a string in the Command_Input, THE Command_Router SHALL match the string case-insensitively against all registered command names.
7. IF the Command_Router receives an unrecognized command string, THEN THE Terminal SHALL display an inline error message listing the available commands.
8. WHEN a Top_Bar button is clicked, THE Terminal SHALL activate the corresponding module identically to typing and submitting that module's command.

---

### Requirement 2: BIOS Boot Screen

**User Story:** As a user, I want to see a retro BIOS startup sequence when I open the app, so that the terminal aesthetic is established from the first moment.

#### Acceptance Criteria

1. WHEN the App loads for the first time in a browser session, THE App SHALL display the BIOS_Screen before showing the Terminal.
2. THE BIOS_Screen SHALL animate lines of simulated POST diagnostic text in sequence, styled with the active Theme and Phosphor_Glow.
3. WHEN the user presses any key or clicks during the BIOS_Screen, THE App SHALL skip the remaining animation and proceed immediately to the Terminal.
4. WHEN the BIOS_Screen animation completes without being skipped, THE App SHALL transition automatically to the Terminal.

---

### Requirement 3: Color Theme System

**User Story:** As a user, I want to switch between phosphor color themes, so that I can customize the terminal's appearance to my preference.

#### Acceptance Criteria

1. THE App SHALL support exactly three Themes: Green (`#33ff33`), Amber (`#ffb000`), and Ghost White (`#e6edf3`), each applied as the foreground color over the `#070b07` background.
2. WHEN the user submits the command `theme` or clicks `[F4] Theme`, THE Theme_Module SHALL display the three available Theme options.
3. WHEN the user selects a Theme, THE App SHALL apply that Theme's color to all text and Phosphor_Glow effects immediately without a page reload.
4. WHEN a Theme is selected, THE App SHALL persist the selection to LocalStorage.
5. WHEN the App loads, THE App SHALL read the persisted Theme from LocalStorage and apply it before rendering any visible content.
6. IF no Theme is persisted in LocalStorage, THEN THE App SHALL apply the Green Theme as the default.

---

### Requirement 4: CRT Scanlines Overlay

**User Story:** As a user, I want to toggle a CRT scanlines effect, so that I can deepen the retro aesthetic when I want it.

#### Acceptance Criteria

1. THE App SHALL render an optional Scanlines CSS overlay on top of all Terminal content.
2. WHEN the App loads and no scanlines preference is persisted, THE App SHALL display the Terminal with Scanlines disabled.
3. WHEN the user submits the command `scanlines`, THE App SHALL toggle the Scanlines state from disabled to enabled or from enabled to disabled.
4. WHEN the Scanlines state changes, THE App SHALL persist the new state to LocalStorage.
5. WHEN the App loads, THE App SHALL read the persisted Scanlines state from LocalStorage and apply it before rendering any visible content.

---

### Requirement 5: Optional Retro Audio

**User Story:** As a user, I want optional retro sound effects, so that keystrokes and module transitions reinforce the 1980s terminal feel.

#### Acceptance Criteria

1. THE App SHALL generate all audio exclusively using the Web Audio API with no external audio libraries or audio files.
2. WHEN the user submits the command `sound` or clicks `[F5] Sound`, THE Sound_Module SHALL toggle audio from disabled to enabled or from enabled to disabled.
3. WHEN audio is enabled and the user submits a command, THE App SHALL play a short beep tone via the Audio_Context.
4. WHEN audio is enabled and a module transition occurs, THE App SHALL play a distinct chime tone via the Audio_Context.
5. WHEN audio is enabled and the BIOS_Screen plays, THE App SHALL play a boot sound sequence via the Audio_Context.
6. THE App SHALL persist the audio enabled/disabled state to LocalStorage.
7. WHEN the App loads, THE App SHALL read the persisted audio state from LocalStorage and apply it before the first user interaction.
8. IF no audio state is persisted in LocalStorage, THEN THE App SHALL default to audio disabled.

---

### Requirement 6: Study Notes Module

**User Story:** As a student, I want to create, edit, search, and tag text notes inside the terminal, so that I can keep study material organized without leaving the app.

#### Acceptance Criteria

1. WHEN the user submits the command `notes` or clicks `[F1] Notes`, THE Notes_Module SHALL become the Active_Module.
2. THE Notes_Module SHALL allow the user to create a new Note with a title, body text, and one or more tags.
3. WHEN a Note is saved, THE Notes_Module SHALL record the creation timestamp and persist the Note to LocalStorage.
4. THE Notes_Module SHALL display a list of all persisted Notes, showing title, tags, and creation timestamp for each entry.
5. WHEN the user selects a Note from the list, THE Notes_Module SHALL display the full Note body in an editable view.
6. WHEN the user edits and saves a Note, THE Notes_Module SHALL persist the updated body to LocalStorage without altering the creation timestamp.
7. WHEN the user submits a search query in the Notes_Module, THE Notes_Module SHALL display only Notes whose title, body, or tags contain the query string as a case-insensitive substring match.
8. THE Notes_Module SHALL allow the user to delete a Note, removing it from LocalStorage immediately.
9. WHERE the export feature is invoked from the Notes_Module, THE Notes_Module SHALL format the selected Note's body as a Markdown `.md` file and trigger a browser file download.

---

### Requirement 7: Pomodoro Focus Timer Module

**User Story:** As a student, I want a Pomodoro-style focus timer with presets and session history, so that I can structure study sessions without leaving the terminal.

#### Acceptance Criteria

1. WHEN the user submits the command `focus` or clicks `[F2] Focus`, THE Focus_Module SHALL become the Active_Module.
2. THE Focus_Module SHALL provide at least two Pomodoro_Presets (e.g., 25 min work / 5 min break and 50 min work / 10 min break).
3. THE Focus_Module SHALL allow the user to enter a custom work duration and break duration in whole minutes.
4. WHEN the user starts a timer, THE Focus_Module SHALL count down from the selected work duration, updating the displayed countdown every second.
5. WHEN the work duration countdown reaches zero, THE Focus_Module SHALL automatically begin the break countdown.
6. WHEN audio is enabled and the work duration countdown reaches zero, THE Focus_Module SHALL play a chime tone via the Audio_Context.
7. WHEN the break duration countdown reaches zero, THE Focus_Module SHALL record a completed Session_Record to LocalStorage containing the work duration, start time, and end time.
8. WHEN audio is enabled and the break duration countdown reaches zero, THE Focus_Module SHALL play a chime tone via the Audio_Context.
9. THE Focus_Module SHALL allow the user to stop a running timer before it completes, discarding the in-progress session without recording a Session_Record.
10. THE Focus_Module SHALL display the session history as a list of past Session_Records, showing work duration, start time, and end time for each entry.

---

### Requirement 8: Flashcard Trainer Module

**User Story:** As a student, I want to create flashcard decks and quiz myself with mastery tracking, so that I can practice recall directly in the terminal.

#### Acceptance Criteria

1. WHEN the user submits the command `cards` or clicks `[F3] Cards`, THE Cards_Module SHALL become the Active_Module.
2. THE Cards_Module SHALL allow the user to create a named Deck.
3. THE Cards_Module SHALL allow the user to add Flashcards to a Deck, each with a front face (question) and a back face (answer).
4. THE Cards_Module SHALL allow the user to delete a Flashcard from a Deck.
5. THE Cards_Module SHALL allow the user to delete a Deck and all Flashcards it contains.
6. WHEN the user starts a quiz on a Deck, THE Cards_Module SHALL present each Flashcard's front face one at a time in a randomized order.
7. WHEN a Flashcard's front face is displayed during a quiz, THE Cards_Module SHALL reveal the back face only when the user requests it.
8. WHEN the user rates a Flashcard after revealing its back face, THE Cards_Module SHALL update that Flashcard's Mastery_Level, clamping the value to the range 0–5, and persist the updated value to LocalStorage.
9. THE Cards_Module SHALL display per-Deck mastery statistics showing the count of Flashcards at each Mastery_Level.
10. WHEN the user ends or completes a quiz session, THE Cards_Module SHALL display a summary of Flashcards reviewed and the distribution of ratings given.

---

### Requirement 9: Starter Data

**User Story:** As a new user, I want the app to launch with sample content, so that I can explore all three modules immediately without creating data first.

#### Acceptance Criteria

1. WHEN the App loads and LocalStorage contains no App data, THE App SHALL load Starter_Data into LocalStorage before rendering the Terminal.
2. THE Starter_Data SHALL include at least two sample Notes with titles, body text, and tags.
3. THE Starter_Data SHALL include at least one sample Deck containing at least four Flashcards with front and back faces.
4. THE Starter_Data SHALL include at least one Pomodoro_Preset.
5. WHEN the App loads and LocalStorage already contains App data, THE App SHALL not overwrite or modify the existing data with Starter_Data.

---

### Requirement 10: JSON Backup and Import

**User Story:** As a user, I want to export all my data as a JSON file and import it back, so that I can back up and restore my work across browsers or devices.

#### Acceptance Criteria

1. WHEN the user submits the command `export`, THE App SHALL serialize all Notes, Decks, Flashcards, Session_Records, and settings into a JSON_Backup and trigger a browser file download of the Export_File.
2. THE Export_File SHALL be a valid UTF-8 JSON file with a `.json` extension.
3. WHEN the user imports an Export_File, THE App SHALL parse the file and replace the current LocalStorage contents with the data from the JSON_Backup.
4. IF the imported file is not valid JSON or does not conform to the expected JSON_Backup schema, THEN THE App SHALL display an error message in the Terminal and leave the existing LocalStorage data unchanged.
5. FOR ALL valid JSON_Backup objects, exporting then importing SHALL produce application state equivalent to the state before export (round-trip property).
6. THE App SHALL provide a mechanism for the user to select and import an Export_File from their local filesystem.

---

### Requirement 11: Help Command

**User Story:** As a user, I want to view a list of all available commands, so that I can discover features without consulting external documentation.

#### Acceptance Criteria

1. WHEN the user submits the command `help`, THE Terminal SHALL display a formatted list of all available commands with a one-line description of each.
2. THE Help output SHALL list: `notes`, `focus`, `cards`, `theme`, `sound`, `help`, `scanlines`, `export`, `clear`.
3. THE Help output SHALL be styled with the active Theme color and Phosphor_Glow.

---

### Requirement 12: Clear Command

**User Story:** As a user, I want to clear the terminal output, so that I can keep the workspace uncluttered.

#### Acceptance Criteria

1. WHEN the user submits the command `clear`, THE Terminal SHALL remove all previous output lines from the visible Terminal viewport.
2. WHEN `clear` is executed, THE App SHALL retain all persisted data in LocalStorage unchanged.

---

### Requirement 13: Data Persistence and LocalStorage Layout

**User Story:** As a user, I want my notes, cards, timer history, and preferences to survive a page refresh, so that I never lose work by accident.

#### Acceptance Criteria

1. THE App SHALL persist all Notes, Decks, Flashcards, Session_Records, the active Theme, the Scanlines state, and the audio enabled state to LocalStorage.
2. WHEN the App loads after a page refresh, THE App SHALL restore all persisted data and settings from LocalStorage before the first render.
3. THE App SHALL store all App data under namespaced LocalStorage keys to avoid collisions with other browser applications.
4. IF LocalStorage is unavailable or write operations fail, THEN THE App SHALL display an error message in the Terminal informing the user that persistence is unavailable.

---

### Requirement 14: Build and Deployment

**User Story:** As a developer, I want the project to build cleanly and deploy to GitHub Pages, so that the app is publicly accessible without a backend.

#### Acceptance Criteria

1. THE App SHALL be implemented in React and TypeScript, bundled with Vite.
2. THE App SHALL use pure CSS only, with no external UI framework, component library, or CSS utility framework.
3. THE App SHALL place all React components under `src/components/`, all pure utility functions under `src/utils/`, and all static data and type definitions under `src/data/`.
4. WHEN `npm run build` is executed, THE App SHALL compile with zero TypeScript errors and zero unresolved imports.
5. WHEN `npm run build` is executed, THE App SHALL produce a static output directory suitable for deployment to GitHub Pages.
6. THE repository SHALL include the `.kiro/` directory in version control and SHALL NOT list `.kiro/` in `.gitignore`.
