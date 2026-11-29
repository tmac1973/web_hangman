// Four synthesised cues, each under 200ms. No audio files: nothing to download,
// licence or preload, which keeps the zero-dependency promise intact.
//
// The context is created on the first call, never at load, so the browser shows no
// autoplay warning and nothing can sound before the player has touched the page.

let ctx = null;
let broken = false;

/**
 * The context is only constructible inside a user gesture on some browsers, so
 * this throws rather than returning null when it cannot — the caller has already
 * decided it is safe to make a sound.
 */
function context() {
  if (broken) return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) {
    broken = true;
    return null;
  }
  try {
    ctx = new Ctor();
  } catch (error) {
    // Audio is additive: a device with no output, or a policy that refuses a
    // context, must not change how the game plays.
    broken = true;
    return null;
  }
  return ctx;
}

/**
 * One oscillator with an attack and a release, so neither end clicks. Every ramp
 * is linear or exponential-to-value rather than a step.
 */
function envelope({ freq, freqEnd, type = 'sine', gain = 0.06, ms = 120, at = 0 }) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const t0 = ctx.currentTime + at;
  const release = Math.min(ms * 0.4, 60) / 1000;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) {
    osc.frequency.linearRampToValueAtTime(freqEnd, t0 + ms / 1000);
  }

  // Silence, a short attack, sustain, then a release that reaches true zero —
  // setTargetAtTime alone never arrives, which leaves a tail that clicks on stop.
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + Math.min(12, ms * 0.2) / 1000);
  amp.gain.setValueAtTime(gain, t0 + (ms - release * 1000) / 1000);
  amp.gain.linearRampToValueAtTime(0, t0 + ms / 1000);

  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.01);
}

const CUES = {
  // A two-note rise: something was right.
  hit: () => {
    envelope({ freq: 523.25, ms: 70, at: 0 });
    envelope({ freq: 783.99, ms: 90, at: 0.07 });
  },
  // One low detuned tone. Deliberately not harsh — a miss is information.
  miss: () => {
    envelope({ freq: 196, freqEnd: 174, type: 'triangle', gain: 0.05, ms: 150 });
  },
  // A three-note arpeggio, the longest cue.
  win: () => {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      envelope({ freq, ms: 110, at: i * 0.075 });
    });
  },
  // A descending pair.
  lose: () => {
    envelope({ freq: 293.66, ms: 130, at: 0, type: 'triangle' });
    envelope({ freq: 220, freqEnd: 174.61, ms: 190, at: 0.11, type: 'triangle', gain: 0.05 });
  },
};

/**
 * @param {'hit'|'miss'|'win'|'lose'} name
 */
export function play(name) {
  const cue = CUES[name];
  if (!cue) return;
  if (!context()) return;
  try {
    if (ctx.state === 'suspended') {
      // A suspended context would queue the cue and play it late, which is worse
      // than silence. Resume it and let the next cue through; on the first
      // gesture this costs one cue at most.
      ctx.resume().catch(() => {});
      return;
    }
    cue();
  } catch {
    broken = true;
  }
}

/** Test and diagnostics hook. */
export function isBroken() {
  return broken;
}
