import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Recorder } from '../src/engine/recorder.js';
import { FORMATS, PARTS, SceneError, compile, drawFrame, exposure, findPhrase, schedule } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, ROOT, html, load } from '../src/host/page.js';
import { preview } from '../src/host/preview.js';
import { chromeArgs, muxArgs, plan } from '../src/host/render.js';

const dir = mkdtempSync(join(tmpdir(), 'beam-test-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (name, v) => { const p = join(dir, name); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); return p; };
const problems = (q, voices) => { try { compile(q, voices); return []; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems; } };
const bars = { title: 'T', source: 's', bars: [['a', 1], ['b', 2, 'hot']] }, flow = { title: 'T', flow: 'you > model > answer' };
const examples = readdirSync(join(ROOT, 'examples')).filter(f => f.endsWith('.json'));

describe('scene files', () => {
  test('every starter and example is valid and clean in every format', () => {
    for (const k in PARTS) { const p = file(k + '.json', PARTS[k].starter), l = load(p); for (const f in FORMATS) expect([k, f, check(l.scene, f, { font: FONT, data: l.data, fps: 4 }).problems]).toEqual([k, f, []]); }
    for (const e of examples) { const l = load(join(ROOT, 'examples', e)); for (const f in FORMATS) expect([e, f, check(l.scene, f, { font: FONT, data: l.data, fps: 4 }).problems]).toEqual([e, f, []]); }
  }, 120000);
  test('mistakes are named, all at once, with a suggestion', () => {
    const p = problems({ titel: 'x', bars: [['a', 1], ['b', -2]], illustrative: true }).join('\n');
    expect(p).toContain('Did you mean "title"?'); expect(p).toContain('bars[1]');
    expect(problems({ title: 'x' })[0]).toContain('no part found'); expect(problems({ ...bars, ...flow })[0]).toContain('pick one part'); expect(problems([])[0]).toContain('JSON object'); expect(problems(null)[0]).toContain('JSON object');
  });
  test('measured values need a source, or say they are made up', () => {
    const { source, ...none } = bars; expect(problems(none).join()).toContain('where they come from');
    expect(compile({ ...none, illustrative: true }).shots[0].source).toBe('ILLUSTRATION, NOT MEASURED'); expect(problems({ ...bars, illustrative: true }).join()).toContain('not both');
  });
  test('a flow must place every box it visits', () => {
    expect(problems({ ...flow, boxes: { you: [0, 0], model: [1, 0] } }).join()).toContain('boxes.answer'); expect(problems({ ...flow, boxes: { you: [0, 0], model: [0, 0], answer: [1, 0] } }).join()).toContain('sits on top of'); expect(problems({ flow: 'a > a' }).join()).toContain('points at itself');
  });
  test('shots play one after another', () => { const s = compile({ shots: [{ ...bars, seconds: 5 }, { ...flow, seconds: 9 }] }); expect(s.seconds).toBe(14); expect(s.shots[1].start).toBe(5); expect(problems({ shots: [bars, { title: 'x' }] })[0]).toStartWith('shot 2:'); });
});

describe('beats', () => {
  const voice = [{ text: 'Old model first.', start_s: 0, end_s: 4 }, { text: 'Now the new model, twice the bill.', start_s: 4, end_s: 10, speech_start_s: 0, speech_end_s: 5 }];
  test('a phrase is found in its line', () => { const t = findPhrase(voice, 'twice the bill'); expect(t).toBeGreaterThan(6); expect(t).toBeLessThan(8); expect(findPhrase(voice, 'NOW')).toBe(4); });
  test('missing and repeated phrases are errors', () => { expect(() => findPhrase(voice, 'banana')).toThrow('nobody says'); expect(() => findPhrase(voice, 'model')).toThrow('lines 1, 2'); expect(findPhrase(voice, 'model', 1)).toBeLessThan(4); });
  test('steps land on their words', () => { const s = compile({ ...bars, voice: 'v', beats: { a: { says: 'old model' }, b: { says: 'twice the bill' } } }, { v: voice }).shots[0]; expect(s.at[0]).toBe(0); expect(s.at[1]).toBeCloseTo(findPhrase(voice, 'twice the bill'), 6); expect(s.seconds).toBeGreaterThan(s.at[1] + 1.4); });
  test('unpinned steps fill in around the pins, in order', () => { const at = schedule([{ at: 1 }, { at: 2 }, { at: 3 }, { at: 4 }], { 1: 5, 3: 9 }); expect(at).toEqual([4, 5, 7, 9]); });
  test('bad beats are explained', () => { expect(problems({ ...bars, beats: { c: 1 } })[0]).toContain('Steps are: a, b'); expect(problems({ ...bars, beats: { a: 4, b: 2 } })[0]).toContain('would appear before'); expect(problems({ ...bars, beats: { b: { says: 'x' } } })[0]).toContain('needs "voice"'); expect(problems({ ...bars, seconds: 3, beats: { b: 6 } })[0]).toContain('needs at least'); });
  test('a repeated flow stop can be pinned', () => { expect(compile({ flow: 'a > b > a > c', beats: { 'a#2': 6 } }).shots[0].at[2]).toBe(6); });
});

describe('the checker catches planted faults', () => {
  const run = (draw, format = 'episode') => { PARTS.fault = { about: '', seconds: 4, validate() {}, steps: () => [], draw }; try { return check(compile({ fault: 1 }), format, { font: FONT }).problems.join('\n'); } finally { delete PARTS.fault; } };
  const word = (B, s, o) => { B.overlay(); B.text(s, { at: [300, 300], size: 40, ...o }); };
  test('nothing wrong', () => expect(run((t, B) => word(B, 'FINE'))).toBe(''));
  test('overlap', () => expect(run((t, B) => { word(B, 'ONE'); word(B, 'TWO', { at: [310, 310] }); })).toContain('overlap'));
  test('too small', () => expect(run((t, B) => word(B, 'TINY', { size: 14 }))).toContain('smallest readable'));
  test('off the edge', () => expect(run((t, B) => word(B, 'GONE', { at: [1880, 300] }))).toContain('edge'));
  test('under the phone buttons', () => expect(run((t, B) => word(B, 'LOW', { at: [60, 1000] }), 'short')).toContain('buttons'));
  test('a missing letter', () => expect(run((t, B) => word(B, 'A漢'))).toContain('has no "漢"'));
  test('a broken stroke', () => expect(run((t, B) => { word(B, 'A'); B.seg(0, NaN, 0, 1, 1, 0, 1, 1); })).toContain('no position'));
  test('an empty picture', () => expect(run(() => {})).toContain('empty'));
  test('flashing', () => expect(run((t, B) => { word(B, 'A'); if (Math.floor(t * 10) % 2) B.seg(0, 500, 0, 1900, 500, 0, 9, 9, 5); })).toContain('flashes'));
  test('text that appears only near the end is still seen', () => expect(run((t, B) => { word(B, 'A'); if (t > 3.8) word(B, 'LATE', { size: 10, at: [600, 600] }); })).toContain('LATE'));
});

describe('the picture', () => {
  // stroke totals recorded from the approved look test (spike 018), where the port matched it exactly
  const golden = JSON.parse(readFileSync(join(ROOT, 'test/golden.json'), 'utf8'));
  test('approved scenes draw the same strokes as when they were approved', () => {
    for (const [name, frames] of Object.entries(golden)) { const l = load(join(ROOT, 'examples', name + '.json')), R = new Recorder(); R.font = FONT; for (const g of frames) { drawFrame(R, l.scene, g.t, { data: l.data }); const p = R.passes.map(x => x.n), s = R.passes.flatMap(x => x.sum); expect([name, g.t, p]).toEqual([name, g.t, g.n]); s.forEach((v, i) => expect(Math.abs(v - g.sum[i])).toBeLessThan(.02 + Math.abs(v) * 1e-5)); } }
  });
  test('a frame does not depend on the frames before it', () => { const s = compile(flow), a = new Recorder(), b = new Recorder(); a.font = b.font = FONT; for (const t of [0, 3, 7]) drawFrame(a, s, t); drawFrame(a, s, 5); drawFrame(b, s, 5); expect(a.passes).toEqual(b.passes); });
  test('numbers never count up: a bar shows its final value or none', () => { const s = compile({ ...bars, decimals: 1 }), R = new Recorder(); R.font = FONT; for (let t = 0; t < 9; t += .05) { drawFrame(R, s, t); for (const x of R.texts) if (/^\d/.test(x.str)) expect(['1.0', '2.0']).toContain(x.str); } });
  test('it fades in and out', () => { expect(exposure(0, 9)).toBe(0); expect(exposure(4, 9)).toBe(1); expect(exposure(9, 9)).toBeLessThan(.05); });
});

describe('pages and clips', () => {
  test('a page carries everything and cannot be broken by its own text', async () => {
    const h = await html(load(file('x.json', { ...bars, title: '</script><b>&', sub: '$& __CODE__' })), 'web');
    expect(h.match(/<\/script>/g).length).toBe(2); expect(h).not.toMatch(/(src|href)=["']?http/); expect(h).toContain('$\u0026 __CODE__'); expect(h).toContain('&lt;/script&gt;&lt;b&gt;&amp;');
  });
  test('the web page has every letter the scene can write', async () => { const l = load(join(ROOT, 'examples/cost.json')), h = await html(l, 'web'), st = JSON.parse(h.match(/window\.BEAM = (.*);<\/script>/)[1]); for (const w of check(l.scene, 'web', { font: FONT }).words) for (const c of w) expect(st.font[c]).toBeDefined(); });
  test('render plans', () => {
    const s = compile(flow); expect(plan(s, 'episode', {})).toMatchObject({ w: 1920, h: 1080, frames: s.seconds * 30, codec: 'avc1.640033' }); expect(plan(s, 'episode', { scale: 2 })).toMatchObject({ w: 3840, codec: 'avc1.640034' }); expect(plan(s, 'still', { at: 99 }).at).toBe(s.seconds);
    expect(muxArgs('a', 30, 'b')).toContain('setts=ts=N/(30*TB)'); expect(muxArgs('a', 30, 'b')).toContain('copy'); expect(muxArgs('a', 30, 'b', null, true).join(' ')).toContain('out_range=tv'); expect(chromeArgs('p', 'darwin')).toContain('--use-angle=metal'); expect(chromeArgs('p', 'win32', false)).toContain('--use-angle=vulkan'); expect(chromeArgs('p', 'win32', true)).not.toContain('--use-angle=vulkan');
  });
  test('preview serves the page, updates on save and keeps going after a mistake', async () => {
    const p = file('live.json', flow), v = preview(p, { port: 0, log() {} });
    try {
      expect(await (await fetch(v.url)).text()).toContain('window.BEAM'); expect((await fetch(v.url + 'package.json')).status).toBe(404); expect((await fetch(v.url, { headers: { host: 'evil.example' } })).status).toBe(403);
      const r = (await fetch(v.url + 'events')).body.getReader(), next = async () => JSON.parse(new TextDecoder().decode((await r.read()).value).slice(6)); await next();
      writeFileSync(p, '{ oops'); expect((await next()).error).toContain('not valid JSON'); await Bun.sleep(80);
      writeFileSync(p, JSON.stringify({ ...flow, title: 'NEW' })); expect((await next()).scene.shots[0].title).toBe('NEW'); await r.cancel();
    } finally { v.stop(); }
  });
});

describe('the command line', () => {
  const beam = (...a) => { const r = Bun.spawnSync(['bun', join(ROOT, 'bin/beam.js'), ...a], { cwd: dir }); return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() }; };
  test('new, check, dry run', () => { expect(beam('new', 'flow', 'mine.json').code).toBe(0); expect(beam('new', 'flow', 'mine.json').out).toContain('already exists'); expect(beam('check', 'mine.json')).toMatchObject({ code: 0 }); expect(JSON.parse(beam('render', 'mine.json', '--for', 'short', '--dry-run').out.split('\n').slice(1).join('\n'))).toMatchObject({ w: 1080, h: 1920, out: 'mine.short.mp4' }); });
  test('bad input exits 2, a failed check exits 1', () => { expect(beam('render', 'none.json').code).toBe(2); expect(beam('render', 'mine.json', '--for', 'tv').code).toBe(2); expect(beam('dance').code).toBe(2); file('bad.json', { title: 'x' }); expect(beam('check', 'bad.json').code).toBe(1); });
  test('a scene that fails its check is not rendered', () => { file('long.json', { ...flow, title: 'A TITLE THAT GOES ON AND ON AND ON WELL PAST THE RIGHT HAND EDGE OF THE PICTURE AND KEEPS GOING' }); const r = beam('render', 'long.json', '--dry-run'); expect(r.code).toBe(1); expect(r.out).toContain('edge'); });
});
