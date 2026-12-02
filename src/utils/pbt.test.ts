import { describe, it, expect } from 'vitest';
import { createRng, makeGen, forAll, forAllAsync, DEFAULT_RUNS } from './pbt';

describe('pbt helper', () => {
  it('createRng is deterministic per seed and differs across seeds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    const seqC = Array.from({ length: 20 }, () => c());
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('generators stay in range', () => {
    forAll(
      (g) => ({ n: g.int(-5, 5), s: g.string(10, 'ab'), arr: g.array(4, () => g.int(0, 1)) }),
      ({ n, s, arr }) => {
        expect(n).toBeGreaterThanOrEqual(-5);
        expect(n).toBeLessThanOrEqual(5);
        expect(s.length).toBeLessThanOrEqual(10);
        expect(/^[ab]*$/.test(s)).toBe(true);
        expect(arr.length).toBeLessThanOrEqual(4);
      },
    );
  });

  it('forAll runs 100 cases by default and honors the runs option', () => {
    let count = 0;
    expect(forAll((g) => g.int(0, 9), () => void count++)).toBe(DEFAULT_RUNS);
    expect(count).toBe(100);
    count = 0;
    expect(forAll((g) => g.int(0, 9), () => void count++, { runs: 250 })).toBe(250);
    expect(count).toBe(250);
  });

  it('forAll feeds the same inputs for the same seed', () => {
    const first: number[] = [];
    const second: number[] = [];
    forAll((g) => g.int(0, 1000), (n) => void first.push(n), { seed: 7 });
    forAll((g) => g.int(0, 1000), (n) => void second.push(n), { seed: 7 });
    expect(first).toEqual(second);
  });

  it('forAll reports the seed, run and input when a property fails', () => {
    expect(() =>
      forAll((g) => g.int(0, 10), (n) => n < 100 && n !== n, { seed: 5 }),
    ).toThrowError(/Property failed on run 1\/100 \(seed 5\).*Input: \d+/s);
    expect(() =>
      forAll((g) => g.int(0, 10), (n) => {
        expect(n).toBe(-1);
      }),
    ).toThrowError(/seed 1984/);
  });

  it('forAllAsync awaits properties and reports failures', async () => {
    let count = 0;
    await expect(forAllAsync((g) => g.int(0, 9), async () => void count++)).resolves.toBe(100);
    expect(count).toBe(100);
    await expect(forAllAsync((g) => g.int(0, 9), async () => false)).rejects.toThrowError(/Property failed/);
  });

  it('makeGen.pick only returns listed items', () => {
    const g = makeGen(createRng(1));
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 200; i++) expect(items).toContain(g.pick(items));
  });
});
