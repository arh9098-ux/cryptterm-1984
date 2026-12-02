import { describe, it, expect } from 'vitest';
import { STARTER_NOTES } from './defaultContent';
import { compileNoteBody } from '../utils/compiler';
import { applyCompile } from '../utils/compileLog';
import { resolveNote } from '../utils/noteResolver';
import type { Deck, Flashcard } from './types';

const NEW_ID = 'd0e1f2a3-b4c5-4789-8abc-890123456789';
const ORIGINAL_IDS = [
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
];

const newNote = STARTER_NOTES.find((n) => n.id === NEW_ID);

describe('STARTER_NOTES', () => {
  it('contains the "Study Skills: Compile Me" note', () => {
    expect(newNote).toBeDefined();
    expect(newNote!.title).toBe('Study Skills: Compile Me');
  });

  it('compiles to at least 3 candidates and 0 warnings', () => {
    const result = compileNoteBody(newNote!.body);
    expect(result.candidates.length).toBeGreaterThanOrEqual(3);
    expect(result.warnings).toHaveLength(0);
  });

  it('has unique ids and keeps the original starter note ids', () => {
    const ids = STARTER_NOTES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ORIGINAL_IDS) expect(ids).toContain(id);
  });

  it('applyCompile creates one deck and all cards, then is idempotent', () => {
    const { candidates } = compileNoteBody(newNote!.body);
    const first = applyCompile(newNote!.title, candidates, [], []);
    expect(first.newDeck).not.toBeNull();
    expect(first.createdCards).toHaveLength(candidates.length);
    expect(first.duplicateCount).toBe(0);

    const decks: Deck[] = [first.newDeck!];
    const cards: Flashcard[] = first.createdCards;
    const second = applyCompile(newNote!.title, candidates, decks, cards);
    expect(second.newDeck).toBeNull();
    expect(second.createdCards).toHaveLength(0);
    expect(second.duplicateCount).toBe(candidates.length);
  });

  it('resolves the title prefix "Study Skills" to the new note', () => {
    const result = resolveNote(STARTER_NOTES, 'Study Skills');
    expect(result.kind).toBe('found');
    if (result.kind === 'found') expect(result.note.id).toBe(NEW_ID);
  });
});
