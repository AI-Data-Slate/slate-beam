// Where things go on the page. One page is 1080 units tall; 16:9 is 1920 wide, 9:16 is 607.5 wide.
import { TAU, clamp, ease, lerp, orbit } from './engine/math.js';

export const FORMATS = {
  episode: { w: 1920, h: 1080, fps: 30, about: '16:9 clip for an episode' },
  short: { w: 1080, h: 1920, fps: 30, about: '9:16 clip for a Short' },
  glass: { w: 1280, h: 960, fps: 30, clean: true, hold: true, about: '4:3 clip for an in-scene screen: no title or source line, no fades' },
  still: { w: 3840, h: 2160, about: '4K picture of one moment' },
  web: { w: 1920, h: 1080, about: 'one self-contained web page that plays live' },
};

export function page(B, clean = false) {
  const w = B.pageW, tall = w < 1080;
  // platform buttons and captions cover the lower fifth of a Short, so words go to the top there
  if (tall) return { w, tall, clean, margin: 40, min: 20, body: [30, clean ? 60 : 262, w - 30, clean ? 1020 : 880] };
  return { w, tall, clean, margin: 96, min: 28, body: [70, clean ? 60 : 80, w - 70, clean ? 1010 : 905] };
}

// split into the fewest lines that fit, never inside a word
export function wrap(B, str, size, track, max) {
  const lines = []; let cur = '';
  for (const word of str.split(' ')) { const next = cur ? cur + ' ' + word : word; if (cur && B.measure(next, size, track) > max) { lines.push(cur); cur = word; } else cur = next; }
  if (cur) lines.push(cur); return lines;
}

// words of a Short, wrapped, with the height where they end
function stack(B, P, { title, sub }) {
  const max = P.w - 2 * P.margin, lines = []; let y = 118, size = 38;
  if (title) { let L = wrap(B, title, size, .06, max); while (size > 26 && (L.length > 2 || L.some(l => B.measure(l, size, .06) > max))) { size -= 2; L = wrap(B, title, size, .06, max); } for (const l of L) { lines.push([l, y, size]); y += size * 1.22; } }
  if (sub) for (const l of wrap(B, sub, 24, .02, max)) { lines.push([l, y, 0]); y += 31; }
  return { lines, end: lines.length ? y - (sub ? 31 : size * 1.22) + 8 : 60 };
}
const words = (P, q) => (P.tall && q.short ? { ...q, ...q.short } : q);
// where the title and subtitle stop, for a part that puts something of its own underneath them in a Short
export const wordsEnd = (B, P, q) => (P.clean ? 60 : stack(B, P, words(P, q)).end);

// A part can ask for another spot on a wide picture: "top" when its floor is busy, "centre" for a name under a face.
// `from` and `over` say when the words are written. `under` is for a tall card of lettering: the height at which `sub` starts, centred.
export function caption(B, P, q, t, { place = 'left', from = .4, over = 1.3, under } = {}) {
  if (P.clean) return;
  const { title, sub, source } = words(P, q), show = clamp((t - from) / over), later = place === 'centre' ? show : clamp(show * 1.4 - .3), late = clamp((t - 1.5) / 1.2); B.overlay();
  if (!P.tall) {
    const top = place === 'top', mid = place === 'centre', x = mid ? P.w / 2 : 96, y = top ? [112, 164] : [962, 1012], align = mid ? 'center' : 'left';
    if (title) B.text(title, mid ? { at: [x, y[0]], size: 46, track: .14, align, e: 1.2, show } : { at: [x, y[0]], size: 44, track: .10, e: top ? 1.2 : 1.15, w: 1.0, show });
    if (sub) B.text(sub, mid ? { at: [x, y[1]], size: 34, align, e: .5, show: later } : { at: [x, y[1]], size: 34, track: .02, e: top ? .5 : .42, w: .85, show: later });
    if (source) B.text(source, { at: [P.w - 96, top ? 112 : 1012], size: 28, align: 'right', e: .34, show: late });
  } else {
    if (under && sub) wrap(B, sub, 26, .02, P.w - 2 * P.margin).forEach((l, i) => B.text(l, { at: [P.w / 2, under + i * 33], size: 26, track: .02, align: 'center', e: .75, show: later }));
    for (const [l, y, size] of stack(B, P, { title, sub: under ? '' : sub }).lines) B.text(l, size ? { at: [P.margin, y], size, track: .06, e: 1.15, w: 1.0, show } : { at: [P.margin, y], size: 24, track: .02, e: .5, show: later });
    if (source) B.text(source, { at: [P.margin, 900], size: 20, e: .4, show: late });
  }
  B.flush();
}

// Aim the camera. Wide pictures use `dist` as given; narrower ones back off until every corner of `bounds`
// ([[x0,y0,z0],[x1,y1,z1]]) stays inside the page body for the whole move, then centre it there.
export function frame(B, P, { at, az, el, dist, fov = 32, bounds, sweep = [az, az], tilt = [el, el], ...rest }) {
  const wide = P.w >= 1836 && !P.clean, base = { at, fov, ...rest };
  if (wide || !bounds) { B.camera({ eye: orbit(at, dist, az, el), ...base }); return dist; }
  const [a, b] = bounds, C = []; for (let i = 0; i < 8; i++) C.push([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
  const [x0, y0, x1, y1] = P.body, mid = a.map((v, i) => (v + b[i]) / 2);
  const box = r => { const q = [1e9, 1e9, -1e9, -1e9]; for (const z of [sweep[0], (sweep[0] + sweep[1]) / 2, sweep[1]]) for (const e of tilt) { B.camera({ eye: orbit(mid, r, z, e), ...base, at: mid, shift: null }); for (const c of C) { const p = B.project(c); if (p[2] <= .1) return null; q[0] = Math.min(q[0], p[0]); q[1] = Math.min(q[1], p[1]); q[2] = Math.max(q[2], p[0]); q[3] = Math.max(q[3], p[1]); } } return q; };
  let lo = 1, hi = 60; for (let i = 0; i < 26; i++) { const r = (lo + hi) / 2, q = box(r); if (q && q[2] - q[0] <= x1 - x0 && q[3] - q[1] <= y1 - y0) hi = r; else lo = r; }
  const q = box(hi), dx = (x0 + x1 - q[0] - q[2]) / 2, dy = (y0 + y1 - q[1] - q[3]) / 2;
  B.camera({ eye: orbit(mid, hi, az, el), ...base, at: mid, focus: hi, fogStart: (rest.fogStart || 0) + Math.max(0, hi - dist), shift: [-dx / P.w * 2, dy / 1080 * 2] });
  return hi;
}

// the faint floor the solid charts stand on
export function floor(B, t) {
  const lit = clamp(t / 1.4), f = (x, y) => .15 * lit * Math.exp(-(x * x * .10 + y * y * .22));
  for (let i = -18; i <= 18; i++) for (let k = -10; k < 10; k++) { const a = i * .25, b = k * .25, c = b + .25; B.seg(a, b, 0, a, c, 0, f(a, b), f(a, c), .7); }
  for (let k = -10; k <= 10; k++) for (let i = -18; i < 18; i++) { const a = i * .25, b = k * .25, c = a + .25; B.seg(a, b, 0, c, b, 0, f(a, b), f(c, b), .7); }
}
// ---- flat charts: line, scatter, timeline, number ----
// They stand upright in one plane (y = 0) together with their grid and words, so the slow camera can never slide
// a value away from its scale. A board is laid out in page units, x right and z up from its lower left corner.
// `min` units on the board are at least `min` units on screen at every moment of the move, `k` = 0 to 1.
export function board(B, P, k) {
  const [x0, y0, x1, y1] = P.body, h = 2.9, w = h * (x1 - x0) / (y1 - y0), sw = .105, tilt = [.20, .11], az = v => -Math.PI / 2 - sw + 2 * sw * v, el = v => tilt[0] + (tilt[1] - tilt[0]) * v;
  // `clean` here only asks frame() to fit the bounds in the wide format too
  const r = frame(B, { ...P, clean: true }, { az: az(k), el: el(k), dist: 0, fov: 20, aperture: .003, fog: .15, fogStart: .4, sweep: [az(0), az(1)], tilt, bounds: [[-w / 2, 0, 0], [w / 2, .35, h]] });
  const cam = B.cam, at = cam.at; let px = 1e9;
  for (const v of [0, .5, 1]) { B.camera({ ...cam, eye: orbit(at, r, az(v), el(v)) }); for (const x of [-w / 2, w / 2]) for (const z of [0, h]) { const a = B.project([x, 0, z - .05]), b = B.project([x, 0, z + .05]); px = Math.min(px, Math.hypot(a[0] - b[0], a[1] - b[1]) * 10); } }
  B.camera(cam);
  const u = 1.01 / px, pt = (x, z, y = 0) => [x * u - w / 2, y * u, z * u];
  return {
    W: w / u, H: h / u, pt,
    line(a, b, c, d, e0, e1 = e0, wd = .8, ch = 0, y = 0, y2 = y) { const p = pt(a, b, y), q = pt(c, d, y2); B.seg(p[0], p[1], p[2], q[0], q[1], q[2], e0, e1, wd, ch); },
    dot(x, z, e, wd, ch = 0, y = 0) { B.dot(pt(x, z, y), e, wd, ch); },
    text(str, x, z, o) { B.text(str, { ...o, at: pt(x, z), size: o.size * u, right: [1, 0, 0], up: [0, 0, 1] }); },
  };
}

// a faint floor running away behind a board. Only `cross` adds level lines: behind a chart they would pass for grid lines
export function deck(b, t, xs, z = 0, cross = false) {
  const lit = clamp(t / 1.4), far = 560, f = y => .17 * lit * Math.exp(-y / 230);
  for (const x of xs) for (let y = 0; y < far; y += 80) b.line(x, z, x, z, f(y), f(y + 80), .7, 0, y, y + 80);
  if (cross) for (let y = 0; y <= far; y += 80) for (let i = 0; i < 16; i++) { const e = v => f(y) * Math.sin(Math.PI * v); b.line(b.W * i / 16, z, b.W * (i + 1) / 16, z, e(i / 16), e((i + 1) / 16), .7, 0, y); }
}

// wrap(), with the words shared out so the last line is not left with one of them
export function wrapEven(B, str, size, max) {
  let L = wrap(B, str, size, 0, max); if (L.length > 1) for (let k = .95; k > .4; k -= .05) { const N = wrap(B, str, size, 0, max * k); if (N.length > L.length) break; L = N; }
  return L;
}

// Move labels as little as possible until none touch. want: centres; size: how much room each needs. Order is kept.
export function spread(want, size, lo, hi) {
  const order = want.map((_, i) => i).sort((a, b) => want[a] - want[b] || a - b), out = [], G = [];
  const settle = g => { g.mid = clamp(g.sum / g.ids.length, lo + g.room / 2, Math.max(lo + g.room / 2, hi - g.room / 2)); return g; };
  for (const i of order) {
    let g = settle({ ids: [i], room: size[i], sum: want[i] });
    // two groups that touch become one, centred on what its members wanted
    while (G.length && G.at(-1).mid + G.at(-1).room / 2 > g.mid - g.room / 2 + 1e-9) { const p = G.pop(); g = settle({ ids: [...p.ids, ...g.ids], room: p.room + g.room, sum: p.sum + g.sum }); }
    G.push(g);
  }
  for (const g of G) { let x = g.mid - g.room / 2; for (const i of g.ids) { out[i] = x + size[i] / 2; x += size[i]; } }
  return out;
}

const power = (m, k) => Number(`${m}e${k}`), decade = v => Math.floor(Math.log10(v) + 1e-9);
const places = v => { for (let d = 0; d < 12; d++) if (Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) < 1e-6 * Math.max(1, v * 10 ** d) && Math.round(v * 10 ** d)) return d; return 12; };
const UNITS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e4, 'k', 1e3], [0, '', 1]];
const unitFor = m => { const [from, name, by = from] = UNITS.find(x => m >= x[0] * (1 - 1e-12)); return [by, name]; };
// one style for the whole axis: 0.5, 2020, 10k, 3M, or 4×10^-7^ when nothing shorter is honest
function labels(ticks, step) {
  const m = Math.max(...ticks.map(Math.abs)); if (!m) return ticks.map(() => '0');
  if (m >= 1e15 || m < 1e-3) { const k = decade(m), s = power(1, k), d = places(step / s); return ticks.map(v => v ? `${(v / s).toFixed(d)}×10^${k}^` : '0'); }
  const [by, name] = unitFor(m), d = places(step / by); return ticks.map(v => v ? (v / by).toFixed(d) + name : '0');
}
const logLabels = ticks => ticks.some(v => v < 1e-4 || v >= 1e15) ? ticks.map(v => { const k = decade(v), m = +(v / power(1, k)).toPrecision(6); return m === 1 ? (k ? `10^${k}^` : '1') : `${m}×10^${k}^`; }) : ticks.map(v => { const [by, name] = unitFor(v); return +(v / by).toPrecision(6) + name; });

function evenTicks(lo, hi, n, whole) {
  const raw = (hi - lo) / n, k = decade(raw), m = raw / power(1, k), s = [1, 2, 2.5, 5, 10].find(x => m <= x * (1 + 1e-9) && !(whole && (x === 2.5 && k < 1 || k < 0))) || 1, step = whole && k < 0 ? 1 : power(s, k);
  const a = Math.floor(lo / step + 1e-9), b = Math.ceil(hi / step - 1e-9), out = []; for (let i = a; i <= b; i++) out.push(+(i * step).toPrecision(14)); return { step, out };
}

// An axis with round ticks. `tight` ends exactly at the data (time, steps); otherwise it runs on to the next tick, and
// starts at zero unless that would flatten the data. at(v) is the place of v along it, 0 to 1.
export function axis(values, { log = false, tight = false, n = 5 } = {}) {
  let lo = Math.min(...values), hi = Math.max(...values), ticks; const slack = 1e-9, inside = v => log ? v >= lo * (1 - slack) && v <= hi * (1 + slack) : v >= lo - (hi - lo) * slack && v <= hi + (hi - lo) * slack;
  if (lo === hi && tight) return { lo, hi, ticks: [lo], labels: log ? logLabels([lo]) : labels([lo], Math.abs(lo) || 1), at: () => .5 };
  if (log) {
    if (lo === hi) { lo /= 2; hi *= 2; }
    const d0 = decade(lo), d1 = Math.ceil(Math.log10(hi) - 1e-9), span = Math.log10(hi / lo);
    if (span >= 2.5) { const skip = Math.ceil((d1 - d0) / n); ticks = []; for (let k = d0; k <= d1; k += skip) ticks.push(power(1, k)); if (!tight) { lo = ticks[0]; hi = power(1, d1); } }
    else if (span >= .7) {
      const sets = [[1, 2, 5], [1, 3], [1]].map(ms => { const T = []; for (let k = d0; k <= d1; k++) for (const m of ms) T.push(power(m, k)); const a = T.findLastIndex(v => v <= lo * (1 + 1e-9)), b = T.findIndex(v => v >= hi * (1 - 1e-9)); return tight ? T.filter(inside) : T.slice(Math.max(0, a), b < 0 ? T.length : b + 1); }).filter(T => T.length > 1);
      ticks = sets.find(T => T.length <= n + 1) || sets.at(-1);
    } else ticks = evenTicks(lo, hi, n).out.filter(v => v > 0);
    if (!tight) { lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks.at(-1)); }
    ticks = ticks.filter(inside); const a = Math.log10(lo), b = Math.log10(hi);
    return { lo, hi, ticks, labels: logLabels(ticks), at: v => (Math.log10(v) - a) / (b - a) };
  }
  if (!tight) { if (lo === hi && !lo) hi = 1; else if (lo >= 0 && (lo === hi || lo <= hi * .4)) lo = 0; else if (hi <= 0 && (lo === hi || hi >= lo * .4)) hi = 0; }
  const T = evenTicks(lo, hi, n, tight && values.every(Number.isInteger)); ticks = T.out;
  if (tight) ticks = ticks.filter(inside); else { lo = ticks[0]; hi = ticks.at(-1); }
  return { lo, hi, ticks, labels: labels(ticks, T.step), at: v => (v - lo) / (hi - lo) };
}

// The frame of a chart: grid, ticks and axis names. x, y: { values, log, tight, name }. `right` keeps room beside the
// plot, `above` keeps room over it, `corner` keeps room at the end of the top line. Gives back where values go.
export function axes(B, P, b, t, { x, y, right = 0, above = 0, corner = 0 }) {
  const s = P.min * 1.06, ns = P.min * 1.12, name = a => a.name + (a.log && !/\blog\b/i.test(a.name) ? ', log scale' : ''), show = clamp((t - .3) / .9), lit = ease(t / 1.3);
  const yn = wrapEven(B, name(y), ns, Math.min(b.W - corner, P.min * 24)), xn = wrapEven(B, name(x), ns, Math.min(b.W * .9, P.min * 20)), low = s * 1.75 + ns * (.85 + 1.36 * xn.length), top = b.H - ns * 1.36 * yn.length - ns * .5 - above;
  const Y = axis(y.values, { ...y, n: Math.max(2, Math.min(5, Math.floor((top - low) / (s * 2.4)))) }), names = Math.max(...Y.labels.map(l => B.measure(l, s))) + s * .6;
  let X, left, end; for (let n = 7; n > 0; n--) { // fewer ticks until their labels have air between them
    X = axis(x.values, { ...x, n }); const wide = X.labels.map(l => B.measure(l, s)); left = Math.max(names, X.at(X.ticks[0]) < .1 ? wide[0] / 2 : 0); end = b.W - Math.max(right, X.at(X.ticks.at(-1)) > .9 ? wide.at(-1) / 2 : 0); const px = X.ticks.map(v => left + X.at(v) * (end - left));
    if (px.every((p, i) => !i || p - px[i - 1] > (wide[i] + wide[i - 1]) / 2 + s * .7)) break;
  }
  const px = v => left + X.at(v) * (end - left), pz = v => low + Y.at(v) * (top - low);
  deck(b, t, X.ticks.map(px), low);
  Y.ticks.forEach((v, i) => { const z = pz(v), e = i && v ? .17 : .5; b.line(left, z, left + (end - left) * lit, z, e, e, .8); b.text(Y.labels[i], left - s * .6, z - s * .28, { size: s, align: 'right', e: .75, w: .95, show }); });
  b.line(left, low, left, low + (top - low) * lit, .5, .5, .8);
  X.ticks.forEach((v, i) => { const p = px(v); b.line(p, low, p, low - s * .35, .5 * show, .5 * show, .8); b.line(p, low, p, low + (top - low) * lit, .09, .09, .7); b.text(X.labels[i], p, low - s * 1.6, { size: s, align: 'center', e: .75, w: .95, show }); });
  yn.forEach((l, i) => b.text(l, 0, b.H - ns * (.8 + 1.36 * i), { size: ns, e: .95, w: 1, show }));
  xn.forEach((l, i) => b.text(l, (left + end) / 2, low - s * 1.75 - ns * (1.55 + 1.36 * i), { size: ns, align: 'center', e: .95, w: 1, show }));
  return { left, right: end, low, top, x: px, z: pz };
}

// plain-English trouble with a piece of text or a number, or '' when it is fine
export function badMarks(s) {
  for (const [c, does] of [['_', 'lowers'], ['^', 'raises']]) if (s.split(c).length % 2 === 0) return `"${s}" has a single "${c}", which ${does} everything after it. Use a space, or put one on each side, like "x${c}2${c}"`;
  return '';
}
export function badText(s, max) {
  if (typeof s !== 'string' || !s.trim()) return 'must be text, and not blank'; const m = badMarks(s); if (m) return m;
  const n = [...s.replace(/[\^_]/g, '')].length; return n > max ? `"${s}" is ${n} letters long; shorten it to ${max} or fewer so it can be read` : '';
}
export function badNumber(v, log) {
  if (!Number.isFinite(v)) return `must be a number without quotes, not ${JSON.stringify(v) ?? 'nothing'}`;
  if (log && v <= 0) return `${v} cannot go on a log axis, which only holds values above zero. Remove it or turn the log axis off`;
  return v && (Math.abs(v) > 1e100 || Math.abs(v) < 1e-100) ? 'is too extreme to draw; use a different unit' : '';
}
export function badRange(values) {
  const lo = Math.min(...values), hi = Math.max(...values), m = Math.max(Math.abs(lo), Math.abs(hi));
  return hi > lo && hi - lo < m * 1e-6 ? `the values run from ${lo} to ${hi}, too close together for readable tick labels. Subtract a round number from all of them and say so in the axis name` : '';
}

// ---- lettering a word at a time, so the checker sees where each word is even when the line runs off into the distance.
// With `marks`, ^2^ raises and _2_ lowers as usual; without, ^ and _ are ordinary characters, as in file_name
export const measurePlain = (B, str, size) => { let w = 0; for (const c of str) w += (B.font[c] || B.font[' ']).w * size; return w; };
export function letter(B, str, { marks = false, ...o }) {
  const { size } = o, X = o.right || [1, 0, 0], Y = o.up || [0, -1, 0], show = o.show == null ? 1 : o.show, wide = s => marks ? B.measure(s, size) : measurePlain(B, s, size), count = s => [...s].filter(c => !marks || (c !== '^' && c !== '_')).length, words = [];
  if (show <= 0 || !str) return;
  let mode = ''; for (const s of str.split(marks ? /( +)/ : /( +|[\^_])/)) { const open = mode; if (marks) for (const c of s) if (c === '^' || c === '_') mode = mode === c ? '' : c; if (open && words.length) words[words.length - 1] += s; else if (s) words.push(s); }
  const full = wide(str), head = show * (count(str) + 1.5); let x = o.align === 'center' ? -full / 2 : o.align === 'right' ? -full : 0, i = 0;
  for (const s of words) {
    const n = count(s), at = [0, 1, 2].map(k => (o.at[k] || 0) + X[k] * x), g = B.font[s];
    if (marks || (s !== '^' && s !== '_')) { if (head > i && s.trim()) B.text(s, { ...o, at, align: 'left', show: Math.min(1, (head - i) / (n + 1.5)) }); }
    else if (g && head > i) for (const p of g.p) B.poly(p.map(([u, v]) => at.map((a, k) => a + (X[k] * u + Y[k] * v) * size)), o.e == null ? 1 : o.e, o.w || .85, o.ch || 0);
    x += wide(s); i += n;
  }
}
// lines of [start, end) into `str`, broken at spaces, evened out so the last line is not one stray word
export function wrapPlain(B, str, size, max) {
  const fit = room => { const L = []; let a = 0, end = 0; for (const m of str.matchAll(/[^ ]+/g)) { const e = m.index + m[0].length; if (end > a && measurePlain(B, str.slice(a, e), size) > room) { L.push([a, end]); a = m.index; } end = e; } if (end > a) L.push([a, end]); return L; };
  const L = fit(max); let best = L; for (let r = max * .97; r > max * .5; r *= .97) { const k = fit(r); if (k.length > L.length || k.some(([a, b]) => measurePlain(B, str.slice(a, b), size) > r)) break; best = k; }
  return best;
}

// ---- an upright sheet for words and flat drawings. Lay out in page units, x right and y down from the top left of a
// w by h block; the camera drifts slowly round it and the block always lands inside the page body. The drift makes far
// edges a little smaller, so lay out words at `sheetMin(P)` or more to stay readable.
export const sheetMin = P => P.min * 1.2;
export function sheet(B, P, t, seconds, { w, h, depth = .25, sway = .14 }) {
  const U = 1 / 250, [x0, y0, x1, y1] = P.body, W = Math.max(w, x1 - x0) * U / 2, H = Math.max(h, y1 - y0) * U / 2, u = ease(t / seconds), az = k => -Math.PI / 2 + lerp(-sway, sway, k), tilt = [.12, .05], mid = .12 + h * U / 2;
  // `clean: true` only tells frame() to fit the bounds in wide pictures too
  frame(B, { ...P, clean: true }, { at: [0, 0, mid], az: az(u), el: lerp(...tilt, u), dist: 7, aperture: .002, fog: .15, fogStart: 7.2, sweep: [az(0), az(1)], tilt, bounds: [[-W, 0, mid - H], [W, depth, mid + H]] });
  const at = (x, y, d = 0) => [(x - w / 2) * U, d, .12 + (h - y) * U], line = (ax, ay, bx, by, e0, e1 = e0, wd = 1, ch = 0, d = 0) => B.seg(...at(ax, ay, d), ...at(bx, by, d), e0, e1, wd, ch);
  const style = (x, y, size, o) => ({ e: 1, w: 1.1, ...o, at: at(x, y, -.01), right: [U * (o?.squeeze || 1), 0, 0], up: [0, 0, U], size });
  return {
    U, at, line, text: (s, x, y, size, o) => letter(B, s, { ...style(x, y, size, o), marks: true }), plain: (s, x, y, size, o) => letter(B, s, style(x, y, size, o)),
    // a thin glass card: bright front edge, dim back edge, drawn on from the top left as g goes 0 to 1
    card(ax, ay, bx, by, g, { e = .5, back = .14, d = depth, wd = 1 } = {}) {
      if (g <= 0) return; const c = [[ax, ay], [bx, ay], [bx, by], [ax, by], [ax, ay]], side = [bx - ax, by - ay, bx - ax, by - ay], total = 2 * (side[0] + side[1]); let left = total * clamp(g);
      for (let i = 0; i < 4 && left > 0; i++) { const k = Math.min(1, left / side[i]), p = c[i], q = [lerp(p[0], c[i + 1][0], k), lerp(p[1], c[i + 1][1], k)]; line(...p, ...q, e, e, wd); if (d) { line(...p, ...q, back, back, .8, 0, d); B.seg(...at(...p), ...at(...p, d), e * .6, back, .8); } left -= side[i]; }
    },
  };
}
export { TAU };
