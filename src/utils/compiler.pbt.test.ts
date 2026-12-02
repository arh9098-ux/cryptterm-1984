// Property-based tests for the note-to-flashcard compiler (design properties 8-13).
import { describe, it, expect } from 'vitest';
import type { Deck, Flashcard } from '../data/types';
import { forAll, type Gen } from './pbt';
import { compileNoteBody } from './compiler';
import { applyCompile, normalizeFront } from './compileLog';

const TOKENS = ['Q:', 'A:', '## ', ' :: ', '::', 'Q: ', 'A: ', '#', '##', '\n', '\n\n', '\r\n', '  ', '\t', 'word', 'term', 'x'];

/** Hostile-ish text: random characters mixed with format tokens, so malformed lines are common. */
function genNoise(g: Gen): string {
  if (g.bool()) return g.string(120);
  let out = '';
  const n = g.int(0, 30);
  for (let i = 0; i < n; i++) out += g.bool() ? g.pick(TOKENS) : g.string(6, 'abcXYZ 01');
  return out;
}

function genWord(g: Gen, tag: string, i: number): string {
  return `${tag}${i}${g.string(5, 'abcdefg')}`.trim();
}

interface CleanDoc {
  body: string;
  term: Array<[string, string]>;
  qa: Array<[string, string]>;
  heading: Array<[string, string]>;
}

/** A well-formed note: terms, then Q/A pairs, then heading blocks last (a heading swallows what follows). */
function genCleanDoc(g: Gen): CleanDoc {
  const term: Array<[string, string]> = [];
  const qa: Array<[string, string]> = [];
  const heading: Array<[string, string]> = [];
  const lines: string[] = [];
  for (let i = 0; i < g.int(0, 5); i++) {
    const t: [string, string] = [genWord(g, 'term', i), genWord(g, 'def', i)];
    term.push(t);
    lines.push(`${t[0]} :: ${t[1]}`);
  }
  for (let i = 0; i < g.int(0, 5); i++) {
    const p: [string, string] = [genWord(g, 'question', i), genWord(g, 'answer', i)];
    qa.push(p);
    lines.push('', `Q: ${p[0]}`, `A: ${p[1]}`);
  }
  for (let i = 0; i < g.int(0, 5); i++) {
    const h: [string, string] = [genWord(g, 'Heading', i), genWord(g, 'body', i)];
    heading.push(h);
    lines.push('', `## ${h[0]}`, h[1]);
  }
  return { body: lines.join('\n'), term, qa, heading };
}

function idFactory(): () => string {
  let n = 0;
  return () => `id-${++n}`;
}

describe('compiler properties', () => {
  it('P8: never throws on arbitrary or malformed text and returns a consistent result', () => {
    forAll(genNoise, (text) => {
      const result = compileNoteBody(text);
      const lineCount = text.replace(/\r\n/g, '\n').split('\n').length;
      expect(Array.isArray(result.candidates)).toBe(true);
      expect(result.counts.term + result.counts.qa + result.counts.heading).toBe(result.candidates.length);
      for (const c of result.candidates) {
        expect(c.front.trim().length).toBeGreaterThan(0);
        expect(c.back.trim().length).toBeGreaterThan(0);
        expect(c.line).toBeGreaterThanOrEqual(1);
        expect(c.line).toBeLessThanOrEqual(lineCount);
      }
      for (const w of result.warnings) {
        expect(w.line).toBeGreaterThanOrEqual(1);
        expect(w.line).toBeLessThanOrEqual(lineCount);
      }
    });
  });

  it('P8: deterministic, and CRLF input equals LF input', () => {
    forAll(
      (g) => genNoise(g).replace(/\r/g, ''),
      (text) => {
        const lf = compileNoteBody(text);
        expect(compileNoteBody(text)).toEqual(lf);
        expect(compileNoteBody(text.replace(/\n/g, '\r\n'))).toEqual(lf);
      },
    );
  });

  it('P9/P10: well-formed notes parse cleanly into the expected cards with no warnings', () => {
    forAll(genCleanDoc, (doc) => {
      const result = compileNoteBody(doc.body);
      expect(result.warnings).toEqual([]);
      expect(result.counts).toEqual({ term: doc.term.length, qa: doc.qa.length, heading: doc.heading.length });
      const pick = (format: string) => result.candidates.filter((c) => c.format === format).map((c) => [c.front, c.back]);
      expect(pick('::')).toEqual(doc.term);
      expect(pick('qa')).toEqual(doc.qa);
      expect(pick('heading')).toEqual(doc.heading);
    });
  });

  it('P10: an orphan Q: and an empty-sided :: warn instead of producing cards', () => {
    forAll(
      (g) => ({ word: genWord(g, 'w', g.int(0, 99)) }),
      ({ word }) => {
        const orphan = compileNoteBody(`Q: ${word}\n\nplain text`);
        expect(orphan.candidates).toEqual([]);
        expect(orphan.warnings.length).toBeGreaterThan(0);
        const emptySide = compileNoteBody(`${word} ::`);
        expect(emptySide.candidates).toEqual([]);
        expect(emptySide.warnings.length).toBeGreaterThan(0);
      },
    );
  });

  it('P11: compiling the same note twice creates zero duplicate cards and no second deck', () => {
    forAll(
      (g) => ({ doc: genCleanDoc(g), title: g.string(10, 'AbCd eF') }),
      ({ doc, title }) => {
        const { candidates } = compileNoteBody(doc.body);
        const generateId = idFactory();
        const first = applyCompile(title, candidates, [], [], { generateId, now: () => 't' });
        const decks: Deck[] = first.newDeck ? [first.newDeck] : [];
        const cards: Flashcard[] = [...first.createdCards];

        // Re-run with a differently-cased title: the deck is still reused.
        const second = applyCompile(title.toUpperCase(), candidates, decks, cards, { generateId, now: () => 't' });
        expect(second.createdCards).toEqual([]);
        expect(second.newDeck).toBeNull();
        expect(first.createdCards.length + first.duplicateCount).toBe(candidates.length);
        if (first.createdCards.length > 0) expect(second.duplicateCount).toBe(candidates.length);
      },
    );
  });

  it('P11/P13: on arbitrary text, created fronts are unique and created + duplicates = candidates', () => {
    forAll(genNoise, (text) => {
      const { candidates } = compileNoteBody(text);
      const run = applyCompile('Note', candidates, [], [], { generateId: idFactory(), now: () => 't' });
      const keys = run.createdCards.map((c) => normalizeFront(c.front));
      expect(new Set(keys).size).toBe(keys.length);
      expect(run.createdCards.length + run.duplicateCount).toBe(candidates.length);
      if (run.createdCards.length === 0) expect(run.newDeck).toBeNull();
      else expect(run.createdCards.every((c) => c.deckId === run.newDeck!.id && c.masteryLevel === 0)).toBe(true);
    });
  });

  it('P12: an existing deck is reused case-insensitively and existing cards are never modified', () => {
    forAll(genCleanDoc, (doc) => {
      const { candidates } = compileNoteBody(doc.body);
      const deck: Deck = { id: 'deck-1', name: '  My Note ', createdAt: 't' };
      const existing: Flashcard[] = candidates.slice(0, 1).map((c) => ({
        id: 'old',
        deckId: deck.id,
        front: c.front.toUpperCase(),
        back: 'kept',
        masteryLevel: 3,
      }));
      const snapshot = JSON.stringify(existing);
      const run = applyCompile('my NOTE', candidates, [deck], existing, { generateId: idFactory(), now: () => 't' });
      expect(JSON.stringify(existing)).toBe(snapshot);
      expect(run.newDeck).toBeNull();
      expect(run.createdCards.every((c) => c.deckId === deck.id)).toBe(true);
      expect(run.createdCards.length + run.duplicateCount).toBe(candidates.length);
    });
  });
});
