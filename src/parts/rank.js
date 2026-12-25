// Rank: four elliptic curves whose points run in 0, 1, 2 and 3 independent directions, over their L-functions. "rank": "0-3"
import { TAU, V3, clamp, ease, lerp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

const EQ = ['y^2^ = x^3^ − x', 'y^2^ + y = x^3^ − x', 'y^2^ + y = x^3^ + x^2^ − 2x', 'y^2^ + y = x^3^ − 7x + 6'], Z0 = -1.34, RD = .90, AT = [0, 1, 2, 3].map(r => r * 1.125);
// four in a row, or two by two in a Short
const spotOf = (P, r) => (P.tall ? [(r % 2 - .5) * 3.3, r < 2 ? 2.28 : -2.28] : [(r - 1.5) * 2.16, 0]);

// |L| near s = 1 as a bowl: how flat it lies at the centre is the order of vanishing
function bowls(B, D, P) {
  const { rings: nr, around: na, labels } = D.meta;
  return labels.map((_, r) => {
    const [x, up] = spotOf(P, r), K = 3, nR = (nr - 1) * K + 1, pos = new Float32Array(nR * na * 3), nm = new Float32Array(nR * na * 4), ix = [], abs = (a, i) => D.size[(r * nr + a) * na + i] / 1e6, H = (j, i) => { const f = j / K, a = Math.min(nr - 2, Math.floor(f)), k = f - a, i2 = ((i % na) + na) % na; return lerp(abs(a, i2), abs(a + 1, i2), k); };
    for (let j = 0, k = 0; j < nR; j++) for (let i = 0; i < na; i++, k++) { const q = j / (nR - 1) * RD, a = TAU * i / na; pos.set([x + q * Math.cos(a), q * Math.sin(a), Z0 + up + H(j, i)], k * 3); const s = (H(Math.min(nR - 1, j + 1), i) - H(Math.max(0, j - 1), i)) / (2 * RD / (nR - 1)), l = Math.hypot(s, 1); nm.set([-s * Math.cos(a) / l, -s * Math.sin(a) / l, 1 / l, 1], k * 4); if (j < nR - 1) { const e = (i + 1) % na, A = j * na + i, C = j * na + e; ix.push(A, C, A + na, C, C + na, A + na); } }
    return { x, up, r, nR, na, pos, mesh: B.mesh(pos, new Uint32Array(ix), nm) };
  });
}

export default {
  about: 'Four elliptic curves of rank 0 to 3, over their L-functions', measured: true, seconds: 9, options: ['sides'],
  starter: { title: 'RANK: HOW MANY DIRECTIONS THE POINTS RUN', sub: 'rank 0 misses zero. Above it, the higher the rank, the flatter the landing', source: 'PARI data, bowls scaled', rank: '0-3' },
  validate(q, err) { if (q.sides != null && typeof q.sides !== 'boolean') err('sides', 'must be true or false. true counts directions above and flatness below'); if (q.rank !== '0-3') err('rank', 'must be "0-3", the only set of curves on file'); },
  load: (q, io) => ({ rank: io.asset('showpieces/rank.bin').toString('base64') }),
  // with `sides` the picture is complete from the start and only the two counts are written in
  steps: q => q.sides ? [{ name: 'directions', at: .8, for: 1.2 }, { name: 'flatness', at: 2.6, for: 1.2 }, { name: 'equal', at: 4.6, for: 1 }] : AT.map((at, r) => ({ name: 'rank ' + r, at, for: 2.5, stretch: true })),
  draw(t, B, q, P, data) {
    const D = B.once('rank', data.rank, unpack), Q = B.once('bowls' + (P.tall ? ' stacked' : ''), data.rank, () => bowls(B, D, P)), top = P.tall ? wordsEnd(B, P, q) + 14 : 190;
    const X1 = P.tall ? 2.55 : 4.14, Z1 = P.tall ? 2.28 : 0;
    frame(B, { ...P, body: [P.body[0], top, P.body[2], P.body[3]] }, { at: [0, 0, .02], az: -1.5708 + .16 * Math.sin(t * .22), el: .30, dist: 10.4, fov: 28, aperture: .0016, fog: .12, fogStart: 10, sweep: [-1.7308, -1.4108], bounds: [[-X1, -.9, Z0 - Z1], [X1, .9, 1.88 + Z1 + (P.tall ? .82 : 0)]] });
    const grown = Q.map((_, r) => q.sides ? ease(t / .7) : ease(clamp((t - (q.at[r] - AT[r])) / 6) * 2.4 - r * .45));
    for (const q of Q) { B.occlude(q.mesh); B.fill(q.mesh, { rim: .05 * grown[q.r], power: 2.2, flat: .0012 }); }
    for (const q of Q) { const f = grown[q.r], z0 = Z0 + q.up, p = q.pos, jm = f * (q.nR - 1), id = (j, i) => (j * q.na + i % q.na) * 3;
      for (let j = 3; j <= jm; j += 3) for (let i = 0; i < q.na; i++) { const a = id(j, i), b = id(j, i + 1), e = .16 + 1.0 * Math.exp(-(p[a + 2] - z0) * 7) + (j > jm - 3 && f < 1 ? 1.5 : 0) + (j === q.nR - 1 ? .5 : 0); B.seg(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], e, e, .78); }
      for (let i = 0; i < q.na; i += 4) for (let j = 0; j < jm - 1; j++) { const a = id(j, i), b = id(j + 1, i), e = .05 + .22 * Math.exp(-(p[a + 2] - z0) * 6); B.seg(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], e, e, .7); } }
    B.flush({ hide: true, bias: .02, ghost: .10 });
    // the floor is zero; amber marks the one curve whose L-function does not reach it
    for (const q of Q) { const f = grown[q.r], z0 = Z0 + q.up, z = q.pos[2]; for (let i = 0; i < 96; i += 2) { const a = TAU * i / 96, b = TAU * (i + 1) / 96; B.seg(q.x + RD * Math.cos(a), RD * Math.sin(a), z0, q.x + RD * Math.cos(b), RD * Math.sin(b), z0, .22 * f, .22 * f, .7); } B.dot([q.x, 0, z + .004], 9 * f, 3.0); B.dot([q.x, 0, z + .004], .4 * f, 12); if (q.r === 0) { B.seg(q.x, 0, z0, q.x, 0, z, 1.1 * f, 1.1 * f, 1.0, 1); B.dot([q.x, 0, z0], 1.6 * f, 2, 1); } }
    B.flush({ hide: true, bias: .05, ghost: .5 });
    // rational points, spaced by each curve's true height pairing (Cholesky factor of the height matrix)
    for (const q of Q) { const f = grown[q.r], n = q.r, O = [q.x, 0, 1.02 + q.up], spin = t * .22 + .62; if (!n) { [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => B.dot([q.x + (a - .5) * .17, 0, O[2] + (b - .5) * .17], 4 * f, 2.7)); continue; }
      const G = D.meta.heights[n], L = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = G[i][j]; for (let m = 0; m < j; m++) s -= L[i][m] * L[j][m]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
      const u = (n === 1 ? .27 : n === 2 ? .27 : .33) / Math.sqrt(G[0][0]), lim = n === 3 ? .70 : .86, rg = 6, rot = v => { const c = Math.cos(n === 1 ? 0 : spin), s = Math.sin(n === 1 ? 0 : spin); return [O[0] + v[0] * c - v[1] * s, O[1] + v[0] * s + v[1] * c, O[2] + v[2]]; }, pt = c => { const v = [0, 0, 0]; c.forEach((m, i) => { for (let j = 0; j < 3; j++) v[j] += m * L[i][j] * u; }); return v; };
      for (let a = -rg; a <= rg; a++) for (let b = n > 1 ? -rg : 0; b <= (n > 1 ? rg : 0); b++) for (let c = n > 2 ? -rg : 0; c <= (n > 2 ? rg : 0); c++) { const v = pt([a, b, c]), l = V3.len(v); if (l > lim) continue; const g = f * clamp(1.2 - l / lim, .12, 1), o0 = !a && !b && !c; B.dot(rot(v), (o0 ? 8 : 3.4) * g, o0 ? 3 : 2.1); for (const e of [[1, 0, 0], [0, 1, 0], [0, 0, 1]].slice(0, n)) { const w = pt([a + e[0], b + e[1], c + e[2]]); if (V3.len(w) <= lim) B.seg(...rot(v), ...rot(w), .34 * g, .34 * g, .75); } } }
    B.flush();
    const zero = P.tall ? B.project([Q[0].x, 0, Z0 + Q[0].up]) : null; // the dotted floor, named once
    const counts = q.sides ? Q.map(k => [B.project([k.x, 0, Z0 + k.up])[1], B.project([k.x, 0, Z0 + k.up])[0], k.r]) : [];
    const tags = Q.map(q => [B.project([q.x, 0, 1.0 + q.up]), B.project([q.x, 0, 1.94 + q.up]), q.r]), es = P.tall ? 20 : P.clean ? 28 : 34; B.overlay();
    if (zero && !q.sides) B.text('zero', { at: [zero[0] + 12, zero[1] + 7], size: 20, e: .8, ch: 1, show: clamp(grown[0] * 1.3) });
    for (const [a, b, r] of tags) { const show = clamp(grown[r] * 1.3), y = P.tall ? [b[1] - 34, b[1] - 8] : [112, 164]; B.text('RANK ' + r, { at: [a[0], y[0]], size: P.tall ? 26 : 52, track: .08, align: 'center', e: 1.25, w: 1.1, show }); if (!q.sides) B.text(EQ[r], { at: [a[0], y[1]], size: es, align: 'center', e: .55, show }); }
    // the conjecture for these four: the count of directions above, the count of flatness below, and they are the same number
    if (q.sides) { const [td, tf, te] = q.at, s = P.tall ? 20.5 : 38, hot = clamp((t - te) / .5); for (const [i, [by, bx, r]] of counts.entries()) { const y = P.tall ? tags[i][1][1] - 10 : 164, v = i * .18; B.text(r === 1 ? '1 direction' : `${r} directions`, { at: [bx, y], size: s, align: 'center', e: 1.05 + .4 * hot, w: 1.1, ch: hot > .5 ? 1 : 0, show: clamp((t - td - v) / .5) }); B.text(`flatness ${r}`, { at: [bx, by + (P.tall ? 19 : 62)], size: s, align: 'center', e: 1.05 + .4 * hot, w: 1.1, ch: hot > .5 ? 1 : 0, show: clamp((t - tf - v) / .5) }); } }
  },
};
