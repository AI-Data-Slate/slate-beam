// Chord: how two points with fraction coordinates make a third, on a sheet-metal cut of the curve. "chord": "37.a1"
import { TAU, clamp, ease, lerp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

// exact points of y^2 + y = x^3 - x. Each round: a line through a and b meets the curve at c; c flipped is d
export const ROUNDS = [
  { a: [[1, 1], [0, 1]], b: [[1, 4], [-5, 8]], c: [[-5, 9], [-35, 27]], d: [[-5, 9], [8, 27]] },
  { a: [[-5, 9], [8, 27]], b: [[1, 4], [-5, 8]], c: [[1357, 841], [-53277, 24389]], d: [[1357, 841], [28888, 24389]] },
];
const AT = [0, 2.4, 3.8, 4.8, 6.4, 9.2], FOR = [2.2, 1.2, .6, 1.0, 2.4, 3.6], NAMES = ['curve', 'line', 'third', 'flip', 'again', 'more'];
const SQ = .80, X1 = 1.94, DEEP = 1.15, val = ([n, d]) => n / d, spot = p => F(val(p[0]), val(p[1])), F = (x, y, d = 0) => [x - .30, d, (y + .5) * SQ], frac = ([n, d]) => (d === 1 ? `${n}` : `${n}/${d}`).replace('-', '−'), name = p => `(${frac(p[0])}, ${frac(p[1])})`;
const f = x => Math.sqrt(Math.max(0, x * x * x - x + .25)), root = (a, b) => { for (let i = 0; i < 60; i++) { const c = (a + b) / 2; (a * a * a - a + .25) * (c * c * c - c + .25) <= 0 ? b = c : a = c; } return (a + b) / 2; };

function outline() {
  const r1 = root(-1.5, -1), r2 = root(0, .5), r3 = root(.6, 1), egg = [], open = [];
  for (let i = 0; i <= 144; i++) { const u = i / 144 * TAU, x = (r1 + r2) / 2 - (r2 - r1) / 2 * Math.cos(u); egg.push([x, -.5 + Math.sign(Math.sin(u)) * f(x)]); }
  for (let i = -96; i <= 96; i++) { const x = r3 + (i / 96) ** 2 * (X1 - r3); open.push([x, -.5 + Math.sign(i) * f(x)]); }
  return [egg, open];
}

// the open branch runs on past the picture, so its cut edge fades instead of ending in a wall
const ends = (pts, i) => (pts.length === 145 ? 1 : clamp(Math.min(i, pts.length - 1 - i) / 34));

export default {
  about: 'A line through two points of an elliptic curve finds a third, again and again', measured: true, seconds: 14, options: [],
  starter: { title: 'POINTS MAKE POINTS', sub: 'join two, flip the third, repeat', source: 'curve 37.a1, exact arithmetic', chord: '37.a1' },
  validate(q, err) { if (q.chord !== '37.a1') err('chord', 'must be "37.a1", the only curve on file'); },
  load: (q, io) => ({ curve: io.asset('showpieces/curve.bin').toString('base64') }),
  steps: () => NAMES.map((name, i) => ({ name, at: AT[i], for: FOR[i], stretch: true })),
  draw(t, B, q, P, data) {
    const M = B.once('multiples', data.curve, unpack).meta.multiples, shape = B.once('chord outline', '37.a1', outline), T = q.at, k = i => t - T[i], show = ease(k(0) / 2.2);
    const top = P.tall ? wordsEnd(B, P, q) + 50 : P.clean ? 100 : 150, swing = u => lerp(-1.20, -1.74, ease(u)), u = clamp(t / q.seconds);
    frame(B, { ...P, clean: true, body: [P.body[0], top + 20, P.body[2], P.body[3]] }, { at: [0, 0, 0], az: swing(u), el: lerp(.30, .12, ease(u)), dist: 7, fov: 30, aperture: .0034, fog: .34, fogStart: 6.6, sweep: [-1.74, -1.20], tilt: [.12, .30], bounds: [[-1.62, 0, -1.98], [1.72, .5, 1.98]] });
    const late = clamp(k(5) / 1), tags = [];
    // the curve, cut deep: bright at the front, fading backwards
    for (const pts of shape) {
      const n = Math.max(2, Math.floor(pts.length * show));
      for (let j = 0; j <= 9; j++) { const d = DEEP * (j / 9) ** 1.25, e = j ? .24 * (1 - j / 10) ** 1.5 : lerp(2.1, 1.05, late), w = j ? .75 : 1.6; for (let i = 1; i < n; i++) { const g = j ? ends(pts, i) : 1; B.seg(...F(...pts[i - 1], d), ...F(...pts[i], d), e * g, e * g, w); } }
      for (let i = 0; i < n; i += 6) B.seg(...F(...pts[i]), ...F(...pts[i], DEEP), .17 * ends(pts, i), .01, .7);
      if (show < 1) B.dot(F(...pts[n - 1]), 10, 2.8);
    }
    // the plane the points live in
    for (const x of [-1, 0, 1]) B.seg(...F(x, -2.8), ...F(x, 1.8), .08 * show, .08 * show, .7); for (const y of [-2, -1, 0, 1]) B.seg(...F(-1.3, y), ...F(X1, y), .08 * show, .08 * show, .7);
    ROUNDS.forEach((R, i) => {
      // four moments of a round: the line, where it lands, the flip, and rest
      const w = i ? (() => { const h = (T[5] - T[4]) / 5; return [T[4], T[4] + 1.6 * h, T[4] + 2.4 * h].map(a => t - a); })() : [k(1), k(2), k(3)], a = spot(R.a), b = spot(R.b), c = spot(R.c), d = spot(R.d), g = ease(w[0] / (i ? .9 : 1.2)), fl = ease(w[2] / (i ? .7 : .9)), gone = clamp((t - T[4] + .2) / .6), rest = i ? 1 - .92 * late : 1 - .80 * gone - .16 * late;
      if (!i) for (const [p, r, s] of [[a, R.a, 0], [b, R.b, .35]]) { const v = clamp((k(1) + .9 - s) / .3); if (v > 0) B.dot(p, 7 * v, 3.2); tags.push([p, r, v, i, 0, 1 - gone]); }
      if (g <= 0) return;
      const far = [0, 1, 2].map(j => lerp(a[j], c[j], g)), back = [0, 1, 2].map(j => a[j] + (a[j] - c[j]) * .16 * g); B.seg(...back, ...far, .55 * rest, 1.5 * rest, 1.25); if (g < 1) B.dot(far, 12, 2.8);
      const land = clamp(w[1] / .25); if (land > 0 && g >= 1) { const ring = clamp(w[1] / .8); B.dot(c, 5 * rest, 3); if (ring < 1) for (let j = 0; j < 40; j++) { const p = TAU * j / 40, s = TAU * (j + 1) / 40, r = .05 + .22 * ring; B.seg(c[0] + r * Math.cos(p), c[1], c[2] + r * Math.sin(p), c[0] + r * Math.cos(s), c[1], c[2] + r * Math.sin(s), 1.6 * (1 - ring), 1.6 * (1 - ring), 1); } }
      if (fl > 0) { const e = [0, 1, 2].map(j => lerp(c[j], d[j], fl)); for (let j = 0; j < 12; j++) { const p = j / 12, s = (j + .55) / 12; if (s <= fl) B.seg(...[0, 1, 2].map(n => lerp(c[n], d[n], p)), ...[0, 1, 2].map(n => lerp(c[n], d[n], s)), .9 * rest, .9 * rest, 1, 1); } B.dot(e, 9 * (fl < 1 ? 1 : lerp(.6, 1, rest)), 3.4, 1); tags.push([d, R.d, clamp((w[2] - .5) / .5), i, 1, 1 - clamp((t - (i ? T[5] + 2.0 : T[4] + 1.4)) / .6)]); }
    });
    // more: every multiple of the first point that fits in view, each found by one more line. Both a point and its flip count
    const on = clamp(k(5) / 3.4); if (on > 0) { const N = on * (M.length - 1); for (let n = 0; n < M.length && n <= N; n++) { const [x, y] = M[n]; if (x > X1) continue; const age = (N - n) / 5, hot = clamp(1 - age); for (const v of [y, -1 - y]) B.dot(F(x, v), 3.4 + 9 * hot, 2.1 + 1.2 * hot); const m = M[Math.max(0, n - 1)]; if (hot > 0 && m[0] < X1) B.seg(...F(m[0], m[1]), ...F(x, -1 - y), .7 * hot, .7 * hot, .9); } }
    B.flush();
    const s = P.tall ? 21 : 32, put = tags.map(([p, r, v, i, hot, stay]) => { const c = B.project(p); return [c[0], c[1], name(r), v, i, hot, r, stay]; }); B.overlay();
    for (const [x, y, str, v, i, hot, r, stay] of put) if (v > 0 && stay > .02) { // a label leaves by fading, never by losing letters
      const g = P.tall ? 13 : 20, w = B.measure(str, s), low = r === ROUNDS[0].b, long = hot && i, left = low ? x - w * .26 : hot && !i ? x - (P.tall ? 40 : 60) : x - g * 1.4 - w, base = low ? y + s * 2.1 : long ? y + s * .3 : y - g;
      B.dim(left - 8, base - s * .85, w + 16, s * 1.25, .80 * Math.min(1, v * 2) * stay, 9); // quieten what lies under the letters
      B.text(str, { at: [left, base], size: s, e: (hot ? 1.15 : 1) * stay, w: 1.05, ch: hot ? 1 : 0, show: v });
    }
    B.text('y^2^ + y = x^3^ − x', { at: [P.tall ? P.margin : 96, top], size: P.tall ? 34 : 60, e: 1.05, w: 1.05, show: clamp((t - .5) / 1.3) });
  },
};
