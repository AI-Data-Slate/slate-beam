// A quiet soundtrack made from the scene itself: a low hum, a pen that is heard while the beam draws,
// and one soft note as each step lands. Pure numbers in, samples out; nothing is played or saved here.
import { Recorder } from './engine/recorder.js';
import { drawFrame } from './scene.js';
import { clamp } from './engine/math.js';

const NOTES = [0, 3, 5, 7, 10], hz = n => 220 * Math.pow(2, (NOTES[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

// how hard the beam is working at each video frame, 0 to 1: strokes that were not there a moment ago
export function drawing(scene, { font, data = {}, fps = 30 }) {
  const R = new Recorder(), n = Math.ceil(scene.seconds * fps), out = new Float32Array(n + 1); R.font = font; let last = 0, shot = null;
  for (let i = 0; i <= n; i++) { const s = drawFrame(R, scene, i / fps, { hold: true, data }), k = R.stat.seg; if (s !== shot) { shot = s; last = k; } out[i] = Math.max(0, k - last); last = k; }
  const top = [...out].sort((a, b) => a - b)[Math.floor(n * .97)] || 1; let v = 0;
  for (let i = 0; i <= n; i++) { v = Math.max(clamp(out[i] / top), v * .80); out[i] = v; } return out;
}

export function soundtrack(scene, { font, data, rate = 48000, fps = 30, level = -23 } = {}) {
  const N = Math.round(scene.seconds * rate), L = new Float32Array(N), R = new Float32Array(N), pen = drawing(scene, { font, data, fps }), TAU = Math.PI * 2;
  let seed = 1, lo = 0, hi = 0; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  for (let i = 0; i < N; i++) {
    const t = i / rate, f = t * fps, k = Math.floor(f), e = pen[k] + ((pen[k + 1] ?? pen[k]) - pen[k]) * (f - k), swell = .75 + .25 * Math.sin(TAU * t / 11);
    const hum = (.50 * Math.sin(TAU * 55 * t) + .28 * Math.sin(TAU * 82.5 * t + 1) + .10 * Math.sin(TAU * 110.3 * t)) * .10 * swell;
    lo += (noise() - lo) * .30; hi += (lo - hi) * .045; const scratch = (lo - hi) * .16 * e * e; // band between about 350 Hz and 2.7 kHz
    L[i] = hum + scratch; R[i] = hum + scratch * .82;
  }
  const ping = (at, f, gain, pan) => { const a = Math.round(at * rate), n = Math.min(N - a, Math.round(1.8 * rate)); for (let i = Math.max(0, -a); i < n; i++) { const t = i / rate, v = gain * Math.min(1, t / .006) * (Math.exp(-t * 3.2) * Math.sin(TAU * f * t) + .35 * Math.exp(-t * 6) * Math.sin(TAU * 2.01 * f * t)); L[a + i] += v * (1 - .5 * pan); R[a + i] += v * (.5 + .5 * pan); } };
  for (const s of scene.shots) s.at.forEach((at, i) => { if (at < s.seconds - .2) ping(s.start + at, hz(i % 10), .13, s.at.length > 1 ? i / (s.at.length - 1) : .5); });
  // settle to one loudness, never clip, and fade the ends with the picture
  let sum = 0; for (let i = 0; i < N; i++) sum += L[i] * L[i] + R[i] * R[i]; const gain = Math.pow(10, level / 20) / Math.max(1e-9, Math.sqrt(sum / (2 * N)));
  for (let i = 0; i < N; i++) { const t = i / rate, g = gain * clamp(t / .3) * clamp((scene.seconds - t) / .45); L[i] = Math.tanh(L[i] * g * 1.1) / 1.1; R[i] = Math.tanh(R[i] * g * 1.1) / 1.1; }
  return { rate, L, R };
}

export function wav({ rate, L, R }) {
  const n = L.length, b = Buffer.alloc(44 + n * 4), s = (o, t) => b.write(t, o, 'latin1');
  s(0, 'RIFF'); b.writeUInt32LE(36 + n * 4, 4); s(8, 'WAVEfmt '); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); s(36, 'data'); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(clamp(L[i], -1, 1) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(clamp(R[i], -1, 1) * 32767), 46 + i * 4); } return b;
}
