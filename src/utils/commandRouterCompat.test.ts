import { describe, it, expect, vi } from 'vitest';
import { buildRouter, type CommandRegistry } from './commandRouter';

const V1_COMMANDS = [
  'notes',
  'focus',
  'cards',
  'theme',
  'sound',
  'help',
  'scanlines',
  'export',
  'import',
  'clear',
] as const;

function makeRegistry() {
  const registry: CommandRegistry = {};
  const spies: Record<string, ReturnType<typeof vi.fn<() => void>>> = {};
  for (const name of V1_COMMANDS) {
    spies[name] = vi.fn<() => void>();
    registry[name] = spies[name];
  }
  return { registry, spies };
}

describe('commandRouter v1 backward compatibility', () => {
  it.each(V1_COMMANDS)('matches v1 command "%s" and runs its action', (name) => {
    const { registry, spies } = makeRegistry();
    const route = buildRouter(registry);
    expect(route(name)).toEqual({ matched: true });
    expect(spies[name]).toHaveBeenCalledTimes(1);
  });

  it('still matches with surrounding whitespace and mixed case', () => {
    const { registry, spies } = makeRegistry();
    const route = buildRouter(registry);
    expect(route('  THEME  ').matched).toBe(true);
    expect(spies.theme).toHaveBeenCalledTimes(1);
  });

  it.each(V1_COMMANDS)('rejects "%s" given an argument with an error message', (name) => {
    const { registry, spies } = makeRegistry();
    const route = buildRouter(registry);
    const result = route(`${name} foo`);
    expect(result.matched).toBe(false);
    expect(result.errorMessage).toContain('[ERROR]');
    expect(result.errorMessage).toContain(`${name} foo`);
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();
  });

  it('keeps the v1 call signature: buildRouter(registry) returns (input) => result', () => {
    expect(buildRouter.length).toBe(1);
    expect(typeof buildRouter({})).toBe('function');
  });
});
