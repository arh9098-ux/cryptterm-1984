// Single shared entry point for the `compile` command and the [C] Compile button.

import { STORAGE_KEYS, type Deck, type Flashcard, type Note } from '../data/types';
import { compileNoteBody } from './compiler';
import { applyCompile, formatCryptCcLog } from './compileLog';
import { readJson, writeJson } from './storage';

/**
 * Compiles a note into flashcards, persists any new deck and cards,
 * and returns the CRYPT-CC log lines. Writes nothing when no new cards result.
 */
export function compileAndStore(note: Note): string[] {
  const decks = readJson<Deck[]>(STORAGE_KEYS.decks, []);
  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);

  const result = compileNoteBody(note.body);
  const applied = applyCompile(note.title, result.candidates, decks, cards);

  if (applied.createdCards.length > 0) {
    if (applied.newDeck) {
      writeJson(STORAGE_KEYS.decks, [...decks, applied.newDeck]);
    }
    writeJson(STORAGE_KEYS.flashcards, [...cards, ...applied.createdCards]);
  }

  return formatCryptCcLog(
    applied.deckName,
    result.counts,
    applied.createdCards.length,
    applied.duplicateCount,
    result.warnings,
  );
}
