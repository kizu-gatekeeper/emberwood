// Small synthesised sounds, WebAudio only, no audio files: a thunk for the axe,
// a blip for a pickup, a low growl when a wolf bites, a warm chord at dawn.
// Nothing plays until the first gesture creates the audio context, so a
// headless screenshot run stays silent and never throws.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      amp.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // A sound that cannot play is never worth breaking the game over.
    }
  }

  function noise(seconds, gain, lowFreq) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowFreq || 900, ctx.currentTime);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain || 0.15, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      source.start();
    } catch {
      // As above: silence is better than a crash.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    chop() {
      noise(0.09, 0.2, 700);
      tone(140, 0.08, 'triangle', 0.1, 90);
    },
    pickup() {
      tone(620, 0.09, 'sine', 0.1, 880);
    },
    build() {
      tone(220, 0.12, 'triangle', 0.12, 330);
      tone(330, 0.16, 'triangle', 0.08, 440);
    },
    bite() {
      tone(90, 0.3, 'sawtooth', 0.16, 55);
      noise(0.18, 0.12, 500);
    },
    wolfDown() {
      tone(180, 0.25, 'square', 0.07, 320);
    },
    eat() {
      tone(500, 0.08, 'sine', 0.1, 700);
    },
    cook() {
      noise(0.25, 0.1, 1400);
      tone(440, 0.15, 'sine', 0.08, 660);
    },
    dawn() {
      tone(262, 0.5, 'sine', 0.1);
      tone(330, 0.5, 'sine', 0.08);
      tone(392, 0.6, 'sine', 0.08);
    },
    win() {
      tone(392, 0.3, 'triangle', 0.12);
      tone(523, 0.3, 'triangle', 0.12);
      tone(659, 0.5, 'triangle', 0.12);
    },
    over() {
      tone(220, 0.5, 'sawtooth', 0.1, 110);
      tone(165, 0.7, 'sawtooth', 0.08, 82);
    },
  };
}
