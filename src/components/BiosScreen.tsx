import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../data/types';
import * as audioEngine from '../utils/audioEngine';

interface BiosScreenProps {
  onComplete: () => void;
  theme: Theme;
  audioEnabled: boolean;
}

const POST_LINES: string[] = [
  'CRYPTTERM 1984 BIOS v1.0',
  'COPYRIGHT (C) 1984 KIROWEEN SYSTEMS',
  '',
  'MEMORY TEST: 640K OK',
  'CPU: INTEL 8088 @ 4.77 MHz',
  'DISPLAY: CGA/MONO ADAPTER',
  'KEYBOARD: OK',
  'DRIVE A: READY',
  '',
  'LOADING SYSTEM...',
  'BOOT COMPLETE.',
];

const LINE_INTERVAL_MS = 250;
const COMPLETION_PAUSE_MS = 500;

export function BiosScreen({ onComplete, theme: _theme, audioEnabled }: BiosScreenProps) {
  const [visibleLines, setVisibleLines] = useState<string[]>([]);
  const doneRef = useRef(false);

  useEffect(() => {
    if (audioEnabled) {
      audioEngine.playBootSequence();
    }

    const skip = () => {
      if (!doneRef.current) {
        doneRef.current = true;
        onComplete();
      }
    };

    window.addEventListener('keydown', skip);
    window.addEventListener('click', skip);

    let lineIndex = 0;

    const interval = setInterval(() => {
      if (lineIndex < POST_LINES.length) {
        const captured = lineIndex;
        setVisibleLines(prev => [...prev, POST_LINES[captured]]);
        lineIndex += 1;
      } else {
        clearInterval(interval);
        const timeout = setTimeout(() => {
          if (!doneRef.current) {
            doneRef.current = true;
            onComplete();
          }
        }, COMPLETION_PAUSE_MS);

        return () => clearTimeout(timeout);
      }
    }, LINE_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('click', skip);
    };
  // onComplete is intentionally excluded: calling it on every render would loop.
  // audioEnabled and _theme are read once on mount for the boot sequence.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="bios-screen">
      <div className="bios-content">
        {visibleLines.map((line, i) => (
          <div key={i} className="bios-line">
            {line}
          </div>
        ))}
        <span className="bios-cursor">_</span>
      </div>
    </div>
  );
}
