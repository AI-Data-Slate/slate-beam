// Equation: a formula worked through with real numbers, one row per step, like stepping through a debugger.
import { clamp, ease, lerp } from '../engine/math.js';
import { floor, sheet, sheetMin, wrap } from '../layout.js';
import { agrees, column, isNumeral, parseFormula, toNumber } from '../formula.js';

// signs people reach for that the lettering does not have, and what to write instead
export const NO_GLYPH = { '∇': 'the word grad', '⋅': '· (a middle dot)', '∗': '*', '∈': 'the word in', '∀': 'the words for all', '∃': 'the words there is', '⊙': '×', '⊗': '×', '∘': '·', '≡': '=', '≜': '=', '∝': '~', '∼': '~', '‖': '||', '∥': '||', '←→': '↔', '⇒': '→', '⇐': '←', '⟨': '<', '⟩': '>', 'ϵ': 'ε', 'ϕ': 'φ', 'ϑ': 'θ', 'ς': 'σ', 'ψ': 'another letter, such as φ', 'Ψ': 'another letter, such as Φ', 'ζ': 'another letter, such as z', 'Ζ': 'Z', 'ℝ': 'R', 'ℕ': 'N', '₀': '_0_', '₁': '_1_', '₂': '_2_', 'ₙ': '_n_', 'ᵢ': '_i_', 'ⁿ': '^n^', 'ᵀ': '^T^' };
const WORDS = new Set(['log', 'ln', 'exp', 'sqrt', 'sin', 'cos', 'tan', 'tanh', 'max', 'min', 'mod', 'relu', 'softmax', 'sum', 'mean']);
const mark = (s, mode) => mode === 1 ? `^${s}^` : mode === 2 ? `_${s}_` : s, letter = c => c != null && /\p{L}/u.test(c), marked = s => /[\^_]/.test(s);

// cut a formula into pieces: { s, key } for a symbol that has values, { s } for everything between. mode 1 is raised, 2 lowered
export function pieces(eq, keys) {
  const out = [], list = [...keys].sort((a, b) => b.length - a.length); let mode = 0, i = 0;
  const add = (s, key) => { const last = out.at(-1); if (!key && last && !last.key && last.mode === mode) last.raw += s; else out.push({ raw: s, key, mode }); };
  while (i < eq.length) {
    const c = eq[i]; if (c === '^' || c === '_') { const m = c === '^' ? 1 : 2; mode = mode === m ? 0 : m; i++; continue; }
    if (!letter(c)) { add(c); i++; continue; }
    let end = i; while (end < eq.length && /[\p{L}\p{M}\p{N}'′]/u.test(eq[end])) end++; const run = eq.slice(i, end), dead = new Set();
    // a run of letters is a name with values, a function, or several symbols side by side, like mc or ηg
    const split = a => { if (a === end) return eq[a] === '_' ? null : []; if (dead.has(a)) return null; for (const k of list) if (eq.startsWith(k, a)) { const b = a + k.length; if (b > end) { if (!letter(eq[b])) return [k]; continue; } const r = split(b); if (r) return [k, ...r]; } dead.add(a); return null; };
    const got = mode === 2 || (WORDS.has(run) && !keys.includes(run)) ? null : split(i);
    if (got) for (const k of got) { add(k, k); i += k.length; } else { add(run); i = end; }
  }
  for (const p of out) p.s = mark(p.raw, p.mode);
  return out;
}

// which side of the = is worked out: the one without values, or a plain name such as w or f(x)
export function plan(q) {
  const keys = Object.keys(q.rows[0]).filter(k => k !== 'result'); let mode = null, eq = -1;
  for (let i = 0; i < q.equation.length; i++) { const c = q.equation[i]; if (c === '^' || c === '_') mode = mode === c ? null : mode || c; else if (!mode && (c === '=' || c === '≈')) { eq = i; break; } }
  if (eq < 0) return { keys, list: [...pieces(q.equation.trim(), keys), { raw: ' = ', s: ' = ', mode: 0, quiet: true }, { raw: '', s: '', mode: 0, result: true }] };
  const l = q.equation.slice(0, eq).trim(), r = q.equation.slice(eq + 1).trim(), L = pieces(l, keys), R = pieces(r, keys), sign = { raw: ` ${q.equation[eq]} `, s: ` ${q.equation[eq]} `, mode: 0 }, done = s => ({ raw: s, s, mode: 0, result: true });
  if (!L.some(p => p.key) || !/[+−·×÷*\/]| - /.test(l.replace(/\^[^^]*\^|_[^_]*_/g, ''))) return { keys, list: [done(l), sign, ...R] };
  if (!R.some(p => p.key)) return { keys, list: [...L, sign, done(r)] };
  return { keys, list: null };
}

// the values in every column as they will be written, all to the same number of places
const table = q => Object.fromEntries(Object.keys(q.rows[0]).map(k => [k, column(q.rows.map(r => r[k]))]));

// what one row says at each piece: { s, dot }. Two numbers side by side need a dot between them, and a negative one brackets
export function written(list, cols, row) {
  return list.map((p, i) => {
    if (p.result) return { s: cols.result[row].text }; if (!p.key) return { s: p.s };
    const s = cols[p.key][row].text; let a = i - 1; while (a >= 0 && !list[a].key && !list[a].raw.trim()) a--;
    const prev = list[a], tail = !prev || prev.result ? '=' : prev.key ? '0' : prev.raw.trimEnd().at(-1), next = list[i + 1], dot = !!prev && prev.mode !== 2 && !(p.mode === 1 && prev.mode === 0) && /[\p{N})]/u.test(tail);
    return { s: (s.startsWith('−') && (dot || !/[=≈(]/.test(tail) || next?.mode === 1)) || (/×/.test(s) && next?.mode === 1) ? `(${s})` : s, dot };
  });
}

function layout(q, B, P) {
  const { list } = plan(q), cols = table(q), n = q.rows.length, min = sheetMin(P), W = P.body[2] - P.body[0] - 12, H = P.body[3] - P.body[1] - 12, where = Object.entries(q.where || {});
  const cell = list.map(p => p.key || p.result), said = q.rows.map((_, r) => written(list, cols, r)), res = list.find(p => p.result), seen = new Set();
  const label = list.map(p => { const k = p.result ? ('result' in (q.where || {}) ? 'result' : p.raw) : p.key; if (!k || seen.has(k) || !Object.hasOwn(q.where || {}, k)) return ''; seen.add(k); return q.where[k]; });
  const allNamed = where.length > 0 && where.every(([k]) => seen.has(k)), small = list.some(p => marked(p.s) && !p.result && !p.key) || list.some(p => p.key && p.mode === 1), powers = said.flat().some((v, i) => cell[i % list.length] && marked(v.s));
  const attempt = (S, attached) => {
    const V = Math.max(min, S * .62, powers ? min / .62 : 0), L = Math.max(min, S * .34), Z = Math.max(min * 1.05, S * .40), echo = !small || V * .62 >= min, nat = list.map(p => B.measure(p.s, S)), x = []; let c = 0; list.forEach((p, i) => { if (i && p.raw[0] !== ' ' && list[i - 1].raw.at(-1) !== ' ') c += S * .06; x.push(c); c += nat[i]; });
    // with the signs written between them, the numbers are a sum in their own right, so a raised one is raised there too
    const rows = said.map(r => r.map((v, i) => echo && list[i].mode === 1 && list[i].key ? mark(v.s, 1) : v.s)), dots = said[0].map(v => echo && v.dot), sign = (a, b) => list.slice(a, b).map(p => p.s).join('').trim() + (dots[b] ? ' ·' : '');
    const vw = list.map((p, i) => cell[i] ? Math.max(...rows.map(r => B.measure(r[i], V))) : 0), lw = label.map(l => attached && l ? B.measure(l, L) : 0), mid = i => x[i] + nat[i] / 2;
    let from = -1, lab = -1, left = 0;
    // push columns apart until neither the numbers nor the labels of neighbours touch
    list.forEach((p, i) => {
      if (!cell[i]) return; let push = 0;
      if (from >= 0) { let gap = V * .5; if (echo) gap += B.measure(sign(from + 1, i), V); push = Math.max(push, mid(from) + vw[from] / 2 + Math.max(gap, V * .35) + vw[i] / 2 - mid(i)); }
      if (lw[i] && lab >= 0) push = Math.max(push, mid(lab) + (lw[lab] + lw[i]) / 2 + L * .9 - mid(i));
      if (push > 0) { const k = i - Math.max(0, from); for (let j = from + 1; j < i; j++) x[j] += push * (j - from) / k; for (let j = i; j < x.length; j++) x[j] += push; }
      from = i; if (lw[i]) lab = i;
    });
    list.forEach((p, i) => { left = Math.min(left, x[i], cell[i] ? mid(i) - Math.max(vw[i], lw[i]) / 2 : 0); }); let right = 0;
    list.forEach((p, i) => { right = Math.max(right, x[i] + nat[i], cell[i] ? mid(i) + Math.max(vw[i], lw[i]) / 2 : 0); });
    const first = list.findIndex((p, i) => cell[i]), last = list.findLastIndex((p, i) => cell[i]); if (echo) { right = Math.max(right, mid(last) + vw[last] / 2 + V * .1 + B.measure(sign(last + 1), V)); left = Math.min(left, mid(first) - vw[first] / 2 - V * .1 - B.measure(sign(0, first), V)); }
    const pad = V * .7, tw = right - left + 2 * pad, legend = []; for (let i = 0; i < x.length; i++) x[i] += pad - left;
    if (where.length && !attached) { let cur = null; for (const [k, v] of where) { const w = B.measure(k, L * 1.1) + L * .5 + B.measure(v, L); if (!cur || cur.w + L * 1.6 + w > W) legend.push(cur = { w: 0, items: [] }); cur.items.push({ k, v, x: cur.w ? cur.w + L * 1.6 : 0 }); cur.w = cur.items.at(-1).x + w; } }
    const note = q.summary ? wrap(B, q.summary, Z, 0, W - Z * 2) : [], nw = note.length ? Math.max(...note.map(l => B.measure(l, Z))) + Z * 2 : 0, w = Math.max(tw, nw, ...legend.map(l => l.w));
    const yF = S * .92, yL = yF + S * .34 + L * .8, y0 = (attached ? yL + L * .3 : yF + S * .3) + V * .5, step = V * 1.62, yRow = i => y0 + step * i + step * .66, y1 = y0 + step * n, yG = y1 + V * .5, y2 = yG + legend.length * L * 1.45, yN = y2 + (note.length ? V * .5 : 0), h = yN + (note.length ? note.length * Z * 1.35 + Z * .9 : 0);
    return { S, V, L, Z, echo, rows, sign, first, last, nat, vw, x, mid: i => mid(i), tw, legend, note, nw, w, h, yF, yL, y0, y1, step, yRow, yG, yN, attached, fits: w <= W && h <= H && S * .62 >= (small || list.some(p => marked(p.s)) ? min * .98 : 0) };
  };
  const best = attached => { for (let S = P.tall ? 76 : 108; S >= min; S -= 2) { const a = attempt(S, attached); if (a.fits) return a; } return null; };
  const a = allNamed ? best(true) : null, b = !where.length || !a || a.S < 60 * P.min / 28 ? best(false) : null;
  return { list, cell, label, res, ...(a && (!b || a.S >= b.S * .72) ? a : b || a || attempt(min, false)) };
}

// the hot moving point, falling from a symbol to its number
const spark = (B, S, x0, y0, x1, y1, k) => { if (k <= 0 || k >= 1) return; const f = ease(k), g = Math.max(0, f - .3); S.line(lerp(x0, x1, g), lerp(y0, y1, g), lerp(x0, x1, f), lerp(y0, y1, f), .1, 4, 1.4, 0, -.02); B.dot(S.at(lerp(x0, x1, f), lerp(y0, y1, f), -.02), 10, 3); };

export default {
  about: 'A formula worked through with real numbers, row by row', measured: false, seconds: 9,
  options: ['where', 'rows', 'compute', 'summary'],
  starter: { title: 'WHAT THIS FORMULA DOES', sub: 'one plain sentence of detail', equation: 'total = price · count', where: { price: 'cost of one', count: 'how many' }, rows: [{ price: '2.50', count: 4, result: '10.00' }, { price: '2.50', count: 6, result: '15.00' }], compute: 'price * count', summary: 'two more cost five more' },
  validate(q, err) {
    const text = (v, path, most) => { if (typeof v !== 'string' || !v.trim()) return err(path, 'must be text'), false; if (v.length > most) err(path, `is too long to read; the most is ${most} characters`); for (const c of new Set(v)) if (NO_GLYPH[c]) err(path, `the lettering has no "${c}"; write ${NO_GLYPH[c]} instead`); for (const m of ['^', '_']) if (v.split(m).length % 2 === 0) err(path, `has a ${m} with no partner. Put one on each side: x${m}2${m}`); return true; };
    const okEq = text(q.equation, 'equation', 70); if (q.summary != null) text(q.summary, 'summary', 120);
    if (!Array.isArray(q.rows) || !q.rows.length || q.rows.length > 6) return err('rows', 'needs one to six rows, like {"w": 0.8, "g": 2.0, "result": 0.6}');
    let good = true; const keys = q.rows[0] && typeof q.rows[0] === 'object' ? Object.keys(q.rows[0]) : [];
    q.rows.forEach((r, i) => {
      if (!r || typeof r !== 'object' || Array.isArray(r)) { good = false; return err(`rows[${i}]`, 'must map each symbol to its value, like {"w": 0.8, "result": 0.6}'); }
      if (!('result' in r)) { good = false; err(`rows[${i}]`, 'needs a "result"'); }
      for (const k of new Set([...keys, ...Object.keys(r)])) if (!(k in r)) { good = false; err(`rows[${i}]`, `has no value for "${k}", but another row does`); } else if (!keys.includes(k) && i) { good = false; err(`rows[${i}].${k}`, 'is not in the first row; every row needs the same symbols'); } else if (!isNumeral(r[k])) { good = false; err(`rows[${i}].${k}`, 'must be a number. Put it in quotes to keep a last zero, like "0.60"'); } else if (String(r[k]).length > 12) { good = false; err(`rows[${i}].${k}`, `${r[k]} has too many digits to read; round it`); }
    });
    if (keys.length > 9) { good = false; err('rows', 'more than eight symbols will not be readable'); } else if (good && keys.length < 2) { good = false; err('rows', 'needs a value for at least one symbol in the formula'); }
    if (keys.some(k => k !== 'result' && !letter(k[0]))) { good = false; err('rows', 'every symbol must start with a letter'); }
    if (okEq && good) {
      const { keys: K, list } = plan(q);
      if (!list) err('equation', 'both sides of the = contain symbols with values, so there is no place for the result. Leave one side as a plain name');
      else for (const k of K) if (!list.some(p => p.key === k)) err(`rows[0].${k}`, `"${k}" does not appear in the formula on its own, so its value has nowhere to go`);
    }
    if (q.where != null) {
      if (typeof q.where !== 'object' || Array.isArray(q.where)) err('where', 'must map symbols to their meanings, like {"g": "the slope"}');
      else for (const [k, v] of Object.entries(q.where)) { text(v, `where.${k}`, 40); if (k !== 'result' && okEq && !q.equation.includes(k)) err(`where.${k}`, 'is not in the formula'); }
    }
    if (q.compute != null) {
      let f; try { f = parseFormula(q.compute); } catch (e) { return err('compute', e.message); }
      const lost = f.names.filter(n => !keys.includes(n) || n === 'result'); if (lost.length) return err('compute', `uses ${lost.map(n => `"${n}"`).join(' and ')}, which ${lost.length > 1 ? 'have' : 'has'} no value in the rows. It can use: ${keys.filter(k => k !== 'result').join(', ')}`);
      if (good) { const want = column(q.rows.map(r => r.result)); q.rows.forEach((r, i) => { const got = f.value(Object.fromEntries(f.names.map(n => [n, toNumber(r[n])]))); if (!Number.isFinite(got)) err(`rows[${i}]`, `"${q.compute}" has no answer for these values. Look for a division by zero, or a root or log of a negative number`); else if (!agrees(got, want[i].value, want[i].step)) err(`rows[${i}].result`, `says ${want[i].text.replace(/[\^]/g, '')} but "${q.compute}" gives ${+got.toPrecision(6)}. Fix the number, or the formula in "compute"`); }); }
    }
  },
  steps(q) { const n = q.rows.length; return [{ name: 'formula', at: .7, for: 1.8 }, ...q.rows.map((_, i) => ({ name: `row ${i + 1}`, at: 3.1 + i * 2.5, for: 2 })), ...(q.summary ? [{ name: 'summary', at: 3.1 + n * 2.5, for: 1.2 }] : [])]; },
  draw(t, B, q, P) {
    const K = layout(q, B, P), n = q.rows.length, S = sheet(B, P, t, q.seconds, { w: K.w, h: K.h }), ox = (K.w - K.tw) / 2, X = i => ox + K.x[i], M = i => ox + K.mid(i), now = q.at.slice(1, n + 1).findLastIndex(a => t >= a); floor(B, Math.min(t, .8));
    S.card(ox, 0, ox + K.tw, K.y1 + K.V * .25, ease((t - .3) / 1.6), { e: .3, back: .1 });
    // the formula is written once, left to right, and stays
    const f = clamp((t - q.at[0]) / 1.2), whole = K.list.reduce((s, p) => s + p.raw.length, 0); let done = 0;
    K.list.forEach((p, i) => {
      const len = p.raw.length, show = (f * (whole + 1) - done) / (len + 1); done += len; if (p.quiet || !len) return;
      const lit = p.key && now >= 0 ? Math.exp(-Math.max(0, t - q.at[now + 1]) * 1.6) : 0; S.text(mark(p.raw.trim(), p.mode), X(i) + B.measure(mark(/^ */.exec(p.raw)[0], p.mode), K.S), K.yF, K.S, { e: (p.key || p.result ? 1.25 : .7) + .8 * lit, w: 1.5, show: clamp(show) });
      if (K.attached && K.label[i]) S.text(K.label[i], M(i), K.yL, K.L, { e: .5, w: .9, align: 'center', show: clamp((t - q.at[0] - 1) / .8) });
    });
    const rule = ease((t - q.at[0] - .8) / .8); S.line(ox + K.V * .4, K.y0, ox + K.V * .4 + (K.tw - K.V * .8) * rule, K.y0, .28, .28, .8);
    K.rows.forEach((row, r) => {
      const u = t - q.at[r + 1]; if (u <= 0) return; const y = K.yRow(r), live = r === now ? 1 : 0, old = live ? 0 : clamp((t - q.at[now + 1]) / .4), e = lerp(1.15, .55, old), cells = K.list.map((_, i) => i).filter(i => K.cell[i] && !K.list[i].result), gap = .5 / cells.length;
      if (live) { const a = ox + K.V * .22, b = ox + K.tw - K.V * .22, top = y - K.V * .98, low = y + K.V * .46, k = ease(u / .4), arm = K.V * .5 * k; for (const [x, s] of [[a, 1], [b, -1]]) { S.line(x, top, x, low, .6, .6, 1.1); S.line(x, top, x + s * arm, top, .6, .1, 1.1); S.line(x, low, x + s * arm, low, .6, .1, 1.1); } }
      cells.forEach((i, c) => { const v = u - c * gap; spark(B, S, M(i), K.yF + K.S * .3, M(i), y - K.V * .7, v / .5); S.text(row[i], M(i), y, K.V, { e, w: 1.25, align: 'center', show: clamp((v - .4) / .25) }); });
      // the signs between the numbers, so a row reads as a sum of its own
      if (K.echo) {
        const all = K.list.map((_, i) => i).filter(i => K.cell[i]), show = clamp((u - .7) / .4), half = i => B.measure(row[i], K.V) / 2, put = (s, x, align) => { if (s) S.text(s, x, y, K.V, { e: e * .5, w: 1, align, show }); };
        all.forEach((i, c) => { if (c) put(K.sign(all[c - 1] + 1, i), (M(all[c - 1]) + half(all[c - 1]) + M(i) - half(i)) / 2, 'center'); }); put(K.sign(0, K.first), M(K.first) - half(K.first) - K.V * .1, 'right'); put(K.sign(K.last + 1), M(K.last) + half(K.last) + K.V * .1, 'left');
      }
      const i = K.list.indexOf(K.res), end = cells.at(-1); spark(B, S, M(end), y + K.V * .3, M(i), y + K.V * .3, (u - 1) / .45);
      S.text(row[i], M(i), y, K.V, { e: live ? 1.7 : e, w: 1.5, ch: live, align: 'center', show: clamp((u - 1.4) / .3) });
    });
    K.legend.forEach((l, j) => l.items.forEach(({ k, v, x }) => { const a = (K.w - l.w) / 2 + x, y = K.yG + K.L * (1 + j * 1.45), show = clamp((t - q.at[0] - 1) / .8); S.text(k, a, y, K.L * 1.1, { e: 1, show }); S.text(v, a + B.measure(k, K.L * 1.1) + K.L * .5, y, K.L, { e: .5, w: .9, show }); }));
    if (q.summary) { const u = t - q.at[n + 1], a = (K.w - K.nw) / 2; if (u > 0) { S.card(a, K.yN, a + K.nw, K.h, ease(u / .8), { e: .8, back: .2, d: .12 }); K.note.forEach((l, j) => S.text(l, K.w / 2, K.yN + K.Z * (1.2 + j * 1.35), K.Z, { e: 1.1, align: 'center', show: clamp((u - .3) / .8) })); } }
  },
};
