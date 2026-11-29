// Synthesised sounds only — WebAudio oscillators and filtered noise,
// no audio files. Everything is created lazily on the first user gesture.
let ctx = null;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* audio unavailable: the game stays silent */ }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const ac = ensureAudio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.15, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

function noiseBurst(dur, vol, lowFreq) {
  const ac = ensureAudio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowFreq || 800;
  const g = ac.createGain();
  g.gain.value = vol || 0.2;
  src.connect(f).connect(g).connect(ac.destination);
  src.start();
}

export function playClick() { tone(660, 0.06, 'square', 0.06); }
export function playThud(strength) { noiseBurst(0.12, Math.min(0.3, 0.08 + strength * 0.001), 400); tone(90, 0.12, 'sine', 0.12, 50); }
export function playCreak() { tone(180 + Math.random() * 120, 0.25, 'sawtooth', 0.05, 90); }
export function playBoom() { noiseBurst(0.7, 0.5, 300); tone(60, 0.6, 'sine', 0.3, 30); }
export function playChime() { tone(523, 0.18, 'sine', 0.15); setTimeout(() => tone(659, 0.18, 'sine', 0.15), 120); setTimeout(() => tone(784, 0.35, 'sine', 0.18), 240); }
export function playSnap() { noiseBurst(0.15, 0.25, 1200); tone(220, 0.15, 'triangle', 0.1, 110); }
