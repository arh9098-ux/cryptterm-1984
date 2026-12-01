import { THEME_COLORS } from '../data/types';
import type { Theme } from '../data/types';

interface ThemeModuleProps {
  currentTheme: Theme;
  onSelect: (t: Theme) => void;
  onClose: () => void;
}

interface ThemeOption {
  key: Theme;
  label: string;
  hex: string;
  slot: string;
}

const THEME_OPTIONS: ThemeOption[] = [
  { key: 'green', label: 'GREEN',       hex: '#33ff33', slot: '[1]' },
  { key: 'amber', label: 'AMBER',       hex: '#ffb000', slot: '[2]' },
  { key: 'ghost', label: 'GHOST WHITE', hex: '#e6edf3', slot: '[3]' },
];

export default function ThemeModule({ currentTheme, onSelect, onClose }: ThemeModuleProps) {
  function handleSelect(t: Theme) {
    onSelect(t);
    onClose();
  }

  return (
    <div className="theme-module">
      <div className="theme-module__header">
        {'>> THEME SELECTION'}
      </div>

      <ul className="theme-module__list" role="listbox" aria-label="Color theme options">
        {THEME_OPTIONS.map(({ key, label, hex, slot }) => {
          const isActive = key === currentTheme;
          return (
            <li key={key} role="option" aria-selected={isActive}>
              <button
                className={`theme-module__option${isActive ? ' theme-module__option--active' : ''}`}
                style={{ '--option-color': THEME_COLORS[key] } as React.CSSProperties}
                onClick={() => handleSelect(key)}
                aria-label={`Select ${label} theme${isActive ? ' (active)' : ''}`}
              >
                <span className="theme-module__slot">{slot}</span>
                {' '}
                <span className="theme-module__name">{label.padEnd(12)}</span>
                <span className="theme-module__hex">{hex}</span>
                {isActive && (
                  <span className="theme-module__active-marker"> [ACTIVE]</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="theme-module__footer">
        <button
          className="theme-module__back"
          onClick={onClose}
          aria-label="Back to terminal"
        >
          {'[ESC] Back'}
        </button>
      </div>
    </div>
  );
}
