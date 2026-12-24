import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Recorder } from '../src/engine/recorder.js';
import { FORMATS, PARTS, SceneError, compile, drawFrame } from '../src/scene.js';
import { axis, page, spread } from '../src/layout.js';
import { check } from '../src/check.js';
import { FONT, ROOT } from '../src/host/page.js';
import { hang } from '../src/parts/line.js';
import { placeLabels } from '../src/parts/scatter.js';
import { places, when } from '../src/parts/timeline.js';

const problems = q => { try { compile(q); return []; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems; } };
const line = { line: { Sonnet: [[1, 20], [2, 35]], Opus: [[1, 40], [2, 44]] }, x: 'week', y: 'passed (%)', source: 's' };
const scatter = { scatter: [['Qwen 27B', 4.1, 62], ['Opus', 30, 81, 'hot']], x: 'cost ($)', y: 'passed (%)', source: 's' };
const timeline = { timeline: [['1847', 'gradient descent'], ['1965', 'a law'], ['2017', 'attention']] };
const number = { number: '2.25x', means: 'as much per task', was: '1.01', now: '2.28', source: 's' };
const SHAPES = ['episode', 'short', 'glass'], NEW = { line, scatter, timeline, number };

// draw one part alone and leave its camera in place, so strokes can be projected to the page
function shoot(q, format = 'episode', t) {
  const F = FORMATS[format], R = new Recorder(F.w, F.h, { keep: true }), s = compile(q).shots[0], P = page(R, F.clean); R.font = FONT; R.begin();
  PARTS[s.key].draw(t ?? s.seconds, R, s, P, {}); R.flush();
  const S = R.passes.flatMap(p => Array.from({ length: p.n }, (_, i) => { const d = p.data.subarray(i * 10, i * 10 + 10), a = [d[0], d[1], d[2]], b = [d[3], d[4], d[5]]; return { a, b, e: d[6], w: +d[8].toFixed(3), hot: d[9] % 2 === 1, dot: d[9] >= 2, page: R.project(a) }; }));
  return { R, P, S, s, texts: R.texts, find: str => R.texts.filter(x => x.str === str) };
}
const middle = x => [(x.box[0] + x.box[2]) / 2, (x.box[1] + x.box[3]) / 2];
const overlap = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const clean = (q, note = '') => { for (const f of SHAPES) expect([note, f, check(compile(q), f, { font: FONT, fps: 2 }).problems]).toEqual([note, f, []]); };
const DOT = { line: 3, scatter: 3.2, timeline: 4 }; // stroke width that marks a data point
const points = (q, format, t) => { const o = shoot(q, format, t), k = Object.keys(DOT).find(k => q[k]); return o.S.filter(s => s.dot && s.w === DOT[k] && s.e > 1); };

describe('mistakes are explained', () => {
  const said = (q, ...words) => { const p = problems(q).join('\n'); for (const w of words) expect(p).toContain(w); };
  test('line', () => {
    said({ ...line, line: { A: [[1, 5], [1, 6]] } }, 'line.A[1]', 'x values must increase, but 1 comes after 1');
    said({ ...line, line: { A: [[2, 5], [1, 6]] } }, '1 comes after 2');
    said({ ...line, log_y: true, line: { A: [[1, 0], [2, -3], [3, 1]] } }, 'line.A[0]: y 0 cannot go on a log axis', 'line.A[1]: y -3 cannot go on a log axis');
    said({ ...line, log_x: true, line: { A: [[0, 1], [2, 3]] } }, 'x 0 cannot go on a log axis');
    said({ ...line, line: { A: [[1, '20'], [2, NaN]] } }, 'must be a number without quotes, not "20"', 'line.A[1]');
    said({ ...line, line: {} }, 'one to four series, not 0'); said({ ...line, line: { a: [[1, 1]], b: [[1, 1]], c: [[1, 1]], d: [[1, 1]], e: [[1, 1]] } }, 'not 5');
    said({ ...line, line: [[1, 2]] }, 'must map each series name'); said({ ...line, line: { A: [] } }, 'needs a list of [x, y] points'); said({ ...line, line: { A: [[1, 2, 3]] } }, 'one [x, y] pair');
    said({ ...line, x: undefined }, 'x: must be text', 'names the axis that runs across'); said({ ...line, hot: 'Opsu' }, 'hot: must be the name of one series: Sonnet, Opus'); said({ ...line, log_y: 'yes' }, 'true or false');
    said({ ...line, marks: [{ at: 9, text: 'late' }, { at: 1 }, { at: 1, text: 'ok', colour: 'red' }] }, 'marks[0].at: 9 is outside the data, which runs from 1 to 2', 'marks[1].text', 'marks[2].colour');
    said({ ...line, line: { train_loss: [[1, 1]] } }, 'single "_"'); said({ ...line, line: { A: [[1, 1e9], [2, 1e9 + 1]] } }, 'too close together'); said({ ...line, line: { A: [[1, 1e200]] } }, 'too extreme');
    said({ ...line, line: { A: Array.from({ length: 501 }, (_, i) => [i, i]) } }, 'keep 500 or fewer');
  });
  test('scatter', () => {
    said({ ...scatter, scatter: Array.from({ length: 13 }, (_, i) => ['p' + i, i, i]) }, 'has 13 points'); said({ ...scatter, scatter: [] }, 'needs a list'); said({ ...scatter, scatter: [['a', 1], ['b', 1, 2, 'big'], ['', 1, 2]] }, 'scatter[0]: must look like', 'scatter[1]: the fourth item can only be "hot"', 'scatter[2]: the name must be text');
    said({ ...scatter, scatter: [['a', 1, 1, 'hot'], ['b', 2, 2, 'hot']] }, 'scatter[1]: only one point can be "hot"'); said({ ...scatter, better: 'north' }, 'better: must be one of: up, down'); said({ ...scatter, better: 'constructor' }, 'better: must be one of'); said({ ...scatter, log_x: true, scatter: [['a', 0, 1]] }, 'cannot go on a log axis'); said({ ...scatter, y: ' ' }, 'y: must be text');
  });
  test('timeline', () => {
    said({ timeline: Array.from({ length: 9 }, (_, i) => [String(1990 + i), 'x']) }, 'has 9 events'); said({ timeline: [] }, 'needs a list'); said({ timeline: [['1990', 'b'], ['1980', 'a']] }, 'timeline[1]: "1980" comes before "1990"'); said({ timeline: [['2024-02-31', 'x']] }, 'not a real date');
    said({ timeline: [[1990, 'b'], ['1991']] }, 'must be in quotes, like "1990"', 'timeline[1]: must look like'); said({ ...timeline, scale: 1 }, 'scale: must be true or false'); said({ timeline: [['1990', 'a', 'hot'], ['1991', 'b', 'hot']] }, 'only one event can be "hot"');
  });
  test('number', () => { said({ number: 2.25, means: 'x', source: 's' }, 'must be in quotes, like "2.25"'); said({ number: '2x', source: 's' }, 'means: must be text'); said({ ...number, now: undefined }, 'was: needs "now" beside it'); said({ ...number, number: '12345678901' }, 'shorten it to 10'); said({ ...number, number: 'lots' }, 'has no figure in it'); });
  test('every mistake is reported at once', () => { expect(problems({ line: { A: [[1, 'x'], [0, 2]] }, hot: 'B', log_x: 3 }).length).toBeGreaterThanOrEqual(6); });
  test('data needs a source; a timeline does not', () => { for (const q of [line, scatter, number]) { const { source, ...none } = q; expect(problems(none).join()).toContain('where they come from'); } expect(problems(timeline)).toEqual([]); });
  test('nonsense never crashes the validator', () => { for (const k of Object.keys(NEW)) for (const v of [null, 0, 'x', [], {}, [null], [[]], { a: null }, { a: [null] }, [[null, null, null]]]) expect(problems({ ...NEW[k], [k]: v }).length).toBeGreaterThan(0); });
});

describe('values land where they should', () => {
  test('on a log axis each tenfold step is the same distance', () => {
    const p = points({ ...line, log_x: true, log_y: true, line: { A: [[1, 1], [10, 10], [100, 100], [1000, 1000]] } }); expect(p.length).toBe(4);
    const dx = p.slice(1).map((v, i) => v.a[0] - p[i].a[0]), dz = p.slice(1).map((v, i) => v.a[2] - p[i].a[2]); for (const d of [dx, dz]) { expect(d[0]).toBeGreaterThan(.2); for (const v of d) expect(v).toBeCloseTo(d[0], 4); }
  });
  test('a linear axis is linear', () => { const p = points({ ...line, line: { A: [[0, 0], [1, 10], [3, 30], [4, 100]] } }), x = p.map(v => v.a[0]), z = p.map(v => v.a[2]); expect((x[2] - x[0]) / (x[1] - x[0])).toBeCloseTo(3, 3); expect((z[2] - z[0]) / (z[1] - z[0])).toBeCloseTo(3, 3); expect((z[3] - z[0]) / (z[1] - z[0])).toBeCloseTo(10, 2); });
  test('on the page a value stays level with its own tick label, all through the camera move', () => {
    for (const f of SHAPES) for (const [log, v, label] of [[true, 1, '1'], [true, 100, '100'], [true, 1000, '1000'], [false, 200, '200'], [false, 600, '600']]) {
      const q = { ...line, x: 'step', y: 'loss', log_y: log, line: { A: [[7, v], [8, 1], [9, 1000]] } }, end = compile(q).seconds;
      for (const t of [end * .55, end * .8, end]) { const o = shoot(q, f, t), dot = o.S.find(s => s.dot && s.w === 3 && s.e > 1), l = o.find(label); expect(l.length).toBe(1); expect(Math.abs(dot.page[1] - middle(l[0])[1])).toBeLessThan(4); }
    }
  });
  test('scatter points stand over their x tick and beside their y tick', () => {
    for (const f of SHAPES) { const q = { ...scatter, log_x: true, log_y: true, scatter: [['a', 1, 1], ['b', 100, 1], ['c', 10000, 1000]] }, o = shoot(q, f), p = o.S.filter(s => s.dot && s.w === 3.2), x = o.find('100').sort((a, b) => b.box[1] - a.box[1])[0], low = o.find('1').sort((a, b) => a.box[0] - b.box[0]); expect(Math.abs(p[1].page[0] - middle(x)[0])).toBeLessThan(4); expect(Math.abs(p[0].page[1] - middle(low[0])[1])).toBeLessThan(4); expect(Math.abs(p[0].page[0] - middle(low[1])[0])).toBeLessThan(4); }
  });
  test('the data lies in the same plane as its grid, so the camera cannot shift one against the other', () => { for (const q of [line, scatter]) for (const p of points(q)) expect(p.a[1]).toBe(0); });
  test('ticks are round and labels are short', () => {
    const L = (v, o) => axis(v, o).labels; expect(L([0, 97])).toEqual(['0', '20', '40', '60', '80', '100']); expect(L([2019, 2026], { tight: true, n: 5 })).toEqual(['2020', '2022', '2024', '2026']); expect(L([1, 1e6], { log: true, n: 7 })).toEqual(['1', '10', '100', '1000', '10k', '100k', '1M']);
    expect(L([0, 4e9])).toContain('2B'); expect(L([1e-9, 1e-7], { log: true })).toContain('10^-8^'); expect(L([3e-7, 9e-7]).join()).toContain('0.4×10^-6^'); expect(L([-3, 5])).toContain('-2'); expect(axis([60, 81]).lo).toBe(60); expect(axis([10, 81]).lo).toBe(0); expect(L([1, 2, 3], { tight: true, n: 7 })).toEqual(['1', '2', '3']);
    for (const [a, b] of [[.13, .71], [3, 8], [1e-5, 9e4], [70, 71]]) { const A = axis([a, b], { log: true }); expect(A.ticks.length).toBeGreaterThan(1); expect(A.at(a)).toBeGreaterThanOrEqual(-1e-9); expect(A.at(b)).toBeLessThanOrEqual(1 + 1e-9); }
  });
  test('no tick is ever outside its axis', () => { for (const [a, b] of [[1.4e-5, 1e5], [3e-9, 2e12], [.7, 900], [2, 3]]) for (const log of [true, false]) for (const tight of [true, false]) for (const n of [2, 5, 7]) { const A = axis([a, b], { log, tight, n }); for (const v of A.ticks) { expect(A.at(v)).toBeGreaterThan(-1e-6); expect(A.at(v)).toBeLessThan(1 + 1e-6); } expect(A.labels.length).toBe(A.ticks.length); expect(new Set(A.labels).size).toBe(A.labels.length); } });
  test('a log axis says so', () => { expect(shoot({ ...line, log_y: true }).find('passed (%), log scale').length).toBe(1); expect(shoot(line).find('passed (%)').length).toBe(1); });
});

describe('labels', () => {
  test('line names at nearly equal ends are nudged apart and keep their order', () => {
    const q = { ...line, line: { Alpha: [[0, 1], [9, 50]], Beta: [[0, 9], [9, 50.2]], Gamma: [[0, 30], [9, 50.1]], 'Delta with a long name': [[0, 70], [9, 50]] }, marks: [{ at: 9, text: 'the very end' }] }; clean(q);
    for (const f of SHAPES) { const o = shoot(q, f), y = n => middle(o.find(n)[0])[1]; expect(y('Beta')).toBeLessThan(y('Gamma')); expect(y('Gamma')).toBeLessThan(y('Alpha')); expect(y('Alpha') - y('Gamma')).toBeGreaterThan(o.P.min); }
  });
  test('names at the floor and ceiling of the plot stay clear of ticks and marks', () => { for (const v of [0, 100]) clean({ ...line, line: Object.fromEntries(['one', 'two', 'three', 'four'].map((n, i) => [n, [[0, 100 - v], [9, v + (v ? -i : i) * .01]]])), marks: [{ at: 9, text: 'here at the end' }, { at: 8.9, text: 'just before it' }] }, v); });
  test('spread moves only what must move', () => {
    expect(spread([10, 50, 90], [10, 10, 10], 0, 100)).toEqual([10, 50, 90]); expect(spread([50, 50], [10, 10], 0, 100)).toEqual([45, 55]); expect(spread([99, 98], [10, 10], 0, 100)).toEqual([95, 85]); expect(spread([1, 2, 3], [10, 10, 10], 0, 100)).toEqual([5, 15, 25]);
    const o = spread([40, 41, 48, 90], [10, 10, 10, 10], 0, 100); for (let i = 1; i < 4; i++) expect(o[i] - o[i - 1]).toBeGreaterThanOrEqual(10 - 1e-9); expect(o[3]).toBe(90);
  });
  test('marks close together use more rows and no stem runs through words', () => {
    const M = [{ x: 100, w: 90 }, { x: 110, w: 90 }, { x: 120, w: 90 }, { x: 130, w: 90 }], H = hang(M, 0, 600, 10);
    M.forEach((m, i) => H.forEach((h, j) => { if (i === j) return; if (H[i].row === h.row) expect(H[i].from + m.w <= h.from || h.from + M[j].w <= H[i].from).toBe(true); if (H[i].row > h.row) expect(m.x < h.from || m.x > h.from + M[j].w).toBe(true); }));
    expect(hang([{ x: 10, w: 50 }, { x: 300, w: 50 }], 0, 600, 10).map(h => h.row)).toEqual([0, 0]);
  });
  const crowd = { ...scatter, y: 'share of all the tasks that passed (%)', better: 'up-left', scatter: Array.from({ length: 12 }, (_, i) => [['Qwen 27B', 'Opus', 'Sonnet 5.6', 'Haiku tuned'][i % 4] + ' ' + (i + 1), 20 + (i * 7 % 12) * 1.2, 60 + (i * 5 % 12) * .8]) };
  crowd.scatter[11] = ['far away', 90, 95, 'hot'];
  test('twelve crowded points all keep a clear name', () => {
    clean(crowd); for (const f of SHAPES) {
      const o = shoot(crowd, f), p = o.S.filter(s => s.dot && s.w === 3.2); expect(p.length).toBe(12);
      // names may wrap, so look for every word; then no word may cover any point
      const words = o.texts.map(x => x.str).join(' ').split(' '), mine = o.texts.filter(x => crowd.scatter.some(c => c[0].includes(x.str) && /[a-z]/i.test(x.str))); for (const [n] of crowd.scatter) for (const w of n.split(' ')) expect(words).toContain(w);
      expect(mine.length).toBeGreaterThanOrEqual(12); for (const x of mine) for (const d of p) expect(overlap(x.box, [d.page[0] - 3, d.page[1] - 3, d.page[0] + 3, d.page[1] + 3])).toBe(false);
    }
  });
  test('names stay put while the camera moves', () => { const at = t => shoot(crowd, 'episode', t).find('far away')[0].box[0], end = compile(crowd).seconds; expect(Math.abs(at(end) - at(end - .1))).toBeLessThan(3); });
  test('two points in one place both get a name', () => { const q = { ...scatter, scatter: [['one', 5, 5], ['two', 5, 5]] }; clean(q); expect(shoot(q).find('one').length + shoot(q).find('two').length).toBe(2); });
  test('a name that cannot fit is never dropped: the check reports it', () => {
    const o = placeLabels([[10, 10], [12, 10], [14, 10]], [[50, 20], [50, 20], [50, 20]], [0, 0, 60, 30], 5); expect(o.length).toBe(3); expect(o.some(x => !x.ok)).toBe(true); expect(o.every(x => x.box.every(Number.isFinite))).toBe(true);
    const long = { ...scatter, scatter: Array.from({ length: 12 }, (_, i) => [`Wwwwwwwwwwwwwww ${'abcdefghijkl'[i]}wwwwwwwww`, i ? 5 + i * 1e-3 : 1, 5]) };
    expect(shoot(long, 'short').texts.filter(x => x.str.includes('www')).length).toBeGreaterThanOrEqual(12); expect(check(compile(long), 'short', { font: FONT, fps: 1 }).problems.join('\n')).toContain('overlap');
  });
  test('however tight the crowd, names are either clear of everything or reported', () => {
    let seed = 5, stuck = 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32, area = [70, 60, 545, 540], near = (b, p) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
    for (let k = 0; k < 40; k++) {
      const tight = [.3, .1, .02, 0][k % 4], c = [rnd(), rnd()], pts = Array.from({ length: 12 }, () => [0, 1].map(i => area[i] + 20 + (area[i + 2] - area[i] - 40) * (c[i] * (1 - tight) + rnd() * tight))), o = placeLabels(pts, pts.map(() => [40 + rnd() * 120, 19]), area, 7), bad = o.filter(x => !x.ok); expect(o.length).toBe(12);
      if (bad.length) { stuck++; for (const b of bad) expect(o.some(x => x !== b && overlap(x.box, b.box))).toBe(true); continue; }
      o.forEach((a, i) => { expect(a.box[0]).toBeGreaterThanOrEqual(area[0]); expect(a.box[3]).toBeLessThanOrEqual(area[3]); for (const p of pts) expect(near(a.box, p)).toBeGreaterThan(7); o.forEach((b, j) => { if (j > i) expect(overlap(a.box, b.box)).toBe(false); }); });
    }
    expect(stuck).toBeLessThan(12);
  });
  test('the hint names the better direction and points there', () => {
    const arrow = way => { const o = shoot({ ...scatter, better: way }), b = o.find('better')[0], l = o.S.find(s => s.w === 1.1 && !s.dot && s.page[0] > b.box[2]), a = o.R.project(l.a), e = o.R.project(l.b); return [Math.sign(Math.round(e[0] - a[0])), Math.sign(Math.round(a[1] - e[1]))]; };
    expect(arrow('up-left')).toEqual([-1, 1]); expect(arrow('down-right')).toEqual([1, -1]); expect(shoot(scatter).find('better')).toEqual([]);
  });
});

describe('extreme values', () => {
  const sets = { tiny: [3e-9, 8e-9, 5e-9], huge: [2e14, 9e17, 5e15], equal: [7, 7, 7], zero: [0, 0, 0], negative: [-5, -80, -41], mixed: [-1e6, 0, 3e6], wide: [1e-6, 1, 1e9], near: [1000000, 1000003, 1000005], steps: [2023, 2024, 2025] };
  for (const [k, v] of Object.entries(sets)) test(k, () => {
    const log = v.every(x => x > 0), up = [...v].sort((a, b) => a - b).filter((x, i, l) => !i || x > l[i - 1]);
    for (const l of log ? [false, true] : [false]) {
      const a = { ...line, log_y: l, log_x: l, line: { A: up.map((x, i) => [x, v[i]]), B: [[up[0], v[2]]] } }, b = { ...scatter, log_x: l, log_y: l, scatter: v.map((x, i) => ['p' + i, x, v[2 - i]]) }; clean(a, k); clean(b, k);
      for (const f of SHAPES) { expect(points(b, f).length).toBe(3); for (const q of [a, b]) for (const p of points(q, f)) { const P = page(new Recorder(FORMATS[f].w, FORMATS[f].h), FORMATS[f].clean); expect(p.page[0]).toBeGreaterThan(P.body[0]); expect(p.page[0]).toBeLessThan(P.body[2]); expect(p.page[1]).toBeGreaterThan(P.body[1]); expect(p.page[1]).toBeLessThan(P.body[3]); } }
    }
  });
  test('a single point', () => { for (const log of [false, true]) { clean({ ...line, log_x: log, log_y: log, line: { A: [[4.1, 3]] } }); clean({ ...scatter, log_x: log, log_y: log, scatter: [['only', 4.1, 3]] }); } clean({ timeline: [['1847', 'one thing happened']] }); expect(points({ ...line, line: { A: [[4.1, 3]] } }).length).toBe(1); });
  test('eight long events and long numbers fit', () => {
    const t = Array.from({ length: 8 }, (_, i) => [`${2017 + i}-0${i + 1}-15`, 'a fairly long description of what happened, in plain words']); clean({ timeline: t }); clean({ timeline: t, scale: true });
    clean({ timeline: [['1847', 'far back'], ...t.slice(1)], scale: true }); // seven events crowded at one end
    clean({ number: '$1,234,567', means: 'the longest line of meaning that one number is allowed here', was: '$1,000,000.5', now: '999,999,999', source: 's' }); clean({ number: '7', means: 'days', source: 's' }); clean({ number: '10^-14^', means: 'of the total', source: 's' });
  });
});

describe('timeline spacing', () => {
  const gaps = (q, f, i) => { const p = points(q, f).map(s => s.a[i]); return (p[1] - p[0]) / (p[2] - p[0]); };
  test('years are spaced in proportion only when asked', () => { const want = (1965 - 1847) / (2017 - 1847); for (const [f, i] of [['episode', 0], ['glass', 0], ['short', 2]]) { expect(gaps({ ...timeline, scale: true }, f, i)).toBeCloseTo(want, 2); expect(gaps(timeline, f, i)).toBeCloseTo(.5, f === 'short' ? 1 : 3); } });
  test('labels that are not dates are spaced evenly', () => { expect(places({ timeline: [['first', ''], ['1900', ''], ['1901', '']], scale: true })).toEqual([0, .5, 1]); });
  test('dates are read exactly', () => { expect(when('2024')).toBe(2024); expect(when('2024-07-02')).toBeCloseTo(2024.5, 3); expect(when('2023-12-31')).toBeLessThan(2024); expect(when('0050-01-01')).toBe(50); expect(when('2024-13')).toBeNaN(); expect(when('May 2024')).toBeNull(); });
  test('it runs across when wide and down when tall', () => { const e = points(timeline, 'episode').map(p => p.page), s = points(timeline, 'short').map(p => p.page); expect(e[2][0] - e[0][0]).toBeGreaterThan(900); expect(s[2][1] - s[0][1]).toBeGreaterThan(300); expect(Math.abs(s[2][0] - s[0][0])).toBeLessThan(20); });
});

describe('time', () => {
  test('steps can be pinned by name', () => {
    expect(compile({ ...line, marks: [{ at: 1.5, text: 'it gets it' }] }).shots[0].steps).toEqual(['Sonnet', 'Opus', 'it gets it']); expect(compile(scatter).shots[0].steps).toEqual(['Qwen 27B', 'Opus']); expect(compile(timeline).shots[0].steps).toEqual(['1847', '1965', '2017']); expect(compile(number).shots[0].steps).toEqual(['was', 'now', 'number']); expect(compile({ ...number, was: undefined, now: undefined }).shots[0].steps).toEqual(['number']);
  });
  test('nothing of a step shows before its beat', () => {
    const late = (q, name, word, after = 4) => { const p = { ...q, beats: { [name]: 6 } }; expect([word, shoot(p, 'episode', 5.95).find(word).length]).toEqual([word, 0]); expect([word, shoot(p, 'episode', 6 + after).find(word).length]).toEqual([word, 1]); };
    late(line, 'Opus', 'Opus'); late({ ...line, marks: [{ at: 1.5, text: 'it gets it' }] }, 'it gets it', 'it gets it', .9); late(scatter, 'Opus', 'Opus'); late(timeline, '2017', 'attention'); late(number, 'now', '2.28', 1); late(number, 'number', '2.25x', 1);
  });
  test('beats keep every format clean', () => { clean({ ...line, beats: { Opus: 6 } }); clean({ ...scatter, beats: { Opus: 5 } }); clean({ ...timeline, beats: { 1965: 1.2, 2017: 1.3 } }); clean({ ...number, beats: { number: 5 } }); });
  test('a line is drawn along its data by one hot point', () => {
    const q = { ...line, line: { A: [[0, 0], [5, 100], [10, 0]] } }, at = compile(q).shots[0].at[0], reach = t => { const o = shoot(q, 'episode', t), S = o.S.filter(s => !s.dot && s.w === 1.4), h = o.S.filter(s => s.dot && s.w === 3.6); return { S, h }; };
    const a = reach(at + .9), b = reach(at + 1.5), far = r => Math.max(...r.S.map(s => s.b[0])); expect(far(b)).toBeGreaterThan(far(a)); expect(a.h.length).toBe(1); expect(a.h[0].a[0]).toBeCloseTo(far(a), 4); expect(a.S.at(-1).e).toBeGreaterThan(a.S[0].e * 2);
  });
  test('numerals only ever appear at their final value', () => {
    for (const q of [...Object.values(NEW), { ...line, log_y: true, marks: [{ at: 2, text: '95% right' }] }]) { const s = compile(q), final = new Set(shoot(q).texts.map(x => x.str)); let n = 0; for (let t = 0; t <= s.seconds; t += .1) for (const x of shoot(q, 'episode', t).texts) if (/\d/.test(x.str)) { n++; expect(final.has(x.str)).toBe(true); } expect(n).toBeGreaterThan(20); }
  });
  test('a frame does not depend on the frames before it', () => { for (const q of Object.values(NEW)) { const s = compile(q), a = new Recorder(), b = new Recorder(); a.font = b.font = FONT; for (const t of [0, 6, 3]) drawFrame(a, s, t); drawFrame(a, s, 4); drawFrame(b, s, 4); expect(a.passes).toEqual(b.passes); } });
});

describe('the look', () => {
  test('one amber accent, only where asked', () => {
    const hot = q => shoot(q).S.filter(s => s.hot).length; expect(hot(line)).toBe(0); expect(hot({ ...line, hot: 'Opus' })).toBeGreaterThan(20); expect(hot({ ...scatter, scatter: [['a', 1, 2]] })).toBe(0); expect(hot(scatter)).toBeGreaterThan(20); expect(hot(timeline)).toBe(0); expect(hot({ timeline: [['1', 'a', 'hot']] })).toBeGreaterThan(20); expect(hot(number)).toBeGreaterThan(20);
  });
  test('the pieces have depth and the camera drifts', () => { for (const q of Object.values(NEW)) { const o = shoot(q); expect(Math.max(...o.S.map(s => s.a[1]))).toBeGreaterThan(.2); const a = shoot(q, 'episode', 3).R.cam.eye, b = shoot(q, 'episode', 5).R.cam.eye; expect(Math.hypot(...a.map((v, i) => v - b[i]))).toBeGreaterThan(.1); } });
  test('perspective changes the size of equal things by less than a tenth', () => { for (const f of SHAPES) { const z = shoot({ ...line, line: { A: [[0, 0], [1, 100]] } }, f).texts.filter(x => /^\d+$/.test(x.str)).map(x => x.size); expect(Math.max(...z) / Math.min(...z)).toBeLessThan(1.1); } });
  test('the training example keeps its measured values', () => { const q = JSON.parse(readFileSync(join(ROOT, 'examples/training.json'), 'utf8')); expect(q.source).toBe('EDU-01 toy model run'); expect(q.line['new sums'].length).toBe(31); expect(q.line['new sums'][30]).toEqual([1500, .000281]); });
});
