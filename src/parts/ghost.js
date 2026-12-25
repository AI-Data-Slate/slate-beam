// Ghost: an equation solved on every clock and in decimals, but never in fractions. "ghost": [2, 3, 5, 7, 11, 13]
import { TAU, clamp, ease } from '../engine/math.js';
import { badNumber, sheet, wordsEnd } from '../layout.js';
import { primesTo } from './hasse.js';

const f = (x, y, z) => 3 * x ** 3 + 4 * y ** 3 + 5 * z ** 3, Z = -Math.cbrt(7 / 5), cut = (v, n) => (Math.trunc(v * 10 ** n) / 10 ** n).toFixed(n); // cut, not rounded: an ellipsis promises the digits go on
// one solution on the clock with p hours, not all three zero; with no zero in it if there is one
export function solve(p) { let some = null; for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) for (let z = 0; z < p; z++) if ((x || y || z) && f(x, y, z) % p === 0) { if (x && y && z) return [x, y, z]; some ||= [x, y, z]; } return some; }

export default {
  about: 'An equation with an answer on every clock and in decimals, and none in fractions', measured: true, seconds: 13, options: [],
  starter: { title: 'SOLVED EVERYWHERE, EXCEPT IN FRACTIONS', sub: 'x, y and z not all zero', source: 'Ernst Selmer, 1951. an example from another curve', ghost: [2, 3, 5, 7, 11, 13] },
  validate(q, err) { const L = q.ghost; if (!Array.isArray(L) || L.length < 3 || L.length > 6) return err('ghost', 'must list three to six primes, such as [2, 3, 5, 7, 11, 13]'); L.forEach((p, i) => { const m = badNumber(p); if (m) err(`ghost[${i}]`, m); else if (!primesTo(31).includes(p)) err(`ghost[${i}]`, `${p} must be a prime from 2 to 31`); else if (i && p <= L[i - 1]) err(`ghost[${i}]`, 'must go up'); }); },
  steps: () => [{ name: 'equation', at: .3, for: 1 }, { name: 'clocks', at: 1.8, for: 3 }, { name: 'decimals', at: 5.6, for: .8 }, { name: 'fractions', at: 8, for: 1.6 }],
  draw(t, B, q, P) {
    const L = q.ghost, S = B.once('ghost ' + L.join(), 1, () => L.map(solve)), n = L.length, tall = P.tall, top = tall ? wordsEnd(B, P, q) + 4 : 70, cols = tall ? 3 : n, rows = Math.ceil(n / cols), R = tall ? 62 : 104, dx = tall ? 178 : 268, dy = tall ? 178 : 0, w = tall ? 540 : Math.max(1500, cols * dx), eq = tall ? 41 : 84, y1 = tall ? 152 : 268, y2 = y1 + (rows - 1) * dy + R + (tall ? 78 : 118), h = y2 + (tall ? 156 : 206), D = sheet(B, { ...P, body: [P.body[0], top, P.body[2], P.body[3] - (tall ? 0 : 24)] }, t, q.seconds, { w, h, depth: .22, sway: .15 }), [te, tc, td, tf] = q.at, small = tall ? 25 : 40;
    D.text('3x^3^ + 4y^3^ + 5z^3^ = 0', w / 2, tall ? 44 : 88, eq, { align: 'center', e: 1.35, w: 1.25, show: clamp((t - te) / 1) });
    // a dial per prime, a dot at the hours x, y and z, joined up
    L.forEach((p, i) => {
      const r = Math.floor(i / cols), inRow = r < rows - 1 ? cols : n - r * cols, cx = w / 2 + ((i % cols) - (inRow - 1) / 2) * dx, cy = y1 + r * dy, a = tc + i * .42, born = ease((t - a + .9) / .8), v = clamp((t - a) / .5); if (born <= 0) return;
      const at = (k, u) => [cx + R * u * Math.sin(TAU * k / p), cy - R * u * Math.cos(TAU * k / p)], N = 64; for (let j = 0; j < N * born; j++) { const c = [TAU * j / N, TAU * (j + 1) / N], g = u => c.flatMap(k => [cx + R * u * Math.sin(k), cy - R * u * Math.cos(k)]), [x0, z0, x1, z1] = g(1); D.line(x0, z0, x1, z1, .9, .9, 1.2); D.line(x0, z0, x1, z1, .16, .16, .8, 0, .22); } for (let k = 0; k < p; k++) D.line(...at(k, .92), ...at(k, 1.06), .9 * born, .9 * born, 1.2);
      if (v > 0) { const Q = S[i].map(k => at(k, .80)); for (let k = 0; k < 3; k++) { const A = Q[k], C = Q[(k + 1) % 3]; D.line(...A, A[0] + (C[0] - A[0]) * v, A[1] + (C[1] - A[1]) * v, 1.0, 1.0, 1.2); } Q.forEach(([x, y], k) => B.dot(D.at(x, y, -.01 - k * .004), 11 * v, 3.8)); }
      D.text(`${p} hours`, cx, cy + R + small * 1.35, small * .98, { align: 'center', e: .8, show: clamp((t - a + .5) / .5) });
    });
    const yes = (str, val, y, a, ch) => { const v = clamp((t - a) / .6), x0 = tall ? 0 : w * .30; D.text(str, x0 - (tall ? 0 : 30), y, small, { align: tall ? 'left' : 'right', e: .75, show: v }); D.text(val, tall ? 158 : x0, y, small * (tall ? 1 : 1.1), { e: 1.3, w: 1.15, ch, show: clamp((t - a - .3) / .8) }); };
    yes('decimals:', `x = 1, y = 1, z = ${cut(Z, tall ? 4 : 6)}…`.replace('-', '−'), y2, td, 0); yes('fractions:', 'none', y2 + small * (tall ? 1.9 : 1.75), tf, 1);
    // the ghost itself, flickering where the answer should be
    const g = clamp((t - tf - .5) / .9) * (.72 + .28 * Math.sin(t * 2.3) * Math.sin(t * 3.7)); if (g > 0) {
      const gx = tall ? 420 : w * .60, gy = y2 + (tall ? 72 : 96) + 5 * Math.sin(t * 1.3), r = tall ? 56 : 84, p = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * (1 - i / 28); p.push([gx + r * .56 * Math.cos(a), gy - r * .22 - r * .62 * Math.sin(a)]); } for (let i = 0; i <= 36; i++) { const u = i / 36; p.push([gx + r * .56 * (1 - 2 * u), gy + r * .72 + r * .12 * Math.sin(u * TAU * 2.5 + t * 2.4)]); } p.push(p[0]);
      for (let i = 0; i + 1 < p.length; i++) for (const d of [0, .12, .22]) D.line(...p[i], ...p[i + 1], (d ? .28 : 1.7) * g, (d ? .28 : 1.7) * g, d ? .9 : 1.6, 1, d); for (const s of [-1, 1]) D.line(gx + s * r * .2, gy - r * .34, gx + s * r * .2, gy - r * .14, 3 * g, 3 * g, 4, 1);
    }
  },
};
