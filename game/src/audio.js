// Emberfield Farm — every sound is synthesized with WebAudio.
// One focused job: thuds, splashes, pops, chimes and clucks, no audio files.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

// Must be called from a user gesture at least once; safe to call often.
export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  thud() { tone(110, 0.12, 'sine', 0.5, 55); noiseBurst(0.08, 0.25, 400); },
  splash() { noiseBurst(0.25, 0.35, 1400); tone(520, 0.18, 'sine', 0.12, 240); },
  pop() { tone(420, 0.09, 'triangle', 0.35, 880); },
  plant() { tone(300, 0.1, 'triangle', 0.25, 520); },
  coin() { tone(990, 0.1, 'sine', 0.3); setTimeout(() => tone(1320, 0.16, 'sine', 0.3), 70); },
  cluck() { tone(340, 0.07, 'square', 0.12, 210); setTimeout(() => tone(300, 0.07, 'square', 0.1, 190), 90); },
  click() { tone(700, 0.05, 'square', 0.12); },
  error() { tone(180, 0.16, 'sawtooth', 0.14, 120); },
  sleep() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.18), i * 160));
  },
  fanfare() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 120));
  },
};
