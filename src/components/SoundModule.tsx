import { useState } from 'react';
import * as audioEngine from '../utils/audioEngine';

interface SoundModuleProps {
  audioEnabled: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export default function SoundModule({ audioEnabled, onToggle, onClose }: SoundModuleProps) {
  const [warn, setWarn] = useState<string | null>(null);

  async function handleToggle() {
    try {
      await audioEngine.resume();
    } catch {
      setWarn('[WARN] Web Audio API not supported in this browser.');
      return;
    }
    setWarn(null);
    onToggle();
  }

  return (
    <div className="sound-module">
      <div className="sound-module__header">
        {'>> SOUND SETTINGS'}
      </div>

      <div className="sound-module__status">
        {`AUDIO: ${audioEnabled ? 'ENABLED' : 'DISABLED'}`}
      </div>

      {warn && (
        <div className="sound-module__warn">{warn}</div>
      )}

      <div className="sound-module__actions">
        <button
          className="sound-module__btn"
          onClick={handleToggle}
          type="button"
        >
          [T] Toggle Audio
        </button>

        <button
          className="sound-module__btn"
          onClick={onClose}
          type="button"
        >
          [ESC] Back
        </button>
      </div>
    </div>
  );
}
