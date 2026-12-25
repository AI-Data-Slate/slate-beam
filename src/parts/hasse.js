// Hasse: count a curve's points on every clock and the counts stay inside a narrow band. "hasse": "37.a1"
import { clamp, ease } from '../engine/math.js';
import { axes, badNumber, badText, board } from '../layout.js';

const CURVES = { '32.a3': [0, 0, 0, -1, 0], '37.a1': [0, 0, 1, -1, 0], '389.a1': [0, 1, 1, -2, 0], '5077.a1': [0, 0, 1, -7, 6] };
export const primesTo = n => Array.from({ length: n + 1 }, (_, i) => i).filter(p => p > 1 && !Array.from({ length: p }, (_, d) => d).some(d => d > 1 && d * d <= p && p % d === 0));
// every pair (x, y) tried, and one more point at infinity
export function countOn([a1, a2, a3, a4, a6], p) { const m = v => ((v % p) + p) % p; let n = 1; for (let x = 0; x < p; x++) { const r = m(m(m(x + a2) * x + a4) * x + a6); for (let y = 0; y < p; y++) if (m(y * y + a1 * x * y + a3 * y) === r) n++; } return n; }
export const limits = p => [p + 1 - 2 * Math.sqrt(p), p + 1 + 2 * Math.sqrt(p)];
const good = (id, p) => { const [N] = id.split('.'); return Number(N) % p !== 0; }, to = q => q.to || 53;

export default {
  about: 'The points counted on each clock, inside the narrow band Hasse proved', measured: true, seconds: 9, options: ['to', 'odd'],
  starter: { title: 'THE COUNTS CANNOT WANDER OFF', sub: 'each stays within 2√p of p + 1', source: 'Hasse, 1930s. every pair tried, plus one at infinity', hasse: '37.a1', odd: { p: 13, count: 30, name: 'the video tool: 30' } },
  validate(q, err) {
    if (!CURVES[q.hasse]) err('hasse', `must be one of ${Object.keys(CURVES).map(k => `"${k}"`).join(', ')}`);
    if (q.to != null && (!Number.isInteger(q.to) || q.to < 11 || q.to > 200)) err('to', 'must be a whole number from 11 to 200, the largest clock');
    if (q.odd != null) { const o = q.odd; if (!o || typeof o !== 'object') return err('odd', 'must look like {"p": 13, "count": 30, "name": "the video tool: 30"}'); const m = badNumber(o.p) || badNumber(o.count) || badText(o.name, 28); if (m) err('odd', m); else if (!primesTo(to(q)).includes(o.p)) err('odd', `${o.p} is not a prime clock on this chart`); else if (o.count > to(q) + 15 || o.count < 0) err('odd', `a count of ${o.count} is off this chart`); }
  },
  steps: q => [{ name: 'counts', at: .8, for: 3 }, { name: 'band', at: 3.2, for: 1.4 }, ...(q.odd ? [{ name: 'odd one out', at: 5.6, for: .8 }] : [])],
  draw(t, B, q, P) {
    const N = to(q), S = B.once('hasse ' + q.hasse + N, 1, () => primesTo(N).filter(p => good(q.hasse, p)).map(p => [p, countOn(CURVES[q.hasse], p)])), b = board(B, P, ease(t / q.seconds)), top = N + 1 + 2 * Math.sqrt(N);
    const A = axes(B, P, b, t, { x: { values: [0, N], name: 'hours on the clock, p' }, y: { values: [0, top], name: 'points counted' } }), [c, h, o] = q.at, run = clamp((t - c) / 3), band = ease((t - h) / 1.4);
    // the band: two edges and a wash of fine lines, opening out from p + 1
    const last = N * Math.min(1, .02 + band), n = 150; for (let i = 0; i < n; i++) { const a = N * i / n, z = N * (i + 1) / n; if (a > last || !band) break; const [l0, u0] = limits(a), [l1, u1] = limits(z), y = v => A.z(Math.max(0, v)); b.line(A.x(a), y(u0), A.x(z), y(u1), 1.1, 1.1, 1.2); if (l1 > 0) b.line(A.x(a), y(l0), A.x(z), y(l1), 1.1, 1.1, 1.2); if (i % 2) b.line(A.x(a), y(l0), A.x(a), y(u0), .12, .12, .7); }
    S.forEach(([p, k], i) => { const v = clamp((run * S.length - i) / 1.2); if (v <= 0) return; const hot = clamp(1 - (run * S.length - i) / 5) * (run < 1 ? 1 : 0); b.line(A.x(p), A.low, A.x(p), A.z(k) * v + A.low * (1 - v), .05, .34 + .5 * hot, .8); b.dot(A.x(p), A.z(k) * v + A.low * (1 - v), (8 + 12 * hot) * v, 3.4); });
    if (q.odd) { const { p, count, name } = q.odd, v = clamp((t - o) / .5), z = A.z(count), u = A.z(limits(p)[1]); if (v > 0) { const s = P.min * 1.25; b.dot(A.x(p), z, 12 * v, 4.4, 1); b.dot(A.x(p), z, .7 * v, 11, 1); const up = A.z(top * .80); b.line(A.x(p), z, A.x(p), z + (u - z) * v, 1.1 * v, .5 * v, 1.1, 1); b.line(A.x(p), z + s * .4, A.x(p), z + s * .4 + (up - z - s * .8) * v, .5 * v, .5 * v, .9, 1); b.text(name, A.x(p) - s * .4, up, { size: s, e: 1.4, w: 1.15, ch: 1, show: v }); } }
  },
};
