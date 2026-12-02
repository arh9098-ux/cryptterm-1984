// Note-to-Flashcard compiler (CRYPT-CC). Pure: no storage, clock, or randomness.

export interface CardCandidate {
  front: string;
  back: string;
  format: '::' | 'qa' | 'heading';
  line: number;
}

export interface CompileWarning {
  line: number;
  reason: string;
}

export interface CompileResult {
  candidates: CardCandidate[];
  counts: { term: number; qa: number; heading: number };
  warnings: CompileWarning[];
}

/** Text after a `Q:`/`A:` prefix (after optional leading spaces/tabs), or null if no match or empty text. */
function prefixed(line: string, prefix: 'Q:' | 'A:'): string | null {
  const stripped = line.replace(/^[ \t]+/, '');
  if (!stripped.startsWith(prefix)) return null;
  const text = stripped.slice(2).trim();
  return text === '' ? null : text;
}

function startsQ(line: string): boolean {
  return line.replace(/^[ \t]+/, '').startsWith('Q:');
}

function isHeadingLine(line: string): boolean {
  return line.startsWith('## ');
}

export function compileNoteBody(body: string): CompileResult {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const candidates: CardCandidate[] = [];
  const counts = { term: 0, qa: 0, heading: 0 };
  const warnings: CompileWarning[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const lineNo = i + 1;

    // Heading_Block: swallows every line up to the next `## ` line.
    if (isHeadingLine(line)) {
      const front = line.slice(3).trim();
      if (front === '') {
        i += 1; // `## ` with no text matches none of the formats
        continue;
      }
      let j = i + 1;
      const bodyLines: string[] = [];
      while (j < lines.length && !isHeadingLine(lines[j])) {
        bodyLines.push(lines[j]);
        j += 1;
      }
      const back = bodyLines.join('\n').trim();
      if (back === '') {
        warnings.push({ line: lineNo, reason: 'empty heading body' });
      } else {
        candidates.push({ front, back, format: 'heading', line: lineNo });
        counts.heading += 1;
      }
      i = j;
      continue;
    }

    // Q: line must be followed immediately by an A: line.
    const qText = prefixed(line, 'Q:');
    if (qText !== null) {
      const next = i + 1 < lines.length ? lines[i + 1] : undefined;
      const aText = next !== undefined ? prefixed(next, 'A:') : null;
      if (aText === null) {
        warnings.push({ line: lineNo, reason: 'orphan Q: with no following A:' });
        i += 1;
        continue;
      }
      const backLines = [aText];
      let j = i + 2;
      while (
        j < lines.length &&
        lines[j].trim() !== '' &&
        !startsQ(lines[j]) &&
        !isHeadingLine(lines[j])
      ) {
        backLines.push(lines[j]);
        j += 1;
      }
      candidates.push({
        front: qText,
        back: backLines.join('\n').trim(),
        format: 'qa',
        line: lineNo,
      });
      counts.qa += 1;
      i = j;
      continue;
    }

    // A: line not consumed by a preceding Q:.
    if (prefixed(line, 'A:') !== null) {
      warnings.push({ line: lineNo, reason: 'orphan A: with no preceding Q:' });
      i += 1;
      continue;
    }

    // Term_Line.
    const idx = line.indexOf('::');
    if (idx !== -1) {
      const front = line.slice(0, idx).trim();
      const back = line.slice(idx + 2).trim();
      if (front === '' || back === '') {
        warnings.push({ line: lineNo, reason: 'empty side of ::' });
      } else {
        candidates.push({ front, back, format: '::', line: lineNo });
        counts.term += 1;
      }
    }
    i += 1;
  }

  return { candidates, counts, warnings };
}
