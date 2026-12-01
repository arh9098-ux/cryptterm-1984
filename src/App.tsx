import { useEffect, useState, useCallback, useRef } from 'react';
import { BiosScreen } from './components/BiosScreen';
import Terminal from './components/Terminal';
import { isStorageAvailable, loadAllData, saveAllData } from './utils/storage';
import { initStarterData } from './utils/starterData';
import { buildRouter } from './utils/commandRouter';
import { exportToJson, importFromJson } from './utils/exportImport';
import * as audioEngine from './utils/audioEngine';
import { STORAGE_KEYS, THEME_COLORS } from './data/types';
import { COMMAND_LIST } from './data/commands';
import type { Theme, ActiveModule, OutputLine } from './data/types';

function newLine(text: string, isError?: boolean): OutputLine {
  return { id: crypto.randomUUID(), text, isError };
}

function welcomeLines(): OutputLine[] {
  return [
    '+------------------------------------------+',
    '|   C R Y P T T E R M    1 9 8 4           |',
    '|   STUDY WORKSTATION // OFFLINE // READY  |',
    '+------------------------------------------+',
    "Type 'help' for commands or click [F1]-[F5] above",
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
      const helpLines = COMMAND_LIST.map(c =>
        newLine(`  ${c.name.padEnd(10)} — ${c.description}`)
      );
      setLines(prev => [...prev, newLine('Available commands:'), ...helpLines]);
    },
    scanlines: () => setScanlines(prev => !prev),
    export:    () => exportToJson(loadAllData()),
    import:    () => fileInputRef.current?.click(),
    clear:     () => setLines([]),
  });

  const handleCommand = useCallback((input: string) => {
    const echo = newLine(`> ${input}`);
    setLines(prev => [...prev, echo]);

    const result = router(input);

    if (!result.matched) {
      setLines(prev => [...prev, newLine(result.errorMessage ?? '[ERROR] Unknown command.', true)]);
    }

    if (audioEnabled) {
      audioEngine.resume().then(() => audioEngine.playBeep());
    }
  // router is rebuilt on every render from stable state setters, so it's safe to omit.
  // audioEnabled is captured by value here via the closure from state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioEnabled]);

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
    />
    </>
  );
}

export default App;
