import {
  STARTER_NOTES,
  STARTER_DECK,
  STARTER_FLASHCARDS,
  STARTER_PRESET,
} from '../data/defaultContent';
import { STORAGE_KEYS } from '../data/types';
import { writeJson } from './storage';

/**
 * Seeds localStorage with starter notes, a starter deck, starter flashcards,
 * and a starter Pomodoro preset on the very first run.
 *
 * Idempotent: once `ct84_initialized` is set the function returns immediately
 * on every subsequent call, so it is safe to call at app startup unconditionally.
 *
 * Requirements 9.1, 9.5
 */
export function initStarterData(): void {
  if (localStorage.getItem(STORAGE_KEYS.initialized)) return;

  writeJson(STORAGE_KEYS.notes, STARTER_NOTES);
  writeJson(STORAGE_KEYS.decks, [STARTER_DECK]);
  writeJson(STORAGE_KEYS.flashcards, STARTER_FLASHCARDS);
  writeJson(STORAGE_KEYS.presets, [STARTER_PRESET]);

  localStorage.setItem(STORAGE_KEYS.initialized, '1');
}
