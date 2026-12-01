/**
 * commandRouter.ts
 *
 * Provides a pure, stateless command dispatcher.
 * The router normalizes input (trim + lowercase) and delegates
 * to a caller-supplied registry map.
 */

/** Maps a command name to the zero-argument action it executes. */
export type CommandRegistry = Record<string, () => void>;

/** Result returned by every router invocation. */
export interface CommandResult {
  matched: boolean;
  errorMessage?: string;
}

/**
 * Build a command router from a registry.
 *
 * Returns a function that:
 * 1. Trims whitespace from `input` and converts it to lowercase.
 * 2. Looks up the normalized string in `registry`.
 *    - Match  → calls the action, returns `{ matched: true }`.
 *    - No match → returns `{ matched: false, errorMessage }`.
 *
 * The router itself has no side effects beyond calling the matched action.
 */
export function buildRouter(
  registry: CommandRegistry,
): (input: string) => CommandResult {
  return function route(input: string): CommandResult {
    const normalizedInput = input.trim().toLowerCase();

    if (Object.prototype.hasOwnProperty.call(registry, normalizedInput)) {
      registry[normalizedInput]();
      return { matched: true };
    }

    return {
      matched: false,
      errorMessage: `[ERROR] Unknown command: "${normalizedInput}". Type 'help' for available commands.`,
    };
  };
}
