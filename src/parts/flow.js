// Flow: boxes with a pulse travelling between them. "flow": "you > agent > model > agent > answer"
import { clamp, ease, lerp, orbit } from '../engine/math.js';
import { badMarks, badText, floor, frame } from '../layout.js';

const hopsOf = q => q.flow.split('>').map(s => s.trim());

// no positions given: columns follow first contact, rows stack inside a column
export function place(q) {
  if (q.boxes) return q.boxes;
  const hops = hopsOf(q), col = { [hops[0]]: 0 }; hops.forEach((h, i) => { if (i && !(h in col)) col[h] = col[hops[i - 1]] + 1; });
  const by = {}; for (const n in col) (by[col[n]] = by[col[n]] || []).push(n);
  const tall = Math.max(...Object.values(by).map(l => l.length)), out = {}; for (const c in by) by[c].forEach((n, i) => { out[n] = [+c, by[c].length === 1 ? (tall - 1) / 2 : i * (tall - 1) / (by[c].length - 1)]; });
  return out;
}

const W = .92, H = .40, d = .24, AT = [0, 0, .62], TILT = [.36, .20], LOOK = { dist: 6.6, aperture: .003, fog: .15, fogStart: 6, shift: [0, .07] };
const linksOf = hops => new Set(hops.slice(1).map((b, i) => hops[i] + '>' + b)), wordsOf = q => Object.entries(q.arrows || {}).map(([k, w]) => [k.split('>').map(s => s.trim()).join('>'), w]);

// where the boxes stand and how the arrows run, for a given distance between columns and rows
function plan(pos, links, v, dx, dz) {
  const names = Object.keys(pos), cx = Math.max(...names.map(k => pos[k][0])) / 2, cz = Math.max(...names.map(k => pos[k][1])) / 2;
  const C = k => (v ? [(pos[k][1] - cz) * dx, .70 - (pos[k][0] - cx) * dz] : [(pos[k][0] - cx) * dx, .70 - (pos[k][1] - cz) * dz]), xs = names.map(k => C(k)[0]), zs = names.map(k => C(k)[1]);
  const curve = (p, p1, r1, r) => k => { const j = 1 - k, h = n => j * j * j * p[n] + 3 * j * j * k * p1[n] + 3 * j * k * k * r1[n] + k * k * k * r[n]; return [h(0), 0, h(1)]; };
  const crosses = (f, skip) => names.some(n => { if (skip.includes(n)) return false; const [x, z] = C(n); for (let i = 1; i < 40; i++) { const q = f(i / 40); if (Math.abs(q[0] - x) < W / 2 + .015 && Math.abs(q[2] - z) < H / 2 + .015) return true; } return false; });
  // which way an arrow runs: 0 across, 1 up or down. Two boxes in one column of the flow are joined along the column
  const way = (a, b) => (v !== Math.abs(pos[a][0] - pos[b][0]) < .5 ? 1 : 0);
  const straight = (a, b) => { // leave by the side that faces the target; two-way traffic keeps to its own lane
    const [ax, az0] = C(a), [bx, bz] = C(b), i = way(a, b), s = (i ? Math.sign(bz - az0) : Math.sign(bx - ax)) || 1, lane = links.has(b + '>' + a) ? .055 * s : 0, p = [ax, az0], r = [bx, bz], half = (i ? H : W) / 2; p[i] += s * half; r[i] -= s * half; p[1 - i] += lane; r[1 - i] += lane;
    const m = (r[i] - p[i]) * .5, p1 = p.slice(), r1 = r.slice(); p1[i] += m; r1[i] -= m;
    return curve(p, p1, r1, r); };
  // an arrow that would run through a box in between, and seem to come from it, goes round: forward over the top, back underneath
  const made = new Map(), round = (a, b) => {
    const A = C(a), Z = C(b), i = way(a, b), o = 1 - i, fwd = Z[0] > A[0], first = i || fwd ? 1 : -1, far = Math.max(Math.abs(pos[a][0] - pos[b][0]), Math.abs(pos[a][1] - pos[b][1])), half = (i ? W : H) / 2;
    const back = made.get(b + '>' + a);
    for (const h of [.22, .34, .5, .7, .95, 1.25, 1.6]) for (const side of [first, -first]) {
      const second = back?.round && back.side === side; if (second && h < back.h + .25) continue; // the way back has this track already
      const off = second ? .22 : .10;
      const p = A.slice(), r = Z.slice(); p[o] += side * half; r[o] += side * half; p[i] += off * Math.sign(Z[i] - A[i]); r[i] -= off * Math.sign(Z[i] - A[i]); const top = side > 0 ? Math.max(p[o], r[o]) : Math.min(p[o], r[o]), p1 = p.slice(), r1 = r.slice(); p1[o] = r1[o] = top + side * (h + .07 * far);
      const f = curve(p, p1, r1, r); if (!crosses(f, []) && (i || f(.5)[2] > .08)) return Object.assign(f, { round: true, side, h, up: o });
    }
    return null;
  };
  const path = (a, b) => { const k = a + '>' + b; if (!made.has(k)) { const f = Object.assign(straight(a, b), { up: way(a, b) }), hit = crosses(f, [a, b]), g = hit && round(a, b); made.set(k, g || Object.assign(f, { blocked: hit })); } return made.get(k); };
  const all = [...links].map(l => [l, path(...l.split('>'))]), detours = all.filter(([, f]) => f.round), blocked = all.filter(([, f]) => f.blocked).map(([l]) => l);
  for (const [, f] of detours) for (let i = 0; i <= 20; i++) { const q = f(i / 20); xs.push(q[0] - W / 2 + .03, q[0] + W / 2 - .03); zs.push(q[2] - H / 2 + .03, q[2] + H / 2 - .03); }
  return { C, path, blocked, detours: detours.length, bounds: [[Math.min(...xs) - W / 2, -d / 2, Math.min(...zs) - H / 2], [Math.max(...xs) + W / 2, d / 2, Math.max(...zs) + H / 2]] };
}

// around a point on the arrow: above, below, right, left, then the corners, which is where a sloping arrow leaves room
const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];

const ALONG = [.5, .42, .58, .34, .66, .26, .74, .18, .82];

// Find a clear spot for every word: off the boxes, off all arrows, off the other words, and nearest to its own arrow.
// First every clear spot of every word, best first; then a choice in which no two words touch.
function label(L, words, links, names, wide, S) {
  const lines = [...links].map(l => { const p = L.path(...l.split('>')); return [l, Array.from({ length: 33 }, (_, i) => p(i / 32))]; }), boxes = names.map(k => { const [x, z] = L.C(k); return [x - W / 2 - .04, z - H / 2 - .02, x + W / 2 + .04, z + H / 2 + .02]; });
  const hits = (a, b, g) => a[0] < b[2] + g && a[2] > b[0] - g && a[1] < b[3] + g && a[3] > b[1] - g, on = (a, q) => q[0] > a[0] - .015 && q[0] < a[2] + .015 && q[2] > a[1] - .015 && q[2] < a[3] + .015;
  const apart = (b, pts) => { let m = 1e9; for (const q of pts) { const x = Math.max(b[0] - q[0], 0, q[0] - b[2]), z = Math.max(b[1] - q[2], 0, q[2] - b[3]); m = Math.min(m, x * x + z * z); } return m; };
  const all = words.map(([l, str]) => {
    const p = L.path(...l.split('>')), w = wide(str) * S / 2, h = .46 * S, own = lines.find(x => x[0] === l)[1], ok = []; let any = null;
    for (const k of ALONG) { const c = p(k); SIDES.forEach(([sx, sz], n) => {
      const x = c[0] + sx * (w + .05), z = c[2] + sz * (h + .035), box = [x - w, z - h, x + w, z + h], at = { l, str, x, z: z - h + .18 * S, box, cost: Math.abs(k - .5) * 4 + n * .3 }; any = any || at;
      if (boxes.some(b => hits(box, b, 0)) || lines.some(([, pts]) => pts.some(q => on(box, q)))) return;
      const mine = apart(box, own); if (lines.every(([o, pts]) => o === l || apart(box, pts) > mine)) ok.push(at);
    }); }
    return { l, any, ok: ok.sort((a, b) => a.cost - b.cost) };
  });
  const stuck = all.filter(a => !a.ok.length).map(a => a.l); if (stuck.length) return { spots: all.map(a => a.ok[0] || a.any), lost: stuck };
  const order = [...all].sort((a, b) => a.ok.length - b.ok.length), picked = []; let left = 4000, most = [];
  const fits = i => { if (i > most.length) most = picked.slice(); if (i === order.length) return true; for (const o of order[i].ok) { if (left-- < 0) return false; if (picked.some(q => hits(o.box, q.box, .05))) continue; picked.push(o); if (fits(i + 1)) return true; picked.pop(); } return false; };
  const done = fits(0), use = done ? picked : [...most, ...order.slice(most.length).map(a => a.ok[0])]; return { spots: words.map(([l]) => use.find(u => u.l === l)), lost: done ? [] : order.slice(most.length).map(a => a.l) };
}

// Words need room, so boxes move apart by as little as gives every word a clear spot at a readable size
function spread(B, P, q, pos, links, sweep) {
  const v = P.tall, names = Object.keys(pos), wide = s => B.measure(s, 1, .03), [dx, dz] = v ? [1.10, .92] : [1.42, .78]; let best = null;
  const tries = []; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 10; j++) tries.push([dx + i * .1, dz + j * .1, v ? i * 1.5 + j : i + j * 1.5]); tries.sort((a, b) => a[2] - b[2]);
  for (const [x, z] of tries) {
    const L = plan(pos, links, v, x, z); let S = .11, got;
    for (let n = 0; n < 4; n++) {
      got = label(L, wordsOf(q), links, names, wide, S); if (got.lost.length && best) break; // no use measuring a layout that has no room
      const [a, b] = L.bounds.map(c => c.slice());
      for (const { box } of got.spots) { a[0] = Math.min(a[0], box[0]); a[2] = Math.min(a[2], box[1]); b[0] = Math.max(b[0], box[2]); b[2] = Math.max(b[2], box[3]); }
      if (!got.spots.length) got.S = 0;
      if (!v && !P.clean) { a[0] = Math.min(a[0], -2.6); b[0] = Math.max(b[0], 2.6); } // a small flow does not fill the screen
      got.view = { bounds: [a, b], sweep, tilt: TILT };
      if (!got.spots.length) break;
      const r = frame(B, { ...P, clean: true }, { at: AT, az: sweep[0], el: TILT[0], ...LOOK, ...got.view }), cam = B.cam; let px = 1e9;
      for (const u of [0, .5, 1]) { B.camera({ ...cam, eye: orbit(cam.at, r, lerp(...sweep, u), lerp(...TILT, u)) }); for (const s of got.spots) { const e = B.project([s.x, 0, s.z]), f = B.project([s.x, 0, s.z + .1]); px = Math.min(px, Math.hypot(e[0] - f[0], e[1] - f[1]) * 10); } }
      got.S = S; const want = P.min * 1.04 / px; if (S >= want / 1.03 && S <= want * 1.06) break; S = want;
    }
    got.lost.push(...L.blocked.filter(l => !got.lost.includes(l)));
    if (got.view && (!best || got.lost.length < best.lost.length)) best = { ...L, ...got }; if (!got.lost.length) break;
  }
  return best;
}

export default {
  about: 'Boxes and arrows with a pulse that follows the path', measured: false, seconds: 9,
  options: ['boxes', 'arrows', 'hot', 'orbit'],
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
    if (q.arrows != null) {
      if (typeof q.arrows !== 'object' || Array.isArray(q.arrows)) return err('arrows', 'must map an arrow to its word, like {"cache > server": "miss"}');
      const links = linksOf(hops), met = new Set();
      wordsOf(q).forEach(([l, w], i) => { const k = `arrows["${Object.keys(q.arrows)[i]}"]`, m = badText(w, 16); if (!links.has(l)) err(k, `is not an arrow in this flow. The arrows are: ${[...links].map(x => x.replace('>', ' > ')).join(', ')}`); else if (met.has(l)) err(k, 'names the same arrow twice'); met.add(l); if (m) err(k, m); });
    }
    if (q.hot != null && !(Array.isArray(q.hot) && q.hot.every(h => hops.includes(h)))) err('hot', 'must list box names from the flow');
  },
  steps(q) { const h = hopsOf(q), T = q.seconds ? Math.max(q.seconds, 3.2 + (h.length - 1) * .35) : Math.max(9, 3.2 + (h.length - 1) * 1.1), dt = (T - 3.2) / (h.length - 1); return h.map((name, i) => ({ name, at: 2 + i * dt, for: 1.2 })); },
  draw(t, B, q, P) {
    const pos = place(q), names = Object.keys(pos), hops = hopsOf(q), links = linksOf(hops), v = P.tall, up = [0, 0, 1], right = [1, 0, 0];
    const u = ease(t / q.seconds), sw = (q.orbit == null ? 26 : q.orbit) * Math.PI / 360, az = k => -Math.PI / 2 + lerp(-sw, sw, k), sweep = [az(0), az(1)];
    const L = B.once(`flow ${P.w} ${P.clean}`, q, () => { const L = plan(pos, links, v, ...(v ? [1.10, .92] : [1.42, .78])); return wordsOf(q).length || L.detours || L.blocked.length ? spread(B, P, q, pos, links, sweep) : L; }), { C, path } = L;
    frame(B, L.view ? { ...P, clean: true } : P, { at: AT, az: az(u), el: lerp(...TILT, u), ...LOOK, sweep, tilt: TILT, bounds: L.bounds, ...L.view });
    floor(B, t);
    // how far along the path we are: whole numbers are arrivals
    const now = (() => { const A = q.at, n = A.length; if (t < A[0]) return (t - A[0]) / Math.max(.2, A[1] - A[0]); let i = 0; while (i < n - 2 && t >= A[i + 1]) i++; return i + (t - A[i]) / Math.max(.05, A[i + 1] - A[i]); })();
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
      if (f >= 1) { const e = p(1), b4 = p(.9); if (p.up) { const s = Math.sign(e[2] - b4[2]); for (const o of [-1, 1]) B.seg(e[0], 0, e[2], e[0] + o * .035, 0, e[2] - s * .07, .7, .7, 1.1); } else { const s = Math.sign(e[0] - b4[0]); for (const o of [-1, 1]) B.seg(e[0], 0, e[2], e[0] - s * .07, 0, e[2] + o * .035, .7, .7, 1.1); } } }
    for (const { l, str, x, z } of L.spots || []) { // a word lights up while the pulse is on its arrow
      let a = 0; hops.forEach((n, i) => { if (i && hops[i - 1] + '>' + n === l && now > i - 1) a = Math.max(a, ease((now - i + 1) / .25) * Math.exp(-Math.max(0, now - i + .25) * 1.5)); });
      B.text(str, { at: [x, 0, z], right, up, size: L.S, track: .03, align: 'center', e: .62 + 1.5 * a, w: 1, show: clamp((t - 2 - pos[l.split('>')[0]][0] * .2) / .5) });
    }
    for (const l of L.blocked) B.trouble(`the arrow ${l.replace('>', ' > ')} runs through another box. Give the boxes other places with "boxes"`);
    for (const l of (L.lost || []).filter(l => !L.blocked.includes(l))) B.trouble(`no clear spot for the word on the arrow ${l.replace('>', ' > ')}. Shorten it, or set the boxes further apart with "boxes"`);
    const i = Math.floor(now); if (now > 0 && i < hops.length - 1) { const p = path(hops[i], hops[i + 1]), k = ease((now - i) / .72), tail = []; for (let j = 0; j <= 22; j++) tail.push(p(Math.max(0, k - .42 * (1 - j / 22)))); if (now - i < .8) { B.poly(tail, x => .2 + 5.5 * x * x, 1.9); B.dot(p(k), 14, 3.6); B.dot(p(k), .5, 15); } }
  },
};
