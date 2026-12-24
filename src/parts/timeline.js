// Timeline: up to eight events in order. "timeline": [["1847", "Cauchy describes gradient descent"], ["1965", "..."]]
import { clamp, ease, lerp } from '../engine/math.js';
import { badText, board, deck, spread, wrapEven } from '../layout.js';

// "1847", "2024-05" or "2024-05-17" as a number of years; null for any other label; NaN for a date that does not exist
export function when(label) {
  const m = /^\s*(-?\d{1,4})(?:-(\d{2})(?:-(\d{2}))?)?\s*$/.exec(label); if (!m) return null; const y = +m[1]; if (!m[2]) return y;
  const day = (Y, M, D) => { const d = new Date(0); d.setUTCFullYear(Y, M, D); return d; }, d = day(y, m[2] - 1, +(m[3] || 1)); if (d.getUTCMonth() !== m[2] - 1 || d.getUTCDate() !== +(m[3] || 1)) return NaN;
  return y + (d - day(y, 0, 1)) / (day(y + 1, 0, 1) - day(y, 0, 1));
}

// where each event sits along the line, 0 to 1
export function places(q) {
  const n = q.timeline.length, T = q.timeline.map(e => when(e[0])), a = T[0], z = T[n - 1];
  if (q.scale === true && T.every(Number.isFinite)) return T.map(v => z > a ? (v - a) / (z - a) : .5);
  return T.map((_, i) => n > 1 ? i / (n - 1) : .5);
}

export default {
  about: 'Up to eight events in order', measured: false, seconds: 9,
  options: ['scale'],
  starter: { title: 'HOW WE GOT HERE', sub: 'one plain sentence of detail', timeline: [['2017', 'the first thing that happened'], ['2020', 'what came next'], ['2022', 'the turning point', 'hot'], ['2025', 'where we are now']], scale: true },
  validate(q, err) {
    if (q.scale != null && typeof q.scale !== 'boolean') err('scale', 'must be true or false');
    if (!Array.isArray(q.timeline) || !q.timeline.length) return err('timeline', 'needs a list of [when, what] events, like [["1965", "a chip law is named"]]');
    if (q.timeline.length > 8) err('timeline', `has ${q.timeline.length} events; eight is the most that can be read. Split it into shots`);
    let hot = 0, last = null, dates = q.timeline.every(e => typeof e?.[0] === 'string' && when(e[0]) != null);
    q.timeline.forEach((e, i) => {
      const at = `timeline[${i}]`; if (!Array.isArray(e) || e.length < 2 || e.length > 3) return err(at, 'must look like ["1965", "what happened"] or ["1965", "what happened", "hot"]');
      const a = typeof e[0] === 'number' ? `must be in quotes, like "${e[0]}"` : badText(e[0], 18), b = badText(e[1], 64); if (a) err(at, `the date ${a}`); if (b) err(at, `the event ${b}`);
      if (e.length > 2) { if (e[2] !== 'hot') err(at, 'the third item can only be "hot"'); else if (++hot === 2) err(at, 'only one event can be "hot"; the accent is for the one thing to notice'); }
      if (a) return; const y = when(e[0]); if (Number.isNaN(y)) err(at, `"${e[0]}" is not a real date`); else if (dates) { if (last && y < last[0]) err(at, `"${e[0]}" comes before "${last[1]}". Put the events in order`); last = [y, e[0]]; }
    });
  },
  steps: q => q.timeline.map((e, i) => ({ name: e[0], at: 1.1 + i * 1.2, for: 1.3 })),
  draw(t, B, q, P) {
    const b = board(B, P, ease(t / q.seconds)), E = q.timeline, n = E.length, A = q.at, v = P.tall, ds = P.min * (v ? 1.2 : 1.45), s = P.min * (v ? 1.03 : 1.12), dl = ds * 1.3, sl = s * 1.36, at = places(q), gap = P.min * 1.1;
    let pos, spots, lo, hi, rail, L;
    if (v) { // dates in one column, words in the next
      rail = P.min * .8; const x = rail + P.min * 2.2, tx = x + Math.max(...E.map(e => B.measure(e[0], ds))) + P.min * .8; L = E.map(e => wrapEven(B, e[1], s, b.W - tx));
      const room = L.map(l => Math.max(ds, l.length * sl) + s * .5), a = b.H - room[0] / 2, z = room[n - 1] / 2; pos = at.map(k => lerp(a, z, k)); lo = b.H; hi = 0;
      spots = spread(pos, room, 0, b.H).map((c, i) => ({ bend: [x - P.min * .4, c], date: [x, c - ds * .28], words: [tx, c + (L[i].length / 2 - .5) * sl - s * .28], align: 'left' }));
    } else { // above and below the line in turn, so each has twice the width
      rail = b.H / 2; const w = Math.min(P.min * 15, n > 1 ? (2 * b.W - (n - 1) * gap) / (n + 1) : 1e9); L = E.map(e => wrapEven(B, e[1], s, w)); pos = at.map(k => lerp(w / 2, b.W - w / 2, k)); lo = 0; hi = b.W; spots = [];
      for (const half of [0, 1]) { const I = E.map((_, i) => i).filter(i => i % 2 === half), X = spread(I.map(i => pos[i]), I.map(() => w + gap), -gap / 2, b.W + gap / 2);
        I.forEach((i, j) => { const x = X[j], near = rail + (half ? -1 : 1) * P.min * 2.9, first = half ? near - ds * .74 : near + ds * .18 + L[i].length * sl; spots[i] = { bend: [x, near - (half ? -1 : 1) * P.min * .35], date: [x, first], words: [x, first - dl], align: 'center' }; }); }
    }
    const on = p => v ? [rail, p] : [p, rail], xs = []; for (let i = 0; i <= 12; i++) xs.push(b.W * i / 12); deck(b, t, xs, 0, true);
    const L0 = (a, c, e0, e1, wd, y = 0) => b.line(...on(a), ...on(c), e0, e1, wd, 0, y);
    // the hot point reaches each event as its step starts, rests there, then runs on to the end
    const go = (a, c, t0, t1) => lerp(a, c, ease((t - t0) / Math.max(.05, t1 - t0))); let head = go(lo, pos[0], Math.max(0, A[0] - .8), A[0]);
    for (let i = 1; i < n; i++) if (t > A[i - 1]) head = go(pos[i - 1], pos[i], Math.max(A[i - 1], A[i] - 1), A[i]); if (t > A[n - 1]) head = go(pos[n - 1], hi, A[n - 1] + .5, A[n - 1] + 1.4);
    const far = lerp(lo, hi, ease(t / 1.2)), way = Math.sign(hi - lo), parts = 60, d = (head - lo) / parts;
    L0(lo, far, .12, .12, .8); for (const y of [30, 60]) L0(lo, far, .16, .16, .7, y); // a rail with depth
    for (let i = 0; i < parts; i++) { const e = k => .8 + 5 * Math.exp(-Math.abs(head - lo - d * k) / 60) * (1 - ease((t - A[n - 1] - 1.2) / .6)); L0(lo + d * i, lo + d * (i + 1), e(i), e(i + 1), 1.5); }
    if ((hi - head) * way > 1) { b.dot(...on(head), 12, 3.4); b.dot(...on(head), .5, 14); }
    E.forEach((e, i) => {
      const u = t - A[i], ch = e[2] === 'hot' ? 1 : 0, o = spots[i], p = on(pos[i]), f = ease(u / .5), heat = Math.exp(-Math.max(0, u) * 2); if (u <= 0) return;
      b.dot(...p, 3 + 8 * heat, 4, ch); b.line(...p, ...p, 1, .2, 1, ch, 0, 60); // a tie across the rail marks the true place
      const k = v ? [p[0] + P.min * .7, p[1]] : [p[0], lerp(p[1], o.bend[1], .3)], g = clamp(f * 2), h = clamp(f * 2 - 1); // straight off the rail, then across to the words
      b.line(...p, lerp(p[0], k[0], g), lerp(p[1], k[1], g), .7, .7, 1, ch); if (h) b.line(...k, lerp(k[0], o.bend[0], h), lerp(k[1], o.bend[1], h), .7, .5, 1, ch);
      b.text(e[0], ...o.date, { size: ds, align: o.align, e: ch ? 1.7 : 1.3, w: 1.35, ch, show: clamp((u - .15) / .5) });
      L[i].forEach((l, j) => b.text(l, o.words[0], o.words[1] - j * sl, { size: s, align: o.align, e: ch ? 1.2 : .9, w: 1, ch, show: clamp((u - .4 - j * .12) / .6) }));
    });
  },
};
