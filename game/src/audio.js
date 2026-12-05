// Sound, made in code only: short WebAudio oscillator tones, no audio files.
// The context is created on the first user gesture, so the page stays silent
// until the player starts; M mutes everything.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, delay, slideTo) {
    if (muted || !ensure() || context === null || master === null) return;
    const start = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle');
    },
    scanDone() {
      tone(523, 0.12, 'sine');
      tone(784, 0.2, 'sine', 0.1);
    },
    pickup() {
      tone(880, 0.09, 'triangle');
      tone(1174, 0.14, 'triangle', 0.07);
    },
    dock() {
      tone(392, 0.12, 'sine');
      tone(523, 0.18, 'sine', 0.1);
    },
    hit() {
      tone(160, 0.25, 'sawtooth', 0, 60);
    },
    dry() {
      tone(220, 0.16, 'square');
    },
    win() {
      tone(523, 0.16, 'sine');
      tone(659, 0.16, 'sine', 0.14);
      tone(784, 0.16, 'sine', 0.28);
      tone(1046, 0.34, 'sine', 0.42);
    },
    lose() {
      tone(392, 0.2, 'sine', 0, 330);
      tone(311, 0.24, 'sine', 0.18, 262);
      tone(233, 0.4, 'sine', 0.4, 196);
    },
  };
}
