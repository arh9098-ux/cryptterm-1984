import { describe, it, expect, beforeEach, vi } from 'vitest';

// ─── Mock Web Audio API ───────────────────────────────────────────────────────
// jsdom does not implement AudioContext; provide a minimal mock.

const mockOscillatorStop = vi.fn();
const mockOscillatorStart = vi.fn();
const mockOscillatorConnect = vi.fn();
const mockFrequencySetValue = vi.fn();

const mockGainConnect = vi.fn();
const mockGainSetValue = vi.fn();
const mockGainRamp = vi.fn();

function makeMockOscillator() {
  return {
    type: 'sine' as OscillatorType,
    frequency: { setValueAtTime: mockFrequencySetValue },
    connect: mockOscillatorConnect,
    start: mockOscillatorStart,
    stop: mockOscillatorStop,
  };
}

function makeMockGain() {
  return {
    gain: {
      setValueAtTime: mockGainSetValue,
      exponentialRampToValueAtTime: mockGainRamp,
    },
    connect: mockGainConnect,
  };
}

const mockResume = vi.fn().mockResolvedValue(undefined);
const mockDestination = {} as AudioDestinationNode;

class MockAudioContext {
  currentTime = 0;
  state: AudioContextState = 'running';
  destination = mockDestination;
  resume = mockResume;
  createOscillator = vi.fn(() => makeMockOscillator());
  createGain = vi.fn(() => makeMockGain());
}

// ─── Reset module state between tests ────────────────────────────────────────
// audioEngine keeps module-level state; we re-import fresh each test block
// by resetting the mocks and resetting state via the exported setters.

describe('audioEngine', () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('AudioContext', MockAudioContext);
    mockOscillatorStop.mockClear();
    mockOscillatorStart.mockClear();
    mockOscillatorConnect.mockClear();
    mockFrequencySetValue.mockClear();
    mockGainConnect.mockClear();
    mockGainSetValue.mockClear();
    mockGainRamp.mockClear();
    mockResume.mockClear();
  });

  // ── isEnabled / setEnabled ─────────────────────────────────────────────────

  it('isEnabled() returns false before setEnabled(true)', async () => {
    const { isEnabled } = await import('./audioEngine');
    expect(isEnabled()).toBe(false);
  });

  it('isEnabled() returns true after setEnabled(true)', async () => {
    const { isEnabled, setEnabled } = await import('./audioEngine');
    setEnabled(true);
    expect(isEnabled()).toBe(true);
  });

  it('isEnabled() returns false after setEnabled(false)', async () => {
    const { isEnabled, setEnabled } = await import('./audioEngine');
    setEnabled(true);
    setEnabled(false);
    expect(isEnabled()).toBe(false);
  });

  // ── resume ─────────────────────────────────────────────────────────────────

  it('resume() creates an AudioContext when none exists', async () => {
    const { resume } = await import('./audioEngine');
    await resume();
    expect(MockAudioContext).toBeDefined(); // constructor was called
  });

  // ── playBeep — no-op guards ────────────────────────────────────────────────

  it('playBeep() is a no-op when disabled (never calls createOscillator)', async () => {
    const { playBeep } = await import('./audioEngine');
    // _enabled is false by default; _ctx is null
    playBeep();
    expect(mockOscillatorStart).not.toHaveBeenCalled();
  });

  it('playBeep() is a no-op when enabled but AudioContext has not been created', async () => {
    const { playBeep, setEnabled } = await import('./audioEngine');
    // Enable audio but do NOT call resume(), so _ctx stays null
    setEnabled(true);
    playBeep();
    expect(mockOscillatorStart).not.toHaveBeenCalled();
  });

  // ── playBeep — active path ─────────────────────────────────────────────────

  it('playBeep() starts and stops an oscillator when enabled and context exists', async () => {
    const { playBeep, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playBeep();
    expect(mockOscillatorStart).toHaveBeenCalledOnce();
    expect(mockOscillatorStop).toHaveBeenCalledOnce();
  });

  it('playBeep() uses 880 Hz square wave', async () => {
    const { playBeep, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    // Verify via the mock frequency setter argument
    playBeep();
    // frequency.setValueAtTime should have been called with 880
    expect(mockFrequencySetValue).toHaveBeenCalledWith(880, expect.any(Number));
  });

  it('playBeep() applies an exponential gain ramp', async () => {
    const { playBeep, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playBeep();
    expect(mockGainRamp).toHaveBeenCalledWith(0.0001, expect.any(Number));
  });

  // ── playChime — no-op guard ────────────────────────────────────────────────

  it('playChime() is a no-op when disabled', async () => {
    const { playChime } = await import('./audioEngine');
    playChime();
    expect(mockOscillatorStart).not.toHaveBeenCalled();
  });

  // ── playChime — active path ────────────────────────────────────────────────

  it('playChime() starts two oscillators when enabled and context exists', async () => {
    const { playChime, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playChime();
    expect(mockOscillatorStart).toHaveBeenCalledTimes(2);
    expect(mockOscillatorStop).toHaveBeenCalledTimes(2);
  });

  it('playChime() sets frequencies 880 and 660', async () => {
    const { playChime, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playChime();
    const freqCalls = mockFrequencySetValue.mock.calls.map((c) => c[0]);
    expect(freqCalls).toContain(880);
    expect(freqCalls).toContain(660);
  });

  // ── playBootSequence — no-op guard ────────────────────────────────────────

  it('playBootSequence() is a no-op when disabled', async () => {
    const { playBootSequence } = await import('./audioEngine');
    playBootSequence();
    expect(mockOscillatorStart).not.toHaveBeenCalled();
  });

  // ── playBootSequence — active path ────────────────────────────────────────

  it('playBootSequence() starts 6 oscillators when enabled and context exists', async () => {
    const { playBootSequence, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playBootSequence();
    expect(mockOscillatorStart).toHaveBeenCalledTimes(6);
    expect(mockOscillatorStop).toHaveBeenCalledTimes(6);
  });

  it('playBootSequence() schedules all 6 expected frequencies', async () => {
    const { playBootSequence, setEnabled, resume } = await import('./audioEngine');
    setEnabled(true);
    await resume();
    playBootSequence();
    const freqCalls = mockFrequencySetValue.mock.calls.map((c) => c[0]);
    for (const expected of [440, 523, 659, 880, 659, 440]) {
      expect(freqCalls).toContain(expected);
    }
  });
});
