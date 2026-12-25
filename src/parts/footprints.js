// Footprints: every fraction point of a curve lands somewhere on every clock. "footprints": [5, 7, 11]
import { TAU, V3, clamp, ease, lerp } from '../engine/math.js';
import { badNumber, frame, wordsEnd } from '../layout.js';
import { countOn, primesTo } from './hasse.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : a < 0n ? -a : a), low = ([a, b]) => { const g = gcd(a, b) * (b < 0n ? -1n : 1n); return [a / g, b / g]; }, sub = (p, q) => low([p[0] * q[1] - q[0] * p[1], p[1] * q[1]]), mul = (p, q) => low([p[0] * q[0], p[1] * q[1]]), div = (p, q) => mul(p, [q[1], q[0]]), ONE = [1n, 1n];
// P, 2P, 3P ... on y^2 + y = x^3 - x from P = (0, 0), in exact fractions
export function multiples(n) {
  const P = [[0n, 1n], [0n, 1n]], out = [P]; for (let k = 1; k < n; k++) { const [x1, y1] = out[k - 1], [x2, y2] = P, m = k === 1 ? div(sub(mul([3n, 1n], mul(x1, x1)), ONE), sub(mul([2n, 1n], y1), [-1n, 1n])) : div(sub(y2, y1), sub(x2, x1)), x = sub(sub(mul(m, m), x1), x2); out.push([x, sub([-1n, 1n], sub(mul(m, sub(x, x1)), sub([0n, 1n], y1)))]); } return out;
}
// where a fraction point lands on the clock with p hours; null is the point at infinity
export function land([x, y], p) { const q = BigInt(p), m = v => ((v % q) + q) % q; if (m(x[1]) === 0n) return null; const r = ([a, b]) => { for (let i = 1n; i < q; i++) if (m(b * i) === 1n) return Number(m(m(a) * i)); return 0; }; return [r(x), r(y)]; }
const N = 14, name = ([x, y]) => `(${[x, y].map(([a, b]) => (b === 1n ? String(a) : `${a}/${b}`)).join(', ')})`.replaceAll('-', '−');

export default {
  about: 'Every fraction point of a curve leaves a footprint on every clock', measured: true, seconds: 11, options: [],
  starter: { title: 'A FOOTPRINT ON EVERY CLOCK', sub: 'one direction of fraction points, reduced to remainders', source: 'y² + y = x³ − x, exact fractions', footprints: [5, 7, 11] },
  validate(q, err) { const L = q.footprints; if (!Array.isArray(L) || L.length < 1 || L.length > 3) return err('footprints', 'must list one to three primes, such as [5, 7, 11]'); L.forEach((p, i) => { const m = badNumber(p); if (m) err(`footprints[${i}]`, m); else if (!primesTo(13).includes(p) || p < 3) err(`footprints[${i}]`, `${p} must be a prime from 3 to 13`); else if (i && p <= L[i - 1]) err(`footprints[${i}]`, 'must go up'); }); },
  steps: () => [{ name: 'points', at: .3, for: 1 }, { name: 'land', at: 1.6, for: 6.5 }],
  draw(t, B, q, P) {
    const L = q.footprints, n = L.length, M = B.once('footprints ' + L.join(), 1, () => { const pts = multiples(N); return { pts, on: L.map(p => pts.map(v => land(v, p))), all: L.map(p => countOn([0, 0, 1, -1, 0], p)) }; }), [tp, tl] = q.at, tall = P.tall, top = tall ? wordsEnd(B, P, q) + 40 : 118, sw = .16, az = -Math.PI / 2 + lerp(-sw, sw, ease(t / q.seconds)), gap = tall ? 1.5 : 2.7, r0 = tall ? .70 : 1.02, X = i => (i - (n - 1) / 2) * gap, up = tall ? 2.5 : 1.75, wide = Math.max((n - 1) / 2 * gap + r0, tall ? 1.9 : 3.6);
    frame(B, { ...P, clean: true, body: [P.body[0] + 6, top + (tall ? 20 : 30), P.body[2] - 6, P.body[3] - (tall ? 90 : 90)] }, { at: [0, 0, up / 2], az, el: .50, dist: 9, fov: 28, aperture: .002, fog: .14, fogStart: 9, sweep: [-Math.PI / 2 - sw, -Math.PI / 2 + sw], tilt: [.50, .50], bounds: [[-wide, -r0, 0], [wide, r0, up + .12]] });
    // one step per point, slower at first so the eye can follow
    const when = k => tl + 6.2 * (1 - (1 - k / N) ** .62) / (1 - (1 / N) ** .62) * .92, px = k => lerp(-wide * .86, wide * .86, k / (N - 1)), now = M.pts.findLastIndex((_, k) => t >= when(k));
    const born = ease((t - tp) / 1), a = [px(0), 0, up], b = [px(0) + (px(N - 1) - px(0)) * born, 0, up]; B.seg(...a, ...b, .5, .5, .9);
    M.pts.forEach((_, k) => { const v = clamp(born * N - k), hot = k === now ? 1 : 0; if (v > 0) B.dot([px(k), 0, up], (6 + 12 * hot * Math.exp(-(t - when(k)) * 2.2)) * v, hot ? 4 : 3.2, 0); });
    L.forEach((p, i) => {
      const c = X(i), pos = ([x, y]) => { const u = TAU / 4 - TAU * x / p, r = (.24 + .70 * (y + .5) / p) * r0; return [c + r * Math.cos(u), r * Math.sin(u), 0]; }, dial = ease((t - tp - i * .2) / .9), C = 96;
      for (let j = 0; j < C * dial; j++) { const u = TAU * j / C, v = TAU * (j + 1) / C, ring = (r, e, wd) => B.seg(c + r * Math.cos(u), r * Math.sin(u), 0, c + r * Math.cos(v), r * Math.sin(v), 0, e, e, wd); ring(r0, 1.0, 1.25); ring(r0 * .2, .25, .8); for (let y = 0; y < p; y++) ring((.24 + .70 * (y + .5) / p) * r0, .32 / Math.max(5, p), .7); }
      for (let x = 0; x < p; x++) { const u = TAU / 4 - TAU * x / p; B.seg(c + .2 * r0 * Math.cos(u), .2 * r0 * Math.sin(u), 0, c + r0 * Math.cos(u), r0 * Math.sin(u), 0, .7 / Math.max(5, p) * dial, .7 / Math.max(5, p) * dial, .75); B.seg(c + .96 * r0 * Math.cos(u), .96 * r0 * Math.sin(u), 0, c + 1.05 * r0 * Math.cos(u), 1.05 * r0 * Math.sin(u), 0, .9 * dial, .9 * dial, 1.2); }
      M.on[i].forEach((s, k) => {
        const T = t - when(k); if (T < 0) return; const to = s ? pos(s) : [c, 0, 0], from = [px(k), 0, up], u = clamp(T / .5), ch = s ? 0 : 1; if (u < 1) { for (let j = 0; j < 12; j++) { const A = Math.max(0, u - j * .03), Z = Math.max(0, u - (j + 1) * .03); B.seg(...V3.mix(from, to, A), ...V3.mix(from, to, Z), 1.9 * (1 - j / 12), 1.9 * (1 - (j + 1) / 12), 1.4, ch); } return; }
        const h = Math.exp(-(T - .5) * 2.6); B.dot(to, 9 + 12 * h, 3.6 + h, ch); if (h > .03) for (let j = 0; j < 28; j++) { const R = .05 + .16 * (1 - h), v = TAU * j / 28, w = TAU * (j + 1) / 28; B.seg(to[0] + R * Math.cos(v), to[1] + R * Math.sin(v), 0, to[0] + R * Math.cos(w), to[1] + R * Math.sin(w), 0, 1.4 * h, 1.4 * h, 1, ch); } const thin = Math.exp(-(T - .5) * .8); if (thin > .04) B.seg(...from, ...to, .10 * thin, .22 * thin, .7, ch);
      });
    });
    B.flush(); const tag = L.map((p, i) => [B.project([X(i), -r0 * 1.05, 0]), new Set(M.on[i].filter((_, k) => t >= when(k) + .5).map(String)).size, p, M.all[i]]), s = tall ? 24 : 38; B.overlay();
    tag.forEach(([c, k, p, all]) => { B.text(`${p} hours`, { at: [c[0], c[1] + s * 1.25], size: s, align: 'center', e: .85, show: clamp((t - tp - .4) / .6) }); B.text(tall ? `${k}/${all}` : `${k} of ${all} places`, { at: [c[0], c[1] + s * 2.45], size: s, align: 'center', e: 1.15, w: 1.1, show: clamp((t - tl) / .5) }); });
    const cur = Math.max(0, Math.min(now, 8)); if (t >= tl - .2) B.text(now > 8 ? 'and on, without end' : name(M.pts[cur]), { at: [P.w / 2, top], size: tall ? 30 : 50, align: 'center', e: 1.3, w: 1.15 }); else B.text('fraction points', { at: [P.w / 2, top], size: tall ? 30 : 50, align: 'center', e: 1.1, show: clamp((t - tp - .2) / .6) });
  },
};
