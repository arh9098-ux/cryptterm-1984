import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { validateBackup, importFromJson, exportToJson } from './exportImport';
import { loadAllData, saveAllData } from './storage';
import { STORAGE_KEYS, type JsonBackup } from '../data/types';

// ── localStorage stub (same approach as cardUtils.test.ts) ────────────────────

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

let fake: Storage;

beforeEach(() => {
  fake = makeLocalStorage();
  vi.stubGlobal('localStorage', fake);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

type Card = Record<string, unknown>;

function baseCard(extra: Card = {}): Card {
  return {
    id: 'c1',
    deckId: 'd1',
    front: 'front',
    back: 'back',
    masteryLevel: 2,
    ...extra,
  };
}

function makeBackup(cards: Card[]): Record<string, unknown> {
  return {
    version: 1,
    exportedAt: '2024-01-01T00:00:00.000Z',
    settings: { theme: 'green', scanlines: false, audioEnabled: false },
    notes: [],
    presets: [],
    sessions: [],
    decks: [{ id: 'd1', name: 'Deck' }],
    flashcards: cards,
  };
}

function fileOf(obj: unknown): File {
  return new File([JSON.stringify(obj)], 'backup.json', { type: 'application/json' });
}

const VALID_SM2 = {
  interval: 6,
  easeFactor: 2.5,
  repetitions: 2,
  nextReviewDate: '2024-05-01',
};

// ── validateBackup ────────────────────────────────────────────────────────────

describe('validateBackup – SM-2 fields', () => {
  it('accepts a v1 backup whose cards have no SM-2 fields (Req 2.3)', () => {
    expect(validateBackup(makeBackup([baseCard(), baseCard({ id: 'c2' })]))).toBe(true);
  });

  it('accepts a backup whose cards have valid SM-2 fields (Req 2.4)', () => {
    expect(validateBackup(makeBackup([baseCard(VALID_SM2)]))).toBe(true);
  });

  it('accepts boundary values: interval 0, easeFactor 1.3, repetitions 0', () => {
    const card = baseCard({ interval: 0, easeFactor: 1.3, repetitions: 0 });
    expect(validateBackup(makeBackup([card]))).toBe(true);
  });

  it('accepts a partial set of SM-2 fields', () => {
    expect(validateBackup(makeBackup([baseCard({ interval: 3 })]))).toBe(true);
  });

  const invalid: Array<[string, Card]> = [
    ['negative interval', { interval: -1 }],
    ['easeFactor below 1.3', { easeFactor: 1.29 }],
    ['non-integer repetitions', { repetitions: 1.5 }],
    ['negative repetitions', { repetitions: -1 }],
    ['malformed nextReviewDate (wrong format)', { nextReviewDate: '05/01/2024' }],
    ['malformed nextReviewDate (with time)', { nextReviewDate: '2024-05-01T00:00:00Z' }],
    ['string interval', { interval: '6' }],
    ['string easeFactor', { easeFactor: '2.5' }],
    ['string repetitions', { repetitions: '2' }],
    ['numeric nextReviewDate', { nextReviewDate: 20240501 }],
    ['null interval', { interval: null }],
    ['NaN easeFactor', { easeFactor: NaN }],
  ];

  it.each(invalid)('rejects %s (Req 2.5)', (_name, extra) => {
    expect(validateBackup(makeBackup([baseCard(extra)]))).toBe(false);
  });

  it('rejects the backup if only one of several cards is invalid', () => {
    const cards = [baseCard(VALID_SM2), baseCard({ id: 'c2', interval: -5 })];
    expect(validateBackup(makeBackup(cards))).toBe(false);
  });

  it('still rejects an out-of-range masteryLevel', () => {
    expect(validateBackup(makeBackup([baseCard({ masteryLevel: 6 })]))).toBe(false);
  });
});

// ── importFromJson ────────────────────────────────────────────────────────────

describe('importFromJson – SM-2 fields', () => {
  it('loads v1 cards without adding SM-2 fields (Req 2.2)', async () => {
    const result = await importFromJson(fileOf(makeBackup([baseCard()])));
    expect(result.flashcards).toHaveLength(1);
    const card = result.flashcards[0] as unknown as Card;
    for (const key of ['interval', 'easeFactor', 'repetitions', 'nextReviewDate']) {
      expect(key in card).toBe(false);
    }
    expect(result.version).toBe(1);
  });

  it('preserves valid SM-2 fields on imported cards (Req 2.4)', async () => {
    const result = await importFromJson(fileOf(makeBackup([baseCard(VALID_SM2)])));
    expect(result.flashcards[0]).toMatchObject(VALID_SM2);
  });

  it('rejects a backup with an invalid SM-2 field (Req 2.5)', async () => {
    await expect(
      importFromJson(fileOf(makeBackup([baseCard({ easeFactor: 1.0 })]))),
    ).rejects.toThrow(/Invalid backup file/);
  });

  it('leaves existing stored data unchanged after a rejected import (Req 2.5)', async () => {
    const existing = makeBackup([baseCard({ id: 'keep', ...VALID_SM2 })]) as unknown as JsonBackup;
    saveAllData(existing);

    const snapshot: Record<string, string | null> = {};
    for (const key of Object.values(STORAGE_KEYS)) snapshot[key] = fake.getItem(key);

    const bad = makeBackup([baseCard({ id: 'bad', interval: -1 })]);
    // Mirror the app flow: save only when import succeeds.
    await importFromJson(fileOf(bad)).then(saveAllData, () => undefined);

    for (const key of Object.values(STORAGE_KEYS)) {
      expect(fake.getItem(key)).toBe(snapshot[key]);
    }
    expect(loadAllData().flashcards.map((c) => c.id)).toEqual(['keep']);
  });

  it('round-trips a v1 backup through saveAllData/loadAllData without SM-2 fields', async () => {
    const imported = await importFromJson(fileOf(makeBackup([baseCard()])));
    saveAllData(imported);
    const card = loadAllData().flashcards[0] as unknown as Card;
    expect('interval' in card).toBe(false);
    expect('easeFactor' in card).toBe(false);
    expect('repetitions' in card).toBe(false);
    expect('nextReviewDate' in card).toBe(false);
  });
});

// ── export: no history key (Req 14.14) ────────────────────────────────────────

describe('export backup excludes command history (Req 14.14)', () => {
  it('loadAllData output has no history key even when history is stored', () => {
    fake.setItem(STORAGE_KEYS.history, JSON.stringify(['notes', 'cards']));
    const data = loadAllData() as unknown as Record<string, unknown>;
    expect('history' in data).toBe(false);
    expect(Object.keys(data).sort()).toEqual(
      ['decks', 'exportedAt', 'flashcards', 'notes', 'presets', 'sessions', 'settings', 'version'],
    );
    expect(JSON.stringify(data)).not.toContain('ct84_history');
  });

  it('exportToJson serialises a backup with no history key', async () => {
    fake.setItem(STORAGE_KEYS.history, JSON.stringify(['notes']));
    let captured: Blob | undefined;
    vi.stubGlobal('URL', {
      createObjectURL: (b: Blob) => { captured = b; return 'blob:x'; },
      revokeObjectURL: () => undefined,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    exportToJson(loadAllData());
    expect(captured).toBeDefined();

    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(captured as Blob);
    });
    const parsed = JSON.parse(text) as Record<string, unknown>;
    expect('history' in parsed).toBe(false);
    expect(validateBackup(parsed)).toBe(true);
  });
});
