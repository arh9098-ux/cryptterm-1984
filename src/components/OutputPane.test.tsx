import { describe, it, expect, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import OutputPane from './OutputPane';
import type { OutputLine } from '../data/types';

// jsdom does not implement scrollIntoView, which OutputPane calls after rendering.
beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});

const line = (text: string, isError?: boolean): OutputLine => ({ id: text, text, isError });

function renderedText(lines: OutputLine[]): string[] {
  const { container } = render(<OutputPane lines={lines} />);
  return [...container.querySelectorAll('.output-line')].map((el) => el.textContent ?? '');
}

describe('OutputPane error prefix', () => {
  it('renders one [ERROR] when the handler text already includes it (the "study" bug)', () => {
    const [text] = renderedText([line('[ERROR] note not found: "study"', true)]);
    expect(text).toBe('[ERROR] note not found: "study"');
    expect(text).not.toContain('[ERROR] [ERROR]');
  });

  it('adds one [ERROR] to error text that has no prefix', () => {
    expect(renderedText([line('something broke', true)])).toEqual(['[ERROR] something broke']);
  });

  it('does not label the router unknown-command message twice', () => {
    const message = `[ERROR] Unknown command: "foo". Type 'help' for available commands.`;
    const [text] = renderedText([line(message, true)]);
    expect(text.match(/\[ERROR\]/g)).toHaveLength(1);
  });

  it('renders a [WARN] line as a warning, not [ERROR] [WARN]', () => {
    expect(renderedText([line('[WARN] localStorage unavailable.', true)])).toEqual(['[WARN] localStorage unavailable.']);
  });

  it('leaves normal lines untouched', () => {
    expect(renderedText([line('> help'), line('[ERROR] shown literally', false)])).toEqual(['> help', '[ERROR] shown literally']);
  });
});