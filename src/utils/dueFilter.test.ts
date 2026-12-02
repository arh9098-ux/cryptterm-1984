import { describe, it, expect } from 'vitest';
import type { Flashcard } from '../data/types';
import { isDue, isOverdue, filterDueCards } from './dueFilter';

const TODAY = '2025-06-15';

function card(id: string, nextReviewDate?: string): Flashcard {
  const c: Flashcard = { id, deckId: 'd1', front: 'f', back: 'b', masteryLevel: 0 };
  if (nextReviewDate !== undefined) c.nextReviewDate = nextReviewDate;
  return c;
}

describe('isDue / isOverdue boundaries', () => {
  it('card with no nextReviewDate is due and not overdue', () => {
    const c = card('a');
    expect(isDue(c, TODAY)).toBe(true);
    expect(isOverdue(c, TODAY)).toBe(false);
  });

  it('date equal to today is due and not overdue', () => {
    const c = card('a', TODAY);
    expect(isDue(c, TODAY)).toBe(true);
    expect(isOverdue(c, TODAY)).toBe(false);
  });

  it('date after today is not due and not overdue', () => {
    const c = card('a', '2025-06-16');
    expect(isDue(c, TODAY)).toBe(false);
    expect(isOverdue(c, TODAY)).toBe(false);
  });

  it('date before today is due and overdue', () => {
    const c = card('a', '2025-06-14');
    expect(isDue(c, TODAY)).toBe(true);
    expect(isOverdue(c, TODAY)).toBe(true);
  });

  it('compares across month and year boundaries', () => {
    expect(isOverdue(card('a', '2024-12-31'), '2025-01-01')).toBe(true);
    expect(isDue(card('a', '2025-07-01'), '2025-06-30')).toBe(false);
  });
});

describe('filterDueCards', () => {
  it('returns only due cards, preserving original order', () => {
    const cards = [
      card('1', '2025-06-20'),
      card('2'),
      card('3', TODAY),
      card('4', '2025-06-01'),
      card('5', '2025-06-16'),
    ];
    expect(filterDueCards(cards, TODAY).map((c) => c.id)).toEqual(['2', '3', '4']);
  });

  it('does not mutate its input', () => {
    const cards = [card('1', '2025-06-20'), card('2'), card('3', '2025-06-01')];
    const snapshot = JSON.parse(JSON.stringify(cards));
    const result = filterDueCards(cards, TODAY);
    expect(cards).toEqual(snapshot);
    expect(result).not.toBe(cards);
  });

  it('returns an empty array for empty input', () => {
    expect(filterDueCards([], TODAY)).toEqual([]);
  });
});
