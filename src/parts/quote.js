// Quote: a short quotation on a card, with who said it and where. "stress" lights a few of its words.
import { clamp, ease } from '../engine/math.js';
import { floor, measurePlain, sheet, sheetMin, wrapPlain } from '../layout.js';

const MOST = 240, tidy = s => s.replace(/\s+/g, ' ').trim(), size = s => [...s].length;
const spots = (s, part) => { const out = []; for (let i = s.indexOf(part); i >= 0; i = s.indexOf(part, i + 1)) out.push(i); return out; };
const DASH = 1.1; // room for the rule before a name, in letter heights
const writing = q => clamp(size(q.quote) / 40, 1.4, 5.5);

export function layout(q, B, P) {
  const str = tidy(q.quote), marks = !/^["“'‘]/.test(str), min = sheetMin(P), W = P.body[2] - P.body[0] - 12, H = P.body[3] - P.body[1] - 12, by = q.by && tidy(q.by), where = q.where && tidy(q.where); let last;
  for (let S = P.tall ? 56 : 92; S >= min; S -= 2) {
    const pad = S * .85, room = W - 2 * pad, wide = (s, z) => measurePlain(B, s, z), a = Math.max(min * 1.08, S * .56), b = Math.max(min, S * .44), L = wrapPlain(B, str, S, room), A = by ? wrapPlain(B, by, a, room - a * DASH) : [], C = where ? wrapPlain(B, where, b, room) : [];
    const w = Math.max(...L.map(l => wide(str.slice(...l), S)), ...A.map(l => wide(by.slice(...l), a) + a * DASH), ...C.map(l => wide(where.slice(...l), b))), y1 = pad + S * .72, yA = y1 + (L.length - 1) * S * 1.4 + S * .75 + a * .72, yC = (by ? yA + (A.length - 1) * a * 1.35 + b * 1.45 : yA), h = (where ? yC + (C.length - 1) * b * 1.35 : yA + (A.length - 1) * a * 1.35) + pad * .9;
    last = { str, marks, by, where, S, a, b, L, A, C, pad, w: w + 2 * pad, h, y1, yA, yC }; if (w <= room && h <= H) return last;
  }
  return last;
}

export default {
  about: 'A short quotation with its source, a few words lit', measured: false, seconds: 7,
  options: ['by', 'where', 'stress'],
  starter: { title: 'WHAT THEY SAID', sub: 'one plain sentence of detail', quote: 'Put the exact words here, and keep them short.', by: 'who said it', where: 'where it was said, and the date', stress: 'exact words' },
  validate(q, err) {
    for (const k of ['by', 'where', 'stress']) if (q[k] != null && (typeof q[k] !== 'string' || !q[k].trim())) err(k, 'must be text');
    if (q.by == null && q.where == null) err('by', 'a quotation needs a source. Add "by" (who) or "where" (title and date)');
    for (const k of ['by', 'where']) if (typeof q[k] === 'string' && size(q[k]) > 90) err(k, `is ${size(q[k])} characters; the most is 90`);
    if (typeof q.quote !== 'string' || !q.quote.trim()) return err('quote', 'must be the words that were said');
    const n = size(tidy(q.quote)); if (n > MOST) err('quote', `is ${n} characters; more than ${MOST} is too much to read. Pick the part that matters`);
    const long = tidy(q.quote).split(' ').find(w => size(w) > 28); if (long) err('quote', `"${long.slice(0, 28)}..." is too long to fit on a line; the most is 28 characters without a space`);
    if (typeof q.stress === 'string' && q.stress.trim()) { const k = spots(tidy(q.quote), tidy(q.stress)).length; if (!k) err('stress', `"${q.stress}" is not in the quote. Copy the words exactly, with the same capitals`); else if (k > 1) err('stress', `"${q.stress}" is in the quote ${k} times. Add a word before or after it`); }
  },
  steps(q) { const w = writing(q); return [{ name: 'quote', at: .9, for: w }, ...(q.by != null || q.where != null ? [{ name: 'by', at: 1.3 + w, for: 1.2 }] : [])]; },
  draw(t, B, q, P) {
    const K = layout(q, B, P), S = sheet(B, P, t, q.seconds, { w: K.w, h: K.h, depth: .3 }), all = size(K.str), head = clamp((t - q.at[0]) / writing(q)) * (all + 1.5), from = q.stress ? K.str.indexOf(tidy(q.stress)) : -1, to = from < 0 ? -1 : from + tidy(q.stress).length;
    floor(B, Math.min(t, .8)); S.card(0, 0, K.w, K.h, ease((t - .2) / 1.4), { e: .5, back: .14 });
    K.L.forEach(([a, b], j) => {
      let x = K.pad; const hair = u => u > a && K.str[u - 1] !== ' ' && K.str[u] !== ' ' ? K.S * .06 : 0; for (const [u, v, hot] of [[a, Math.min(b, from), 0], [Math.max(a, from), Math.min(b, to), 1], [Math.max(a, to), b, 0]]) {
        if (v <= u) continue; x += hair(u); const s = K.str.slice(u, v), n = size(s); S.plain(s, x, K.y1 + j * K.S * 1.4, K.S, { e: hot ? 1.7 : 1.1, w: hot ? 1.6 : 1.35, ch: hot, show: clamp((head - size(K.str.slice(0, u))) / (n + 1.5)) }); x += measurePlain(B, s, K.S);
      }
    });
    // the quotation marks hang outside the words. They are strokes, not letters, so the words stay exactly as given
    if (K.marks) { const [a, b] = K.L.at(-1), end = K.pad + measurePlain(B, K.str.slice(a, b), K.S), tick = (x, y, lean) => { for (const d of [0, .15]) S.line(x + d * K.S, y - K.S * .76, x + (d + lean) * K.S, y - K.S * .56, 1.1, 1.1, 1.35); }; if (head > .5) tick(K.pad - K.S * .30, K.y1, -.06); if (head >= all + 1.5) tick(end + K.S * .12, K.y1 + (K.L.length - 1) * K.S * 1.4, -.06); }
    const late = t - q.at[1], rule = K.a * .75 * ease(late / .4); if (K.by && rule > 0) S.line(K.pad, K.yA - K.a * .28, K.pad + rule, K.yA - K.a * .28, .85, .85, 1.1);
    K.A.forEach((l, j) => S.plain(K.by.slice(...l), K.pad + K.a * DASH, K.yA + j * K.a * 1.35, K.a, { e: .85, show: clamp(late / .8) }));
    K.C.forEach((l, j) => S.plain(K.where.slice(...l), K.pad, K.yC + j * K.b * 1.35, K.b, { e: .5, w: .9, show: clamp((late - (K.by ? .3 : 0)) / .8) }));
  },
};
