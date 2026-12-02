import { describe, it, expect } from 'vitest';
import { splitSegments, grepSearch, limitGrepHits } from './shellSearch';
import type { Deck, Flashcard, Note } from '../data/types';

const note = (id: string, title: string, body: string, tags: string[] = []): Note => ({
  id,
  title,
  body,
  tags,
  createdAt: '2024-01-01T00:00:00.000Z',
});

const card = (id: string, front: string, back: string, deckId = 'd1'): Flashcard => ({
  id,
  deckId,
  front,
  back,
  masteryLevel: 0,
});

const decks = new Map<string, Deck>([
  ['d1', { id: 'd1', name: 'Deck One', createdAt: '2024-01-01T00:00:00.000Z' }],
]);

const join = (segs: { text: string }[]) => segs.map((s) => s.text).join('');
const hitText = (h: { segments: { text: string }[] }) => join(h.segments);

describe('splitSegments', () => {
  it('treats regex metacharacters literally', () => {
    const segs = splitSegments('a.b axb a+b (x) [y] $^ *', '.');
    expect(segs.filter((s) => s.highlight).map((s) => s.text)).toEqual(['.']);
    expect(splitSegments('f(x)+[1]', '(x)+[1]').filter((s) => s.highlight)).toEqual([
      { text: '(x)+[1]', highlight: true },
    ]);
    expect(splitSegments('abc', '.*').some((s) => s.highlight)).toBe(false);
  });

  it('matches case-insensitively and preserves original casing', () => {
    expect(splitSegments('Hello HELLO hello', 'HeLLo').map((s) => s.text)).toEqual([
      'Hello',
      ' ',
      'HELLO',
      ' ',
      'hello',
    ]);
  });

  it('marks matches and plain text correctly', () => {
    expect(splitSegments('xxabyy', 'ab')).toEqual([
      { text: 'xx', highlight: false },
      { text: 'ab', highlight: true },
      { text: 'yy', highlight: false },
    ]);
  });

  it('keeps non-overlapping left-to-right matches', () => {
    const segs = splitSegments('aaaa', 'aa');
    expect(segs.filter((s) => s.highlight)).toHaveLength(2);
  });

  it('segments concatenate back to the input', () => {
    const cases: [string, string][] = [
      ['', 'a'],
      ['abc', ''],
      ['abc', 'zzz'],
      ['AbcABCabc', 'abc'],
      ['a.b.c', '.'],
      ['  spaced  out  ', ' '],
      ['line1\nline2', 'LINE'],
    ];
    for (const [text, q] of cases) {
      expect(join(splitSegments(text, q))).toBe(text);
    }
  });
});

describe('grepSearch', () => {
  it('searches note title, body and tags, and card front and back', () => {
    const notes = [
      note('n1', 'needle title', 'nothing'),
      note('n2', 'plain', 'a needle in body'),
      note('n3', 'plain2', 'nothing', ['needle']),
    ];
    const cards = [card('c1', 'needle front', 'x'), card('c2', 'x', 'needle back')];
    const hits = grepSearch(notes, cards, decks, 'needle');
    expect(hits).toHaveLength(5);
    expect(hits.map(hitText)).toEqual([
      'needle title',
      'a needle in body',
      'needle',
      'needle front',
      'needle back',
    ]);
    expect(hits.every((h) => h.segments.some((s) => s.highlight))).toBe(true);
  });

  it('is case-insensitive', () => {
    const hits = grepSearch([note('n1', 'NeEdLe', 'b')], [card('c1', 'f', 'nEEDle')], decks, 'needle');
    expect(hits).toHaveLength(2);
  });

  it('treats metacharacters in the query literally', () => {
    const notes = [note('n1', 'abc', 'a.c and a*c'), note('n2', 'x', 'abc')];
    expect(grepSearch(notes, [], decks, 'a.c').map(hitText)).toEqual(['a.c and a*c']);
    expect(grepSearch(notes, [], decks, '.*')).toEqual([]);
    expect(grepSearch(notes, [], decks, '(')).toEqual([]);
  });

  it('returns empty when nothing matches', () => {
    expect(grepSearch([note('n1', 't', 'b', ['x'])], [card('c1', 'f', 'b')], decks, 'zzz')).toEqual([]);
  });

  it('lists notes before cards, each in storage order', () => {
    const notes = [note('n1', 'k first', ''), note('n2', 'k second', '')];
    const cards = [card('c1', 'k card1', ''), card('c2', 'k card2', '')];
    const hits = grepSearch(notes, cards, decks, 'k');
    expect(hits.map((h) => h.kind)).toEqual(['note', 'note', 'flashcard', 'flashcard']);
    expect(hits.map(hitText)).toEqual(['k first', 'k second', 'k card1', 'k card2']);
  });

  it('labels hits with note title or deck name', () => {
    const hits = grepSearch([note('n1', 'T', 'body hit')], [card('c1', 'hit', 'x')], decks, 'hit');
    expect(hits[0].source).toBe('T');
    expect(hits[1].source).toBe('Deck One');
  });
});

describe('limitGrepHits', () => {
  const makeHits = (n: number) =>
    grepSearch(
      Array.from({ length: n }, (_, i) => note(`n${i}`, `hit ${i}`, '')),
      [],
      decks,
      'hit',
    );

  it('shows 50 and omits 10 for a 60-hit corpus', () => {
    const hits = makeHits(60);
    expect(hits).toHaveLength(60);
    const { shown, omitted } = limitGrepHits(hits, 50);
    expect(shown).toHaveLength(50);
    expect(omitted).toBe(10);
    expect(shown).toEqual(hits.slice(0, 50));
  });

  it('omits nothing at or below the limit', () => {
    expect(limitGrepHits(makeHits(50), 50).omitted).toBe(0);
    expect(limitGrepHits(makeHits(3), 50)).toMatchObject({ omitted: 0 });
    expect(limitGrepHits([], 50)).toEqual({ shown: [], omitted: 0 });
  });
});
