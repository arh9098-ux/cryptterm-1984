import type { Note, Deck, Flashcard } from '../data/types';

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareTimestamps(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return ta < tb ? -1 : 1;
  return cmp(a, b);
}

/** Format `ls` output: NOTES then DECKS sections. */
export function formatLs(notes: Note[], decks: Deck[], flashcards: Flashcard[]): string[] {
  const lines: string[] = ['NOTES'];

  const sortedNotes = [...notes].sort(
    (a, b) => compareTimestamps(a.createdAt, b.createdAt) || cmp(a.id, b.id),
  );
  if (sortedNotes.length === 0) {
    lines.push('(none)');
  } else {
    for (const n of sortedNotes) {
      lines.push(`${n.id.slice(0, 8)}  ${n.title}  [${n.tags.join(', ')}]`);
    }
  }

  lines.push('DECKS');
  const sortedDecks = [...decks].sort(
    (a, b) => cmp(a.name.toLowerCase(), b.name.toLowerCase()) || cmp(a.name, b.name) || cmp(a.id, b.id),
  );
  if (sortedDecks.length === 0) {
    lines.push('(none)');
  } else {
    for (const d of sortedDecks) {
      const count = flashcards.filter((c) => c.deckId === d.id).length;
      lines.push(`${d.name}  (${count} ${count === 1 ? 'card' : 'cards'})`);
    }
  }

  return lines;
}

/** Format `cat` output: title, tags, creation timestamp, then one line per body line. */
export function formatCat(note: Note): string[] {
  return [
    note.title,
    `Tags: ${note.tags.join(', ')}`,
    `Created: ${note.createdAt}`,
    ...note.body.split(/\r\n|\r|\n/),
  ];
}
