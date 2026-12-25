// Strong: the strong BSD formula taken apart. Five pieces of a curve on one side, the number from the remainders on the other. "strong": "389.a1"
import { TAU, clamp, ease, lerp } from '../engine/math.js';
import { sheet, wordsEnd } from '../layout.js';

// PARI, 20 decimals: the leading coefficient of L at s = 1, the period and the regulator; then the local factor and the torsion order
export const CURVES = {
  '32.a3': { rank: 0, lead: '0.65551438857302995261', period: '5.24411510858423962092', reg: '1', local: 2, torsion: 4 },
  '37.a1': { rank: 1, lead: '0.30599977383405230182', period: '5.98691729246391925966', reg: '0.05111140823996884023', local: 1, torsion: 1 },
  '389.a1': { rank: 2, lead: '0.75931650028842677023', period: '4.98042512171011015064', reg: '0.15246017794314375162', local: 1, torsion: 1 },
  '5077.a1': { rank: 3, lead: '1.73184990011930068979', period: '4.15168798308693304988', reg: '0.41714355875838396981', local: 1, torsion: 1 },
};
const some = s => (s.length > 8 ? s.slice(0, 7) + '…' : s); // the picture multiplies all 20 digits, so it says that more follow
const PIECES = [['LOOPS', 'their size', c => some(c.period)], ['SPACING', 'of its points', c => some(c.reg)], ['AWKWARD PRIMES', 'a correction', c => '× ' + c.local], ['ROUND IN CIRCLES', 'points that repeat', c => `÷ ${c.torsion}^2^`], ['THE GHOST: SHA', 'assumed: none', () => '× 1']], NAME = ['loops', 'spacing', 'primes', 'circles', 'ghost'];

// small line drawings, one per piece, centred on x, y with half-width r
const ICON = [
  (S, x, y, r, t, v) => { const loop = (cx, rx, ry, k) => { for (let i = 0; i < 48 * v; i++) { const a = TAU * i / 48, b = TAU * (i + 1) / 48, f = u => [cx + rx * Math.cos(u) * (1 + .18 * k * Math.sin(u)), y + ry * Math.sin(u)]; S.line(...f(a), ...f(b), 1.2, 1.2, 1.3); } const u = t * 1.4 + cx; S.line(cx + rx * Math.cos(u), y + ry * Math.sin(u), cx + rx * Math.cos(u + .22), y + ry * Math.sin(u + .22), 3, 3, 2.6); }; loop(x - r * .38, r * .40, r * .62, .6); loop(x + r * .52, r * .34, r * .84, -.6); },
  (S, x, y, r, t, v) => { const a = [r * .52, -r * .10], b = [r * .16, -r * .50]; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const X = i * a[0] + j * b[0], Y = i * a[1] + j * b[1]; if (Math.hypot(X, Y) > r * 1.12) continue; S.line(x + X - .5, y + Y, x + X + .5, y + Y, 3.2 * v, 3.2 * v, 3.2); } const c = [[0, 0], a, [a[0] + b[0], a[1] + b[1]], b, [0, 0]]; for (let i = 0; i < Math.min(4, 4 * v); i++) S.line(x + c[i][0], y + c[i][1], x + c[i + 1][0], y + c[i + 1][1], 1.3, 1.3, 1.3); },
  (S, x, y, r, t, v) => { for (let i = 0; i < 12; i++) { const a = TAU * i / 12, bad = i === 7, e = (bad ? .25 + .5 * Math.max(0, Math.sin(t * 5)) : 1.2) * v; S.line(x + r * .66 * Math.sin(a), y - r * .66 * Math.cos(a), x + r * (bad ? .78 : .92) * Math.sin(a), y - r * (bad ? .78 : .92) * Math.cos(a), e, e, 1.7); } for (let i = 0; i < 40 * v; i++) { const a = TAU * i / 40, b = TAU * (i + 1) / 40; S.line(x + r * .5 * Math.sin(a), y - r * .5 * Math.cos(a), x + r * .5 * Math.sin(b), y - r * .5 * Math.cos(b), .6, .6, 1); } },
  (S, x, y, r, t, v) => { const n = 4, k = Math.floor(t * 1.7) % n; for (let i = 0; i < n; i++) { const p = u => [x + r * .72 * Math.cos(TAU * u / n - TAU / 4), y + r * .72 * Math.sin(TAU * u / n - TAU / 4)], [a, b] = [p(i), p(i + 1)], e = (i === k ? 1.6 : .45) * v; S.line(...a, ...b, e, e, 1.3); S.line(a[0] - .5, a[1], a[0] + .5, a[1], (i === k ? 5 : 2.6) * v, (i === k ? 5 : 2.6) * v, i === k ? 5 : 3.6); } },
  (S, x, y, r, t, v) => { const f = v * (.75 + .25 * Math.sin(t * 2.3) * Math.sin(t * 3.7)), p = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * (1 - i / 20); p.push([x + r * .56 * Math.cos(a), y - r * .22 - r * .60 * Math.sin(a)]); } for (let i = 0; i <= 24; i++) { const u = i / 24; p.push([x + r * .56 * (1 - 2 * u), y + r * .72 + r * .13 * Math.sin(u * TAU * 2.5 + t * 2.4)]); } p.push(p[0]); for (let i = 0; i + 1 < p.length; i++) if (i % 3 !== 2) S.line(...p[i], ...p[i + 1], 1.5 * f, 1.5 * f, 1.4, 1); for (const s of [-1, 1]) S.line(x + s * r * .2, y - r * .30, x + s * r * .2, y - r * .16, 2.2 * f, 2.2 * f, 3, 1); },
];

export default {
  about: 'The strong BSD formula, piece by piece, against the number the remainders give', measured: true, seconds: 18, options: ['sum'],
  starter: { title: 'FIVE PIECES MAKE THE NUMBER', sub: 'y^2^ + y = x^3^ + x^2^ − 2x, rank two', source: 'PARI, 20 decimals. a match, not a proof', strong: '389.a1' },
  validate(q, err) { if (q.sum != null && typeof q.sum !== 'boolean') err('sum', 'must be true or false. false shows only the five pieces'); if (!CURVES[q.strong]) err('strong', `must be one of ${Object.keys(CURVES).map(k => `"${k}"`).join(', ')}`); },
  steps: q => [...NAME.map((name, i) => ({ name, at: .8 + i * 1.9, for: 1 })), ...(q.sum === false ? [] : [{ name: 'remainders', at: 11, for: 1.4 }, { name: 'pieces', at: 13.4, for: 1.6 }])],
  draw(t, B, q, P) {
    const C = CURVES[q.strong], top = P.tall ? wordsEnd(B, P, q) + 4 : 80, at = q.at, list = P.w < 1800, K = P.tall ? 1 : 1.5, cw = list ? 540 * (P.tall ? 1 : 2.1) : 326, ch = list ? 80 * K : 356, gap = list ? 9 * K : 22, w = list ? cw : 5 * cw + 4 * gap, sumY = list ? 5 * (ch + gap) + 6 * K : ch + 60, h = sumY + (q.sum === false ? 0 : list ? 126 * K : 172), S = sheet(B, { ...P, body: [P.body[0], top, P.body[2], P.body[3] - (P.tall ? 0 : 24)] }, t, q.seconds, { w, h, depth: .16, sway: .13 });
    PIECES.forEach(([name, note, val], i) => {
      const x = list ? 0 : i * (cw + gap), y = list ? i * (ch + gap) : 0, v = ease((t - at[i]) / .7), T = clamp((t - at[i] - .25) / .6), A = i === 4 ? 1 : 0, hot = Math.exp(-Math.max(0, t - at[i]) * 1.1) * (t >= at[i] ? 1 : 0); if (v <= 0) return S.card(x, y, x + cw, y + ch, clamp(t / .8), { e: .13, back: .04 });
      S.card(x, y, x + cw, y + ch, 1, { e: lerp(.42, 1.5, hot), back: .13, wd: 1.1 });
      if (list) { ICON[i](S, x + 46 * K, y + ch / 2, 29 * K, t, v); S.text(name, x + 96 * K, y + ch * .46, 25 * K, { e: 1.2, w: 1.1, ch: A, show: T }); S.text(note, x + 96 * K, y + ch * .84, 24.5 * K, { e: .6, w: 1, show: T }); S.text(val(C), x + cw - 16 * K, y + ch * .60, 30 * K, { align: 'right', e: 1.3, w: 1.15, ch: A, show: T }); }
      else { ICON[i](S, x + cw / 2, y + 100, 62, t, v); S.text(name, x + cw / 2, y + 216, name.length > 14 ? 31 : 34, { align: 'center', e: 1.2, w: 1.1, ch: A, show: T }); S.text(note, x + cw / 2, y + 258, 34, { align: 'center', e: .6, show: T }); S.text(val(C), x + cw / 2, y + 324, 44, { align: 'center', e: 1.35, w: 1.2, ch: A, show: T }); }
    });
    // the two numbers, one digit after another, and the digits agree
    const f = list ? 27 * K * (P.tall ? 1 : 1.2) : 54, sm = list ? 24.5 * K : 36, dig = C.lead, x0 = list ? 0 : w * .34, line = list ? 65 * K : 84;
    if (q.sum !== false) [['the remainders say', at[5]], ['the five pieces say', at[6]]].forEach(([lab, a], i) => { const y = sumY + (list ? 22 * K : 56) + i * line, v = clamp((t - a) / .5), k = clamp((t - a - .2) / 1.3); if (list) { S.text(lab, 0, y, sm, { e: .7, show: v }); S.text(dig, w, y + (P.tall ? 33 : 8), f, { align: 'right', e: 1.35, w: 1.15, show: k }); } else { S.text(lab, x0 - 30, y, sm, { align: 'right', e: .75, show: v }); S.text(dig, x0, y, f, { e: 1.35, w: 1.2, show: k }); } if (i && k >= 1 && !list) { const g = clamp((t - a - 1.5) / .5), W = B.measure(dig, f); S.line(x0, y + 20, x0 + W * g, y + 20, 1.5, 1.5, 1.6, 1); S.line(x0, y + 29, x0 + W * g, y + 29, 1.5, 1.5, 1.6, 1); } });
  },
};
