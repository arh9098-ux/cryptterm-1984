import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAllData, saveAllData } from './storage';
import { STORAGE_KEYS } from '../data/types';

function makeFake() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  };
}

describe('loadAllData theme handling', () => {
  let fake: ReturnType<typeof makeFake>;

  beforeEach(() => {
    fake = makeFake();
    vi.stubGlobal('localStorage', fake);
  });

  it.each(['amber', 'ghost', 'green'] as const)('round-trips %s', (theme) => {
    const base = loadAllData();
    saveAllData({ ...base, settings: { ...base.settings, theme } });
    expect(loadAllData().settings.theme).toBe(theme);
  });

  it('falls back to green for a garbage theme string', () => {
    fake.setItem(STORAGE_KEYS.theme, 'purple');
    expect(loadAllData().settings.theme).toBe('green');
  });

  it('falls back to green when theme is missing', () => {
    expect(loadAllData().settings.theme).toBe('green');
  });
});
