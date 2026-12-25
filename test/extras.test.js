import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FORMATS, SceneError, compile, drawFrame, sized } from '../src/scene.js';
import { Recorder } from '../src/engine/recorder.js';
import { check } from '../src/check.js';
import { drawing, soundtrack, wav } from '../src/sound.js';
import { gallery } from '../src/host/gallery.js';
import { muxArgs, plan } from '../src/host/render.js';
import { FONT, ROOT } from '../src/host/page.js';

const dir = mkdtempSync(join(tmpdir(), 'beam-extra-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
const q = { title: 'T', source: 's', seconds: 6, bars: [['a', 1], ['b', 2]], beats: { a: 1, b: 3 } }, db = v => 20 * Math.log10(v), rms = (x, a = 0, b = x.length) => Math.sqrt(x.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a));

test('a picture without its words keeps every other stroke', () => {
  const s = compile(q), draw = mute => { const R = new Recorder(); R.font = FONT; R.mute = mute; drawFrame(R, s, 5); return R; }, a = draw(false), b = draw(true);
  expect(a.texts.length).toBeGreaterThan(2); expect(b.texts).toEqual([]); expect(b.stat.seg).toBeGreaterThan(0); expect(b.stat.seg).toBeLessThan(a.stat.seg);
  for (const align of [undefined, 'center', 'right']) { const o = { at: [0, 0], size: 40, track: .1, align }; expect(b.text('A^2^b', o)).toBeCloseTo(a.text('A^2^b', o), 6); } // whatever is laid out after a word stays where it was
});

describe('sound', () => {
  const s = compile(q), R = 16000, a = soundtrack(s, { font: FONT, rate: R });
  test('it is as long as the picture, at a steady level, and never clips', () => { expect(a.L.length).toBe(6 * R); expect(db(rms(a.L))).toBeGreaterThan(-26); expect(db(rms(a.L))).toBeLessThan(-20); for (const c of [a.L, a.R]) for (const v of c) if (!(Math.abs(v) < .95)) throw new Error('peak ' + v); });
  test('it starts and ends in silence', () => { expect(Math.abs(a.L[0])).toBeLessThan(1e-3); expect(Math.abs(a.L[a.L.length - 1])).toBeLessThan(1e-3); });
  test('a note lands with its step', () => { // energy near the first note's pitch, just before and just after the step
    const tone = (from, f) => { let c = 0, d = 0; for (let i = 0; i < R * .25; i++) { const v = a.L[Math.round(from * R) + i], w = 2 * Math.PI * f * i / R; c += v * Math.cos(w); d += v * Math.sin(w); } return Math.hypot(c, d); };
    expect(tone(1.02, 220)).toBeGreaterThan(4 * tone(.7, 220)); expect(tone(3.02, 261.63)).toBeGreaterThan(4 * tone(2.7, 261.63)); });
  test('the pen is heard only while something is being drawn', () => { const p = drawing(s, { font: FONT }); expect(Math.max(...p.slice(30, 66))).toBeGreaterThan(.5); expect(Math.max(...p.slice(165))).toBeLessThan(.05); });
  test('the same scene always sounds the same', () => expect(soundtrack(s, { font: FONT, rate: R }).L).toEqual(a.L));
  test('the WAV header matches its contents', () => { const b = wav(a); expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12)).toBe('RIFFWAVE'); expect(b.readUInt32LE(24)).toBe(R); expect(b.readUInt32LE(40)).toBe(b.length - 44); expect(b.length).toBe(44 + 6 * R * 4); });
  test('a clip with sound copies the picture and adds the track', () => { expect(muxArgs('a', 30, 'o', 's.wav').join(' ')).toContain('-i s.wav -map 0:v -map 1:a -c:v copy -c:a aac'); expect(muxArgs('a', 30, 'o')).not.toContain('-map'); });
});

describe('sizes', () => {
  test('an exact size is planned and checked', () => { const s = compile(q); expect(plan(s, 'glass', { size: '1180x640' })).toMatchObject({ w: 1180, h: 640, clip: true, hold: true }); expect(plan(s, 'episode', {}).hold).toBe(false); for (const size of ['1180x640', '900x900', '640x1180']) expect([size, check(s, 'glass', { font: FONT, size, fps: 4 }).problems]).toEqual([size, []]); });
  test('odd, tiny and garbled sizes are refused', () => { for (const x of ['1181x640', '10x10', 'big', '1180x', '99999x99998']) expect(() => sized('glass', x)).toThrow(SceneError); });
  test('scaled clips always have even sides', () => { const p = plan(compile(q), 'glass', { size: '1182x642', scale: .5 }); expect([p.w % 2, p.h % 2]).toEqual([0, 0]); });
});

test('on a tall lettering card the small line sits centred right under the big words', () => {
  const F = FORMATS.short; for (const words of [['ONE LINE'], ['WHICH BSD IS', 'WORTH $1 MILLION?'], ['WHAT THE HECK IS', 'OPENAI’S ARITHMETIC', 'TENSOR GEOMETRY?']]) {
    const s = compile({ words, sub: 'BSD: Birch and Swinnerton-Dyer', seconds: 9 }), R = new Recorder(F.w, F.h); R.font = FONT;
    for (const t of [2, 5, 8]) { drawFrame(R, s, t); const box = w => R.texts.filter(x => x.str === w).at(-1).box, low = box(words.at(-1)), sub = box(s.shots[0].sub);
      expect(sub[1]).toBeGreaterThan(low[3]); expect(sub[1] - low[3]).toBeLessThan(45); expect(Math.abs((sub[0] + sub[2]) / 2 - R.pageW / 2)).toBeLessThan(2); expect(sub[0]).toBeGreaterThan(20); }
  }
});

test('text that is still there when its picture goes must have had time to be read', () => {
  const late = (q, f = 'episode') => check(compile(q), f, { font: FONT }).hurried.join(' ');
  expect(late({ words: ['TWO EGGS'], sub: 'which triangles exist', seconds: 3 })).toBe('');
  expect(late({ words: ['TWO EGGS'], sub: 'counting dots settles a thousand-year-old question, if the proof stands', seconds: 3 })).toMatch(/counting dots.* has 1\.\d s .* needs 3\.0/);
  expect(late({ clock: '37.a1', primes: [5, 7], source: 'a long line of small print that nobody has the time to read', seconds: 12 })).toBe('');
  expect(late({ share: [2, 3], source: 's' })).not.toContain('bit'); // it flips between 1 and 0: a counter, in three places at once
});

test('the gallery links to a page for every scene', async () => {
  const files = ['cost', 'agent'].map(n => join(ROOT, 'examples', n + '.json')), made = await gallery(files, dir), index = readFileSync(join(dir, 'index.html'), 'utf8');
  expect(made.map(m => m.id)).toEqual(['cost', 'agent']); for (const m of made) { expect(readdirSync(dir)).toContain(m.id + '.html'); expect(index).toContain(`href="${m.id}.html"`); } expect(gallery([files[0], files[0]], dir)).rejects.toThrow('rename one');
});
