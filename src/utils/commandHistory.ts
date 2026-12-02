import { STORAGE_KEYS } from '../data/types';
import { readJson, writeJson } from './storage';

/** Maximum number of entries kept in the History_Ring. Requirement 14.10, 14.13 */
export const MAX_HISTORY = 50;

/**
 * Browsing state. `position` is an index into the history array (0 = oldest),
 * or null when not browsing. `draft` is the text saved when browsing began.
 */
export interface HistoryState {
  position: number | null;
  draft: string;
}

/**
 * Appends `entry` to `history`, returning a new array.
 * Empty entries and entries equal to the most recent one are skipped.
 * Oldest entries are discarded beyond 50. Requirements 14.1, 14.2, 14.13
 */
export function appendHistory(history: string[], entry: string): string[] {
  if (entry === '') return history;
  if (history.length > 0 && history[history.length - 1] === entry) return history;
  const next = [...history, entry];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

/**
 * Pure Up/Down navigation reducer. Requirements 14.3-14.8, 14.15
 */
export function navigateHistory(
  history: string[],
  state: HistoryState,
  currentText: string,
  direction: 'up' | 'down',
): { text: string; state: HistoryState } {
  const unchanged = { text: currentText, state };

  if (direction === 'up') {
    if (history.length === 0) return unchanged;
    if (state.position === null || state.position > history.length - 1) {
      const position = history.length - 1;
      return { text: history[position], state: { position, draft: currentText } };
    }
    const position = Math.max(0, state.position - 1);
    return { text: history[position], state: { position, draft: state.draft } };
  }

  // direction === 'down'
  if (state.position === null) return unchanged;
  if (state.position >= history.length - 1) {
    return { text: state.draft, state: { position: null, draft: '' } };
  }
  const position = state.position + 1;
  return { text: history[position], state: { position, draft: state.draft } };
}

/**
 * Reads the persisted history. Returns [] when the key is missing, unparsable,
 * or not an array of strings. Requirements 14.11, 14.12
 */
export function loadHistory(): string[] {
  const value = readJson<unknown>(STORAGE_KEYS.history, []);
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) return [];
  const list = value as string[];
  return list.length > MAX_HISTORY ? list.slice(list.length - MAX_HISTORY) : list;
}

/**
 * Persists the 50 most recent entries. Requirement 14.10
 */
export function saveHistory(history: string[]): void {
  const capped =
    history.length > MAX_HISTORY ? history.slice(history.length - MAX_HISTORY) : history;
  writeJson(STORAGE_KEYS.history, capped);
}
