import { useEffect, useState, useCallback, useRef } from 'react';
import { BiosScreen } from './components/BiosScreen';
import Terminal from './components/Terminal';
import { isStorageAvailable, loadAllData, saveAllData, readJson } from './utils/storage';
import { parseCommandLine } from './utils/commandArgs';
import { formatLs, formatCat } from './utils/shellList';
import { resolveNote } from './utils/noteResolver';
import { grepSearch, limitGrepHits } from './utils/shellSearch';
import { compileAndStore } from './utils/compileRunner';
import { initStarterData } from './utils/starterData';
import { buildRouter } from './utils/commandRouter';
import { exportToJson, importFromJson } from './utils/exportImport';
import * as audioEngine from './utils/audioEngine';
import { STORAGE_KEYS, THEME_COLORS } from './data/types';
import { COMMAND_LIST } from './data/commands';
import type { Theme, ActiveModule, OutputLine, Note, Deck, Flashcard, TextSegment } from './data/types';

function newLine(text: string, isError?: boolean): OutputLine {
  return { id: crypto.randomUUID(), text, isError };
}

/** Commands that take arguments; dispatched before the v1 router. */
const ARG_COMMANDS: ReadonlySet<string> = new Set(['compile', 'cat', 'grep']);

type AppendLines = (lines: OutputLine[]) => void;

/** Resolve a note reference against fresh storage; prints one error line on failure. */
function resolveFromStorage(ref: string, append: AppendLines): Note | null {
  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  const result = resolveNote(notes, ref);
  if (result.kind === 'found') return result.note;
  if (result.kind === 'ambiguous') {
    const list = result.candidates.map(c => `${c.title} (${c.idPrefix})`).join(', ');
    append([newLine(`[ERROR] ambiguous note reference "${ref}": ${list}`, true)]);
  } else {
    append([newLine(`[ERROR] note not found: "${ref}"`, true)]);
  }
  return null;
}

/** Single shared compile path used by the `compile` command and the Notes [C] button. */
function runCompile(note: Note, append: AppendLines, showTerminal: () => void): void {
  append(compileAndStore(note).map(text => newLine(text)));
  showTerminal();
}

function handleCompile(args: string, append: AppendLines, showTerminal: () => void): void {
  const ref = args.trim();
  if (ref === '') {
    append([newLine('[ERROR] usage: compile <note>', true)]);
    return;
  }
  const note = resolveFromStorage(ref, append);
  if (note) runCompile(note, append, showTerminal);
}

/** Handler for the Notes [C] Compile button. */
export function compileNoteById(
  noteId: string,
  append: AppendLines,
  showTerminal: () => void,
): void {
  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  const note = notes.find(n => n.id === noteId);
  if (!note) {
    append([newLine(`[ERROR] note not found: "${noteId}"`, true)]);
    showTerminal();
    return;
  }
  runCompile(note, append, showTerminal);
}

function handleCat(args: string, append: AppendLines): void {
  const ref = args.trim();
  if (ref === '') {
    append([newLine('[ERROR] usage: cat <title>', true)]);
    return;
  }
  const note = resolveFromStorage(ref, append);
  if (note) append(formatCat(note).map(text => newLine(text)));
}

function handleGrep(args: string, append: AppendLines): void {
  if (args === '') {
    append([newLine('[ERROR] usage: grep <query>', true)]);
    return;
  }
  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  const flashcards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  const decks = readJson<Deck[]>(STORAGE_KEYS.decks, []);
  const decksById = new Map<string, Deck>(decks.map(d => [d.id, d]));

  const hits = grepSearch(notes, flashcards, decksById, args);
  if (hits.length === 0) {
    append([newLine(`grep: no matches for "${args}"`)]);
    return;
  }

  const { shown, omitted } = limitGrepHits(hits, 50);
  const lines: OutputLine[] = shown.map(hit => {
    const segments: TextSegment[] = [
      { text: `${hit.source}: `, highlight: false },
      ...hit.segments,
    ];
    return {
      id: crypto.randomUUID(),
      text: segments.map(s => s.text).join(''),
      segments,
    };
  });
  if (omitted > 0) {
    lines.push(newLine(`... ${omitted} more matches omitted`));
  }
  append(lines);
}

function dispatchArgCommand(
  name: string,
  args: string,
  append: AppendLines,
  showTerminal: () => void,
): void {
  switch (name) {
    case 'compile': return handleCompile(args, append, showTerminal);
    case 'cat': return handleCat(args, append);
    case 'grep': return handleGrep(args, append);
  }
}

function welcomeLines(): OutputLine[] {
  return [
    '+------------------------------------------+',
    '|   C R Y P T T E R M    1 9 8 4           |',
    '|   STUDY WORKSTATION // OFFLINE // READY  |',
    '+------------------------------------------+',
    "Type 'help' for commands or click [F1]-[F6] above",
    '',
  ].map(text => newLine(text));
}

function App() {
  const [biosComplete, setBiosComplete] = useState(false);
  const [activeModule, setActiveModule] = useState<ActiveModule>('terminal');
  const [theme, setTheme] = useState<Theme>('green');
  const [scanlines, setScanlines] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [lines, setLines] = useState<OutputLine[]>(welcomeLines);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const backup = await importFromJson(file);
      saveAllData(backup);
      setTheme(backup.settings.theme);
      setScanlines(backup.settings.scanlines);
      setAudioEnabled(backup.settings.audioEnabled);
      setLines(prev => [...prev, newLine('[OK] Backup imported successfully.')]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import failed.';
      setLines(prev => [...prev, newLine(`[ERROR] ${msg}`, true)]);
    } finally {
      input.value = '';
    }
  }, []);

  // ---- Mount: check storage, seed data, read persisted settings ----
  useEffect(() => {
    if (!isStorageAvailable()) {
      setLines(prev => [...prev, newLine('[WARN] localStorage unavailable. Data will not persist.', true)]);
    }

    initStarterData();

    const persistedTheme = (localStorage.getItem(STORAGE_KEYS.theme) as Theme) || 'green';
    const persistedScanlines = localStorage.getItem(STORAGE_KEYS.scanlines) === '1';
    const persistedAudio = localStorage.getItem(STORAGE_KEYS.audio) === '1';

    setTheme(persistedTheme);
    setScanlines(persistedScanlines);
    setAudioEnabled(persistedAudio);
    audioEngine.setEnabled(persistedAudio);
  }, []);

  // ---- Persist theme on change ----
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  // ---- Apply theme color globally (BiosScreen, body, Terminal) ----
  useEffect(() => {
    document.documentElement.style.setProperty('--theme-color', THEME_COLORS[theme]);
  }, [theme]);

  // ---- Persist scanlines on change ----
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.scanlines, scanlines ? '1' : '0');
  }, [scanlines]);

  // ---- Persist audio on change ----
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.audio, audioEnabled ? '1' : '0');
    audioEngine.setEnabled(audioEnabled);
  }, [audioEnabled]);

  // ---- Command router ----
  const router = buildRouter({
    notes:     () => setActiveModule('notes'),
    focus:     () => setActiveModule('focus'),
    cards:     () => setActiveModule('cards'),
    theme:     () => setActiveModule('theme'),
    sound:     () => setActiveModule('sound'),
    help:      () => {
      const labels = COMMAND_LIST.map(c => c.name + (c.args ? ' ' + c.args : ''));
      const width = Math.max(...labels.map(l => l.length)) + 2;
      const helpLines = COMMAND_LIST.map((c, i) =>
        newLine(`  ${labels[i].padEnd(width)}— ${c.description}`)
      );
      setLines(prev => [...prev, newLine('Available commands:'), ...helpLines]);
    },
    scanlines: () => setScanlines(prev => !prev),
    export:    () => exportToJson(loadAllData()),
    import:    () => fileInputRef.current?.click(),
    clear:     () => setLines([]),
    stats:     () => setActiveModule('stats'),
    ls:        () => {
      const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
      const decks = readJson<Deck[]>(STORAGE_KEYS.decks, []);
      const flashcards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
      setLines(prev => [...prev, ...formatLs(notes, decks, flashcards).map(t => newLine(t))]);
    },
  });

  const handleCommand = useCallback((input: string) => {
    const echo = newLine(`> ${input}`);
    setLines(prev => [...prev, echo]);

    const parsed = parseCommandLine(input);

    if (ARG_COMMANDS.has(parsed.name)) {
      dispatchArgCommand(
        parsed.name,
        parsed.args,
        out => setLines(prev => [...prev, ...out]),
        () => setActiveModule('terminal'),
      );
    } else {
      const result = router(input);

      if (!result.matched) {
        setLines(prev => [...prev, newLine(result.errorMessage ?? '[ERROR] Unknown command.', true)]);
      }
    }

    if (audioEnabled) {
      audioEngine.resume().then(() => audioEngine.playBeep());
    }
  // router is rebuilt on every render from stable state setters, so it's safe to omit.
  // audioEnabled is captured by value here via the closure from state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioEnabled]);

  // Notes [C] Compile button handler.
  const onCompile = useCallback((noteId: string) => {
    compileNoteById(
      noteId,
      out => setLines(prev => [...prev, ...out]),
      () => setActiveModule('terminal'),
    );
  }, []);

  // Tab completion with multiple matches: one plain line of sorted candidates.
  const onShowCandidates = useCallback((candidates: string[]) => {
    setLines(prev => [...prev, newLine(candidates.join('  '))]);
  }, []);

  // ---- Render ----
  if (!biosComplete) {
    return (
      <BiosScreen
        onComplete={() => setBiosComplete(true)}
        theme={theme}
        audioEnabled={audioEnabled}
      />
    );
  }

  return (
    <>
    <input
      ref={fileInputRef}
      type="file"
      accept=".json"
      style={{ display: 'none' }}
      onChange={handleImportFile}
    />
    <Terminal
      theme={theme}
      scanlines={scanlines}
      activeModule={activeModule}
      lines={lines}
      onCommand={handleCommand}
      onActivate={setActiveModule}
      onModuleClose={() => setActiveModule('terminal')}
      currentTheme={theme}
      onThemeSelect={(t: Theme) => setTheme(t)}
      audioEnabled={audioEnabled}
      onAudioToggle={() => setAudioEnabled(prev => !prev)}
      onCompile={onCompile}
      onShowCandidates={onShowCandidates}
    />
    </>
  );
}

export default App;
