// A Stage with no graphics card. It logs what would be drawn, so layout and motion can be checked anywhere.
import { Stage } from './stage.js';

export class Recorder extends Stage {
  constructor(W = 1920, H = 1080, { keep = false } = {}) { super(W, H); this.keep = keep; this.reset(); }
  reset() { this.n = 0; this.texts = []; this.passes = []; this.energy = 0; this.bad = 0; this.stat = { seg: 0, dots: 0 }; }
  begin(look = {}) { this.reset(); this.look = look; }
  end() { this.flush(); }

  flush(o = {}) {
    const d = this.data, sum = new Float64Array(10);
    for (let i = 0; i < this.n; i++) {
      const k = i * 10;
      for (let j = 0; j < 10; j++) { const v = d[k + j]; if (!Number.isFinite(v)) this.bad++; sum[j] += v; }
      const a = this.project([d[k], d[k + 1], d[k + 2]]), b = this.project([d[k + 3], d[k + 4], d[k + 5]]);
      if (a[2] > 0 && b[2] > 0) this.energy += (d[k + 6] + d[k + 7]) / 2 * d[k + 8] * Math.min(4000, Math.hypot(a[0] - b[0], a[1] - b[1]) + 1);
    }
    if (this.n) this.passes.push({ n: this.n, sum: [...sum], hide: !!o.hide, data: this.keep ? this.data.slice(0, this.n * 10) : null });
    this.stat.seg += this.n; this.n = 0;
  }

  // where a run of lettering lands, in page units (1080 tall), and how big it reads there
  noteText(str, o) {
    const show = o.show == null ? 1 : o.show; if (show <= 0 || !str.trim()) return;
    const X = o.right || [1, 0, 0], Y = o.up || [0, -1, 0], w = this.measure(str, o.size, o.track || 0) - (o.track || 0) * o.size, x0 = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0;
    const at = (u, v) => this.project([0, 1, 2].map(i => (o.at[i] || 0) + X[i] * u + Y[i] * v)), c = [at(x0, -.18 * o.size), at(x0 + w, -.18 * o.size), at(x0, .74 * o.size), at(x0 + w, .74 * o.size)];
    const p = at(x0 + w / 2, 0), q = at(x0 + w / 2, o.size), xs = c.map(v => v[0]), ys = c.map(v => v[1]);
    this.texts.push({ str, size: Math.hypot(p[0] - q[0], p[1] - q[1]), show, flat: !!this.cam.flat, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }

  // solids and point sheets only matter to the GPU
  buf(d) { return { length: d.length }; }
  mesh(pos, idx) { return { count: idx.length }; }
  free() {} occlude() {} fill() {} dim() {}
  sheet(b, off, count) { this.stat.dots += count; }
}
