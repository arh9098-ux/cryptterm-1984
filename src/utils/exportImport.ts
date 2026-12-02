import type { JsonBackup, Note } from '../data/types';

// ---- Validation ----------------------------------------------------------------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Optional SM-2 fields: absent is valid; present must be well-formed. */
function isValidSm2Fields(card: Record<string, unknown>): boolean {
  const { interval, easeFactor, repetitions, nextReviewDate } = card;
  if (
    interval !== undefined &&
    !(typeof interval === 'number' && Number.isFinite(interval) && interval >= 0)
  ) {
    return false;
  }
  if (
    easeFactor !== undefined &&
    !(typeof easeFactor === 'number' && Number.isFinite(easeFactor) && easeFactor >= 1.3)
  ) {
    return false;
  }
  if (
    repetitions !== undefined &&
    !(typeof repetitions === 'number' && Number.isInteger(repetitions) && repetitions >= 0)
  ) {
    return false;
  }
  if (
    nextReviewDate !== undefined &&
    !(typeof nextReviewDate === 'string' && DATE_RE.test(nextReviewDate))
  ) {
    return false;
  }
  return true;
}

export function validateBackup(raw: unknown): raw is JsonBackup {
  if (raw === null || typeof raw !== 'object') return false;

  const r = raw as Record<string, unknown>;

  if (r['version'] !== 1) return false;

  // Required array fields
  for (const key of ['notes', 'decks', 'flashcards', 'sessions', 'presets'] as const) {
    if (!Array.isArray(r[key])) return false;
  }

  // Settings object with required shape
  const settings = r['settings'];
  if (settings === null || typeof settings !== 'object') return false;

  const s = settings as Record<string, unknown>;
  if (typeof s['theme'] !== 'string') return false;
  if (typeof s['scanlines'] !== 'boolean') return false;
  if (typeof s['audioEnabled'] !== 'boolean') return false;

  // Every flashcard's masteryLevel must be a number in [0, 5]
  const flashcards = r['flashcards'] as unknown[];
  for (const card of flashcards) {
    if (card === null || typeof card !== 'object') return false;
    const c = card as Record<string, unknown>;
    const level = c['masteryLevel'];
    if (typeof level !== 'number' || level < 0 || level > 5) return false;
    if (!isValidSm2Fields(c)) return false;
  }

  return true;
}

// ---- Export to JSON ------------------------------------------------------------

export function exportToJson(data: JsonBackup): void {
  const payload: JsonBackup = { ...data, exportedAt: new Date().toISOString() };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });

  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const filename = `cryptterm-backup-${date}.json`;

  triggerDownload(blob, filename);
}

// ---- Import from JSON ----------------------------------------------------------

export function importFromJson(file: File): Promise<JsonBackup> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        if (typeof text !== 'string') {
          reject(new Error('Invalid backup file: schema validation failed.'));
          return;
        }

        const parsed: unknown = JSON.parse(text);

        if (!validateBackup(parsed)) {
          reject(new Error('Invalid backup file: schema validation failed.'));
          return;
        }

        resolve(parsed);
      } catch {
        reject(new Error('Invalid backup file: schema validation failed.'));
      }
    };

    reader.onerror = () => {
      reject(new Error('Invalid backup file: schema validation failed.'));
    };

    reader.readAsText(file);
  });
}

// ---- Export note as Markdown ---------------------------------------------------

export function exportNoteAsMarkdown(note: Note): void {
  const content = `# ${note.title}\n\n${note.body}\n`;
  const blob = new Blob([content], { type: 'text/markdown' });
  const filename = `${note.title.replace(/\s+/g, '-').toLowerCase()}.md`;
  triggerDownload(blob, filename);
}

// ---- Internal helper -----------------------------------------------------------

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
