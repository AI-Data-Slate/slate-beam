// SVG: an existing line drawing, redrawn by the beam. "svg": "diagram.svg", or the markup itself
import { clamp, ease, lerp } from '../engine/math.js';
import { floor, letter, measurePlain, sheet, sheetMin, wrap } from '../layout.js';
import { LIMITS, SvgError, parseSvg } from '../svg.js';

const inline = s => s.trimStart().startsWith('<svg'), strings = v => v == null || (Array.isArray(v) && v.every(s => typeof s === 'string' && s.trim()));
// two drawings in one clip must not share a slot
const slot = q => { let h = 2166136261; for (const c of JSON.stringify([q.svg, q.hot || [], q.ignore || []])) h = Math.imul(h ^ c.codePointAt(0), 16777619); return 'svg ' + (h >>> 0).toString(36); };

export default {
  about: 'An existing SVG line drawing, redrawn by the beam', measured: false, seconds: 8,
  options: ['hot', 'depth', 'ignore'],
  starter: {
    title: 'WHAT THIS DRAWING SHOWS', sub: 'one plain sentence of detail', hot: ['answer'],
    svg: '<svg viewBox="0 0 400 200"><g fill="none" stroke="black"><rect x="10" y="60" width="130" height="80" rx="12"/><path d="M140 100 H250 M236 90 L250 100 L236 110"/><circle id="answer" cx="320" cy="100" r="68"/></g><text x="75" y="109" font-size="26" text-anchor="middle">question</text><text x="320" y="109" font-size="26" text-anchor="middle">answer</text></svg>',
  },
  validate(q, err) {
    if (typeof q.svg !== 'string' || !q.svg.trim()) err('svg', 'must be the path of an .svg file, or markup that starts with <svg');
    if (!strings(q.hot)) err('hot', 'must list ids or classes from the drawing, like ["answer"]');
    if (!strings(q.ignore)) err('ignore', 'must list the kinds of thing to leave out, like ["image"]');
    if (q.depth != null && !(typeof q.depth === 'number' && q.depth >= 0 && q.depth <= 1)) err('depth', 'must be a number from 0 (flat) to 1');
  },
  load(q, io) {
    if (typeof q.svg !== 'string' || !q.svg.trim() || !strings(q.hot) || !strings(q.ignore)) return {}; // validate() explains these
    const name = inline(q.svg) ? 'the drawing' : q.svg; let src = q.svg, d;
    if (!inline(q.svg)) { let bytes; try { bytes = io.read(q.svg); } catch (e) { if (e?.problems) throw e; return io.fail(`svg: cannot read ${name}. Is it a file?`); } if (bytes.length > LIMITS.bytes) return io.fail(`svg: ${name} is too big; the most is ${LIMITS.bytes / 1e6} MB. Simplify the drawing`); src = new TextDecoder().decode(bytes); }
    try { d = parseSvg(src, { hot: q.hot || [] }); } catch (e) { if (e instanceof SvgError) return io.fail(`svg: ${name} ${e.message}`); throw e; }
    const bad = [], lost = Object.entries(d.lost), skip = q.ignore || [], left = lost.filter(([k]) => !skip.includes(k)), list = a => a.map(n => `"${n}"`).join(', ');
    if (left.length) bad.push(`svg: ${name} uses things that cannot become lines: ${left.map(([k, n]) => `${k} (${n})`).join(', ')}. Change the drawing, or add "ignore": [${list([...skip, ...left.map(l => l[0])])}] to go on without them; the picture will say so`);
    if (d.unmatched.length) bad.push(`hot: nothing in the drawing has the id or class ${list(d.unmatched)}. ${d.names.length ? `It has: ${d.names.slice(0, 20).join(', ')}${d.names.length > 20 ? ', ...' : ''}` : 'It has no ids or classes at all'}`);
    const pts = [...d.lines.flatMap(l => l.p), ...d.words.map(w => w.at)]; if (!pts.length) bad.push(`svg: ${name} has nothing to draw: no visible lines, shapes or text`);
    if (bad.length) return io.fail(bad.join('\n'));
    // keep it small: the drawing travels inside the page. The longer side becomes 1000
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const tall = Math.max(0, ...d.words.map(w => w.size)), k = 1000 / (Math.max(x1 - x0, y1 - y0) || tall || 1), r = v => Math.round(v * 100) / 100, to = ([x, y]) => [r((x - x0) * k), r((y - y0) * k)];
    return { [slot(q)]: { lines: d.lines.map(l => ({ p: l.p.map(to), hot: l.hot ? 1 : 0 })), words: d.words.map(w => ({ ...w, at: to(w.at), size: r(w.size * k), hot: w.hot ? 1 : 0 })), left: lost.map(l => l[0]) } };
  },
  steps: () => [{ name: 'drawing', at: .8, for: 4 }],
  draw(t, B, q, P, data) {
    const D = data?.[slot(q)]; if (!D) throw new Error('the drawing was not loaded with the scene');
    // words count towards the size of the picture, so none are cut off
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const l of D.lines) for (const [x, y] of l.p) grow(x, y);
    for (const w of D.words) { const n = measurePlain(B, w.s, w.size), a = w.anchor === 'center' ? -n / 2 : w.anchor === 'right' ? -n : 0; for (const u of [a, a + n]) for (const v of [-.18 * w.size, .74 * w.size]) grow(w.at[0] + w.right[0] * u + w.up[0] * v, w.at[1] + w.right[1] * u + w.up[1] * v); }
    const min = sheetMin(P), W = P.body[2] - P.body[0] - 20, gone = D.left.length ? wrap(B, `left out: ${D.left.join(', ')}`, min, 0, W - 20) : [], note = gone.length * min * 1.4 + (gone.length ? min * .5 : 0), H = P.body[3] - P.body[1] - 20 - note, k = Math.min(W / Math.max(1e-6, x1 - x0), H / Math.max(1e-6, y1 - y0)), w = (x1 - x0) * k, h = (y1 - y0) * k + note, deep = q.depth ?? .3;
    const S = sheet(B, P, t, q.seconds, { w, h, depth: deep }), X = x => (x - x0) * k, Y = y => (y - y0) * k, len = D.lines.map(l => { let s = 0; for (let i = 1; i < l.p.length; i++) s += Math.hypot(l.p[i][0] - l.p[i - 1][0], l.p[i][1] - l.p[i - 1][1]); return s; }), total = len.reduce((a, b) => a + b, 0) || 1, g = clamp((t - q.at[0]) / 3.2) * 1.25;
    floor(B, Math.min(t, .8)); let before = 0, struts = 0;
    D.lines.forEach((l, i) => {
      const from = before / total; before += len[i]; let left = clamp((g - from) / .25) * len[i]; if (left <= 0) return; const e = l.hot ? 1.5 : .9, wd = l.hot ? 1.7 : 1.3, p = l.p; let tip = null;
      for (let j = 1; j < p.length && left > 0; j++) {
        const a = p[j - 1], b = p[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]), f = d ? Math.min(1, left / d) : 1, c = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; left -= d; S.line(X(a[0]), Y(a[1]), X(c[0]), Y(c[1]), e, e, wd, l.hot); if (f < 1 || left <= 0) tip = c;
        if (!deep) continue; S.line(X(a[0]), Y(a[1]), X(c[0]), Y(c[1]), .13, .13, .8, l.hot, deep);
        // sharp corners and line ends are joined to their copy at the back, which gives the drawing its thickness
        const o = p[j - 2], turn = !o || Math.abs(Math.sin((Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(a[1] - o[1], a[0] - o[0])) / 2)) > .25; if (turn && struts++ < 600) B.seg(...S.at(X(a[0]), Y(a[1])), ...S.at(X(a[0]), Y(a[1]), deep), .32, .08, .8, l.hot);
      }
      if (tip && g < from + .25) B.dot(S.at(X(tip[0]), Y(tip[1])), 10, 3.2, l.hot);
    });
    D.words.forEach((o, i) => letter(B, o.s, { at: S.at(X(o.at[0]), Y(o.at[1]), -.01), right: [o.right[0] * S.U, 0, -o.right[1] * S.U], up: [o.up[0] * S.U, 0, -o.up[1] * S.U], size: o.size * k, align: o.anchor, e: o.hot ? 1.5 : 1.05, w: 1.2, ch: o.hot, show: clamp((t - q.at[0] - 1.2 - 1.6 * i / D.words.length) / .9) }));
    gone.forEach((l, i) => S.text(l, w / 2, h - min * (.3 + 1.4 * (gone.length - 1 - i)), min, { align: 'center', e: .5, w: .9, show: clamp((t - q.at[0] - 3) / .8) }));
  },
};
