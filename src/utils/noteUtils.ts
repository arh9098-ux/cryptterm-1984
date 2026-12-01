import { type Note, STORAGE_KEYS } from '../data/types';
import { readJson, writeJson } from './storage';

/**
 * Creates a new note, persists it to localStorage, and returns it.
 * Requirements: 6.2, 6.3
 */
export function createNote(input: { title: string; body: string; tags: string[] }): Note {
  const note: Note = {
    id: crypto.randomUUID(),
    title: input.title,
    body: input.body,
    tags: input.tags,
    createdAt: new Date().toISOString(),
  };

  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  notes.push(note);
  writeJson(STORAGE_KEYS.notes, notes);

  return note;
}

/**
 * Applies patch fields to the note with the given id without altering createdAt.
 * Does nothing if no note with that id exists.
 * Requirements: 6.5, 6.6
 */
export function updateNote(
  id: string,
  patch: Partial<Pick<Note, 'title' | 'body' | 'tags'>>,
): void {
  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  const index = notes.findIndex((n) => n.id === id);
  if (index === -1) return;

  notes[index] = { ...notes[index], ...patch };
  writeJson(STORAGE_KEYS.notes, notes);
}

/**
 * Removes the note with the given id from localStorage.
 * Requirements: 6.8
 */
export function deleteNote(id: string): void {
  const notes = readJson<Note[]>(STORAGE_KEYS.notes, []);
  writeJson(
    STORAGE_KEYS.notes,
    notes.filter((n) => n.id !== id),
  );
}

/**
 * Returns notes whose title, body, or any tag contains query as a
 * case-insensitive substring. Pure function — does not access localStorage.
 * Requirements: 6.4, 6.7
 */
export function searchNotes(notes: Note[], query: string): Note[] {
  const q = query.toLowerCase();
  return notes.filter(
    (n) =>
      n.title.toLowerCase().includes(q) ||
      n.body.toLowerCase().includes(q) ||
      n.tags.some((tag) => tag.toLowerCase().includes(q)),
  );
}
