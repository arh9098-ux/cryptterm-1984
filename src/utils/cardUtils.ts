import { type Deck, type Flashcard, STORAGE_KEYS } from '../data/types';
import { readJson, writeJson } from './storage';
import { applySm2 } from './sm2';

/**
 * Creates a new Deck, appends it to ct84_decks, and returns it.
 * Requirements: 8.2, 8.3
 */
export function createDeck(name: string): Deck {
  const deck: Deck = {
    id: crypto.randomUUID(),
    name,
    createdAt: new Date().toISOString(),
  };

  const decks = readJson<Deck[]>(STORAGE_KEYS.decks, []);
  decks.push(deck);
  writeJson(STORAGE_KEYS.decks, decks);

  return deck;
}

/**
 * Removes the deck with the given id and cascade-deletes all flashcards
 * belonging to it.
 * Requirements: 8.4
 */
export function deleteDeck(deckId: string): void {
  const decks = readJson<Deck[]>(STORAGE_KEYS.decks, []);
  writeJson(
    STORAGE_KEYS.decks,
    decks.filter((d) => d.id !== deckId),
  );

  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  writeJson(
    STORAGE_KEYS.flashcards,
    cards.filter((c) => c.deckId !== deckId),
  );
}

/**
 * Creates a new Flashcard with masteryLevel 0, appends it to ct84_flashcards,
 * and returns it.
 * Requirements: 8.5, 8.6
 */
export function createFlashcard(input: {
  deckId: string;
  front: string;
  back: string;
}): Flashcard {
  const card: Flashcard = {
    id: crypto.randomUUID(),
    deckId: input.deckId,
    front: input.front,
    back: input.back,
    masteryLevel: 0,
  };

  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  cards.push(card);
  writeJson(STORAGE_KEYS.flashcards, cards);

  return card;
}

/**
 * Removes the flashcard with the given id from ct84_flashcards.
 * Requirements: 8.6
 */
export function deleteFlashcard(id: string): void {
  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  writeJson(
    STORAGE_KEYS.flashcards,
    cards.filter((c) => c.id !== id),
  );
}

/**
 * Clamps and rounds a mastery rating to the range [0, 5].
 * Pure function — no side effects.
 * Requirements: 8.8
 */
export function clampMastery(n: number): number {
  return Math.min(5, Math.max(0, Math.round(n)));
}

/**
 * Updates the masteryLevel of the flashcard with the given id.
 * The rating is passed through clampMastery before being stored.
 * Requirements: 8.8, 8.9
 */
export function updateMasteryLevel(id: string, rating: number): void {
  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  const index = cards.findIndex((c) => c.id === id);
  if (index === -1) return;

  cards[index] = { ...cards[index], masteryLevel: clampMastery(rating) };
  writeJson(STORAGE_KEYS.flashcards, cards);
}

/**
 * Rates a flashcard: applies an SM-2 step and sets masteryLevel to the clamped
 * rating, persisting everything in a single write. No-op if the id is unknown.
 * Requirements: 2.1, 2.6, 9.7
 */
export function rateFlashcard(id: string, rating: number, today: string): void {
  const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
  const index = cards.findIndex((c) => c.id === id);
  if (index === -1) return;

  const safeRating = Number.isNaN(rating) ? 0 : rating;
  cards[index] = {
    ...applySm2(cards[index], safeRating, today),
    masteryLevel: clampMastery(safeRating),
  };
  writeJson(STORAGE_KEYS.flashcards, cards);
}

/**
 * Returns a new array containing the same cards in a randomly shuffled order.
 * Uses Fisher-Yates; does not mutate the input array.
 * Requirements: 8.9
 */
export function shuffleCards(cards: Flashcard[]): Flashcard[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Counts how many cards are at each mastery level 0–5.
 * Returns an object with keys 0 through 5, all present even when count is 0.
 * Requirements: 8.9
 */
export function computeDeckStats(
  cards: Flashcard[],
): Record<0 | 1 | 2 | 3 | 4 | 5, number> {
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const card of cards) {
    const level = clampMastery(card.masteryLevel) as 0 | 1 | 2 | 3 | 4 | 5;
    counts[level]++;
  }
  return counts;
}
