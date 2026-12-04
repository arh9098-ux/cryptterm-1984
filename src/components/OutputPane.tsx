import { useEffect, useRef } from 'react';
import type { OutputLine } from '../data/types';
import { splitErrorPrefix } from '../utils/errorFormat';

interface OutputPaneProps {
  lines: OutputLine[];
}

export default function OutputPane({ lines }: OutputPaneProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [lines]);

  return (
    <div className="output-pane">
      {lines.map((line) => {
        // Error lines show exactly one prefix, even when the text already starts with [ERROR].
        const error = line.isError ? splitErrorPrefix(line.text) : null;
        return (
          <div
            key={line.id}
            className={`output-line${line.isError ? ' output-line--error' : ''}`}
          >
            {error && <span className="output-line__error-prefix">{error.prefix}</span>}
            {line.segments
              ? line.segments.map((seg, i) => (
                  <span key={i} className={seg.highlight ? 'output-line__highlight' : undefined}>
                    {seg.text}
                  </span>
                ))
              : error
                ? error.body
                : line.text}
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}