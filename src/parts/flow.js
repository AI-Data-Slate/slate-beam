// Flow: boxes with a pulse travelling between them. "flow": "you > agent > model > agent > answer"
import { clamp, ease, lerp } from '../engine/math.js';
import { badMarks, floor, frame } from '../layout.js';

const hopsOf = q => q.flow.split('>').map(s => s.trim());

// no positions given: columns follow first contact, rows stack inside a column
export function place(q) {
  if (q.boxes) return q.boxes;
  const hops = hopsOf(q), col = { [hops[0]]: 0 }; hops.forEach((h, i) => { if (i && !(h in col)) col[h] = col[hops[i - 1]] + 1; });
  const by = {}; for (const n in col) (by[col[n]] = by[col[n]] || []).push(n);
  const tall = Math.max(...Object.values(by).map(l => l.length)), out = {}; for (const c in by) by[c].forEach((n, i) => { out[n] = [+c, by[c].length === 1 ? (tall - 1) / 2 : i * (tall - 1) / (by[c].length - 1)]; });
  return out;
}

export default {
  about: 'Boxes and arrows with a pulse that follows the path', measured: false, seconds: 9,
  options: ['boxes', 'hot', 'orbit'],
  starter: { title: 'WHAT HAPPENS HERE', sub: 'one plain sentence of detail', flow: 'question > model > tool > model > answer' },
  validate(q, err) {
    if (typeof q.flow !== 'string') return err('flow', 'must be names joined by ">", like "you > model > answer"');
    const hops = hopsOf(q); if (hops.length < 2 || hops.some(h => !h)) return err('flow', 'needs at least two names joined by ">", with none left blank');
    hops.forEach((h, i) => { if (i && h === hops[i - 1]) err('flow', `"${h}" points at itself`); });
    for (const h of new Set(hops)) if (badMarks(h)) err('flow', badMarks(h));
    if (q.orbit != null && !(Number.isFinite(q.orbit) && Math.abs(q.orbit) <= 90)) err('orbit', 'must be a number of degrees from -90 to 90');
    if (new Set(hops).size > 9) err('flow', 'more than nine boxes will not be readable; split it into shots');
    if (q.boxes != null) {
      if (typeof q.boxes !== 'object' || Array.isArray(q.boxes)) return err('boxes', 'must map each name to [column, row]');
      for (const h of new Set(hops)) if (!Object.hasOwn(q.boxes, h)) err(`boxes.${h}`, 'is in the flow but has no position');
      const spots = {}; for (const [k, p] of Object.entries(q.boxes)) { if (!Array.isArray(p) || p.length !== 2 || !p.every(v => Number.isFinite(v) && v >= 0)) err(`boxes.${k}`, 'must be [column, row], counted from 0'); else if (spots[p]) err(`boxes.${k}`, `sits on top of "${spots[p]}"`); else spots[p] = k; }
    }
    if (q.hot != null && !(Array.isArray(q.hot) && q.hot.every(h => hops.includes(h)))) err('hot', 'must list box names from the flow');
  },
  steps(q) { const h = hopsOf(q), T = q.seconds ? Math.max(q.seconds, 3.2 + (h.length - 1) * .35) : Math.max(9, 3.2 + (h.length - 1) * 1.1), dt = (T - 3.2) / (h.length - 1); return h.map((name, i) => ({ name, at: 2 + i * dt, for: 1.2 })); },
  draw(t, B, q, P) {
    const pos = place(q), names = Object.keys(pos), hops = hopsOf(q), links = new Set(hops.slice(1).map((b, i) => hops[i] + '>' + b)), v = P.tall, W = .92, H = .40, d = .24, up = [0, 0, 1], right = [1, 0, 0];
    const cx = Math.max(...names.map(k => pos[k][0])) / 2, cz = Math.max(...names.map(k => pos[k][1])) / 2, C = k => v ? [(pos[k][1] - cz) * 1.10, .70 - (pos[k][0] - cx) * .92] : [(pos[k][0] - cx) * 1.42, .70 - (pos[k][1] - cz) * .78];
    const u = ease(t / q.seconds), sw = (q.orbit == null ? 26 : q.orbit) * Math.PI / 360, az = k => -Math.PI / 2 + lerp(-sw, sw, k), xs = names.map(k => C(k)[0]), zs = names.map(k => C(k)[1]);
    frame(B, P, { at: [0, 0, .62], az: az(u), el: lerp(.36, .20, u), dist: 6.6, aperture: .003, fog: .15, fogStart: 6, shift: [0, .07], sweep: [az(0), az(1)], tilt: [.36, .20], bounds: [[Math.min(...xs) - W / 2, -d / 2, Math.min(...zs) - H / 2], [Math.max(...xs) + W / 2, d / 2, Math.max(...zs) + H / 2]] });
    floor(B, t);
    // how far along the path we are: whole numbers are arrivals
    const now = (() => { const A = q.at, n = A.length; if (t < A[0]) return (t - A[0]) / Math.max(.2, A[1] - A[0]); let i = 0; while (i < n - 2 && t >= A[i + 1]) i++; return i + (t - A[i]) / Math.max(.05, A[i + 1] - A[i]); })();
    const path = (a, b) => { // leave by the side that faces the target; two-way traffic keeps to its own lane
      const [ax, az0] = C(a), [bx, bz] = C(b), i = v ? 1 : 0, s = (v ? Math.sign(bz - az0) : Math.sign(bx - ax)) || 1, lane = links.has(b + '>' + a) ? .055 * s : 0, p = [ax, az0], r = [bx, bz], half = (v ? H : W) / 2; p[i] += s * half; r[i] -= s * half; p[1 - i] += lane; r[1 - i] += lane;
      const m = (r[i] - p[i]) * .5, p1 = p.slice(), r1 = r.slice(); p1[i] += m; r1[i] -= m;
      return k => { const j = 1 - k, h = n => j * j * j * p[n] + 3 * j * j * k * p1[n] + 3 * j * k * k * r1[n] + k * k * k * r[n]; return [h(0), 0, h(1)]; }; };
    const heat = k => { let e = 0; hops.forEach((n, i) => { if (n === k && now >= i) e = Math.max(e, Math.exp(-(now - i) * 1.5)); }); return e; };
    names.forEach(k => {
      const [x, z] = C(k), f = ease((t - .3 - pos[k][0] * .3) / 1.1), a = heat(k), hot = (q.hot || []).includes(k) ? 1 : 0; if (f <= 0) return;
      const F = (y, e, wd) => { B.seg(x - W / 2 * f, y, z - H / 2, x + W / 2 * f, y, z - H / 2, e, e, wd, hot); B.seg(x - W / 2 * f, y, z + H / 2, x + W / 2 * f, y, z + H / 2, e, e, wd, hot); B.seg(x - W / 2 * f, y, z - H / 2, x - W / 2 * f, y, z + H / 2, e, e, wd, hot); B.seg(x + W / 2 * f, y, z - H / 2, x + W / 2 * f, y, z + H / 2, e, e, wd, hot); };
      F(-d / 2, 1.0 + 3.6 * a, 1.35); F(d / 2, .28 + .7 * a, .9); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.seg(x + sx * W / 2 * f, -d / 2, z + sz * H / 2, x + sx * W / 2 * f, d / 2, z + sz * H / 2, .5, .25, .9, hot);
      for (let y = z - H / 2 + .03; y < z + H / 2; y += .032) B.seg(x - W / 2 * f, -d / 2, y, x + W / 2 * f, -d / 2, y, .045 + .55 * a, .045 + .55 * a, .75, hot);
      const nm = k.toUpperCase(), sz = Math.min(.185, (W - .18) / B.measure(nm, 1, .06));
      B.text(nm, { at: [x, -d / 2 - .01, z - sz * .36], right, up, size: sz, track: .06, align: 'center', e: 1.0 + 1.3 * a, w: 1.25, ch: hot, show: clamp((t - .7 - pos[k][0] * .3) / .7) });
    });
    for (const l of links) { const [a, b] = l.split('>'), p = path(a, b), f = ease((t - 1.1 - pos[a][0] * .2) / .9), pts = []; for (let i = 0; i <= 40 * f; i++) pts.push(p(i / 40)); if (pts.length > 1) B.poly(pts, .30, .95);
      if (f >= 1) { const e = p(1), b4 = p(.9); if (v) { const s = Math.sign(e[2] - b4[2]); for (const o of [-1, 1]) B.seg(e[0], 0, e[2], e[0] + o * .035, 0, e[2] - s * .07, .7, .7, 1.1); } else { const s = Math.sign(e[0] - b4[0]); for (const o of [-1, 1]) B.seg(e[0], 0, e[2], e[0] - s * .07, 0, e[2] + o * .035, .7, .7, 1.1); } } }
    const i = Math.floor(now); if (now > 0 && i < hops.length - 1) { const p = path(hops[i], hops[i + 1]), k = ease((now - i) / .72), tail = []; for (let j = 0; j <= 22; j++) tail.push(p(Math.max(0, k - .42 * (1 - j / 22)))); if (now - i < .8) { B.poly(tail, x => .2 + 5.5 * x * x, 1.9); B.dot(p(k), 14, 3.6); B.dot(p(k), .5, 15); } }
  },
};
