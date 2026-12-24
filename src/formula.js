// A small calculator that checks worked examples. It reads the text itself; nothing from a scene file is ever run as code.
const FN = { sqrt: Math.sqrt, exp: Math.exp, log: Math.log }, OPS = { '−': '-', '–': '-', '·': '*', '×': '*', '÷': '/' };
const NUM = /(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y, NAME = /\p{L}[\p{L}\p{M}\p{N}_]*/uy;
const at = (re, s, i) => { re.lastIndex = i; const m = re.exec(s); return m && m[0]; };

function tokens(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const c = OPS[src[i]] || src[i]; let m;
    if (/\s/.test(c)) i++;
    else if ('+-*/^()'.includes(c)) { out.push({ op: c }); i++; }
    else if ((m = at(NUM, src, i))) { out.push({ num: Number(m) }); i += m.length; }
    else if ((m = at(NAME, src, i))) { out.push({ name: m }); i += m.length; }
    else throw new Error(`cannot read "${src[i]}". Use numbers, names, + - * / ^, brackets, ${Object.keys(FN).join(', ')}`);
  }
  return out;
}

// returns { names, value({ name: number }) }. ^ binds tightest and to the right, so -x^2 is -(x^2)
export function parseFormula(src) {
  if (typeof src !== 'string' || !src.trim()) throw new Error('must be a sum to work out, like "w - r * g"');
  if (src.length > 300) throw new Error('is too long; the most is 300 characters');
  const T = tokens(src), names = new Set(); let i = 0;
  const op = c => T[i]?.op === c && ++i, show = t => !t ? 'the end' : `"${t.op || t.name || t.num}"`;
  const close = () => { if (!op(')')) throw new Error(`has a "(" that is never closed`); };
  const sum = () => { let a = product(); for (;;) { const l = a; if (op('+')) { const r = product(); a = v => l(v) + r(v); } else if (op('-')) { const r = product(); a = v => l(v) - r(v); } else return a; } };
  const product = () => { let a = sign(); for (;;) { const l = a; if (op('*')) { const r = sign(); a = v => l(v) * r(v); } else if (op('/')) { const r = sign(); a = v => l(v) / r(v); } else return a; } };
  const sign = () => { if (op('-')) { const a = sign(); return v => -a(v); } return op('+') ? sign() : power(); };
  const power = () => { const a = atom(); if (!op('^')) return a; const b = sign(); return v => a(v) ** b(v); };
  const atom = () => {
    const t = T[i++];
    if (t?.num != null) return () => t.num;
    if (t?.op === '(') { const a = sum(); close(); return a; }
    if (t?.name) {
      if (!Object.hasOwn(FN, t.name)) { if (T[i]?.op === '(') throw new Error(`"${t.name}(" is not something it can work out. It knows ${Object.keys(FN).join(', ')}; to multiply, write *`); names.add(t.name); return v => v[t.name]; }
      if (!op('(')) throw new Error(`${t.name} needs brackets, like ${t.name}(x)`);
      const f = FN[t.name], a = sum(); close(); return v => f(a(v));
    }
    throw new Error(`expected a number or a name but found ${show(t)}`);
  };
  const f = sum(); if (i < T.length) throw new Error(`expected + - * / or ^ before ${show(T[i])}`);
  return { names: [...names], value: vars => { for (const n of names) if (!Object.hasOwn(vars, n) || !Number.isFinite(vars[n])) throw new Error(`"${n}" has no value`); return f(vars); } };
}

// ---- numerals as they were typed. JSON drops trailing zeros, so "0.60" in quotes keeps them
export const isNumeral = v => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[-−]?(?:\d{1,20}(?:\.\d{1,20})?|\.\d{1,20})(?:[eE][+-]?\d{1,3})?$/.test(v) && Number.isFinite(toNumber(v)));
export const toNumber = v => typeof v === 'number' ? v : Number(v.replace('−', '-'));
export const decimals = v => { const [m, e = 0] = String(v).toLowerCase().split('e'); return (m.split('.')[1] || '').length - Number(e); };
// a column shows, and is checked at, the finest step any of its numbers uses
export function column(values) {
  const tiny = values.some(v => /e/i.test(String(v))), d = Math.max(0, ...values.map(decimals));
  return values.map(v => {
    if (tiny) { const [m, e] = String(v).replace('−', '-').toLowerCase().split('e'); return { value: toNumber(v), step: 10 ** -decimals(v), text: m.replace('-', '−') + (e ? ` × 10^${String(Number(e)).replace('-', '−')}^` : '') }; }
    return { value: toNumber(v), step: 10 ** -d, text: toNumber(v).toFixed(Math.min(20, d)).replace('-', '−') };
  });
}
// true when `got` rounds to `want` at the last digit shown
export const agrees = (got, want, step) => Math.abs(got - want) <= step / 2 + 1e-12 * Math.max(1, Math.abs(got), Math.abs(want)) * Math.min(1, step * 1e6);
