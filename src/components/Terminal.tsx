import { TopBar } from './TopBar';
import OutputPane from './OutputPane';
import CommandInput from './CommandInput';
import ThemeModule from './ThemeModule';
import SoundModule from './SoundModule';
import NotesModule from './NotesModule';
import FocusModule from './FocusModule';
import CardsModule from './CardsModule';
import StatsModule from './StatsModule';
import { THEME_COLORS } from '../data/types';
import type { Theme, ActiveModule, OutputLine } from '../data/types';

interface TerminalProps {
  theme: Theme;
  scanlines: boolean;
  activeModule: ActiveModule;
  lines: OutputLine[];
  onCommand: (cmd: string) => void;
  onActivate: (module: ActiveModule) => void;
  onModuleClose: () => void;
  // Theme module
  currentTheme: Theme;
  onThemeSelect: (t: Theme) => void;
  // Sound module
  audioEnabled: boolean;
  onAudioToggle: () => void;
  // Compile and autocomplete hooks
  onCompile?: (noteId: string) => void;
  onShowCandidates?: (candidates: string[]) => void;
}

export default function Terminal({
  theme,
  scanlines,
  activeModule,
  lines,
  onCommand,
  onActivate,
  onModuleClose,
  currentTheme,
  onThemeSelect,
  audioEnabled,
  onAudioToggle,
  onCompile,
  onShowCandidates,
}: TerminalProps) {
  return (
    <div
      className="terminal"
      style={{ '--theme-color': THEME_COLORS[theme] } as React.CSSProperties}
    >
      <TopBar onActivate={onActivate} theme={theme} />

      {activeModule === 'terminal' ? (
        <div className="terminal__body">
          <OutputPane lines={lines} />
          <CommandInput
            onSubmit={onCommand}
            theme={theme}
            onShowCandidates={onShowCandidates}
          />
        </div>
      ) : activeModule === 'theme' ? (
        <div className="terminal__body">
          <ThemeModule
            currentTheme={currentTheme}
            onSelect={onThemeSelect}
            onClose={onModuleClose}
          />
        </div>
      ) : activeModule === 'sound' ? (
        <div className="terminal__body">
          <SoundModule
            audioEnabled={audioEnabled}
            onToggle={onAudioToggle}
            onClose={onModuleClose}
          />
        </div>
      ) : activeModule === 'notes' ? (
        <div className="terminal__body">
          <NotesModule
            theme={theme}
            onClose={onModuleClose}
            onCompile={onCompile}
          />
        </div>
      ) : activeModule === 'focus' ? (
        <div className="terminal__body">
          <FocusModule
            theme={theme}
            audioEnabled={audioEnabled}
            onClose={onModuleClose}
          />
        </div>
      ) : activeModule === 'cards' ? (
        <div className="terminal__body">
          <CardsModule theme={theme} onClose={onModuleClose} />
        </div>
      ) : activeModule === 'stats' ? (
        <div className="terminal__body">
          <StatsModule onClose={onModuleClose} />
        </div>
      ) : (
        <div className="terminal__body">
          <div className="module-placeholder">Module: {activeModule}</div>
        </div>
      )}

      {scanlines && <div className="scanlines-overlay" aria-hidden="true" />}
    </div>
  );
}
