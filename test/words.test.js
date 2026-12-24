import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Recorder } from '../src/engine/recorder.js';
import { FORMATS, PARTS, SceneError, compile, drawFrame } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, ROOT, html, load } from '../src/host/page.js';
import { page } from '../src/layout.js';
import { agrees, column, parseFormula } from '../src/formula.js';
import { LIMITS, apply, numbers, parseSvg, parseXml, path, transform } from '../src/svg.js';
import { NO_GLYPH, pieces, plan, written } from '../src/parts/equation.js';
import { CELL, fold, layout as cells } from '../src/parts/terminal.js';
import { layout as card } from '../src/parts/quote.js';

const dir = mkdtempSync(join(tmpdir(), 'beam-words-')); afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (name, v) => { const p = join(dir, name); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); return p; };
const problems = q => { try { compile(q); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const loadProblems = q => { try { load(file('q.json', q)); return ''; } catch (e) { if (!(e instanceof SceneError)) throw e; return e.problems.join('\n'); } };
const at = (l, t, f = 'episode') => { const F = FORMATS[f], R = new Recorder(F.w, F.h, { keep: true }); R.font = FONT; drawFrame(R, l.scene || l, t, { clean: F.clean, hold: true, data: l.data }); return R; };
const near = (got, want, digits = 6) => { expect(got.length).toBe(want.length); got.forEach((v, i) => Array.isArray(v) ? near(v, want[i], digits) : expect(v).toBeCloseTo(want[i], digits)); };
const amber = R => R.passes.flatMap(p => { const out = []; for (let i = 9; i < p.data.length; i += 10) out.push(p.data[i]); return out; }).filter(c => c === 1 || c === 3).length;
const NEW = ['equation', 'quote', 'terminal', 'svg'], EXAMPLES = { equation: 'downhill', quote: 'testing', terminal: 'first-chart', svg: 'cache' };

describe('every word part', () => {
  test('has an example that uses it', () => { for (const k of NEW) expect(Object.keys(JSON.parse(readFileSync(join(ROOT, `examples/${EXAMPLES[k]}.json`), 'utf8')))).toContain(k); });
  for (const f of ['episode', 'short', 'glass']) test(`stays readable and apart for the whole scene: ${f}`, () => {
    for (const k of NEW) for (const l of [load(join(ROOT, `examples/${EXAMPLES[k]}.json`)), load(file('s.json', PARTS[k].starter))]) {
      const F = FORMATS[f], P = page({ pageW: 1080 * F.w / F.h }, F.clean); expect([k, check(l.scene, f, { font: FONT, data: l.data, fps: 6 }).problems]).toEqual([k, []]);
      for (const t of [0, .5, 1]) for (const x of at(l, l.scene.seconds * t, f).texts.filter(x => !x.flat)) { expect(x.size).toBeGreaterThanOrEqual(P.min); expect(x.box[0]).toBeGreaterThanOrEqual(P.body[0] - 1); expect(x.box[2]).toBeLessThanOrEqual(P.body[2] + 1); expect(x.box[1]).toBeGreaterThanOrEqual(P.body[1] - 1); expect(x.box[3]).toBeLessThanOrEqual(P.body[3] + 1); }
    }
  }, 60000);
  test('a frame does not depend on the frames before it', () => { for (const k of NEW) { const l = load(join(ROOT, `examples/${EXAMPLES[k]}.json`)), R = new Recorder(); R.font = FONT; for (const t of [0, 2, l.scene.seconds]) drawFrame(R, l.scene, t, { data: l.data }); drawFrame(R, l.scene, 3, { data: l.data }); expect(R.passes.map(p => p.sum)).toEqual((() => { const S = new Recorder(); S.font = FONT; drawFrame(S, l.scene, 3, { data: l.data }); return S.passes.map(p => p.sum); })()); } });
  test('the camera moves, and there is something behind the words', () => { for (const k of NEW) { const l = load(join(ROOT, `examples/${EXAMPLES[k]}.json`)), T = l.scene.seconds, eye = t => { const R = new Recorder(); R.font = FONT; let e; const cam = R.camera.bind(R); R.camera = c => { cam(c); e = c.eye; }; drawFrame(R, l.scene, t, { data: l.data }); return e; }; expect(Math.abs(eye(T)[0] - eye(0)[0])).toBeGreaterThan(.5); const R = at(l, T * .8); let back = 0; for (const p of R.passes) for (let i = 0; i < p.data.length; i += 10) if (p.data[i + 1] > .1 && p.data[i + 1] < .4 && p.data[i + 2] > .1) back++; expect(back).toBeGreaterThan(2); } });
  test('the saved page has every letter the part writes', async () => { for (const k of NEW) { const l = load(join(ROOT, `examples/${EXAMPLES[k]}.json`)), st = JSON.parse((await html(l, 'web')).match(/window\.BEAM = (.*);<\/script>/)[1]); for (const w of check(l.scene, 'web', { font: FONT, data: l.data, fps: 4 }).words) for (const c of w) expect([k, c, !!st.font[c]]).toEqual([k, c, true]); } });
  test('beats move the steps', () => {
    const steps = { equation: ['formula', 'row 1', 'row 2', 'row 3', 'summary'], quote: ['quote', 'by'], terminal: ['line 1', 'line 2', 'line 3', 'line 4', 'line 5'], svg: ['drawing'] };
    for (const k of NEW) { const q = JSON.parse(readFileSync(join(ROOT, `examples/${EXAMPLES[k]}.json`), 'utf8')); q.beats = { [steps[k].at(-1)]: 20 }; if (k === 'svg') q.svg = PARTS.svg.starter.svg.replace('viewBox', 'class="answer" viewBox'); const s = compile(q).shots[0]; expect(s.steps).toEqual(steps[k]); expect(s.at.at(-1)).toBe(20); }
    const q = { ...PARTS.quote.starter, beats: { by: 9 } }, has = (t, w) => at(compile(q), t).texts.some(x => x.str === w); expect(has(8.9, 'who')).toBe(false); expect(has(10.5, 'who')).toBe(true);
  });
});

describe('the calculator', () => {
  const run = (s, v = {}) => parseFormula(s).value(v);
  test('precedence, brackets and signs', () => {
    expect(run('2 + 3 * 4')).toBe(14); expect(run('(2 + 3) * 4')).toBe(20); expect(run('10 - 4 - 3')).toBe(3); expect(run('24 / 4 / 2')).toBe(3); expect(run('2 ^ 3 ^ 2')).toBe(512);
    expect(run('-2 ^ 2')).toBe(-4); expect(run('(-2) ^ 2')).toBe(4); expect(run('2 ^ -1')).toBe(.5); expect(run('3 * -2')).toBe(-6); expect(run('--2')).toBe(2); expect(run('1 - -1')).toBe(2); expect(run('.5 + 1e-1 + 2.5E1')).toBeCloseTo(25.6, 12);
    expect(run('6 ÷ 2 · 3 − 1 × 4')).toBe(5);
  });
  test('functions and names', () => { expect(run('sqrt(9) + exp(0) + log(1)')).toBe(4); expect(run('exp(-x)', { x: 1 })).toBeCloseTo(.36787944, 8); expect(run('w − η * g_1', { w: .8, η: .1, g_1: 2 })).toBeCloseTo(.6, 12); expect(parseFormula('a + b * a').names).toEqual(['a', 'b']); });
  test('what it will not read', () => {
    for (const [s, why] of [['2 3', 'before'], ['2x', 'before "x"'], ['a +', 'the end'], ['(a', 'never closed'], ['a)', 'before ")"'], ['', 'must be a sum'], ['sin(x)', 'not something it can work out'], ['sqrt 2', 'needs brackets'], ['a; b', 'cannot read ";"'], ['a.b', 'cannot read "."'], ['a["b"]', 'cannot read "["'], ['1'.repeat(301), 'too long'], [3, 'must be a sum']]) expect(() => parseFormula(s)).toThrow(why);
  });
  test('a name never reaches the language underneath', () => { for (const n of ['constructor', '__proto__', 'toString', 'process', 'globalThis']) { if (/^\p{L}/u.test(n)) { expect(parseFormula(n).names).toEqual([n]); expect(() => run(n)).toThrow('has no value'); expect(() => run(`${n}(1)`)).toThrow('not something it can work out'); } else expect(() => run(n)).toThrow('cannot read'); } const src = readFileSync(join(ROOT, 'src/formula.js'), 'utf8') + readFileSync(join(ROOT, 'src/parts/equation.js'), 'utf8'); expect(src).not.toMatch(/\beval\b|new Function|Function\(/); });
  test('numbers in a column share their last digit', () => {
    expect(column([.6, .46]).map(c => c.text)).toEqual(['0.60', '0.46']); expect(column(['0.60', -2]).map(c => c.text)).toEqual(['0.60', '−2.00']); expect(column([12, 3]).map(c => c.text)).toEqual(['12', '3']); expect(column([6.02e23])[0].text).toBe('6.02 × 10^23^');
    expect(agrees(.464, .46, .01)).toBe(true); expect(agrees(.4651, .46, .01)).toBe(false); expect(agrees(1.005, 1, .01)).toBe(true); expect(agrees(1.006, 1, .01)).toBe(false); expect(agrees(1.2041e24, 1.204e24, 1e21)).toBe(true); expect(agrees(1.206e24, 1.204e24, 1e21)).toBe(false);
  });
});

describe('equation', () => {
  const step = { equation: 'w_new_ = w − η · g', where: { w: 'the weight', η: 'step size', g: 'the slope' }, rows: [{ w: .8, η: .1, g: 2, result: .6 }, { w: .6, η: .1, g: 1.4, result: .46 }], compute: 'w - η * g', summary: 'each step moves downhill' };
  const cut = (eq, keys) => pieces(eq, keys).map(p => p.key ? `[${p.s}]` : p.s).join(''), says = (q, r = 0) => { const cols = Object.fromEntries(Object.keys(q.rows[0]).map(k => [k, column(q.rows.map(x => x[k]))])); return written(plan(q).list, cols, r).map(v => (v.dot ? ' · ' : '') + v.s).join(''); };
  test('a wrong result is refused, and the right one given', () => {
    expect(problems(step)).toBe(''); const bad = structuredClone(step); bad.rows[1].result = .47; const p = problems(bad); expect(p).toContain('rows[1].result: says 0.47'); expect(p).toContain('gives 0.46'); expect(p).not.toContain('rows[0]');
    const lone = { equation: 'y = x / 3', rows: [{ x: 1, result: .33 }], compute: 'x / 3' }; expect(problems(lone)).toBe(''); expect(problems({ ...lone, rows: [{ x: 1, result: .34 }] })).toContain('gives 0.333333');
    expect(problems({ ...lone, rows: [{ x: 2, result: '0.70' }] })).toContain('gives 0.666667'); expect(problems({ ...lone, rows: [{ x: 2, result: .7 }] })).toBe('');
  });
  test('without "compute" nothing is claimed to be checked, with it bad names and impossible sums are explained', () => {
    const { compute, ...free } = step; free.rows = [{ w: 1, η: 1, g: 1, result: 9 }]; expect(problems(free)).toBe('');
    expect(problems({ ...step, compute: 'w - lr * g' })).toContain('uses "lr", which has no value in the rows. It can use: w, η, g'); expect(problems({ ...step, compute: 'result' })).toContain('uses "result"'); expect(problems({ ...step, compute: 'w - (η' })).toContain('compute: has a "("'); expect(problems({ equation: 'y = 1 / x', rows: [{ x: 0, result: 1 }], compute: '1/x' })).toContain('division by zero');
  });
  test('symbols are found where a reader would see them', () => {
    expect(cut('w_new_ = w − η · g', ['w', 'η', 'g'])).toBe('w_new_ = [w] − [η] · [g]'); expect(cut('E = mc^2^', ['m', 'c'])).toBe('E = [m][c]^2^'); expect(cut('p log p', ['p', 'l', 'o', 'g'])).toBe('[p] log [p]'); expect(cut('e^−x^ + max', ['x', 'm'])).toBe('e^−^[^x^] + max'); expect(cut('x_1_ + x_2_ + x', ['x_1_', 'x_2_'])).toBe('[x_1_] + [x_2_] + x'); expect(cut('ηg + rate', ['η', 'g', 'rate'])).toBe('[η][g] + [rate]'); expect(cut('a_x_', ['x'])).toBe('a_x_');
    expect(cut('a'.repeat(60) + 'b', ['a', 'aa', 'aaa'])).toBe('a'.repeat(60) + 'b'); // must not take for ever
  });
  test('a row reads as a true sum', () => {
    expect(says(step)).toBe('0.60 = 0.8 − 0.1 · 2.0'); expect(says({ equation: 'E = mc^2^', rows: [{ m: 2, c: 3, result: 18 }] })).toBe('18 = 2 · 3^2^'); expect(says({ equation: 'y = 2x − b', rows: [{ x: 3, b: -1, result: 7 }] })).toBe('7 = 2 · 3 − (−1)'); expect(says({ equation: 'y = x^2^', rows: [{ x: -3, result: 9 }] })).toBe('9 = (−3)^2^'); expect(says({ equation: 'a + b', rows: [{ a: 1, b: 2, result: 3 }] })).toBe('1 + 2 = 3'); expect(says({ equation: 'y = log_2_ x', rows: [{ x: 8, result: 3 }] })).toBe('3 = log_2_ 8');
  });
  test('a paused frame never shows a number nobody gave', () => {
    const s = compile(step), ok = new Set(['0.60', '0.46', '0.8', '0.6', '0.1', '2.0', '1.4']), seen = new Set(); for (let t = 0; t <= s.seconds; t += .05) for (const x of at(s, t).texts) if (/^\d/.test(x.str)) { expect(ok).toContain(x.str); seen.add(x.str); } expect(seen.size).toBe(ok.size);
  });
  test('a number sits under its symbol, its meaning too, and only the newest result is amber', () => {
    const s = compile(step), T = at(s, s.at?.[2] ?? 9).texts, mid = w => { const b = T.find(x => x.str === w).box; return (b[0] + b[2]) / 2; }; for (const [a, b] of [['η', '0.1'], ['g', '2.0'], ['w_new_', '0.60']]) expect(Math.abs(mid(a) - mid(b))).toBeLessThan(14); expect(Math.abs(T.find(x => x.str === 'the').box[0] - mid('w'))).toBeLessThan(120);
    expect(amber(at(s, 3))).toBe(0); expect(amber(at(s, 5.4))).toBeGreaterThan(5); const lit = at(s, 9); expect(amber(lit)).toBeGreaterThan(5); expect(amber(lit)).toBeLessThan(150);
  });
  test('long and awkward formulas stay clean in every format', () => {
    const more = [{ equation: 'H = −p · log p − q · log q', rows: [{ p: .5, q: .5, result: .6931 }, { p: .9, q: .1, result: .3251 }], compute: '-p*log(p)-q*log(q)', where: { p: 'chance of heads', q: 'chance of tails' }, summary: 'a fair coin is the hardest to guess' }, { equation: 'σ(x) = 1 / (1 + e^−x^)', rows: [{ x: 0, result: .5 }, { x: 2, result: .8808 }, { x: -2, result: .1192 }], compute: '1/(1+exp(-x))' }, { equation: 'y = a + b + c + d + e', rows: Array.from({ length: 6 }, (_, i) => ({ a: i, b: 1.25, c: 2, d: 3, e: 4, result: i + 10.25 })), compute: 'a+b+c+d+e', where: { a: 'first', b: 'second', c: 'third', d: 'fourth', e: 'fifth' }, summary: 'a summary long enough that it has to wrap at least once on a phone' }, { equation: 'N = n · a', rows: [{ n: 2, a: 6.02e23, result: 1.204e24 }], compute: 'n*a' }, step];
    for (const q of more) { const s = compile(q); for (const f of ['episode', 'short', 'glass']) expect([q.equation, f, check(s, f, { font: FONT, fps: 3 }).problems]).toEqual([q.equation, f, []]); }
  }, 60000);
  test('signs the lettering lacks are named, with something to write instead', () => { for (const c of Object.keys(NO_GLYPH)) if ([...c].length === 1) expect([c, c in FONT]).toEqual([c, false]); expect(problems({ ...step, equation: 'w_new_ = w − η · ∇', summary: 'ψ' })).toContain('the lettering has no "∇"; write the word grad instead'); for (const c of 'ΑΒΓΔηθλμπσφω∂∑√∞≈≤≥±×·−²³') expect(FONT[c]).toBeDefined(); });
  test('all mistakes at once, in plain words', () => {
    const p = problems({ equation: 'y = x^2', where: { z: 'depth' }, summary: 4, rows: [{ x: 'two', result: 1 }, { x: 1 }, { x: 1, k: 2, result: 1.23456789012345 }] });
    for (const w of ['equation: has a ^ with no partner', 'where.z: is not in the formula', 'summary: must be text', 'rows[0].x: must be a number', 'rows[1]: needs a "result"', 'rows[2].k: is not in the first row', 'too many digits']) expect(p).toContain(w);
    expect(problems({ equation: 'a + b = c + d', rows: [{ a: 1, b: 1, c: 1, d: 1, result: 2 }] })).toContain('no place for the result'); expect(problems({ equation: 'y = x', rows: [{ x: 1, k: 2, result: 1 }] })).toContain('"k" does not appear in the formula'); expect(problems({ equation: 'y = x', rows: [] })).toContain('one to six rows'); expect(problems({ equation: 'y = x', rows: [null] })).toContain('must map each symbol'); expect(problems({ equation: 5, rows: 5 })).toContain('equation: must be text');
  });
});

describe('quote', () => {
  const B = f => { const F = FORMATS[f], R = new Recorder(F.w, F.h); R.font = FONT; return [R, page(R, F.clean)]; }, q = { quote: 'one two three four five six', by: 'me' };
  test('needs a source, a sane length and an exact stress', () => {
    expect(problems({ quote: 'hello' })).toContain('needs a source'); expect(problems({ quote: 'hello', where: 'a book, 1970' })).toBe(''); expect(problems({ quote: 'ab '.repeat(80) + 'x', by: 'me' })).toContain('is 241 characters; more than 240'); expect(problems({ quote: 'ab '.repeat(79) + 'abc', by: 'me' })).toBe('');
    expect(problems({ ...q, stress: 'Two three' })).toContain('is not in the quote'); expect(problems({ ...q, stress: 'two  three' })).toBe(''); expect(problems({ ...q, quote: 'no no', stress: 'no' })).toContain('2 times'); expect(problems({ ...q, quote: 'x'.repeat(40) })).toContain('too long to fit on a line'); expect(problems({ quote: ' ', by: 3 })).toMatch(/by: must be text[^]*quote: must be the words/);
  });
  test('wraps without losing or changing a letter, at the largest size that fits', () => {
    const long = { quote: 'Lorem ipsum dolor sit amet consectetur '.repeat(6).trim(), by: 'A Name', where: 'A Book, 1970' };
    for (const f of ['episode', 'short', 'glass']) { const [R, P] = B(f), k = card(long, R, P), s = card(q, R, P); expect(k.L.map(([a, b]) => k.str.slice(a, b)).join(' ')).toBe(long.quote); expect(k.L.length).toBeGreaterThan(2); expect(k.w).toBeLessThanOrEqual(P.body[2] - P.body[0]); expect(k.h).toBeLessThanOrEqual(P.body[3] - P.body[1]); expect(k.S).toBeLessThan(s.S); expect(k.S).toBeGreaterThan(P.min); }
  });
  test('only the stressed words are amber', () => {
    const lit = compile({ ...q, stress: 'two three' }), plain = compile(q), count = w => [...w].filter(c => c !== ' ').reduce((n, c) => n + FONT[c].p.reduce((s, p) => s + p.length - 1, 0), 0);
    expect(amber(at(plain, 6))).toBe(0); expect(amber(at(lit, 6))).toBe(count('two three'));
  });
  test('underscores and carets are drawn as written, not taken as marks', () => { const s = compile({ quote: 'call my_file^2 now', by: 'me' }), words = at(s, 6).texts.map(x => x.str); expect(words).toContain('my'); expect(words).toContain('file'); expect(words).toContain('2'); expect(words.join('')).not.toMatch(/[\^_]/); const a = at(s, 6).stat.seg, b = at(compile({ quote: 'call my file 2 now', by: 'me' }), 6).stat.seg; expect(a - b).toBe([...'_^'].reduce((n, c) => n + FONT[c].p.reduce((s, p) => s + p.length - 1, 0), 0)); });
});

describe('terminal', () => {
  const q = { terminal: ['$ echo iiWW', 'iiWW'], hot: [2] };
  test('every letter has a cell of one width, wide ones included', () => {
    const s = compile({ terminal: ['iWiWiWiWiWiW@@'] }), F = FORMATS.episode, R = new Recorder(F.w, F.h); R.font = FONT; const cell = cells({ terminal: s.shots[0].terminal }, page(R)).cw, X = []; const text = R.text.bind(R); R.text = (c, o) => { if (o.right[0] !== 1 && c.length === 1) X.push([o.at[0] * 250, FONT[c].w * o.size * o.right[0] * 250]); return text(c, o); };
    drawFrame(R, s, 5); expect(X.length).toBe(14); X.forEach(([x, w], i) => { expect(w).toBeLessThanOrEqual(cell); if (i) expect(x + w / 2 - X[i - 1][0] - X[i - 1][1] / 2).toBeCloseTo(cell, 3); }); expect(cell).toBeCloseTo(cells({ terminal: s.shots[0].terminal }, page(R)).S * CELL, 6);
  });
  test('a command is typed whole letters at a time, then the answer appears', () => {
    const s = compile(q), T = t => at(s, t).texts.filter(x => !x.flat).map(x => x.str).join(''), [a, b] = s.shots[0].at; let last = 0; for (let t = a; t < b; t += .02) { const w = T(t); expect('$echoiiWW').toStartWith(w); expect(w.length - last).toBeLessThan(3); last = w.length; } expect(T(b - .01)).toBe('$echoiiWW'); expect(T(b + .5)).toBe('$echoiiWWiiWW'); expect(T(a - .01)).toBe('');
  });
  test('long lines fold with a hanging indent and lose nothing', () => {
    expect(fold('aaa bbb ccc', 7).map(r => [r.indent, r.text.join('')])).toEqual([[0, 'aaa bbb'], [2, 'ccc']]); expect(fold('abcdefghij', 6).map(r => r.text.join(''))).toEqual(['abcdef', 'ghij']); expect(fold('', 9)).toHaveLength(1); for (const n of [5, 8, 13, 34]) { const r = fold('the quick brown fox jumps-over-the-lazy dog again', n); expect(r.flatMap(x => x.text).join('').replaceAll(' ', '')).toBe('thequickbrownfoxjumps-over-the-lazydogagain'); for (const x of r) expect(x.text.length + x.indent).toBeLessThanOrEqual(n); }
  });
  test('the fullest screen that is allowed is clean in every format', () => { const lines = Array.from({ length: 12 }, (_, i) => (i % 4 ? 'line ' : '$ cmd_') + 'x'.repeat(i < 2 ? 85 : 27)), full = compile({ terminal: lines }); expect(problems({ terminal: [...lines.slice(0, 11), 'x'.repeat(34)] })).toContain('comes to 17 rows'); for (const f of ['episode', 'short', 'glass']) expect([f, check(full, f, { font: FONT, fps: 1 }).problems]).toEqual([f, []]); }, 60000);
  test('only the hot lines are amber', () => { const s = compile(q); expect(amber(at(s, 2))).toBe(0); expect(amber(at(s, 5))).toBeGreaterThan(5); expect(amber(at(compile({ terminal: q.terminal }), 5))).toBe(0); });
  test('mistakes are explained', () => { expect(problems({ terminal: Array(13).fill('x') })).toContain('one to twelve'); expect(problems({ terminal: Array(9).fill('y'.repeat(60)) })).toContain('comes to 18 rows'); expect(problems({ terminal: ['a\tb', 4], hot: [3] })).toMatch(/terminal\[0\]: has a tab[^]*terminal\[1\]: must be text[^]*hot: must list line numbers from 1 to 2/); expect(problems({ terminal: [' '] })).toContain('nothing written'); });
});

describe('svg paths', () => {
  const one = (d, tol) => { const r = path(d, tol); expect(r.length).toBe(1); return r[0]; }, middle = r => r[(r.length - 1) / 2];
  test('straight commands, absolute and relative', () => {
    expect(one('M10 20 L30 40 H50 V60')).toEqual([[10, 20], [30, 40], [50, 40], [50, 60]]); expect(one('m10 20 l30 40 h50 v60')).toEqual([[10, 20], [40, 60], [90, 60], [90, 120]]); expect(one('M0 0 10 0 10 10')).toEqual([[0, 0], [10, 0], [10, 10]]); expect(one('m1 1 2 0 0 2')).toEqual([[1, 1], [3, 1], [3, 3]]); expect(one('M1-2.5L-1e1,2E0')).toEqual([[1, -2.5], [-10, 2]]);
  });
  test('numbers may run together', () => { expect(numbers('1-2.5.5,-1e1 +3')).toEqual([1, -2.5, .5, -10, 3]); expect(() => numbers('1 x')).toThrow('cannot read'); });
  test('closing returns to the start, and the next piece carries on from there', () => { expect(path('M0 0 H10 V10 Z L5 5')).toEqual([[[0, 0], [10, 0], [10, 10], [0, 0]], [[0, 0], [5, 5]]]); expect(path('M1 1h2zm5 5h1')).toEqual([[[1, 1], [3, 1], [1, 1]], [[6, 6], [7, 6]]]); });
  test('cubic curves: C, c, S, s', () => {
    const c = one('M0 0 C0 100 100 100 100 0'); near(middle(c), [50, 75]); near(c.at(-1), [100, 0]); near(middle(one('M10 10 c0 100 100 100 100 0')), [60, 85]);
    const s = path('M0 0 C0 100 100 100 100 0 S200 -100 200 0')[0], k = s.findIndex(p => p[0] === 100 && p[1] === 0); near(middle(s.slice(k)), [150, -75]); const r = path('M0 0 c0 100 100 100 100 0 s100 -100 100 0')[0]; near(r, s); near(middle(one('M0 0 S100 100 100 0')), [50, 37.5]);
  });
  test('quadratic curves: Q, q, T, t', () => {
    const c = one('M0 0 Q50 100 100 0'); near(middle(c), [50, 50]); near(middle(one('M5 5 q50 100 100 0')), [55, 55]);
    const s = one('M0 0 Q50 100 100 0 T200 0'), k = s.findIndex(p => p[0] === 100 && p[1] === 0); near(middle(s.slice(k)), [150, -50]); near(one('M0 0 q50 100 100 0 t100 0'), s); near(one('M0 0 T10 0').at(-1), [10, 0]);
  });
  test('arcs take the side the flags ask for', () => {
    near(middle(one('M0 0 A10 10 0 0 1 20 0')), [10, -10]); near(middle(one('M0 0 A10 10 0 0 0 20 0')), [10, 10]); const h = Math.SQRT1_2 * 10;
    near(middle(one('M10 0 A10 10 0 0 1 0 10')), [h, h]); near(middle(one('M10 0 A10 10 0 1 0 0 10')), [-h, -h]); near(middle(one('M10 0 A10 10 0 1 1 0 10')), [10 + h, 10 + h]); near(middle(one('M10 0 A10 10 0 0 0 0 10')), [10 - h, 10 - h]);
    for (const p of one('M10 0 A10 10 0 1 0 0 10')) expect(Math.hypot(...p)).toBeCloseTo(10, 9); near(one('M10 0 a10 10 0 0 1 -10 10'), one('M10 0 A10 10 0 0 1 0 10'));
  });
  test('arcs: too small, turned, flat, packed flags', () => {
    near(middle(one('M0 0 A1 1 0 0 1 20 0')), [10, -10]); near(middle(one('M0 -20 A20 10 90 0 1 0 20')), [10, 0]); expect(one('M0 0 A0 10 0 0 1 20 0')).toEqual([[0, 0], [20, 0]]); near(one('M0 0a10 10 0 0120 0'), one('M0 0 A10 10 0 0 1 20 0')); expect(path('M5 5 A10 10 0 0 1 5 5')).toEqual([]);
  });
  test('curves stay close to the truth and get finer when asked', () => { const a = one('M100 0 A100 100 0 0 1 -100 0', .1), gap = Math.max(...a.slice(1).map((p, i) => 100 - Math.hypot((p[0] + a[i][0]) / 2, (p[1] + a[i][1]) / 2))); expect(gap).toBeLessThan(.1); expect(one('M100 0 A100 100 0 0 1 -100 0', .001).length).toBeGreaterThan(a.length * 5); });
  test('broken paths say where', () => { for (const [d, why] of [['L1 1', 'must start with M'], ['M1', 'needs 2 numbers'], ['M0 0 L1 1 k', 'character 11'], ['M0 0 z 5 5', 'no command before it'], ['5 5', 'no command before it'], ['M0 0 A1 1 0 2 1 5 5', '"A" needs 7'], ['M0 0 L1e999 0', 'too large']]) expect(() => path(d)).toThrow(why); });
});

describe('svg shapes and transforms', () => {
  const draw = (body, attr = 'viewBox="-1000 -1000 2000 2000"') => parseSvg(`<svg ${attr}><g fill="none" stroke="red">${body}</g></svg>`), run = (body, attr) => { const { lines } = draw(body, attr); expect(lines.length).toBe(1); return lines[0].p; }, box = p => [Math.min(...p.map(a => a[0])), Math.min(...p.map(a => a[1])), Math.max(...p.map(a => a[0])), Math.max(...p.map(a => a[1]))];
  test('line, polyline, polygon, rect', () => { expect(run('<line x1="1" y1="2" x2="3" y2="4"/>')).toEqual([[1, 2], [3, 4]]); expect(run('<polyline points="0,0 5,5 9 1"/>')).toEqual([[0, 0], [5, 5], [9, 1]]); expect(run('<polygon points="0,0 5,5 9,1"/>')).toEqual([[0, 0], [5, 5], [9, 1], [0, 0]]); expect(run('<rect x="1" y="2" width="3" height="4"/>')).toEqual([[1, 2], [4, 2], [4, 6], [1, 6], [1, 2]]); });
  test('round corners, circle, ellipse', () => {
    const r = run('<rect width="100" height="60" rx="10"/>'); near(box(r), [0, 0, 100, 60]); expect(r).not.toContainEqual([0, 0]); const h = 10 - 10 * Math.SQRT1_2; expect(r.some(p => Math.hypot(p[0] - h, p[1] - h) < 1e-6)).toBe(true); near(box(run('<rect width="10" height="10" rx="50"/>')), [0, 0, 10, 10]);
    const c = run('<circle cx="5" cy="6" r="4"/>'); for (const p of c) expect(Math.hypot(p[0] - 5, p[1] - 6)).toBeCloseTo(4, 9); near(c[0], c.at(-1)); near(box(run('<ellipse cx="1" cy="2" rx="30" ry="10"/>')), [-29, -8, 31, 12]);
  });
  test('each transform, against points worked out by hand', () => {
    for (const [t, want] of [['matrix(1 2 3 4 5 6)', [1 * 2 + 3 * 1 + 5, 2 * 2 + 4 * 1 + 6]], ['translate(10)', [12, 1]], ['translate(10,20)', [12, 21]], ['scale(3)', [6, 3]], ['scale(3 -1)', [6, -1]], ['rotate(90)', [-1, 2]], ['rotate(90 10 10)', [19, 2]], ['skewX(45)', [3, 1]], ['skewY(45)', [2, 3]], ['translate(10 0) scale(2)', [14, 2]], ['scale(2) translate(10 0)', [24, 2]], ['', [2, 1]]]) near(apply(transform(t), [2, 1]), want);
    for (const t of ['spin(4)', 'rotate(1 2)', 'scale', 'translate(a)', 'constructor(1)']) expect(() => transform(t)).toThrow('has a');
  });
  test('groups nest their transforms, outermost last', () => near(run('<g transform="translate(100 0)"><g transform="rotate(90)"><line x1="0" y1="0" x2="10" y2="0" transform="scale(2)"/></g></g>'), [[100, 0], [100, 20]]));
  test('use, symbol and nested svg', () => {
    near(run('<defs><path id="a" d="M0 0H5"/></defs><use href="#a" x="10" y="20" transform="scale(2)"/>'), [[20, 40], [30, 40]]); near(run('<defs><path id="a" d="M0 0H5"/></defs><use xlink:href="#a"/>'), [[0, 0], [5, 0]]); near(run('<symbol id="s" viewBox="0 0 10 10"><path d="M0 0H10"/></symbol><use href="#s" x="5" width="100" height="100"/>'), [[5, 0], [105, 0]]); near(run('<svg x="10" y="10" width="200" height="100" viewBox="0 0 10 10"><path d="M0 0H10"/></svg>'), [[60, 10], [160, 10]]);
  });
  test('what lies outside the viewBox is cut, as in the original', () => { near(run('<path d="M-5 5H50"/>', 'viewBox="0 0 10 10"'), [[0, 5], [10, 5]], 4); expect(draw('<path d="M20 20H50"/>', 'viewBox="0 0 10 10"').lines).toEqual([]); expect(draw('<path d="M-5 5H5V-5M2 2H3"/>', 'viewBox="0 0 10 10"').lines.length).toBe(2); });
  test('hidden things stay hidden', () => { for (const a of ['display="none"', 'style="display:none"', 'visibility="hidden"', 'opacity="0"', 'stroke="none"', 'class="off"']) expect([a, draw(`<style>.off{display:none}</style><g ${a}><path d="M0 0H5"/></g>`).lines.length]).toEqual([a, 0]); expect(draw('<g visibility="hidden"><path visibility="visible" d="M0 0H5"/></g>').lines.length).toBe(1); });
  test('a filled shape with no stroke gives its outline, closed', () => { const L = b => parseSvg(`<svg viewBox="0 0 99 99">${b}</svg>`).lines; expect(L('<path d="M0 0H5V5"/>')[0].p).toEqual([[0, 0], [5, 0], [5, 5], [0, 0]]); expect(L('<path fill="none" d="M0 0H5V5"/>')).toEqual([]); expect(L('<line x2="5"/>')).toEqual([]); });
  test('dashes become separate strokes', () => { near(draw('<path d="M0 0H10" stroke-dasharray="3 2"/>').lines.map(l => l.p), [[[0, 0], [3, 0]], [[5, 0], [8, 0]]]); near(draw('<path d="M0 0H4V4" stroke-dasharray="6"/>').lines.map(l => l.p), [[[0, 0], [4, 0], [4, 2]]]); });
  test('style rules: later and more exact ones win', () => { const s = c => draw(`<style>${c}</style><path id="i" class="c" d="M0 0H5"/>`).lines.length; expect(s('path{stroke:none}')).toBe(0); expect(s('.c{stroke:blue} path{stroke:none}')).toBe(1); expect(s('.c{stroke:none} #i{stroke:blue}')).toBe(1); expect(s('/* .c{ */ path.c, b{stroke:none}')).toBe(0); expect(draw('<style>g > path{stroke:none} @media print{path{stroke:none}}</style><path d="M0 0H5"/>').lost).toEqual({ 'style rule': 2 }); });
  test('text keeps its place, size, turn and anchor', () => {
    const w = b => draw(b).words; expect(w('<text x="10" y="20" font-size="30">a &amp; b</text>')[0]).toMatchObject({ s: 'a & b', at: [10, 20], size: 30, anchor: 'left', right: [1, 0] }); const r = w('<g transform="translate(5 5) rotate(90) scale(2)"><text x="1" font-size="10" text-anchor="middle">t</text></g>')[0]; near(r.at, [5, 7]); expect(r.size).toBeCloseTo(20, 9); near(r.right, [0, 1]); near(r.up, [1, 0]); expect(r.anchor).toBe('center');
    expect(w('<text x="0" y="0" font-size="10">one<tspan x="0" dy="1.2em">two</tspan> <tspan>three</tspan></text>').map(x => [x.s, x.at[1]])).toEqual([['one', 0], ['two three', 12]]); expect(w('<style>text{font:italic 12px serif}</style><text>q</text>')[0].size).toBe(12);
  });
  test('hot finds ids and classes, through groups', () => { const d = parseSvg('<svg viewBox="0 0 9 9"><g class="x y"><path d="M0 0H5"/></g><path id="z" d="M0 1H5"/><path d="M0 2H5"/></svg>', { hot: ['y', 'nope'] }); expect(d.lines.map(l => l.hot)).toEqual([true, false, false]); expect(d.unmatched).toEqual(['nope']); });
});

describe('svg files that mean harm', () => {
  const bad = (src, why) => expect(() => parseSvg(src)).toThrow(why), P = '<path d="M0 0H5"/>';
  test('no entities, nothing from outside', () => {
    bad('<!DOCTYPE svg [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]><svg><text>&b;</text></svg>', 'own entities'); bad('<!DOCTYPE svg SYSTEM "file:///etc/passwd" [ ]><svg/>', 'own entities'); bad('<svg><text>&secret;</text></svg>', 'not a standard character code'); bad('<svg><text>&#xD800;</text></svg>', 'not a standard character code'); expect(parseSvg(`<?xml version="1.0"?><!DOCTYPE svg PUBLIC "a" "http://example.com/x.dtd"><svg viewBox="0 0 9 9">${P}</svg>`).lines.length).toBe(1);
    bad('<svg><use href="http://example.com/a.svg#b"/></svg>', 'Only parts of the same drawing'); bad('<svg><use href="other.svg#b"/></svg>', 'Only parts of the same drawing'); bad('<svg><use href="#gone"/></svg>', 'not in the drawing'); bad('<svg><style>@import url(http://example.com/a.css);</style></svg>', '@import');
  });
  test('repeats that contain themselves or multiply are stopped', () => { bad('<svg><g id="a"><use href="#a"/></g></svg>', 'contains itself'); bad('<svg><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g></svg>', 'contains itself'); let s = `<g id="g0">${P}</g>`; for (let i = 1; i < 30; i++) s += `<g id="g${i}">${`<use href="#g${i - 1}"/>`.repeat(10)}</g>`; const t0 = performance.now(); bad(`<svg><defs>${s}</defs><use href="#g29"/></svg>`, /more than \d+ (elements|deep)/); expect(performance.now() - t0).toBeLessThan(1000); });
  test('size, depth, count and point limits', () => { bad('<svg>' + ' '.repeat(LIMITS.bytes) + '</svg>', 'too big'); bad('<svg>' + '<g>'.repeat(200) + '</g>'.repeat(200) + '</svg>', 'deep'); bad('<svg>' + '<g/>'.repeat(LIMITS.elements + 1) + '</svg>', 'elements'); bad(`<svg><path d="M0 0${' 1 1'.repeat(LIMITS.points + 1)}"/></svg>`, 'points'); bad('<svg viewBox="0 0 99 99"><path stroke="red" stroke-dasharray="1" d="M0 0' + 'H99H0'.repeat(400) + '"/></svg>', /dashes|points/); });
  test('text built to make a pattern matcher crawl is still quick', () => { const n = 200000, t0 = performance.now(); for (const s of [`<svg ${' '.repeat(n)}`, `<svg a="${'&'.repeat(n)}"/>`, `<svg><path d="M0 0 ${' '.repeat(n)}x"/></svg>`, `<svg><g transform="${'a'.repeat(n)}"/></svg>`, `<svg><g transform="${' '.repeat(n)}!"/></svg>`, `<svg><g transform="rotate(${'1'.repeat(n)}"/></svg>`, `<svg><style>${'a'.repeat(n)}!{}</style></svg>`, `<svg><style>${'/*'.repeat(n / 2)}</style></svg>`, `<svg><g style="${':'.repeat(n)}font:${'1'.repeat(n)}"/></svg>`, `<svg><text>${' '.repeat(n)}x${' '.repeat(n)}</text></svg>`, '<'.repeat(n), `<!--${'-'.repeat(n)}`]) try { parseSvg(s); } catch (e) { expect(e.constructor.name).toBe('SvgError'); } expect(performance.now() - t0).toBeLessThan(2000); });
  test('broken markup is named, not guessed at', () => { for (const [s, why] of [['<svg><g></svg>', 'closes nothing'], ['<svg>', 'never closed'], ['<svg a=b/>', 'needs quotes'], ['<svg a/>', 'no value'], ['<svg/><svg/>', 'more than one'], ['<html/>', 'must start with <svg'], ['hello', 'outside the drawing'], ['<svg\n\n><!-- ', 'line 3'], ['', 'must start with <svg'], ['<svg viewBox="0 0 0 5"/>', 'viewBox']]) bad(s, why); expect(parseXml('<svg __proto__="1" constructor="2"/>').at.get('constructor')).toBe('2'); });
  test('what cannot be drawn is listed, and can be let go knowingly', () => {
    const svg = `<svg viewBox="0 0 90 90" stroke="red"><defs><linearGradient id="g"/><marker id="m"/></defs>${P}<image href="http://example.com/x.png"/><image/><g mask="url(#m)">${P}</g><foreignObject/><rect width="9" height="9" stroke="none" fill="url(#g)"/><script>alert(1)</script></svg>`, p = loadProblems({ svg });
    for (const w of ['image (2)', 'mask (1)', 'foreignObject (1)', 'gradient or pattern fill (1)', 'script (1)', '"ignore": [']) expect(p).toContain(w); const ignore = JSON.parse(p.match(/"ignore": (\[.*?\])/)[1]), l = load(file('i.json', { svg, ignore })), R = at(l, 7); expect(R.texts.map(x => x.str).join(' ')).toContain('left out: image'); expect(check(l.scene, 'short', { font: FONT, data: l.data, fps: 2 }).problems).toEqual([]);
    expect(parseSvg(`<svg viewBox="0 0 9 9"><switch><foreignObject/><text>a</text></switch></svg>`)).toMatchObject({ lost: {}, words: [{ s: 'a' }] });
  });
});

describe('svg scenes', () => {
  test('a file is found beside the scene and watched for changes', () => { file('d.svg', '<svg viewBox="0 0 10 10"><path id="a" d="M0 0H10V10" fill="none" stroke="red"/></svg>'); const l = load(file('d.json', { svg: 'd.svg', hot: ['a'] })); expect(l.watch.some(w => w.endsWith('d.svg'))).toBe(true); expect(Object.values(l.data)[0].lines).toEqual([{ p: [[0, 0], [1000, 0], [1000, 1000]], hot: 1 }]); });
  test('problems name the file and what to do', () => { expect(loadProblems({ svg: 'none.svg' })).toContain('cannot find none.svg'); expect(loadProblems({ svg: '.' })).toContain('. is not a file'); file('t.svg', 'hello'); expect(loadProblems({ svg: 't.svg' })).toContain('t.svg'); expect(loadProblems({ svg: '<svg viewBox="0 0 9 9"/>' })).toContain('nothing to draw'); expect(loadProblems({ ...PARTS.svg.starter, hot: ['answr'] })).toContain('It has: answer'); expect(loadProblems({ svg: 4, hot: 'x', depth: 9 })).toMatch(/svg: must be[^]*hot: must list[^]*depth: must be/); });
  test('two drawings in one clip do not mix', () => { const one = { ...PARTS.svg.starter }, two = { svg: '<svg viewBox="0 0 90 90"><text x="5" y="50" font-size="30">two</text></svg>' }, l = load(file('two.json', { shots: [one, two] })); expect(Object.keys(l.data).length).toBe(2); const words = t => at(l, t).texts.map(x => x.str); expect(words(7)).toContain('question'); expect(words(15)).toContain('two'); expect(words(15)).not.toContain('question'); });
  test('drawn on over time, hot parts amber, depth can be turned off', () => {
    const l = load(file('s.json', PARTS.svg.starter)), n = t => at(l, t).stat.seg; expect(n(1.5)).toBeGreaterThan(n(.7)); expect(n(6)).toBeGreaterThan(n(1.5)); expect(amber(at(l, 6))).toBeGreaterThan(20); const { hot, ...cold } = PARTS.svg.starter; expect(amber(at(load(file('c.json', cold)), 6))).toBe(0); expect(at(load(file('f.json', { ...PARTS.svg.starter, depth: 0 })), 6).stat.seg).toBeLessThan(n(6) - 100);
  });
  test('text too small to read is caught by the check', () => { const l = load(file('tiny.json', { svg: '<svg viewBox="0 0 900 500"><rect width="900" height="500" fill="none" stroke="red"/><text x="50" y="50" font-size="9">tiny</text></svg>' })); expect(check(l.scene, 'episode', { font: FONT, data: l.data, fps: 2 }).problems.join()).toContain('smallest readable'); });
});

describe('drawings from other tools', () => {
  test('a saved page keeps the letters used inside a drawing file', async () => { file('e.svg', '<svg viewBox="0 0 90 90"><text x="5" y="50" font-size="30">é</text></svg>'); const st = JSON.parse((await html(load(file('e.json', { svg: 'e.svg' })), 'web')).match(/window\.BEAM = (.*);<\/script>/)[1]); expect(st.font.é).toBeDefined(); expect(st.font.ñ).toBeUndefined(); });
  const arrow = (line, marker = 'orient="auto" markerWidth="6" markerHeight="6"') => parseSvg(`<svg viewBox="0 0 200 200"><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" ${marker}><path d="M0 0L10 5L0 10z"/></marker></defs>${line}</svg>`), round = p => p.map(q => q.map(v => Math.round(v * 100) / 100 + 0));
  test('an arrowhead sits on the end of its line, points along it and grows with the line width', () => {
    for (const w of [1, 2]) { const d = arrow(`<line x1="20" y1="50" x2="120" y2="50" stroke="red" stroke-width="${w}" marker-end="url(#a)"/>`), s = 6 * w; expect(d.lost).toEqual({}); expect(d.lines.length).toBe(2); expect(round(d.lines.find(l => l.p.length > 2).p)).toEqual([[120 - s, 50 - s / 2], [120, 50], [120 - s, 50 + s / 2], [120 - s, 50 - s / 2]]); }
    const down = arrow('<path d="M50 20V120" stroke="red" marker-end="url(#a)"/>'); expect(round(down.lines.find(l => l.p.length > 2).p)[1]).toEqual([50, 120]); expect(round(down.lines.find(l => l.p.length > 2).p)[0]).toEqual([53, 114]);
  });
  test('both ends, fixed size, moved groups and stress all follow the line', () => {
    const d = arrow('<g transform="translate(10 0)"><path d="M20 50H120" stroke="red" stroke-width="4" marker-start="url(#a)" marker-end="url(#a)"/></g>', 'orient="auto-start-reverse" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8"'), heads = d.lines.filter(l => l.p.length > 2).map(l => round(l.p)); expect(heads.map(h => h[1])).toEqual([[30, 50], [130, 50]]); expect(heads.map(h => h[0][0])).toEqual([38, 122]);
    expect(parseSvg('<svg viewBox="0 0 99 99"><marker id="a"><path d="M0 0H3V3z"/></marker><path id="x" d="M9 9H50" stroke="red" marker-end="url(#a)"/></svg>', { hot: ['x'] }).lines.map(l => l.hot)).toEqual([true, true]);
  });
  test('a marker cannot call itself, a missing one is ignored as browsers do, and one that cannot be placed is reported', () => {
    expect(parseSvg('<svg viewBox="0 0 99 99"><marker id="a"><path d="M0 0H3" stroke="red" marker-end="url(#a)"/></marker><path d="M9 9H50" stroke="red" marker-end="url(#a)"/></svg>').lines.length).toBe(2);
    expect(arrow('<path d="M9 9H50" stroke="red" marker-end="url(#zz)"/>')).toMatchObject({ lost: {}, lines: [{}] }); expect(arrow('<path d="M9 9H50V80" stroke="red" marker-mid="url(#a)"/>').lost).toEqual({ 'marker in the middle of a path': 1 });
  });
});
