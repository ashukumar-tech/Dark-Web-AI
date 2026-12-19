/**
 * Subtle cyberpunk UI sound synthesizer built purely with the Web Audio API.
 * Uses low-gain micro-envelopes so audio feedback remains crisp and unobtrusive.
 */

let sharedAudioCtx: AudioContext | null = null;
let muted = false;

interface WindowWithAudio extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || muted) return null;

  const win = window as WindowWithAudio;
  const AudioCtx = win.AudioContext || win.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay lock if called outside an active gesture
    });
  }

  return sharedAudioCtx;
}

export function isSoundEffectsSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as WindowWithAudio;
  return Boolean(win.AudioContext || win.webkitAudioContext);
}

export function setSoundEffectsMuted(nextMuted: boolean): void {
  muted = nextMuted;
}

export function isSoundEffectsMuted(): boolean {
  return muted;
}

/**
 * Crisp micro-tick for button presses and UI toggles (~32ms).
 */
export function playUiClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1080, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.03);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.4, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.026, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Ascending dual-tone uplink chirp when dispatching a chat prompt (~115ms).
 */
export function playMessageSend(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    const primary = ctx.createOscillator();
    const primaryGain = ctx.createGain();
    primary.type = 'sine';
    primary.frequency.setValueAtTime(420, now);
    primary.frequency.exponentialRampToValueAtTime(880, now + 0.095);

    primaryGain.gain.setValueAtTime(0.0001, now);
    primaryGain.gain.linearRampToValueAtTime(0.038, now + 0.012);
    primaryGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

    primary.connect(primaryGain);
    primaryGain.connect(ctx.destination);
    primary.start(now);
    primary.stop(now + 0.125);

    const harmonic = ctx.createOscillator();
    const harmonicGain = ctx.createGain();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(840, now + 0.015);
    harmonic.frequency.exponentialRampToValueAtTime(1320, now + 0.095);

    harmonicGain.gain.setValueAtTime(0.0001, now + 0.015);
    harmonicGain.gain.linearRampToValueAtTime(0.014, now + 0.028);
    harmonicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    harmonic.connect(harmonicGain);
    harmonicGain.connect(ctx.destination);
    harmonic.start(now + 0.015);
    harmonic.stop(now + 0.12);
  } catch {
    // Ignore audio scheduling errors
  }
}

/**
 * Soft three-step cyberpunk harmonic resolution when a response stream finishes.
 */
export function playStreamComplete(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880]; // D5 -> F#5 -> A5

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.connect(ctx.destination);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.026, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  } catch {
    // Ignore audio scheduling errors
  }
}
