// Where things go on the page. One page is 1080 units tall; 16:9 is 1920 wide, 9:16 is 607.5 wide.
import { TAU, clamp, ease, lerp, orbit } from './engine/math.js';

export const FORMATS = {
  episode: { w: 1920, h: 1080, fps: 30, about: '16:9 clip for an episode' },
  short: { w: 1080, h: 1920, fps: 30, about: '9:16 clip for a Short' },
  glass: { w: 1280, h: 960, fps: 30, clean: true, about: '4:3 clip for an in-scene screen, without title or source line' },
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

export function caption(B, P, { title, sub, source }, t) {
  if (P.clean) return;
  const show = clamp((t - .4) / 1.3), late = clamp((t - 1.5) / 1.2); B.overlay();
  if (!P.tall) {
    if (title) B.text(title, { at: [96, 962], size: 44, track: .10, e: 1.15, w: 1.0, show });
    if (sub) B.text(sub, { at: [96, 1012], size: 34, track: .02, e: .42, w: .85, show: clamp(show * 1.4 - .3) });
    if (source) B.text(source, { at: [P.w - 96, 1012], size: 28, align: 'right', e: .34, show: late });
  } else {
    const max = P.w - 2 * P.margin; let y = 118, size = 38;
    if (title) { let L = wrap(B, title, size, .06, max); while (size > 26 && (L.length > 2 || L.some(l => B.measure(l, size, .06) > max))) { size -= 2; L = wrap(B, title, size, .06, max); } for (const l of L) { B.text(l, { at: [P.margin, y], size, track: .06, e: 1.15, w: 1.0, show }); y += size * 1.22; } }
    if (sub) for (const l of wrap(B, sub, 24, .02, max)) { B.text(l, { at: [P.margin, y], size: 24, track: .02, e: .5, show: clamp(show * 1.4 - .3) }); y += 31; }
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
