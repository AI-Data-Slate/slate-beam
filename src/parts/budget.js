// Budget: a grid of whole numbers loses rows at one prime after another, and one purse pays. "budget": {"rows": [[...]], "primes": [2, 3]}
import { clamp, ease, lerp } from '../engine/math.js';
import { sheet, wordsEnd } from '../layout.js';

const mod = (a, p) => ((a % p) + p) % p, inv = (a, p) => { for (let i = 1; i < p; i++) if (mod(a * i, p) === 1) return i; return 0; }, prime = p => p > 1 && !Array.from({ length: p }, (_, d) => d).some(d => d > 1 && d * d <= p && p % d === 0);
// the rows that can be built from the rows above them once only remainders mod p are kept
export function lostRows(A, p) { const base = [], lost = []; A.forEach((row, i) => { let v = row.map(x => mod(x, p)); for (const [c, b] of base) if (v[c]) { const f = v[c]; v = v.map((x, j) => mod(x - f * b[j], p)); } const c = v.findIndex(x => x); if (c < 0) lost.push(i); else { const k = inv(v[c], p); base.push([c, v.map(x => mod(x * k, p))]); } }); return lost; }
// exact determinant (Bareiss), and Hadamard's ceiling for it from the size of the rows
export function det(A) { const M = A.map(r => r.map(BigInt)), n = M.length; let s = 1n, last = 1n; for (let k = 0; k < n - 1; k++) { if (!M[k][k]) { const i = M.findIndex((r, i) => i > k && r[k]); if (i < 0) return 0n; [M[k], M[i]] = [M[i], M[k]]; s = -s; } for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) M[i][j] = (M[i][j] * M[k][k] - M[i][k] * M[k][j]) / last; last = M[k][k]; } return s * M[n - 1][n - 1]; }
export const ceiling = A => A.reduce((m, r) => m * Math.hypot(...r), 1);
const GRID = [[8, 8, 2, 4, 9], [8, 1, 2, 3, 9], [8, 2, 2, 2, 0], [2, 7, 5, 3, 9], [0, 9, 6, 7, 8]];

export default {
  about: 'A grid of whole numbers loses rows at each prime, paid from one purse set by the size of the numbers', measured: true, seconds: 14, options: ['block', 'purse'],
  starter: { title: 'EVERY PRIME DRAWS ON ONE PURSE', sub: 'bigger numbers fill it. each lost row empties it a little', source: 'ceiling: Hadamard’s bound. heights are logarithms', budget: { rows: GRID, primes: [2, 3, 5, 13] } },
  validate(q, err) {
    const o = q.budget, A = o?.rows, L = o?.primes; if (!Array.isArray(A) || A.length < 2 || A.length > 6 || A.some(r => !Array.isArray(r) || r.length !== A.length || r.some(v => !Number.isInteger(v) || v < 0 || v > 99))) return err('budget', '"rows" must be a square grid, 2 by 2 up to 6 by 6, of whole numbers from 0 to 99');
    if (!Array.isArray(L) || !L.length || L.length > 5 || L.some(p => !Number.isInteger(p) || p > 97 || !prime(p)) || new Set(L).size !== L.length) return err('budget', '"primes" must be one to five different primes, such as [2, 3, 5]');
    if (det(A) === 0n) return err('budget', 'the rows are not independent to begin with, so there is nothing to lose. Change one of them'); L.forEach(p => { if (!lostRows(A, p).length) err('budget', `no row is lost at ${p}. Leave it out`); });
    if (q.purse != null && q.purse !== 'last') err('purse', 'can only be "last": the purse arrives after the primes and pays for all of them at once'); if (q.block != null && !['grow', 'back'].includes(q.block)) err('block', 'must be "grow" (the grid gets a third side and the purse goes) or "back" (the purse returns for the block)');
  },
  steps: q => q.block ? [{ name: 'third side', at: .8, for: 1.6 }, { name: q.block === 'back' ? 'purse back' : 'purse gone', at: 3.4, for: 1.2 }] : [...q.budget.primes.map((p, i) => ({ name: `prime ${p}`, at: 2 + i * 2.7, for: 1.6 })), ...(q.purse === 'last' ? [{ name: 'purse', at: 2 + q.budget.primes.length * 2.7, for: 2.4 }] : [])],
  draw(t, B, q, P) {
    const { rows: A, primes: L } = q.budget, n = A.length, at = q.at, K = B.once('budget ' + JSON.stringify(q.budget), 1, () => ({ lost: L.map(p => lostRows(A, p)), full: Math.log(ceiling(A)) })), block = q.block, top = P.tall ? wordsEnd(B, P, q) + 8 : 80;
    const c = P.tall ? 62 : 108, g = n * c, pw = P.tall ? 116 : 250, gap = P.tall ? 88 : 250, w = g + gap + pw, head = P.tall ? 92 : 104, foot = P.tall ? 74 : 74, h = head + g + foot, S = sheet(B, { ...P, body: [P.body[0], top, P.body[2], P.body[3] - (P.tall ? 10 : 20)] }, t, q.seconds, { w, h, depth: block ? 1.15 : .22, sway: block ? .30 : .16 });
    const k = block ? L.length : at.findLastIndex(a => t >= a), late = q.purse === 'last' && !block ? at[L.length] : null, cur = !block && k >= 0 ? Math.min(k, L.length - 1) : -1, T = cur >= 0 ? t - at[cur] : 0, p = cur >= 0 ? L[cur] : 0, gone = new Map(); if (cur >= 0) K.lost[cur].forEach((r, i) => gone.set(r, clamp((T - .7 - i * .25) / .45)));
    const born = ease(t / 1.1), grow = block ? ease((t - at[0]) / 1.6) : 0, y0 = head, x1 = g + gap, H = g / K.full, s = P.tall ? 32 : 52, away = block === 'grow' ? ease((t - at[1]) / 1.2) : block === 'back' ? 1 - ease((t - at[1]) / 1.2) : 0;
    // the third side: more grids behind the first
    if (grow > 0) for (let j = n - 1; j >= 1; j--) { const d = 1.15 * j / (n - 1) * grow, e = .34 * grow * (1 - j / (n + 2)); for (let i = 0; i <= n; i++) { S.line(0, y0 + i * c, g, y0 + i * c, e, e, .8, 0, d); S.line(i * c, y0, i * c, y0 + g, e, e, .8, 0, d); } }
    if (grow > 0) for (let i = 0; i <= n; i++) for (let m = 0; m <= n; m++) if (!i || !m || i === n || m === n) { const a = S.at(i * c, y0 + m * c), b = S.at(i * c, y0 + m * c, 1.15 * grow); B.seg(...a, ...b, .45 * grow, .14 * grow, .8); }
    for (let i = 0; i <= n; i++) { const v = clamp(born * 1.6 - i / n * .6), e = i % n ? .34 : .9; S.line(0, y0 + i * c, g * v, y0 + i * c, e, e, i % n ? .8 : 1.3); S.line(i * c, y0, i * c, y0 + g * v, e, e, i % n ? .8 : 1.3); }
    // digits turn into remainders; a row that can be built from the others goes out
    const turn = cur >= 0 ? clamp(T / .5) : 0, show = clamp((t - .3) / .9);
    A.forEach((row, r) => { const z = gone.get(r) || 0, y = y0 + r * c + c * .5 + s * .36; row.forEach((v, i) => { const m = p ? mod(v, p) : v, was = cur > 0 ? mod(v, L[cur - 1]) : v, shown = turn > .5 ? m : was, flip = p && was !== m ? Math.abs(turn - .5) * 2 : 1; S.plain(String(shown), i * c + c / 2, y, s, { align: 'center', e: lerp(1.25, .22, z) * lerp(.25, 1, flip) * (block ? 1 - .93 * grow : 1), w: 1.15, show }); }); if (z > 0) S.line(-c * .12, y0 + r * c + c / 2, -c * .12 + (g + c * .24) * z, y0 + r * c + c / 2, .95, .95, 1.4, 1); });
    // the purse: its height is the size of the numbers, what is spent comes off it prime by prime
    const pe = (block ? 1 - .82 * away : late == null ? 1 : ease((t - late) / .7)) * born, bottom = y0 + g; if (away > .5) for (let i = 0; i < 22; i++) { const a = i / 22, b = (i + .5) / 22; S.line(x1, y0 + g * a, x1, y0 + g * b, .3, .3, 1); S.line(x1 + pw, y0 + g * a, x1 + pw, y0 + g * b, .3, .3, 1); } else S.card(x1, y0, x1 + pw, bottom, late == null ? born : ease((t - late) / .7), { e: 1.0 * pe, back: .25 * pe, d: .22, wd: 1.3 });
    let y = bottom; const spend = [];
    if (!block) L.forEach((pp, i) => K.lost[i].forEach((r, m) => spend.push([pp, i, r, m]))); else ['2', '3', '5', '7', '11', '…'].forEach((lab, i) => spend.push([lab, i, 0, 0]));
    spend.forEach(([pp, i, r, m], idx) => {
      const tall = block ? g * [.10, .13, .16, .14, .12, .12][idx] : Math.log(pp) * H, from = block ? (block === 'back' ? at[1] + .7 + idx * .22 : 1e9) : late == null ? at[i] + 1.0 + m * .25 : late + .8 + idx * .28, v = ease((t - from) / .55), y1 = y - tall, f = P.tall ? (block ? 24 : 22) : block ? 40 : 34, fly = clamp((t - from + .35) / .5);
      if (!block && fly > 0 && fly < 1) { const a = S.at(g + c * .12, y0 + r * c + c / 2), b = S.at(x1, y - tall / 2); for (let z = 0; z < 6; z++) { const u = clamp(fly - z * .05); B.dot([lerp(a[0], b[0], u), a[1] - .12 * Math.sin(Math.PI * u), lerp(a[2], b[2], u)], 9 * (1 - z / 6), 3, 1); } }
      if (v > 0) { const m2 = Math.max(3, Math.round(tall / 7)), named = tall > f * .9, hole = named ? B.measure(String(pp), f) / 2 + f * .4 : 0; for (let z = 0; z < m2; z++) { const yy = y - tall * z / m2, end = x1 + 5 + (pw - 10) * v, mid = x1 + pw / 2; if (hole && Math.abs(yy - (y + y1) / 2) < f * .62) { S.line(x1 + 5, yy, Math.min(end, mid - hole), yy, .22, .22, .8, 1); if (end > mid + hole) S.line(mid + hole, yy, end, yy, .22, .22, .8, 1); } else S.line(x1 + 5, yy, end, yy, .22, .22, .8, 1); } S.line(x1 + 2, y1, x1 + 2 + (pw - 4) * v, y1, 1.5, 1.5, 1.4, 1); if (named) S.plain(String(pp), x1 + pw / 2, (y + y1) / 2 + f * .34, f, { align: 'center', e: 1.5, w: 1.25, ch: 1, show: v }); } y = y1;
    });
    // words
    const f = P.tall ? 27 : 44, small = P.tall ? 24.5 : 36, lostNow = cur >= 0 ? K.lost[cur].length : 0, name = p === 2 ? 'ODD OR EVEN' : `REMAINDERS OF ${p}`;
    if (block) { S.text(grow > .5 ? 'A THIRD SIDE' : '', 0, head * .5, f, { e: 1.2, show: clamp((t - at[0] - .8) / .6) }); S.text(block === 'grow' ? 'no purse?' : 'ONE PURSE', x1 + pw / 2, head * .5, f, { align: 'center', e: 1.3, ch: 1, show: clamp((t - at[1] - .5) / .6) }); if (block === 'back') S.text(P.tall ? 'average take, all primes ≤ size' : 'average take, summed over every prime ≤ what the size pays', w / 2, h - small * .3, small, { align: 'center', e: 1, show: clamp((t - at[1] - 2) / .8) }); return; }
    S.text(cur < 0 ? `${n} ROWS` : name, 0, head * .5, f, { e: 1.2, show: cur < 0 ? show : clamp(T / .5) }); S.text('PURSE', x1 + pw / 2, head * .5, f, { align: 'center', e: 1.2, show: late == null ? show : clamp((t - late) / .5) });
    if (cur >= 0) S.text(`${lostNow} row${lostNow > 1 ? 's' : ''} lost`, 0, h - small * .3, small, { e: 1.3, ch: 1, show: clamp((T - .8) / .5) });
  },
};
