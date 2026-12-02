import {
  type AppSettings,
  type JsonBackup,
  STORAGE_KEYS,
} from '../data/types';

// ---- Error type ----------------------------------------------------------------

/**
 * Thrown by writeJson when localStorage rejects a write due to quota exhaustion.
 * Requirement 13.4
 */
export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

// ---- Availability check --------------------------------------------------------

/**
 * Returns true if localStorage is accessible and both reads and writes work.
 * Any exception (SecurityError, private-browsing restriction, etc.) yields false.
 * Requirement 13.4
 */
export function isStorageAvailable(): boolean {
  const TEST_KEY = '__ct84_test__';
  try {
    localStorage.setItem(TEST_KEY, '1');
    const readBack = localStorage.getItem(TEST_KEY);
    localStorage.removeItem(TEST_KEY);
    return readBack === '1';
  } catch {
    return false;
  }
}

// ---- Generic typed I/O ---------------------------------------------------------

/**
 * Reads and JSON-parses the value stored at `key`.
 * Returns `fallback` when the key is absent, the stored value is null,
 * or JSON.parse throws.
 * Requirement 13.1, 13.2
 */
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * JSON-serialises `value` and writes it to `key`.
 * Catches a QuotaExceededError DOMException and re-throws it as a StorageError.
 * Requirement 13.1, 13.4
 */
export function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new StorageError(
        `localStorage quota exceeded while writing key "${key}". ` +
          'Free up space by exporting and clearing old data.',
      );
    }
    throw err;
  }
}

// ---- Default values ------------------------------------------------------------

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'green',
  scanlines: false,
  audioEnabled: false,
};

// ---- App-level convenience -----------------------------------------------------

/**
 * Reads every ct84_* key and assembles a complete JsonBackup.
 * Missing or unparseable keys fall back to sensible defaults (empty arrays,
 * default settings).
 * Requirement 13.1, 13.2
 */
export function loadAllData(): JsonBackup {
  // Settings are stored as individual scalar keys; reconstruct the object.
  // Theme is stored as a plain string (see saveAllData), not JSON.
  let themeRaw: string | null = null;
  try {
    themeRaw = localStorage.getItem(STORAGE_KEYS.theme);
  } catch {
    themeRaw = null;
  }
  const theme: AppSettings['theme'] =
    themeRaw === 'green' || themeRaw === 'amber' || themeRaw === 'ghost'
      ? themeRaw
      : DEFAULT_SETTINGS.theme;
  const scanlinesRaw = localStorage.getItem(STORAGE_KEYS.scanlines);
  const scanlines = scanlinesRaw === '1';
  const audioRaw = localStorage.getItem(STORAGE_KEYS.audio);
  const audioEnabled = audioRaw === '1';

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { theme, scanlines, audioEnabled },
    notes: readJson(STORAGE_KEYS.notes, []),
    presets: readJson(STORAGE_KEYS.presets, []),
    sessions: readJson(STORAGE_KEYS.sessions, []),
    decks: readJson(STORAGE_KEYS.decks, []),
    flashcards: readJson(STORAGE_KEYS.flashcards, []),
  };
}

/**
 * Writes every field of `backup` to its respective localStorage key.
 * Requirement 13.1
 */
export function saveAllData(backup: JsonBackup): void {
  const { settings, notes, presets, sessions, decks, flashcards } = backup;

  // Scalar settings stored as plain strings, not JSON objects, so they remain
  // readable by the parts of the app that access them directly (e.g. theme on boot).
  localStorage.setItem(STORAGE_KEYS.theme, settings.theme);
  localStorage.setItem(STORAGE_KEYS.scanlines, settings.scanlines ? '1' : '0');
  localStorage.setItem(STORAGE_KEYS.audio, settings.audioEnabled ? '1' : '0');

  writeJson(STORAGE_KEYS.notes, notes);
  writeJson(STORAGE_KEYS.presets, presets);
  writeJson(STORAGE_KEYS.sessions, sessions);
  writeJson(STORAGE_KEYS.decks, decks);
  writeJson(STORAGE_KEYS.flashcards, flashcards);
}
