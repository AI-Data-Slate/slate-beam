// Portrait: a face from an old picture, drawn in one go. "portrait": "legendre", "fourier", or a file made by tools/engraving.py
import { clamp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame } from '../layout.js';

const FACES = { legendre: 1.78, fourier: 1.86 }, DEPTH = .50, AT = [0, 1.02, 3], WIDTH = [.85, 1.05, 1.45];
const speed = t => 1 - Math.pow(1 - clamp(t / 5.4), 1.7);

function lines(src, s) {
  const { meta, points: p, lengths, groups } = unpack(src), n = p.length / 4, x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n), tone = new Float64Array(n), box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  for (let i = 0; i < n; i++) { x[i] = 0 + p[i * 4] / 1e4 * s; y[i] = -(p[i * 4 + 2] / 1e4) * DEPTH + .22; z[i] = p[i * 4 + 1] / 1e4 * s + .09; tone[i] = p[i * 4 + 3] / 1e3; [x[i], y[i], z[i]].forEach((v, k) => { box[0][k] = Math.min(box[0][k], v); box[1][k] = Math.max(box[1][k], v); }); }
  let at = 0; const all = Array.from(lengths, n => { const l = [at, n]; at += n; return l; });
  return { x, y, z, tone, box, fill: all.slice(0, meta.strokes), keys: all.slice(meta.strokes).map((l, i) => [...l, WIDTH[groups[i]]]) };
}

export default {
  about: 'A face from an old picture, drawn stroke by stroke', measured: false, seconds: 9, options: [],
  starter: { title: 'LEGENDRE', sub: 'his symbol counts the points', source: 'after Julien-Leopold Boilly, 1820', portrait: 'legendre' },
  validate(q, err) {
    if (typeof q.portrait !== 'string' || !(q.portrait in FACES || q.portrait.endsWith('.bin'))) err('portrait', `must be ${Object.keys(FACES).map(f => `"${f}"`).join(' or ')}, or a .bin file made by tools/engraving.py`);
    if (!q.source) err('source', 'credit the artist of the picture this was drawn from');
  },
  load(q, io) {
    if (typeof q.portrait !== 'string') return {}; const b = q.portrait in FACES ? io.asset(`showpieces/${q.portrait}.bin`) : q.portrait.endsWith('.bin') ? io.read(q.portrait) : null; if (!b) return {};
    const s = b.toString('base64'); try { if (unpack(s).meta.kind !== 'portrait') throw 0; } catch { io.fail(`portrait: ${q.portrait} is not a portrait file made by tools/engraving.py`); }
    return { ['portrait ' + q.portrait]: s };
  },
  steps: () => ['shading', 'likeness', 'name'].map((name, i) => ({ name, at: AT[i], for: [5.4, 3.2, 1.5][i], stretch: true })),
  words: q => ({ place: 'centre', from: q.at[2], over: 1.5 }),
  draw(t, B, q, P, data) {
    const id = 'portrait ' + q.portrait, D = B.once(id, data[id], b => lines(b, FACES[q.portrait] || 1.8)), { x, y, z, tone } = D, [shade, like] = q.at.map((a, i) => speed(t - (a - AT[i])));
    frame(B, P, { at: [0, 0, 0], az: -1.5708 + .30 * Math.sin(t * .5), el: .04, dist: 4.6, fov: 26, aperture: .0026, focus: 4.40, fog: 0, sweep: [-1.8708, -1.2708], bounds: D.box });
    // the shading: every stroke starts at its own moment, all over the face
    D.fill.forEach(([a, len], k) => { const f = clamp((shade * 1.4 - (k * .61803) % 1) * 4); if (f <= 0) return; const n = a + Math.max(2, Math.ceil(len * f)), hot = f < 1 ? 1 + 3 * (1 - f) : 1; let e0 = (.035 + 1.25 * tone[a]) * hot; for (let i = a + 1; i < n; i++) { const e = (.035 + 1.25 * tone[i]) * hot; B.seg(x[i - 1], y[i - 1], z[i - 1], x[i], y[i], z[i], e0, e, .50 + .55 * Math.min(1, tone[i])); e0 = e; } });
    // the key strokes: one beam, one stroke after another, so the likeness arrives last
    const at = clamp((like - .30) / .62) * D.keys.length;
    D.keys.forEach(([a, len, w], k) => { const f = clamp(at - k); if (f <= 0) return; const n = a + Math.max(2, Math.ceil(len * f)), hot = 1 + 2.5 * Math.exp(-(at - k) * .9) * (like < 1 ? 1 : 0); for (let i = a + 1; i < n; i++) B.seg(x[i - 1], y[i - 1], z[i - 1], x[i], y[i], z[i], 1.55 * tone[i - 1] * hot, 1.55 * tone[i] * hot, w); });
  },
};
