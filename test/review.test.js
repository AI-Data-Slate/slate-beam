// Faults an outside review found. Each test is the input that used to go wrong.
import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PARTS, SceneError, compile, drawFrame } from '../src/scene.js';
import { Recorder } from '../src/engine/recorder.js';
import { check } from '../src/check.js';
import { parseSvg } from '../src/svg.js';
import { FONT, ROOT, html, load } from '../src/host/page.js';
import { plan } from '../src/host/render.js';
import { preview } from '../src/host/preview.js';

const dir = mkdtempSync(join(tmpdir(), 'beam-review-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (name, v) => { const p = join(dir, name); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); return p; };
const why = f => { try { f(); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const bars = (B, more = {}) => ({ title: 'T', source: 's', bars: B, ...more }), two = [['a', 1], ['b', 2]], flow = { title: 'T', flow: 'a > b > c' };
const beam = (args, env = {}) => { const r = Bun.spawnSync([process.execPath, join(ROOT, 'bin/beam.js'), ...args], { cwd: dir, env: { ...process.env, ...env } }); return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() }; };
const state = async (l, f = 'web') => JSON.parse((await html(l, f)).match(/window\.BEAM = (.*);<\/script>/)[1]);

describe('words', () => {
  test('a page carries the letters a part makes by changing case', async () => { for (const [f, need] of [['café > résumé > ñandú', 'ÉÑÚ'], ['α > β > γ', 'ΑΒΓ']]) { const { font } = await state({ scene: compile({ flow: f }), data: {} }); for (const c of need) expect([c, c in font]).toEqual([c, true]); } });
  test('a single _ or ^ is refused wherever it would shrink the rest', () => {
    for (const q of [{ flow: 'agent > read_file > answer' }, bars([['gpt_4', 1], ['b', 2]]), bars(two, { source: 'runs/eval_results.json' }), bars(two, { title: 'A_B' }), bars(two, { sub: 'x^2' }), bars(two, { suffix: '_x' }), bars(two, { short: { sub: 'a_b' } })]) expect(why(() => compile(q))).toContain('has a single');
    expect(why(() => compile({ flow: 'x_1_ > y^2^' }))).toBe('');
  });
  test('author notes and voice paths stay out of exported pages', async () => { file('v.json', [{ text: 'hello there', start_s: 0, end_s: 1 }]); const page = await html(load(file('n.json', { ...flow, notes: 'SECRET-NOTE', voice: 'v.json', beats: { a: 1.5 } })), 'web'); expect(page).not.toContain('SECRET-NOTE'); expect(page).not.toContain('v.json'); });
});

describe('numbers', () => {
  test('numbers in quotes are refused, not glued together', () => {
    expect(why(() => compile({ shots: [bars(two, { seconds: '9' }), bars(two)] }))).toContain('seconds: must be a number'); for (const s of ['0.5', NaN]) expect(why(() => compile({ ...flow, voice_start: s }))).toContain('voice_start'); expect(why(() => compile({ shots: [flow], voice_start: '1' }))).toContain('voice_start');
    for (const q of [bars(two, { orbit: 'wide' }), { ...flow, orbit: 'wide' }, bars(two, { orbit: 720 })]) expect(why(() => compile(q))).toContain('orbit'); expect(why(() => compile({ ...flow, beats: { c: 1e999 } }))).toContain('beats.c');
  });
  test('a word without a position is reported', () => { const was = PARTS.bars.draw; try { PARTS.bars.draw = (t, B) => { B.camera({ eye: [NaN, -5, 0], at: [0, 0, 0] }); B.text('lost', { at: [0, 0, 0], right: [1, 0, 0], up: [0, 0, 1], size: .2 }); }; expect(check(compile(bars(two)), 'episode', { font: FONT, fps: 1 }).problems.join()).toContain('no position'); } finally { PARTS.bars.draw = was; } });
  test('bars that differ never carry the same number', () => {
    const shown = q => { const s = compile(q), R = new Recorder(1920, 1080); R.font = FONT; drawFrame(R, s, s.seconds * .9); return R.texts.map(x => x.str); };
    expect(shown(bars([['a', .04], ['b', .049]]))).toEqual(expect.arrayContaining(['0.04', '0.05'])); expect(shown(bars([['a', 41.5], ['b', 78.2]]))).toEqual(expect.arrayContaining(['41.5', '78.2'])); expect(shown(bars([['a', 0], ['b', 3]]))).toContain('0.0');
    expect(why(() => compile(bars([['a', .04], ['b', .049]], { decimals: 1 })))).toContain('would both read "0.0"'); expect(why(() => compile(bars([['a', 1e-9], ['b', 5]])))).toContain('smaller unit');
  });
  test('seen sums read 100% only when every one is right', () => { const l = load(join(ROOT, 'examples/descent.json')), R = new Recorder(1920, 1080); R.font = FONT; for (let t = 1; t < 16; t += .1) { drawFrame(R, l.scene, t, { data: l.data }); const step = +R.texts.find(x => /^\d{4}$/.test(x.str)).str; if (step < 875) expect([step, R.texts.some(x => x.str === 'SEEN 100%')]).toEqual([step, false]); } expect(R.texts.some(x => x.str === 'SEEN 100%')).toBe(true); });
});

describe('timing', () => {
  test('one broken shot does not blame the shots after it', () => {
    const v = { v: [{ text: 'first words', start_s: 1, end_s: 2 }, { text: 'second words', start_s: 12, end_s: 13 }] }, shot = (says, more) => ({ ...flow, beats: { a: { says } }, ...more });
    expect(why(() => compile({ voice: 'v', shots: [shot('wrong words'), shot('second words', { seconds: 9 }), { ...flow, seconds: 9 }] }, v)).split('\n')).toEqual(['shot 1: beats.a: nobody says "wrong words" in the voice file']);
    expect(compile({ voice: 'v', shots: [{ ...flow, seconds: 10 }, shot('second words')] }, v).shots[1].at[0]).toBeCloseTo(2, 6);
  });
  test('a flow that is too short says only that, and the time it names works', () => { const m = why(() => compile({ ...flow, seconds: 2 })); expect(m.split('\n').length).toBe(1); const need = +m.match(/at least ([\d.]+)/)[1]; expect(why(() => compile({ ...flow, seconds: need }))).toBe(''); });
  test('a forgotten voice_start is named instead of making a clip of many minutes', () => { expect(why(() => compile({ ...flow, voice: 'v', beats: { a: { says: 'late' } } }, { v: [{ text: 'late', start_s: 900, end_s: 901 }] }))).toContain('voice_start'); expect(why(() => compile({ shots: [{ ...flow, voice_start: 3 }] }))).toContain('goes with the "voice"'); });
  test('shots can be named scene files, each with its own folder and voice clock', () => {
    mkdirSync(join(dir, 'sub'), { recursive: true }); file('sub/d.svg', '<svg viewBox="0 0 10 10"><path d="M0 0H9" stroke="red"/></svg>'); file('sub/v.json', [{ text: 'go now', start_s: 7, end_s: 8 }]);
    file('sub/one.json', { svg: 'd.svg' }); file('sub/two.json', { ...flow, voice: 'v.json', voice_start: 5, beats: { a: { says: 'go now' } } }); const l = load(file('all.json', { shots: ['sub/one.json', 'sub/two.json', bars(two)] }));
    expect(l.scene.shots.map(s => s.key)).toEqual(['svg', 'flow', 'bars']); expect(l.scene.shots[1].at[0]).toBeCloseTo(2, 6); expect(l.watch.filter(w => w.includes('/sub/')).length).toBe(4);
    file('d.svg', '<svg viewBox="0 0 10 10"><path d="M0 0V9" stroke="red"/></svg>'); expect(why(() => load(file('two.json', { shots: ['sub/one.json', { svg: 'd.svg' }] })))).toContain('same name'); expect(why(() => load(file('nest.json', { shots: ['all.json'] })))).toContain('several shots itself');
  });
});

describe('drawings', () => {
  const lines = (body, attr = 'viewBox="0 0 200 200"') => parseSvg(`<svg ${attr}>${body}</svg>`), round = p => p.map(q => q.map(v => Math.round(v * 100) / 100 + 0));
  test('a small file cannot keep the tool busy', () => {
    const far = 'M' + Array.from({ length: 4000 }, (_, i) => `${1e4 + i} ${1e4 + i % 2}`).join('L'), uses = '<use href="#a"/>'.repeat(2000), t0 = performance.now();
    for (const s of [`<defs><marker id="m"/><path id="a" d="${far}" stroke="red" marker-mid="url(#m)"/></defs>${uses}`, `<defs><polyline id="a" points="${far.replace(/[ML]/g, ' ')}" stroke="red" marker-mid="url(#m)"/><marker id="m"/></defs>${uses}`, `<style>${Array.from({ length: 1900 }, (_, i) => `.c${i}{fill:red}`).join('')}</style><defs><g id="a" class="${Array.from({ length: 1900 }, (_, i) => 'c' + i).join(' ')}"/></defs>${uses}`, `<defs><text id="a" x="9999" y="9999">${'x'.repeat(50000)}</text></defs>${uses}`]) expect(() => lines(s)).toThrow('too much work');
    expect(performance.now() - t0).toBeLessThan(5000);
  });
  test('transform-origin moves the turning point', () => {
    const sq = o => round(lines(`<rect x="50" y="50" width="20" height="20" stroke="red" transform="rotate(90)" style="transform-origin:${o}"/>`).lines[0].p)[0]; expect(sq('60px 60px')).toEqual([70, 50]); expect(sq('center')).toEqual([150, 50]); expect(sq('30% 30%')).toEqual([70, 50]);
    expect(lines('<rect width="9" height="9" stroke="red" transform="scale(2)" style="transform-origin:center;transform-box:fill-box"/>').lost).toEqual({ 'transform-box': 1 });
  });
  test('an arrowhead is cut at its own edge and ignores a repeated last point', () => {
    const head = (d, more = '') => lines(`<marker id="m" viewBox="0 0 10 10" refX="0" refY="5" markerWidth="10" markerHeight="10" orient="auto" ${more}><path d="M0 5H30" stroke="red"/></marker><path d="${d}" stroke="red" fill="none" marker-end="url(#m)"/>`).lines.map(l => round(l.p)).find(p => p[0][0] === 100 && p[0][1] === 100);
    expect(head('M20 100H100')).toEqual([[100, 100], [110, 100]]); expect(head('M20 100H100', 'overflow="visible"')).toEqual([[100, 100], [130, 100]]); expect(head('M100 20V100V100')).toEqual([[100, 100], [100, 110]]);
  });
  test('something that is not a file is refused', () => { mkdirSync(join(dir, 'folder.svg'), { recursive: true }); expect(why(() => load(file('p.json', { svg: 'folder.svg' })))).toContain('not a file'); if (process.platform !== 'win32') { Bun.spawnSync(['mkfifo', join(dir, 'pipe.svg')]); expect(why(() => load(file('p.json', { svg: 'pipe.svg' })))).toContain('not a file'); rmSync(join(dir, 'pipe.svg')); } });
});

describe('tools', () => {
  test('a preview recovers when a broken drawing is fixed', async () => {
    file('live.svg', '<svg'); const p = preview(file('live.json', { svg: 'live.svg' }), { port: 0, log() {} }); try { expect(p.state().error).toBeDefined(); await Bun.sleep(50); file('live.svg', '<svg viewBox="0 0 9 9"><path d="M0 0H9" stroke="red"/></svg>'); for (let i = 0; i < 40 && p.state().error; i++) await Bun.sleep(50); expect(p.state().error).toBeUndefined(); expect((await fetch(p.url)).status).toBe(200); } finally { p.stop(); }
  });
  test('sizes and lengths that cannot be saved are refused before any work', () => { const s = compile({ ...flow, seconds: 180 }); expect(() => plan(s, 'still', { size: '7680x4320', scale: 4 })).toThrow('too big'); expect(() => plan(s, 'episode', { scale: 4 })).toThrow('too big'); expect(() => plan(s, 'episode', { scale: 2 })).toThrow('in parts of'); expect(plan(compile({ ...flow, seconds: 90 }), 'episode', { scale: 2 })).toMatchObject({ w: 3840, h: 2160 }); });
  test('the command line names odd input', () => {
    file('ok.json', flow); expect(beam(['new', 'constructor']).code).toBe(2); expect(beam(['check', 'ok.json', '--for', 'constructor']).code).toBe(2); expect(beam(['render', 'ok.json', 'live.json', '--dry-run']).out).toContain('one file at a time'); expect(beam(['render', 'ok.json', '--for', 'episode,short', '--dry-run']).out).toContain('one format at a time');
    file('null.json', [null]); file('bad.json', { ...flow, voice: 'null.json' }); const r = beam(['check', 'bad.json', 'ok.json']); expect(r.out).toContain('must be a list of lines'); expect(r.out).toContain('ok.json (episode): ok'); file('index.json', flow); expect(beam(['gallery', 'index.json']).out).toContain('rename it');
  });
  test('check covers several formats and shows the clock', () => { const r = beam(['check', 'ok.json', '--for', 'episode,short', '--for', 'glass']); expect(r.code).toBe(0); for (const w of ['(episode): ok', '(short): ok', '(glass): ok', 's long. Steps: a 2.0-3.2']) expect(r.out).toContain(w); file('ill.json', bars(two, { source: undefined, illustrative: true })); expect(beam(['check', 'ill.json', '--for', 'glass']).out).toContain('ILLUSTRATION, NOT MEASURED'); });
  // a stand-in for Chrome that never answers: nothing is drawn here
  test.skipIf(process.platform === 'win32')('stopping a render leaves nothing behind', async () => {
    const tmp = join(dir, 'tmp'), fake = file('fake-chrome', '#!/bin/sh\necho $$ > "$PID_FILE"\nexec sleep 60\n'), pid = join(dir, 'pid'); mkdirSync(tmp); Bun.spawnSync(['chmod', '+x', fake]); const env = { ...process.env, TMPDIR: tmp, BEAM_CHROME: fake, PID_FILE: pid };
    const r = Bun.spawn([process.execPath, join(ROOT, 'bin/beam.js'), 'render', 'ok.json', '--for', 'still'], { cwd: dir, env, stdout: 'ignore', stderr: 'ignore' }); for (let i = 0; i < 100 && !existsSync(pid); i++) await Bun.sleep(50); await Bun.sleep(100); const id = +(await Bun.file(pid).text()); expect(readdirSync(tmp).length).toBeGreaterThan(0);
    r.kill('SIGTERM'); await r.exited; await Bun.sleep(200); expect(readdirSync(tmp).filter(f => f.startsWith('beam-'))).toEqual([]); expect(() => process.kill(id, 0)).toThrow();
  });
});
