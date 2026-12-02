import { describe, it, expect } from 'vitest';
import { applyCompile, formatCryptCcLog } from './compileLog';
import type { CardCandidate } from './compiler';
import type { Deck, Flashcard } from '../data/types';

const cand = (front: string, back = 'b', line = 1): CardCandidate => ({
  front,
  back,
  format: '::',
  line,
});

function seqIds() {
  let n = 0;
  return () => `id-${++n}`;
}
const NOW = '2026-01-01T00:00:00.000Z';
const opts = () => ({ generateId: seqIds(), now: () => NOW });

const deck = (id: string, name: string): Deck => ({ id, name, createdAt: NOW });
const card = (id: string, deckId: string, front: string): Flashcard => ({
  id,
  deckId,
  front,
  back: 'old',
  masteryLevel: 3,
});

describe('applyCompile', () => {
  it('reuses an existing deck matching case-insensitively with surrounding whitespace', () => {
    const decks = [deck('d1', '  networking BASICS ')];
    const r = applyCompile('  Networking Basics  ', [cand('a')], decks, [], opts());
    expect(r.newDeck).toBeNull();
    expect(r.deckId).toBe('d1');
    expect(r.createdCards).toHaveLength(1);
    expect(r.createdCards[0].deckId).toBe('d1');
  });

  it('creates a new deck named after the trimmed note title', () => {
    const r = applyCompile('  My Note  ', [cand('a')], [deck('d1', 'Other')], [], opts());
    expect(r.deckName).toBe('My Note');
    expect(r.newDeck).toEqual({ id: 'id-1', name: 'My Note', createdAt: NOW });
    expect(r.deckId).toBe('id-1');
    expect(r.createdCards[0].deckId).toBe('id-1');
  });

  it('dedupes within a single run by normalized front', () => {
    const r = applyCompile(
      'N',
      [cand('Term'), cand('  term '), cand('TERM'), cand('Other')],
      [],
      [],
      opts(),
    );
    expect(r.createdCards.map((c) => c.front)).toEqual(['Term', 'Other']);
    expect(r.duplicateCount).toBe(2);
  });

  it('dedupes across runs against existing cards in the reused deck', () => {
    const decks = [deck('d1', 'N')];
    const cards = [card('c1', 'd1', ' Hello   World ')];
    const r = applyCompile('n', [cand('hello world'), cand('new')], decks, cards, opts());
    expect(r.createdCards.map((c) => c.front)).toEqual(['new']);
    expect(r.duplicateCount).toBe(1);
  });

  it('does not dedupe against cards belonging to other decks', () => {
    const decks = [deck('d1', 'N'), deck('d2', 'Z')];
    const cards = [card('c1', 'd2', 'same')];
    const r = applyCompile('N', [cand('same')], decks, cards, opts());
    expect(r.createdCards).toHaveLength(1);
    expect(r.duplicateCount).toBe(0);
  });

  it('creates no deck and no cards for zero candidates', () => {
    const r = applyCompile('N', [], [], [], opts());
    expect(r.newDeck).toBeNull();
    expect(r.deckId).toBe('');
    expect(r.createdCards).toEqual([]);
    expect(r.duplicateCount).toBe(0);
  });

  it('creates no deck when all candidates are duplicates and no deck matches', () => {
    const r = applyCompile('N', [cand('a'), cand('A')], [], [], opts());
    // first is new, so a deck is needed; verify the contrasting all-dup case via existing deck
    expect(r.newDeck).not.toBeNull();
    const decks = [deck('d1', 'N')];
    const r2 = applyCompile('N', [cand('x')], decks, [card('c', 'd1', 'x')], opts());
    expect(r2.newDeck).toBeNull();
    expect(r2.createdCards).toEqual([]);
    expect(r2.duplicateCount).toBe(1);
  });

  it('leaves existing cards and decks unmodified', () => {
    const decks = [deck('d1', 'N')];
    const cards = [card('c1', 'd1', 'x')];
    const decksSnap = JSON.parse(JSON.stringify(decks));
    const cardsSnap = JSON.parse(JSON.stringify(cards));
    applyCompile('N', [cand('x'), cand('y')], decks, cards, opts());
    expect(decks).toEqual(decksSnap);
    expect(cards).toEqual(cardsSnap);
  });

  it('gives new cards masteryLevel 0, default SM-2 fields, and unique ids', () => {
    const r = applyCompile('N', [cand('a'), cand('b'), cand('c')], [], [], opts());
    for (const c of r.createdCards) {
      expect(c.masteryLevel).toBe(0);
      expect(c.interval).toBe(0);
      expect(c.easeFactor).toBe(2.5);
      expect(c.repetitions).toBe(0);
    }
    const ids = [r.newDeck!.id, ...r.createdCards.map((c) => c.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps candidate emission order and carries fronts/backs', () => {
    const r = applyCompile(
      'N',
      [cand('z', '1'), cand('a', '2'), cand('m', '3')],
      [],
      [],
      opts(),
    );
    expect(r.createdCards.map((c) => [c.front, c.back])).toEqual([
      ['z', '1'],
      ['a', '2'],
      ['m', '3'],
    ]);
  });
});

describe('formatCryptCcLog', () => {
  it('matches the design example format', () => {
    const lines = formatCryptCcLog(
      'Networking Basics',
      { term: 5, qa: 2, heading: 1 },
      7,
      1,
      [{ line: 14, reason: 'orphan A: with no preceding Q:' }],
    );
    expect(lines).toEqual([
      '=== CRYPT-CC v1.0 ===',
      'DECK: Networking Basics',
      'SCAN  :: 5   Q/A 2   ## 1',
      'CREATED 7   DUPLICATE 1',
      'WARN line 14: orphan A: with no preceding Q:',
      '=== END CRYPT-CC ===',
    ]);
  });

  it('adds a WARN line when there are zero candidates', () => {
    const lines = formatCryptCcLog('N', { term: 0, qa: 0, heading: 0 }, 0, 0, []);
    expect(lines).toContain('WARN no flashcard candidates found');
    expect(lines[lines.length - 1]).toBe('=== END CRYPT-CC ===');
  });

  it('omits the zero-candidate WARN when duplicates exist', () => {
    const lines = formatCryptCcLog('N', { term: 1, qa: 0, heading: 0 }, 0, 1, []);
    expect(lines.some((l) => l.includes('no flashcard candidates'))).toBe(false);
  });

  it('orders warnings by line number', () => {
    const lines = formatCryptCcLog('N', { term: 1, qa: 0, heading: 0 }, 1, 0, [
      { line: 9, reason: 'b' },
      { line: 2, reason: 'a' },
    ]);
    expect(lines.filter((l) => l.startsWith('WARN line'))).toEqual([
      'WARN line 2: a',
      'WARN line 9: b',
    ]);
  });
});
