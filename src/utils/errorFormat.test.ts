import { describe, it, expect } from 'vitest';
import { splitErrorPrefix } from './errorFormat';
import { forAll } from './pbt';

describe('splitErrorPrefix', () => {
  it('adds one [ERROR] prefix to plain error text', () => {
    expect(splitErrorPrefix('note not found: "study"')).toEqual({ prefix: '[ERROR] ', body: 'note not found: "study"' });
  });

  it('does not double the prefix when the text already starts with [ERROR]', () => {
    expect(splitErrorPrefix('[ERROR] note not found: "study"')).toEqual({ prefix: '[ERROR] ', body: 'note not found: "study"' });
  });

  it('collapses repeated [ERROR] tags and ignores case and leading space', () => {
    expect(splitErrorPrefix('  [error] [ERROR]   usage: cat <title>')).toEqual({ prefix: '[ERROR] ', body: 'usage: cat <title>' });
  });

  it('keeps a [WARN] message a warning instead of labelling it [ERROR] [WARN]', () => {
    expect(splitErrorPrefix('[WARN] localStorage unavailable.')).toEqual({ prefix: '[WARN] ', body: 'localStorage unavailable.' });
  });

  it('only strips leading tags, not ones inside the message', () => {
    expect(splitErrorPrefix('failed: [ERROR] inner').body).toBe('failed: [ERROR] inner');
  });

  it('property: the displayed prefix plus body never contains a doubled prefix', () => {
    forAll(
      (g) => ({
        tags: g.array(4, () => g.pick(['[ERROR] ', '[error]', ' [ERROR]  ', '[WARN] '])).join(''),
        message: g.string(30, 'abc xyz:"<>'),
      }),
      ({ tags, message }) => {
        const { prefix, body } = splitErrorPrefix(tags + message);
        const shown = prefix + body;
        expect(shown).not.toMatch(/\[ERROR\]\s*\[ERROR\]/i);
        expect(shown).not.toMatch(/\[(ERROR|WARN)\]\s*\[(ERROR|WARN)\]/i);
        expect(body).not.toMatch(/^\s*\[(ERROR|WARN)\]/i);
      },
    );
  });
});