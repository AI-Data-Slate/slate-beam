// Directions: rank as something you can see. A few points, a line of them, a sheet, a volume. "directions": "0-3"
import { V3, clamp, ease, lerp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

const SAYS = ['a few points, then no more', 'one direction, without end', 'two directions', 'three directions'], STEP = .47, REACH = [0, 3.4, 1.95, 1.62];
// the three axes as seen: up to the right, up to the left, straight up. No two can hide behind each other
const AXES = [[.7071, .5774, .4082], [-.7071, .5774, .4082], [0, -.5774, .8165]];
// true shape of the points: lengths and angles from each curve's height pairing (its Cholesky factor), sized to fit
const span = q => { const [a, b = a] = String(q.directions).split('-').map(Number); return [a, b]; };
function basis(G, n) { const L = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = G[i][j]; for (let m = 0; m < j; m++) s -= L[i][m] * L[j][m]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; } const u = STEP / Math.sqrt(G[0][0]); return L.map(v => v.map(x => x * u)); }

export default {
  about: 'Rank as directions: a few points, then a line, a sheet and a volume of them', measured: true, seconds: 13, options: [],
  starter: { title: 'RANK COUNTS THE DIRECTIONS', sub: 'the ways the points run on forever', source: 'four curves, computed with PARI', directions: '0-3' },
  validate(q, err) { const m = /^([0-3])(?:-([0-3]))?$/.exec(q.directions); if (!m || (m[2] && m[2] < m[1])) err('directions', 'must be a rank from 0 to 3, or a run of them such as "0-3" or "1-2"'); },
  load: (q, io) => ({ rank: io.asset('showpieces/rank.bin').toString('base64') }),
  steps: q => { const [a, b] = span(q); return [0, 1, 2, 3].slice(a, b + 1).map(r => ({ name: 'rank ' + r, at: [.2, 2.6, 6, 9][r] - [.2, 2.6, 6, 9][a] + .2, for: 2.4 })); },
  draw(t, B, q, P, data) {
    const G = B.once('rank', data.rank, unpack).meta.heights, H = B.once('directions', data.rank, () => [1, 2, 3].map(n => basis(G[n], n))), from = span(q)[0], at = [...Array(from).fill(-9), ...q.at], k = at.findLastIndex(a => t >= a), r = k < from ? -1 : k;
    const top = P.tall ? wordsEnd(B, P, q) + 62 : P.clean ? 120 : 160, az = -1.5708 + .20 * Math.sin((t - q.seconds * .45) * .22);
    frame(B, { ...P, clean: true, body: [P.body[0], top + (P.tall ? 50 : 70), P.body[2], P.body[3]] }, { at: [0, 0, 0], az, el: .10, dist: 7, fov: 30, aperture: .0036, fog: .42, fogStart: 6.2, sweep: [-1.77, -1.37], bounds: [[-1.12, -.4, -1.30], [1.12, .4, 1.30]] });
    const tilt = v => [0, 1, 2].map(j => v[0] * AXES[0][j] + v[1] * AXES[1][j] + v[2] * AXES[2][j]);
    if (r >= 0) {
      const g = ease((t - at[r]) / 2.2), mix = ease((t - at[r]) / .7), prev = r > 1 ? H[r - 2] : null, L = r ? H[r - 1].map((v, i) => (prev && i < r - 1 ? V3.mix(prev[i], v, mix) : v)) : null;
      // rank 0: four points and nothing else. They close up into the first point of the next lattice
      const four = r === 0 ? clamp((t - at[0]) / .5) : 1 - clamp((t - at[1]) / .5), o = .62 * (r ? four : 1);
      if (r < 2 && four > 0) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const v = r ? four : clamp((t - at[0] - i * .16) / .3); B.dot(tilt([a * o, b * o, 0]), 13 * v, 5); });
      if (r > 0) {
        const n = 7, lim = lerp(r > 1 ? REACH[r - 1] : 0, REACH[r], g), add = r > 1 ? g * n : n, pt = c => { const v = [0, 0, 0]; c.forEach((m, i) => { if (m) for (let j = 0; j < 3; j++) v[j] += m * L[i][j]; }); return v; }, own = c => clamp(add - Math.abs(c[r - 1]) + (c[r - 1] ? 0 : 1));
        const R = r > 1 ? n : 0, Q = r > 2 ? n : 0;
        for (let a = -n; a <= n; a++) for (let b = -R; b <= R; b++) for (let c = -Q; c <= Q; c++) {
          const k = [a, b, c], v = pt(k), l = V3.len(v), w = r > 1 ? own(k) : 1; if (l > lim || w <= 0) continue; const edge = clamp((lim - l) / .30), fade = clamp(1.15 - l / REACH[r], .10, 1) * Math.min(w, edge); if (fade <= 0) continue; const x = tilt(v), centre = !a && !b && !c;
          B.dot(x, (centre ? 11 : r === 3 ? 4.6 : 6) * fade + (r === 1 && edge < 1 ? 8 : 0), centre ? 4 : r === 3 ? 2.5 : 3.2);
          for (let i = 0; i < r; i++) { const m = k.slice(); m[i]++; const z = pt(m); if (V3.len(z) <= lim && (r < 2 || own(m) > 0)) { const e = (r === 1 ? .8 : r === 2 ? .40 : .17) * fade * (r > 1 ? Math.min(1, own(m)) : 1); B.seg(...x, ...tilt(z), e, e, .85); } }
        }
        // amber: the independent directions themselves
        for (let i = 0; i < r; i++) { const f = i === r - 1 ? ease((t - at[r]) / .9) : 1; if (f <= 0) continue; const v = V3.mul(L[i], 2 * f), l = V3.len(v), d = V3.norm(v), e = tilt(v), side = V3.norm(V3.cross(d, [.2, 1, .1])); B.seg(0, 0, 0, ...e, 1.9, 1.9, 2.1, 1); for (const s of [-1, 1]) B.seg(...e, ...tilt(V3.sub(v, V3.add(V3.mul(d, Math.min(.16, l)), V3.mul(side, s * .075 * f)))), 1.9, 1.9, 1.9, 1); }
      }
    }
    B.flush(); B.overlay();
    if (r >= 0) { const v = clamp((t - at[r]) / .55), x = P.w / 2; B.text('RANK ' + r, { at: [x, top], size: P.tall ? 46 : 76, track: .08, align: 'center', e: 1.3, w: 1.25, show: v }); B.text(SAYS[r], { at: [x, top + (P.tall ? 36 : 56)], size: P.tall ? 24 : 36, align: 'center', e: .7, w: .95, show: clamp((t - at[r] - .25) / .7) }); }
  },
};
