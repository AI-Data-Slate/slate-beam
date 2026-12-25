// Words: one to four short lines in solid light, for an opening or a closing card. "words": ["POINTS", "MAKE POINTS"]
import { clamp } from '../engine/math.js';
import { badText, sheet } from '../layout.js';

const SIZE = 100, GAP = 132, BACK = 14;

export default {
  about: 'One to four big lines of lettering with depth, for openings and endings', measured: false, seconds: 4, options: ['hot'],
  starter: { words: ['THE PATTERN', 'A COMPUTER', 'REVEALED'], hot: [3] },
  validate(q, err) {
    if (!Array.isArray(q.words) || !q.words.length || q.words.length > 4) return err('words', 'must be a list of one to four short lines');
    q.words.forEach((w, i) => { const m = badText(w, 22); if (m) err(`words[${i}]`, m); });
    if (q.hot != null && (!Array.isArray(q.hot) || q.hot.some(n => !Number.isInteger(n) || n < 1 || n > q.words.length))) err('hot', 'must list line numbers, counted from 1');
  },
  // in a Short the small line belongs right under the lettering, and moves with it
  words: (q, B, P) => ({ from: .3, over: .9, under: P.tall && B.project([0, 0, .12])[1] + 30 }),
  steps: q => q.words.map((_, i) => ({ name: 'line ' + (i + 1), at: .15 + i * .28, for: .7 })),
  draw(t, B, q, P) {
    const wide = Math.max(...q.words.map(w => B.measure(w, SIZE, .06))), S = sheet(B, P, t, q.seconds, { w: wide + 40, h: q.words.length * GAP, depth: .5, sway: .22 });
    q.words.forEach((str, i) => {
      const show = clamp((t - q.at[i]) / .7), hot = (q.hot || []).includes(i + 1) ? 1 : 0, y = (i + .80) * GAP, x0 = 20 + (wide - B.measure(str, SIZE, .06)) / 2; if (show <= 0) return;
      // the same strokes again and again behind the front ones: letters cut from light
      let x = x0; for (const c of str) { const g = B.font[c] || B.font[' ']; for (let k = 1; k <= BACK; k++) for (const p of g.p) B.poly(p.map(([u, v]) => S.at(x + u * SIZE, y - v * SIZE, k * .030)), .22 * show * (1 - k / (BACK + 1)) ** 1.5, .8, hot); x += (g.w + .06) * SIZE; }
      B.text(str, { at: S.at(x0, y, -.01), right: [S.U, 0, 0], up: [0, 0, S.U], size: SIZE, track: .06, e: 1.7, w: 1.7, ch: hot, show });
    });
  },
};
