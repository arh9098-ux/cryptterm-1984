// Compile application (dedupe + deck placement) and CRYPT-CC log formatting.
// Pure except for id/clock generation, which are injectable.

import type { Deck, Flashcard } from '../data/types';
import type { CardCandidate, CompileResult, CompileWarning } from './compiler';
import { DEFAULT_SM2_FIELDS } from './sm2';

export interface ApplyCompileResult {
  deckId: string;            // '' when no deck exists or is created (zero new cards, no matching deck)
  deckName: string;          // trimmed note title
  newDeck: Deck | null;      // set only when a deck must be created
  createdCards: Flashcard[]; // candidate emission order
  duplicateCount: number;
}

export interface ApplyCompileOptions {
  generateId?: () => string;
  now?: () => string; // ISO 8601, used for a new deck's createdAt
}

/** Trimmed, whitespace-collapsed, lowercased card front. */
export function normalizeFront(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function applyCompile(
  noteTitle: string,
  candidates: CardCandidate[],
  existingDecks: Deck[],
  existingCards: Flashcard[],
  options: ApplyCompileOptions = {},
): ApplyCompileResult {
  const generateId = options.generateId ?? (() => crypto.randomUUID());
  const now = options.now ?? (() => new Date().toISOString());

  const deckName = noteTitle.trim();
  const lowerName = deckName.toLowerCase();
  const existingDeck = existingDecks.find((d) => d.name.trim().toLowerCase() === lowerName);

  const seen = new Set<string>();
  if (existingDeck) {
    for (const c of existingCards) {
      if (c.deckId === existingDeck.id) seen.add(normalizeFront(c.front));
    }
  }

  const fresh: CardCandidate[] = [];
  let duplicateCount = 0;
  for (const cand of candidates) {
    const key = normalizeFront(cand.front);
    if (seen.has(key)) {
      duplicateCount += 1;
    } else {
      seen.add(key);
      fresh.push(cand);
    }
  }

  let newDeck: Deck | null = null;
  let deckId = existingDeck ? existingDeck.id : '';
  if (!existingDeck && fresh.length > 0) {
    newDeck = { id: generateId(), name: deckName, createdAt: now() };
    deckId = newDeck.id;
  }

  const createdCards: Flashcard[] = fresh.map((cand) => ({
    id: generateId(),
    deckId,
    front: cand.front,
    back: cand.back,
    masteryLevel: 0,
    interval: DEFAULT_SM2_FIELDS.interval,
    easeFactor: DEFAULT_SM2_FIELDS.easeFactor,
    repetitions: DEFAULT_SM2_FIELDS.repetitions,
  }));

  return { deckId, deckName, newDeck, createdCards, duplicateCount };
}

export function formatCryptCcLog(
  deckName: string,
  counts: CompileResult['counts'],
  createdCount: number,
  duplicateCount: number,
  warnings: CompileWarning[],
): string[] {
  const lines: string[] = [
    '=== CRYPT-CC v1.0 ===',
    `DECK: ${deckName}`,
    `SCAN  :: ${counts.term}   Q/A ${counts.qa}   ## ${counts.heading}`,
    `CREATED ${createdCount}   DUPLICATE ${duplicateCount}`,
  ];

  const ordered = warnings
    .map((w, i) => ({ w, i }))
    .sort((a, b) => a.w.line - b.w.line || a.i - b.i)
    .map((x) => x.w);
  for (const w of ordered) {
    lines.push(`WARN line ${w.line}: ${w.reason}`);
  }

  if (createdCount + duplicateCount === 0) {
    lines.push('WARN no flashcard candidates found');
  }

  lines.push('=== END CRYPT-CC ===');
  return lines;
}
