// Climb: what Birch and Swinnerton-Dyer's computer saw. Four products, drawn so that slope is rank. "climb": "0-3"
import { clamp, ease, lerp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

const lg = p => Math.log(Math.log(p)), FROM = 11, TO = 199999, X0 = lg(FROM), WIDE = lg(TO) - X0, DEEP = .42, UP = .56, LOW = -.52;

// Across is log(log p), up is log(product), so a product that grows like (log p)^r is a straight line of slope r.
// Every curve is slid up or down so that its line of slope r starts at one corner; sliding changes no slope.
export function tracks(D) {
  const out = []; let at = 0;
  D.meta.count.forEach((n, r) => {
    const pts = []; for (let i = at; i < at + n; i++) if (D.primes[i] >= FROM) pts.push([lg(D.primes[i]) - X0, Math.log(D.product[i])]); at += n;
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length, slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0), c = my - r * mx;
    out.push({ r, slope, pts: pts.map(([x, y]) => [x, y - c]) });
  }); return out;
}

export default {
  about: 'Point counts multiplied up for four elliptic curves: the slope is roughly the rank', measured: true, seconds: 15, options: [],
  starter: { title: 'THE SLOPE IS ROUGHLY THE RANK', sub: 'each count ÷ its prime, all multiplied together', source: 'four example curves, PARI, primes to 200,000', climb: '0-3' },
  validate(q, err) { if (q.climb !== '0-3') err('climb', 'must be "0-3", the only set of curves on file'); },
  load: (q, io) => ({ climb: io.asset('showpieces/climb.bin').toString('base64') }),
  steps: () => [...[0, 1, 2, 3].map(r => ({ name: 'rank ' + r, at: 1.4 + r * 2, for: 2.4 })), { name: 'slopes', at: 10.4, for: 1.6 }],
  draw(t, B, q, P, data) {
    const S = B.once('climb', data.climb, s => tracks(unpack(s))), top = P.tall ? wordsEnd(B, P, q) + 14 : P.clean ? 70 : 90, lit = ease(t / 1.4), HI = 3 * WIDE + .30, u = ease(clamp(t / q.seconds)), az = lerp(-1.95, -1.42, u), el = lerp(.30, .13, u);
    const s = P.tall ? 21 : 32, room = P.tall ? .88 : 1.9, F = (x, y, d = 0) => [x - WIDE / 2, d, y * UP];
    frame(B, { ...P, clean: true, body: [P.body[0], top, P.body[2], P.body[3] - (P.tall ? 60 : 84)] }, { at: [0, 0, 1.3], az, el, dist: 9, fov: 28, aperture: .0016, fog: .16, fogStart: 8.5, sweep: [-1.95, -1.42], tilt: [.13, .30], bounds: [[-WIDE / 2 - (P.tall ? .10 : 1.0), 0, LOW * UP - (P.tall ? .30 : .34)], [WIDE / 2 + room, DEEP, HI * UP]] });
    // back wall: one unit of slope 1 per square
    for (let i = 0; i <= 5; i++) B.seg(...F(0, i, DEEP), ...F(WIDE * lit, i, DEEP), .16, .16, .75);
    const ticks = [[100, '100'], [1000, ''], [10000, ''], [100000, '100k']]; for (const [p] of ticks) { const x = lg(p) - X0; B.seg(...F(x, LOW, DEEP), ...F(x, HI * lit, DEEP), .11, .11, .7); B.seg(...F(x, LOW), ...F(x, LOW, DEEP), .2 * lit, .2 * lit, .8); B.seg(...F(x, LOW), ...F(x, LOW - .10), .7 * lit, .7 * lit, .9); }
    B.seg(...F(0, LOW), ...F(WIDE * lit, LOW), .8, .8, 1.1); B.seg(...F(0, LOW), ...F(0, HI * lit), .5, .5, .9); B.seg(...F(0, LOW), ...F(0, LOW, DEEP), .5 * lit, .5 * lit, .9);
    const line = clamp((t - q.at[4]) / 1.2), tags = [];
    for (const { r, pts, slope } of S) {
      const g = clamp((t - q.at[r]) / 2.2), n = Math.floor(ease(g) * (pts.length - 1)), calm = lerp(1, .52, line); if (g <= 0) continue;
      for (let i = 1; i <= n; i++) { const a = pts[i - 1], b = pts[i], head = Math.exp(-(n - i) / 14) * (g < 1 ? 1 : 0), e = (1.5 + 2.4 * head) * calm; B.seg(...F(...a), ...F(...b), e, e, 1.5); for (const [d, k] of [[.14, .16], [.28, .10], [DEEP, .15]]) B.seg(...F(...a, d), ...F(...b, d), k * calm, k * calm, .8); if (i % 5 === 0) B.seg(...F(...b), ...F(...b, DEEP), .16 * calm + head, .06 * calm, .75); }
      if (g < 1) B.dot(F(...pts[n]), 14, 3.2); else B.dot(F(...pts[n]), 4, 3);
      // amber: a straight line of slope exactly r, for the eye to compare
      if (line > 0) { const m = 44; for (let i = 0; i < m * ease(line); i += 2) { const a = WIDE * i / m, b = WIDE * Math.min(i + 1.1, m) / m; B.seg(...F(a, r * a, -.02), ...F(b, r * b, -.02), 1.9, 1.9, 1.7, 1); } }
      tags.push([B.project(F(WIDE, pts.at(-1)[1])), r, slope, clamp((t - q.at[r] - 1.7) / .5)]);
    }
    const base = ticks.map(([p, l]) => [B.project(F(lg(p) - X0, LOW - .16)), l]), foot = B.project(F(WIDE / 2, LOW - .16)); B.flush(); B.overlay(); const show = clamp((t - .4) / 1);
    for (const [c, l] of base) if (l) B.text(l, { at: [c[0], c[1] + s * .95], size: P.tall ? 20 : 28, align: 'center', e: .7, w: .95, show });
    B.text('primes used, up to', { at: [foot[0], foot[1] + s * 2.35], size: s, align: 'center', e: .8, w: .95, show });
    // what was done to the data, and what the amber lines are
    const fine = P.tall ? 20 : 28; ['up: log. across: log of log. curves shifted up or down', 'dashed: slopes of exactly 0, 1, 2 and 3'].forEach((l, i) => B.text(l, { at: [P.w / 2, P.body[3] - fine * (i ? .25 : 1.65)], size: fine, align: 'center', e: .55, w: .9, show: i ? clamp(line * 1.5) : show }));
    for (const [c, r, slope, v] of tags) { const x = c[0] + (P.tall ? 14 : 26), up = r ? 0 : P.tall ? 20 : 30; B.text('RANK ' + r, { at: [x, c[1] - up + (P.tall ? 2 : 4)], size: P.tall ? 27 : 44, track: .05, e: 1.25, w: 1.1, show: v }); if (line > 0) B.text(`slope ${Math.abs(slope).toFixed(1)}`, { at: [x, c[1] - up + (P.tall ? 28 : 44)], size: P.tall ? 22 : 34, e: 1.25, w: 1, show: clamp(line * 2 - r * .25) }); }
  },
};
