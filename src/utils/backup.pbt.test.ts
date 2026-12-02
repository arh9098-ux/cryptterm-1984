// Property-based tests for JSON backup export/import (design properties 2, 4), v1 compatibility, theme restore.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { AppSettings, Flashcard, JsonBackup, Theme } from '../data/types';
import { STORAGE_KEYS } from '../data/types';
import { createRng, forAll, forAllAsync, makeGen, type Gen } from './pbt';
import { importFromJson, validateBackup } from './exportImport';
import { loadAllData, saveAllData } from './storage';

class MemoryStorage {
  private data = new Map<string, string>();
  get length(): number { return this.data.size; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string): void { this.data.set(k, String(v)); }
  removeItem(k: string): void { this.data.delete(k); }
  clear(): void { this.data.clear(); }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
});

const THEMES: Theme[] = ['green', 'amber', 'ghost'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function genIso(g: Gen): string {
  return `20${pad(g.int(20, 32))}-${pad(g.int(1, 12))}-${pad(g.int(1, 28))}T${pad(g.int(0, 23))}:${pad(g.int(0, 59))}:00.000Z`;
}

function genCard(g: Gen, withSm2: boolean): Flashcard {
  const card: Flashcard = {
    id: g.string(10, 'abcdef0123456789') + 'c',
    deckId: 'd' + g.int(0, 3),
    front: g.string(30),
    back: g.string(30),
    masteryLevel: g.int(0, 5),
  };
  if (withSm2 && g.bool()) {
    card.interval = g.int(0, 365);
    card.easeFactor = 1.3 + g.next() * 1.9;
    card.repetitions = g.int(0, 30);
    card.nextReviewDate = `20${pad(g.int(20, 32))}-${pad(g.int(1, 12))}-${pad(g.int(1, 28))}`;
  }
  return card;
}

function genBackup(g: Gen, withSm2 = true): JsonBackup {
  const settings: AppSettings = { theme: g.pick(THEMES), scanlines: g.bool(), audioEnabled: g.bool() };
  return {
    version: 1,
    exportedAt: genIso(g),
    settings,
    notes: g.array(5, () => ({ id: g.string(12, 'abcdef0123456789') + 'n', title: g.string(20), body: g.string(80), tags: g.array(3, () => g.string(8)), createdAt: genIso(g) })),
    presets: g.array(3, () => ({ id: g.string(6, 'abc123') + 'p', name: g.string(12), workMinutes: g.int(1, 90), breakMinutes: g.int(1, 30) })),
    sessions: g.array(5, () => ({ id: g.string(6, 'abc123') + 's', workMinutes: g.int(1, 90), startTime: genIso(g), endTime: genIso(g) })),
    decks: g.array(3, () => ({ id: 'd' + g.int(0, 3), name: g.string(15), createdAt: genIso(g) })),
    flashcards: g.array(8, () => genCard(g, withSm2)),
  };
}

/** Everything except `exportedAt`, which loadAllData always stamps fresh. */
function payload(b: JsonBackup) {
  const { exportedAt: _ignored, ...rest } = b;
  void _ignored;
  return rest;
}

describe('backup properties', () => {
  it('P4: saveAllData then loadAllData preserves every field, including theme and SM-2 state', () => {
    forAll(genBackup, (backup) => {
      localStorage.clear();
      saveAllData(backup);
      expect(payload(loadAllData())).toEqual(payload(backup));
    });
  });

  it('P2: valid v1 and v2 backups pass validateBackup and survive JSON serialization', () => {
    forAll(genBackup, (backup) => {
      expect(validateBackup(backup)).toBe(true);
      expect(validateBackup(JSON.parse(JSON.stringify(backup)))).toBe(true);
    });
  });

  it('P4: importFromJson returns exactly what was exported', async () => {
    await forAllAsync(genBackup, async (backup) => {
      const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
      expect(await importFromJson(file)).toEqual(JSON.parse(JSON.stringify(backup)));
    });
  });

  it('v1 backups (cards without SM-2 fields) validate and cards stay free of SM-2 keys', () => {
    forAll((g) => genBackup(g, false), (backup) => {
      expect(validateBackup(backup)).toBe(true);
      localStorage.clear();
      saveAllData(backup);
      for (const card of loadAllData().flashcards) {
        for (const key of ['interval', 'easeFactor', 'repetitions', 'nextReviewDate']) {
          expect(Object.prototype.hasOwnProperty.call(card, key)).toBe(false);
        }
      }
    });
  });

  it('theme restore: every theme round-trips and garbage or missing values fall back to green', () => {
    forAll(
      (g) => ({ theme: g.pick(THEMES), junk: g.string(12) }),
      ({ theme, junk }) => {
        localStorage.clear();
        localStorage.setItem(STORAGE_KEYS.theme, theme);
        expect(loadAllData().settings.theme).toBe(theme);
        localStorage.setItem(STORAGE_KEYS.theme, junk);
        const expected = (THEMES as string[]).includes(junk) ? junk : 'green';
        expect(loadAllData().settings.theme).toBe(expected);
        localStorage.removeItem(STORAGE_KEYS.theme);
        expect(loadAllData().settings.theme).toBe('green');
      },
    );
  });

  it('P2: validateBackup rejects a backup with one corrupted field', () => {
    const corruptions: Array<(b: JsonBackup) => unknown> = [
      (b) => ({ ...b, version: 2 }),
      (b) => ({ ...b, notes: 'nope' }),
      (b) => ({ ...b, settings: { ...b.settings, theme: 7 } }),
      (b) => ({ ...b, flashcards: [...b.flashcards, { ...genCard(makeSeeded(), false), masteryLevel: 6 }] }),
      (b) => ({ ...b, flashcards: [...b.flashcards, { ...genCard(makeSeeded(), false), easeFactor: 1.2 }] }),
      (b) => ({ ...b, flashcards: [...b.flashcards, { ...genCard(makeSeeded(), false), interval: -1 }] }),
      (b) => ({ ...b, flashcards: [...b.flashcards, { ...genCard(makeSeeded(), false), repetitions: 1.5 }] }),
      (b) => ({ ...b, flashcards: [...b.flashcards, { ...genCard(makeSeeded(), false), nextReviewDate: '2025/01/01' }] }),
    ];
    forAll(
      (g) => ({ backup: genBackup(g), which: g.int(0, corruptions.length - 1) }),
      ({ backup, which }) => {
        expect(validateBackup(corruptions[which](backup))).toBe(false);
      },
    );
  });

  it('P2: validateBackup never throws on arbitrary junk and rejects it', () => {
    function junk(g: Gen, depth = 0): unknown {
      const kind = g.int(0, depth > 2 ? 4 : 7);
      switch (kind) {
        case 0: return null;
        case 1: return g.string(10);
        case 2: return g.int(-5, 500);
        case 3: return g.bool();
        case 4: return undefined;
        case 5: return g.array(3, () => junk(g, depth + 1));
        default: {
          const o: Record<string, unknown> = {};
          for (const k of ['version', 'notes', 'settings', 'flashcards', 'decks', 'x']) if (g.bool()) o[k] = junk(g, depth + 1);
          return o;
        }
      }
    }
    forAll((g) => junk(g), (value) => {
      expect(validateBackup(value)).toBe(false);
    });
  });

  it('the export payload has no history key, so command history never leaks into backups', () => {
    forAll(genBackup, (backup) => {
      localStorage.clear();
      saveAllData(backup);
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(['notes', 'ls']));
      expect(Object.keys(loadAllData()).sort()).toEqual(
        ['decks', 'exportedAt', 'flashcards', 'notes', 'presets', 'sessions', 'settings', 'version'],
      );
    });
  });
});

function makeSeeded(): Gen {
  return makeGen(createRng(99));
}
