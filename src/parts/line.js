// Line: one to four series over a numeric x. "line": {"Opus": [[1, 40], [2, 44]]}, "x": "step", "y": "loss"
import { clamp, ease } from '../engine/math.js';
import { axes, badNumber, badRange, badText, board, spread, wrapEven } from '../layout.js';

const DRAW = 2.4, names = q => Object.keys(q.line), marksOf = q => q.marks || [];

// Marks hang above the plot in as few rows as possible. Each may sit right of its stem, left of it, or centred on it.
// marks: { x, w }. Gives { row, from } per mark; no words touch, and no stem runs through words if that can be done.
export function hang(marks, lo, hi, gap) {
  const n = marks.length, spots = marks.map(m => [m.x, m.x - m.w, clamp(m.x - m.w / 2, lo, Math.max(lo, hi - m.w))].filter(a => a >= lo - 1e-6 && a + m.w <= hi + 1e-6));
  spots.forEach((s, i) => { if (!s.length) s.push(lo); });
  const free = (a, i, b, j, strict) => (a.row !== b.row || a.from + marks[i].w + gap <= b.from || b.from + marks[j].w + gap <= a.from) && (!strict || (stemClear(a, i, b, j) && stemClear(b, j, a, i)));
  const stemClear = (a, i, b, j) => a.row <= b.row || marks[i].x < b.from - gap / 3 || marks[i].x > b.from + marks[j].w + gap / 3;
  for (const strict of [true, false]) for (let rows = 1; rows <= Math.max(1, n); rows++) {
    const got = [], go = i => { if (i === n) return true; for (let row = 0; row < rows; row++) for (const from of spots[i]) { const a = { row, from }; if (got.every((g, j) => free(a, i, g, j, strict))) { got.push(a); if (go(i + 1)) return true; got.pop(); } } return false; };
    if (go(0)) return got;
  }
}

export default {
  about: 'One to four lines over time, steps or any other number', measured: true, seconds: 10,
  options: ['x', 'y', 'log_x', 'log_y', 'hot', 'marks'],
  starter: { title: 'WHAT CHANGES OVER TIME', sub: 'one plain sentence of detail', source: 'where the numbers come from', line: { Before: [[0, 20], [1, 24], [2, 27], [3, 29], [4, 30]], After: [[0, 20], [1, 33], [2, 47], [3, 58], [4, 64]] }, x: 'weeks', y: 'tasks passed (%)', hot: 'After', marks: [{ at: 1, text: 'the change' }] },
  validate(q, err) {
    for (const [k, way] of [['x', 'across'], ['y', 'up']]) { const m = badText(q[k], 44); if (m) err(k, `${m}. It names the axis that runs ${way}, with its unit`); }
    for (const k of ['log_x', 'log_y']) if (q[k] != null && typeof q[k] !== 'boolean') err(k, 'must be true or false');
    if (!q.line || typeof q.line !== 'object' || Array.isArray(q.line)) return err('line', 'must map each series name to its points, like {"Opus": [[1, 40], [2, 44]]}');
    const N = names(q), X = [], Y = []; if (N.length < 1 || N.length > 4) err('line', `needs one to four series, not ${N.length}. More lines than that cannot be told apart; split them into shots`);
    for (const n of N) {
      const at = `line.${n}`, m = badText(n, 28), pts = q.line[n]; if (m) err(at, `the series name ${m}`);
      if (!Array.isArray(pts) || !pts.length) { err(at, 'needs a list of [x, y] points, like [[1, 40], [2, 44]]'); continue; }
      if (pts.length > 500) err(at, `has ${pts.length} points; keep 500 or fewer, for example every ${Math.ceil(pts.length / 200)}th one`);
      let last = -Infinity;
      pts.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 2) return err(`${at}[${i}]`, 'must be one [x, y] pair, like [1, 40]');
        const a = badNumber(p[0], q.log_x === true), b = badNumber(p[1], q.log_y === true); if (a) err(`${at}[${i}]`, `x ${a}`); if (b) err(`${at}[${i}]`, `y ${b}`);
        if (Number.isFinite(p[0])) { if (p[0] <= last) err(`${at}[${i}]`, `x values must increase, but ${p[0]} comes after ${last}. Put the points in order, with one point for each x`); last = p[0]; }
        if (!a) X.push(p[0]); if (!b) Y.push(p[1]);
      });
    }
    if (X.length) { const m = badRange(X); if (m) err('x', m); } if (Y.length) { const m = badRange(Y); if (m) err('y', m); }
    if (q.hot != null && !N.includes(q.hot)) err('hot', `must be the name of one series: ${N.join(', ')}`);
    if (q.marks != null) {
      if (!Array.isArray(q.marks) || q.marks.length > 4) return err('marks', 'must be a list of up to four marks, like [{"at": 700, "text": "it gets it"}]');
      const lo = Math.min(...X), hi = Math.max(...X);
      q.marks.forEach((m, i) => {
        if (!m || typeof m !== 'object' || Array.isArray(m)) return err(`marks[${i}]`, 'must look like {"at": 700, "text": "it gets it"}');
        for (const k of Object.keys(m)) if (k !== 'at' && k !== 'text') err(`marks[${i}].${k}`, 'is not a setting for a mark; it takes "at" and "text"');
        const a = badNumber(m.at), b = badText(m.text, 32); if (a) err(`marks[${i}].at`, a); else if (X.length && (m.at < lo || m.at > hi)) err(`marks[${i}].at`, `${m.at} is outside the data, which runs from ${lo} to ${hi}`); if (b) err(`marks[${i}].text`, b);
      });
    }
  },
  steps(q) { const N = names(q), end = .9 + (N.length - 1) * 1.1 + DRAW; return [...N.map((name, i) => ({ name, at: .9 + i * 1.1, for: DRAW + .6 })), ...marksOf(q).map((m, i) => ({ name: m.text, at: end + i * .9, for: 1 }))]; },
  draw(t, B, q, P) {
    const b = board(B, P, ease(t / q.seconds)), N = names(q), M = marksOf(q), all = N.flatMap(n => q.line[n]), ls = P.min * 1.22, ms = P.min * 1.15, lead = P.min * 1.3;
    // room for the names beside the plot and the marks above it
    const L = N.map(n => wrapEven(B, n, ls, b.W * (P.tall ? .3 : .22))), side = Math.max(...L.flat().map(l => B.measure(l, ls))) + lead;
    const X = all.map(p => p[0]), span = { values: X, log: q.log_x, tight: true, name: q.x }, up = { values: all.map(p => p[1]), log: q.log_y, name: q.y };
    const rows = A => { const H = hang(M.map(m => ({ x: A.x(m.at), w: B.measure(m.text, ms) })), A.left, b.W, ms * .6); return { H, n: M.length ? Math.max(...H.map(h => h.row)) + 1 : 0 }; };
    // the rows of marks set the height of the plot, which may change the tick labels and so the width: ask first, then draw
    const quiet = { ...b, line() {}, dot() {}, text() {} }; let need = 0; for (let i = 0; i < 4; i++) { const n = rows(axes(B, P, quiet, t, { x: span, y: up, right: side, above: need * ms * 1.4 })).n; if (n <= need) break; need = n; }
    const A = axes(B, P, b, t, { x: span, y: up, right: side, above: need * ms * 1.4 }), { H } = rows(A);
    M.forEach((m, i) => {
      const f = ease((t - q.at[N.length + i]) / .8), x = A.x(m.at), foot = A.top + ms * (.45 + H[i].row * 1.4); if (f <= 0) return;
      b.line(x, foot - ms * .28, x, foot - ms * .28 + (A.low - foot + ms * .28) * f, .7, .4, .9); if (f < 1) b.dot(x, foot + (A.low - foot) * f, 8 * (1 - f), 2.6);
      b.text(m.text, H[i].from, foot, { size: ms, e: 1.1, w: 1.1, show: clamp((t - q.at[N.length + i]) / .8) });
    });
    const ends = N.map(n => q.line[n].at(-1)), pitch = ls * 1.36, zs = spread(ends.map(p => A.z(p[1])), L.map(l => l.length * pitch), A.low - ls * .3, A.top + ms * .2);
    // the highlighted line goes on last so it lies over the others
    N.map((n, i) => i).sort((i, j) => (N[i] === q.hot) - (N[j] === q.hot)).forEach(i => {
      const u = t - q.at[i]; if (u <= 0) return;
      const pts = q.line[N[i]].map(p => [A.x(p[0]), A.z(p[1])]), ch = N[i] === q.hot ? 1 : 0, wd = ch ? 1.9 : 1.4, base = ch ? 1.5 : q.hot ? .75 : .95;
      const far = [0]; for (let j = 1; j < pts.length; j++) far.push(far[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const len = far.at(-1), s = len * ease(u / DRAW), heat = Math.exp(-Math.max(0, u - DRAW) * 2.5), glow = d => base + 6 * heat * Math.exp(-(s - d) / 80); let head = pts[0];
      for (let j = 1; j < pts.length && far[j - 1] < s; j++) {
        const [a, c] = [pts[j - 1], pts[j]], d = far[j] - far[j - 1], k = Math.ceil(d / 14), on = v => [a[0] + (c[0] - a[0]) * v, a[1] + (c[1] - a[1]) * v];
        for (let m = 0; m < k; m++) { const v0 = m / k, v1 = Math.min((m + 1) / k, (s - far[j - 1]) / d); if (v1 <= v0) break; const p = on(v0), r = on(v1); b.line(...p, ...r, glow(far[j - 1] + v0 * d), glow(far[j - 1] + v1 * d), wd, ch); head = r; }
        // a ribbon running back from the line gives it depth; the front edge is the data
        const v = Math.min(1, (s - far[j - 1]) / d), r = on(v); for (let y = 1; y <= 6; y++) b.line(...a, ...r, .26 * Math.exp(-y * .45), undefined, .75, ch, y * 14);
      }
      if (pts.length <= 14) pts.forEach((p, j) => { if (far[j] <= s) { b.dot(...p, 2.2, 3, ch); b.line(...p, ...p, .5, .05, .8, ch, 0, 84); } });
      b.dot(...head, 13 * heat, 3.6, ch); b.dot(...head, .5 * heat, 15, ch);
      const z = zs[i], show = clamp((u - DRAW * .85) / .8), e = pts.at(-1), x0 = b.W - side, g = ls * .3, lit = .42 * show; if (show <= 0) return;
      b.dot(...e, 2.6 * show, 3.2, ch);
      // a line that stops early keeps its name in the same column, joined by dots so it cannot pass for data
      for (let x = e[0] + 14; x < x0; x += 14) b.dot(x, e[1], .5 * show, 1.1, ch);
      b.line(x0 + g, e[1], b.W - side + lead - g, z, lit, lit, .9, ch);
      L[i].forEach((l, k) => b.text(l, b.W - side + lead, z + (L[i].length / 2 - k) * pitch - pitch / 2 - ls * .28, { size: ls, e: ch ? 1.6 : 1.1, w: 1.25, ch, show }));
    });
  },
};
