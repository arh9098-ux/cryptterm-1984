/**
 * commandArgs.ts
 *
 * Pure helper that splits a command line into a command name and arguments.
 */

export interface ParsedCommand {
  /** Command_Name, lowercased. */
  name: string;
  /** Command_Args, original case, trimmed, '' when absent. */
  args: string;
}

/** Splits on the first whitespace run. Pure, no side effects. */
export function parseCommandLine(input: string): ParsedCommand {
  const line = input.trim();
  const match = /\s+/.exec(line);

  if (match === null) {
    return { name: line.toLowerCase(), args: '' };
  }

  return {
    name: line.slice(0, match.index).toLowerCase(),
    args: line.slice(match.index + match[0].length).trim(),
  };
}
