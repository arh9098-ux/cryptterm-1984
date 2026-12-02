import type { Flashcard } from '../data/types';

/**
 * Due filter. `today` is a local YYYY-MM-DD string supplied by the caller;
 * this module never reads the clock. Zero-padded YYYY-MM-DD strings compare
 * correctly with lexicographic comparison.
 */

/** A card is due when it has no nextReviewDate or nextReviewDate <= today. */
export function isDue(card: Flashcard, today: string): boolean {
  const next = card.nextReviewDate;
  if (next === undefined || next === '') return true;
  return next <= today;
}

/** A card is overdue when it has a nextReviewDate strictly before today. */
export function isOverdue(card: Flashcard, today: string): boolean {
  const next = card.nextReviewDate;
  if (next === undefined || next === '') return false;
  return next < today;
}

/** Returns the due cards in their original order; does not mutate the input. */
export function filterDueCards(cards: Flashcard[], today: string): Flashcard[] {
  return cards.filter((card) => isDue(card, today));
}
