// Terminal: commands typed letter by letter, answers line by line. "terminal": ["$ beam check a.json", "a.json: ok"]
import { clamp, ease } from '../engine/math.js';
import { floor, sheet, sheetMin } from '../layout.js';

const COLS = 33, ROWS = 16; // what a Short can hold at a readable size; one file has to work in every format
const typed = s => s.startsWith('$'), chars = s => [...s];

// cut one line into rows of `cols` cells. Later rows start two cells in, so they read as the same line
export function fold(line, cols) {
  const C = chars(line.trimEnd()), out = []; let a = 0, room = cols; if (!C.length) return [{ from: 0, text: [], indent: 0 }];
  while (a < C.length) {
    let b = Math.min(C.length, a + room); if (b < C.length) { let k = b; while (k > a && C[k] !== ' ') k--; if (k > a + room * .4) b = k; }
    out.push({ from: a, text: C.slice(a, b), indent: out.length ? 2 : 0 }); a = b; while (C[a] === ' ') a++; room = cols - 2;
  }
  return out;
}

// every letter has a cell of the same width; the few that are wider than their cell are narrowed to fit
export const CELL = .62;
export function layout(q, P) {
  const min = sheetMin(P), W = P.body[2] - P.body[0] - 12, H = P.body[3] - P.body[1] - 12, longest = Math.max(12, ...q.terminal.map(l => chars(l.trimEnd()).length)) + 1; let best;
  // a line in one piece is worth smaller letters, down to the smallest readable size
  for (const cut of [false, true]) for (let S = P.tall ? 34 : 60; S >= min; S -= .5) {
    const pad = S * .8, bar = S * 1.1, cw = S * CELL, most = Math.floor((W - 2 * pad) / cw); if (!cut && most < longest) continue;
    const cols = Math.min(most, longest), lines = q.terminal.map(l => fold(l, cols)); let r = 0; const row = lines.map(l => { const a = r; r += l.length; return a; });
    best = { S, cw, pad, bar, cols, lines, row, rows: r, step: S * 1.42, w: cols * cw + 2 * pad, h: bar + pad * .7 + r * S * 1.42 + pad * .6 }; if (best.h <= H) return best;
  }
  return best;
}

const pace = s => clamp(chars(s).length / 20, .5, 2.6);

export default {
  about: 'Commands typed out and what came back', measured: false, seconds: 7,
  options: ['hot'],
  starter: { title: 'WHAT THE COMMAND DOES', sub: 'one plain sentence of detail', terminal: ['$ beam check chart.json', 'chart.json (episode): ok'], hot: [2] },
  validate(q, err) {
    const T = q.terminal; if (!Array.isArray(T) || !T.length || T.length > 12) return err('terminal', 'needs one to twelve lines of text. Start a line with $ to have it typed');
    let rows = 0; T.forEach((l, i) => { if (typeof l !== 'string') return err(`terminal[${i}]`, 'must be text'); if (/[\p{Cc}]/u.test(l)) return err(`terminal[${i}]`, 'has a tab or a line break in it. Use spaces, and one item for each line'); rows += fold(l, COLS).length; });
    if (T.every(l => typeof l === 'string' && !l.trim())) err('terminal', 'has nothing written in it');
    if (rows > ROWS) err('terminal', `comes to ${rows} rows once long lines are wrapped for a phone; the most is ${ROWS}. Shorten the lines (${COLS} characters fit on one row) or split it into shots`);
    if (q.hot != null && !(Array.isArray(q.hot) && q.hot.every(h => Number.isInteger(h) && h >= 1 && h <= T.length))) err('hot', `must list line numbers from 1 to ${T.length}, like [2]`);
  },
  steps(q) { let at = .9; return q.terminal.map((l, i) => { const s = { name: `line ${i + 1}`, at, for: typed(l) ? pace(l) : .35 }; at += s.for + (typed(l) ? .55 : .2); return s; }); },
  draw(t, B, q, P) {
    const K = layout(q, P), S = sheet(B, P, t, q.seconds, { w: K.w, h: K.h, depth: .3 }), top = K.bar + K.pad * .7, now = q.at.findLastIndex(a => t >= a); let cur = [0, K.row[0]];
    floor(B, Math.min(t, .8)); const g = ease((t - .2) / 1.2); S.card(0, 0, K.w, K.h, g, { e: .5, back: .14 }); S.line(0, K.bar, K.w * g, K.bar, .3, .3, .8);
    for (let i = 0; i < 3; i++) { const r = K.S * .17, x = K.pad * .8 + i * K.S * .62, c = []; for (let k = 0; k <= 16; k++) c.push(S.at(x + r * Math.cos(k * Math.PI / 8), K.bar / 2 + r * Math.sin(k * Math.PI / 8))); if (g > .5) B.poly(c, .45, .9); }
    q.terminal.forEach((line, i) => {
      if (i > now) return; const u = t - q.at[i], hot = (q.hot || []).includes(i + 1) ? 1 : 0, cmd = typed(line), n = chars(line.trimEnd()).length, head = cmd ? u / pace(line) * n : n * u / .3; // a command stops at whole letters, as typing does
      for (const [j, r] of K.lines[i].entries()) r.text.forEach((c, k) => {
        const age = head - r.from - k; if (age <= 0 || c === ' ') return; const w = (B.font[c] || B.font[' ']).w * K.S, squeeze = Math.min(1, K.cw * .96 / w), x = K.pad + (r.indent + k) * K.cw + (K.cw - w * squeeze) / 2, fresh = cmd ? Math.exp(-age * .9) : 0;
        S.plain(c, x, top + (K.row[i] + j) * K.step + K.S * .86, K.S, { squeeze, e: (hot ? 1.7 : cmd ? 1.15 : .75) + 1.6 * fresh, w: hot ? 1.4 : 1.15, ch: hot, show: cmd ? 1 : clamp(age) });
      });
      if (i === now) { const last = K.lines[i].findLastIndex(r => head >= r.from) , r = K.lines[i][Math.max(0, last)], k = clamp(Math.ceil(head) - r.from, 0, r.text.length); cur = [r.indent + k, K.row[i] + Math.max(0, last), cmd && head < n]; }
    });
    // the beam rests where the next letter will land; it blinks once a second when nothing is being typed
    if (g > .9 && (cur[2] || t % 1 < .6)) { const x = K.pad + cur[0] * K.cw + K.cw * .12, y = top + cur[1] * K.step + K.S * .98; S.line(x, y, x, y - K.S * .92, cur[2] ? 5 : 2, cur[2] ? 5 : 2, 2.2); }
  },
};
