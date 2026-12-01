import { describe, it, expect, beforeEach, vi } from 'vitest';
import fc from 'fast-check';
import {
  createDeck,
  deleteDeck,
  createFlashcard,
  deleteFlashcard,
  clampMastery,
  updateMasteryLevel,
  shuffleCards,
  computeDeckStats,
} from './cardUtils';
import { readJson } from './storage';
import { STORAGE_KEYS, type Deck, type Flashcard } from '../data/types';

// ── localStorage stub ─────────────────────────────────────────────────────────
// Node 26 ships a built-in `localStorage` stub that is undefined when no
// --localstorage-file flag is provided, and it is non-configurable so jsdom
// cannot override it. We provide a minimal in-memory implementation instead.

function makeLocalStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() { return Object.keys(store).length; },
    key: (n: number) => Object.keys(store)[n] ?? null,
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { store = {}; },
  };
}

const fakeStorage = makeLocalStorage();
vi.stubGlobal('localStorage', fakeStorage);

beforeEach(() => {
  fakeStorage.clear();
});

// ── createDeck ────────────────────────────────────────────────────────────────

describe('createDeck', () => {
  it('returns a deck with the supplied name', () => {
    const deck = createDeck('My Deck');
    expect(deck.name).toBe('My Deck');
  });

  it('assigns a non-empty UUID id', () => {
    const deck = createDeck('Test');
    expect(deck.id).toBeTruthy();
    expect(deck.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('assigns a valid ISO 8601 createdAt', () => {
    const before = new Date().toISOString();
    const deck = createDeck('Test');
    const after = new Date().toISOString();
    expect(deck.createdAt >= before).toBe(true);
    expect(deck.createdAt <= after).toBe(true);
  });

  it('persists the deck to localStorage', () => {
    const deck = createDeck('Persist');
    const stored = readJson<Deck[]>(STORAGE_KEYS.decks, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(deck.id);
  });

  it('appends when decks already exist', () => {
    createDeck('First');
    createDeck('Second');
    expect(readJson<Deck[]>(STORAGE_KEYS.decks, [])).toHaveLength(2);
  });

  it('assigns unique ids to separate decks', () => {
    const a = createDeck('A');
    const b = createDeck('B');
    expect(a.id).not.toBe(b.id);
  });
});

// ── deleteDeck ────────────────────────────────────────────────────────────────

describe('deleteDeck', () => {
  it('removes the deck from storage', () => {
    const deck = createDeck('Remove Me');
    deleteDeck(deck.id);
    const stored = readJson<Deck[]>(STORAGE_KEYS.decks, []);
    expect(stored).toHaveLength(0);
  });

  it('leaves other decks intact', () => {
    const a = createDeck('A');
    const b = createDeck('B');
    deleteDeck(a.id);
    const stored = readJson<Deck[]>(STORAGE_KEYS.decks, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(b.id);
  });

  it('cascade-deletes all flashcards belonging to the deck', () => {
    const deck = createDeck('With Cards');
    createFlashcard({ deckId: deck.id, front: 'Q1', back: 'A1' });
    createFlashcard({ deckId: deck.id, front: 'Q2', back: 'A2' });
    deleteDeck(deck.id);
    const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(cards).toHaveLength(0);
  });

  it('leaves flashcards from other decks intact during cascade delete', () => {
    const a = createDeck('A');
    const b = createDeck('B');
    createFlashcard({ deckId: a.id, front: 'Q', back: 'A' });
    const keepCard = createFlashcard({ deckId: b.id, front: 'Q2', back: 'A2' });
    deleteDeck(a.id);
    const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(cards).toHaveLength(1);
    expect(cards[0].id).toBe(keepCard.id);
  });

  it('does nothing when deck id does not exist', () => {
    createDeck('Real');
    deleteDeck('ghost-id');
    expect(readJson<Deck[]>(STORAGE_KEYS.decks, [])).toHaveLength(1);
  });
});

// ── createFlashcard ───────────────────────────────────────────────────────────

describe('createFlashcard', () => {
  it('returns a card with the supplied fields', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    expect(card.deckId).toBe(deck.id);
    expect(card.front).toBe('Q');
    expect(card.back).toBe('A');
  });

  it('initialises masteryLevel to 0', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    expect(card.masteryLevel).toBe(0);
  });

  it('assigns a non-empty UUID id', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    expect(card.id).toBeTruthy();
  });

  it('persists the card to localStorage', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(card.id);
  });

  it('appends when cards already exist', () => {
    const deck = createDeck('D');
    createFlashcard({ deckId: deck.id, front: 'Q1', back: 'A1' });
    createFlashcard({ deckId: deck.id, front: 'Q2', back: 'A2' });
    expect(readJson<Flashcard[]>(STORAGE_KEYS.flashcards, [])).toHaveLength(2);
  });
});

// ── deleteFlashcard ───────────────────────────────────────────────────────────

describe('deleteFlashcard', () => {
  it('removes the card with the matching id', () => {
    const deck = createDeck('D');
    const a = createFlashcard({ deckId: deck.id, front: 'Q1', back: 'A1' });
    const b = createFlashcard({ deckId: deck.id, front: 'Q2', back: 'A2' });
    deleteFlashcard(a.id);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(b.id);
  });

  it('leaves the array unchanged when id does not exist', () => {
    const deck = createDeck('D');
    createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    deleteFlashcard('no-such-id');
    expect(readJson<Flashcard[]>(STORAGE_KEYS.flashcards, [])).toHaveLength(1);
  });

  it('results in an empty array when deleting the only card', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    deleteFlashcard(card.id);
    expect(readJson<Flashcard[]>(STORAGE_KEYS.flashcards, [])).toHaveLength(0);
  });
});

// ── clampMastery ──────────────────────────────────────────────────────────────

describe('clampMastery', () => {
  it('returns values in range unchanged', () => {
    for (let i = 0; i <= 5; i++) expect(clampMastery(i)).toBe(i);
  });

  it('clamps negatives to 0', () => {
    expect(clampMastery(-1)).toBe(0);
    expect(clampMastery(-100)).toBe(0);
  });

  it('clamps values above 5 to 5', () => {
    expect(clampMastery(6)).toBe(5);
    expect(clampMastery(100)).toBe(5);
  });

  it('rounds fractional values', () => {
    expect(clampMastery(2.4)).toBe(2);
    expect(clampMastery(2.5)).toBe(3);
    expect(clampMastery(4.9)).toBe(5);
  });

  it('rounds then clamps (e.g. 4.9 rounds to 5, not 6)', () => {
    expect(clampMastery(4.9)).toBe(5);
    expect(clampMastery(5.4)).toBe(5);
  });

  // Property: output is always an integer in [0, 5]
  it('property — always returns integer in [0, 5]', () => {
    fc.assert(
      fc.property(fc.float({ min: -10, max: 10, noNaN: true }), (n) => {
        const result = clampMastery(n);
        return result >= 0 && result <= 5 && Number.isInteger(result);
      }),
    );
  });
});

// ── updateMasteryLevel ────────────────────────────────────────────────────────

describe('updateMasteryLevel', () => {
  it('updates the masteryLevel to the clamped rating', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    updateMasteryLevel(card.id, 3);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored[0].masteryLevel).toBe(3);
  });

  it('clamps rating above 5 to 5', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    updateMasteryLevel(card.id, 99);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored[0].masteryLevel).toBe(5);
  });

  it('clamps negative rating to 0', () => {
    const deck = createDeck('D');
    const card = createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    updateMasteryLevel(card.id, -5);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored[0].masteryLevel).toBe(0);
  });

  it('does nothing when id does not exist', () => {
    const deck = createDeck('D');
    createFlashcard({ deckId: deck.id, front: 'Q', back: 'A' });
    updateMasteryLevel('ghost-id', 4);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    expect(stored[0].masteryLevel).toBe(0);
  });

  it('leaves other cards intact when updating one', () => {
    const deck = createDeck('D');
    const a = createFlashcard({ deckId: deck.id, front: 'Q1', back: 'A1' });
    const b = createFlashcard({ deckId: deck.id, front: 'Q2', back: 'A2' });
    updateMasteryLevel(a.id, 5);
    const stored = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    const bStored = stored.find((c) => c.id === b.id)!;
    expect(bStored.masteryLevel).toBe(0);
  });
});

// ── shuffleCards ──────────────────────────────────────────────────────────────

describe('shuffleCards', () => {
  const makeCards = (n: number): Flashcard[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `card-${i}`,
      deckId: 'deck-1',
      front: `Q${i}`,
      back: `A${i}`,
      masteryLevel: 0,
    }));

  it('returns an array of the same length', () => {
    const cards = makeCards(5);
    expect(shuffleCards(cards)).toHaveLength(5);
  });

  it('contains the same elements as the original', () => {
    const cards = makeCards(10);
    const shuffled = shuffleCards(cards);
    expect(shuffled.map((c) => c.id).sort()).toEqual(cards.map((c) => c.id).sort());
  });

  it('does not mutate the input array', () => {
    const cards = makeCards(5);
    const originalIds = cards.map((c) => c.id);
    shuffleCards(cards);
    expect(cards.map((c) => c.id)).toEqual(originalIds);
  });

  it('returns an empty array for empty input', () => {
    expect(shuffleCards([])).toEqual([]);
  });

  it('returns a single-element array unchanged', () => {
    const cards = makeCards(1);
    const shuffled = shuffleCards(cards);
    expect(shuffled[0].id).toBe(cards[0].id);
  });

  // Property: shuffle preserves all cards (no additions or removals)
  it('property — shuffle preserves card set', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), (n) => {
        const cards = makeCards(n);
        const shuffled = shuffleCards(cards);
        const original = new Set(cards.map((c) => c.id));
        const result = new Set(shuffled.map((c) => c.id));
        return (
          shuffled.length === cards.length &&
          [...original].every((id) => result.has(id))
        );
      }),
    );
  });
});

// ── computeDeckStats ──────────────────────────────────────────────────────────

describe('computeDeckStats', () => {
  const makeCard = (id: string, masteryLevel: number): Flashcard => ({
    id,
    deckId: 'deck-1',
    front: 'Q',
    back: 'A',
    masteryLevel,
  });

  it('returns all six keys even when no cards at a level', () => {
    const stats = computeDeckStats([]);
    expect(Object.keys(stats).map(Number).sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('returns all zeros for an empty array', () => {
    const stats = computeDeckStats([]);
    expect(stats).toEqual({ 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  });

  it('counts cards correctly at each level', () => {
    const cards = [
      makeCard('a', 0),
      makeCard('b', 0),
      makeCard('c', 0),
      makeCard('d', 1),
      makeCard('e', 3),
      makeCard('f', 3),
      makeCard('g', 5),
    ];
    const stats = computeDeckStats(cards);
    expect(stats).toEqual({ 0: 3, 1: 1, 2: 0, 3: 2, 4: 0, 5: 1 });
  });

  it('total count equals number of cards', () => {
    const cards = [makeCard('a', 1), makeCard('b', 2), makeCard('c', 4)];
    const stats = computeDeckStats(cards);
    const total = (Object.values(stats) as number[]).reduce((s, v) => s + v, 0);
    expect(total).toBe(cards.length);
  });

  // Property: total of all level counts equals cards.length
  it('property — total count equals array length', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 5 }), { maxLength: 50 }),
        (levels) => {
          const cards = levels.map((lvl, i) => makeCard(`c${i}`, lvl));
          const stats = computeDeckStats(cards);
          const total = (Object.values(stats) as number[]).reduce((s, v) => s + v, 0);
          return total === cards.length;
        },
      ),
    );
  });
});
