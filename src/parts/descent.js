// Descent: the valley a real model trained through. Each row across it is one saved checkpoint with every weight nudged
// sideways and scored again; the floor is the training run itself. "descent": "edu-01"
import { V3, clamp, cubic, ease, lerp, slopes, warp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { frame, wordsEnd } from '../layout.js';

const LX = 4.8, LY = 3.3, HZ = 1.55, MX = 361, MY = 241;
// when the seen sums, then the unseen ones, first pass 90%. test/showpieces.test.js checks these against the data
const MARKS = [5.97, 7.26], END = 13;

const curveOf = (x, y, qs) => { const m = slopes(x, y), o = new Float32Array(qs.length); let k = 0; for (let j = 0; j < qs.length; j++) { while (k < x.length - 2 && qs[j] > x[k + 1]) k++; o[j] = cubic(x, y, m, k, qs[j]); } return o; };

function prepare(B, src) {
  const { meta: V, loss } = unpack(src), N = V.steps.length, C = V.nudge.length, last = V.steps[N - 1], z = v => (Math.log10(clamp(v, 6e-5, 60)) + 4) / 5 * HZ, at = (set, i, j) => loss[(set * N + i) * C + j];
  const xs = V.steps.map(s => (Math.pow(s / last, .72) - .5) * LX), ys = V.nudge.map(a => a / V.nudge[C - 1] * LY / 2); // a clock that gives the early steps room
  const qx = Array.from({ length: MX }, (_, i) => (i / (MX - 1) - .5) * LX), qy = Array.from({ length: MY }, (_, i) => (i / (MY - 1) - .5) * LY);
  const rowsOf = set => V.steps.map((_, i) => curveOf(ys, ys.map((_, j) => z(at(set, i, j))), qy)), unseen = rowsOf(0), seen = rowsOf(1);
  const h = new Float32Array(MX * MY), pos = new Float32Array(MX * MY * 3), nr = new Float32Array(MX * MY * 4), ix = new Uint32Array((MX - 1) * (MY - 1) * 6), dx = LX / (MX - 1), dy = LY / (MY - 1);
  for (let j = 0; j < MY; j++) h.set(curveOf(xs, unseen.map(r => r[j]), qx), j * MX);
  for (let j = 0, k = 0; j < MY; j++) for (let i = 0; i < MX; i++, k++) {
    pos.set([qx[i], qy[j], h[k]], k * 3);
    const gx = (h[j * MX + Math.min(MX - 1, i + 1)] - h[j * MX + Math.max(0, i - 1)]) / (2 * dx), gy = (h[Math.min(MY - 1, j + 1) * MX + i] - h[Math.max(0, j - 1) * MX + i]) / (2 * dy), l = Math.hypot(gx, gy, 1);
    nr.set([-gx / l, -gy / l, 1 / l, 1], k * 4);
  }
  for (let j = 0, k = 0; j < MY - 1; j++) for (let i = 0; i < MX - 1; i++, k += 6) { const a = j * MX + i; ix.set([a, a + 1, a + MX, a + 1, a + MX + 1, a + MX], k); }
  const mid = (C - 1) / 2, run = V.steps.map((s, i) => ({ s, X: xs[i], zv: z(at(0, i, mid)), zt: z(at(1, i, mid)), ta: V.seen[i], va: V.unseen[i], pred: V.answer[i] }));
  return { N, qx, qy, xs, seen, unseen, h, run, mesh: B.mesh(pos, ix, nr) };
}

export default {
  about: 'A real model learning to add, as the valley it trained through', measured: true, seconds: 16, options: [],
  starter: { title: 'THE VALLEY A MODEL TRAINED THROUGH', sub: 'every line is one saved checkpoint, nudged sideways and scored again', source: 'EDU-01 toy model, 997,440 weights', descent: 'edu-01' },
  validate(q, err) { if (q.descent !== 'edu-01') err('descent', 'must be "edu-01", the only training run on file'); },
  load: (q, io) => ({ descent: io.asset('showpieces/descent.bin').toString('base64') }),
  steps: () => [{ name: 'memorises', at: MARKS[0], for: 1.4, stretch: true }, { name: 'understands', at: MARKS[1], for: END - MARKS[1], stretch: true }],
  draw(real, B, q, P, data) {
    const L = B.once('descent', data.descent, s => prepare(B, s)), { qx, qy, run } = L, wide = !P.tall && !P.clean;
    const t = warp(real, MARKS, q.at, END - MARKS[1]), T = ease((t - 1.6) / 11.4), xc = lerp(-LX / 2, LX / 2, T), show = clamp((t - .6) / 1.2);
    let k = 0; while (k < run.length - 2 && run[k + 1].X < xc) k++; const f = clamp((xc - run[k].X) / (run[k + 1].X - run[k].X)), cur = {}; for (const n of ['s', 'X', 'zv', 'zt', 'ta', 'va']) cur[n] = lerp(run[k][n], run[k + 1][n], f); cur.pred = (f < .5 ? run[k] : run[k + 1]).pred;
    const u = ease(t / 14.5), top = P.tall ? wordsEnd(B, P, q) + 22 : 0;
    if (wide) B.camera({ eye: [lerp(3.3, 5.25, u), lerp(-3.6, -2.35, u), lerp(2.75, 2.45, u)], at: V3.mix([lerp(-.9, .30, u), 0, lerp(.92, .60, u)], [cur.X, 0, cur.zv], .16), fov: 34, aperture: .0034, fog: .11, fogStart: 4.8, shift: [-.19, lerp(.02, .05, u)] });
    else { // the same swing, backed off until the whole valley fits. A Short looks along it, so it runs down the page
      const A = P.tall ? [-.50, -.22] : [-.80, -.42], E = P.tall ? [.74, .62] : [.60, .46], body = P.tall ? [P.body[0], top + 112, P.body[2], P.body[3]] : [70, 230, P.w - 70, 1010];
      frame(B, { ...P, body }, { at: [0, 0, .7], az: lerp(...A, u), el: lerp(...E, u), dist: 5.6, fov: 34, aperture: .0034, fog: .11, fogStart: 4.8, sweep: A, tilt: E, bounds: [[-LX / 2, -LY / 2, 0], [LX / 2, LY / 2, 1.62]] });
    }
    B.occlude(L.mesh); B.fill(L.mesh, { rim: .05, power: 2.6, flat: .0012, bias: .02 });
    // a row lights up when the run reaches that checkpoint, then settles
    const glow = x => { const q = xc - x; return q < 0 ? .055 * clamp(t / 1.6) * clamp(1 + q * .12, .35, 1) : .92 + 4.4 * Math.exp(-q * 6.0); };
    let lastX = -9;
    for (let r = 0; r < L.N; r++) { if (L.xs[r] - lastX < .034) continue; lastX = L.xs[r]; const R = L.unseen[r], g = glow(lastX); let py, pz, pe;
      for (let j = 0; j < MY; j += 2) { const z = R[j], v = z / HZ, e = g * (.10 + 1.55 * Math.pow(clamp(1 - v / .96), 1.35) + .26 * clamp(Math.abs(R[Math.min(MY - 1, j + 1)] - R[Math.max(0, j - 1)]) / (qy[1] - qy[0]) / 3)); if (j) B.seg(lastX, py, pz, lastX, qy[j], z, pe, e, .82); py = qy[j]; pz = z; pe = e; } }
    for (let j = 0; j < MY; j += 12) { let px, pz, pe; for (let i = 0; i < MX; i += 2) { const z = L.h[j * MX + i], e = glow(qx[i]) * (.045 + .30 * Math.pow(clamp(1 - z / HZ / .96), 1.4)); if (i) B.seg(px, qy[j], pz, qx[i], qy[j], z, pe, e, .7); px = qx[i]; pz = z; pe = e; } }
    B.flush({ hide: true, bias: .016, ghost: .05 });
    // amber: the same run scored on sums it was trained on. It tunnels under the plateau: that gap is memorising
    const pt = run.filter(p => p.X < xc).concat([{ ...cur }]);
    for (let i = 1; i < pt.length; i++) B.seg(pt[i - 1].X, 0, pt[i - 1].zt, pt[i].X, 0, pt[i].zt, 1.0, 1.0, 1.35, 1);
    for (const p of pt) if (p.zv - p.zt > .03 && (p.s % 25 === 0)) B.seg(p.X, 0, p.zt, p.X, 0, p.zv, .42, .16, .85, 1);
    for (let r = 0; r < L.N; r++) { const p = run[r]; if (p.X > xc || p.s % 50 || p.s < 100) continue; const R = L.seen[r], V = L.unseen[r], gap = clamp((p.zv - p.zt) * 1.6); if (gap < .06) continue; let a = null; for (let j = 0; j < MY; j++) { const off = Math.abs(qy[j]); if (off > .95 || V[j] - R[j] < .012) { a = null; continue; } const e = .30 * gap * Math.pow(1 - off / .95, 1.2); if (a) B.seg(p.X, a[0], a[1], p.X, qy[j], R[j], a[2], e, .8, 1); a = [qy[j], R[j], e]; } }
    B.flush({ hide: true, bias: .01, ghost: .62 });
    for (let i = 1; i < pt.length; i++) { const age = (xc - pt[i].X) / LX, e = 1.7 + 6 * Math.exp(-age * 16); B.seg(pt[i - 1].X, 0, pt[i - 1].zv + .010, pt[i].X, 0, pt[i].zv + .010, e, e, 2.0); }
    if (T > 0) { B.seg(xc, 0, cur.zt, xc, 0, cur.zv, 1.5, 1.5, 1.3, 1); B.dot([xc, 0, cur.zt], 3, 2.6, 1); }
    B.dot([xc, 0, cur.zv + .012], 18 * clamp(t), 4.2); B.dot([xc, 0, cur.zv + .012], .8 * clamp(t), 18);
    B.flush({ hide: true, bias: .06, ghost: .55 });
    // the readout: every value is the true one for the moment shown
    const step = String(Math.round(cur.s)).padStart(4, '0'), ok = cur.pred === 59, pc = v => (v < 1 ? Math.min(99, Math.round(v * 100)) : 100) + '%', hot = { e: ok ? 1.8 : 1, w: 1.2, ch: ok ? 0 : 1 };
    if (!P.tall) {
      const X = 96; B.dim(60, 60, 340, 380, .86 * show); if (wide) B.dim(70, 900, 1040, 130, .86 * show); B.overlay();
      B.text('STEP', { at: [X, 118], size: 34, track: .16, e: .45, show }); B.text(step, { at: [X - 4, 224], size: 124, track: .02, e: 1.05, w: 1.25, show });
      B.text('17 + 42 =', { at: [X, 306], size: 46, e: .55, show }); if (T > .02) B.text(String(cur.pred), { at: [X + 214, 306], size: 46, ...hot });
      B.text('SEEN ' + pc(cur.ta), { at: [X, 372], size: 34, track: .05, e: .6, ch: 1, show }); B.text('UNSEEN ' + pc(cur.va), { at: [X, 418], size: 34, track: .05, e: .62, show });
    } else {
      const X = P.margin, X2 = 300; B.overlay();
      B.text('STEP', { at: [X, top + 20], size: 22, track: .16, e: .45, show }); B.text(step, { at: [X - 2, top + 86], size: 76, track: .02, e: 1.05, w: 1.25, show });
      B.text('17 + 42 =', { at: [X2, top + 24], size: 30, e: .55, show }); if (T > .02) B.text(String(cur.pred), { at: [X2 + B.measure('17 + 42 = ', 30), top + 24], size: 30, ...hot });
      B.text('SEEN ' + pc(cur.ta), { at: [X2, top + 56], size: 24, track: .05, e: .6, ch: 1, show }); B.text('UNSEEN ' + pc(cur.va), { at: [X2, top + 86], size: 24, track: .05, e: .62, show });
    }
  },
};
