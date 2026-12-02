import { describe, it, expect } from 'vitest';
import { resolveNote } from './noteResolver';
import type { Note } from '../data/types';

function mk(id: string, title: string): Note {
  return { id, title, body: '', tags: [], createdAt: '2026-01-01T00:00:00.000Z' };
}

describe('resolveNote', () => {
  it('resolves by exact id', () => {
    const a = mk('aaaaaaaa-1111', 'Alpha');
    const b = mk('bbbbbbbb-2222', 'Beta');
    expect(resolveNote([a, b], 'bbbbbbbb-2222')).toEqual({ kind: 'found', note: b });
  });

  it('id beats a title that equals the same string', () => {
    const byId = mk('target', 'Something');
    const byTitle = mk('other-id', 'target');
    expect(resolveNote([byTitle, byId], 'target')).toEqual({ kind: 'found', note: byId });
  });

  it('exact title beats prefix matches', () => {
    const exact = mk('id-1', 'Math');
    const longer = mk('id-2', 'Mathematics');
    expect(resolveNote([longer, exact], 'math')).toEqual({ kind: 'found', note: exact });
  });

  it('matches title case-insensitively', () => {
    const n = mk('id-1', 'Linear Algebra');
    expect(resolveNote([n], 'LINEAR ALGEBRA')).toEqual({ kind: 'found', note: n });
  });

  it('trims the reference and the note title', () => {
    const n = mk('id-1', '  Padded Title  ');
    expect(resolveNote([n], '   padded title ')).toEqual({ kind: 'found', note: n });
  });

  it('resolves a unique prefix', () => {
    const n = mk('id-1', 'Thermodynamics');
    const m = mk('id-2', 'Optics');
    expect(resolveNote([n, m], 'thermo')).toEqual({ kind: 'found', note: n });
  });

  it('reports ambiguity with title and first 8 chars of id', () => {
    const a = mk('12345678-aaaa-bbbb', 'Chem 1');
    const b = mk('87654321-cccc-dddd', 'Chem 2');
    expect(resolveNote([a, b], 'chem')).toEqual({
      kind: 'ambiguous',
      candidates: [
        { title: 'Chem 1', idPrefix: '12345678' },
        { title: 'Chem 2', idPrefix: '87654321' },
      ],
    });
  });

  it('reports ambiguity for duplicate exact titles', () => {
    const a = mk('aaaaaaaa-1', 'Same');
    const b = mk('bbbbbbbb-2', 'same');
    const r = resolveNote([a, b], 'SAME');
    expect(r.kind).toBe('ambiguous');
    if (r.kind === 'ambiguous') expect(r.candidates).toHaveLength(2);
  });

  it('returns not-found containing the reference', () => {
    expect(resolveNote([mk('id-1', 'Alpha')], 'zzz')).toEqual({
      kind: 'not-found',
      reference: 'zzz',
    });
  });

  it('returns not-found for an empty note list', () => {
    expect(resolveNote([], 'x').kind).toBe('not-found');
  });

  it('empty reference matches every note at the prefix stage (caller handles empty args)', () => {
    const r = resolveNote([mk('id-1', 'A'), mk('id-2', 'B')], '');
    expect(r.kind).toBe('ambiguous');
    expect(resolveNote([mk('id-1', 'A')], '').kind).toBe('found');
  });

  it('does not mutate its inputs', () => {
    const notes = [mk('id-1', 'Chem 1'), mk('id-2', 'Chem 2')];
    const snapshot = JSON.parse(JSON.stringify(notes));
    const ref = '  chem ';
    resolveNote(notes, ref);
    expect(notes).toEqual(snapshot);
    expect(ref).toBe('  chem ');
  });

  it('is deterministic for repeated calls', () => {
    const notes = [mk('id-1', 'Chem 1'), mk('id-2', 'Chem 2')];
    expect(resolveNote(notes, 'chem')).toEqual(resolveNote(notes, 'chem'));
  });
});
