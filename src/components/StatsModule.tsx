import { useEffect, useMemo } from 'react';
import { readJson } from '../utils/storage';
import { STORAGE_KEYS } from '../data/types';
import type { Flashcard, SessionRecord } from '../data/types';
import { buildDashboard, renderDashboard } from '../utils/dashboard';
import { todayLocalDateString } from '../utils/sm2';
import './StatsModule.css';

interface StatsModuleProps {
  onClose: () => void;
}

export default function StatsModule({ onClose }: StatsModuleProps) {
  const lines = useMemo(() => {
    const sessions = readJson<SessionRecord[]>(STORAGE_KEYS.sessions, []);
    const cards = readJson<Flashcard[]>(STORAGE_KEYS.flashcards, []);
    return renderDashboard(buildDashboard(sessions, cards, todayLocalDateString()));
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="stats-module">
      <pre className="stats-module__dashboard">{lines.join('\n')}</pre>
      <div className="stats-module__actions">
        <button className="stats-module__btn" onClick={onClose} type="button">
          [ESC] Back
        </button>
      </div>
    </div>
  );
}
