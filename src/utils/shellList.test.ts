import { describe, it, expect } from 'vitest';
import { formatLs, formatCat } from './shellList';
import type { Note, Deck, Flashcard } from '../data/types';

const note = (id: string, title: string, createdAt: string, tags: string[] = [], body = ''): Note => ({
  id,
  title,
  body,
  tags,
  createdAt,
});
const deck = (id: string, name: string): Deck => ({ id, name, createdAt: '2024-01-01T00:00:00.000Z' });
const card = (id: string, deckId: string): Flashcard => ({
  id,
  deckId,
  front: 'f',
  back: 'b',
  masteryLevel: 0,
});

describe('formatLs', () => {
  it('prints (none) for both empty sections', () => {
    expect(formatLs([], [], [])).toEqual(['NOTES', '(none)', 'DECKS', '(none)']);
  });

  it('prints (none) only for the empty section', () => {
    const out = formatLs([], [deck('d1', 'A')], []);
    expect(out).toEqual(['NOTES', '(none)', 'DECKS', 'A  (0 cards)']);
    const out2 = formatLs([note('abcdefgh1', 'T', '2024-01-01T00:00:00.000Z')], [], []);
    expect(out2[out2.length - 1]).toBe('(none)');
    expect(out2[0]).toBe('NOTES');
  });

  it('orders notes by creation timestamp ascending with 8-char id and tags', () => {
    const notes = [
      note('33333333-aaaa', 'Third', '2024-03-01T00:00:00.000Z', ['x']),
      note('11111111-bbbb', 'First', '2024-01-01T00:00:00.000Z', ['a', 'b']),
      note('22222222-cccc', 'Second', '2024-02-01T00:00:00.000Z', []),
    ];
    const out = formatLs(notes, [], []);
    expect(out.slice(0, 4)).toEqual([
      'NOTES',
      '11111111  First  [a, b]',
      '22222222  Second  []',
      '33333333  Third  [x]',
    ]);
    expect(out[4]).toBe('DECKS');
  });

  it('orders decks by name ascending, case-insensitively, with card counts', () => {
    const decks = [deck('d1', 'banana'), deck('d2', 'Apple'), deck('d3', 'cherry'), deck('d4', 'Banana2')];
    const out = formatLs([], decks, []);
    expect(out.slice(out.indexOf('DECKS') + 1)).toEqual([
      'Apple  (0 cards)',
      'banana  (0 cards)',
      'Banana2  (0 cards)',
      'cherry  (0 cards)',
    ]);
  });

  it('uses singular for 1 card and plural otherwise', () => {
    const decks = [deck('d1', 'One'), deck('d2', 'Many'), deck('d3', 'Zero')];
    const cards = [card('c1', 'd1'), card('c2', 'd2'), card('c3', 'd2'), card('c4', 'd2')];
    const out = formatLs([], decks, cards);
    expect(out.slice(out.indexOf('DECKS') + 1)).toEqual([
      'Many  (3 cards)',
      'One  (1 card)',
      'Zero  (0 cards)',
    ]);
  });
});

describe('formatCat', () => {
  it('prints title, tags, creation timestamp, then one line per body line', () => {
    const n = note('id', 'My Title', '2024-05-05T10:00:00.000Z', ['t1', 't2'], 'line1\nline2\nline3');
    expect(formatCat(n)).toEqual([
      'My Title',
      'Tags: t1, t2',
      'Created: 2024-05-05T10:00:00.000Z',
      'line1',
      'line2',
      'line3',
    ]);
  });

  it('splits \\r\\n bodies without leaving carriage returns', () => {
    const n = note('id', 'T', '2024-05-05T10:00:00.000Z', [], 'a\r\nb\r\nc');
    const out = formatCat(n);
    expect(out.slice(3)).toEqual(['a', 'b', 'c']);
    expect(out.some((l) => l.includes('\r'))).toBe(false);
  });

  it('emits a single empty body line for an empty body', () => {
    const out = formatCat(note('id', 'T', '2024-05-05T10:00:00.000Z', [], ''));
    expect(out.slice(3)).toEqual(['']);
  });
});
