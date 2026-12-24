import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { warp } from '../src/engine/math.js';
import { unpack } from '../src/engine/pack.js';
import { Recorder } from '../src/engine/recorder.js';
import { FORMATS, PARTS, SceneError, compile, drawFrame } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, ROOT, html, load } from '../src/host/page.js';
import { GpuLog, SHOWPIECES, approved, moment } from './gpu_log.js';

const dir = mkdtempSync(join(tmpdir(), 'beam-show-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (name, v) => { const p = join(dir, name); writeFileSync(p, typeof v === 'string' || v instanceof Uint8Array ? v : JSON.stringify(v)); return p; };
const example = name => load(join(ROOT, 'examples', name + '.json')), raw = name => JSON.parse(readFileSync(join(ROOT, 'examples', name + '.json'), 'utf8'));
const problems = q => { try { load(file('p.json', q)); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const recorder = (format = 'episode', C = Recorder) => { const F = FORMATS[format], R = new C(F.w, F.h, { keep: true }); R.font = FONT; return R; };
const near = (a, b) => Math.abs(a - b) < .02 + Math.abs(b) * 1e-5;

describe('the approved pictures', () => {
  // recorded when the port matched the approved look test stroke for stroke, then never re-recorded without a look
  const golden = JSON.parse(readFileSync(join(ROOT, 'test/golden_showpieces.json'), 'utf8'));
  for (const name of SHOWPIECES) test(name + ' draws the same strokes and solids', () => {
    const l = approved(name, example(name)), R = recorder('episode', GpuLog);
    for (const g of golden[name]) {
      const m = moment(R, l.scene, g.t, l.data, drawFrame); expect([g.t, m.n]).toEqual([g.t, g.n]); expect(m.calls.map(c => [c[0], c.length])).toEqual(g.calls.map(c => [c[0], c.length]));
      const off = [...m.sum.map((v, i) => [v, g.sum[i]]), ...m.calls.flatMap((c, i) => c.slice(1).map((v, j) => [v, g.calls[i][j + 1]]))].filter(([a, b]) => !near(a, b)); expect([g.t, off]).toEqual([g.t, []]);
    }
  });
  test('any frame can be drawn by itself, in every shape', () => {
    for (const name of ['descent', 'transformer', 'curve', 'rank', 'legendre']) for (const f of ['episode', 'short', 'glass']) { const l = example(name), T = l.scene.seconds, a = recorder(f), b = recorder(f), o = { data: l.data, clean: FORMATS[f].clean }; for (const k of [.9, .2, .6]) drawFrame(a, l.scene, T * k, o); drawFrame(b, l.scene, T * .6, o); expect(a.passes).toEqual(b.passes); }
  });
});

describe('what the pictures say is true', () => {
  const at = (R, l, t) => { drawFrame(R, l.scene, t, { data: l.data }); const word = p => R.texts.find(x => x.str.startsWith(p))?.str, pc = p => +(word(p) || '0 0').split(' ')[1].replace('%', ''); return { seen: pc('SEEN'), unseen: pc('UNSEEN'), says: R.texts.map(x => x.str) }; };
  test('every weight is one dot, drawn once', () => {
    const l = example('transformer'), R = recorder('episode', GpuLog); drawFrame(R, l.scene, 6, { data: l.data }); expect(R.stat.dots).toBe(997440);
    const D = unpack(l.data.transformer); expect(D.weights.length).toBe(997440); expect(D.meta.count).toBe(997440); expect(D.meta.answer.indexOf(Math.max(...D.meta.answer))).toBe(59);
    // the dots add up to the same total as the file, so no matrix is drawn twice or missed
    const total = R.calls.filter(c => c[0] === 'sheet').reduce((s, [, , b, off, n]) => { for (let i = 0; i < n; i++) s += b.d[off + i]; return s; }, 0); expect(total).toBe(D.weights.reduce((s, v) => s + v, 0));
  });
  test('the steps of the training run sit where the data puts them', () => {
    const l = example('descent'), R = recorder(), [a, b] = l.scene.shots[0].at; expect(l.scene.shots[0].steps).toEqual(['memorises', 'understands']);
    expect(at(R, l, a - .05).seen).toBeLessThan(90); expect(at(R, l, a + .02).seen).toBeGreaterThanOrEqual(90); expect(at(R, l, a).unseen).toBeLessThan(50);
    expect(at(R, l, b - .05).unseen).toBeLessThan(90); expect(at(R, l, b + .02).unseen).toBeGreaterThanOrEqual(90);
    const end = at(R, l, 15); expect(end).toMatchObject({ seen: 100, unseen: 100 }); expect(end.says).toContain('1500'); expect(end.says).toContain('59');
  });
  test('the four L-functions vanish to order 0, 1, 2 and 3', () => { const { meta } = unpack(example('rank').data.rank); meta.order.forEach((o, r) => expect(Math.abs(o - r)).toBeLessThan(1e-4)); meta.heights.forEach((h, r) => expect(h.length).toBe(r)); });
  test('the points really lie on the curve', () => { const { meta } = unpack(example('curve').data.curve); expect(meta.multiples.length).toBe(40); for (const [x, y] of meta.multiples) expect(Math.abs(y * y + y - x * x * x + x)).toBeLessThan(1e-9 * (1 + Math.abs(x) ** 3)); });
  test('nothing on screen claims a proof, and every source is named', () => { for (const s of raw('reel').shots) { expect(s.source.length).toBeGreaterThan(8); expect(JSON.stringify(s)).not.toMatch(/pro(of|ve)|conjecture|theorem/i); } });
  test('the data stays small', () => { const d = join(ROOT, 'assets/showpieces'); expect(readdirSync(d).reduce((s, f) => s + statSync(join(d, f)).size, 0)).toBeLessThan(6e6); });
});

describe('timing', () => {
  test('a move keeps its clock until a beat shifts it, then stays smooth and in order', () => {
    const from = [2, 5, 9]; for (const t of [0, 1.234, 7, 20]) expect(warp(t, from, from)).toBe(t);
    for (const to of [[4, 6, 20], [0, 1, 2], [2, 2, 2], [6, 6.5, 30]]) { let b = -1; for (let t = 0; t < 40; t += .02) { const v = warp(t, from, to); expect(v).toBeGreaterThanOrEqual(b - 1e-9); if (b >= 0 && to[0] > 3) expect(v - b).toBeLessThan(.4); b = v; } }
    [4, 6, 20].forEach((t, i) => expect(warp(t, from, [4, 6, 20])).toBeCloseTo(from[i], 9)); expect(warp(25, from, [4, 6, 20])).toBeCloseTo(14, 9);
  });
  const play = (name, beats, extra = {}) => { const p = file(name + '-beat.json', { ...raw(name), ...extra, beats }), l = load(p), R = recorder(); return t => { drawFrame(R, l.scene, t, { data: l.data }); return { words: R.texts.filter(x => x.show > .5).map(x => x.str), amber: R.passes.flatMap(p => [...p.data].filter((_, i) => i % 10 === 9)).filter(c => c % 2 === 1).length, strokes: R.stat.seg }; }; };
  test('every step has a name', () => { const names = q => PARTS[Object.keys(PARTS).find(k => k in q)].steps(q).map(s => s.name); expect(SHOWPIECES.map(n => names(raw(n)))).toEqual([['memorises', 'understands'], ['embed', 'layer 1', 'layer 2', 'answer'], ['curves', 'points', 'addition'], ['rank 0', 'rank 1', 'rank 2', 'rank 3'], ['shading', 'likeness', 'name'], ['shading', 'likeness', 'name']]); });
  test('descent reaches 90% when the voice says so', () => { const at = play('descent', { memorises: 9, understands: 14 }), pc = (t, k) => +at(t).words.find(w => w.startsWith(k)).split(' ')[1].replace('%', ''); expect(pc(8.8, 'SEEN')).toBeLessThan(90); expect(pc(9.05, 'SEEN')).toBeGreaterThanOrEqual(90); expect(pc(13.8, 'UNSEEN')).toBeLessThan(90); expect(pc(14.05, 'UNSEEN')).toBeGreaterThanOrEqual(90); });
  test('the transformer answers on its beat', () => { const at = play('transformer', { answer: 14 }); expect(at(13.9).words).not.toContain('59'); expect(at(15.2).words).toContain('59'); });
  test('one beat late in a picture stretches the lead-up, so nothing waits in the dark', () => {
    const beats = { descent: { understands: 14 }, transformer: { answer: 14 }, curve: { addition: 14 }, rank: { 'rank 3': 9 }, legendre: { name: 9 } };
    for (const [n, b] of Object.entries(beats)) { const l = load(file('late.json', { ...raw(n), beats: b })), q = l.scene.shots[0], i = q.steps.indexOf(Object.keys(b)[0]), d = PARTS[q.key].steps(q); q.at.slice(0, i).forEach((v, k) => expect(v).toBeCloseTo(d[k].at / d[i].at * Object.values(b)[0], 6)); expect([n, check(l.scene, 'episode', { font: FONT, data: l.data, fps: 2 }).problems]).toEqual([n, []]); }
  });
  test('the addition, a rank and a name wait for their beats', () => {
    const c = play('curve', { addition: 13 }); expect(c(12.9).amber).toBe(0); expect(c(14.5).amber).toBeGreaterThan(40);
    const r = play('rank', { 'rank 3': 8 }); expect(r(7.9).words).not.toContain('RANK 3'); expect(r(8.2).words).toContain('RANK 2'); expect(r(10.6).words).toContain('RANK 3');
    const p = play('legendre', { name: 7 }); expect(p(6.9).words).not.toContain('LEGENDRE'); expect(p(8.6).words).toContain('LEGENDRE');
  });
});

describe('scene files', () => {
  test('mistakes are explained', () => {
    expect(problems({ title: 'T', source: 's', portrait: 'gauss' })).toContain('"legendre" or "fourier"'); expect(problems({ title: 'T', portrait: 'fourier' })).toContain('credit the artist'); expect(problems({ title: 'T', source: 's', portrait: 7 })).toContain('portrait');
    file('odd.bin', new Uint8Array([1, 2, 3])); expect(problems({ title: 'T', source: 's', portrait: 'odd.bin' })).toContain('tools/engraving.py'); expect(problems({ title: 'T', source: 's', portrait: 'none.bin' })).toContain('cannot find');
    for (const [k, v] of [['descent', 'x'], ['transformer', 3], ['curve', '11.a1'], ['rank', 4]]) expect(problems({ title: 'T', source: 's', [k]: v })).toContain('must be'); expect(problems({ title: 'T', descent: 'edu-01' })).toContain('where they come from');
    expect(problems({ ...raw('curve'), short: { subtitle: 'x' } })).toContain('short'); expect(problems({ ...raw('curve'), short: 'x' })).toContain('short');
  });
  test('a face of your own is read from beside the scene', () => { file('mine.bin', readFileSync(join(ROOT, 'assets/showpieces/fourier.bin'))); const l = load(file('mine.json', { title: 'ME', source: 'after me', portrait: 'mine.bin' })); expect(check(l.scene, 'short', { font: FONT, data: l.data, fps: 2 }).problems).toEqual([]); });
  test('a Short can use other words', () => { const l = example('curve'), say = f => check(l.scene, f, { font: FONT, data: l.data, fps: 1 }).words.join(' '); expect(say('episode')).toContain('on the left is'); expect(say('short')).toContain('above is'); expect(say('short')).not.toContain('left'); });
  test('the reel runs its shots in order and is about 90 seconds', () => { const l = example('reel'); expect(l.scene.seconds).toBeGreaterThan(80); expect(l.scene.seconds).toBeLessThan(100); expect(l.scene.shots.map(s => (s.key === 'portrait' ? s.portrait : s.key))).toEqual(SHOWPIECES); expect(Object.keys(l.data).length).toBe(6); });
  test('a web page carries the data and can unpack it', async () => { const h = await html(example('reel'), 'web'), st = JSON.parse(h.match(/window\.BEAM = (.*);<\/script>/)[1]); expect(unpack(st.data.transformer).weights.length).toBe(997440); expect(unpack(st.data['portrait fourier']).meta.strokes).toBe(1141); for (const w of check(compile(raw('reel')), 'web', { font: FONT, data: st.data, fps: 1 }).words) for (const c of w) if (c !== '^' && c !== '_') expect(st.font[c]).toBeDefined(); });
});

describe('the checker', () => {
  const run = (draw, shots) => { PARTS.fault = { about: '', seconds: 5, validate() {}, steps: () => [], draw }; try { return check(compile(shots ? { shots: [{ fault: 1 }, { fault: 1 }] } : { fault: 1 }), 'episode', { font: FONT }).problems.join('\n'); } finally { delete PARTS.fault; } };
  const pass = v => (t, B) => { B.overlay(); B.text('BYE', { at: [900, 300 + v * t], size: 40, leaves: true }); B.text('STAY', { at: [100, 300], size: 40 }); };
  test('words the camera passes may leave after a second in view, but not sooner', () => { expect(run(pass(300))).toBe(''); expect(run(pass(1500))).toContain('"BYE" runs too close'); });
  test('a shot may start empty; staying empty is still caught', () => { const late = s => (t, B) => { if (t > s) { B.overlay(); B.text('HI', { at: [300, 300], size: 40 }); } }; expect(run(late(1), true)).toBe(''); expect(run(late(4), true)).toContain('empty'); });
});
