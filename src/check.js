// Watch the whole scene on a Recorder and report anything a viewer would trip over. Draws nothing.
import { Recorder } from './engine/recorder.js';
import { FADE_OUT, drawFrame, sized } from './scene.js';
import { page } from './layout.js';

const hit = (a, b, gap) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > -gap && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > -gap;
const say = s => `"${s.replace(/[\^_]/g, '')}"`;

export function check(scene, format, { font, data = {}, fps = 10, size, mute = false } = {}) {
  const F = sized(format, size), R = new Recorder(F.w, F.h), P = page(R, F.clean), problems = new Map(), n = Math.ceil(scene.seconds * fps); R.font = font; R.mute = mute;
  const note = (key, t, msg) => { if (!problems.has(key)) problems.set(key, `${t.toFixed(1)} s: ${msg}`); };
  const read = {}, seen = new Set(), light = [], hurried = new Map(); let empty = 0, since = {}, gone = [], last = [], before;
  for (let i = 0; i <= n; i++) {
    const t = Math.min(scene.seconds, i / fps), shot = drawFrame(R, scene, t, { clean: F.clean, hold: true, data }); light.push(R.energy);
    if (R.bad) note('nan', t, 'a stroke has no position (not a number)');
    for (const m of R.troubles) problems.set(m, m);
    if (t - shot.start > 2.5 && R.stat.seg + R.stat.dots === 0) empty++;
    const T = R.texts.filter(x => x.show > .6);
    for (const x of T) {
      seen.add(x.str); if (!x.box.every(Number.isFinite)) note('nan', t, `${say(x.str)} has no position (not a number)`);
      for (const c of x.str) if (c !== '^' && c !== '_' && !font[c]) note('glyph' + c, t, `the lettering has no "${c}" (in ${say(x.str)})`);
      if (x.size < P.min - .5) note('small' + x.str, t, `${say(x.str)} is ${x.size.toFixed(0)} units tall; the smallest readable size here is ${P.min}`);
      const m = P.tall ? 24 : 48, [a, b, c, d] = x.box, edge = a < m || b < m || c > P.w - m || d > 1080 - m / 2, ui = P.tall && !F.clean && d > 925;
      if (x.leaves) { if (!edge && !ui) read[x.str] = (read[x.str] || 0) + 1 / fps; else if (read[x.str] >= 1) continue; } // words a flying camera passes may leave, once they could be read for a second
      if (edge) note('edge' + x.str, t, `${say(x.str)} runs too close to the edge or off the picture`);
      if (ui) note('ui' + x.str, t, `${say(x.str)} sits where a phone app draws its own buttons`);
    }
    // A text that is still there when its picture goes was meant to be read. Did it get the time? Small print is for those who pause, and a value
    // that took the place of another one is a counter
    if (shot !== before) { since = {}; gone = []; last = []; before = shot; } const end = shot.start + shot.seconds - (F.hold ? 0 : FADE_OUT * .9), here = new Set(T.map(x => x.str)); for (const x of last) if (!here.has(x.str)) { gone.push(x.box); delete since[x.str]; } last = T;
    for (const x of T) {
      since[x.str] ??= t; if (t > end || t + 1 / fps <= end || x.leaves || x.str.length < 2 || x.str === shot.source || gone.some(b => hit(b, x.box, -2))) continue;
      const words = x.str.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length, need = Math.max(1, .5 + .25 * words), got = end - since[x.str];
      if (words && got < need * .8) hurried.set(x.str, `${say(x.str)} has ${got.toFixed(1)} s before the picture goes; to be read it needs ${need.toFixed(1)}`);
    }
    for (let j = 0; j < T.length; j++) for (let k = j + 1; k < T.length; k++) if (hit(T[j].box, T[k].box, -2)) note('over' + T[j].str + '|' + T[k].str, t, `${say(T[j].str)} and ${say(T[k].str)} overlap`);
  }
  if (empty) note('empty', 2.5, 'the picture is empty for part of the scene');
  // flashing: more than three large swings in total light inside any one second
  const top = Math.max(...light, 1e-6), turns = []; let ref = light[0], dir = 0;
  light.forEach((v, i) => { const s = Math.sign(v - ref); if (Math.abs(v - ref) > .25 * top) { if (dir && s !== dir) turns.push(i / fps); dir = s; ref = v; } else if (s === dir) ref = v; });
  turns.forEach((t, i) => { if (turns[i + 5] - t <= 1) note('flash', t, 'the picture flashes more than three times in a second'); });
  return { format, problems: [...problems.values()], words: [...seen], hurried: [...hurried.values()] };
}
