import { describe, it, expect } from 'vitest';
import { completeCommand } from './autocomplete';

const names = ['notes', 'new', 'note', 'focus', 'find', 'cards', 'theme', 'help'];

describe('completeCommand', () => {
  it('completes a single match without trailing space (Req 15.2)', () => {
    expect(completeCommand('fo', names)).toEqual({ text: 'focus', candidates: [] });
  });

  it('appends one trailing space for a single-match arg command (Req 15.2)', () => {
    expect(completeCommand('th', names, ['theme'])).toEqual({ text: 'theme ', candidates: [] });
  });

  it('does not add a space when the single match is not an arg command', () => {
    expect(completeCommand('he', names, ['theme'])).toEqual({ text: 'help', candidates: [] });
  });

  it('completes to the shared prefix with sorted candidates (Req 15.3, 15.4)', () => {
    const r = completeCommand('n', ['notes', 'note', 'new']);
    expect(r.text).toBe('n'); // 'n' is already the longest common prefix
    expect(r.candidates).toEqual(['new', 'note', 'notes']);

    const r2 = completeCommand('no', ['notes', 'note', 'new']);
    expect(r2.text).toBe('note');
    expect(r2.candidates).toEqual(['note', 'notes']);
  });

  it('leaves text unchanged when nothing matches (Req 15.5)', () => {
    expect(completeCommand('zzz', names)).toEqual({ text: 'zzz', candidates: [] });
  });

  it('is a no-op for empty text (Req 15.6)', () => {
    expect(completeCommand('', names)).toEqual({ text: '', candidates: [] });
  });

  it('is a no-op when text contains whitespace (Req 15.6)', () => {
    expect(completeCommand('notes ', names)).toEqual({ text: 'notes ', candidates: [] });
    expect(completeCommand('cards due', names)).toEqual({ text: 'cards due', candidates: [] });
    expect(completeCommand('a\tb', names)).toEqual({ text: 'a\tb', candidates: [] });
  });

  it('matches prefixes case-insensitively (Req 15.7)', () => {
    expect(completeCommand('FO', names)).toEqual({ text: 'focus', candidates: [] });
    expect(completeCommand('No', ['notes', 'note']).candidates).toEqual(['note', 'notes']);
  });
});
