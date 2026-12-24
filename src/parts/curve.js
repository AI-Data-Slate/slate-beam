// Curve: one elliptic curve drawn flat and as the torus it also is, with the multiples of one point on both. "curve": "37.a1"
import { TAU, V3, clamp, ease, orbit } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

const R = .90, r = .43, AT = [0, 3, 10];
// side by side on a wide picture; in a Short the flat curve stands above the torus and is drawn a little wider
const placeOf = P => (P.tall ? { c: [0, 0, -1.40], O: [-.205, 0, 1.18], s: .75, k: .36 } : { c: [1.34, 0, -.06], O: [-1.72, 0, .02], s: .60, k: .50 });
const torus = c => (a, b, lift = 0) => { const th = TAU * a, ph = TAU * b, q = R + (r + lift) * Math.cos(ph); return [c[0] + q * Math.cos(th), c[1] + q * Math.sin(th), c[2] + (r + lift) * Math.sin(ph)]; };

function solid(B, at) {
  const n = 128, m = 64, pos = [], nr = [], ix = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = at(i / n, j / m), c = at(i / n, j / m, 1); pos.push(...p); nr.push(...V3.norm(V3.sub(c, p)), 1); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  return B.mesh(new Float32Array(pos), new Uint32Array(ix), new Float32Array(nr));
}

export default {
  about: 'An elliptic curve and the torus it also is, with points added on both', measured: true, seconds: 14, options: [],
  starter: { title: 'ONE CURVE, TWO SHAPES', sub: 'every point on the left is a point on the right', short: { sub: 'every point above is a point below' }, source: 'curve 37.a1, points from PARI', curve: '37.a1' },
  validate(q, err) { if (q.curve !== '37.a1') err('curve', 'must be "37.a1", the only curve on file'); },
  load: (q, io) => ({ curve: io.asset('showpieces/curve.bin').toString('base64') }),
  steps: () => ['curves', 'points', 'addition'].map((name, i) => ({ name, at: AT[i], for: [3, 7, 2][i], stretch: true })),
  draw(t, B, q, P, data) {
    const D = B.once('curve', data.curve, unpack), { c, O, s, k: flat } = placeOf(P), torusP = torus(c), mesh = B.once('torus' + (P.tall ? ' below' : ''), data.curve, () => solid(B, torusP)), M = D.meta.multiples;
    const [t0, t1, t2] = q.at.map((a, i) => t - (a - AT[i])), show = ease(t0 / 3), N = Math.floor(clamp((t1 - 3) / 7) * 24) + 1, am = ease((t2 - 10) / 2), wide = !P.tall && !P.clean;
    const top = P.tall ? wordsEnd(B, P, q) + 52 : 136, body = [P.body[0], top + (P.tall ? 24 : 50), P.body[2], P.body[3]];
    frame(B, { ...P, body }, { at: [.02, 0, -.02], az: -1.44 + .16 * Math.sin(t * .16), el: .46, dist: 5.9, fov: 32, aperture: .0030, focus: 5.5, fog: .20, fogStart: 5.0, sweep: [-1.60, -1.28], bounds: P.tall ? [[-1.52, -1.0, -1.83], [1.52, 1.0, 2.40]] : [[-2.80, -1.0, -1.33], [2.67, 1.0, 1.38]] });
    B.occlude(mesh); B.fill(mesh, { rim: .10, power: 3.2, flat: .001, bias: .02 });
    // contour lines of x on the torus: it wears the curve's own coordinate
    const head = show * 1.25; let v = 0;
    for (let l = 0; l < D.lengths.length; l++) { const base = D.real[l] ? .34 : .13; let a = null; for (let i = 0; i < D.lengths[l]; i++, v += 2) { const u = D.contours[v] / 1e4, w = D.contours[v + 1] / 1e4, p = torusP(u, w, .002); if (a) { const f = clamp((head - (u * .8 + .2 * w)) * 8); if (f > 0) { const e = base * f; B.seg(a[0], a[1], a[2], p[0], p[1], p[2], e, e, .72); } } a = p; } }
    B.flush({ hide: true, bias: .02, ghost: .07 });
    // the two real circles: b = 0 is the open branch, b = 1/2 the oval
    for (const b of [0, .5]) { const pts = []; for (let i = 0; i <= 240; i++) pts.push(torusP(i / 240, b, .004)); B.poly(pts, 1.9 * show, 1.6); }
    B.flush({ hide: true, bias: .025, ghost: .16 });
    // the same curve, flat
    const F = (x, y) => [O[0] + x * s, 0, O[2] + (y + .5) * s * flat], f = x => Math.sqrt(Math.max(0, x * x * x - x + .25));
    const root = (a, b) => { for (let i = 0; i < 60; i++) { const c = (a + b) / 2; (a * a * a - a + .25) * (c * c * c - c + .25) <= 0 ? b = c : a = c; } return (a + b) / 2; }, r1 = root(-1.5, -1), r2 = root(0, .5), r3 = root(.6, 1);
    const egg = [], open = []; for (let i = 0; i <= 160; i++) { const u = i / 160 * TAU, x = (r1 + r2) / 2 - (r2 - r1) / 2 * Math.cos(u); egg.push(F(x, -.5 + Math.sign(Math.sin(u)) * f(x))); } for (let i = -120; i <= 120; i++) { const x = r3 + Math.pow(i / 120, 2) * (2.30 - r3); open.push(F(x, -.5 + Math.sign(i) * f(x))); }
    const cut = (p, k) => p.slice(0, Math.max(2, Math.floor(p.length * k))); B.poly(cut(egg, show), 1.9, 1.6); B.poly(cut(open, show), 1.9, 1.6);
    B.seg(...F(-1.75, -.5), ...F(2.30, -.5), .10, .10, .7); B.seg(...F(0, -5), ...F(0, 4), .10, .10, .7);
    // multiples of P on both, the first four joined by threads. Odd ones sit on the oval
    const zP = M[0][2] / D.meta.period, spot = n => torusP(((n * zP) % 1 + 1) % 1, n % 2 ? .5 : 0, .012), bow = P.tall ? [.42, -.25, 0] : [0, -.25, .42];
    for (let n = 1; n <= N; n++) { const [x, y] = M[n - 1], p = spot(n), fr = n === N ? clamp(((t1 - 3) / 7 * 24) % 1 * 2) : 1, e = (n <= 4 ? 4.2 : 1.5) * fr; B.dot(p, e, n <= 4 ? 2.9 : 2.0); if (x < 2.30) { const g = F(x, y); B.dot(g, e, n <= 4 ? 2.9 : 2.0); if (n <= 4) { const arc = []; for (let i = 0; i <= 40; i++) { const k = i / 40, c = V3.mix(g, p, k); for (const j of [0, 1, 2]) if (bow[j]) c[j] += bow[j] * Math.sin(Math.PI * k); arc.push(c); } B.poly(arc, k => .26 * Math.sin(Math.PI * k) + .05, .9); } } }
    // amber: one addition, P + 2P = 3P. A chord on the flat curve is a plain turn on the torus
    if (am > 0) { const a = F(-1.42, 0), b = F(1.5, 0), e = V3.mix(b, a, am); B.seg(...b, ...e, .95, .95, 1.1, 1); if (am > .8) { const k = clamp((am - .8) * 5); B.seg(...F(-1, 0), ...V3.mix(F(-1, 0), F(-1, -1), k), .95, .95, 1.1, 1); }
      const arc = []; for (let i = 0; i <= 80 * am; i++) arc.push(torusP(2 * zP + zP * i / 80, i / 80 * .5, .05)); if (arc.length > 1) B.poly(arc, 1.0, 1.2, 1); }
    B.flush({ hide: true, bias: .03, ghost: .22 });
    const tags = []; for (let n = 1; n <= 4; n++) { const a = B.project(F(M[n - 1][0], M[n - 1][1])); if (n === 2) { a[0] += P.tall ? 4 : 10; a[1] += P.tall ? 36 : 52; } tags.push([a, n], [B.project(spot(n)), n]); }
    const off = P.tall ? 10 : 14; B.overlay(); if (N >= 4) for (const [p, n] of tags) B.text(n === 1 ? 'P' : n + 'P', { at: [p[0] + off, p[1] - off], size: P.tall ? 22 : 32, e: .95 });
    B.text('y^2^ + y = x^3^ − x', { at: [P.tall ? P.margin : 96, top], size: P.tall ? 40 : 66, e: 1.15, w: 1.1, show: clamp((t - .5) / 1.5) });
  },
};
