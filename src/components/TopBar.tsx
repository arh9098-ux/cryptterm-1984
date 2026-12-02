import type { ActiveModule, Theme } from '../data/types';
import './TopBar.css';

interface TopBarProps {
  onActivate: (module: ActiveModule) => void;
  theme: Theme;
}

const BUTTONS: { label: string; module: ActiveModule }[] = [
  { label: '[F1] Notes', module: 'notes' },
  { label: '[F2] Focus', module: 'focus' },
  { label: '[F3] Cards', module: 'cards' },
  { label: '[F4] Theme', module: 'theme' },
  { label: '[F5] Sound', module: 'sound' },
  { label: '[F6] Stats', module: 'stats' },
];

export function TopBar({ onActivate }: TopBarProps) {
  return (
    <nav className="topbar" aria-label="Module navigation">
      {BUTTONS.map((btn, index) => (
        <span key={btn.module} className="topbar__item">
          {index > 0 && <span className="topbar__divider" aria-hidden="true">|</span>}
          <button
            className="topbar__btn"
            onClick={() => onActivate(btn.module)}
            type="button"
          >
            {btn.label}
          </button>
        </span>
      ))}
    </nav>
  );
}
