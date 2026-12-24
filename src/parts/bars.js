// Bars: compare a few amounts. "bars": [["Sonnet 5.5", 1.01], ["Sonnet 5.6", 2.28, "hot"]]
import { clamp, ease, lerp } from '../engine/math.js';
import { badMarks, floor, frame, wrap } from '../layout.js';

const ring = (B, x, w, d, z, e, wd, ch) => { const X = [x - w / 2, x + w / 2], Y = [-d / 2, d / 2]; B.seg(X[0], Y[0], z, X[1], Y[0], z, e, e, wd, ch); B.seg(X[1], Y[0], z, X[1], Y[1], z, e * .7, e * .7, wd, ch); B.seg(X[1], Y[1], z, X[0], Y[1], z, e * .5, e * .5, wd, ch); B.seg(X[0], Y[1], z, X[0], Y[0], z, e * .7, e * .7, wd, ch); };

// Two bars that differ must not carry the same number, and nothing above zero may read as zero. Gives the pair that does
const clash = (V, d) => { const mx = Math.max(...V), z = V.find(v => v > 0 && +v.toFixed(d) === 0); if (z != null) return [z, 0]; for (const a of V) for (const b of V) if (a - b > .01 * mx && a.toFixed(d) === b.toFixed(d)) return [b, a]; return null; };
const places = q => q.decimals ?? [1, 2, 3, 4, 5, 6].find(d => !clash(q.bars.map(b => b[1]), d)) ?? 6;

export default {
  about: 'Compare two to eight amounts', measured: true, seconds: 9,
  options: ['prefix', 'suffix', 'decimals', 'gap_after', 'orbit'],
  starter: { title: 'WHAT THIS CHART SAYS', sub: 'one plain sentence of detail', source: 'where the numbers come from', decimals: 1, suffix: '%', bars: [['Before', 41.5], ['After', 78.2, 'hot']] },
  validate(q, err) {
    if (!Array.isArray(q.bars) || q.bars.length < 2 || q.bars.length > 8) return err('bars', 'needs two to eight [label, value] pairs');
    q.bars.forEach((b, i) => {
      if (!Array.isArray(b) || typeof b[0] !== 'string' || !b[0].trim() || !Number.isFinite(b[1])) err(`bars[${i}]`, 'must look like ["label", 12.3] or ["label", 12.3, "hot"]');
      else if (b[1] < 0) err(`bars[${i}]`, 'bars start at zero, so values cannot be negative');
      else if (b[2] != null && b[2] !== 'hot') err(`bars[${i}]`, 'the third item can only be "hot"');
      else if (badMarks(b[0])) err(`bars[${i}]`, badMarks(b[0]));
    });
    if (q.bars.every(b => !(b?.[1] > 0))) err('bars', 'at least one value must be above zero');
    if (q.decimals != null && !(Number.isInteger(q.decimals) && q.decimals >= 0 && q.decimals <= 6)) err('decimals', 'must be a whole number from 0 to 6');
    else if (q.bars.every(b => b?.[1] >= 0)) { const d = places(q), c = clash(q.bars.map(b => b[1]), d); if (c) err('decimals', `${c[0]} and ${c[1]} would both read "${c[1].toFixed(d)}". Use more decimals, or a smaller unit`); }
    for (const k of ['prefix', 'suffix']) if (q[k] != null && (typeof q[k] !== 'string' || badMarks(q[k]))) err(k, typeof q[k] === 'string' ? badMarks(q[k]) : 'must be text');
    if (q.orbit != null && !(Number.isFinite(q.orbit) && Math.abs(q.orbit) <= 90)) err('orbit', 'must be a number of degrees from -90 to 90');
    if (q.gap_after != null && !(Array.isArray(q.gap_after) && q.gap_after.every(g => Number.isInteger(g) && g > 0 && g < q.bars.length))) err('gap_after', 'must list bar positions, like [2]');
  },
  steps: q => q.bars.map((b, i) => ({ name: b[0], at: .8 + i * .5, for: 1.4 })),
  draw(t, B, q, P) {
    const R = q.bars, gaps = q.gap_after || [], n = R.length, span = n - 1 + gaps.length * .55, step = Math.min(1.0, (P.tall ? 3.4 : 4.3) / (span + 1)), w = step * .60, d = w * .75, mx = Math.max(...R.map(r => r[1])), top = P.tall ? 2.5 : 1.55;
    const dp = places(q), fmt = v => (q.prefix || '') + v.toFixed(dp) + (q.suffix || ''), u = ease(t / q.seconds), sw = (q.orbit == null ? 26 : q.orbit) * Math.PI / 360, az = k => -Math.PI / 2 + lerp(-sw, sw, k), up = [0, 0, 1], right = [1, 0, 0];
    // every label in a chart shares one size; long names take a second line before they shrink
    const room = step * (P.tall ? .98 : .95), vs = Math.min(.27, room / Math.max(...R.map(r => B.measure(fmt(r[1]), 1)))), want = P.tall ? .23 : .165, L = R.map(r => (B.measure(r[0], want) > room ? wrap(B, r[0], want, 0, room) : [r[0]])), ls = Math.min(want, ...L.flat().map(l => room / B.measure(l, 1))), rows = Math.max(...L.map(l => l.length));
    frame(B, P, { at: [0, 0, .62], az: az(u), el: lerp(.36, .20, u), dist: 6.6, aperture: .003, fog: .15, fogStart: 6, shift: [0, .07], sweep: [az(0), az(1)], tilt: [.36, .20], bounds: [[-(span + 1) * step / 2, -d / 2, -.12 - ls * (rows + .2)], [(span + 1) * step / 2, d / 2, top + .15 + vs]] });
    floor(B, t);
    let x = -span / 2 * step;
    R.forEach((r, i) => {
      const X = x, g = ease((t - q.at[i]) / 1.4), h = top * r[1] / mx * g, ch = r[2] === 'hot' ? 1 : 0; x += step * (gaps.includes(i + 1) ? 1.55 : 1); if (g <= 0) return;
      for (let z = .03; z < h; z += .032) ring(B, X, w, d, z, .13 + .75 * Math.exp(-(h - z) * 5), .75, ch);
      ring(B, X, w, d, 0, .8, .9, ch); ring(B, X, w, d, h, 2.8 + 3 * (1 - g), 1.5, ch);
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.seg(X + a * w / 2, b * d / 2, 0, X + a * w / 2, b * d / 2, h, .5, 1.9, 1.0, ch);
      for (let z = .04; z < Math.min(h, .9); z += .05) ring(B, X, w, d, -z, .11 * Math.exp(-z * 3.4), .75, ch);
      // a paused frame must be true, so the number is written once the bar is nearly there and never counts up
      B.text(fmt(r[1]), { at: [X, -d / 2, h + .15], right, up, size: vs, align: 'center', e: ch ? 1.6 : 1.1, w: 1.35, ch, show: clamp((g - .86) * 9) });
      L[i].forEach((l, k) => B.text(l, { at: [X, -d / 2, -.27 - (ls - .165) - k * ls * 1.2], right, up, size: ls, align: 'center', e: .85, w: 1.0, show: clamp(t - q.at[i]) }));
    });
  },
};
