// All sound is synthesized with WebAudio: no audio files, no network,
// nothing to load. A click is a short blip, a success is a rising chime,
// Pip's cry is a falling whistle, and lighting the lamp is a warm chord.
// Audio starts only after the player's first gesture, as browsers require;
// if WebAudio is unavailable the game plays silently and never errors.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // One tone: frequency, seconds, shape, volume. Kept deliberately plain
  // so every sound in the game is one readable call.
  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(660, 0.06, 'triangle', 0.12); },
    step() { tone(190, 0.05, 'sine', 0.05); },
    pick() { tone(520, 0.09, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.1, 0.07); },
    pour() { tone(300, 0.22, 'sine', 0.1, 0, 180); },
    error() { tone(180, 0.16, 'square', 0.07, 0, 120); },
    gull() { tone(1180, 0.28, 'sine', 0.09, 0, 640); tone(1180, 0.2, 'sine', 0.06, 0.3, 700); },
    chime() { tone(523, 0.14, 'triangle', 0.12); tone(659, 0.14, 'triangle', 0.12, 0.1); tone(784, 0.22, 'triangle', 0.12, 0.2); },
    dawn() {
      tone(262, 0.5, 'triangle', 0.12);
      tone(330, 0.5, 'triangle', 0.12, 0.12);
      tone(392, 0.5, 'triangle', 0.12, 0.24);
      tone(523, 0.8, 'triangle', 0.14, 0.36);
    },
  };
}
