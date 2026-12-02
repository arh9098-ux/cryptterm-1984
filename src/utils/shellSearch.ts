import type { Deck, Flashcard, Note, TextSegment } from '../data/types';

export interface SearchHit {
  source: string;
  segments: TextSegment[];
  kind: 'note' | 'flashcard';
}

export const GREP_LIMIT = 50;

/**
 * Split `text` into alternating plain/match segments using a literal,
 * case-insensitive, left-to-right, non-overlapping scan (never a regex).
 * Concatenating the segments reproduces `text` exactly.
 */
export function splitSegments(text: string, query: string): TextSegment[] {
  if (text.length === 0) return [];
  if (query.length === 0) return [{ text, highlight: false }];

  const q = query.toLowerCase();
  const n = query.length;
  const segments: TextSegment[] = [];
  let plainStart = 0;
  let i = 0;

  while (i + n <= text.length) {
    if (text.slice(i, i + n).toLowerCase() === q) {
      if (i > plainStart) {
        segments.push({ text: text.slice(plainStart, i), highlight: false });
      }
      segments.push({ text: text.slice(i, i + n), highlight: true });
      i += n;
      plainStart = i;
    } else {
      i += 1;
    }
  }

  if (plainStart < text.length) {
    segments.push({ text: text.slice(plainStart), highlight: false });
  }
  return segments;
}

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase());
}

/**
 * Literal case-insensitive search over notes (title, body lines, tags) then
 * flashcards (front, back), each group in storage order.
 */
export function grepSearch(
  notes: Note[],
  flashcards: Flashcard[],
  decksById: Map<string, Deck>,
  query: string,
): SearchHit[] {
  if (query.length === 0) return [];
  const hits: SearchHit[] = [];

  const push = (kind: SearchHit['kind'], source: string, line: string): void => {
    if (matches(line, query)) {
      hits.push({ source, segments: splitSegments(line, query), kind });
    }
  };

  for (const note of notes) {
    push('note', note.title, note.title);
    for (const line of note.body.split(/\r\n|\r|\n/)) {
      push('note', note.title, line);
    }
    if (note.tags.length > 0) {
      push('note', note.title, note.tags.join(' '));
    }
  }

  for (const card of flashcards) {
    const source = decksById.get(card.deckId)?.name ?? card.deckId;
    push('flashcard', source, card.front);
    push('flashcard', source, card.back);
  }

  return hits;
}

/** Keep at most `limit` hits; report how many were dropped. */
export function limitGrepHits(
  hits: SearchHit[],
  limit: number = GREP_LIMIT,
): { shown: SearchHit[]; omitted: number } {
  if (hits.length <= limit) return { shown: hits, omitted: 0 };
  return { shown: hits.slice(0, limit), omitted: hits.length - limit };
}
