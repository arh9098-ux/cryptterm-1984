import { describe, it, expect } from 'vitest';
import { parseCommandLine } from './commandArgs';

describe('parseCommandLine', () => {
  it('parses a bare command with empty args', () => {
    expect(parseCommandLine('theme')).toEqual({ name: 'theme', args: '' });
  });

  it('parses a command with one argument', () => {
    expect(parseCommandLine('theme foo')).toEqual({ name: 'theme', args: 'foo' });
  });

  it('lowercases the name, preserves arg case, and trims whitespace', () => {
    expect(parseCommandLine('  COMPILE   My Note  ')).toEqual({
      name: 'compile',
      args: 'My Note',
    });
  });

  it('returns empty name and args for empty or whitespace-only input', () => {
    expect(parseCommandLine('')).toEqual({ name: '', args: '' });
    expect(parseCommandLine('   ')).toEqual({ name: '', args: '' });
  });
});
