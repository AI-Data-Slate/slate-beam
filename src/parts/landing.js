// Landing: zoom in on an L-function where it lands and it becomes a number times a power. "landing": "389.a1"
import { clamp, ease, lerp } from '../engine/math.js';
import { board, deck } from '../layout.js';

const HAVE = ['37.a1', '389.a1', '5077.a1'], FAR = .7, NEAR = .06, SUP = ['', '', '^2^', '^3^'];
export const readLanding = text => JSON.parse(text);
// L at any s, read off PARI's table (steps of 0.01) with a cubic through the four nearest values
export function valueAt(D, s) { const x = (s - D.from) / D.step, i = Math.min(D.L.length - 3, Math.max(1, Math.floor(x))), f = x - i, [a, b, c, d] = [D.L[i - 1], D.L[i], D.L[i + 1], D.L[i + 2]]; return b + f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))) / 2; }

export default {
  about: 'Zoom in where an L-function lands: it turns into a number times a power', measured: true, seconds: 11, options: [],
  starter: { title: 'UP CLOSE: A NUMBER TIMES A POWER', sub: 'the power says how flat it lands, the number how steep', source: 'L-function of 389.a1, rank 2. PARI', landing: '389.a1' },
  validate(q, err) { if (!HAVE.includes(q.landing)) err('landing', `must be one of ${HAVE.map(k => `"${k}"`).join(', ')}`); },
  load: (q, io) => ({ landing: io.asset('showpieces/landing.json').toString('utf8') }),
  steps: () => [{ name: 'curve', at: .5, for: 1.6 }, { name: 'zoom', at: 2.6, for: 3.4 }, { name: 'power', at: 6.2, for: .8 }, { name: 'number', at: 7.4, for: .8 }, { name: 'weak', at: 8.6, for: .6 }, { name: 'strong', at: 9.6, for: .6 }],
  draw(t, B, q, P, data) {
    const D = B.once('landing', data.landing, readLanding)[q.landing], r = D.rank, c = Number(D.leading), [t0, tz, tp, tn, tw, ts] = q.at, z = ease((t - tz) / 3.4), h = FAR * (NEAR / FAR) ** z, b = board(B, P, ease(t / q.seconds));
    // the window shrinks round s = 1 and its height shrinks with it, so number times power stays put and L moves onto it
    const s = P.min * 1.1, words = P.tall ? 5.4 * s : 0, x0 = P.tall ? 10 : b.W * .06, x1 = P.tall ? b.W - 10 : b.W * .60, low = s * 3 + (r % 2 ? 0 : 0), top = b.H - words - s, floor = r % 2 ? (low + top) / 2 : low, X = v => lerp(x0, x1, (v + 1) / 2), Z = v => floor + v * (top - floor) * .86, max = 1.16;
    deck(b, t, [-.5, 0, .5, 1].map(X), low); const lit = ease(t / 1.2);
    b.line(x0, floor, lerp(x0, x1, lit), floor, .8, .8, 1); for (const v of [-1, -.5, 0, .5, 1]) b.line(X(v), low, X(v), low + (top - low) * lit, v ? .10 : .30, v ? .10 : .30, .8);
    const say = v => (1 + v * h).toFixed(h < .25 ? 2 : 1), on = clamp((t - .3) / .8); [-1, 0, 1].forEach(v => b.text(v ? say(v) : '1', X(v), low - s * 1.55, { size: s, align: v < 0 && P.tall ? 'left' : v > 0 && P.tall ? 'right' : 'center', e: .8, show: on })); b.text('zero', X(-1) + s * .2, floor + s * .35, { size: s * .9, e: .5, show: on });
    // number times power, dashed amber; the L-function, a ribbon of green light
    const n = 160, draw = clamp((t - t0) / 1.6), pw = clamp((t - tz - .4) / 1); let prev = null, prevP = null;
    for (let i = 0; i <= n; i++) {
      const v = -1 + 2 * i / n, y = valueAt(D, 1 + v * h) / (c * h ** r), p = v ** r, A = Math.abs(y) <= max ? [X(v), Z(y)] : null, Q = Math.abs(p) <= max ? [X(v), Z(p)] : null;
      if (prev && A && i / n <= draw) { const hot = draw < 1 ? 1.6 * Math.exp(-(draw - i / n) * 26) : 0; b.line(...prev, ...A, 2.1 + hot, 2.1 + hot, 1.9); for (const d of [70, 140]) b.line(...prev, ...A, .20, .20, .8, 0, d); if (i % 8 === 0) b.line(...A, ...A, .4, .06, .7, 0, 0, 140); }
      if (prevP && Q && i % 4 < 2 && pw > 0) b.line(...prevP, ...Q, 1.5 * pw, 1.5 * pw, 1.5, 1, -4); prev = A; prevP = Q;
    }
    b.dot(X(0), floor, 10 * draw, 3.6); b.dot(X(0), floor, .5 * draw, 11);
    const T = (str, x, y, size, o) => b.text(str, x, y, { size, ...o }), F = P.tall ? 40 : P.w < 1800 ? 46 : 66, fx = P.tall ? b.W * .5 : b.W * .815, fy = P.tall ? b.H - 1.35 * s : b.H * .66, num = c.toFixed(4), A = [`${num}`, '× (s − 1)', SUP[r].replace(/\^/g, '')], w = [B.measure(A[0], F) + F * .32, B.measure(A[1], F) + F * .06, B.measure(A[2] || '', F * .7)], left = fx - (w[0] + w[1] + w[2]) / 2, f = clamp((t - tz - 1.6) / .9), ip = clamp((t - tp) / .6), iN = clamp((t - tn) / .6);
    T(A[0], left, fy, F, { e: 1.1 + .7 * iN, w: 1.15 + .15 * iN, ch: iN > .2 ? 1 : 0, show: f }); T(A[1], left + w[0], fy, F, { e: .85, w: 1.05, show: clamp(f * 1.4 - .3) }); if (A[2]) T(A[2], left + w[0] + w[1], fy + F * .42, F * .7, { e: 1.1 + .7 * ip, w: 1.15 + .2 * ip, ch: ip > .2 ? 1 : 0, show: clamp(f * 1.6 - .5) });
    const l = P.tall ? s * 1.05 : 34, gap = l * 1.42, y = P.tall ? fy - 2.0 * s : fy - F * 1.35, col = P.tall ? [b.W * .27, b.W * .77] : [fx, fx];
    [['the power: how flat', 'WEAK BSD', ip, clamp((t - tw) / .5)], ['the number: how steep', 'STRONG BSD', iN, clamp((t - ts) / .5)]].forEach(([a, k, v, u], i) => { const yy = P.tall ? y : y - i * gap * 2.9; T(k, col[i], yy, l * 1.08, { align: 'center', e: 1.25, w: 1.15, track: .08, show: u }); T(a, col[i], yy - gap * (P.tall ? .95 : 1), l * (P.tall ? .92 : 1), { align: 'center', e: .8, show: v }); });
  },
};
