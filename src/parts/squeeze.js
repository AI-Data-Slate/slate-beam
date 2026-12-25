// Squeeze: how two counts are proved equal. Directions flatten the landing, then the landing gives directions back. "squeeze": 2
import { TAU, V3, clamp, ease, lerp } from '../engine/math.js';
import { frame, wordsEnd } from '../layout.js';

const AX = [[.80, .35, .30], [-.42, .45, .74], [-.62, -.30, -.52]], LEN = 1.34, R = 1.12, BASE = -.82, count = q => (q.squeeze === true ? 2 : q.squeeze);
// a landing that misses zero, then touches it like |s-1|, |s-1|^2, |s-1|^3
const height = (u, m) => { const f = k => (k < 1 ? .42 + .75 * u * u : 1.3 * u ** k), a = Math.floor(m), b = m - a; return b ? lerp(f(a), f(a + 1), b) : f(a); };

export default {
  about: 'Two counts proved equal: each direction flattens the landing, then each degree of flatness gives a direction back', measured: false, seconds: 14, options: ['side'],
  starter: { title: 'NEITHER CAN OUTRUN THE OTHER', sub: 'two inequalities that meet', source: 'schematic', squeeze: 2 },
  validate(q, err) { if (![1, 2, 3].includes(count(q))) err('squeeze', 'must be 1, 2 or 3 directions'); if (q.side != null && !['points', 'landing'].includes(q.side)) err('side', 'must be "points" (only the first argument) or "landing" (only the second)'); },
  steps: q => { const r = count(q), S = []; let at = 1.4; if (q.side !== 'landing') for (let i = 1; i <= r; i++, at += 2) S.push({ name: `direction ${i}`, at, for: 1.6 }); if (q.side !== 'points') { if (!q.side) at += .8; for (let i = 1; i <= r; i++, at += 2.2) S.push({ name: `back ${i}`, at, for: 1.8 }); } if (!q.side) S.push({ name: 'equal', at: at + .2, for: .8 }); return S; },
  draw(t, B, q, P) {
    const r = count(q), A = q.side === 'landing' ? [] : q.at.slice(0, r), K = q.side === 'points' ? [] : q.at.slice(A.length, A.length + r), E = q.side ? 1e9 : q.at.at(-1), back = K.length > 0 && t >= K[0] - (q.side ? 1e9 : .9), top = P.tall ? wordsEnd(B, P, q) + 6 : 84, sw = .17, az = -Math.PI / 2 + lerp(-sw, sw, ease(t / q.seconds));
    const LC = P.tall ? [0, 0, 1.72] : [-2.45, 0, .1], RC = P.tall ? [0, 0, -1.62] : [2.45, 0, .1], bd = P.tall ? [[-1.45, -.9, -2.75], [1.45, .9, 2.95]] : [[-3.9, -.9, -1.05], [3.9, .9, 1.45]];
    frame(B, { ...P, clean: true, body: [P.body[0] + 10, top + (P.tall ? 8 : 130), P.body[2] - 10, P.body[3] - (P.tall ? 60 : 110)] }, { at: [0, 0, 0], az, el: .26, dist: 9, fov: 28, aperture: .0022, fog: .14, fogStart: 9, sweep: [-Math.PI / 2 - sw, -Math.PI / 2 + sw], tilt: [.26, .26], bounds: bd });
    const first = A.length ? A.reduce((s, a) => s + ease((t - a - .9) / .8), 0) : r, m = A.length ? first : r, lit = ease(t / 1.2), gone = q.side === 'landing' ? 0 : back ? 1 - ease((t - K[0] + .9) / .6) : 1;
    // the landing: a bowl of rings over a floor that means zero
    const Z = u => RC[2] + BASE + height(u, m), N = 22; for (let j = 1; j <= N; j++) { const u = j / N, z = Z(u), e = (.16 + 1.1 * Math.exp(-(z - RC[2] - BASE) * 7) + (j === N ? .6 : 0)) * lit; for (let i = 0; i < 72; i++) { const a = TAU * i / 72, b = TAU * (i + 1) / 72; B.seg(RC[0] + u * R * Math.cos(a), RC[1] + u * R * Math.sin(a), z, RC[0] + u * R * Math.cos(b), RC[1] + u * R * Math.sin(b), z, e, e, .8); } }
    for (let i = 0; i < 24; i++) { const a = TAU * i / 24; for (let j = 0; j < N; j++) { const u = j / N, v = (j + 1) / N, e = (.05 + .22 * Math.exp(-(Z(u) - RC[2] - BASE) * 6)) * lit; B.seg(RC[0] + u * R * Math.cos(a), RC[1] + u * R * Math.sin(a), Z(u), RC[0] + v * R * Math.cos(a), RC[1] + v * R * Math.sin(a), Z(v), e, e, .7); } }
    for (let i = 0; i < 96; i += 2) { const a = TAU * i / 96, b = TAU * (i + 1) / 96, z = RC[2] + BASE; B.seg(RC[0] + R * Math.cos(a), R * Math.sin(a), z, RC[0] + R * Math.cos(b), R * Math.sin(b), z, .3 * lit, .3 * lit, .7); } B.dot([RC[0], RC[1], Z(0)], 9 * lit, 3.4);
    // directions: arrows with points strung along them
    B.dot(LC, 10 * lit, 3.6); const tip = i => V3.add(LC, V3.mul(AX[i], LEN / V3.len(AX[i])));
    const arrow = (i, g, o) => { if (g <= 0 || o <= 0) return; const e = tip(i), d = V3.norm(V3.sub(e, LC)), z = V3.mix(LC, e, g), side = V3.norm(V3.cross(d, [.1, 1, .15])); B.seg(...LC, ...z, 1.7 * o, 1.7 * o, 2.0, 1); for (const s of [-1, 1]) B.seg(...z, ...V3.sub(z, V3.add(V3.mul(d, .15), V3.mul(side, s * .07))), 1.7 * o, 1.7 * o, 1.8, 1); };
    const dots = (i, g, o) => { for (let k = 1; k <= 4; k++) { const v = clamp(g * 4.4 - k + .6) * o; if (v > 0) B.dot(V3.mix(LC, tip(i), k / 4.6), 7 * v, 3.2); } };
    // light goes across in an arc, either way
    const beam = (a, b, u) => { if (u <= 0 || u >= 1) return; const mid = V3.add(V3.mul(V3.add(a, b), .5), P.tall ? [1.25, -.5, 0] : [0, -.3, .85]), f = v => [0, 1, 2].map(k => (1 - v) ** 2 * a[k] + 2 * v * (1 - v) * mid[k] + v * v * b[k]); for (let i = 0; i < 40; i++) { const v = i / 40, w = (i + 1) / 40, hot = 2.6 * Math.exp(-((v - u) ** 2) * 160) + (v < u ? .16 : 0); if (hot > .03) B.seg(...f(v), ...f(w), hot, hot, 1.6); } B.dot(f(u), 14, 3.6); };
    A.forEach((a, i) => { const g = ease((t - a) / .7); arrow(i, g, gone); dots(i, g, gone); beam(tip(i), [RC[0], RC[1], Z(0)], clamp((t - a - .45) / .75)); });
    // the way back: a bare direction comes out of the landing first, then a point is found at its end
    K.forEach((a, i) => { const g = ease((t - a - .55) / .7), f = clamp((t - a - 1.25) / .4); beam([RC[0], RC[1], Z(0)], LC, clamp((t - a) / .7)); arrow(i, g, 1); if (f > 0) { const e = V3.mix(LC, tip(i), 1.08); B.dot(e, (9 + 16 * (1 - f)) * f, 4.2); B.dot(e, .6 * f, 11); } });
    B.flush(); const lp = B.project([LC[0], 0, LC[2] + (P.tall ? 1.18 : 1.42)]), rp = B.project([RC[0], 0, RC[2] + (P.tall ? .98 : 1.42)]), nL = back ? K.filter(a => t >= a + .55).length : A.filter(a => t >= a).length, nR = Math.floor(m + .5); B.overlay();
    const s = P.tall ? 27 : 46, sm = P.tall ? 24 : 36, y = P.tall ? [lp[1] - 6, rp[1] + 4] : [118, 118], on = clamp((t - .4) / .7);
    // one argument alone only says "at least". Both together say "equal"
    const end = t >= E, least = n => (n ? `AT LEAST ${n}` : '?'), isL = q.side === 'landing' || back; B.text(`DIRECTIONS: ${isL && !end ? least(nL) : nL}`, { at: [P.tall ? P.margin : lp[0], y[0]], size: s, track: .05, align: P.tall ? 'left' : 'center', e: 1.25, w: 1.15, show: on }); B.text(`FLATNESS: ${isL || end ? nR : least(nR)}`, { at: [P.tall ? P.margin : rp[0], y[1]], size: s, track: .05, align: P.tall ? 'left' : 'center', e: 1.25, w: 1.15, show: on });
    const say = end ? 'NEITHER CAN OUTRUN THE OTHER, SO THEY ARE EQUAL' : back || q.side === 'landing' ? 'each degree gives a direction, with a point at its end' : 'each direction makes the landing one degree flatter', since = end ? E : back && K.length ? (q.side ? K[0] - .6 : K[0] - .5) : A.length ? A[0] : K[0] - .6;
    const size = end && !P.tall ? 42 : sm, L = P.tall ? (() => { const W = P.w - 2 * P.margin, out = []; let c = ''; for (const wd of (end ? 'NEITHER CAN OUTRUN THE OTHER' : say).split(' ')) { const n = c ? c + ' ' + wd : wd; if (B.measure(n, size) > W) { out.push(c); c = wd; } else c = n; } out.push(c); return out; })() : [say];
    L.forEach((l, i) => B.text(l, { at: [P.w / 2, (P.tall ? P.body[3] - 42 + i * 30 : P.body[3] - 34)], size, align: 'center', track: end ? .03 : 0, e: end ? 1.5 : .9, w: 1.1, ch: end ? 1 : 0, show: clamp((t - since) / .7) }));
  },
};
