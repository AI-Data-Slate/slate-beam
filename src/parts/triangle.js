// Triangle: right triangles with fraction sides, and the areas that have none. "triangle": 5, or [5, 1, 157]
import { clamp, ease, lerp } from '../engine/math.js';
import { badNumber, frame, wordsEnd } from '../layout.js';

// two legs and the long side, as exact fractions. The tests check a^2 + b^2 = c^2 and ab/2 = area with whole-number arithmetic
export const SIDES = {
  5: ['3/2', '20/3', '41/6'], 6: ['3', '4', '5'], 7: ['24/5', '35/12', '337/60'], 34: ['17/6', '24', '145/6'], 41: ['123/20', '40/3', '881/60'],
  157: ['6803298487826435051217540/411340519227716149383203', '411340519227716149383203/21666555693714761309610', '224403517704336969924557513090674863160948472041/8912332268928859588025535178967163570016480830'],
};
export const NONE = { 1: 'proved by Fermat' };
const list = q => [].concat(q.triangle), val = s => { const [a, b = '1'] = s.split('/'); return Number(a) / Number(b); }, big = s => s.length > 12, DEEP = .62;

// a fraction set as people write it, the bar in the middle; x, y is the centre of the bar
export function fraction(B, s, x, y, size, o = {}) {
  const [a, b] = s.split('/'), g = { size, align: 'center', w: 1.05, ...o }; if (!b) return B.text(a, { ...g, at: [x, y + size * .36] });
  const w = Math.max(B.measure(a, size), B.measure(b, size)) / 2 + size * .16, show = o.show == null ? 1 : o.show; B.text(a, { ...g, at: [x, y - size * .30] }); B.text(b, { ...g, at: [x, y + size * 1.02] });
  if (show > .1) B.seg(x - w, y, 0, x - w + 2 * w * show, y, 0, (o.e || 1) * .9, (o.e || 1) * .9, 1.1, o.ch || 0);
}
// a slab of light: corners [x, z] in order, drawn on as g goes 0 to 1, bright in front and fading backwards
export function slab(B, C, g, { at = [0, 0, 0], deep = DEEP, e = 2, fade = 1, dash = false } = {}) {
  const n = C.length, len = C.map((c, i) => Math.hypot(C[(i + 1) % n][0] - c[0], C[(i + 1) % n][1] - c[1])), sum = len.reduce((a, b) => a + b, 0), W = (c, d) => [at[0] + c[0], at[1] + d, at[2] + c[1]];
  for (let j = 0; j <= 3; j++) {
    const d = deep * j / 3, b = j ? [0, .13, .08, .16][j] : e; let left = sum * g;
    for (let i = 0; i < n && left > 0; i++) { const k = Math.min(1, left / len[i]), p = C[i], q = C[(i + 1) % n], m = dash && !j ? 26 : 1; for (let s = 0; s < m; s++) { const a = s / m * k, z = (s + (dash && !j ? .55 : 1)) / m * k; B.seg(...W([lerp(p[0], q[0], a), lerp(p[1], q[1], a)], d), ...W([lerp(p[0], q[0], z), lerp(p[1], q[1], z)], d), b * fade, b * fade, j ? .75 : 1.7); } if (!j && k < 1) B.dot(W([lerp(p[0], q[0], k), lerp(p[1], q[1], k)], 0), 12 * fade, 2.8); left -= len[i]; }
  }
  C.forEach((c, i) => { const v = clamp(g * n - i); if (v > 0) B.seg(...W(c, 0), ...W(c, deep), .9 * v * fade, .02, .9); });
}
// legs up the left and along the bottom, scaled to fit a w by h box, middle at 0, 0
export function corners([a, b], w, h) { const s = Math.min(w / b, h / a), W = b * s, H = a * s; return [[-W / 2, -H / 2], [-W / 2, H / 2], [W / 2, -H / 2]]; }

export default {
  about: 'A right triangle with fraction sides and a whole-number area, or the news that there is none', measured: true, seconds: 9, options: ['bill'],
  starter: { title: 'FRACTION SIDES, WHOLE AREA', sub: 'which areas can a right triangle have?', source: 'checked in exact fractions', triangle: [5, 157] },
  validate(q, err) { if (q.bill != null && typeof q.bill !== 'boolean') err('bill', 'must be true or false. true labels the long digits like a phone bill'); const L = list(q), have = [...Object.keys(SIDES), ...Object.keys(NONE)].map(Number).sort((a, b) => a - b); if (!L.length || L.length > 4) return err('triangle', 'must be one area, or a list of up to four, such as [5, 1, 157]'); L.forEach((n, i) => { const m = badNumber(n); if (m) err('triangle', m); else if (!have.includes(n)) err('triangle', `no checked triangle for ${n} on file. There is one for ${have.join(', ')}`); else if (L.indexOf(n) !== i) err('triangle', `${n} is there twice`); }); },
  steps: q => { let at = .4; return list(q).flatMap(n => { const s = [{ name: String(n), at, for: n === 157 ? 1.2 : 1.4 }, { name: NONE[n] ? `${n} none` : `${n} sides`, at: at + (NONE[n] ? 1.5 : n === 157 ? 1.3 : .8), for: n === 157 ? 2.1 : 1.2 }]; at += n === 157 ? 6 : 3.4; return s; }); },
  draw(t, B, q, P) {
    const L = list(q), at = q.at, k = Math.max(0, L.findLastIndex((_, i) => t >= at[i * 2])), n = L[k], T = t - at[k * 2], N = t - at[k * 2 + 1], out = k + 1 < L.length ? 1 - clamp((t - at[k * 2 + 2] + .45) / .4) : 1, top = P.tall ? wordsEnd(B, P, q) + 20 : P.clean ? 60 : 70, S = SIDES[n], huge = S && S.some(big), u = clamp(t / q.seconds);
    const C = corners(S ? S.map(val) : [1.3, 1.9], huge ? 3.4 : 5.2, huge ? 2.7 : 2.5), az = -Math.PI / 2 + lerp(-.26, .20, ease(u)), el = lerp(.24, .12, ease(u)), split = huge && !P.tall ? .36 : 1;
    const body = huge ? (P.tall ? [P.body[0] + 90, top + 10, P.body[2] - 90, top + 290] : [P.body[0] + 40, top + 40, P.w * .36, P.body[3] - 60]) : [P.body[0] + (P.tall ? 44 : 120), top + (P.tall ? 60 : 60), P.body[2] - (P.tall ? 10 : 120), P.body[3] - (P.tall ? 80 : 140)];
    frame(B, { ...P, clean: true, body }, { at: [0, 0, 0], az, el, dist: 8, fov: 28, aperture: .003, fog: .30, fogStart: 7.4, sweep: [-Math.PI / 2 - .26, -Math.PI / 2 + .20], tilt: [.12, .24], bounds: [[C[0][0] - .1, 0, C[0][1] - .1], [C[2][0] + .1, DEEP, C[1][1] + .1]] });
    const g = ease(T / (huge ? 1.8 : 1.5)), H = C[1][1] - C[0][1], W = C[2][0] - C[0][0];
    if (S) {
      slab(B, C, g, { fade: out });
      // the area, shaded by a sweep of fine lines
      const pa = B.project([C[0][0], 0, C[0][1]]), pb = B.project([C[2][0], 0, C[2][1]]), unit = W / Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), ns = (P.tall ? 32 : 54) * 1.05, name = huge ? [0, 0] : [(B.measure(`AREA ${n}`, ns) / 2 + ns * .9) * unit, ns * .72 * unit], mx = lerp(C[0][0], C[2][0], .27), f = clamp((T - 1.1) / 1), rows = 20; for (let i = 1; i < rows * f; i++) { const z = C[0][1] + H * i / rows, x = C[2][0] - W * i / rows, near = Math.exp(-(rows * f - i) / 3) * (f < 1 ? 1 : 0); const e = (.055 + 1.1 * near) * out, [a, b] = Math.abs(z - lerp(C[0][1], C[1][1], .30)) < name[1] ? [mx - name[0], mx + name[0]] : [x, x]; B.seg(C[0][0], .02, z, Math.min(a, x), .02, z, e, e, .8); if (b < x) B.seg(b, .02, z, x, .02, z, e, e, .8); }
      const m = Math.min(H, W) * .13, v = clamp((T - .9) / .4); B.seg(C[0][0] + m, 0, C[0][1], C[0][0] + m, 0, C[0][1] + m, .9 * v * out, .9 * v * out, 1.1); B.seg(C[0][0] + m, 0, C[0][1] + m, C[0][0], 0, C[0][1] + m, .9 * v * out, .9 * v * out, 1.1);
    } else {
      // no such triangle: the long side sets off and never closes the corner
      const z = clamp(N / .6), dim = lerp(1, .42, z) * out, A = C[1], E = C[2], miss = [lerp(A[0], E[0], 1.04), lerp(A[1], E[1], .80)]; slab(B, C, Math.min(g, (W + H) / (W + H + Math.hypot(W, H))), { fade: 0 });
      for (let j = 0; j <= 3; j++) { const d = DEEP * j / 3, b = (j ? .12 : 1.8) * dim, h = ease(T / .8), l = ease((T - .3) / .8), c = ease((T - .8) / .8); B.seg(C[0][0], d, C[0][1], C[0][0], d, lerp(C[0][1], C[1][1], h), b, b, j ? .75 : 1.6); B.seg(C[0][0], d, C[0][1], lerp(C[0][0], C[2][0], l), d, C[0][1], b, b, j ? .75 : 1.6); if (c > 0) for (let s = 0; s < 22 * c; s++) { const p = s / 22, r = (s + .6) / 22; B.seg(lerp(A[0], miss[0], p), d, lerp(A[1], miss[1], p), lerp(A[0], miss[0], r), d, lerp(A[1], miss[1], r), b, b, j ? .75 : 1.5, 1); } }
    }
    B.flush(); const mid = (p, r) => B.project([(p[0] + r[0]) / 2, 0, (p[1] + r[1]) / 2]), Q = [mid(C[0], C[1]), mid(C[0], C[2]), mid(C[1], C[2])], inside = B.project([lerp(C[0][0], C[2][0], .27), 0, lerp(C[0][1], C[1][1], .30)]), under = B.project([0, 0, C[0][1]]); B.overlay();
    const s = P.tall ? 32 : 54, on = i => clamp((N - i * .55) / .5);
    if (S && !huge) {
      fraction(B, S[0], Q[0][0] - s * (S[0].includes('/') ? 1.05 : .8), Q[0][1], s, { show: on(0), e: 1.15 * out }); fraction(B, S[1], Q[1][0], Q[1][1] + s * 1.25, s, { show: on(1), e: 1.15 * out }); fraction(B, S[2], Q[2][0] + s * 1.15, Q[2][1] - s * 1.6, s, { show: on(2), e: 1.15 * out });
      B.text(`AREA ${n}`, { at: [inside[0], inside[1] + s * .3], size: s * 1.05, track: .06, align: 'center', e: 1.6 * out, w: 1.3, ch: 1, show: clamp((T - 1.5) / .5) });
    } else if (S) {
      // the bill: all the digits of all three sides, broken into as many lines as the page needs
      const x0 = P.tall ? 30 : P.w * .385, x1 = P.w - (P.tall ? 30 : 96), z = P.tall ? 20 : 33, y1 = P.tall ? 868 : P.body[3] - 60, room = x1 - x0, cut = d => { const per = Math.floor(room / (B.measure(d, z) / d.length)), m = Math.ceil(d.length / per), c = Math.ceil(d.length / m); return Array.from({ length: m }, (_, i) => d.slice(i * c, (i + 1) * c)); };
      const rows = []; S.forEach((f, i) => { const [a, b] = f.split('/').map(cut); rows.push([(q.bill ? ['SIDE', 'SIDE', 'LONG DISTANCE'] : ['SIDE', 'SIDE', 'LONG SIDE'])[i], 0, i]); a.forEach(l => rows.push([l, 1, i])); rows.push(['', 2, i]); b.forEach(l => rows.push([l, 1, i])); });
      const tallOf = r => (r[1] === 0 ? 1.75 : r[1] === 2 ? .52 : 1.32) * z, full = rows.reduce((h, r) => h + tallOf(r), 0); let y = P.tall ? Math.min(under[1] + 58, y1 - 6 - full) : (top + 40 + y1 - full) / 2, i = 0;
      for (const [str, kind, side] of rows) { const v = clamp((N - side * .6 - (i % 6) * .08) / .45); y += tallOf([str, kind]); if (kind === 2) { const w = Math.max(...S[side].split('/').map(d => Math.max(...cut(d).map(l => B.measure(l, z))))); if (v > 0) B.seg(x0, y + z * .08, 0, x0 + w * v, y + z * .08, 0, .8 * out, .8 * out, 1); } else B.text(str, { at: [x0, y], size: kind ? z : z * (P.tall ? 1 : .9), track: kind ? 0 : .10, e: (kind ? 1.05 : .55) * out, w: kind ? 1 : .9, show: v }); i++; }
      B.text(`${q.bill ? 'TOTAL ' : ''}AREA ${n}`, { at: [P.tall ? P.w - P.margin : under[0], P.tall ? top + 40 : under[1] + 92], size: s * .95, track: .06, align: P.tall ? 'right' : 'center', e: 1.6 * out, w: 1.3, ch: 1, show: clamp((T - 1.2) / .5) });
    } else {
      B.text(`AREA ${n}`, { at: [inside[0], inside[1] + s * .3], size: s * 1.05, track: .06, align: 'center', e: 1.1 * out, w: 1.2, show: clamp((T - .7) / .5) });
      B.text('NO SUCH TRIANGLE', { at: [P.w / 2, under[1] + s * 1.6], size: s * .98, track: .06, align: 'center', e: 1.6 * out, w: 1.3, ch: 1, show: clamp(N / .6) }); B.text(NONE[n], { at: [P.w / 2, under[1] + s * 2.75], size: Math.max(P.min, s * .62), align: 'center', e: .75 * out, w: 1, show: clamp((N - .5) / .5) });
    }
  },
};
