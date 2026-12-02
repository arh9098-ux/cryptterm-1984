import type { Flashcard } from '../data/types';

export interface Sm2Fields {
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewDate?: string; // YYYY-MM-DD
}

export const DEFAULT_SM2_FIELDS: Sm2Fields = { interval: 0, easeFactor: 2.5, repetitions: 0 };

const MIN_EASE = 1.3;

/** Fills in default SM2 fields for a card that lacks them; does not mutate input. */
export function withSm2Defaults(card: Flashcard): Flashcard & Sm2Fields {
  return {
    ...card,
    interval: card.interval ?? DEFAULT_SM2_FIELDS.interval,
    easeFactor: card.easeFactor ?? DEFAULT_SM2_FIELDS.easeFactor,
    repetitions: card.repetitions ?? DEFAULT_SM2_FIELDS.repetitions,
  };
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function formatLocalDate(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
}

/** Parses YYYY-MM-DD as a local-time date at midnight. */
function parseLocalDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Adds n days to a local YYYY-MM-DD date using local calendar arithmetic. */
export function addDays(date: string, n: number): string {
  const d = parseLocalDate(date);
  d.setDate(d.getDate() + n);
  return formatLocalDate(d);
}

/** Today's local date as YYYY-MM-DD. The only function here that reads the clock. */
export function todayLocalDateString(): string {
  return formatLocalDate(new Date());
}

/** Pure SM-2 step. `today` is a local YYYY-MM-DD string. Returns a new card. */
export function applySm2(card: Flashcard, rating: number, today: string): Flashcard {
  const quality = Number.isNaN(rating) ? 0 : Math.round(Math.min(5, Math.max(0, rating)));
  const prior = withSm2Defaults(card);

  let repetitions: number;
  let interval: number;
  if (quality >= 3) {
    repetitions = prior.repetitions + 1;
    if (repetitions === 1) interval = 1;
    else if (repetitions === 2) interval = 6;
    else interval = Math.max(1, Math.round(prior.interval * prior.easeFactor));
  } else {
    repetitions = 0;
    interval = 1;
  }

  const d = 5 - quality;
  const easeFactor = Math.max(MIN_EASE, prior.easeFactor + (0.1 - d * (0.08 + d * 0.02)));

  return {
    ...card,
    interval,
    easeFactor,
    repetitions,
    nextReviewDate: addDays(today, interval),
  };
}
