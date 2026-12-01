// Module-level state
let _enabled = false;
let _ctx: AudioContext | null = null;

/**
 * Resumes (or creates) the AudioContext. Must be called inside a user-gesture
 * handler to satisfy browser autoplay policy.
 */
export async function resume(): Promise<void> {
  if (_ctx === null) {
    _ctx = new AudioContext();
  }
  if (_ctx.state === 'suspended') {
    await _ctx.resume();
  }
}

/** Enable or disable audio output. */
export function setEnabled(on: boolean): void {
  _enabled = on;
}

/** Returns whether audio is currently enabled. */
export function isEnabled(): boolean {
  return _enabled;
}

/**
 * Plays a short 880 Hz square-wave beep (~80 ms).
 * No-op when audio is disabled or AudioContext is unavailable.
 */
export function playBeep(): void {
  if (!_enabled || _ctx === null) return;

  const ctx = _ctx;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(880, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.08);
}

/**
 * Plays a two-tone descending chime: 880 Hz for 150 ms then 660 Hz for 150 ms
 * (~300 ms total). Gain envelopes prevent clicks at tone boundaries.
 * No-op when audio is disabled or AudioContext is unavailable.
 */
export function playChime(): void {
  if (!_enabled || _ctx === null) return;

  const ctx = _ctx;
  const now = ctx.currentTime;

  // First tone — 880 Hz
  const osc1 = ctx.createOscillator();
  osc1.type = 'square';
  osc1.frequency.setValueAtTime(880, now);

  const gain1 = ctx.createGain();
  gain1.gain.setValueAtTime(0.3, now);
  gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

  osc1.connect(gain1);
  gain1.connect(ctx.destination);
  osc1.start(now);
  osc1.stop(now + 0.15);

  // Second tone — 660 Hz
  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(660, now + 0.15);

  const gain2 = ctx.createGain();
  gain2.gain.setValueAtTime(0, now);
  gain2.gain.setValueAtTime(0.3, now + 0.15);
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

  osc2.connect(gain2);
  gain2.connect(ctx.destination);
  osc2.start(now + 0.15);
  osc2.stop(now + 0.30);
}

/**
 * Plays a multi-tone POST boot sequence (~2 seconds total).
 * Tones: 440, 523, 659, 880, 659, 440 Hz — each ~300 ms with gain envelopes.
 * No-op when audio is disabled or AudioContext is unavailable.
 */
export function playBootSequence(): void {
  if (!_enabled || _ctx === null) return;

  const ctx = _ctx;
  const now = ctx.currentTime;

  const tones = [440, 523, 659, 880, 659, 440];
  const duration = 0.32; // seconds per tone
  const rampTime = 0.28; // envelope ramp end (before next tone starts)

  tones.forEach((freq, i) => {
    const start = now + i * duration;
    const end = start + rampTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.setValueAtTime(0.25, start + 0.01); // quick attack
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(end);
  });
}
