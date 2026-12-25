// The parts that tell how the Birch and Swinnerton-Dyer pattern was found: is what they show true?
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unpack } from '../src/engine/pack.js';
import { Recorder } from '../src/engine/recorder.js';
import { FORMATS, PARTS, SceneError, compile, drawFrame } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, ROOT, load, subset } from '../src/host/page.js';
import { ROUNDS } from '../src/parts/chord.js';
import { solutions } from '../src/parts/clock.js';
import { tracks } from '../src/parts/climb.js';
import { rowsOf } from '../src/parts/tape.js';

const why = q => { try { compile(q); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const climb = () => unpack(readFileSync(join(ROOT, 'assets/showpieces/climb.bin')).toString('base64')), story = load(join(ROOT, 'examples/discovery.json'));

test('chord: exact fractions, on the curve, in line, and flipped', () => {
  const B = v => BigInt(v), on = ([[a, b], [c, d]]) => (B(c) * B(c) * B(b) ** 3n + B(c) * B(d) * B(b) ** 3n) === (B(a) ** 3n - B(a) * B(b) ** 2n) * B(d) * B(d);
  const minus = ([a, b], [c, d]) => [B(a) * B(d) - B(c) * B(b), B(b) * B(d)];
  for (const { a, b, c, d } of ROUNDS) {
    for (const p of [a, b, c, d]) expect(on(p)).toBe(true);
    const [x1, y1, x2, y2] = [minus(b[0], a[0]), minus(b[1], a[1]), minus(c[0], a[0]), minus(c[1], a[1])]; expect(x1[0] * y2[0] * x2[1] * y1[1]).toBe(x2[0] * y1[0] * x1[1] * y2[1]);
    expect(d[0]).toEqual(c[0]); expect(d[1][1]).toBe(c[1][1]); expect(c[1][0] + d[1][0]).toBe(-c[1][1]); // y becomes -1 - y
  }
  expect(ROUNDS[1].a).toEqual(ROUNDS[0].d); // the new point is the one used next
});

test('clock: the counts are right, infinity is counted once, and bad primes are refused', () => {
  expect([5, 7, 11, 13, 17, 19].map(p => solutions('37.a1', p).length + 1)).toEqual([8, 9, 17, 16, 18, 20]); expect([3, 5, 7, 11, 13].map(p => solutions('32.a3', p).length + 1)).toEqual([4, 8, 8, 12, 8]);
  const q = p => why({ source: 's', clock: '37.a1', primes: p }); expect(q([37])).toContain('from 2 to 31'); expect(q([9])).toContain('must be a prime'); expect(q([7, 5])).toContain('must go up'); expect(q([])).toContain('one to seven'); expect(why({ source: 's', clock: '32.a3', primes: [2, 3] })).toContain('bad prime'); expect(q([5, 7])).toBe('');
});

test('climb: the file agrees with fresh counts, and the slopes are roughly 0, 1, 2 and 3', () => {
  const D = climb(), at = i => D.meta.count.slice(0, i).reduce((a, b) => a + b, 0), prime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1; };
  for (const [i, name, bad] of [[0, '32.a3', 2], [1, '37.a1', 37]]) { let prod = 1; const seen = {}; for (let p = 2; p <= 97; p++) if (prime(p) && p !== bad) { prod *= (solutions(name, p).length + 1) / p; seen[p] = prod; } let n = 0; for (let k = at(i); D.primes[k] <= 97; k++, n++) expect(Math.abs(D.product[k] / seen[D.primes[k]] - 1)).toBeLessThan(1e-4); expect(n).toBeGreaterThan(20); }
  const T = tracks(D); expect(T.map(t => +t.slope.toFixed(1))).toEqual([0, 1.1, 2.2, 3.2]); expect(D.meta.labels).toEqual(['32.a3', '37.a1', '389.a1', '5077.a1']);
  for (const { r, pts, slope } of T) { const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length; expect(my).toBeCloseTo(r * mx, 6); expect(Number.isFinite(slope)).toBe(true); } // slid, not bent
});

test('tape: two rows of five holes hold the number', () => { for (const n of [0, 5, 31, 32, 99, 1023]) { const [a, b, c] = rowsOf([n]); expect(a * 32 + b).toBe(n); expect(Math.max(a, b)).toBeLessThan(32); expect(c).toBe(0); } expect(why({ source: 's', tape: [1024] })).toContain('0 to 1023'); });

describe('the whole story', () => {
  for (const f of ['episode', 'short', 'glass']) test('fits: ' + f, () => expect(check(story.scene, f, { font: subset(FONT, story.scene, story.data), data: story.data, fps: 5 }).problems).toEqual([]));
  test('directions show as many amber arrows as the rank', () => {
    const s = story.scene.shots.find(q => q.key === 'directions'), F = FORMATS.short, R = new Recorder(F.w, F.h, { keep: true }); R.font = FONT;
    for (let r = 0; r < 4; r++) { drawFrame(R, story.scene, s.start + s.at[r] + 2.3, { data: story.data }); const amber = R.passes.flatMap(p => Array.from({ length: p.n }, (_, i) => p.data.subarray(i * 10, i * 10 + 10))).filter(d => d[9] === 1); expect([r, amber.length]).toEqual([r, 3 * r]); }
  });
});

test('every sign a part writes by itself is in the page it is packed into', () => {
  // the page keeps only the letters it needs; a missing one would vanish without a word
  for (const [key, part] of Object.entries(PARTS)) { const q = compile(part.starter), kept = subset(FONT, q, {}), own = part.draw.toString().match(/[^\x00-\x7f]/g) || []; for (const c of own) if (FONT[c]) expect([key, c, !!kept[c]]).toEqual([key, c, true]); }
});
