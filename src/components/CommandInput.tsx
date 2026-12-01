import { useState, useRef } from 'react';
import type { Theme } from '../data/types';

interface CommandInputProps {
  onSubmit: (value: string) => void;
  theme: Theme;
}

export default function CommandInput({ onSubmit, theme }: CommandInputProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      const trimmed = value.trimEnd();
      if (trimmed.length > 0) {
        onSubmit(trimmed);
      }
      setValue('');
    }
  }

  return (
    <div
      className="command-input"
      data-theme={theme}
      onClick={() => inputRef.current?.focus()}
    >
      <span className="command-input__prompt">C:\&gt;&nbsp;</span>
      <input
        ref={inputRef}
        className="command-input__field"
        type="text"
        value={value}
        style={{ width: `${value.length}ch` }}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Terminal command input"
      />
      <span className="command-input__cursor" aria-hidden="true">_</span>
      <span className="command-input__spacer" aria-hidden="true" />
    </div>
  );
}
