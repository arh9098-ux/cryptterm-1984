import { useState, useRef } from 'react';
import type { Theme } from '../data/types';
import {
  loadHistory,
  appendHistory,
  saveHistory,
  navigateHistory,
  type HistoryState,
} from '../utils/commandHistory';

import { completeCommand } from '../utils/autocomplete';
import { COMMAND_LIST } from '../data/commands';

const COMMAND_NAMES = COMMAND_LIST.map((c) => c.name);
const ARG_COMMAND_NAMES = COMMAND_LIST.filter((c) => c.args).map((c) => c.name);

interface CommandInputProps {
  onSubmit: (value: string) => void;
  theme: Theme;
  onShowCandidates?: (candidates: string[]) => void;
}

export default function CommandInput({ onSubmit, theme, onShowCandidates }: CommandInputProps) {
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>(() => loadHistory());
  const [historyState, setHistoryState] = useState<HistoryState>({ position: null, draft: '' });
  const inputRef = useRef<HTMLInputElement>(null);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      const trimmed = value.trimEnd();
      if (trimmed.length > 0) {
        const next = appendHistory(history, trimmed);
        setHistory(next);
        saveHistory(next);
        onSubmit(trimmed);
      }
      setHistoryState({ position: null, draft: '' });
      setValue('');
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const result = navigateHistory(history, historyState, value, e.key === 'ArrowUp' ? 'up' : 'down');
      setHistoryState(result.state);
      setValue(result.text);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const result = completeCommand(value.replace(/^\s+/, ''), COMMAND_NAMES, ARG_COMMAND_NAMES);
      if (result.text !== value) {
        setValue(result.text);
        // Completed text becomes the new draft; leave history browsing.
        setHistoryState({ position: null, draft: '' });
      }
      if (result.candidates.length > 1) onShowCandidates?.(result.candidates);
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
