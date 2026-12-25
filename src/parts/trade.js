// Trade: a right triangle with fraction sides becomes a fraction point on a curve, and back. "trade": 5
import { clamp, ease, lerp } from '../engine/math.js';
import { board } from '../layout.js';
import { SIDES } from './triangle.js';

const AREAS = [5, 6, 7], frac = s => { const [a, b = '1'] = s.split('/'); return [BigInt(a), BigInt(b)]; }, gcd = (a, b) => (b ? gcd(b, a % b) : a < 0n ? -a : a), low = ([a, b]) => { const g = gcd(a, b); return [a / g, b / g]; }, mul = (p, q) => low([p[0] * q[0], p[1] * q[1]]), add = (p, q) => low([p[0] * q[1] + q[0] * p[1], p[1] * q[1]]), div = (p, q) => mul(p, [q[1], q[0]]);
export const show = ([a, b]) => (b === 1n ? String(a) : `${a}/${b}`);
// legs u, v and long side w: x = n(w + u)/v, y = 2nx/v, in exact fractions
export function pointOf(n) { const [u, v, w] = SIDES[n].map(frac), N = [BigInt(n), 1n], x = div(mul(N, add(w, u)), v); return [x, div(mul(mul([2n, 1n], N), x), v)]; }
const num = ([a, b]) => Number(a) / Number(b);

export default {
  about: 'A right triangle with fraction sides traded for a fraction point on a curve, and back', measured: true, seconds: 10, options: [],
  starter: { title: 'A TRIANGLE BECOMES A POINT', sub: 'and any such point becomes a triangle again', source: 'exact fractions', trade: 5 },
  validate(q, err) { if (!AREAS.includes(q.trade)) err('trade', `must be one of ${AREAS.join(', ')}, the areas whose numbers fit on the page`); },
  steps: () => [{ name: 'triangle', at: .3, for: 1.3 }, { name: 'curve', at: 2, for: 1.4 }, { name: 'there', at: 3.8, for: 1.1 }, { name: 'back', at: 6.6, for: 1.1 }],
  draw(t, B, q, P) {
    const n = q.trade, [a, b, c] = SIDES[n].map(frac).map(num), [fx, fy] = pointOf(n), px = num(fx), py = num(fy), k = board(B, P, ease(t / q.seconds)), [tt, tc, go, ret] = q.at, wide = !P.tall, s = P.min * (wide ? 1.35 : 1.15);
    // left (or top): the triangle. right (or below): the curve y^2 = x^3 - n^2 x
    const box = wide ? [s * 3.2, s * 4.2, k.W * .40, k.H - s * 1.6] : [s * 3, k.H * .66, k.W - s * 3.2, k.H - s * .8], cv = wide ? [k.W * .53, s * 2.6, k.W - s * .5, k.H - s * .4] : [s * .4, s * 2.6, k.W - s * .4, k.H * .53];
    const z = Math.min((box[2] - box[0]) / b, (box[3] - box[1]) / a), W = b * z, H = a * z, ox = (box[0] + box[2] - W) / 2, oy = wide ? box[1] + (box[3] - box[1] - H) * .45 : box[1] + (box[3] - box[1] - H) / 2, T = [[ox, oy], [ox, oy + H], [ox + W, oy]], g = ease((t - tt) / 1.3), len = [H, Math.hypot(W, H), W]; let left = g * (len[0] + len[1] + len[2]);
    const lineOn = (A, C, v, e, wd, ch = 0) => { for (const d of [0, 60]) k.line(A[0], A[1], lerp(A[0], C[0], v), lerp(A[1], C[1], v), d ? .22 : e, d ? .22 : e, d ? .8 : wd, ch, d); };
    [[0, 1], [1, 2], [2, 0]].forEach(([i, j], m) => { if (left > 0) lineOn(T[i], T[j], Math.min(1, left / len[m]), 1.9, 1.7); left -= len[m]; }); const sq = Math.min(W, H) * .13, v0 = clamp((t - tt - .9) / .4); k.line(ox + sq, oy, ox + sq, oy + sq, .8 * v0); k.line(ox + sq, oy + sq, ox, oy + sq, .8 * v0);
    const on = i => clamp((t - tt - .5 - i * .25) / .5), fr = (str, x, y, o) => { const [u, w] = str.split('/'), size = s; if (!w) return k.text(u, x, y - size * .35, { size, align: 'center', ...o }); const h = Math.max(B.measure(u, size), B.measure(w, size)) / 2 + size * .14; k.text(u, x, y + size * .26, { size, align: 'center', ...o }); k.text(w, x, y - size * 1.0, { size, align: 'center', ...o }); if (o.show > .1) k.line(x - h, y, x + h * (2 * o.show - 1), y, .9, .9, 1); };
    fr(SIDES[n][0], ox - s * 1.0, oy + H / 2, { e: 1.15, show: on(0) }); fr(SIDES[n][1], ox + W / 2, oy - s * 1.35, { e: 1.15, show: on(1) }); fr(SIDES[n][2], ox + W * .56 + s * .9, oy + H * .44 + s * 1.5, { e: 1.15, show: on(2) }); k.text(`AREA ${n}`, ox + W * .30, oy + H * .32 - s * .35, { size: s * .92, align: 'center', track: .04, e: 1.3, w: 1.15, show: on(3) });
    const xm = px * 1.36, xl = -n * 1.12, yM = Math.sqrt(xm ** 3 - n * n * xm), X = v => lerp(cv[0], cv[2], (v - xl) / (xm - xl)), Y = v => (cv[1] + cv[3]) / 2 + v / yM * (cv[3] - cv[1]) / 2, f = v => Math.sqrt(Math.max(0, v ** 3 - n * n * v)), dr = ease((t - tc) / 1.4);
    k.line(cv[0], Y(0), lerp(cv[0], cv[2], dr), Y(0), .35, .35, .8); k.line(X(0), cv[1], X(0), lerp(cv[1], cv[3], dr), .35, .35, .8);
    const M = 90, piece = (A, Z, w) => { for (const sg of [1, -1]) for (let i = 0; i < M * dr; i++) { const e = u => A + (Z - A) * w(u), p = e(i / M), r = e((i + 1) / M); for (const d of [0, 60]) k.line(X(p), Y(sg * f(p)), X(r), Y(sg * f(r)), d ? .2 : 1.5, d ? .2 : 1.5, d ? .8 : 1.5, 0, d); } }; piece(-n, 0, u => (1 - Math.cos(Math.PI * u)) / 2); piece(n, xm, u => u * u);
    // light carries it over, and back
    const Q = [X(px), Y(py)], C = [ox + W / 3, oy + H / 3], arc = (A, Z, u) => { if (u <= 0 || u >= 1) return; const m = [(A[0] + Z[0]) / 2, Math.max(A[1], Z[1]) + (wide ? s * 3 : -s)], p = v => [0, 1].map(i => (1 - v) ** 2 * A[i] + 2 * v * (1 - v) * m[i] + v * v * Z[i]); for (let i = 0; i < 48; i++) { const v = i / 48, w = (i + 1) / 48, e = 2.4 * Math.exp(-((v - u) ** 2) * 150); if (e > .03) k.line(...p(v), ...p(w), e, e, 1.7, 1, -20); } k.dot(...p(u), 14, 3.6, 1, -20); };
    arc(C, Q, clamp((t - go) / 1.1)); arc(Q, C, clamp((t - ret) / 1.1)); const hit = clamp((t - go - 1) / .4), again = Math.exp(-Math.max(0, t - ret - 1.05) * 2.4) * (t > ret + 1.05 ? 1 : 0);
    if (hit > 0) { k.dot(...Q, 14 * hit, 4.4, 1); k.dot(...Q, .7 * hit, 12, 1); } if (again > .02) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) k.line(...T[i], ...T[j], 2.2 * again, 2.2 * again, 2.6, 1, -4);
    k.text(`y^2^ = x^3^ − ${n * n}x`, (cv[0] + cv[2]) / 2, s * .6, { size: s, align: 'center', e: .9, show: clamp((t - tc - .6) / .7) }); const pt = `(${show(fx)}, ${show(fy)})`; k.text(pt, Q[0] - s * .6, Math.min(Q[1] + s * .25, cv[3] - s), { size: s * 1.05, align: 'right', e: 1.5, w: 1.2, ch: 1, show: hit });
  },
};
