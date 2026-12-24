// Small vector, matrix and easing helpers.
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  look(e, c, u = [0, 0, 1]) {
    const z = V3.norm(V3.sub(e, c)), x = V3.norm(V3.cross(u, z)), y = V3.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]);
  },
};
export const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

// monotone cubic through measured points: it never invents a bump that was not measured
export function slopes(x, y) {
  const n = x.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = x[i + 1] - x[i]; d[i] = (y[i + 1] - y[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  return m;
}
export const cubic = (x, y, m, k, q) => { const h = x[k + 1] - x[k], t = (q - x[k]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * y[k + 1] + (t3 - t2) * h * m[k + 1]; };

// A continuous move (a flight, a training run) whose marks were shifted by beats: returns the time on the original
// clock, so that mark i, normally at from[i], is reached at to[i]. Speed changes smoothly in between.
export function warp(t, from, to, tail = 1) {
  if (from.every((v, i) => Math.abs(v - to[i]) < 1e-9)) return t;
  const x = [], y = [], put = (a, b) => { x.push(x.length ? Math.max(a, x[x.length - 1] + .05) : a); y.push(b); };
  if (from[0] > 0 && to[0] > 0) put(0, 0);
  from.forEach((v, i) => put(to[i], v)); put(to[to.length - 1] + tail, from[from.length - 1] + tail);
  const n = x.length; if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1] + t - x[n - 1];
  const m = slopes(x, y); m[n - 1] = 1; let k = 0; while (k < n - 2 && t > x[k + 1]) k++; return cubic(x, y, m, k, t);
}

export const TAU = Math.PI * 2;
export const orbit = (at, r, az, el) => [at[0] + r * Math.cos(el) * Math.cos(az), at[1] + r * Math.cos(el) * Math.sin(az), at[2] + r * Math.sin(el)];
