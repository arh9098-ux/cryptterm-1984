import type { Note } from '../data/types';

export type ResolveResult =
  | { kind: 'found'; note: Note }
  | { kind: 'ambiguous'; candidates: { title: string; idPrefix: string }[] }
  | { kind: 'not-found'; reference: string };

function decide(matches: Note[]): ResolveResult | null {
  if (matches.length === 0) return null;
  if (matches.length === 1) return { kind: 'found', note: matches[0] };
  return {
    kind: 'ambiguous',
    candidates: matches.map((n) => ({ title: n.title, idPrefix: n.id.slice(0, 8) })),
  };
}

/**
 * Resolves a note reference in three stages: exact id, case-insensitive exact
 * trimmed title, case-insensitive trimmed-title prefix. The first stage with at
 * least one match decides the result. Pure; does not mutate its inputs.
 */
export function resolveNote(notes: Note[], reference: string): ResolveResult {
  const ref = reference.trim();
  const lower = ref.toLowerCase();

  const stages: ((n: Note) => boolean)[] = [
    (n) => n.id === ref,
    (n) => n.title.trim().toLowerCase() === lower,
    (n) => n.title.trim().toLowerCase().startsWith(lower),
  ];

  for (const test of stages) {
    const result = decide(notes.filter(test));
    if (result) return result;
  }
  return { kind: 'not-found', reference };
}
