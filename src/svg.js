// Read an SVG drawing into plain lines and words. The file is treated as hostile: no entities of its own, nothing fetched,
// nothing run, hard limits on size, and every pattern below matches in one pass from a fixed spot.
import { clamp } from './engine/math.js';

export class SvgError extends Error {}
export const LIMITS = { bytes: 2_000_000, elements: 5000, depth: 60, points: 40000, words: 300, work: 1e6 };
const no = m => { throw new SvgError(m); };

// ---- markup
const TAG = /[A-Za-z_][\w:.-]*/y, ATTR = /[^\s=<>"'\/]+/y, WS = /\s*/y, NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const match = (re, s, i) => { re.lastIndex = i; const m = re.exec(s); return m ? m[0] : null; };
const decode = s => !s.includes('&') ? s : s.replace(/&([#\w]{0,12});?/g, (all, n) => {
  if (Object.hasOwn(NAMED, n) && all.endsWith(';')) return NAMED[n];
  const c = /^#\d+$/.test(n) ? parseInt(n.slice(1), 10) : /^#[xX][\da-fA-F]+$/.test(n) ? parseInt(n.slice(2), 16) : NaN;
  if (!(c > 0 && c <= 0x10ffff) || (c >= 0xd800 && c < 0xe000)) no(`uses "${all}", which is not a standard character code`);
  return String.fromCodePoint(c);
});
const local = t => t.startsWith('svg:') ? t.slice(4) : t;

export function parseXml(src) {
  if (src.length > LIMITS.bytes) no(`is too big; the most is ${LIMITS.bytes / 1e6} MB. Simplify the drawing`);
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
  const line = i => { let n = 1; for (let k = src.indexOf('\n'); k >= 0 && k < i; k = src.indexOf('\n', k + 1)) n++; return n; }, broken = (i, m) => no(`is not well formed on line ${line(i)}: ${m}`);
  const stack = []; let root = null, i = 0, count = 0, doctype = false;
  const upto = (mark, from, what) => { const k = src.indexOf(mark, from); if (k < 0) broken(from, `${what} never ends`); return k; };
  const words = s => { if (stack.length && s) stack.at(-1).kids.push({ text: s }); else if (s.trim()) broken(i, 'there is text outside the drawing'); };
  while (i < src.length) {
    const lt = src.indexOf('<', i); if (lt < 0) { words(decode(src.slice(i))); break; }
    if (lt > i) words(decode(src.slice(i, lt)));
    if (src.startsWith('<!--', lt)) { i = upto('-->', lt + 4, 'a comment') + 3; continue; }
    if (src.startsWith('<![CDATA[', lt)) { const e = upto(']]>', lt + 9, 'a CDATA block'); words(src.slice(lt + 9, e)); i = e + 3; continue; }
    if (src.startsWith('<?', lt)) { i = upto('?>', lt + 2, 'a "<?" block') + 2; continue; }
    if (src.startsWith('<!', lt)) {
      if (root || doctype || src.slice(lt, lt + 9).toUpperCase() !== '<!DOCTYPE') broken(lt, 'unexpected "<!"');
      const e = upto('>', lt, 'the DOCTYPE'); if (src.slice(lt, e).includes('[')) no('declares its own entities or document rules, which is not allowed. Save it again as plain SVG');
      doctype = true; i = e + 1; continue;
    }
    if (src[lt + 1] === '/') { const t = match(TAG, src, lt + 2), e = upto('>', lt, 'a closing tag'), top = stack.pop(); if (!top || top.raw !== t) broken(lt, `</${t || ''}> closes nothing`); i = e + 1; continue; }
    const raw = match(TAG, src, lt + 1); if (!raw) broken(lt, 'a stray "<"');
    if (root && !stack.length) broken(lt, 'there is more than one drawing');
    if (++count > LIMITS.elements) no(`has more than ${LIMITS.elements} elements. Simplify the drawing`);
    const el = { raw, tag: local(raw), at: new Map(), kids: [] }; i = lt + 1 + raw.length;
    for (;;) {
      i += match(WS, src, i).length;
      if (src[i] === '>') { i++; stack.push(el); break; }
      if (src[i] === '/' && src[i + 1] === '>') { i += 2; el.done = true; break; }
      const name = match(ATTR, src, i); if (!name) broken(i, `<${raw}> is cut off or has a stray character`);
      i += name.length; i += match(WS, src, i).length; if (src[i] !== '=') broken(i, `"${name.slice(0, 40)}" has no value`); i++; i += match(WS, src, i).length;
      const quote = src[i]; if (quote !== '"' && quote !== "'") broken(i, `the value of "${name.slice(0, 40)}" needs quotes`);
      const e = upto(quote, i + 1, `the value of "${name.slice(0, 40)}"`), k = name === 'xlink:href' ? 'href' : name; if (!el.at.has(k)) el.at.set(k, decode(src.slice(i + 1, e))); i = e + 1;
    }
    if (stack.length > LIMITS.depth) no(`nests elements more than ${LIMITS.depth} deep. Ungroup some of the drawing`);
    const parent = el.done ? stack.at(-1) : stack.at(-2); if (parent) parent.kids.push(el); else root = el;
  }
  if (stack.length) no(`is not well formed: <${stack.at(-1).raw}> is never closed`);
  if (root?.tag !== 'svg') no('is not an SVG drawing: it must start with <svg');
  return root;
}

// ---- numbers, lengths and transforms
const NUM = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y, GAP = /[\s,]*/y;
const quote = s => `"${s.length > 40 ? s.slice(0, 40) + '...' : s}"`;
const finite = (v, s) => Number.isFinite(v) && Math.abs(v) < 1e9 ? v : no(`has a number too large to draw: ${quote(s)}`);
export function numbers(s) { const out = []; let i = match(GAP, s, 0).length; while (i < s.length) { const n = match(NUM, s, i); if (!n) no(`has a list of numbers it cannot read: ${quote(s)}`); out.push(finite(+n, n)); i += n.length; i += match(GAP, s, i).length; } return out; }
const UNIT = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, Q: 96 / 101.6 };
function len(v, or, { full = 0, em = 16 } = {}) {
  if (v == null || v.trim() === '' || v.trim() === 'auto') return or;
  const s = v.trim(), n = match(NUM, s, 0), u = n && s.slice(n.length).trim(); if (n == null) no(`has a length it cannot read: ${quote(s)}`);
  const k = u === '%' ? full / 100 : u === 'em' ? em : u === 'rem' ? 16 : u === 'ex' ? em / 2 : UNIT[u]; if (k == null) no(`has a length it cannot read: ${quote(s)}`);
  return finite(+n * k, s);
}
export const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const I = [1, 0, 0, 1, 0, 0], STEP = /([A-Za-z]+)\s*\(([^()]*)\)/y, rad = d => d * Math.PI / 180;
const MOVES = {
  matrix: [[6], a => a], translate: [[1, 2], ([x, y = 0]) => [1, 0, 0, 1, x, y]], scale: [[1, 2], ([x, y = x]) => [x, 0, 0, y, 0, 0]],
  rotate: [[1, 3], ([d, x = 0, y = 0]) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; }],
  skewX: [[1], ([d]) => [1, 0, Math.tan(rad(d)), 1, 0, 0]], skewY: [[1], ([d]) => [1, Math.tan(rad(d)), 0, 1, 0, 0]],
};
export function transform(s) {
  let m = I, i = match(GAP, s, 0).length; if (s.trim() === 'none') return m;
  while (i < s.length) {
    STEP.lastIndex = i; const r = STEP.exec(s), f = r && Object.hasOwn(MOVES, r[1]) && MOVES[r[1]], a = f && numbers(r[2]);
    if (!f || !f[0].includes(a.length)) no(`has a transform it cannot read: ${quote(s.slice(i))}`);
    m = mul(m, f[1](a)); i += r[0].length; i += match(GAP, s, i).length;
  }
  m.forEach(v => finite(v, s)); return m;
}

// ---- shapes. Each returns runs of [x, y] points; `tol` is how far a chord may sit from the true curve
const even = n => 2 * Math.ceil(clamp(n, 1, 400) / 2); // an even count always includes the middle of the curve
const bend = (a, b, c) => Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]);
export function arc(p, rx, ry, turn, large, sweep, q, tol) { // the endpoint form from the SVG standard, appendix B.2.4
  if (p[0] === q[0] && p[1] === q[1]) return []; rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry) return [q];
  const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), hx = (p[0] - q[0]) / 2, hy = (p[1] - q[1]) / 2, x = c * hx + s * hy, y = c * hy - s * hx, over = (x / rx) ** 2 + (y / ry) ** 2;
  if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, 1 / ((x / rx) ** 2 + (y / ry) ** 2) - 1)), cx = k * rx * y / ry, cy = -k * ry * x / rx, mx = c * cx - s * cy + (p[0] + q[0]) / 2, my = s * cx + c * cy + (p[1] + q[1]) / 2;
  const a = Math.atan2((y - cy) / ry, (x - cx) / rx); let d = Math.atan2((-y - cy) / ry, (-x - cx) / rx) - a; if (sweep && d < 0) d += 2 * Math.PI; if (!sweep && d > 0) d -= 2 * Math.PI;
  const n = even(Math.abs(d) / (2 * Math.acos(1 - Math.min(.5, tol / Math.max(rx, ry))))), out = [];
  for (let i = 1; i < n; i++) { const g = a + d * i / n, u = rx * Math.cos(g), v = ry * Math.sin(g); out.push([mx + c * u - s * v, my + s * u + c * v]); }
  out.push(q); return out;
}
const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
export function path(d, tol = .1) {
  const runs = []; let run = null, i = match(GAP, d, 0).length, cmd = '', p = [0, 0], start = p, c2 = null, q1 = null, total = 0, moved = false;
  const bad = m => no(`has a path it cannot read at character ${i + 1}: ${m}`);
  const put = (...pts) => { if (!run) runs.push(run = [p]); run.push(...pts); p = pts.at(-1); if ((total += pts.length) > LIMITS.points) no(`has a path with more than ${LIMITS.points} points. Simplify the drawing`); };
  while (i < d.length) {
    if (/[A-Za-z]/.test(d[i])) { cmd = d[i++]; if (!Object.hasOwn(ARGS, cmd.toUpperCase())) { i--; bad(`"${cmd}" is not a path command`); } if (!moved && !/m/i.test(cmd)) { i--; bad('it must start with M'); } i += match(GAP, d, i).length; }
    else if (!cmd || /z/i.test(cmd)) bad(`${quote(d.slice(i, i + 8))} has no command before it`);
    const K = cmd.toUpperCase(), rel = cmd !== K, a = [], o = rel ? p : [0, 0];
    for (let k = 0; k < ARGS[K]; k++) { // the two arc flags are single digits and may be run together
      const n = K === 'A' && (k === 3 || k === 4) ? (/[01]/.test(d[i] || '') ? d[i] : null) : match(NUM, d, i); if (n == null) bad(`"${cmd}" needs ${ARGS[K]} number${ARGS[K] > 1 ? 's' : ''}`);
      a.push(finite(+n, n)); i += n.length; i += match(GAP, d, i).length;
    }
    const at = k => [o[0] + a[k], o[1] + a[k + 1]], mirror = c => c ? [2 * p[0] - c[0], 2 * p[1] - c[1]] : p; let n2 = null, n1 = null;
    if (K === 'M') { p = start = at(0); run = null; moved = true; cmd = rel ? 'l' : 'L'; }
    else if (K === 'Z') { if (run) put(start); p = start; run = null; }
    else if (K === 'L') put(at(0));
    else if (K === 'H') put([o[0] + a[0], p[1]]);
    else if (K === 'V') put([p[0], o[1] + a[0]]);
    else if (K === 'C' || K === 'S') {
      const s = p, b = K === 'C' ? at(0) : mirror(c2), c = at(K === 'C' ? 2 : 0), e = at(K === 'C' ? 4 : 2), n = even(Math.sqrt(.75 * Math.max(bend(s, b, c), bend(b, c, e)) / tol)), out = [];
      for (let j = 1; j < n; j++) { const t = j / n, u = 1 - t; out.push([0, 1].map(k => u * u * u * s[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * e[k])); } put(...out, e); n2 = c;
    } else if (K === 'Q' || K === 'T') {
      const s = p, b = K === 'Q' ? at(0) : mirror(q1), e = at(K === 'Q' ? 2 : 0), n = even(Math.sqrt(bend(s, b, e) / 4 / tol)), out = [];
      for (let j = 1; j < n; j++) { const t = j / n, u = 1 - t; out.push([0, 1].map(k => u * u * s[k] + 2 * u * t * b[k] + t * t * e[k])); } put(...out, e); n1 = b;
    } else if (K === 'A') { const e = at(5), pts = arc(p, a[0], a[1], a[2], a[3], a[4], e, tol); if (pts.length) put(...pts); }
    c2 = n2; q1 = n1;
  }
  return runs;
}
const ellipse = (x, y, rx, ry, tol) => [[[x + rx, y], ...arc([x + rx, y], rx, ry, 0, 0, 1, [x - rx, y], tol), ...arc([x - rx, y], rx, ry, 0, 0, 1, [x + rx, y], tol)]];
function rect(x, y, w, h, rx, ry, tol) {
  if (rx == null) rx = ry; if (ry == null) ry = rx; rx = clamp(rx || 0, 0, w / 2); ry = clamp(ry || 0, 0, h / 2);
  if (!rx || !ry) return [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]];
  const c = (a, b) => arc(a, rx, ry, 0, 0, 1, b, tol), X = x + w, Y = y + h;
  return [[[x + rx, y], [X - rx, y], ...c([X - rx, y], [X, y + ry]), [X, Y - ry], ...c([X, Y - ry], [X - rx, Y]), [x + rx, Y], ...c([x + rx, Y], [x, Y - ry]), [x, y + ry], ...c([x, y + ry], [x + rx, y])]];
}
function dashes(run, pattern) {
  const out = []; let k = 0, left = pattern[0], cur = [run[0]];
  for (let i = 1; i < run.length; i++) {
    let a = run[i - 1]; const b = run[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (d > left) { a = [a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d]; d -= left; if (k % 2 === 0) { cur.push(a); out.push(cur); cur = null; } else cur = [a]; left = pattern[++k % pattern.length]; if (out.length > LIMITS.points) no('has too many dashes. Make them longer or the line solid'); }
    left -= d; if (cur) cur.push(b);
  }
  if (cur && cur.length > 1) out.push(cur); return out;
}
// keep what lies inside [x, y, w, h], as the original does
function crop(run, [x, y, w, h]) {
  const e = 1e-6 * Math.max(w, h), X0 = x - e, Y0 = y - e, X1 = x + w + e, Y1 = y + h + e; if (run.every(p => p[0] >= X0 && p[0] <= X1 && p[1] >= Y0 && p[1] <= Y1)) return [run];
  const out = []; let cur = null;
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], dx = b[0] - a[0], dy = b[1] - a[1]; let s = 0, t = 1;
    for (const [d, r] of [[-dx, a[0] - X0], [dx, X1 - a[0]], [-dy, a[1] - Y0], [dy, Y1 - a[1]]]) { if (d === 0) { if (r < 0) t = -1; } else if (d < 0) s = Math.max(s, r / d); else t = Math.min(t, r / d); }
    if (s > t) { cur = null; continue; } const f = k => k === 0 ? a : k === 1 ? b : [a[0] + dx * k, a[1] + dy * k];
    if (!cur || s > 0) out.push(cur = [f(s)]); cur.push(f(t)); if (t < 1) cur = null;
  }
  return out;
}

const inverse = ([a, b, c, d, e, f]) => { const k = a * d - b * c; return k ? [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k] : null; };
// keep what lies inside a box that may itself be turned, such as the edge of an arrowhead
const within = (run, { m, back, room }) => crop(run.map(p => apply(back, p)), room).map(r => r.map(p => apply(m, p)));

// ---- styles: plain tag, .class, #id and * rules. Anything cleverer is reported
const CSS_NAME = /^(?:\*|[A-Za-z][\w-]*)?(?:[.#][A-Za-z_][\w-]*)?$/;
const declarations = s => s.split(';').map(d => { const k = d.indexOf(':'); return k < 0 ? null : [d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).replace('!important', '').trim()]; }).filter(Boolean);
function css(src, rules, lost) {
  let s = '', i = 0; for (;;) { const a = src.indexOf('/*', i); if (a < 0) { s += src.slice(i); break; } s += src.slice(i, a); const b = src.indexOf('*/', a + 2); if (b < 0) break; i = b + 2; }
  if (/@import/i.test(s)) no('loads a style sheet from somewhere else, which is not allowed. Remove the @import line');
  for (i = 0; ;) {
    const a = s.indexOf('{', i); if (a < 0) break; const sel = s.slice(i, a).trim();
    if (sel.startsWith('@')) { lost('style rule'); let deep = 1, k = a + 1; while (k < s.length && deep) { if (s[k] === '{') deep++; else if (s[k] === '}') deep--; k++; } i = k; continue; }
    const b = s.indexOf('}', a), body = declarations(s.slice(a + 1, b < 0 ? undefined : b)); i = b < 0 ? s.length : b + 1;
    for (const one of sel.split(',').map(x => x.trim())) { if (!one || !CSS_NAME.test(one)) { lost('style rule'); continue; } const k = one.search(/[.#]/), tag = k < 0 ? one : one.slice(0, k), mark = k < 0 ? '' : one.slice(k); rules.push({ tag: tag === '*' ? '' : tag, mark, rank: (mark[0] === '#' ? 100 : mark ? 10 : 0) + (tag && tag !== '*' ? 1 : 0), body }); }
    if (rules.length > 2000) no('has more than 2000 style rules. Simplify the drawing');
  }
}

const PASSED = ['fill', 'stroke', 'visibility', 'font-size', 'text-anchor', 'dominant-baseline', 'stroke-dasharray', 'fill-opacity', 'stroke-opacity', 'marker-start', 'marker-mid', 'marker-end', 'marker', 'stroke-width'];
const OWN = ['display', 'opacity', 'clip-path', 'mask', 'filter', 'transform', 'transform-origin', 'transform-box', 'overflow'], EFFECT = { 'clip-path': 'clipPath', mask: 'mask', filter: 'filter' };
const SILENT = new Set(['defs', 'title', 'desc', 'metadata', 'style', 'symbol', 'linearGradient', 'radialGradient', 'pattern', 'marker', 'clipPath', 'mask', 'filter', 'view']);
const SHAPES = new Set(['path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse']), ANIMATED = new Set(['animate', 'animateTransform', 'animateMotion', 'set', 'animateColor', 'discard']);

// returns { box, lines: [{ p, hot }], words: [{ s, at, size, right, up, anchor, hot }], lost: { name: count }, names, unmatched }
export function parseSvg(src, { hot = [] } = {}) {
  const root = parseXml(src), ids = new Map(), names = new Set(), rules = [], lost = {}, lines = [], words = [], found = new Set(); let visited = 0, points = 0, work = 0;
  // everything that takes time is counted here, also what ends up outside the picture
  const spend = n => { if ((work += n) > LIMITS.work) no('takes too much work to draw once its repeated parts are counted. Simplify the drawing'); };
  const lose = (n, k = 1) => { lost[n] = (lost[n] || 0) + k; };
  (function scan(el) { const id = el.at.get('id'); if (id) { if (!ids.has(id)) ids.set(id, el); names.add(id); } for (const c of classes(el)) names.add(c); if (el.tag === 'style') css(el.kids.map(k => k.text || '').join(''), rules, lose); for (const k of el.kids) if (k.tag) scan(k); })(root);
  rules.sort((a, b) => a.rank - b.rank);

  function style(el, up) {
    let size = 0; for (const x of el.at.values()) size += x.length; spend(1 + size / 8 + rules.length / 50);
    const v = {}, cl = new Set(classes(el)), id = el.at.get('id'), take = (k, x) => { if (x !== 'inherit') v[k] = x; };
    for (const k of [...PASSED, ...OWN]) if (el.at.has(k)) take(k, el.at.get(k).trim());
    for (const r of rules) if ((!r.tag || r.tag === el.tag) && (!r.mark || (r.mark[0] === '#' ? r.mark.slice(1) === id : cl.has(r.mark.slice(1))))) { spend(r.body.length / 4); for (const [k, x] of r.body) take(k, x); }
    if (el.at.has('style')) for (const [k, x] of declarations(el.at.get('style'))) take(k, x);
    const s = {}; for (const k of PASSED) s[k] = v[k] ?? up[k]; for (const k of OWN) s[k] = v[k];
    const fs = v['font-size'] ?? (v.font && /\b\d{1,5}(?:\.\d{1,5})?(?:px|pt|em|rem)\b/.exec(v.font)?.[0]);
    s.size = fs == null ? up.size : SIZES[fs] ?? len(fs, up.size, { full: up.size, em: up.size });
    const mine = hot.filter(h => h === id || cl.has(h)); mine.forEach(h => found.add(h)); s.hot = up.hot || mine.length > 0;
    s.m = mul(up.m, turned(s, up)); s.vw = up.vw; s.vh = up.vh; s.inMarker = up.inMarker; s.clip = up.clip; return s;
  }
  function turned(s, up) { // a transform turns about the corner of the drawing unless transform-origin names another spot
    const T = s.transform ? transform(s.transform.replace(/deg|px/g, '')) : I; if (!s.transform || !s['transform-origin']) return T;
    if (s['transform-box'] && s['transform-box'] !== 'view-box') { lose('transform-box'); return T; }
    let [a, b = 'center'] = s['transform-origin'].split(/\s+/); if (/^(top|bottom)$/.test(a) || /^(left|right)$/.test(b)) [a, b] = [b, a];
    const PLACE = { left: '0%', top: '0%', center: '50%', right: '100%', bottom: '100%' }, x = len(PLACE[a] || a, 0, { full: up.vw, em: s.size }), y = len(PLACE[b] || b, 0, { full: up.vh, em: s.size });
    return mul(mul([1, 0, 0, 1, x, y], T), [1, 0, 0, 1, -x, -y]);
  }
  const off = v => v != null && parseFloat(v) === 0, paint = (v, o) => v === 'none' || v === 'transparent' || off(o) ? '' : v.startsWith('url(') ? 'url' : 'plain';
  const local1 = (el, what) => { const h = (el.at.get('href') || '').trim(); if (!h.startsWith('#')) no(`${what} points at ${quote(h)}. Only parts of the same drawing can be used, as "#name"`); const t = ids.get(h.slice(1)); return t || no(`${what} points at "${h.slice(0, 40)}", which is not in the drawing`); };
  const fit = (el, w, h) => { // a viewBox scaled to fit and placed as the standard says
    const vb = el.at.get('viewBox'); if (!vb) return [I, w, h]; const [x, y, bw, bh] = viewBox(vb), par = el.at.get('preserveAspectRatio') || 'xMidYMid meet';
    let sx = w / bw, sy = h / bh; if (!par.includes('none')) sx = sy = par.includes('slice') ? Math.max(sx, sy) : Math.min(sx, sy);
    const put = (n, room) => par.includes(n + 'Min') || par.includes('none') ? 0 : par.includes(n + 'Max') ? room : room / 2;
    return [[sx, 0, 0, sy, put('x', w - bw * sx) - x * sx, put('Y', h - bh * sy) - y * sy], bw, bh];
  };

  const vb = root.at.get('viewBox'), W = len(root.at.get('width')?.includes('%') ? null : root.at.get('width'), 0), H = len(root.at.get('height')?.includes('%') ? null : root.at.get('height'), 0);
  let box = vb ? viewBox(vb) : W > 0 && H > 0 ? [0, 0, W, H] : null; const tol = box ? Math.max(box[2], box[3]) / 4000 : .05;

  function walk(el, up, trail) {
    const tag = el.tag; if (SILENT.has(tag) || tag.includes(':')) return;
    if (++visited > LIMITS.elements) no(`draws more than ${LIMITS.elements} elements once its repeated parts are counted. Simplify the drawing`);
    if (trail.length > LIMITS.depth) no(`nests elements more than ${LIMITS.depth} deep. Ungroup some of the drawing`);
    if (ANIMATED.has(tag)) return lose('animation');
    const s = style(el, up); if (s.display === 'none' || off(s.opacity)) return;
    const seen = s.visibility !== 'hidden' && s.visibility !== 'collapse';
    for (const k in EFFECT) if (s[k] && s[k] !== 'none') lose(EFFECT[k]);
    const next = [...trail, el], into = (e, st) => { for (const k of e.kids) if (k.tag) walk(k, st, next); };
    if (tag === 'g' || tag === 'a') return into(el, s);
    if (tag === 'switch') { const k = el.kids.find(c => c.tag && c.tag !== 'foreignObject' && !c.at.has('requiredExtensions')); return k ? walk(k, s, next) : el.kids.some(c => c.tag) ? lose('foreignObject') : undefined; }
    if (tag === 'svg') { if (el === root) return into(el, s); const [f, vw, vh] = fit(el, len(el.at.get('width'), s.vw, { full: s.vw }), len(el.at.get('height'), s.vh, { full: s.vh })); return into(el, { ...s, m: mul(mul(s.m, [1, 0, 0, 1, len(el.at.get('x'), 0, { full: s.vw }), len(el.at.get('y'), 0, { full: s.vh })]), f), vw, vh }); }
    if (tag === 'use') {
      const t = local1(el, '<use>'); if (next.includes(t)) no(`has a <use> of "${el.at.get('href').slice(0, 40)}" that contains itself`);
      const at = { ...s, m: mul(s.m, [1, 0, 0, 1, len(el.at.get('x'), 0, { full: s.vw }), len(el.at.get('y'), 0, { full: s.vh })]) };
      if (t.tag !== 'symbol') return walk(t, at, next); const inner = style(t, at); if (inner.display === 'none') return;
      const [f, vw, vh] = fit(t, len(el.at.get('width'), s.vw, { full: s.vw }), len(el.at.get('height'), s.vh, { full: s.vh })); next.push(t); return into(t, { ...inner, m: mul(inner.m, f), vw, vh });
    }
    if (tag === 'text') return seen && text(el, s);
    if (!SHAPES.has(tag)) return lose(tag.slice(0, 30));
    if (!seen) return; for (const k of el.kids) if (ANIMATED.has(k.tag)) lose('animation');
    const drawn = paint(s.stroke, s['stroke-opacity']), filled = tag !== 'line' && paint(s.fill, s['fill-opacity']); if (!drawn && !filled) return;
    if (!drawn && filled === 'url') lose('gradient or pattern fill');
    const size = Math.max(Math.hypot(s.m[0], s.m[1]), Math.hypot(s.m[2], s.m[3])); if (!size) return;
    const t = tol / size, X = (k, or = 0) => len(el.at.get(k), or, { full: s.vw, em: s.size }), Y = (k, or = 0) => len(el.at.get(k), or, { full: s.vh, em: s.size }); let runs = [];
    if (tag === 'path') runs = path(el.at.get('d') || '', t);
    else if (tag === 'line') runs = [[[X('x1'), Y('y1')], [X('x2'), Y('y2')]]];
    else if (tag === 'polyline' || tag === 'polygon') { const n = numbers(el.at.get('points') || ''); if (n.length % 2) no(`has a ${tag} with an odd number of coordinates`); const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); if (p.length > 1) runs = [tag === 'polygon' ? [...p, p[0]] : p]; }
    else if (tag === 'rect') { const w = X('width'), h = Y('height'); if (w < 0 || h < 0) no('has a rect with a negative size'); if (w && h) runs = rect(X('x'), Y('y'), w, h, X('rx', null), Y('ry', null), t); }
    else { const r = X('r'), rx = tag === 'circle' ? r : X('rx', null) ?? Y('ry'), ry = tag === 'circle' ? r : Y('ry', null) ?? X('rx'); if (rx < 0 || ry < 0) no(`has a ${tag} with a negative radius`); if (rx && ry) runs = ellipse(X('cx'), Y('cy'), rx, ry, t); }
    if (!s.inMarker && ['line', 'path', 'polyline', 'polygon'].includes(tag)) markers(tag, runs.filter(r => r.length > 1), s, next);
    if (!drawn) runs = runs.map(r => r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r : [...r, r[0]]); // a fill always closes its shape
    else if (s['stroke-dasharray'] && s['stroke-dasharray'] !== 'none') { let d = s['stroke-dasharray'].split(/[\s,]+/).filter(Boolean).map(x => len(x, 0, { full: s.vw, em: s.size })); if (d.length % 2) d = [...d, ...d]; const sum = d.reduce((a, b) => a + b, 0); if (d.every(x => x >= 0) && sum * size > tol * 8) runs = runs.flatMap(r => dashes(r, d)); }
    for (const r of runs) { spend(r.length); if (r.length < 2) continue; const p = r.map(x => apply(s.m, x)); for (const c of (s.clip ? within(p, s.clip) : [p]).flatMap(p => (box ? crop(p, box) : [p]))) { if (c.length < 2) continue; if ((points += c.length) > LIMITS.points) no(`needs more than ${LIMITS.points} points. Simplify the drawing`); lines.push({ p: c, hot: s.hot }); } }
  }

  // arrowheads and dots at the ends of a line. The middle of a path is not known once it is flattened, so that one is reported
  function markers(tag, runs, s, trail) {
    if (!runs.length) return; const tidy = r => r.filter((p, i) => !i || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1]), unit = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }, a = tidy(runs[0]), b = tidy(runs.at(-1)); if (a.length < 2 || b.length < 2) return;
    for (const [k, spots] of [['marker-start', () => [[a[0], unit(a[0], a[1])]]], ['marker-mid', () => a.slice(1, -1).map((p, i) => { const u = unit(a[i], p), v = unit(p, a[i + 2]); return [p, [u[0] + v[0], u[1] + v[1]]]; })], ['marker-end', () => [[b.at(-1), unit(b.at(-2), b.at(-1))]]]]) {
      const v = s[k] ?? s.marker; if (!v || v === 'none') continue; const id = /^url\(\s*["']?#([^"')]{1,200})["']?\s*\)/.exec(v)?.[1]; if (!id) { lose('marker'); continue; }
      const el = ids.get(id); if (el?.tag !== 'marker') continue; if (k === 'marker-mid' && tag === 'path') { lose('marker in the middle of a path'); continue; }
      const big = el.at.get('markerUnits') === 'userSpaceOnUse' ? 1 : len(s['stroke-width'], 1, { full: s.vw, em: s.size }), [f, vw, vh] = fit(el, len(el.at.get('markerWidth'), 3), len(el.at.get('markerHeight'), 3)), ref = apply(f, [len(el.at.get('refX'), 0, { full: vw }), len(el.at.get('refY'), 0, { full: vh })]), o = (el.at.get('orient') || '0').trim();
      const room = el.at.get('viewBox') ? viewBox(el.at.get('viewBox')) : [0, 0, len(el.at.get('markerWidth'), 3), len(el.at.get('markerHeight'), 3)];
      const base = style(el, { fill: 'black', stroke: 'none', visibility: 'visible', size: 16, m: I, hot: s.hot, vw, vh, inMarker: true });
      for (const [p, d] of spots()) {
        spend(4);
        const back = k === 'marker-start' && o === 'auto-start-reverse' ? 180 : 0, turn = o.startsWith('auto') ? Math.atan2(d[1], d[0]) * 180 / Math.PI + back : parseFloat(o) || 0;
        const m = [[1, 0, 0, 1, ...p], MOVES.rotate[1]([turn]), [big, 0, 0, big, 0, 0], [1, 0, 0, 1, -ref[0], -ref[1]], f].reduce(mul, s.m), st = { ...base, m };
        if (!/^(visible|auto)$/.test(st.overflow || '')) { const back = inverse(m); if (!back) continue; st.clip = { m, back, room }; }
        if (st.display !== 'none') for (const c of el.kids) if (c.tag) walk(c, st, [...trail, el]);
      }
    }
  }

  function text(el, s0) { // words between two set positions become one run of lettering
    let cur = null; const runs = [], first = (e, k, o) => { const v = e.at.get(k); return v == null || !v.trim() ? null : len(v.trim().split(/[\s,]+/)[0], 0, o); };
    const go = (e, s, top) => {
      const x = first(e, 'x', { full: s.vw, em: s.size }), y = first(e, 'y', { full: s.vh, em: s.size }), dx = first(e, 'dx', { full: s.vw, em: s.size }) || 0, dy = first(e, 'dy', { full: s.vh, em: s.size }) || 0;
      if (top || x != null || y != null) runs.push(cur = { x: (x ?? cur?.x ?? 0) + dx, y: (y ?? cur?.y ?? 0) + dy, s: '', st: null });
      else if (!cur.s.trim()) { cur.x += dx; cur.y += dy; }
      for (const k of e.kids) {
        if (k.text != null) { spend(k.text.length / 8); if (paint(s.fill, s['fill-opacity']) || paint(s.stroke, s['stroke-opacity'])) { cur.s += k.text; if (!cur.st && k.text.trim()) cur.st = s; } continue; }
        if (k.tag === 'title' || k.tag === 'desc') continue; if (ANIMATED.has(k.tag)) { lose('animation'); continue; }
        if (k.tag !== 'tspan' && k.tag !== 'a') { lose(k.tag.slice(0, 30)); continue; }
        if (++visited > LIMITS.elements) no(`draws more than ${LIMITS.elements} elements. Simplify the drawing`);
        const c = style(k, s); if (c.display !== 'none' && c.visibility !== 'hidden') go(k, c, false);
      }
    };
    go(el, s0, true);
    for (const r of runs) {
      const str = r.s.replace(/\s+/g, ' ').trim(), s = r.st; if (!str || !s) continue;
      const b = s['dominant-baseline'] || '', y = r.y + s.size * (/^(middle|central)$/.test(b) ? .34 : /hanging|before-edge|text-top/.test(b) ? .7 : 0), at = apply(s.m, [r.x, y]), h = Math.hypot(s.m[2], s.m[3]); if (!h || !s.size) continue;
      if (box && (at[0] < box[0] - s.size * h * 40 || at[0] > box[0] + box[2] + s.size * h * 40 || at[1] < box[1] || at[1] > box[1] + box[3] + s.size * h)) continue;
      if (words.length >= LIMITS.words) no(`has more than ${LIMITS.words} pieces of text. Simplify the drawing`);
      words.push({ s: str, at, size: s.size * h, right: [s.m[0] / h, s.m[1] / h], up: [-s.m[2] / h, -s.m[3] / h], anchor: s['text-anchor'] === 'middle' ? 'center' : s['text-anchor'] === 'end' ? 'right' : 'left', hot: s.hot });
    }
  }

  walk(root, { fill: 'black', stroke: 'none', visibility: 'visible', size: 16, m: I, hot: false, vw: box?.[2] || 100, vh: box?.[3] || 100 }, []);
  return { box, lines, words, lost, names: [...names], unmatched: hot.filter(h => !found.has(h)) };
}
const SIZES = { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32 };
const classes = el => (el.at.get('class') || '').split(/\s+/).filter(Boolean);
const viewBox = s => { const v = numbers(s); if (v.length !== 4 || !(v[2] > 0 && v[3] > 0)) no(`has a viewBox it cannot read: ${quote(s)}`); return v; };
