import { describe, it, expect } from 'vitest';
import { compileNoteBody } from './compiler';

describe('compileNoteBody', () => {
  it('compiles a Term :: Definition line (Req 5.2)', () => {
    const r = compileNoteBody('Mitosis :: Cell division :: part two');
    expect(r.candidates).toEqual([
      { front: 'Mitosis', back: 'Cell division :: part two', format: '::', line: 1 },
    ]);
    expect(r.counts).toEqual({ term: 1, qa: 0, heading: 0 });
    expect(r.warnings).toEqual([]);
  });

  it('compiles a Q:/A: pair (Req 5.3)', () => {
    const r = compileNoteBody('Q: Capital of France?\nA: Paris');
    expect(r.candidates).toEqual([
      { front: 'Capital of France?', back: 'Paris', format: 'qa', line: 1 },
    ]);
    expect(r.counts).toEqual({ term: 0, qa: 1, heading: 0 });
    expect(r.warnings).toEqual([]);
  });

  it('compiles a ## heading with body (Req 5.7)', () => {
    const r = compileNoteBody('## Photosynthesis\nPlants make sugar.\nUsing light.');
    expect(r.candidates).toEqual([
      { front: 'Photosynthesis', back: 'Plants make sugar.\nUsing light.', format: 'heading', line: 1 },
    ]);
    expect(r.counts).toEqual({ term: 0, qa: 0, heading: 1 });
    expect(r.warnings).toEqual([]);
  });

  it('joins multi-line answers until blank line, next Q:, or heading (Req 5.4)', () => {
    const r = compileNoteBody(
      ['Q: One?', 'A: first', 'second', '', 'ignored text', 'Q: Two?', 'A: x', 'y', '## H', 'body'].join('\n'),
    );
    const qa = r.candidates.filter((c) => c.format === 'qa');
    expect(qa).toEqual([
      { front: 'One?', back: 'first\nsecond', format: 'qa', line: 1 },
      { front: 'Two?', back: 'x\ny', format: 'qa', line: 6 },
    ]);
    expect(r.candidates[2]).toMatchObject({ front: 'H', back: 'body', format: 'heading', line: 9 });
    expect(r.counts).toEqual({ term: 0, qa: 2, heading: 1 });
    expect(r.warnings).toEqual([]);
  });

  it('ends a QA answer at a following Q: line without blank line', () => {
    const r = compileNoteBody('Q: a?\nA: b\nQ: c?\nA: d');
    expect(r.candidates.map((c) => [c.front, c.back])).toEqual([
      ['a?', 'b'],
      ['c?', 'd'],
    ]);
  });

  it('heading body swallows :: and Q: lines as plain text (Req 5.8)', () => {
    const r = compileNoteBody('## Topic\nA :: B\nQ: hi?\nA: there\nmore');
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]).toMatchObject({
      front: 'Topic',
      back: 'A :: B\nQ: hi?\nA: there\nmore',
      format: 'heading',
    });
    expect(r.counts).toEqual({ term: 0, qa: 0, heading: 1 });
    expect(r.warnings).toEqual([]);
  });

  it('warns on orphan Q: with its line number and skips it (Req 5.5)', () => {
    const r = compileNoteBody('intro\nQ: lonely?\n\nQ: next?\nA: ok');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].line).toBe(2);
    expect(r.candidates).toEqual([{ front: 'next?', back: 'ok', format: 'qa', line: 4 }]);
    expect(r.counts).toEqual({ term: 0, qa: 1, heading: 0 });
  });

  it('warns on orphan Q: at end of body', () => {
    const r = compileNoteBody('Q: last?');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].line).toBe(1);
    expect(r.candidates).toEqual([]);
  });

  it('warns on orphan A: with its line number (Req 5.6)', () => {
    const r = compileNoteBody('text\nA: nothing before\nCat :: Meow');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].line).toBe(2);
    expect(r.candidates).toEqual([{ front: 'Cat', back: 'Meow', format: '::', line: 3 }]);
    expect(r.counts).toEqual({ term: 1, qa: 0, heading: 0 });
  });

  it('warns on :: with an empty side, with line numbers (Req 5.10)', () => {
    const r = compileNoteBody('ok :: fine\n:: no front\nno back ::\n   ::   ');
    expect(r.warnings.map((w) => w.line)).toEqual([2, 3, 4]);
    expect(r.candidates).toHaveLength(1);
    expect(r.counts).toEqual({ term: 1, qa: 0, heading: 0 });
  });

  it('warns on a heading with an empty body (Req 5.9)', () => {
    const r = compileNoteBody('x\n## Empty\n   \n\n## Full\ncontent');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0].line).toBe(2);
    expect(r.candidates).toEqual([{ front: 'Full', back: 'content', format: 'heading', line: 5 }]);
    expect(r.counts).toEqual({ term: 0, qa: 0, heading: 1 });
  });

  it('ignores unmatched lines without warnings (Req 5.11)', () => {
    const r = compileNoteBody('just text\n  ## indented not heading\n\nmore');
    expect(r.candidates).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.counts).toEqual({ term: 0, qa: 0, heading: 0 });
  });

  it('emits candidates in order of appearance (Req 5.1)', () => {
    const r = compileNoteBody('A :: 1\nQ: q?\nA: a\n## H\nb');
    expect(r.candidates.map((c) => c.format)).toEqual(['::', 'qa', 'heading']);
    expect(r.candidates.map((c) => c.line)).toEqual([1, 2, 4]);
  });

  it('treats \\r\\n input identically to \\n input (Req 5.12)', () => {
    const lf = 'T :: D\nQ: q?\nA: a\nmore\n\nQ: orphan\n## H\nbody :: x\n## E\n';
    const crlf = lf.replace(/\n/g, '\r\n');
    expect(compileNoteBody(crlf)).toEqual(compileNoteBody(lf));
  });
});
