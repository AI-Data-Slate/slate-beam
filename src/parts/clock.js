// Clock: count the solutions of a curve on a dial with p hours, one dial per prime. "clock": "37.a1"
import { TAU, clamp, ease, lerp } from '../engine/math.js';
import { badNumber, frame, wordsEnd } from '../layout.js';

// a1 a2 a3 a4 a6 of y^2 + a1 x y + a3 y = x^3 + a2 x^2 + a4 x + a6, and the primes where the curve breaks
const CURVES = { '37.a1': [[0, 0, 1, -1, 0], [37], 'y^2^ + y = x^3^ − x'], '32.a3': [[0, 0, 0, -1, 0], [2], 'y^2^ = x^3^ − x'] };
const prime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1; };
export function solutions(curve, p) { const [a1, a2, a3, a4, a6] = CURVES[curve][0], S = []; for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) if ((y * y + a1 * x * y + a3 * y - x * x * x - a2 * x * x - a4 * x - a6) % p === 0) S.push([x, y]); return S; }
const primesOf = q => q.primes || [5, 7, 11, 13, 17, 19], DZ = .78, sweepFor = i => [2.4, 1.5][i] || .9;

export default {
  about: 'Solutions of an elliptic curve counted on a clock with p hours, prime after prime', measured: true, seconds: 14, options: ['primes', 'divide'],
  starter: { title: 'COUNT ON A CLOCK', sub: 'same curve, keeping only remainders', source: 'curve 37.a1, every pair tried, plus one at infinity', clock: '37.a1', primes: [5, 7, 11, 13, 17, 19] },
  validate(q, err) {
    if (q.divide != null && typeof q.divide !== 'boolean') err('divide', 'must be true or false. false leaves out the last step'); if (!Object.hasOwn(CURVES, q.clock)) return err('clock', `must be one of: ${Object.keys(CURVES).join(', ')}`);
    if (q.primes == null) return; if (!Array.isArray(q.primes) || q.primes.length < 1 || q.primes.length > 7) return err('primes', 'must be a list of one to seven primes, such as [5, 7, 11]');
    q.primes.forEach((p, i) => { const m = badNumber(p); if (m) err(`primes[${i}]`, m); else if (!prime(p) || p > 31) err(`primes[${i}]`, `${p} must be a prime from 2 to 31, or the dial gets too fine to see`); else if (CURVES[q.clock][1].includes(p)) err(`primes[${i}]`, `${p} is a bad prime of this curve: it does not stay an elliptic curve there. Leave it out`); else if (i && p <= q.primes[i - 1]) err(`primes[${i}]`, 'must go up'); });
  },
  steps(q) { let at = 1.2; const S = primesOf(q).map((p, i) => { const s = { name: String(p), at, for: sweepFor(i) + .5 }; at += [5, 2.4][i] || 1.05; return s; }); return q.divide === false ? S : [...S, { name: 'divide', at: at + .3, for: 1.2 }]; },
  draw(t, B, q, P) {
    const list = primesOf(q), n = list.length, last = q.divide === false ? 1e9 : q.at[list.length], D = B.once('clock ' + q.clock, list.join(), () => list.map(p => ({ p, S: solutions(q.clock, p) }))), at = q.at, K = at.slice(1, n).reduce((s, a) => s + ease((t - a + .45) / .8), 0);
    const top = P.tall ? wordsEnd(B, P, q) + 46 : P.clean ? 100 : 150, low = -DZ * K, az = -1.5708 + .20 * Math.sin(t * .20 - .6), el = lerp(.82, .34, ease(K / Math.min(2.2, Math.max(1, n - 1)))), room = P.tall ? .92 : 1.4;
    frame(B, { ...P, clean: true, body: [P.body[0], top + (P.tall ? 14 : 24), P.body[2], P.body[3] - (P.tall ? 62 : 84) * (1 - clamp(K))] }, { at: [0, 0, 0], az, el, dist: 7, fov: 30, aperture: .0026, fog: .16, fogStart: 8, sweep: [-1.7708, -1.3708], bounds: [[-1.06 - clamp(K) * (P.tall ? .10 : .4), -1.04, low], [1.06 + clamp(K) * room, 1.04, .46]] });
    const right = [], hours = [];
    D.forEach(({ p, S }, i) => {
      const born = ease((t - at[i] + (i ? .45 : 1.0)) / .8); if (born <= 0) return;
      const above = at.slice(i + 1, n).reduce((s, a) => s + ease((t - a + .45) / .8), 0), z = -DZ * above + (1 - born) * .9, near = clamp(1 - above), dim = lerp(.46, 1, near), T = t - at[i], f = clamp(T / sweepFor(i)), now = f * p;
      const pos = (x, y, h = 0) => { const a = TAU / 4 - TAU * x / p, r = .24 + .70 * (y + .5) / p; return [r * Math.cos(a), r * Math.sin(a), z + h]; }, rim = (a, r) => [r * Math.cos(TAU / 4 - a), r * Math.sin(TAU / 4 - a), z];
      const N = 120, e0 = dim * born, grid = lerp(.45, 1, near); for (let j = 0; j < N; j++) { const a = TAU * j / N, b = TAU * (j + 1) / N; B.seg(...rim(a, 1), ...rim(b, 1), 1.15 * e0, 1.15 * e0, 1.3); B.seg(...rim(a, .20), ...rim(b, .20), .3 * e0, .3 * e0, .8); for (let y = 0; y < p; y++) { const r = .24 + .70 * (y + .5) / p; B.seg(...rim(a, r), ...rim(b, r), .55 / Math.max(5, p) * e0 * grid, .55 / Math.max(5, p) * e0 * grid, .7); } }
      for (let x = 0; x < p; x++) { const a = TAU * x / p; B.seg(...rim(a, .20), ...rim(a, 1), .9 / Math.max(5, p) * e0 * grid, .9 / Math.max(5, p) * e0 * grid, .75); B.seg(...rim(a, .97), ...rim(a, 1.04), 1.1 * e0, 1.1 * e0, 1.2); if (p <= 13) for (let y = 0; y < p; y++) B.dot(pos(x, y), .55 * e0, 1.5); }
      // the hand goes round once, as a radar beam does, and tries every ring at every hour
      if (T > 0 && f < 1) for (let j = 0; j < 26; j++) { const a = TAU * (f - j * .0065); if (a < 0) break; const e = 2.3 * Math.exp(-j * .20); B.seg(...rim(a, .20), ...rim(a, 1), e, e, j ? 1 : 1.5); }
      for (const [x, y] of S) { const w = clamp((now - x) / (.06 * p)); if (T <= 0 || w <= 0) continue; const flash = clamp(1 - (now - x) / (.30 * p)), h = .11 * ease(w); B.seg(...pos(x, y), ...pos(x, y, h), .4 * dim, 1.3 * dim, 1); B.dot(pos(x, y, h), (p < 11 ? 6 : 4) * dim + 9 * flash, p < 11 ? 3.4 : 2.6); }
      // amber: the one solution no dial can hold
      const inf = ease((T - sweepFor(i)) / .5); if (inf > 0) { B.seg(0, 0, z, 0, 0, z + .34 * inf, .15 * dim, .9 * dim, .9, 1); B.dot([0, 0, z + .34 * inf], 7 * dim, 3.4, 1); }
      right.push({ p, i, N: S.length + 1, c: [B.project(rim(TAU / 4, 1.04)), B.project([1.04, 0, z])].sort((a, b) => b[0] - a[0])[0], show: clamp((T - sweepFor(i) - .1) / .5), inf, side: clamp(K * 1.6 - .3) });
      if (p <= 7 && near > 0 && !i) for (let x = 0; x < p; x++) hours.push([B.project(rim(TAU * x / p, 1.17)), String(x), near * born]);
    });
    B.flush(); B.overlay(); const s = P.tall ? 23 : 34, div = clamp((t - last) / .7);
    for (const [c, str, e] of hours) if (e > .02) B.text(str, { at: [c[0], c[1] + s * .32], size: P.tall ? 24 : 34, align: 'center', e: .75 * e, w: 1, show: e < .5 ? .5 : 1 });
    for (const { p, i, N, c, show, side } of right) {
      const x = c[0] + (P.tall ? 14 : 30), y = c[1] + s * .32;
      if (!i && side < .5) { const m = P.w / 2, v = P.body[3] - (P.tall ? 22 : 14); B.text(`${N - 1} on the dial + 1 at infinity = ${N}`, { at: [m, v], size: P.tall ? 26 : 42, align: 'center', e: 1.1, w: 1.05, show: show * (side > 0 ? .5 : 1) }); if (show <= 0) B.text(`a clock with ${p} hours`, { at: [m, v], size: P.tall ? 26 : 42, align: 'center', e: .8, w: 1, show: clamp((t - at[0] + .6) / .8) }); }
      else if (side >= .5 || i) { const v = i ? show : 1; if (div <= 0) B.text(`${p} hours: ${N}`, { at: [x, y], size: s, e: 1, w: 1, show: v }); else B.text(`${N} ÷ ${p} ${N * 100 % p ? '≈' : '='} ${(N / p).toFixed(2)}`, { at: [x, y], size: s, e: 1.15, w: 1, show: clamp(div * 1.6 - i * .1) }); }
    }
    // multiplied together: a sign between each pair of rows
    const by = clamp((t - last - 1.7) / .6); if (by > 0) for (let i = 1; i < right.length; i++) { const a = right[i - 1].c, b = right[i].c; B.text('×', { at: [(a[0] + b[0]) / 2 + (P.tall ? 14 : 30), (a[1] + b[1]) / 2 + s * .32], size: s, e: 1.3, w: 1.1, ch: 1, show: by }); }
    B.text(CURVES[q.clock][2], { at: [P.tall ? P.margin : 96, top], size: P.tall ? 30 : 52, e: .95, w: 1, show: clamp((t - .4) / 1) });
  },
};
