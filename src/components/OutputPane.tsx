import { useEffect, useRef } from 'react';
import type { OutputLine } from '../data/types';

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
      {lines.map((line) => (
        <div
          key={line.id}
          className={`output-line${line.isError ? ' output-line--error' : ''}`}
        >
          {line.isError && <span className="output-line__error-prefix">[ERROR] </span>}
          {line.segments
            ? line.segments.map((seg, i) => (
                <span key={i} className={seg.highlight ? 'output-line__highlight' : undefined}>
                  {seg.text}
                </span>
              ))
            : line.text}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
