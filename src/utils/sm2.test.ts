import { describe, it, expect } from 'vitest';
import type { Flashcard } from '../data/types';
import { DEFAULT_SM2_FIELDS, addDays, applySm2, withSm2Defaults } from './sm2';

const legacy = (): Flashcard => ({
  id: 'c1',
  deckId: 'd1',
  front: 'Q',
  back: 'A',
  masteryLevel: 0,
});

describe('withSm2Defaults', () => {
  it('fills defaults for a legacy card (Req 2.1, 9.1)', () => {
    const c = withSm2Defaults(legacy());
    expect(c.interval).toBe(0);
    expect(c.easeFactor).toBe(2.5);
    expect(c.repetitions).toBe(0);
    expect(c.nextReviewDate).toBeUndefined();
    expect(DEFAULT_SM2_FIELDS).toEqual({ interval: 0, easeFactor: 2.5, repetitions: 0 });
  });

  it('does not mutate the input card', () => {
    const input = legacy();
    const snapshot = JSON.parse(JSON.stringify(input));
    const out = withSm2Defaults(input);
    expect(input).toEqual(snapshot);
    expect(out).not.toBe(input);
    expect('interval' in input).toBe(false);
  });

  it('preserves existing SM-2 values', () => {
    const c = withSm2Defaults({ ...legacy(), interval: 6, easeFactor: 1.8, repetitions: 2 });
    expect([c.interval, c.easeFactor, c.repetitions]).toEqual([6, 1.8, 2]);
  });
});

describe('applySm2', () => {
  it('first rating of 4 gives repetitions 1, interval 1, next = today + 1 (Req 9.3)', () => {
    const r = applySm2(legacy(), 4, '2025-03-10');
    expect(r.repetitions).toBe(1);
    expect(r.interval).toBe(1);
    expect(r.nextReviewDate).toBe('2025-03-11');
  });

  it('crosses a month boundary', () => {
    expect(applySm2(legacy(), 4, '2025-01-31').nextReviewDate).toBe('2025-02-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('crosses a year boundary', () => {
    expect(applySm2(legacy(), 4, '2025-12-31').nextReviewDate).toBe('2026-01-01');
  });

  it('does not mutate the input card', () => {
    const input = legacy();
    const snapshot = { ...input };
    applySm2(input, 5, '2025-03-10');
    expect(input).toEqual(snapshot);
  });

  it('second success gives interval 6 (Req 9.4)', () => {
    const first = applySm2(legacy(), 4, '2025-03-10');
    const second = applySm2(first, 4, '2025-03-11');
    expect(second.repetitions).toBe(2);
    expect(second.interval).toBe(6);
    expect(second.nextReviewDate).toBe('2025-03-17');
  });

  it('later success multiplies interval by ease (Req 9.4)', () => {
    const card = { ...legacy(), interval: 6, easeFactor: 2.5, repetitions: 2 };
    const r = applySm2(card, 4, '2025-03-10');
    expect(r.repetitions).toBe(3);
    expect(r.interval).toBe(15);
  });

  it.each([0, 1, 2])('rating %i resets repetitions to 0 and interval to 1 (Req 9.5)', (rating) => {
    const card = { ...legacy(), interval: 15, easeFactor: 2.5, repetitions: 3 };
    const r = applySm2(card, rating, '2025-03-10');
    expect(r.repetitions).toBe(0);
    expect(r.interval).toBe(1);
    expect(r.nextReviewDate).toBe('2025-03-11');
  });

  it('rating 3 counts as success', () => {
    const r = applySm2(legacy(), 3, '2025-03-10');
    expect(r.repetitions).toBe(1);
  });

  it('clamps out-of-range ratings (Req 9.10)', () => {
    const high = applySm2(legacy(), 99, '2025-03-10');
    const five = applySm2(legacy(), 5, '2025-03-10');
    expect(high).toEqual(five);
    const low = applySm2(legacy(), -7, '2025-03-10');
    const zero = applySm2(legacy(), 0, '2025-03-10');
    expect(low).toEqual(zero);
  });

  it('rounds non-integer ratings (Req 9.10)', () => {
    expect(applySm2(legacy(), 4.6, '2025-03-10')).toEqual(applySm2(legacy(), 5, '2025-03-10'));
    expect(applySm2(legacy(), 2.4, '2025-03-10')).toEqual(applySm2(legacy(), 2, '2025-03-10'));
    expect(applySm2(legacy(), 2.6, '2025-03-10')).toEqual(applySm2(legacy(), 3, '2025-03-10'));
  });

  it('ease factor adjusts per formula (Req 9.6)', () => {
    expect(applySm2(legacy(), 5, '2025-03-10').easeFactor).toBeCloseTo(2.6, 10);
    expect(applySm2(legacy(), 4, '2025-03-10').easeFactor).toBeCloseTo(2.5, 10);
    expect(applySm2(legacy(), 3, '2025-03-10').easeFactor).toBeCloseTo(2.36, 10);
  });

  it('ease never drops below 1.3 (Req 9.6)', () => {
    let card: Flashcard = legacy();
    for (let i = 0; i < 30; i++) {
      card = applySm2(card, 0, '2025-03-10');
      expect(card.easeFactor).toBeGreaterThanOrEqual(1.3);
    }
    expect(card.easeFactor).toBe(1.3);
    expect(applySm2({ ...legacy(), easeFactor: 1.3 }, 0, '2025-03-10').easeFactor).toBe(1.3);
  });
});
