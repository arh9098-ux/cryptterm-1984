export interface CompletionResult {
  /** The new input text (equal to the input when nothing is completed). */
  text: string;
  /** Sorted matching command names when more than one matches; otherwise empty. */
  candidates: string[];
}

function longestCommonPrefix(names: string[]): string {
  let prefix = names[0];
  for (const name of names.slice(1)) {
    let i = 0;
    while (i < prefix.length && i < name.length && prefix[i] === name[i]) i++;
    prefix = prefix.slice(0, i);
  }
  return prefix;
}

/**
 * Tab-completion for command names. Pure.
 * Acts only when `text` is non-empty and contains no whitespace.
 * `argCommands` lists command names that take arguments (a trailing space is
 * appended when such a command is the single match).
 */
export function completeCommand(
  text: string,
  commandNames: string[],
  argCommands: string[] = [],
): CompletionResult {
  const unchanged: CompletionResult = { text, candidates: [] };
  if (text.length === 0 || /\s/.test(text)) return unchanged;

  const lower = text.toLowerCase();
  const matches = commandNames.filter((n) => n.toLowerCase().startsWith(lower));

  if (matches.length === 0) return unchanged;

  if (matches.length === 1) {
    const name = matches[0];
    return { text: argCommands.includes(name) ? `${name} ` : name, candidates: [] };
  }

  const sorted = [...matches].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const prefix = longestCommonPrefix(sorted);
  return {
    text: prefix.length > text.length ? prefix : text,
    candidates: sorted,
  };
}
