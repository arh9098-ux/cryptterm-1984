import { describe, it, expect, beforeEach, vi } from 'vitest';
import { compileAndStore } from './compileRunner';
import { STORAGE_KEYS, type Deck, type Flashcard, type Note } from '../data/types';

// In-memory localStorage stub (see cardUtils.test.ts for rationale).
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

let fake: Storage;

beforeEach(() => {
  fake = makeLocalStorage();
  vi.stubGlobal('localStorage', fake);
});

function note(title: string, body: string): Note {
  return { id: 'n1', title, body, tags: [], createdAt: '2026-01-01T00:00:00.000Z' };
}

const MIXED = [
  'Photosynthesis :: converts light to energy',
  '',
  'Q: What is ATP?',
  'A: The cell energy currency',
  '',
  '## Mitochondria',
  'Powerhouse of the cell',
].join('\n');

const decks = () => JSON.parse(fake.getItem(STORAGE_KEYS.decks) ?? '[]') as Deck[];
const cards = () => JSON.parse(fake.getItem(STORAGE_KEYS.flashcards) ?? '[]') as Flashcard[];

describe('compileAndStore', () => {
  it('first run creates one deck named after the note and one card per candidate', () => {
    const log = compileAndStore(note('Biology', MIXED));

    expect(decks()).toHaveLength(1);
    expect(decks()[0].name).toBe('Biology');

    const stored = cards();
    expect(stored.map((c) => c.front)).toEqual(['Photosynthesis', 'What is ATP?', 'Mitochondria']);
    expect(stored.map((c) => c.back)).toEqual([
      'converts light to energy',
      'The cell energy currency',
      'Powerhouse of the cell',
    ]);
    expect(stored.every((c) => c.deckId === decks()[0].id && c.masteryLevel === 0)).toBe(true);

    expect(log[0]).toContain('CRYPT-CC');
    expect(log).toContain('DECK: Biology');
    expect(log).toContain('CREATED 3   DUPLICATE 0');
    expect(log.some((l) => l.startsWith('WARN'))).toBe(false);
  });

  it('second run is idempotent and leaves existing mastery/SM-2 fields unchanged', () => {
    const n = note('Biology', MIXED);
    compileAndStore(n);

    // Simulate study progress on the stored cards.
    const progressed = cards().map((c, i) => ({
      ...c,
      masteryLevel: 3 + (i % 2),
      interval: 6 + i,
      easeFactor: 2.1 + i * 0.1,
      repetitions: 2 + i,
      nextReviewDate: '2026-02-01',
    }));
    fake.setItem(STORAGE_KEYS.flashcards, JSON.stringify(progressed));
    const decksBefore = fake.getItem(STORAGE_KEYS.decks);
    const cardsBefore = fake.getItem(STORAGE_KEYS.flashcards);

    const log = compileAndStore(n);

    expect(decks()).toHaveLength(1);
    expect(cards()).toHaveLength(3);
    expect(cards()).toEqual(progressed);
    expect(fake.getItem(STORAGE_KEYS.decks)).toBe(decksBefore);
    expect(fake.getItem(STORAGE_KEYS.flashcards)).toBe(cardsBefore);
    expect(log).toContain('CREATED 0   DUPLICATE 3');
  });

  it('a note with no compilable content writes nothing and logs a WARN line', () => {
    const setItem = vi.spyOn(fake, 'setItem');

    const log = compileAndStore(note('Empty', 'just prose\nno cards here'));

    expect(setItem).not.toHaveBeenCalled();
    expect(fake.getItem(STORAGE_KEYS.decks)).toBeNull();
    expect(fake.getItem(STORAGE_KEYS.flashcards)).toBeNull();
    expect(log[0]).toContain('CRYPT-CC');
    expect(log.some((l) => l.startsWith('WARN'))).toBe(true);
  });
});
