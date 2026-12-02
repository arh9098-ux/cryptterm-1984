// Zero-dependency property-based testing helper: a small seeded PRNG plus `forAll`.
// Deterministic by design: the same seed always generates the same inputs, so a failure
// message ("seed N, run K") is enough to reproduce it. Test-support code only; it is not
// imported by the app.

/** mulberry32: tiny, fast, good enough for test input generation. Returns floats in [0, 1). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generator helpers bound to one PRNG. */
export interface Gen {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  bool(): boolean;
  pick<T>(items: readonly T[]): T;
  /** String of length 0..maxLen drawn from `alphabet` (default: printable ASCII plus a few awkward characters). */
  string(maxLen?: number, alphabet?: string): string;
  /** Array of length 0..maxLen. */
  array<T>(maxLen: number, make: () => T): T[];
}

const DEFAULT_ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 \t\n\r:#.*()[]{}\\/?+-_=<>,;\'"!@$%^&|~`\u00e9\u4e2d\u{1F600}';
export function makeGen(next: () => number): Gen {
  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));
  const pick = <T,>(items: readonly T[]): T => items[int(0, items.length - 1)];
  return {
    next,
    int,
    bool: () => next() < 0.5,
    pick,
    string: (maxLen = 40, alphabet = DEFAULT_ALPHABET) => {
      const chars = Array.from(alphabet);
      const len = int(0, maxLen);
      let out = '';
      for (let i = 0; i < len; i++) out += chars[int(0, chars.length - 1)];
      return out;
    },
    array: <T,>(maxLen: number, make: () => T): T[] => {
      const len = int(0, maxLen);
      const out: T[] = [];
      for (let i = 0; i < len; i++) out.push(make());
      return out;
    },
  };
}

export interface ForAllOptions {
  /** Number of generated cases. Defaults to 100. */
  runs?: number;
  /** Base seed. Run k uses seed + k. Defaults to 1984. */
  seed?: number;
}

export const DEFAULT_RUNS = 100;
export const DEFAULT_SEED = 1984;

/**
 * Runs `property` against `runs` generated inputs. `property` may throw (for example via
 * `expect`) or return `false` to signal failure. On failure the error names the seed and run
 * and shows the generated input, so the case can be replayed with `forAll(..., { seed })`.
 * Returns the number of runs executed.
 */
export function forAll<T>(
  generate: (g: Gen) => T,
  property: (input: T) => boolean | void,
  options: ForAllOptions = {},
): number {
  const runs = options.runs ?? DEFAULT_RUNS;
  const baseSeed = options.seed ?? DEFAULT_SEED;
  for (let run = 0; run < runs; run++) {
    const seed = baseSeed + run;
    const input = generate(makeGen(createRng(seed)));
    let failure: unknown = null;
    try {
      if (property(input) === false) failure = new Error('property returned false');
    } catch (err) {
      failure = err;
    }
    if (failure !== null) {
      const reason = failure instanceof Error ? failure.message : String(failure);
      let shown: string;
      try {
        shown = JSON.stringify(input);
      } catch {
        shown = String(input);
      }
      throw new Error(`Property failed on run ${run + 1}/${runs} (seed ${seed}): ${reason}\nInput: ${shown}`);
    }
  }
  return runs;
}

/** Async variant of `forAll` for properties that await (for example FileReader-based import). */
export async function forAllAsync<T>(
  generate: (g: Gen) => T,
  property: (input: T) => Promise<boolean | void>,
  options: ForAllOptions = {},
): Promise<number> {
  const runs = options.runs ?? DEFAULT_RUNS;
  const baseSeed = options.seed ?? DEFAULT_SEED;
  for (let run = 0; run < runs; run++) {
    const seed = baseSeed + run;
    const input = generate(makeGen(createRng(seed)));
    let failure: unknown = null;
    try {
      if ((await property(input)) === false) failure = new Error('property returned false');
    } catch (err) {
      failure = err;
    }
    if (failure !== null) {
      const reason = failure instanceof Error ? failure.message : String(failure);
      let shown: string;
      try {
        shown = JSON.stringify(input);
      } catch {
        shown = String(input);
      }
      throw new Error(`Property failed on run ${run + 1}/${runs} (seed ${seed}): ${reason}\nInput: ${shown}`);
    }
  }
  return runs;
}
