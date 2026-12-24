import { expect, test } from 'bun:test';
import { FONT } from '../src/host/page.js';

// Shape facts anyone can check against a printed alphabet. A letter that is upside down, shifted by one or swapped fails.
const pts = c => FONT[c].p.flat(), ends = c => FONT[c].p.flatMap(p => [p[0], p.at(-1)]), xs = c => pts(c).map(p => p[0]), ys = c => pts(c).map(p => p[1]), lo = c => Math.min(...ys(c)), hi = c => Math.max(...ys(c));
const width = (c, a, b) => { const x = pts(c).filter(p => p[1] >= a && p[1] <= b).map(p => p[0]); return x.length ? Math.max(...x) - Math.min(...x) : 0; }; // spread of the points in a band of heights
const flat = (c, y) => FONT[c].p.some(p => p.some((q, i) => i && Math.abs(q[1] - y) < .02 && Math.abs(p[i - 1][1] - y) < .02 && Math.abs(q[0] - p[i - 1][0]) > .25));

test('every Greek letter is there and is really drawn', () => { for (const c of 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψω') { expect([c, FONT[c]?.p.length > 0]).toEqual([c, true]); expect(FONT[c].w).toBeGreaterThan(.1); } });
test('capitals stand on the line at full height', () => { for (const c of 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ') { expect(lo(c)).toBeCloseTo(0, 1); expect(hi(c)).toBeCloseTo(.7, 1); } });
test('capitals point the right way up', () => {
  for (const c of 'ΑΔΛ') expect(width(c, 0, .05)).toBeGreaterThan(5 * width(c, .65, .75) + .2);
  expect(flat('Δ', 0)).toBe(true); expect(flat('Λ', 0)).toBe(false); expect(flat('Γ', .7)).toBe(true); expect(flat('Γ', 0)).toBe(false);
  expect(flat('Τ', .7)).toBe(true); expect(flat('Τ', 0)).toBe(false); expect(flat('Σ', .7) && flat('Σ', 0)).toBe(true); expect(flat('Π', .7)).toBe(true); expect(flat('Π', 0)).toBe(false); expect(flat('Η', .7) || flat('Η', 0)).toBe(false);
});
test('small letters hang and rise where they should', () => {
  for (const c of 'βγζημξρφχψ') expect([c, lo(c) < -.1]).toEqual([c, true]); for (const c of 'αδεθικλνοπστυω') expect([c, lo(c) > -.1]).toEqual([c, true]);
  for (const c of 'βδζθλξψ') expect([c, hi(c) > .6]).toEqual([c, true]); for (const c of 'αγεηικμνοπρστυφχω') expect([c, hi(c) < .6]).toEqual([c, true]);
});
test('look-alikes are told apart', () => {
  expect(flat('τ', hi('τ')) || width('τ', hi('τ') - .12, 1) > .35).toBe(true); expect(ends('ο').length).toBe(2); expect(Math.hypot(FONT['ο'].p[0][0][0] - FONT['ο'].p[0].at(-1)[0], FONT['ο'].p[0][0][1] - FONT['ο'].p[0].at(-1)[1])).toBeLessThan(.01);
  const eta = pts('η').reduce((a, b) => (b[1] < a[1] ? b : a)), mu = pts('μ').reduce((a, b) => (b[1] < a[1] ? b : a)); expect(eta[0]).toBeGreaterThan((Math.min(...xs('η')) + Math.max(...xs('η'))) / 2); expect(mu[0]).toBeLessThan((Math.min(...xs('μ')) + Math.max(...xs('μ'))) / 2); // η's tail hangs on the right, μ's on the left
});
