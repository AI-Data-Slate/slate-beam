// Where things go on the page. One page is 1080 units tall; 16:9 is 1920 wide, 9:16 is 607.5 wide.
import { TAU, clamp, orbit } from './engine/math.js';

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
// `from` and `over` say when the words are written.
export function caption(B, P, q, t, { place = 'left', from = .4, over = 1.3 } = {}) {
  if (P.clean) return;
  const { title, sub, source } = words(P, q), show = clamp((t - from) / over), later = place === 'centre' ? show : clamp(show * 1.4 - .3), late = clamp((t - 1.5) / 1.2); B.overlay();
  if (!P.tall) {
    const top = place === 'top', mid = place === 'centre', x = mid ? P.w / 2 : 96, y = top ? [112, 164] : [962, 1012], align = mid ? 'center' : 'left';
    if (title) B.text(title, mid ? { at: [x, y[0]], size: 46, track: .14, align, e: 1.2, show } : { at: [x, y[0]], size: 44, track: .10, e: top ? 1.2 : 1.15, w: 1.0, show });
    if (sub) B.text(sub, mid ? { at: [x, y[1]], size: 34, align, e: .5, show: later } : { at: [x, y[1]], size: 34, track: .02, e: top ? .5 : .42, w: .85, show: later });
    if (source) B.text(source, { at: [P.w - 96, top ? 112 : 1012], size: 28, align: 'right', e: .34, show: late });
  } else {
    for (const [l, y, size] of stack(B, P, { title, sub }).lines) B.text(l, size ? { at: [P.margin, y], size, track: .06, e: 1.15, w: 1.0, show } : { at: [P.margin, y], size: 24, track: .02, e: .5, show: later });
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
export { TAU };
