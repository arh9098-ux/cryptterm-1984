import { useState, useEffect, useRef } from 'react';
import type { Theme, PomodoroPreset, SessionRecord } from '../data/types';
import { STORAGE_KEYS } from '../data/types';
import { playChime } from '../utils/audioEngine';
import { readJson, writeJson } from '../utils/storage';

interface FocusModuleProps {
  theme: Theme;
  audioEnabled: boolean;
  onClose: () => void;
}

type Phase = 'idle' | 'work' | 'break';

const BUILT_IN_PRESETS: PomodoroPreset[] = [
  { id: 'p1', name: 'Classic 25/5',    workMinutes: 25, breakMinutes: 5  },
  { id: 'p2', name: 'Deep Work 50/10', workMinutes: 50, breakMinutes: 10 },
];

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatStartTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
}

export default function FocusModule({ audioEnabled, onClose }: FocusModuleProps) {
  const [phase, setPhase]                   = useState<Phase>('idle');
  const [remaining, setRemaining]           = useState<number>(0);
  const [selectedPreset, setSelectedPreset] = useState<PomodoroPreset | null>(null);
  const [customMinutes, setCustomMinutes]   = useState<string>('');
  const [error, setError]                   = useState<string>('');
  const [sessions, setSessions]             = useState<SessionRecord[]>([]);

  const intervalRef     = useRef<number | null>(null);
  const startTimeRef    = useRef<string>('');
  const workMinutesRef  = useRef<number>(0);

  // Load session history on mount
  useEffect(() => {
    setSessions(readJson<SessionRecord[]>(STORAGE_KEYS.sessions, []));
  }, []);

  // Derived label shown during work/break
  const durationLabel =
    selectedPreset
      ? selectedPreset.name
      : customMinutes
      ? `Custom ${customMinutes} min`
      : '';

  function clearTimer() {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }

  function loadSessions() {
    setSessions(readJson<SessionRecord[]>(STORAGE_KEYS.sessions, []));
  }

  function recordSession() {
    const record: SessionRecord = {
      id: crypto.randomUUID(),
      workMinutes: workMinutesRef.current,
      startTime: startTimeRef.current,
      endTime: new Date().toISOString(),
    };
    const prev = readJson<SessionRecord[]>(STORAGE_KEYS.sessions, []);
    writeJson(STORAGE_KEYS.sessions, [...prev, record]);
    loadSessions();
  }

  // Guard against remaining hitting 0 during countdown
  useEffect(() => {
    if (phase !== 'idle' && remaining <= 0) {
      clearTimer();
      // Transition: work → break, break → idle
      if (phase === 'work') {
        if (audioEnabled) playChime();
        const breakSecs = selectedPreset ? selectedPreset.breakMinutes * 60 : 0;
        if (breakSecs > 0) {
          setPhase('break');
          setRemaining(breakSecs);
          intervalRef.current = window.setInterval(() => {
            setRemaining(prev => prev - 1);
          }, 1000);
        } else {
          // custom duration: no break, session ends here
          recordSession();
          setPhase('idle');
        }
      } else {
        // break → idle: record the session and play chime
        if (audioEnabled) playChime();
        recordSession();
        setPhase('idle');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase]);

  // Cleanup on unmount
  useEffect(() => () => clearTimer(), []);

  function handleStart() {
    setError('');

    let workSecs: number;
    let workMins: number;

    if (customMinutes !== '') {
      const mins = parseInt(customMinutes, 10);
      if (isNaN(mins) || mins < 1 || mins > 180) {
        setError('Custom duration must be 1–180 minutes.');
        return;
      }
      workSecs = mins * 60;
      workMins = mins;
    } else if (selectedPreset) {
      workSecs = selectedPreset.workMinutes * 60;
      workMins = selectedPreset.workMinutes;
    } else {
      setError('Select a preset or enter a custom duration.');
      return;
    }

    workMinutesRef.current = workMins;
    startTimeRef.current = new Date().toISOString();
    setPhase('work');
    setRemaining(workSecs);

    clearTimer();
    intervalRef.current = window.setInterval(() => {
      setRemaining(prev => prev - 1);
    }, 1000);
  }

  function handleStop() {
    clearTimer();
    setPhase('idle');
    setRemaining(0);
  }

  function handlePresetClick(preset: PomodoroPreset) {
    setSelectedPreset(preset);
    setCustomMinutes('');
    setError('');
  }

  function handleCustomChange(e: React.ChangeEvent<HTMLInputElement>) {
    setCustomMinutes(e.target.value);
    setSelectedPreset(null);
    setError('');
  }

  // ---- Idle view ----
  if (phase === 'idle') {
    const recentSessions = [...sessions].reverse().slice(0, 10);

    return (
      <div className="focus-module">
        <div className="focus-module__header">[ FOCUS TIMER ]</div>

        <div className="focus-module__section-label">Presets:</div>
        <div className="focus-module__presets">
          {BUILT_IN_PRESETS.map(preset => (
            <button
              key={preset.id}
              className={
                'focus-module__preset-btn' +
                (selectedPreset?.id === preset.id ? ' focus-module__preset-btn--active' : '')
              }
              onClick={() => handlePresetClick(preset)}
            >
              {selectedPreset?.id === preset.id ? '► ' : '  '}
              {preset.name}
              <span className="focus-module__preset-detail">
                {' '}({preset.workMinutes}m work / {preset.breakMinutes}m break)
              </span>
            </button>
          ))}
        </div>

        <div className="focus-module__custom">
          <label className="focus-module__label" htmlFor="focus-custom-input">
            Custom (minutes):
          </label>
          <input
            id="focus-custom-input"
            className="focus-module__input"
            type="number"
            min="1"
            max="180"
            value={customMinutes}
            onChange={handleCustomChange}
            placeholder="1–180"
          />
        </div>

        {error && <div className="focus-module__error">{error}</div>}

        <div className="focus-module__actions">
          <button className="focus-module__btn" onClick={handleStart}>
            [Start]
          </button>
          <button className="focus-module__btn" onClick={onClose}>
            [ESC] Back
          </button>
        </div>

        <div className="focus-module__history-header">[ SESSION HISTORY ]</div>
        <div className="focus-module__history">
          {recentSessions.length === 0 ? (
            <div className="focus-module__history-empty">No completed sessions yet.</div>
          ) : (
            recentSessions.map(s => (
              <div key={s.id} className="focus-module__history-row">
                {s.workMinutes}min work | start {formatStartTime(s.startTime)} | end {formatStartTime(s.endTime)}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // ---- Work / Break countdown view ----
  return (
    <div className="focus-module">
      <div className="focus-module__phase-label">
        {phase === 'work' ? 'WORK SESSION' : 'BREAK'}
      </div>
      <div className="focus-module__countdown">{formatTime(remaining)}</div>
      <div className="focus-module__duration-label">{durationLabel}</div>

      <div className="focus-module__actions">
        <button className="focus-module__btn" onClick={handleStop}>
          [Stop]
        </button>
      </div>
    </div>
  );
}
