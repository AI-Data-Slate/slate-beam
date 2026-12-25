// Everything about a picture that needs no graphics card: camera, strokes and lettering.
// Beam (GPU) and Recorder (tests, checks) both extend this, so what is checked is what is drawn.
import { M4, V3, clamp, lerp } from './math.js';

export class Stage {
  constructor(W = 1920, H = 1080) { this.cap = 1 << 14; this.data = new Float32Array(this.cap * 10); this.n = 0; this.W = W; this.H = H; this.font = {}; }
  // Keep decoded data and GPU buffers until their source changes. Nothing that depends on the time belongs in here.
  once(name, source, make) { this.kept = this.kept || new Map(); const k = this.kept.get(name); if (k && k.source === source) return k.value; const value = make(source); this.kept.set(name, { source, value }); return value; }
  // the page is always 1080 units tall; its width follows the picture's shape
  get pageW() { return 1080 * this.W / this.H; }
  get portrait() { return this.W < this.H; }
  camera(c) { // eye, at, fov (deg), focus, aperture, fog, fogStart
    this.cam = Object.assign({ fov: 32, aperture: 0, fog: 0, fogStart: 0, maxBlur: 26, near: .05, far: 80, up: [0, 0, 1] }, c);
    const k = this.cam; k.V = M4.look(k.eye, k.at, k.up); k.P = M4.persp(k.fov * Math.PI / 180, this.W / this.H, k.near, k.far);
    if (k.shift) { k.P[8] = k.shift[0]; k.P[9] = k.shift[1]; }
    if (k.focus == null) k.focus = V3.len(V3.sub(k.eye, k.at));
  }
  overlay() { // 1920x1080 page units, y down, always in focus
    const a = this.W / this.H, w = 1080 * a;
    this.cam = { V: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -1, 1]), P: new Float32Array([2 / w, 0, 0, 0, 0, -2 / 1080, 0, 0, 0, 0, 0, 0, -1, 1, 0, 1]), focus: 1, aperture: 0, fog: 0, fogStart: 0, maxBlur: 0, flat: true };
  }
  project(p) { const { V, P } = this.cam, v = [0, 1, 2, 3].map(r => V[r] * p[0] + V[4 + r] * p[1] + V[8 + r] * p[2] + V[12 + r]), c = [0, 1, 3].map(r => P[r] * v[0] + P[4 + r] * v[1] + P[8 + r] * v[2] + P[12 + r] * v[3]); return [(c[0] / c[2] * .5 + .5) * 1080 * this.W / this.H, (.5 - c[1] / c[2] * .5) * 1080, -v[2]]; }
  // ---- strokes: a b energy-at-a energy-at-b width channel (0 green, 1 amber, +2 dot)
  seg(ax, ay, az, bx, by, bz, e0, e1, w = 1, ch = 0) {
    if (this.n >= this.cap) { this.cap *= 2; const d = new Float32Array(this.cap * 10); d.set(this.data); this.data = d; }
    const d = this.data, i = this.n++ * 10; d[i] = ax; d[i + 1] = ay; d[i + 2] = az; d[i + 3] = bx; d[i + 4] = by; d[i + 5] = bz; d[i + 6] = e0; d[i + 7] = e1; d[i + 8] = w; d[i + 9] = ch;
  }
  dot(p, e, w = 2.2, ch = 0) { this.seg(p[0], p[1], p[2], p[0], p[1], p[2], e, e, w, 2 + ch); }
  poly(pts, e, w = 1, ch = 0, closed = false) { const f = typeof e === 'function', n = pts.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; this.seg(a[0], a[1], a[2] || 0, b[0], b[1], b[2] || 0, f ? e(i / (n - 1)) : e, f ? e((i + 1) / (n - 1)) : e, w, ch); } }
  // ---- lettering: single-stroke, so the beam really writes it. ^..^ raises, _.._ lowers
  measure(str, size, track = 0) { let w = 0, k = 1; for (const c of str) { if (c === '^' || c === '_') { k = k === 1 ? .62 : 1; continue; } const g = this.font[c] || this.font[' ']; w += (g.w + track) * size * k; } return w; }
  trouble() {} // a part says here what it could not lay out well; Recorder keeps it for `beam check`
  noteText() {} // Recorder overrides this to log where words land
  text(str, o) { // o: at, size, right, up, e, w, align, track, show(0..1), ch
    const { at, size } = o, X = o.right || [1, 0, 0], Y = o.up || [0, -1, 0], tr = o.track || 0, e = o.e == null ? 1 : o.e, w = o.w || .85, ch = o.ch || 0, show = o.show == null ? 1 : o.show;
    if (this.mute) return this.measure(str, size, tr) * (o.align === 'center' ? .5 : o.align === 'right' ? 0 : 1); // a picture without its words: nothing is written, everything else stays put
    this.noteText(str, o);
    let x = o.align === 'center' ? -this.measure(str, size, tr) / 2 : o.align === 'right' ? -this.measure(str, size, tr) : 0, mode = 0; const chars = [...str].filter(c => c !== '^' && c !== '_').length; let i = 0;
    for (const c of str) {
      if (c === '^') { mode = mode === 1 ? 0 : 1; continue; } if (c === '_') { mode = mode === 2 ? 0 : 2; continue; }
      const g = this.font[c] || this.font[' '], k = mode ? .62 : 1, dy = mode === 1 ? .38 : mode === 2 ? -.18 : 0, f = clamp(show * (chars + 1.5) - i); i++;
      if (f > 0) { let tot = 0; for (const p of g.p) tot += p.length - 1; let left = f * tot; for (const p of g.p) for (let j = 0; j < p.length - 1 && left > 0; j++, left--) { const q = Math.min(1, left), a = p[j], b = [lerp(a[0], p[j + 1][0], q), lerp(a[1], p[j + 1][1], q)], hot = 1 + 2.2 * (1 - f) * (f < 1 ? 1 : 0);
        const ax = x + a[0] * size * k, ay = (a[1] * k + dy) * size, bx = x + b[0] * size * k, by = (b[1] * k + dy) * size;
        this.seg(at[0] + X[0] * ax + Y[0] * ay, at[1] + X[1] * ax + Y[1] * ay, (at[2] || 0) + X[2] * ax + Y[2] * ay, at[0] + X[0] * bx + Y[0] * by, at[1] + X[1] * bx + Y[1] * by, (at[2] || 0) + X[2] * bx + Y[2] * by, e * hot, e * hot, w, ch); } }
      x += (g.w + tr) * size * k;
    }
    return x;
  }
}
