import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createNote, updateNote, deleteNote, searchNotes } from './noteUtils';
import { readJson } from './storage';
import { STORAGE_KEYS, type Note } from '../data/types';

// ── localStorage stub ─────────────────────────────────────────────────────────
// Node 26 ships a built-in `localStorage` stub that is undefined when no
// --localstorage-file flag is provided, and it is non-configurable so jsdom
// cannot override it. We provide a minimal in-memory implementation instead.

function makeLocalStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() { return Object.keys(store).length; },
    key: (n: number) => Object.keys(store)[n] ?? null,
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { store = {}; },
  };
}

const fakeStorage = makeLocalStorage();
vi.stubGlobal('localStorage', fakeStorage);

beforeEach(() => {
  fakeStorage.clear();
});

// ── createNote ────────────────────────────────────────────────────────────────

describe('createNote', () => {
  it('returns a note with the supplied fields', () => {
    const note = createNote({ title: 'T', body: 'B', tags: ['a', 'b'] });
    expect(note.title).toBe('T');
    expect(note.body).toBe('B');
    expect(note.tags).toEqual(['a', 'b']);
  });

  it('assigns a non-empty id', () => {
    const note = createNote({ title: 'T', body: 'B', tags: [] });
    expect(note.id).toBeTruthy();
  });

  it('assigns a valid ISO 8601 createdAt timestamp', () => {
    const before = new Date().toISOString();
    const note = createNote({ title: 'T', body: 'B', tags: [] });
    const after = new Date().toISOString();
    expect(note.createdAt >= before).toBe(true);
    expect(note.createdAt <= after).toBe(true);
  });

  it('persists the note to localStorage', () => {
    const note = createNote({ title: 'T', body: 'B', tags: [] });
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(note.id);
  });

  it('appends when notes already exist', () => {
    createNote({ title: 'First', body: '', tags: [] });
    createNote({ title: 'Second', body: '', tags: [] });
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored).toHaveLength(2);
  });

  it('assigns unique ids to separate notes', () => {
    const a = createNote({ title: 'A', body: '', tags: [] });
    const b = createNote({ title: 'B', body: '', tags: [] });
    expect(a.id).not.toBe(b.id);
  });
});

// ── updateNote ────────────────────────────────────────────────────────────────

describe('updateNote', () => {
  it('updates the title without changing createdAt', () => {
    const original = createNote({ title: 'Old', body: 'Body', tags: [] });
    updateNote(original.id, { title: 'New' });
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    const updated = stored.find((n) => n.id === original.id)!;
    expect(updated.title).toBe('New');
    expect(updated.createdAt).toBe(original.createdAt);
  });

  it('updates body and tags independently', () => {
    const original = createNote({ title: 'T', body: 'old body', tags: ['x'] });
    updateNote(original.id, { body: 'new body', tags: ['y', 'z'] });
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    const updated = stored.find((n) => n.id === original.id)!;
    expect(updated.body).toBe('new body');
    expect(updated.tags).toEqual(['y', 'z']);
    expect(updated.title).toBe('T'); // unchanged
  });

  it('does nothing when id does not exist', () => {
    createNote({ title: 'T', body: 'B', tags: [] });
    updateNote('nonexistent-id', { title: 'Ghost' });
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored[0].title).toBe('T');
  });
});

// ── deleteNote ────────────────────────────────────────────────────────────────

describe('deleteNote', () => {
  it('removes the note with the matching id', () => {
    const a = createNote({ title: 'A', body: '', tags: [] });
    const b = createNote({ title: 'B', body: '', tags: [] });
    deleteNote(a.id);
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(b.id);
  });

  it('leaves the array unchanged when id does not exist', () => {
    createNote({ title: 'A', body: '', tags: [] });
    deleteNote('no-such-id');
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored).toHaveLength(1);
  });

  it('results in an empty array when deleting the only note', () => {
    const note = createNote({ title: 'Only', body: '', tags: [] });
    deleteNote(note.id);
    expect(readJson<Note[]>(STORAGE_KEYS.notes, [])).toHaveLength(0);
  });
});

// ── searchNotes ───────────────────────────────────────────────────────────────

describe('searchNotes', () => {
  const notes: Note[] = [
    {
      id: '1',
      title: 'JavaScript Basics',
      body: 'Variables and functions',
      tags: ['js', 'programming'],
      createdAt: '2024-01-01T00:00:00.000Z',
    },
    {
      id: '2',
      title: 'CSS Layout',
      body: 'Flexbox and Grid',
      tags: ['css', 'design'],
      createdAt: '2024-01-02T00:00:00.000Z',
    },
    {
      id: '3',
      title: 'React Hooks',
      body: 'useState and useEffect',
      tags: ['js', 'react'],
      createdAt: '2024-01-03T00:00:00.000Z',
    },
  ];

  it('returns all notes when query is empty', () => {
    expect(searchNotes(notes, '')).toHaveLength(3);
  });

  it('matches on title (case-insensitive)', () => {
    const results = searchNotes(notes, 'JAVASCRIPT');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('1');
  });

  it('matches on body (case-insensitive)', () => {
    const results = searchNotes(notes, 'flexbox');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('2');
  });

  it('matches on tags (case-insensitive)', () => {
    const results = searchNotes(notes, 'REACT');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('3');
  });

  it('returns multiple matches when several notes qualify', () => {
    // Both notes 1 and 3 have the 'js' tag
    const results = searchNotes(notes, 'js');
    expect(results).toHaveLength(2);
  });

  it('returns empty array when no note matches', () => {
    expect(searchNotes(notes, 'python')).toHaveLength(0);
  });

  it('does not modify storage (pure function)', () => {
    fakeStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    searchNotes(notes, 'react');
    // Storage must be untouched
    const stored = readJson<Note[]>(STORAGE_KEYS.notes, []);
    expect(stored).toEqual(notes);
  });
});
