// Property-based tests for SM-2 scheduling (design properties 1, 14, 15). Zero-dependency PBT.
import { describe, it, expect } from 'vitest';
import type { Flashcard } from '../data/types';
import { forAll, type Gen } from './pbt';
import { addDays, applySm2, withSm2Defaults, DEFAULT_SM2_FIELDS } from './sm2';

function genDate(g: Gen): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${g.int(2020, 2032)}-${pad(g.int(1, 12))}-${pad(g.int(1, 28))}`;
}

/** A legacy card (no SM-2 fields) or a card with a valid SM-2 state. */
function genCard(g: Gen): Flashcard {
  const base: Flashcard = {
    id: g.string(8, 'abcdef0123456789') || 'x',
    deckId: 'deck',
    front: g.string(12),
    back: g.string(12),
    masteryLevel: g.int(0, 5),
  };
  if (g.bool()) return base;
  return {
    ...base,
    interval: g.int(1, 400),
    easeFactor: 1.3 + g.next() * 1.7,
    repetitions: g.int(0, 20),
    nextReviewDate: genDate(g),
  };
}

function genRating(g: Gen): number {
  return g.bool() ? g.int(-3, 8) : g.next() * 10 - 2;
}

function quality(rating: number): number {
  return Number.isNaN(rating) ? 0 : Math.round(Math.min(5, Math.max(0, rating)));
}

const input = (g: Gen) => ({ card: genCard(g), rating: genRating(g), today: genDate(g) });

describe('SM-2 properties', () => {
  it('P1: legacy cards get default SM-2 fields and are not mutated', () => {
    forAll(genCard, (card) => {
      const before = JSON.stringify(card);
      const filled = withSm2Defaults(card);
      expect(JSON.stringify(card)).toBe(before);
      expect(filled.interval).toBe(card.interval ?? DEFAULT_SM2_FIELDS.interval);
      expect(filled.easeFactor).toBe(card.easeFactor ?? DEFAULT_SM2_FIELDS.easeFactor);
      expect(filled.repetitions).toBe(card.repetitions ?? DEFAULT_SM2_FIELDS.repetitions);
      expect(filled.front).toBe(card.front);
    });
  });

  it('P14: ease >= 1.3, interval >= 1, repetitions >= 0 integer, next date after today', () => {
    forAll(input, ({ card, rating, today }) => {
      const next = applySm2(card, rating, today);
      expect(next.easeFactor!).toBeGreaterThanOrEqual(1.3);
      expect(next.interval!).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(next.interval)).toBe(true);
      expect(Number.isInteger(next.repetitions)).toBe(true);
      expect(next.repetitions!).toBeGreaterThanOrEqual(0);
      expect(next.nextReviewDate).toBe(addDays(today, next.interval!));
      expect(next.nextReviewDate! > today).toBe(true);
    });
  });

  it('P14: identity fields survive and the input card is not mutated', () => {
    forAll(input, ({ card, rating, today }) => {
      const before = JSON.stringify(card);
      const next = applySm2(card, rating, today);
      expect(JSON.stringify(card)).toBe(before);
      expect(next.id).toBe(card.id);
      expect(next.deckId).toBe(card.deckId);
      expect(next.front).toBe(card.front);
      expect(next.back).toBe(card.back);
    });
  });

  it('P15: quality < 3 resets repetitions to 0 and interval to 1', () => {
    forAll(
      (g) => ({ ...input(g), rating: g.bool() ? g.int(-5, 2) : g.next() * 2.49 - 3 }),
      ({ card, rating, today }) => {
        expect(quality(rating)).toBeLessThan(3);
        const next = applySm2(card, rating, today);
        expect(next.repetitions).toBe(0);
        expect(next.interval).toBe(1);
      },
    );
  });

  it('P15: quality >= 3 advances repetitions and follows the 1 / 6 / interval*ease ladder', () => {
    forAll(
      (g) => ({ ...input(g), rating: g.bool() ? g.int(3, 9) : 2.5 + g.next() * 6 }),
      ({ card, rating, today }) => {
        expect(quality(rating)).toBeGreaterThanOrEqual(3);
        const prior = withSm2Defaults(card);
        const next = applySm2(card, rating, today);
        expect(next.repetitions).toBe(prior.repetitions + 1);
        if (next.repetitions === 1) expect(next.interval).toBe(1);
        else if (next.repetitions === 2) expect(next.interval).toBe(6);
        else {
          expect(next.interval!).toBeGreaterThanOrEqual(prior.interval);
          expect(next.interval).toBe(Math.max(1, Math.round(prior.interval * prior.easeFactor)));
        }
      },
    );
  });

  it('ease moves with quality: 5 raises it, 0 never drops below the 1.3 floor', () => {
    forAll(input, ({ card, today }) => {
      const prior = withSm2Defaults(card);
      expect(applySm2(card, 5, today).easeFactor!).toBeGreaterThan(prior.easeFactor);
      expect(applySm2(card, 0, today).easeFactor!).toBeGreaterThanOrEqual(1.3);
    });
  });

  it('non-finite ratings never produce NaN fields', () => {
    forAll(
      (g) => ({ card: genCard(g), rating: g.pick([NaN, Infinity, -Infinity]), today: genDate(g) }),
      ({ card, rating, today }) => {
        const next = applySm2(card, rating, today);
        for (const v of [next.interval, next.easeFactor, next.repetitions]) expect(Number.isFinite(v)).toBe(true);
      },
    );
  });
});
