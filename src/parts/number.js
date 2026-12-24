// Number: one big figure and what it means. "number": "2.25x", "means": "as much per task", "was": "1.01", "now": "2.28"
import { clamp, ease } from '../engine/math.js';
import { badText, board, deck, wrapEven } from '../layout.js';

// the pen strokes of a word around its centre, letter by letter, in the order Stage.text writes them
function strokes(B, str, size) {
  const out = []; let x = -B.measure(str, size) / 2, mode = '';
  for (const c of str) {
    if (c === '^' || c === '_') { mode = mode === c ? '' : c; continue; }
    const g = B.font[c] || B.font[' '], k = mode ? .62 : 1, dy = mode === '^' ? .38 : mode === '_' ? -.18 : 0, x0 = x; out.push(g.p.map(p => p.map(a => [x0 + a[0] * size * k, (a[1] * k + dy) * size]))); x += g.w * size * k;
  }
  return out;
}
// where the pen is when `show` of the word is written; null when it is off the page
function pen(letters, show) {
  const f = show * (letters.length + 1.5), i = Math.floor(f), L = letters[i]; if (!L || show <= 0) return null;
  let left = (f - i) * L.reduce((n, p) => n + p.length - 1, 0); for (const p of L) { if (left <= p.length - 1) { const j = Math.min(p.length - 2, Math.floor(left)), k = left - j, a = p[j], c = p[j + 1]; return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k]; } left -= p.length - 1; } return null;
}

const quoted = (v, max) => typeof v === 'number' ? `must be in quotes, like "${v}", so it is shown exactly as you write it` : badText(v, max);

export default {
  about: 'One big figure and what it means', measured: true, seconds: 7,
  options: ['means', 'was', 'now'],
  starter: { title: 'THE ONE NUMBER TO REMEMBER', sub: 'one plain sentence of detail', source: 'where the number comes from', number: '2.25x', means: 'as much per task', was: '1.01', now: '2.28' },
  validate(q, err) {
    const a = quoted(q.number, 10); if (a) err('number', a); else if (!/[\p{N}∞]/u.test(q.number)) err('number', `"${q.number}" has no figure in it; write the number itself, like "2.25x"`);
    const b = badText(q.means, 60); if (b) err('means', `${b}. It says in plain words what the number means`);
    for (const [k, other] of [['was', 'now'], ['now', 'was']]) if (q[k] != null) { const m = quoted(q[k], 12); if (m) err(k, m); if (q[other] == null) err(k, `needs "${other}" beside it, so there is something to compare. Add it or remove "${k}"`); }
  },
  steps: q => q.was != null ? [{ name: 'was', at: .7, for: .9 }, { name: 'now', at: 1.6, for: .9 }, { name: 'number', at: 2.6, for: 2.4 }] : [{ name: 'number', at: .8, for: 2.4 }],
  draw(t, B, q, P) {
    const b = board(B, P, ease(t / q.seconds)), pair = q.was != null, mid = b.W / 2, ws = P.min * (P.tall ? 1.4 : 1.8), L = wrapEven(B, q.means, ws, b.W * .94), vs0 = P.min * 2.1, ns = P.min * 1.15, col = b.W * (P.tall ? .27 : .17), vs = pair ? Math.min(vs0, col * 1.6 / Math.max(B.measure(q.was, 1), B.measure(q.now, 1))) : 0;
    const row = pair ? vs + ns * 2.4 : 0, words = L.length * ws * 1.45 + ws * .5, fs = Math.min((b.H - row - words) * .86, b.W * .94 / B.measure(q.number, 1), b.H * .56), tall = row + fs * 1.1 + words, top = (b.H + tall) / 2, base = top - row - fs * .9, at = q.at.at(-1);
    const xs = []; for (let i = 0; i <= 12; i++) xs.push(b.W * i / 12); deck(b, t, xs, 0, true);
    if (pair) {
      [['was', q.was, -1], ['now', q.now, 1]].forEach(([k, v, s], i) => { const u = t - q.at[i], x = mid + s * col; b.text(k, x, top - ns * .8, { size: ns, align: 'center', e: .8, w: 1, show: clamp(u / .4) }); b.text(v, x, top - ns * 1.5 - vs * .74, { size: vs, align: 'center', e: i ? 1.3 : .9, w: 1.35, show: clamp((u - .15) / .7) }); });
      const f = ease((t - q.at[1] + .3) / .6), z = top - ns * 1.5 - vs * .4, l = P.min * 1.1; if (f > 0) { b.line(mid - l, z, mid - l + 2 * l * f, z, .2, .9, 1.1); if (f === 1) for (const o of [-1, 1]) b.line(mid + l, z, mid + l - P.min * .4, z + o * P.min * .3, .9, .6, 1.1); }
    }
    // the final value is written once, stroke by stroke. It never counts up
    const u = t - at; if (u <= 0) return; const show = clamp(u / 1.5), letters = strokes(B, q.number, fs), back = ease((u - 1.4) / .9), tip = pen(letters, show);
    b.text(q.number, mid, base, { size: fs, align: 'center', e: 1.9, w: 2.8, ch: 1, show });
    if (tip) { b.dot(mid + tip[0], base + tip[1], 14, 4, 1); b.dot(mid + tip[0], base + tip[1], .5, 16, 1); }
    if (back > 0) for (const p of letters.flat()) { // once written it gains depth: fainter copies behind, tied at the ends of each stroke
      for (let y = 1; y <= 6; y++) for (let i = 1; i < p.length; i++) b.line(mid + p[i - 1][0], base + p[i - 1][1], mid + p[i][0], base + p[i][1], .3 * back * Math.exp(-y * .42), undefined, .8, 1, y * 15);
      for (const a of [p[0], p.at(-1)]) b.line(mid + a[0], base + a[1], mid + a[0], base + a[1], .5 * back, .03, .8, 1, 0, 90);
    }
    L.forEach((l, i) => b.text(l, mid, base - fs * .2 - ws * (1.2 + i * 1.45), { size: ws, align: 'center', e: 1.1, w: 1.2, show: clamp((u - 1.3 - i * .3) / .8) }));
  },
};
