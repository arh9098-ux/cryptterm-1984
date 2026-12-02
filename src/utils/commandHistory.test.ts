import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  MAX_HISTORY,
  appendHistory,
  navigateHistory,
  loadHistory,
  saveHistory,
  type HistoryState,
} from './commandHistory';
import { STORAGE_KEYS } from '../data/types';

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

const IDLE: HistoryState = { position: null, draft: '' };

describe('appendHistory', () => {
  it('appends a new entry without mutating the input', () => {
    const input = ['a'];
    const out = appendHistory(input, 'b');
    expect(out).toEqual(['a', 'b']);
    expect(input).toEqual(['a']);
  });

  it('skips empty entries', () => {
    expect(appendHistory(['a'], '')).toEqual(['a']);
  });

  it('skips an entry equal to the most recent one', () => {
    expect(appendHistory(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });

  it('allows a duplicate of a non-most-recent entry', () => {
    expect(appendHistory(['a', 'b'], 'a')).toEqual(['a', 'b', 'a']);
  });

  it('caps the ring at 50, discarding the oldest', () => {
    let h: string[] = [];
    for (let i = 0; i < 60; i++) h = appendHistory(h, `c${i}`);
    expect(h).toHaveLength(MAX_HISTORY);
    expect(h[0]).toBe('c10');
    expect(h[49]).toBe('c59');
  });
});

describe('navigateHistory', () => {
  const h = ['one', 'two', 'three'];

  it('Up on first press shows newest entry and stores the draft', () => {
    const r = navigateHistory(h, IDLE, 'draft', 'up');
    expect(r.text).toBe('three');
    expect(r.state).toEqual({ position: 2, draft: 'draft' });
  });

  it('repeated Up walks toward older entries', () => {
    let r = navigateHistory(h, IDLE, 'd', 'up');
    r = navigateHistory(h, r.state, r.text, 'up');
    expect(r.text).toBe('two');
    r = navigateHistory(h, r.state, r.text, 'up');
    expect(r.text).toBe('one');
    expect(r.state.draft).toBe('d');
  });

  it('holds on the oldest entry on repeated Up', () => {
    let r = navigateHistory(h, IDLE, 'd', 'up');
    for (let i = 0; i < 5; i++) r = navigateHistory(h, r.state, r.text, 'up');
    expect(r.text).toBe('one');
    expect(r.state.position).toBe(0);
  });

  it('Down moves toward newer entries', () => {
    let r = navigateHistory(h, IDLE, 'd', 'up');
    r = navigateHistory(h, r.state, r.text, 'up');
    r = navigateHistory(h, r.state, r.text, 'down');
    expect(r.text).toBe('three');
    expect(r.state.position).toBe(2);
  });

  it('Down past the newest restores the draft and stops browsing', () => {
    let r = navigateHistory(h, IDLE, 'my draft', 'up');
    r = navigateHistory(h, r.state, r.text, 'down');
    expect(r.text).toBe('my draft');
    expect(r.state.position).toBeNull();
  });

  it('Down when not browsing is a no-op', () => {
    const r = navigateHistory(h, IDLE, 'typed', 'down');
    expect(r.text).toBe('typed');
    expect(r.state).toEqual(IDLE);
  });

  it('Up with empty history is a no-op', () => {
    const r = navigateHistory([], IDLE, 'typed', 'up');
    expect(r.text).toBe('typed');
    expect(r.state).toEqual(IDLE);
  });

  it('does not overwrite the draft while browsing', () => {
    let r = navigateHistory(h, IDLE, 'orig', 'up');
    r = navigateHistory(h, r.state, 'edited', 'up');
    expect(r.state.draft).toBe('orig');
  });
});

describe('loadHistory / saveHistory', () => {
  it('returns [] when the key is missing', () => {
    expect(loadHistory()).toEqual([]);
  });

  it('returns [] for unparsable JSON', () => {
    fake.setItem(STORAGE_KEYS.history, '{not json');
    expect(loadHistory()).toEqual([]);
  });

  it('returns [] for non-array JSON', () => {
    fake.setItem(STORAGE_KEYS.history, JSON.stringify({ a: 1 }));
    expect(loadHistory()).toEqual([]);
  });

  it('returns [] for an array containing non-strings', () => {
    fake.setItem(STORAGE_KEYS.history, JSON.stringify(['a', 1, 'b']));
    expect(loadHistory()).toEqual([]);
  });

  it('round-trips through save and load', () => {
    saveHistory(['notes', 'focus', 'help']);
    expect(loadHistory()).toEqual(['notes', 'focus', 'help']);
  });

  it('saves only the 50 most recent entries', () => {
    const big = Array.from({ length: 70 }, (_, i) => `c${i}`);
    saveHistory(big);
    const loaded = loadHistory();
    expect(loaded).toHaveLength(MAX_HISTORY);
    expect(loaded[0]).toBe('c20');
    expect(loaded[49]).toBe('c69');
  });
});
