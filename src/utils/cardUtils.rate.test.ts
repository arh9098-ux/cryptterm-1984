import { describe, it, expect, beforeEach, vi } from 'vitest';
import { rateFlashcard } from './cardUtils';
import { STORAGE_KEYS, type Flashcard } from '../data/types';

const TODAY = '2025-03-10';
const KEY = STORAGE_KEYS.flashcards;

function makeLocalStorage() {
  let store: Record<string, string> = {};
  const storage = {
    get length() { return Object.keys(store).length; },
    key: (n: number) => Object.keys(store)[n] ?? null,
    getItem: (k: string) => store[k] ?? null,
    setItem: vi.fn((k: string, v: string) => { store[k] = String(v); }),
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { store = {}; },
  };
  return storage;
}

let fake: ReturnType<typeof makeLocalStorage>;

beforeEach(() => {
  fake = makeLocalStorage();
  vi.stubGlobal('localStorage', fake);
});

const legacy = (id: string): Flashcard => ({
  id,
  deckId: 'd1',
  front: `front-${id}`,
  back: `back-${id}`,
  masteryLevel: 2,
});

function seed(cards: Flashcard[]): string {
  const raw = JSON.stringify(cards);
  fake.setItem(KEY, raw);
  fake.setItem.mockClear();
  return raw;
}

function cardWrites(): number {
  return fake.setItem.mock.calls.filter(([k]) => k === KEY).length;
}

function stored(): Flashcard[] {
  return JSON.parse(fake.getItem(KEY) as string);
}

describe('rateFlashcard', () => {
  it('writes masteryLevel and the four SM-2 fields in a single write', () => {
    seed([legacy('a'), legacy('b')]);
    rateFlashcard('a', 4, TODAY);

    expect(cardWrites()).toBe(1);
    expect(fake.setItem).toHaveBeenCalledTimes(1);

    const card = stored().find((c) => c.id === 'a')!;
    expect(card.masteryLevel).toBe(4);
    expect(card.interval).toBe(1);
    expect(card.easeFactor).toEqual(expect.any(Number));
    expect(card.repetitions).toBe(1);
    expect(card.nextReviewDate).toBe('2025-03-11');
  });

  it('leaves other cards byte-identical', () => {
    const cards = [legacy('a'), legacy('b'), legacy('c')];
    seed(cards);
    rateFlashcard('b', 5, TODAY);

    const after = stored();
    expect(JSON.stringify(after[0])).toBe(JSON.stringify(cards[0]));
    expect(JSON.stringify(after[2])).toBe(JSON.stringify(cards[2]));
    expect(after[1].id).toBe('b');
  });

  it('keeps unrated legacy cards free of SM-2 fields in storage', () => {
    const cards = [legacy('a'), legacy('b')];
    seed(cards);
    rateFlashcard('a', 3, TODAY);

    const raw = JSON.parse(fake.getItem(KEY) as string);
    expect(JSON.stringify(raw[1])).toBe(JSON.stringify(cards[1]));
    expect(Object.keys(raw[1])).toEqual(['id', 'deckId', 'front', 'back', 'masteryLevel']);
  });

  it('writes nothing for an unknown id', () => {
    const raw = seed([legacy('a')]);
    rateFlashcard('missing', 4, TODAY);

    expect(fake.setItem).not.toHaveBeenCalled();
    expect(fake.getItem(KEY)).toBe(raw);
  });

  it('writes nothing when storage is empty', () => {
    rateFlashcard('a', 4, TODAY);
    expect(fake.setItem).not.toHaveBeenCalled();
  });

  it.each([
    [9, 5],
    [-3, 0],
    [Number.POSITIVE_INFINITY, 5],
    [Number.NEGATIVE_INFINITY, 0],
    [Number.NaN, 0],
    [3.6, 4],
  ])('clamps rating %s to masteryLevel %s', (rating, expected) => {
    seed([legacy('a')]);
    rateFlashcard('a', rating, TODAY);
    expect(stored()[0].masteryLevel).toBe(expected);
  });
});
