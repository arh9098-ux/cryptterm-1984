// Property-based safety tests for the shell: command parsing, routing, grep, and Tab completion.
import { describe, it, expect, vi } from 'vitest';
import type { Deck, Flashcard, Note } from '../data/types';
import { COMMAND_LIST } from '../data/commands';
import { forAll, type Gen } from './pbt';
import { parseCommandLine } from './commandArgs';
import { buildRouter } from './commandRouter';
import { grepSearch, limitGrepHits, splitSegments } from './shellSearch';
import { completeCommand } from './autocomplete';

const NAMES = COMMAND_LIST.map((c) => c.name);
const ARG_NAMES = COMMAND_LIST.filter((c) => c.args).map((c) => c.name);
const META = '.*+?^${}()|[]\\ ';
const WS = ' \t\n\r';

function genInput(g: Gen): string {
  switch (g.int(0, 3)) {
    case 0: return g.string(60);
    case 1: return g.pick(NAMES) + g.string(3, WS) + g.string(20);
    case 2: return g.string(4, WS) + g.pick(NAMES).toUpperCase() + g.string(4, WS);
    default: return g.string(30, META + 'abc');
  }
}

function genNote(g: Gen): Note {
  return { id: g.string(8, 'abcdef0123'), title: g.string(20), body: g.string(120), tags: g.array(3, () => g.string(8)), createdAt: '2025-01-01T00:00:00.000Z' };
}
function genCard(g: Gen): Flashcard {
  return { id: g.string(8, 'abcdef0123'), deckId: 'd1', front: g.string(30), back: g.string(30), masteryLevel: 0 };
}

describe('command parser properties', () => {
  it('parseCommandLine never throws and returns a lowercase, whitespace-free name with trimmed args', () => {
    forAll(genInput, (input) => {
      const { name, args } = parseCommandLine(input);
      expect(name).toBe(name.toLowerCase());
      expect(/\s/.test(name)).toBe(false);
      expect(args).toBe(args.trim());
      const trimmed = input.trim();
      expect(trimmed.toLowerCase().startsWith(name)).toBe(true);
      if (args !== '') expect(trimmed.endsWith(args)).toBe(true);
      if (trimmed === '') expect(`${name}${args}`).toBe('');
    });
  });

  it('parseCommandLine keeps the argument casing exactly', () => {
    forAll(
      (g) => ({ name: g.pick(NAMES), arg: 'X' + g.string(15, 'aBcDeF  gH') + 'Y' }),
      ({ name, arg }) => {
        expect(parseCommandLine(`  ${name.toUpperCase()}   ${arg}  `)).toEqual({ name, args: arg.trim() });
      },
    );
  });

  it('router: never throws; matches exactly the normalized registered names; reports an error otherwise', () => {
    forAll(genInput, (input) => {
      const calls = vi.fn();
      const registry = Object.fromEntries(['notes', 'focus', 'cards', 'theme', 'sound', 'help', 'scanlines', 'export', 'import', 'clear'].map((n) => [n, () => calls(n)]));
      const result = buildRouter(registry)(input);
      const normalized = input.trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(registry, normalized)) {
        expect(result.matched).toBe(true);
        expect(calls).toHaveBeenCalledTimes(1);
      } else {
        expect(result.matched).toBe(false);
        expect(result.errorMessage ?? '').not.toBe('');
        expect(calls).not.toHaveBeenCalled();
      }
    });
  });

  it('router: prototype-chain names like constructor or __proto__ never match', () => {
    forAll(
      (g) => g.pick(['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']),
      (name) => {
        expect(buildRouter({ notes: () => undefined })(name).matched).toBe(false);
      },
    );
  });
});

describe('grep properties', () => {
  it('splitSegments: never throws on regex metacharacters, segments rebuild the text, highlights equal the query', () => {
    forAll(
      (g) => ({ text: g.string(80, META + 'abAB \n'), query: g.string(4, META + 'aB') }),
      ({ text, query }) => {
        const segments = splitSegments(text, query);
        expect(segments.map((s) => s.text).join('')).toBe(text);
        for (const s of segments) {
          if (s.highlight) expect(s.text.toLowerCase()).toBe(query.toLowerCase());
        }
        if (query === '') expect(segments.some((s) => s.highlight)).toBe(false);
      },
    );
  });

  it('splitSegments: text containing the query always yields a highlight', () => {
    forAll(
      (g) => ({ before: g.string(10, 'xyz'), query: g.string(5, META + 'ab') || 'a', after: g.string(10, 'xyz') }),
      ({ before, query, after }) => {
        const segments = splitSegments(before + query.toUpperCase() + after, query);
        expect(segments.some((s) => s.highlight)).toBe(true);
      },
    );
  });

  it('grepSearch: never throws; each hit contains the query and highlights it; empty query finds nothing', () => {
    forAll(
      (g) => ({ notes: g.array(5, () => genNote(g)), cards: g.array(5, () => genCard(g)), query: g.string(3, META + 'abc') }),
      ({ notes, cards, query }) => {
        const decks = new Map<string, Deck>([['d1', { id: 'd1', name: 'Deck', createdAt: 't' }]]);
        const hits = grepSearch(notes, cards, decks, query);
        if (query === '') {
          expect(hits).toEqual([]);
          return;
        }
        for (const hit of hits) {
          const line = hit.segments.map((s) => s.text).join('');
          expect(line.toLowerCase()).toContain(query.toLowerCase());
          expect(hit.segments.some((s) => s.highlight)).toBe(true);
        }
        const kinds = hits.map((h) => h.kind);
        expect(kinds.join(',')).toBe([...kinds].sort((a, b) => (a === b ? 0 : a === 'note' ? -1 : 1)).join(','));
      },
    );
  });

  it('limitGrepHits: shown is capped at the limit and shown + omitted equals the total', () => {
    forAll(
      (g) => g.int(0, 200),
      (total) => {
        const hits = Array.from({ length: total }, (_, i) => ({ source: String(i), segments: [{ text: 'x', highlight: false }], kind: 'note' as const }));
        const { shown, omitted } = limitGrepHits(hits, 50);
        expect(shown.length).toBe(Math.min(total, 50));
        expect(shown.length + omitted).toBe(total);
      },
    );
  });
});

describe('Tab completion properties', () => {
  it('never throws; whitespace, empty, and unmatched text are left unchanged', () => {
    forAll(genInput, (text) => {
      const result = completeCommand(text, NAMES, ARG_NAMES);
      const hasMatch = text.length > 0 && !/\s/.test(text) && NAMES.some((n) => n.startsWith(text.toLowerCase()));
      if (!hasMatch) {
        expect(result).toEqual({ text, candidates: [] });
      }
    });
  });

  it('completion extends the typed prefix, candidates are sorted real matches, and it is idempotent', () => {
    forAll(
      (g) => {
        const name = g.pick(NAMES);
        const prefix = name.slice(0, g.int(1, name.length));
        return g.bool() ? prefix : prefix.toUpperCase();
      },
      (text) => {
        const result = completeCommand(text, NAMES, ARG_NAMES);
        const lower = text.toLowerCase();
        expect(result.text.toLowerCase().startsWith(lower)).toBe(true);
        expect([...result.candidates]).toEqual([...result.candidates].sort());
        for (const c of result.candidates) expect(c.startsWith(lower)).toBe(true);
        if (result.candidates.length > 1) expect(result.candidates.length).toBe(NAMES.filter((n) => n.startsWith(lower)).length);
        const again = completeCommand(result.text, NAMES, ARG_NAMES);
        expect(again.text).toBe(result.text);
      },
    );
  });

  it('a unique match completes to the command name, with a trailing space only for argument commands', () => {
    forAll(
      (g) => g.pick(NAMES),
      (name) => {
        const unique = NAMES.filter((n) => n.startsWith(name)).length === 1;
        const result = completeCommand(name, NAMES, ARG_NAMES);
        if (unique) {
          expect(result.text).toBe(ARG_NAMES.includes(name) ? name + ' ' : name);
          expect(result.candidates).toEqual([]);
        }
      },
    );
  });
});
