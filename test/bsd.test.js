// The parts that explain what the Birch and Swinnerton-Dyer proof says and does: is what they show true?
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PARTS, SceneError, compile } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, ROOT, load, subset } from '../src/host/page.js';
import { NONE, SIDES } from '../src/parts/triangle.js';
import { pointOf } from '../src/parts/trade.js';
import { onShell } from '../src/parts/eggs.js';
import { countOn, limits, primesTo } from '../src/parts/hasse.js';
import { valueAt } from '../src/parts/landing.js';
import { CURVES } from '../src/parts/strong.js';
import { ceiling, det, lostRows } from '../src/parts/budget.js';
import { price } from '../src/parts/share.js';
import { solve } from '../src/parts/ghost.js';
import { land, multiples } from '../src/parts/footprints.js';

const why = q => { try { compile(q); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const frac = s => { const [a, b = '1'] = s.split('/'); return [BigInt(a), BigInt(b)]; }, GRID = PARTS.budget.starter.budget;

test('triangle: every triangle on file is right-angled and has its area, in exact fractions', () => {
  for (const [n, sides] of Object.entries(SIDES)) { const [[a, b], [c, d], [e, f]] = sides.map(frac); expect((a * d * f) ** 2n + (c * b * f) ** 2n).toBe((e * b * d) ** 2n); expect(a * c).toBe(2n * BigInt(n) * b * d); }
  expect(NONE[1]).toContain('Fermat'); expect(why({ source: 's', triangle: 3 })).toContain('no checked triangle for 3'); expect(why({ source: 's', triangle: 157, bill: 'yes' })).toContain('true or false');
});

test('trade: the point lies on the curve, exactly', () => {
  for (const n of [5, 6, 7]) { const [[a, b], [c, d]] = pointOf(n), N = BigInt(n); expect(c * c * b ** 3n).toBe((a ** 3n - N * N * a * b * b) * d * d); } expect(pointOf(5)).toEqual([[25n, 4n], [75n, 8n]]);
});

test('eggs: Tunnell’s counts, and even or square areas are refused', () => {
  const c = n => [8, 32].map(k => onShell(n, k).length); expect([1, 3, 5, 7, 11, 41, 157].map(c)).toEqual([[2, 2], [4, 4], [0, 0], [0, 0], [12, 4], [32, 16], [0, 0]]);
  for (const n of Object.keys(SIDES).map(Number).filter(n => n % 2)) { const [a, b] = c(n); expect(a).toBe(2 * b); } // every triangle on file passes the test
  expect(why({ source: 's', eggs: 34 })).toContain('even'); expect(why({ source: 's', eggs: 45 })).toContain('divided by 3²'); expect(why({ source: 's', eggs: [5, 5] })).toContain('twice');
});

test('hasse: every count is inside the band, and the odd one out is not', () => {
  for (const id of ['32.a3', '37.a1', '389.a1', '5077.a1']) for (const p of primesTo(61)) { if (Number(id.split('.')[0]) % p === 0) continue; const n = countOn({ '32.a3': [0, 0, 0, -1, 0], '37.a1': [0, 0, 1, -1, 0], '389.a1': [0, 1, 1, -2, 0], '5077.a1': [0, 0, 1, -7, 6] }[id], p), [a, b] = limits(p); expect(n).toBeGreaterThanOrEqual(a); expect(n).toBeLessThanOrEqual(b); }
  expect([5, 7, 11, 13].map(p => countOn([0, 0, 1, -1, 0], p))).toEqual([8, 9, 17, 16]); expect(limits(13)[1]).toBeLessThan(30); expect(Math.floor(limits(13)[1])).toBe(21); expect(why({ source: 's', hasse: '37.a1', odd: { p: 12, count: 3, name: 'x' } })).toContain('not a prime');
});

test('landing: near s = 1 each L-function is the number times the power, and the table matches the formula', () => {
  const D = JSON.parse(readFileSync(join(ROOT, 'assets/showpieces/landing.json'), 'utf8'));
  for (const [id, r] of [['37.a1', 1], ['389.a1', 2], ['5077.a1', 3]]) { const d = D[id], c = Number(d.leading); expect(d.rank).toBe(r); expect(d.leading.slice(0, 18)).toBe(CURVES[id].lead.slice(0, 18)); for (const h of [.02, -.02]) expect(Math.abs(valueAt(d, 1 + h) / (c * h ** r) - 1)).toBeLessThan(.06); }
});

test('strong: the pieces multiply to the number from the remainders, to 18 decimals', () => {
  const S = 10n ** 20n, big = s => { const [a, b = ''] = s.split('.'); return BigInt(a + b.padEnd(20, '0').slice(0, 20)); };
  for (const c of Object.values(CURVES)) { const v = big(c.period) * big(c.reg) / S * BigInt(c.local) / BigInt(c.torsion ** 2), d = v - big(c.lead); expect(d < 100n && d > -100n).toBe(true); }
});

test('budget: rows lost at each prime divide the determinant, which stays under the ceiling', () => {
  const { rows, primes } = GRID, lost = primes.map(p => lostRows(rows, p).length), D = det(rows), spent = primes.reduce((m, p, i) => m * p ** lost[i], 1); expect(lost).toEqual([2, 1, 1, 1]); expect(D).toBe(9360n); expect(D % BigInt(spent)).toBe(0n); expect(spent).toBe(780); expect(spent).toBeLessThan(ceiling(rows)); expect(Math.round(ceiling(rows))).toBe(326995);
  expect(lostRows(rows, 7)).toEqual([]); expect(why({ source: 's', budget: { rows, primes: [7] } })).toContain('no row is lost at 7'); expect(why({ source: 's', budget: { rows: [[1, 2], [2, 4]], primes: [3] } })).toContain('not independent'); expect(why({ source: 's', budget: { rows, primes: [2, 9] } })).toContain('different primes'); expect(why({ source: 's', budget: GRID, purse: 'first' })).toContain('can only be "last"');
});

test('share: half the way round is the distance for two points and 3/2 for three', () => { expect(price(2)).toBeCloseTo(1, 12); expect(price(3)).toBeCloseTo(1.5, 12); expect(why({ source: 's', share: 4 })).toContain('must be 2, 3 or [2, 3]'); });
test('directions: one rank or a run of them', () => { expect(why({ source: 's', directions: '2-1' })).toContain('a rank from 0 to 3'); expect(compile({ source: 's', directions: '2' }).shots[0].at.length).toBe(1); expect(compile({ source: 's', directions: '0-3' }).shots[0].at).toEqual([.2, 2.6, 6, 9]); });
test('squeeze: only a number of directions that fits in space', () => { expect(why({ squeeze: 4 })).toContain('1, 2 or 3'); expect(why({ squeeze: 2, side: 'left' })).toContain('"points"'); });

test('footprints: exact points, on the curve, and each lands on a place where the curve has a point', () => {
  const M = multiples(14), on = p => new Set(M.map(v => String(land(v, p)))); expect(M.slice(0, 5).map(String)).toEqual(['0,1,0,1', '1,1,0,1', '-1,1,-1,1', '2,1,-3,1', '1,4,-5,8']);
  for (const [[a, b], [c, d]] of M) expect(c * c * b ** 3n + c * d * b ** 3n).toBe((a ** 3n - a * b * b) * d * d);
  for (const p of [3, 5, 7, 11, 13]) for (const v of M) { const s = land(v, p); if (s) expect((s[1] * s[1] + s[1] - s[0] ** 3 + s[0]) % p === 0).toBe(true); } expect([on(5).size, on(7).size]).toEqual([8, 9]);
});

test('what is rounded or cut says so, and one argument alone says "at least"', () => {
  const words = (q, f = 'episode') => { const s = compile({ source: 's', ...q }); return check(s, f, { font: FONT }).words.join(' '); };
  const c = words({ clock: '37.a1', primes: [5, 7, 11] }); expect(c).toContain('8 ÷ 5 = 1.60'); expect(c).toContain('9 ÷ 7 ≈ 1.29'); expect(c).toContain('17 ÷ 11 ≈ 1.55');
  expect(words({ ghost: [2, 3, 5, 7, 11, 13] })).toContain('−1.118688…'); expect(words({ ghost: [2, 3, 5, 7, 11, 13] }, 'short')).toContain('−1.1186…'); expect(words({ strong: '389.a1' })).toContain('4.98042…');
  const a = words({ squeeze: 2, side: 'points' }), b = words({ squeeze: 2, side: 'landing' }), both = words({ squeeze: 2 });
  expect(a).toContain('FLATNESS: AT LEAST 2'); expect(a).toContain('DIRECTIONS: 2'); expect(b).toContain('DIRECTIONS: AT LEAST 2'); expect(b).toContain('FLATNESS: 2'); expect(b).not.toContain('FLATNESS: AT'); expect(both).toContain('DIRECTIONS: 2'); expect(both).toContain('FLATNESS: 2');
});

test('ghost: a real answer on every clock and in decimals', () => {
  for (const p of primesTo(31)) { const [x, y, z] = solve(p); expect((3 * x ** 3 + 4 * y ** 3 + 5 * z ** 3) % p).toBe(0); expect(x + y + z).toBeGreaterThan(0); } expect(Math.abs(3 + 4 + 5 * (-Math.cbrt(1.4)) ** 3)).toBeLessThan(1e-12);
  // no small whole-number answer either (Selmer proved there is none at all)
  for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) { const r = -(3 * x ** 3 + 4 * y ** 3) / 5; if (!Number.isInteger(r) || (!x && !y)) continue; const z = Math.round(Math.cbrt(r)); expect(z ** 3 === r).toBe(false); }
});

describe('they fit in every format', () => {
  const Q = [['triangle', {}], ['triangle', { triangle: [5, 1, 157], seconds: 15 }], ['triangle', { triangle: 157, bill: true }], ['trade', {}], ['trade', { trade: 7 }], ['eggs', { eggs: [41, 1, 157], seconds: 29 }], ['hasse', {}], ['landing', {}], ['landing', { landing: '37.a1' }], ['landing', { landing: '5077.a1' }], ['strong', {}], ['strong', { strong: '32.a3', sub: 'rank zero' }], ['squeeze', { squeeze: 3 }], ['squeeze', { side: 'points' }], ['squeeze', { side: 'landing' }], ['budget', {}], ['budget', { block: 'grow' }], ['budget', { block: 'back' }], ['share', {}], ['share', { share: 3 }], ['ghost', {}], ['footprints', {}], ['footprints', { footprints: [7] }], ['budget', { purse: 'last', seconds: 17 }], ['strong', { sum: false }], ['rank', { sides: true }], ['clock', { divide: false }], ['directions', { directions: '2' }], ['directions', { directions: '0-1' }]];
  const dir = mkdtempSync(join(tmpdir(), 'beam-bsd-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
  for (const [part, extra] of Q) test(part + ' ' + JSON.stringify(extra), () => { const file = join(dir, 'scene.json'); writeFileSync(file, JSON.stringify({ ...PARTS[part].starter, ...extra })); const l = load(file); for (const f of ['episode', 'short', 'glass']) expect([f, check(l.scene, f, { font: subset(FONT, l.scene, l.data), data: l.data, fps: 4 }).problems]).toEqual([f, []]); });
  test('the example', () => { const l = load(join(ROOT, 'examples/bsd_proof.json')); for (const f of ['episode', 'short']) expect(check(l.scene, f, { font: subset(FONT, l.scene, l.data), data: l.data, fps: 3 }).problems).toEqual([]); });
});
