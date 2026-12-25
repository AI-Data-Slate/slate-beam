// Eggs: whole-number points on two egg-shaped shells answer for a right triangle. "eggs": 41, or [41, 157]
import { TAU, clamp, ease, lerp } from '../engine/math.js';
import { badNumber, frame, wordsEnd } from '../layout.js';

const SHELL = [8, 32], R = 1.9, WIDE = R / Math.SQRT2, tall = c => R / Math.sqrt(c), list = q => [].concat(q.eggs), KIND = ['first', 'second'];
// Tunnell's two counts for an odd area n with no square factor: every whole-number triple on 2x^2 + y^2 + cz^2 = n
export function onShell(n, c) { const S = [], X = Math.floor(Math.sqrt(n / 2)), Y = Math.floor(Math.sqrt(n)), Z = Math.floor(Math.sqrt(n / c)); for (let x = -X; x <= X; x++) for (let y = -Y; y <= Y; y++) for (let z = -Z; z <= Z; z++) if (2 * x * x + y * y + c * z * z === n) S.push([x, y, z]); return S; }
const square = n => { for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) return d; return 0; };

function shell(B, at, c) {
  const nu = 72, nv = 36, h = tall(c), pos = new Float32Array((nu + 1) * (nv + 1) * 3), nm = new Float32Array((nu + 1) * (nv + 1) * 4), ix = [];
  for (let i = 0, k = 0; i <= nv; i++) for (let j = 0; j <= nu; j++, k++) { const v = Math.PI * i / nv, u = TAU * j / nu, p = [Math.cos(v), Math.sin(v) * Math.cos(u), Math.sin(v) * Math.sin(u)], g = [p[0] / R, p[1] / WIDE, p[2] / h], l = Math.hypot(...g); pos.set([at[0] + p[0] * R, at[1] + p[1] * WIDE, at[2] + p[2] * h], k * 3); nm.set([...g.map(x => x / l), 1], k * 4); if (i < nv && j < nu) { const a = i * (nu + 1) + j; ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } }
  return B.mesh(pos, new Uint32Array(ix), nm);
}
// the whole-number grid inside a shell, as line pieces in shell units
function grid(n, c) {
  const X = Math.floor(Math.sqrt(n / 2)), Y = Math.floor(Math.sqrt(n)), Z = Math.floor(Math.sqrt(n / c)), G = [];
  for (let x = -X; x <= X; x++) for (let z = -Z; z <= Z; z++) { const r = n - 2 * x * x - c * z * z; if (r > 0) { const y = Math.sqrt(r); G.push([[x, -y, z], [x, y, z]]); } }
  for (let y = -Y; y <= Y; y++) for (let z = -Z; z <= Z; z++) { const r = n - y * y - c * z * z; if (r > 0) { const x = Math.sqrt(r / 2); G.push([[-x, y, z], [x, y, z]]); } }
  for (let x = -X; x <= X; x++) for (let y = -Y; y <= Y; y++) { const r = n - 2 * x * x - y * y; if (r > 0) { const z = Math.sqrt(r / c); G.push([[x, y, -z], [x, y, z]]); } }
  return G;
}

export default {
  about: 'Whole-number points on two egg-shaped shells tell whether a right triangle of that area exists', measured: true, seconds: 11, options: [],
  starter: { title: 'TWO EGGS ANSWER FOR A TRIANGLE', sub: 'count whole-number points, minus signs and zero too', source: 'Tunnell, 1983: odd areas, no square factor', eggs: 41 },
  validate(q, err) {
    const L = list(q); if (L.length < 1 || L.length > 3) return err('eggs', 'must be one area, or a list of up to three, such as [41, 157]');
    L.forEach((n, i) => { const m = badNumber(n); if (m) err('eggs', m); else if (!Number.isInteger(n) || n < 1 || n > 400) err('eggs', `${n} must be a whole number from 1 to 400`); else if (n % 2 === 0) err('eggs', `${n} is even. Even areas use two other shells, which this part does not draw`); else if (square(n)) err('eggs', `${n} can be divided by ${square(n)}². Divide that out first: the answer is the same`); else if (L.indexOf(n) !== i) err('eggs', `${n} is there twice`); });
  },
  steps: q => list(q).flatMap((n, k) => [{ name: `${n} first`, at: .9 + k * 9, for: 2.4 }, { name: `${n} second`, at: 4.3 + k * 9, for: 2 }, { name: `${n} answer`, at: 7.2 + k * 9, for: 1 }]),
  draw(t, B, q, P) {
    const L = list(q), at = q.at, k = Math.max(0, L.findLastIndex((_, i) => t >= at[i * 3] - .7)), n = L[k], T = i => t - at[k * 3 + i], u = R / Math.sqrt(n), top = P.tall ? wordsEnd(B, P, q) + 24 : P.clean ? 60 : 80;
    const spot = P.tall ? [[0, 0, 1.52], [0, 0, -1.52]] : [[-2.12, 0, 0], [2.12, 0, 0]], sw = P.tall ? .30 : .16, w = clamp(t / q.seconds), az = -Math.PI / 2 + lerp(-sw, sw, ease(w)), el = .46, next = k + 1 < L.length ? 1 - clamp((t - at[k * 3 + 3] + 1.1) / .4) : 1;
    const M = SHELL.map((c, i) => B.once(`egg ${i}${P.tall ? ' tall' : ''}`, 'shell', () => shell(B, spot[i], c)));
    const D = B.once('eggs on ' + n, n, n => SHELL.map(c => ({ on: onShell(n, c), grid: grid(n, c) })));
    frame(B, { ...P, clean: true, body: [P.body[0], top, P.body[2], P.body[3] - (P.tall ? 96 : 150)] }, { at: [0, 0, 0], az, el, dist: 9, fov: 30, aperture: .0024, fog: .12, fogStart: 9, sweep: [-Math.PI / 2 - sw, -Math.PI / 2 + sw], tilt: [el, el], bounds: P.tall ? [[-R, -WIDE, -2.95], [R, WIDE, 2.2]] : [[-R - 2.12, -WIDE, -1.25], [R + 2.12, WIDE, .72]] });
    const W = (i, [x, y, z]) => [spot[i][0] + y * u, spot[i][1] + x * u, spot[i][2] + z * u], fresh = k ? ease((T(0) + .7) / .8) : 1, born = SHELL.map((_, i) => (k ? 1 : ease((t - .1 - i * .35) / 1.1)));
    SHELL.forEach((c, i) => { B.occlude(M[i]); B.fill(M[i], { rim: .075 * born[i], power: 2.4, flat: .0016 }); });
    const scan = SHELL.map((_, i) => clamp(T(i) / (i ? 2 : 2.4)));
    SHELL.forEach((c, i) => {
      const h = tall(c), O = spot[i], lit = scan[i] > 0 ? 1 : .55, ring = (X, e, wd, ch = 0) => { const s = Math.sqrt(Math.max(0, 1 - X * X)); for (let j = 0; j < 72; j++) { const a = TAU * j / 72, b = TAU * (j + 1) / 72; B.seg(O[0] + X * R, O[1] + s * WIDE * Math.cos(a), O[2] + s * h * Math.sin(a), O[0] + X * R, O[1] + s * WIDE * Math.cos(b), O[2] + s * h * Math.sin(b), e, e, wd, ch); } };
      for (let j = -5; j <= 5; j++) { const X = j / 5.6, v = clamp(born[i] * 2.2 - (X + 1) * .6); if (v > 0) ring(X, .26 * v * lit, .75); }
      for (let m = 0; m < 12; m++) { const a = TAU * m / 12; for (let j = 0; j < 40; j++) { const v = Math.PI * j / 40, z = Math.PI * (j + 1) / 40, g = clamp(born[i] * 2.2 - (1 - Math.cos(v)) * .6); if (g > 0) B.seg(O[0] - R * Math.cos(v), O[1] + WIDE * Math.sin(v) * Math.cos(a), O[2] + h * Math.sin(v) * Math.sin(a), O[0] - R * Math.cos(z), O[1] + WIDE * Math.sin(z) * Math.cos(a), O[2] + h * Math.sin(z) * Math.sin(a), .20 * g * lit, .20 * g * lit, .75); } }
      // the scan: a hoop goes through the egg and lights every whole-number point it meets on the shell
      if (scan[i] > 0 && scan[i] < 1) for (let j = 0; j < 7; j++) { const X = -1.02 + 2.04 * scan[i] - j * .022; if (Math.abs(X) < 1) ring(X, 2.6 * Math.exp(-j * .55), j ? .9 : 1.5); }
    });
    B.flush({ hide: true, bias: .02, ghost: .16 });
    // the grid of whole numbers, seen through the glass
    SHELL.forEach((c, i) => { const e = Math.min(.10, .55 / Math.sqrt(n)) * fresh * born[i] * next * (scan[i] > 0 ? 1 : .5); for (const [a, b] of D[i].grid) B.seg(...W(i, a), ...W(i, b), e, e, .7); });
    SHELL.forEach((c, i) => { for (const p of D[i].on) { const x = (p[1] / Math.sqrt(n) + 1) / 2, v = scan[i] - x; if (v <= 0 && scan[i] < 1) continue; const age = (T(i) - x * (i ? 2 : 2.4)), hot = clamp(1 - age / .5), g = next; if (age < 0) continue; const s = W(i, p); B.dot(s, (9 + 10 * hot) * g, 3.0 + hot); B.dot(s, .45 * g, 6); } });
    B.flush();
    const S = P.tall ? 24 : 38, C = SHELL.map((c, i) => { let y = 0; for (let a = 0; a < 24; a++) for (let b = 1; b < 12; b++) { const v = Math.PI * b / 12, u = TAU * a / 24; y = Math.max(y, B.project([spot[i][0] + R * Math.cos(v), spot[i][1] + WIDE * Math.sin(v) * Math.cos(u), spot[i][2] + tall(c) * Math.sin(v) * Math.sin(u)])[1]); } return [B.project(spot[i])[0], y]; }), low = Math.max(C[0][1], C[1][1]), [a, b] = D.map(d => d.on.length); B.overlay();
    SHELL.forEach((c, i) => {
      const x = P.tall ? P.w / 2 : C[i][0], y = (P.tall ? C[i][1] + 34 : low + 66), show = clamp((T(i) + .5) / .8), N = [a, b][i];
      B.text(`2x^2^ + y^2^ + ${c}z^2^ = ${n}`, { at: [x, y], size: S, align: 'center', e: .75 * next, w: 1, show });
      B.text(N === 0 ? 'no points at all' : `${N} points`, { at: [x, y + S * 1.5], size: S * 1.25, align: 'center', e: 1.25 * next, w: 1.15, show: clamp((T(i) - (i ? 2 : 2.4)) / .5) });
    });
    const yes = a === 2 * b, v = clamp(T(2) / .7), y = P.body[3] - (P.tall ? 30 : 62);
    B.text(yes ? `${a} = 2 × ${b}` : `${a} is not 2 × ${b}`, { at: [P.w / 2, y - (P.tall ? 34 : 56)], size: P.tall ? 30 : 48, align: 'center', e: 1.2 * next, w: 1.15, show: v });
    B.text(yes ? `A TRIANGLE OF AREA ${n} EXISTS` : `NO TRIANGLE OF AREA ${n}`, { at: [P.w / 2, y], size: P.tall ? 26 : 44, track: .05, align: 'center', e: 1.5 * next, w: 1.2, ch: 1, show: clamp((T(2) - .45) / .7) });
  },
};
