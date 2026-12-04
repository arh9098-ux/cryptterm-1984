// Error-line prefix handling. Message sources (command handlers, the router, import) often
// write "[ERROR] ..." into the text themselves, and the output pane also shows a prefix on
// error lines. Splitting the text here keeps exactly one prefix however the text was written.

export interface ErrorParts {
  /** The single prefix to display, e.g. "[ERROR] " or "[WARN] ". */
  prefix: string;
  /** The message text with every leading [ERROR] / [WARN] tag removed. */
  body: string;
}

const LEADING_TAG = /^\s*\[(ERROR|WARN)\]\s*/i;

/**
 * Removes all leading `[ERROR]` / `[WARN]` tags from `text`. The first tag found decides the
 * displayed prefix (a `[WARN]` message stays a warning); text without a tag gets `[ERROR]`.
 */
export function splitErrorPrefix(text: string): ErrorParts {
  let tag: 'ERROR' | 'WARN' | null = null;
  let body = text;
  for (;;) {
    const match = LEADING_TAG.exec(body);
    if (match === null) break;
    if (tag === null) tag = match[1].toUpperCase() as 'ERROR' | 'WARN';
    body = body.slice(match[0].length);
  }
  return { prefix: `[${tag ?? 'ERROR'}] `, body };
}