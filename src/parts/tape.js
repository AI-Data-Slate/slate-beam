// Tape: five-hole punched paper tape running through space, with real numbers on it. "tape": [8, 9, 17, 16]
import { TAU, V3, clamp, ease, lerp } from '../engine/math.js';
import { frame, wordsEnd } from '../layout.js';

const PITCH = .115, HALF = .36, SPEED = 1.15, SPAN = 9.2;
// the way the tape hangs: down out of the dark, a loop toward the viewer, and away below. s runs along it, 0 to 1
const way = (s, P) => { const a = s * TAU * 1.12 - .5, w = P.tall ? .78 : 1.9; return P.tall ? [w * Math.sin(a) * (.65 + .35 * s), 1.5 - 2.5 * Math.sin(s * Math.PI) ** 2, 2.35 - 4.7 * s] : [-3.4 + 6.8 * s, 1.2 - 2.1 * Math.sin(s * Math.PI) ** 2, .95 * Math.sin(a)]; };
// each number takes two rows of five holes, high half first, then a blank row
export const rowsOf = list => list.flatMap(n => [n >> 5, n & 31, 0]);

export default {
  about: 'Punched paper tape running through space, with your numbers on it in binary', measured: true, seconds: 5, options: [],
  starter: { title: 'WHAT WENT THROUGH THE MACHINE', sub: 'five holes to a row, two rows to a number', source: 'point counts of curve 37.a1, in binary', tape: [5, 7, 8, 9, 17, 16, 18, 20, 22, 24, 36] },
  validate(q, err) { if (!Array.isArray(q.tape) || !q.tape.length || q.tape.length > 60) return err('tape', 'must be a list of one to sixty whole numbers'); q.tape.forEach((n, i) => { if (!Number.isInteger(n) || n < 0 || n > 1023) err(`tape[${i}]`, `${JSON.stringify(n)} must be a whole number from 0 to 1023, which is what ten holes can hold`); }); },
  steps: () => [{ name: 'tape', at: 0, for: 2 }],
  draw(t, B, q, P) {
    const rows = rowsOf(q.tape), top = P.tall ? wordsEnd(B, P, q) + 14 : P.clean ? 70 : 90, on = ease((t - q.at[0]) / 1.5), n = Math.floor(SPAN / PITCH), run = Math.max(0, t - q.at[0]) * SPEED / PITCH, first = Math.floor(run), part = run - first, az = -1.5708 + lerp(.34, -.10, ease(t / q.seconds));
    frame(B, { ...P, clean: true, body: [P.body[0], top, P.body[2], P.body[3]] }, { at: [0, 0, 0], az, el: .16, dist: 8, fov: 34, aperture: .0075, focus: 6.6, fog: .30, fogStart: 6.8, sweep: [-1.68, -1.23], bounds: P.tall ? [[-1.15, -.6, -2.2], [1.15, .6, 2.2]] : [[-3.1, -.6, -1.25], [3.1, .6, 1.25]] });
    const path = B.once('tape way ' + P.tall, 'way', () => { const p = Array.from({ length: 401 }, (_, i) => way(i / 400, P)), L = [0]; for (let i = 1; i <= 400; i++) L.push(L[i - 1] + V3.len(V3.sub(p[i], p[i - 1]))); const D = p.map((_, i) => V3.norm(V3.sub(p[Math.min(400, i + 1)], p[Math.max(0, i - 1)]))), A = [V3.norm(V3.cross(D[0], [0, -1, 0]))]; for (let i = 1; i <= 400; i++) A.push(V3.norm(V3.sub(A[i - 1], V3.mul(D[i], V3.dot(A[i - 1], D[i]))))); return { p, L, D, A }; }) // the width is carried along the tape, so it bends but never pinches
     , all = path.L[400];
    const at = f => { const d = clamp(f) * all; let i = 1; while (i < 400 && path.L[i] < d) i++; const k = (d - path.L[i - 1]) / Math.max(1e-6, path.L[i] - path.L[i - 1]), c = V3.mix(path.p[i - 1], path.p[i], k), dir = V3.norm(V3.mix(path.D[i - 1], path.D[i], k)), across = V3.norm(V3.mix(path.A[i - 1], path.A[i], k)); return { c, dir, across }; };
    const spot = (o, u, v = 0) => [0, 1, 2].map(j => o.c[j] + o.across[j] * u + o.dir[j] * v), hole = (o, u, r, e, w) => { for (let j = 0; j < 14; j++) { const a = TAU * j / 14, b = TAU * (j + 1) / 14; B.seg(...spot(o, u + r * Math.cos(a), r * Math.sin(a)), ...spot(o, u + r * Math.cos(b), r * Math.sin(b)), e, e, w); } };
    let last = null; const total = Math.floor(all / PITCH);
    for (let k = 0; k <= total; k++) {
      const f = (k + part) * PITCH / all, seen = clamp((on * 1.2 - f) * 8); if (f > 1 || seen <= 0) { last = null; continue; } const o = at(f), ends = clamp(Math.min(f, 1 - f) * 9) * seen, near = Math.sin(f * Math.PI), bits = rows[(((first - k) % rows.length) + rows.length) % rows.length];
      if (last) for (const u of [-HALF, HALF]) B.seg(...spot(last, u), ...spot(o, u), 1.15 * ends, 1.15 * ends, 1.25);
      if (k % 2 === 0) B.seg(...spot(o, -HALF), ...spot(o, HALF), .06 * ends, .06 * ends, .7);
      hole(o, .045, .013, .55 * ends, .7); // the feed hole that every row has
      for (let b = 0; b < 5; b++) { const u = -HALF + .09 + b * .135 + (b > 2 ? .03 : 0); if (bits >> (4 - b) & 1) { hole(o, u, .040, (1.2 + near) * ends, 1); B.dot(spot(o, u), (1 + 2.6 * near) * ends, 2.6); } }
      last = o;
    }
    B.flush();
  },
};
