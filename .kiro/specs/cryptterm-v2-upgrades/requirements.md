# Requirements Document

## Introduction

CryptTerm 1984 v2 extends the completed v1 study workstation with three features: an offline Note-to-Flashcard Compiler, SM-2 spaced repetition with an ASCII analytics dashboard, and a power-user terminal shell (`ls`, `cat`, `grep`, command history, Tab completion). All features run in the browser, store data only in `localStorage`, and remain compatible with v1 data, v1 backups, and the 75 existing unit tests.

## Glossary

- **App**: The CryptTerm 1984 React single-page application.
- **Terminal**: The main UI shell containing the Output_Pane, Command_Input, and Top_Bar.
- **Output_Pane**: The scrolling region of the Terminal that displays output lines.
- **Command_Input**: The text field where the user types commands.
- **Top_Bar**: The row of function-key buttons at the top of the Terminal.
- **Command_Router**: The logic in `src/utils/commandRouter.ts` (`buildRouter`) that maps submitted input to actions.
- **Command_Line**: A submitted input string after trimming leading and trailing whitespace.
- **Command_Name**: The first whitespace-delimited token of a Command_Line, lowercased.
- **Command_Args**: The remainder of a Command_Line after the first whitespace run following the Command_Name, with surrounding whitespace trimmed and original letter case preserved. Empty when absent.
- **Notes_Module**: The Study Notes module (`notes`, `[F1] Notes`).
- **Cards_Module**: The Flashcard Trainer module (`cards`, `[F3] Cards`).
- **Stats_Module**: The analytics dashboard view opened by `stats` or `[F6] Stats`.
- **Compiler**: The pure utility that parses a Note body into Card_Candidates (CRYPT-CC).
- **Compile_Command**: The `compile <note>` typed command.
- **Compile_Button**: The `[C] Compile` button inside the Notes_Module.
- **Note_Reference**: The text argument that identifies a Note for `compile` and `cat`.
- **Note_Resolver**: The pure utility that resolves a Note_Reference to one Note.
- **Term_Line**: A line in a Note body containing `::` with non-empty trimmed text on both sides of the first `::`.
- **QA_Block**: A line starting (after optional leading spaces or tabs) with `Q:` followed by non-empty text, followed by a line starting with `A:` (same indentation rule), plus the continuation lines of the answer.
- **Heading_Block**: A line starting with `## ` (two hash characters and one space) followed by non-empty text, plus the body lines that follow it up to the next line starting with `## ` or the end of the Note body.
- **Card_Candidate**: A front/back pair produced by the Compiler, with the format that produced it.
- **Normalized_Front**: A card front trimmed, with each whitespace run collapsed to one space, and lowercased.
- **CRYPT-CC_Log**: The retro compiler summary written to the Output_Pane after a compile.
- **SM-2**: The SuperMemo-2 spaced-repetition algorithm.
- **SM2_Fields**: The optional Flashcard fields `interval` (days), `easeFactor`, `repetitions`, and `nextReviewDate` (local date `YYYY-MM-DD`).
- **Rating**: The integer 0 to 5 the user selects after revealing a card back during a quiz.
- **Quality**: The SM-2 input value derived from a Rating.
- **Today**: The local calendar date `YYYY-MM-DD`, supplied to pure functions as an injectable parameter.
- **Due_Card**: A Flashcard whose `nextReviewDate` is absent or is on or before Today.
- **Overdue_Card**: A Flashcard whose `nextReviewDate` is present and strictly before Today.
- **Due_Today_Quiz**: A quiz whose cards are the Due_Cards of one Deck or of all Decks.
- **Dashboard**: The text-only output of the Stats_Module.
- **Search_Engine**: The pure utility that implements `grep` matching.
- **Highlight_Segment**: A portion of rendered output text marked as a match, rendered as a React element with a CSS class and not as injected HTML.
- **Command_History**: The ordered list of previously submitted Command_Lines, most recent last.
- **History_Ring**: The persisted Command_History, limited to the 50 most recent entries.
- **Draft**: The text in the Command_Input that has not been submitted.
- **Completer**: The pure utility that implements Tab completion of Command_Names.
- **Steering_File**: `.kiro/steering/cryptterm-standards.md`.
- **v1_Backup**: A JSON_Backup with `version: 1` produced by CryptTerm 1984 v1.
- **JSON_Backup**: The serialized App state defined in `src/data/types.ts` (`JsonBackup`).

## Requirements

### Requirement 1: Technology and Offline Constraints

**User Story:** As a maintainer, I want v2 to keep the v1 stack and offline model, so that deployment and the retro identity stay unchanged.

#### Acceptance Criteria

1. THE App SHALL be implemented in React, TypeScript, and Vite with pure CSS.
2. THE App SHALL add zero entries to the `dependencies` and `devDependencies` fields of `package.json`.
3. THE App SHALL use no UI library, charting library, or canvas element for any v2 feature.
4. THE App SHALL persist all v2 data exclusively in `localStorage` under keys prefixed `ct84_`.
5. THE App SHALL make no network request and call no external API in any v2 feature.
6. THE App SHALL generate any v2 audio exclusively through the Web Audio API.
7. THE App SHALL place all v2 source files under `src/components/`, `src/utils/`, or `src/data/`.

### Requirement 2: Backward Compatibility

**User Story:** As an existing user, I want my v1 data, backups, and commands to keep working, so that upgrading loses nothing.

#### Acceptance Criteria

1. WHEN a Flashcard stored without SM2_Fields is loaded, THE App SHALL treat the card as having `interval` 0, `easeFactor` 2.5, `repetitions` 0, and no `nextReviewDate`, and SHALL NOT rewrite the stored card until the card is rated.
2. WHEN a v1_Backup is imported, THE App SHALL accept the backup and SHALL load every flashcard without SM2_Fields.
3. THE `validateBackup` function SHALL accept a v1_Backup unchanged.
4. THE `validateBackup` function SHALL accept a backup whose flashcards contain valid SM2_Fields.
5. IF a flashcard in an imported backup contains an SM2_Field of the wrong type or an out-of-range value, THEN THE `validateBackup` function SHALL reject the backup and THE App SHALL leave existing LocalStorage data unchanged.
6. THE `masteryLevel` field SHALL remain an integer clamped to the range 0 to 5 inclusive.
7. THE App SHALL keep the ten v1 commands (`notes`, `focus`, `cards`, `theme`, `sound`, `help`, `scanlines`, `export`, `import`, `clear`) and the five v1 buttons (`[F1]` to `[F5]`) with unchanged behavior.
8. WHEN the existing 75 unit tests run, THE test suite SHALL pass without any modification to those test files.
9. WHEN the App loads on an installation whose `ct84_initialized` key is set, THE App SHALL leave all stored Notes, Decks, and Flashcards unmodified.
10. FOR ALL valid JSON_Backup objects including SM2_Fields, exporting then importing SHALL produce state equivalent to the state before export (round-trip property).

### Requirement 3: Command Argument Parsing

**User Story:** As a user, I want commands that take arguments, so that I can target notes and queries from the terminal.

#### Acceptance Criteria

1. WHEN a Command_Line is submitted, THE Command_Router SHALL derive the Command_Name and Command_Args by splitting on the first whitespace run.
2. WHEN a Command_Line contains no whitespace after trimming, THE Command_Router SHALL behave identically to v1 for that input.
3. IF a Command_Line supplies non-empty Command_Args to a v1 no-argument command, THEN THE Command_Router SHALL report the input as an unrecognized command, as v1 does.
4. THE Command_Router SHALL pass Command_Args to the handlers of `compile`, `cat`, and `grep` with original letter case preserved.
5. THE `buildRouter` function SHALL keep its v1 call signature so that existing handlers and existing tests compile and pass without change.
6. IF `compile` or `cat` is submitted with empty Command_Args, THEN THE Terminal SHALL display an error line showing the usage `compile <note>` or `cat <title>`.
7. IF `grep` is submitted with empty Command_Args, THEN THE Terminal SHALL display an error line showing the usage `grep <query>`.
8. THE Command_Router SHALL match Command_Names case-insensitively.

### Requirement 4: Note Resolution

**User Story:** As a user, I want to refer to a note by title, prefix, or id, so that I can type short commands.

#### Acceptance Criteria

1. WHEN a Note_Reference is resolved, THE Note_Resolver SHALL test, in this order, an exact match on `id`, a case-insensitive exact match on trimmed title, and a case-insensitive prefix match on trimmed title, and SHALL return the single Note from the first stage that yields at least one match.
2. IF the first stage that yields matches yields more than one Note, THEN THE Note_Resolver SHALL return an ambiguity result listing each candidate title and the first 8 characters of its id.
3. IF no stage yields a match, THEN THE Note_Resolver SHALL return a not-found result containing the Note_Reference.
4. WHEN the Note_Resolver returns an ambiguity or not-found result, THE Terminal SHALL display an error line and SHALL NOT modify any stored data.
5. THE Note_Resolver SHALL return the same result for the same Note list and Note_Reference regardless of how many times the function is called.

### Requirement 5: Note-to-Flashcard Compiler Parsing

**User Story:** As a student, I want my notes parsed into flashcards deterministically, so that I can review notes without retyping them.

#### Acceptance Criteria

1. WHEN a Note body is compiled, THE Compiler SHALL scan lines from top to bottom and emit Card_Candidates in order of first appearance.
2. WHEN a line outside any Heading_Block is a Term_Line, THE Compiler SHALL emit a Card_Candidate with the trimmed text before the first `::` as front and the trimmed text after the first `::` as back.
3. WHEN a line outside any Heading_Block starts with `Q:` and the next line starts with `A:`, THE Compiler SHALL emit a Card_Candidate with the trimmed text after `Q:` as front.
4. THE Compiler SHALL form the QA_Block back from the text after `A:` plus every following line, joined with a newline character and trimmed, ending before the first of: a blank line, a line starting with `Q:`, a line starting with `## `, or the end of the Note body.
5. IF a `Q:` line is not followed immediately by an `A:` line, THEN THE Compiler SHALL skip the `Q:` line and record a warning containing the line number.
6. IF an `A:` line is not preceded by a consumed `Q:` line, THEN THE Compiler SHALL skip the `A:` line and record a warning containing the line number.
7. WHEN a line starts with `## ` followed by non-empty text, THE Compiler SHALL emit a Card_Candidate with the trimmed heading text as front and the trimmed text of the following lines up to the next line starting with `## ` or the end of the Note body as back.
8. THE Compiler SHALL treat every line inside a Heading_Block as heading body text and SHALL NOT parse those lines as Term_Lines or QA_Blocks.
9. IF a Heading_Block has an empty trimmed body, THEN THE Compiler SHALL skip the heading and record a warning containing the line number.
10. IF a line contains `::` with empty trimmed text on either side of the first `::`, THEN THE Compiler SHALL skip the line and record a warning containing the line number.
11. THE Compiler SHALL treat lines that match none of the three formats as ignorable text without a warning.
12. THE Compiler SHALL accept both `\n` and `\r\n` line endings and produce identical output for either.
13. FOR ALL Note bodies, THE Compiler SHALL return identical Card_Candidates, counts, and warnings on repeated calls with the same input (determinism property).
14. THE Compiler SHALL be a pure function that reads no storage and has no side effects.

### Requirement 6: Compile Command, Deck Placement, and Deduplication

**User Story:** As a student, I want compiling to add cards to a deck without duplicates, so that I can re-run it after editing a note.

#### Acceptance Criteria

1. WHEN the user submits `compile <note>`, THE App SHALL resolve the Note_Reference through the Note_Resolver and compile the resolved Note body.
2. WHEN the Notes_Module has a selected Note and the user clicks the Compile_Button, THE App SHALL compile that Note as `compile <note>` does.
3. IF the user clicks the Compile_Button while no Note is selected, THEN THE Notes_Module SHALL display an error message stating that no note is selected and SHALL NOT modify any stored data.
4. THE Notes_Module SHALL display the Compile_Button labeled `[C] Compile`.
5. WHEN a compile finishes, THE App SHALL make the Terminal the Active_Module so the CRYPT-CC_Log is visible.
6. THE App SHALL name the target Deck with the resolved Note's trimmed title.
7. WHEN a Deck exists whose trimmed name equals the target name case-insensitively, THE App SHALL add new cards to that Deck and SHALL NOT create a second Deck.
8. WHEN no such Deck exists and at least one new card is to be created, THE App SHALL create a Deck with the target name.
9. THE App SHALL create each new Flashcard with a unique `id`, the target `deckId`, `masteryLevel` 0, and default SM2_Fields.
10. WHEN a Card_Candidate has a Normalized_Front equal to the Normalized_Front of a Flashcard already in the target Deck or of an earlier Card_Candidate in the same compile, THE App SHALL skip the Card_Candidate and count it as a duplicate.
11. THE App SHALL leave every existing Flashcard, including its `masteryLevel` and SM2_Fields, unmodified by a compile.
12. WHEN a compile is repeated on an unchanged Note, THE App SHALL create zero Flashcards and zero Decks.
13. IF the Compiler returns zero Card_Candidates, THEN THE App SHALL create no Deck and SHALL print a warning in the CRYPT-CC_Log.
14. FOR ALL Note bodies, compiling twice SHALL leave stored Flashcards equal to compiling once (idempotence property).
15. THE App SHALL list the new Flashcards in the order the Compiler emitted them.

### Requirement 7: CRYPT-CC Summary Log

**User Story:** As a user, I want a compiler report, so that I know exactly what was created or skipped.

#### Acceptance Criteria

1. WHEN a compile finishes, THE Terminal SHALL write a CRYPT-CC_Log to the Output_Pane that begins with a header line containing the text `CRYPT-CC`.
2. THE CRYPT-CC_Log SHALL contain the target Deck name.
3. THE CRYPT-CC_Log SHALL contain the count of lines found for each of the formats `::`, `Q:/A:`, and `##`.
4. THE CRYPT-CC_Log SHALL contain the count of cards created and the count of duplicates skipped.
5. THE CRYPT-CC_Log SHALL contain one warning line per recorded warning, in line-number order, each containing the line number.
6. IF the Note_Resolver returns an ambiguity or not-found result, THEN THE Terminal SHALL display the error in the Output_Pane styled as an error line and SHALL NOT write a Deck or Flashcard.
7. THE Compiler summary formatter SHALL be a pure function whose output depends only on its inputs.
8. FOR ALL compile results, the cards-created count plus the duplicates-skipped count SHALL equal the number of Card_Candidates.

### Requirement 8: Starter Data Update

**User Story:** As a new user, I want a starter note that compiles into cards immediately, so that I can try the compiler out of the box.

#### Acceptance Criteria

1. THE Starter_Data SHALL include at least one Note whose body, when compiled, yields at least three Card_Candidates and zero warnings.
2. THE Starter_Data SHALL keep every existing starter Note `id`, title, and body unchanged.
3. THE Starter_Data SHALL add the compilable starter content as a new Note with a new unique `id`.
4. WHEN `ct84_initialized` is already set, THE App SHALL NOT add, change, or remove any Note, Deck, or Flashcard.
5. WHEN the compilable starter Note is compiled on a fresh installation, THE App SHALL create a Deck named after that Note's title.

### Requirement 9: SM-2 Scheduling

**User Story:** As a student, I want cards scheduled by spaced repetition, so that I review each card when recall is at risk.

#### Acceptance Criteria

1. THE Flashcard type SHALL include optional `interval` (integer, 0 or greater), `easeFactor` (number, 1.3 or greater), `repetitions` (integer, 0 or greater), and `nextReviewDate` (string `YYYY-MM-DD`).
2. THE App SHALL use the Rating as the Quality without conversion, because both are integers from 0 to 5.
3. WHEN the user rates a Flashcard with Quality 3 or greater, THE SM-2 function SHALL set `repetitions` to the prior value plus 1 and SHALL set `interval` to 1 when the new `repetitions` is 1, to 6 when the new `repetitions` is 2, and to `round(previous interval × prior easeFactor)` otherwise.
4. WHEN the user rates a Flashcard with Quality below 3, THE SM-2 function SHALL set `repetitions` to 0 and `interval` to 1.
5. WHEN the user rates a Flashcard, THE SM-2 function SHALL set `easeFactor` to `prior + (0.1 − (5 − Quality) × (0.08 + (5 − Quality) × 0.02))` and SHALL raise any result below 1.3 to 1.3.
6. WHEN the user rates a Flashcard, THE SM-2 function SHALL set `nextReviewDate` to Today plus `interval` days, computed in local time.
7. WHEN the user rates a Flashcard, THE App SHALL set `masteryLevel` to the Rating clamped to 0 to 5, as in v1, and SHALL persist the SM2_Fields in the same write.
8. THE SM-2 function SHALL be pure, taking the card, the Rating, and Today as parameters and returning the updated card.
9. FOR ALL cards and Ratings 0 to 5, the SM-2 function SHALL return `easeFactor` of at least 1.3, `interval` of at least 1, and `repetitions` of at least 0 (invariant property).
10. IF the SM-2 function receives a Rating outside 0 to 5 or a non-integer Rating, THEN THE SM-2 function SHALL clamp and round the Rating to an integer from 0 to 5 before computing.

### Requirement 10: Due Today Quiz

**User Story:** As a student, I want to quiz only the cards that are due, so that I spend time where it matters.

#### Acceptance Criteria

1. THE Cards_Module SHALL provide a `Due Today` quiz option for each Deck and a `Due Today (all decks)` option.
2. WHEN the user starts a Due_Today_Quiz, THE Cards_Module SHALL include exactly the Due_Cards of the selected scope, in randomized order.
3. THE due filter SHALL treat a Flashcard without `nextReviewDate` as due.
4. THE due filter SHALL treat a Flashcard whose `nextReviewDate` equals Today as due.
5. THE due filter SHALL treat a Flashcard whose `nextReviewDate` is after Today as not due.
6. IF the Due_Today_Quiz scope contains zero Due_Cards, THEN THE Cards_Module SHALL display a message stating that no cards are due and SHALL NOT start a quiz.
7. THE due filter SHALL be a pure function taking the card list and Today as parameters.
8. WHEN the existing full-deck quiz is started, THE Cards_Module SHALL include every card of the Deck as in v1.

### Requirement 11: ASCII Analytics Dashboard

**User Story:** As a student, I want a text dashboard of my activity and card state, so that I can see progress without leaving the terminal.

#### Acceptance Criteria

1. WHEN the user submits `stats` or clicks `[F6] Stats`, THE Stats_Module SHALL become the Active_Module.
2. THE Top_Bar SHALL display the button `[F6] Stats` after `[F5] Sound`.
3. THE Dashboard SHALL render only text characters in a monospace layout, with no canvas element and no image.
4. THE Dashboard SHALL render bars using the character `#` for filled cells and `.` for empty cells, with a fixed bar width of 20 cells.
5. THE Dashboard SHALL contain a focus activity section with one bar per day for the 7 local calendar days ending on Today, oldest first, each labeled with the `YYYY-MM-DD` date and the total focus minutes.
6. THE Dashboard SHALL compute daily focus minutes by summing `workMinutes` of Session_Records whose local `startTime` date equals that day.
7. THE Dashboard SHALL scale each bar in a section as `round(value / maxValue × 20)` filled cells, where `maxValue` is the largest value in that section, and SHALL render 0 filled cells when `maxValue` is 0.
8. THE Dashboard SHALL render a filled cell count of at least 1 for any non-zero value.
9. THE Dashboard SHALL contain a mastery section with one bar per Mastery_Level 0 to 5 across all Flashcards, each labeled with the level and card count.
10. THE Dashboard SHALL contain a due-card section showing the count of Due_Cards due Today, the count of Overdue_Cards, and the total count of Flashcards.
11. IF the Session_Records list is empty, THEN THE Dashboard SHALL display the line `NO FOCUS SESSIONS RECORDED` in place of the focus bars.
12. IF no Flashcards exist, THEN THE Dashboard SHALL display the line `NO CARDS IN ANY DECK` in place of the mastery bars and SHALL display zero for every due-card count.
13. THE Dashboard builder SHALL be a pure function taking Session_Records, Flashcards, and Today as parameters.
14. THE App SHALL derive Today from the system clock in local time and SHALL derive day boundaries at local midnight.
15. FOR ALL inputs, THE Dashboard builder SHALL return identical output on repeated calls with the same arguments (determinism property).
16. FOR ALL Flashcard lists, the sum of the mastery section counts SHALL equal the total Flashcard count.
17. THE Stats_Module SHALL provide a close control that returns to the Terminal.

### Requirement 12: Shell Listing and Display

**User Story:** As a power user, I want `ls` and `cat`, so that I can browse and read notes from the prompt.

#### Acceptance Criteria

1. WHEN the user submits `ls`, THE Terminal SHALL print a `NOTES` section with one line per Note showing the first 8 characters of its id, its title, and its tags, ordered by creation timestamp ascending.
2. WHEN the user submits `ls`, THE Terminal SHALL print a `DECKS` section with one line per Deck showing its name and its Flashcard count, ordered by name ascending case-insensitively.
3. IF there are no Notes or no Decks, THEN THE Terminal SHALL print `(none)` under the corresponding section heading.
4. WHEN the user submits `cat <title>`, THE Terminal SHALL resolve the Note_Reference through the Note_Resolver and print the Note title, tags, creation timestamp, and body, one body line per output line.
5. IF the Note_Resolver returns an ambiguity or not-found result for `cat`, THEN THE Terminal SHALL print the error as in Requirement 4.
6. THE Terminal SHALL render Note text in the Output_Pane as text nodes and SHALL NOT interpret Note text as HTML.

### Requirement 13: Cross-Search with Highlighting

**User Story:** As a power user, I want `grep` across notes and cards, so that I can find any fact quickly.

#### Acceptance Criteria

1. WHEN the user submits `grep <query>`, THE Search_Engine SHALL match the query as a literal case-insensitive substring and SHALL NOT interpret the query as a regular expression.
2. THE Search_Engine SHALL search Note title, Note body, Note tags, Flashcard front, and Flashcard back.
3. THE Search_Engine SHALL return one result line per matching Note body line, Note title, Note tag line, Flashcard front, or Flashcard back, each prefixed with a source label that names the Note title or Deck name.
4. THE Search_Engine SHALL return results with Notes first, then Flashcards, each group in storage order.
5. THE Search_Engine SHALL split each result line into alternating plain and match segments, covering every non-overlapping occurrence from left to right.
6. THE Output_Pane SHALL render each match segment as a Highlight_Segment element with a dedicated CSS class that inverts foreground and background colors using the active Theme color.
7. THE Output_Pane SHALL render plain and match segments as React text children and SHALL NOT use `dangerouslySetInnerHTML` or any HTML string injection.
8. IF the query matches nothing, THEN THE Terminal SHALL print the line `grep: no matches for "<query>"`.
9. THE Terminal SHALL limit `grep` output to 50 result lines and SHALL print a final line stating the number of additional matches omitted when more than 50 exist.
10. FOR ALL texts and queries, concatenating the segments produced by the Search_Engine SHALL reproduce the original text exactly (round-trip property).
11. FOR ALL texts and non-empty queries, every match segment SHALL equal the query when compared case-insensitively.
12. THE OutputLine type SHALL gain only optional fields so that existing OutputLine values remain valid.

### Requirement 14: Command History

**User Story:** As a power user, I want Up and Down to recall previous commands, so that I can repeat work quickly.

#### Acceptance Criteria

1. WHEN the user submits a non-empty Command_Line, THE Command_Input SHALL append the Command_Line to the Command_History.
2. IF a submitted Command_Line equals the most recent Command_History entry, THEN THE Command_Input SHALL NOT append a duplicate entry.
3. WHEN the user presses the Up arrow key and the Command_History is non-empty, THE Command_Input SHALL replace its text with the previous Command_History entry.
4. WHEN the user presses the Up arrow key for the first time after a submission, THE Command_Input SHALL store the current Draft before replacing the text.
5. WHILE the Command_Input shows the oldest Command_History entry, THE Command_Input SHALL keep that entry when the user presses the Up arrow key.
6. WHEN the user presses the Down arrow key while browsing history, THE Command_Input SHALL show the next more recent entry.
7. WHEN the user presses the Down arrow key while showing the most recent entry, THE Command_Input SHALL restore the stored Draft.
8. WHEN the user presses the Down arrow key while not browsing history, THE Command_Input SHALL leave its text unchanged.
9. WHEN the user submits a Command_Line, THE Command_Input SHALL reset the browsing position and clear the stored Draft.
10. THE App SHALL persist the 50 most recent Command_History entries to `localStorage` under the key `ct84_history`.
11. WHEN the App loads, THE App SHALL read `ct84_history` and restore the History_Ring.
12. IF `ct84_history` is missing, unparsable, or not an array of strings, THEN THE App SHALL start with an empty Command_History.
13. WHEN the History_Ring exceeds 50 entries, THE App SHALL discard the oldest entries.
14. THE `export` command SHALL exclude `ct84_history` from the JSON_Backup, so that the JSON_Backup schema is unchanged by history.
15. THE history navigation logic SHALL be a pure function taking the history list, the browsing position, the Draft, and the key direction, and returning the new text and position.

### Requirement 15: Tab Completion

**User Story:** As a power user, I want Tab to complete command names, so that I type fewer characters.

#### Acceptance Criteria

1. WHEN the user presses Tab while the Command_Input text, without leading whitespace, contains no whitespace, THE Completer SHALL compute the registered Command_Names that start with that text, compared case-insensitively.
2. WHEN exactly one Command_Name matches, THE Command_Input SHALL replace its text with that Command_Name followed by a single space if the command takes arguments, and without a trailing space otherwise.
3. WHEN more than one Command_Name matches, THE Command_Input SHALL replace its text with the longest common prefix of the matches if that prefix is longer than the current text.
4. WHEN more than one Command_Name matches, THE Terminal SHALL print the matching Command_Names in a single output line, sorted alphabetically.
5. WHEN no Command_Name matches, THE Command_Input SHALL leave its text unchanged and SHALL print no output.
6. WHILE the Command_Input text is empty, THE Command_Input SHALL leave its text unchanged when Tab is pressed.
7. WHILE the Command_Input text contains whitespace, THE Command_Input SHALL leave its text unchanged when Tab is pressed.
8. WHEN Tab is pressed, THE Command_Input SHALL prevent the browser default focus change.
9. THE Completer SHALL be a pure function taking the input text and the list of Command_Names and returning the new text and the candidate list.
10. FOR ALL registered Command_Names, completing the full name SHALL return that name unchanged (idempotence property).

### Requirement 16: Dual-Input Mapping and Help

**User Story:** As a user, I want every new feature reachable by command and, where specified, by button, so that the dual-input rule holds.

#### Acceptance Criteria

1. THE App SHALL reach the Stats_Module by the typed command `stats` and by the button `[F6] Stats`.
2. THE App SHALL reach the compiler by the typed command `compile <note>` and by the Compile_Button inside the Notes_Module.
3. THE App SHALL provide `ls`, `cat`, and `grep` as command-only features without a Top_Bar button.
4. THE App SHALL treat command history and Tab completion as keyboard behaviors of the Command_Input that need no button or command.
5. THE App SHALL list `compile`, `stats`, `ls`, `cat`, and `grep` in `COMMAND_LIST` with a one-line description each, in addition to the ten v1 entries.
6. WHEN the user submits `help`, THE Terminal SHALL print every `COMMAND_LIST` entry including the five v2 entries and SHALL show the argument placeholder for `compile`, `cat`, and `grep`.
7. THE Steering_File controls table SHALL be updated during implementation with rows for `stats` (`[F6] Stats`), `compile` (`[C] Compile` in the Notes_Module), and `ls`, `cat`, `grep` (command only).
8. THE Steering_File update SHALL leave the ten v1 rows and every other section unchanged.
9. WHEN a Top_Bar button for a module is clicked, THE Terminal SHALL activate the module identically to typing the corresponding command, as in v1.

### Requirement 17: Automated Tests and Build

**User Story:** As a maintainer, I want tests and a clean build, so that v2 is verifiably correct and deployable.

#### Acceptance Criteria

1. THE project SHALL include unit tests and fast-check property tests for the Compiler parsing logic.
2. THE project SHALL include unit tests and fast-check property tests for the SM-2 function and the due filter.
3. THE project SHALL include unit tests and fast-check property tests for the Dashboard builder and its bar scaling.
4. THE project SHALL include unit tests and fast-check property tests for the Search_Engine, the Note_Resolver, the history navigation function, the Completer, and the argument parser.
5. THE project SHALL include a round-trip test for JSON_Backup export and import with and without SM2_Fields, and a test that imports a v1_Backup.
6. THE new tests SHALL use only the already-installed vitest and fast-check packages and SHALL pass the injectable Today value instead of reading the system clock.
7. WHEN `npm.cmd run build` is executed, THE build SHALL finish with zero TypeScript errors and zero unresolved imports and SHALL produce a static output suitable for GitHub Pages.
8. WHEN `npx.cmd vitest --run` is executed, THE test run SHALL finish with zero failures and SHALL include the 75 existing tests unchanged.

### Requirement 18: Environment Notes

**User Story:** As a developer on this machine, I want the correct command names recorded, so that scripts run under PowerShell.

#### Acceptance Criteria

1. THE project documentation and task commands SHALL invoke Node tooling as `npm.cmd` and `npx.cmd`.
2. THE project documentation SHALL state that `npm.cmd` and `npx.cmd` are required on the development machine because PowerShell script execution restricts `npm.ps1` and `npx.ps1`.
