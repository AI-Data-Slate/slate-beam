// A scene file in, checked and ready to draw. See docs/GUIDE.md for the format.
import { clamp } from './engine/math.js';
import { PARTS } from './parts/index.js';
import { FORMATS, badMarks, caption, page } from './layout.js';

const COMMON = ['title', 'sub', 'source', 'illustrative', 'seconds', 'voice', 'beats', 'short', 'notes'];

export class SceneError extends Error {
  constructor(problems) { super(problems.join('\n')); this.problems = problems; }
}

// a format, optionally at another size: "1180x640" fits a clip to the exact hole it has to fill
export function sized(name, size) {
  const F = FORMATS[name]; if (!size) return { name, ...F };
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(size), w = +m?.[1], h = +m?.[2];
  if (!m || w % 2 || h % 2 || w < 320 || h < 240 || w > 7680 || h > 4320) throw new SceneError([`size "${size}" must look like 1180x640: even numbers, from 320x240 up to 7680x4320`]);
  return { name, ...F, w, h };
}

const distance = (a, b) => { const m = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = m[0]; m[0] = i; for (let j = 1; j <= b.length; j++) { const q = m[j]; m[j] = Math.min(m[j] + 1, m[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return m[b.length]; };
const nearest = (w, list) => { const c = list.map(x => [distance(w.toLowerCase(), x.toLowerCase()), x]).sort((a, b) => a[0] - b[0])[0]; return c && c[0] <= Math.max(1, Math.ceil(w.length / 3)) ? ` Did you mean "${c[1]}"?` : ''; };

// repeated names get #2, #3 ... so every step can be given a beat
const unique = names => { const seen = {}; return names.map(n => { seen[n] = (seen[n] || 0) + 1; return seen[n] > 1 ? `${n}#${seen[n]}` : n; }); };

// find a phrase in the voice track. Timings are per line, so the spot inside a line is an estimate from text length
export function findPhrase(voice, says, line) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), want = norm(says);
  const hits = voice.map((v, i) => [v, i]).filter(([v, i]) => (line == null || i === line - 1) && ` ${norm(v.text)} `.includes(` ${want} `));
  if (!hits.length) throw new Error(`nobody says "${says}"${line == null ? '' : ` on line ${line}`} in the voice file`);
  if (hits.length > 1) throw new Error(`"${says}" is said on lines ${hits.map(h => h[1] + 1).join(', ')}; add "line" to pick one`);
  const [v] = hits[0], txt = ` ${norm(v.text)} `, k = txt.indexOf(` ${want} `) / Math.max(1, txt.length - 2);
  const a = v.start_s + (v.speech_start_s || 0), b = v.speech_end_s != null ? v.start_s + v.speech_end_s : v.end_s;
  return a + (b - a) * k;
}

// known beats pin their steps; the rest keep their default spacing around the pins
export function schedule(steps, pins) {
  const at = steps.map(s => s.at), out = at.slice(), known = Object.keys(pins).map(Number).sort((a, b) => a - b);
  if (!known.length) return out;
  for (let i = 0; i < at.length; i++) {
    if (i in pins) { out[i] = pins[i]; continue; }
    const hi = known.find(k => k > i), lo = known.filter(k => k < i).pop();
    if (lo == null && steps[i].stretch) out[i] = pins[hi] * at[i] / Math.max(1e-6, at[hi]); // a picture that is already moving slows down or speeds up instead of waiting
    else if (lo == null) out[i] = Math.max(0, pins[hi] - (at[hi] - at[i]) * Math.min(1, pins[hi] / Math.max(1e-6, at[hi])));
    else if (hi == null) out[i] = pins[lo] + at[i] - at[lo];
    else out[i] = pins[lo] + (pins[hi] - pins[lo]) * (at[i] - at[lo]) / Math.max(1e-6, at[hi] - at[lo]);
  }
  return out;
}

function compileOne(q, where, voices, offset) {
  const bad = [], err = (path, msg) => bad.push(`${where}${path ? path + ': ' : ''}${msg}`);
  if (!q || typeof q !== 'object' || Array.isArray(q)) throw new SceneError([`${where}a scene must be a JSON object`]);
  const keys = Object.keys(q), found = keys.filter(k => Object.hasOwn(PARTS, k));
  if (found.length !== 1) throw new SceneError([where + (found.length ? `pick one part, not ${found.join(' and ')}. To show several, put them in "shots"` : `no part found. Add one of: ${Object.keys(PARTS).join(', ')}`)]);
  const key = found[0], part = PARTS[key], known = [...COMMON, key, ...(part.options || [])];
  for (const k of keys) if (!known.includes(k)) err(k, k === 'voice_start' ? 'goes with the "voice" it belongs to. With one voice beside "shots", put it there too' : `not a setting for "${key}".${nearest(k, known)}`);
  for (const k of ['title', 'sub', 'source', 'voice']) if (q[k] != null && (typeof q[k] !== 'string' || !q[k].trim())) err(k, 'must be text');
  for (const [k, v] of [['title', q.title], ['sub', q.sub], ['source', q.source], ['short.title', q.short?.title], ['short.sub', q.short?.sub]]) if (typeof v === 'string' && badMarks(v)) err(k, badMarks(v));
  if (q.short != null) { if (typeof q.short !== 'object' || Array.isArray(q.short) || !Object.keys(q.short).length || Object.entries(q.short).some(([k, v]) => !['title', 'sub'].includes(k) || typeof v !== 'string' || !v.trim())) err('short', 'must hold the "title" or "sub" a Short shows instead, like {"sub": "other words"}'); }
  if (q.seconds != null && !(typeof q.seconds === 'number' && q.seconds >= 1 && q.seconds <= 180)) err('seconds', 'must be a number from 1 to 180, without quotes');
  if (part.measured && !q.source && !q.illustrative) err('source', 'this part shows measured values, so say where they come from. If they are made up, set "illustrative": true and the picture will say so');
  if (q.source && q.illustrative) err('illustrative', 'a picture is either sourced or illustrative, not both');
  part.validate(q, err);
  if (bad.length) throw new SceneError(bad);

  const steps = part.steps(q), names = unique(steps.map(s => s.name)), pins = {};
  if (q.beats != null) {
    if (typeof q.beats !== 'object' || Array.isArray(q.beats)) err('beats', 'must map step names to times');
    else for (const [n, b] of Object.entries(q.beats)) {
      const i = names.indexOf(n); if (i < 0) { err(`beats.${n}`, `no such step.${nearest(n, names)} Steps are: ${names.join(', ')}`); continue; }
      if (Number.isFinite(b) && b >= 0) { pins[i] = b; continue; }
      if (!b || typeof b !== 'object' || typeof b.says !== 'string') { err(`beats.${n}`, 'must be seconds, or {"says": "words from the voice track"}'); continue; }
      if (offset == null) continue; // an earlier shot is broken, so nobody knows when this one starts
      const v = q.voice && voices[q.voice]; if (!v) { err(`beats.${n}`, 'needs "voice": the timings file that contains those words'); continue; }
      try { const s = findPhrase(v, b.says, b.line) - offset; if (s < 0) err(`beats.${n}`, `"${b.says}" is said ${(-s).toFixed(1)} s before this scene starts`); else pins[i] = s; } catch (e) { err(`beats.${n}`, e.message); }
    }
  }
  if (bad.length) throw new SceneError(bad);
  const at = schedule(steps, pins), last = at.reduce((m, a, i) => Math.max(m, a + (steps[i].for || 1)), 0), seconds = q.seconds || Math.max(part.seconds, Math.ceil((last + 1) * 2) / 2);
  for (let i = 1; i < at.length; i++) if (at[i] < at[i - 1] - 1e-6) { err('beats', `"${names[i]}" would appear before "${names[i - 1]}"`); break; }
  if (offset != null && q.seconds == null && seconds > 180) err('beats', `the last step ends at ${last.toFixed(0)} s, and 180 is the most. Is "voice_start" set to where this scene begins in the voice track?`);
  if (last > seconds + 1e-6) err('seconds', `the last step ends at ${last.toFixed(1)} s, so this needs at least ${Math.ceil(last * 2) / 2}`);
  if (bad.length) throw new SceneError(bad);
  const { notes, voice, beats, ...shown } = q; // these are for the author; everything returned here ends up inside exported pages
  return { ...shown, key, seconds, steps: names, at, ends: at.map((a, i) => a + (steps[i].for || 1)), source: q.illustrative ? 'ILLUSTRATION, NOT MEASURED' : q.source };
}

// voices: { path: parsed timings } for every "voice" the scene names; voicePaths() lists them
export function voicePaths(q) { return [...new Set((Array.isArray(q?.shots) ? q.shots : [q]).map(s => s?.voice || q?.voice).filter(v => typeof v === 'string' && v.trim()))]; }

const badStart = v => (v == null || Number.isFinite(v) ? [] : ['voice_start: must be a number of seconds, without quotes']);

export function compile(q, voices = {}) {
  if (q && q.shots != null) {
    if (!Array.isArray(q.shots) || !q.shots.length) throw new SceneError(['shots: must be a list of scenes']);
    const bad = Object.keys(q).filter(k => !['shots', 'voice', 'voice_start', 'notes'].includes(k)).map(k => `${k}: belongs inside each shot, not beside "shots"`).concat(badStart(q.voice_start)), shots = []; let t = 0;
    q.shots.forEach((s, i) => {
      const where = `shot ${i + 1}: `; let one = s, offset = t == null ? null : (q.voice_start || 0) + t;
      if (s?.voice && s.voice_start != null) { const { voice_start: own, ...rest } = s; bad.push(...badStart(own).map(m => where + m)); one = rest; offset = own; } // a shot with its own voice and start keeps its own clock
      else if (s && typeof s === 'object' && !Array.isArray(s) && q.voice && !s.voice) one = { ...s, voice: q.voice };
      try { const c = compileOne(one, where, voices, offset); shots.push({ ...c, start: t }); if (t != null) t += c.seconds; } catch (e) { if (!(e instanceof SceneError)) throw e; bad.push(...e.problems); t = t != null && Number.isFinite(s?.seconds) ? t + s.seconds : null; }
    });
    if (bad.length) throw new SceneError(bad);
    return { shots, seconds: t };
  }
  const { voice_start: v0 = 0, ...one } = q || {}; if (badStart(v0).length) throw new SceneError(badStart(v0));
  const c = compileOne(q && typeof q === 'object' && !Array.isArray(q) ? one : q, '', voices, v0);
  return { shots: [{ ...c, start: 0 }], seconds: c.seconds };
}

export const FADE_IN = .3, FADE_OUT = .45;
export const exposure = (t, seconds) => Math.min(1, Math.max(0, t) / FADE_IN) * (seconds - t < FADE_OUT ? Math.exp(-(FADE_OUT - Math.max(0, seconds - t)) * 9) : 1);

// draw one moment. No state is carried between frames, so any frame can be drawn alone
export function drawFrame(B, scene, t, { clean = false, hold = false, data = {}, seed = Math.round(t * 60) } = {}) {
  const T = clamp(t, 0, scene.seconds), i = Math.max(0, scene.shots.findLastIndex(s => T >= s.start - 1e-9)), q = scene.shots[i], u = T - q.start, P = page(B, clean);
  B.begin({ exposure: hold ? 1 : exposure(u, q.seconds) });
  PARTS[q.key].draw(u, B, q, P, data); B.flush();
  caption(B, P, q, u, PARTS[q.key].words?.(q, B, P)); B.end(seed);
  return q;
}
export { FORMATS, PARTS };
