// Scatter: up to twelve named points. "scatter": [["Qwen 27B", 4.1, 62], ["Opus", 30, 81, "hot"]]
import { TAU, clamp, ease } from '../engine/math.js';
import { axes, badNumber, badRange, badText, board, wrapEven } from '../layout.js';

const WAYS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0], 'up-left': [-1, 1], 'up-right': [1, 1], 'down-left': [-1, -1], 'down-right': [1, -1] };
const touch = (a, b, g) => a[0] < b[2] + g && b[0] < a[2] + g && a[1] < b[3] + g && b[1] < a[3] + g;
const nearestIn = (r, p) => [clamp(p[0], r[0], r[2]), clamp(p[1], r[1], r[3])], away = (r, p) => { const n = nearestIn(r, p); return Math.hypot(n[0] - p[0], n[1] - p[1]); };
const cuts = (a, b, r, g) => { let lo = 0, hi = 1; for (const i of [0, 1]) { const d = b[i] - a[i], m = r[i] - g, M = r[i + 2] + g; if (Math.abs(d) < 1e-9) { if (a[i] < m || a[i] > M) return false; } else { const u = (m - a[i]) / d, v = (M - a[i]) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } } return lo <= hi; };
const toSeg = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], k = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1)); return Math.hypot(a[0] + d[0] * k - p[0], a[1] + d[1] * k - p[1]); };
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), cross = (a, b) => side(...a, b[0]) * side(...a, b[1]) < 0 && side(...b, a[0]) * side(...b, a[1]) < 0;

// Find a clear place for every label. points: [x, y]; sizes: [w, h]; area: [x0, y0, x1, y1]; r: radius of a point.
// Close places come first; farther ones get a thin leader back to their point. Gives { box, lead, ok } for each label.
// ok is false only when nothing is clear. That label is put on top of its nearest neighbour, so the checker reports it.
export function placeLabels(points, sizes, area, r) {
  const n = points.length, gap = r * .6, unit = Math.min(...sizes.map(s => s[1])), dirs = [];
  // right first, then left, above, below, and the slants between
  for (let k = 0; k < 24; k++) dirs.push([Math.cos(k * TAU / 24), Math.sin(k * TAU / 24), k === 0 ? 0 : k === 12 ? 1 : k === 6 ? 2 : k === 18 ? 3 : 4 + Math.abs(Math.sin(k * TAU / 12)), k * TAU / 24]);
  const options = points.map((p, i) => {
    const out = [], [w, h] = sizes[i], others = points.filter((o, j) => j !== i), apart = others.filter(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > r);
    for (let ring = 0; ring < 14; ring++) for (const [dx, dz, taste, turn] of dirs) {
      const reach = r * 1.7 + ring * unit * .8, x = p[0] + dx * (reach + w / 2), z = p[1] + dz * (reach + h / 2), box = [x - w / 2, z - h / 2, x + w / 2, z + h / 2];
      if (box[0] < area[0] || box[1] < area[1] || box[2] > area[2] || box[3] > area[3] || points.some(o => away(box, o) < r + gap * .5)) continue;
      const tip = nearestIn(box, p), own = away(box, p); let room = 1;
      if (ring) for (const o of apart) room = Math.min(room, toSeg(o, p, tip) / r); // how well the leader misses the other points
      else if (others.some(o => away(box, o) < own * 1.5)) continue; // without a leader it must be plain whose label it is
      if (room >= .4) out.push({ box, lead: ring ? [p, tip] : null, ok: true, ring, room, taste, turn });
    }
    return out;
  });
  const clear = (a, b) => !touch(a.box, b.box, gap) && !(a.lead && cuts(...a.lead, b.box, gap / 2)) && !(b.lead && cuts(...b.lead, a.box, gap / 2));
  const first = points.map((_, i) => i).sort((a, b) => options[a].length - options[b].length || a - b); let best = null;
  // the way out of the crowd for each point: its direction from the middle, evened out so that no two share one
  const cx = points.reduce((a, p) => a + p[0], 0) / n, cz = points.reduce((a, p) => a + p[1], 0) / n, angle = points.map(p => Math.atan2(p[1] - cz, p[0] - cx)), out = []; [...first].sort((a, b) => angle[a] - angle[b] || a - b).forEach((i, k) => { out[i] = (k + .5) * TAU / n - Math.PI; });
  // Close in first. A tight cluster has no room there, so later tries fan the labels out, then let leaders pass nearer to points
  search: for (const least of [1, .4]) for (const [ideal, fan] of [[0, 0], [4, 0], [4, 12], [7, 12], [10, 12], [7, 0], [10, 0], [2, 30], [5, 30], [8, 30], [12, 30], [13, 12]]) {
    const ranked = options.map((l, i) => l.filter(o => o.room >= least).map(o => ({ ...o, cost: Math.abs(o.ring - ideal) * 10 + o.taste + fan * (1 - Math.cos(o.turn - out[i])) * 4 })).sort((a, b) => a.cost - b.cost)); let order = first;
    for (let round = 0; round < 8; round++) {
      const got = Array(n).fill(null), stuck = [];
      for (const i of order) { let pick = null, price = Infinity; for (const o of ranked[i]) { if (o.cost >= price) break; if (!got.every(g => !g || clear(o, g))) continue; const c = o.cost + 25 * got.filter(g => g?.lead && o.lead && cross(g.lead, o.lead)).length; if (c < price) { price = c; pick = o; } } if (pick) got[i] = pick; else stuck.push(i); }
      if (!best || stuck.length < best.stuck.length) best = { got, stuck }; if (!stuck.length) break search;
      order = [...stuck, ...order.filter(i => !stuck.includes(i))]; // whoever found no room chooses first next time
    }
  }
  for (const i of best.stuck) {
    const [w, h] = sizes[i], near = best.got.map((g, j) => [g ? Math.hypot(points[j][0] - points[i][0], points[j][1] - points[i][1]) : Infinity, g]).sort((a, b) => a[0] - b[0])[0], c = near?.[1] ? [near[1].box[0], near[1].box[1]] : [clamp(points[i][0] - w / 2, area[0], Math.max(area[0], area[2] - w)), clamp(points[i][1] + r, area[1], area[3] - h)];
    best.got[i] = { box: [c[0], c[1], c[0] + w, c[1] + h], lead: null, ok: false };
  }
  return best.got;
}

export default {
  about: 'Up to twelve named points on two scales', measured: true, seconds: 9,
  options: ['x', 'y', 'log_x', 'log_y', 'better'],
  starter: { title: 'WHAT THIS CHART SAYS', sub: 'one plain sentence of detail', source: 'where the numbers come from', scatter: [['First', 4.1, 62], ['Second', 12, 70], ['Third', 30, 81, 'hot']], x: 'cost per task ($)', y: 'passed (%)', better: 'up-left' },
  validate(q, err) {
    for (const [k, way] of [['x', 'across'], ['y', 'up']]) { const m = badText(q[k], 44); if (m) err(k, `${m}. It names the axis that runs ${way}, with its unit`); }
    for (const k of ['log_x', 'log_y']) if (q[k] != null && typeof q[k] !== 'boolean') err(k, 'must be true or false');
    if (q.better != null && !Object.hasOwn(WAYS, q.better)) err('better', `must be one of: ${Object.keys(WAYS).join(', ')}`);
    if (!Array.isArray(q.scatter) || !q.scatter.length) return err('scatter', 'needs a list of [name, x, y] points, like [["Opus", 30, 81]]');
    if (q.scatter.length > 12) err('scatter', `has ${q.scatter.length} points; twelve is the most that can be named on one picture. Drop some or split it into shots`);
    const X = [], Y = []; let hot = 0;
    q.scatter.forEach((p, i) => {
      const at = `scatter[${i}]`; if (!Array.isArray(p) || p.length < 3 || p.length > 4) return err(at, 'must look like ["name", 30, 81] or ["name", 30, 81, "hot"]');
      const m = badText(p[0], 28), a = badNumber(p[1], q.log_x === true), b = badNumber(p[2], q.log_y === true); if (m) err(at, `the name ${m}`); if (a) err(at, `x ${a}`); else X.push(p[1]); if (b) err(at, `y ${b}`); else Y.push(p[2]);
      if (p.length > 3) { if (p[3] !== 'hot') err(at, 'the fourth item can only be "hot"'); else if (++hot === 2) err(at, 'only one point can be "hot"; the accent is for the one thing to notice'); }
    });
    if (X.length) { const m = badRange(X); if (m) err('x', m); } if (Y.length) { const m = badRange(Y); if (m) err('y', m); }
  },
  steps: q => { const gap = Math.min(.6, 4.5 / q.scatter.length); return q.scatter.map((p, i) => ({ name: p[0], at: 1.1 + i * gap, for: 1.1 })); },
  draw(t, B, q, P) {
    const b = board(B, P, ease(t / q.seconds)), R = q.scatter, s = P.min * 1.15, r = P.min * .36, way = q.better && WAYS[q.better], hint = way ? B.measure('better', s) + s * 1.7 : 0;
    const A = axes(B, P, b, t, { x: { values: R.map(p => p[1]), log: q.log_x, name: q.x }, y: { values: R.map(p => p[2]), log: q.log_y, name: q.y }, right: P.min * 1.5, corner: hint && hint + s });
    if (way) { // the word and its arrow stay out of the plot, where they could hide a point
      const show = clamp((t - .8) / .8), z = b.H - P.min * 1.12 * .8, l = s * .5 / Math.hypot(...way), c = [b.W - s * .6, z + s * .28], a = [c[0] - way[0] * l, c[1] - way[1] * l], e = [c[0] + way[0] * l, c[1] + way[1] * l], k = Math.atan2(way[1], way[0]);
      b.text('better', b.W - s * 1.5, z, { size: s, align: 'right', e: .95, w: 1, show }); b.line(...a, ...e, .3 * show, 1.5 * show, 1.1); for (const o of [-2.5, 2.5]) b.line(...e, e[0] + Math.cos(k + o) * s * .3, e[1] + Math.sin(k + o) * s * .3, 1.5 * show, .8 * show, 1.1);
    }
    const pts = R.map(p => [A.x(p[1]), A.z(p[2])]), L = R.map(p => wrapEven(B, p[0], s, (b.W - A.left) * .4)), pitch = s * 1.36, spots = placeLabels(pts, L.map(l => [Math.max(...l.map(w => B.measure(w, s))), s * .92 + (l.length - 1) * pitch]), [A.left + r, A.low + r, b.W, A.top + s * .4], r);
    R.forEach((p, i) => {
      const u = t - q.at[i], f = ease(u / .7), ch = p[3] === 'hot' ? 1 : 0, [x, z] = pts[i], { box, lead } = spots[i]; if (u <= 0) return;
      // a ring closes in on the point, then a pin runs back from it into the picture
      const size = r * (1 + 2.5 * (1 - f)), heat = Math.exp(-u * 2.2);
      for (const y of [0, 24, 48, 72]) for (let k = 0; k < 24; k++) { const a = k * TAU / 24, c = a + TAU / 24, e = (y ? .3 * f * Math.exp(-y / 34) : .9 + 3 * heat) * (ch ? 1.5 : 1); b.line(x + Math.cos(a) * size, z + Math.sin(a) * size, x + Math.cos(c) * size, z + Math.sin(c) * size, e, e, y ? .7 : 1.2, ch, y); }
      b.line(x, z, x, z, .7 * f, .02, .8, ch, 0, 110); b.dot(x, z, (ch ? 4 : 2.8) * f + 10 * heat * f, 3.2, ch);
      const show = clamp((u - .35) / .7); if (show <= 0) return;
      if (lead) { const [a, c] = lead, d = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.min(1, r * 1.3 / d), g = Math.max(k, 1 - r * .4 / d); b.line(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[0] + (c[0] - a[0]) * g, a[1] + (c[1] - a[1]) * g, .5 * show, .35 * show, .85, ch); }
      // words lean towards their point, so two-line names stay tied to it
      const mid = (box[0] + box[2]) / 2, align = Math.abs(mid - x) < (box[2] - box[0]) * .3 ? 'center' : mid > x ? 'left' : 'right';
      L[i].forEach((l, k) => b.text(l, align === 'center' ? mid : align === 'left' ? box[0] : box[2], box[3] - s * .74 - k * pitch, { size: s, align, e: ch ? 1.6 : 1.1, w: 1.2, ch, show }));
    });
  },
};
