// Share: what one shared bit costs in arithmetic tensor geometry. Pin the sides of a block to points, then measure. "share": [2, 3]
import { V3, clamp, ease, lerp } from '../engine/math.js';
import { frame, wordsEnd } from '../layout.js';

const S = 1.75, H = S * Math.sqrt(3) / 2, PT = [[-S / 2, 0], [S / 2, 0], [0, H]], RUN = [PT[0], PT[1], [(PT[1][0] + PT[2][0]) / 2, H / 2]], SAYS = { 2: ['TWO SHARE A BIT', 'price: the distance', '1'], 3: ['THREE SHARE A BIT', 'price: half the way round', '3/2'] };
const list = q => [].concat(q.share), Y0 = -1.12, X0 = -S;
// half the way round the hull of points one unit apart: 1 for two of them, 3/2 for three
export const price = k => { const P = PT.slice(0, k).map(p => p.map(v => v / S)); let sum = 0; for (let i = 0; i < k; i++) sum += Math.hypot(P[i][0] - P[(i + 1) % k][0], P[i][1] - P[(i + 1) % k][1]); return sum / 2; };

export default {
  about: 'The price of one shared bit: a distance for two points, half the way round for three', measured: true, seconds: 13, options: [],
  starter: { title: 'WHAT DOES A SHARED BIT COST?', sub: 'pin each side of the block to a point, then measure', source: 'every distance is 1. OpenAI, December 11, 2026', share: [2, 3] },
  validate(q, err) { const L = list(q); if (!L.length || L.some(k => k !== 2 && k !== 3) || new Set(L).size !== L.length || (L.length === 2 && L[0] !== 2)) err('share', 'must be 2, 3 or [2, 3]: how many points share the bit'); },
  steps: q => { let at = .6; return list(q).flatMap(k => { const s = [{ name: `${k} points`, at, for: 1 }, { name: `${k} price`, at: at + (k === 2 ? 2 : 2.6), for: k === 2 ? 1.6 : 2.4 }]; at += 5; return s; }); },
  draw(t, B, q, P) {
    const L = list(q), at = q.at, j = Math.max(0, L.findLastIndex((_, i) => t >= at[i * 2])), k = L[j], T = t - at[j * 2], M = t - at[j * 2 + 1], top = P.tall ? wordsEnd(B, P, q) + 10 : 120, sw = .20, az = -Math.PI / 2 + lerp(sw, -sw, ease(t / q.seconds));
    frame(B, { ...P, clean: true, body: [P.body[0] + 10, top + (P.tall ? 130 : 110), P.body[2] - 10, P.body[3] - (P.tall ? 70 : 60)] }, { at: [0, 0, 0], az, el: .74, dist: 6, fov: 30, aperture: .003, fog: .22, fogStart: 5.4, sweep: [-Math.PI / 2 - sw, -Math.PI / 2 + sw], tilt: [.74, .74], bounds: [[X0 - .15, Y0 - .30, 0], [S + .15, H, .62]] });
    // the page the points are pinned to
    const lit = ease(t / 1.2); for (let i = -12; i <= 12; i++) for (let m = -10; m < 10; m++) { const u = i * S / 4, a = m * S / 4, b = a + S / 4, f = (x, y) => .15 * lit * Math.exp(-(x * x * .16 + (y - .2) ** 2 * .22)); B.seg(u, a, 0, u, b, 0, f(u, a), f(u, b), .7); B.seg(a, u, 0, b, u, 0, f(a, u), f(b, u), .7); }
    const bit = Math.floor(t * 1.6) % 2, grown = i => (i < 2 && (j || k === 3) ? (j ? 1 : ease((T - i * .15) / .7)) : ease((T - i * .15) / .7));
    // each point carries the same bit: the shared one flips everywhere at once
    for (let i = 0; i < k; i++) { const v = grown(i), [x, y] = PT[i], h = .46 * v; if (v <= 0) continue; B.seg(x, y, 0, x, y, h, 1.5 * v, .25 * v, 1.4); B.dot([x, y, 0], 11 * v, 3.6); B.dot([x, y, 0], .5 * v, 11); for (let n = 0; n < 3; n++) { const R = .09 + n * .05, e = (n ? .35 : .8) * v; for (let a = 0; a < 40; a++) { const p = a * Math.PI / 20, z = p + Math.PI / 20; B.seg(x + R * Math.cos(p), y + R * Math.sin(p), 0, x + R * Math.cos(z), y + R * Math.sin(z), 0, e, e, .8); } } }
    const e2 = clamp((T - .8) / .6), edges = k === 2 ? [[0, 1]] : [[0, 1], [1, 2], [2, 0]]; edges.forEach(([a, b], i) => { const v = i === 0 && j ? 1 : clamp(e2 * edges.length - i), [p, r] = [PT[a], PT[b]]; if (v > 0) { B.seg(...p, .002, lerp(p[0], r[0], v), lerp(p[1], r[1], v), .002, 1.5, 1.5, 1.7); B.seg(...p, .46 * v, lerp(p[0], r[0], v), lerp(p[1], r[1], v), .46 * v, .26, .26, .8); } });
    // the ruler, and the measured way laid out along it
    const ru = ease((T - .4) / .9 + (j ? 1 : 0)), tick = [0, .5, 1, 1.5, 2]; B.seg(X0, Y0, 0, X0 + 2 * S * ru, Y0, 0, .8, .8, 1); for (let i = 0; i <= 20; i++) { const x = X0 + S * i / 10; if (i / 20 <= ru) B.seg(x, Y0, 0, x, Y0 - (i % 5 ? .06 : .13), 0, i % 5 ? .4 : .9, i % 5 ? .4 : .9, .9); }
    const want = price(k) * S, walk = clamp(M / (k === 2 ? .7 : 1.3)), drop = ease((M - (k === 2 ? .8 : 1.4)) / .9), N = 90, path = d => { let left = d; for (let i = 0; i < RUN.length - 1; i++) { const a = RUN[i], b = RUN[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (left <= l + 1e-9) return [lerp(a[0], b[0], left / l), lerp(a[1], b[1], left / l)]; left -= l; } return RUN.at(-1); };
    if (M > 0) for (let i = 0; i < N; i++) { const a = want * i / N, b = want * (i + 1) / N; if (i / N > walk) break; const p = path(a), r = path(b), f = V3.mix([...p, .012], [X0 + a, Y0, .012], drop), g = V3.mix([...r, .012], [X0 + b, Y0, .012], drop), up = .30 * Math.sin(Math.PI * drop); B.seg(f[0], f[1], f[2] + up, g[0], g[1], g[2] + up, 2.4, 2.4, 2.6, 1); }
    if (M > 0 && walk < 1) B.dot([...path(want * walk), .02], 16, 3.4, 1); if (drop > .98) B.dot([X0 + want, Y0, .01], 12, 3.6, 1);
    B.flush(); const tags = PT.slice(0, k).map(([x, y], i) => [B.project([x, y, .46]), grown(i)]), ticks = tick.map(v => [B.project([X0 + v * S, Y0 - .17, 0]), v]), far = edges.map(([a, b], i) => { const f = i === 0 ? .5 : i === 1 ? .70 : .30, m = [lerp(PT[a][0], PT[b][0], f), lerp(PT[a][1], PT[b][1], f)], o = i ? [m[0], m[1] - H / 3] : [0, -1], l = Math.hypot(...o); return [B.project([m[0] + o[0] / l * .30, m[1] + o[1] / l * .30, 0]), i === 0 && j ? 1 : clamp(e2 * edges.length - i)]; }); B.overlay();
    far.forEach(([p, v]) => B.text('1', { at: [p[0], p[1] + (P.tall ? 9 : 14)], size: P.tall ? 24 : 38, align: 'center', e: .8, show: v }));
    const s = P.tall ? 26 : 42; tags.forEach(([p, v]) => B.text('bit ' + bit, { at: [p[0], p[1] - s * .8], size: s * .95, align: 'center', e: 1.25, w: 1.2, show: v }));
    ticks.forEach(([p, v]) => { const hit = drop > .98 && Math.abs(v - price(k)) < 1e-9; B.text(v % 1 ? (v < 1 ? '1/2' : '3/2') : String(v), { at: [p[0], p[1] + s * .95], size: hit ? s * 1.3 : s * .8, align: 'center', e: hit ? 1.7 : .6, w: hit ? 1.3 : 1, ch: hit ? 1 : 0, show: clamp((ru - v / 2.4) * 4) }); });
    const [a, b] = SAYS[k], x = P.w / 2, y = P.tall ? top + 44 : 128; B.text(a, { at: [x, y], size: P.tall ? 32 : 56, track: .06, align: 'center', e: 1.3, w: 1.2, show: clamp((T - .1) / .6) }); B.text(b, { at: [x, y + (P.tall ? 36 : 56)], size: P.tall ? 25 : 38, align: 'center', e: .8, show: clamp(M / .7) });
  },
};
