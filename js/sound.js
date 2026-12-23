// Move sounds made in the browser: short filtered noise for wood, sine tones for signals.
let ctx = null;
let muted = localStorage.getItem('chess-trainer-muted') === '1';
export const isMuted = () => muted;
export function setMuted(v) { muted = v; localStorage.setItem('chess-trainer-muted', v ? '1' : '0'); }

function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function knock(at, { freq = 1700, gain = 0.5, length = 0.05 } = {}) {
  const a = audio(), n = Math.floor(a.sampleRate * length), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
  const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.4; g.gain.value = gain;
  src.connect(bp).connect(g).connect(a.destination);
  src.start(a.currentTime + at);
  const body = a.createOscillator(), bg = a.createGain();
  body.frequency.value = freq / 9;
  bg.gain.setValueAtTime(gain * 0.5, a.currentTime + at);
  bg.gain.exponentialRampToValueAtTime(0.001, a.currentTime + at + 0.08);
  body.connect(bg).connect(a.destination);
  body.start(a.currentTime + at); body.stop(a.currentTime + at + 0.09);
}

function tone(at, freq, length = 0.25, gain = 0.12, type = 'sine') {
  const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + length + 0.02);
}

// `m` is a chess.js move.
export function playMove(m) {
  if (muted || !m) return;
  if (m.san.includes('O-O')) { knock(0); knock(0.09, { freq: 1500 }); }
  else if (m.captured) knock(0, { freq: 1100, gain: 0.8, length: 0.07 });
  else knock(0);
  if (m.san.endsWith('+')) tone(0.04, 880, 0.18, 0.08, 'triangle');
}

export function playSignal(kind) {
  if (muted) return;
  const notes = { good: [[0, 660], [0.09, 990]], bad: [[0, 196, 0.3, 0.1, 'triangle']], warn: [[0, 440, 0.2, 0.1, 'triangle'], [0.12, 330, 0.25, 0.1, 'triangle']],
    win: [[0, 523], [0.1, 659], [0.2, 784], [0.3, 1047, 0.6]], end: [[0, 392, 0.5], [0.12, 330, 0.7]] }[kind];
  for (const [at, f, len, g, type] of notes) tone(at, f, len, g, type);
}
