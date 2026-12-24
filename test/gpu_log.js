// A Recorder that also logs the calls meant for the graphics card, with what was in their buffers.
import { Recorder } from '../src/engine/recorder.js';

const total = d => { let s = 0; for (const v of d) s += v; return s; };
export class GpuLog extends Recorder {
  reset() { super.reset(); this.calls = []; }
  log(name, ...a) { this.calls.push([name, ...a]); }
  camOf() { const { V, P, focus, aperture, fog, fogStart, maxBlur } = this.cam; return [...V, ...P, focus, aperture, fog, fogStart, maxBlur]; }
  flush(o = {}) { if (this.n) this.log('flush', this.camOf(), !!o.hide, o.bias || .02, o.ghost == null ? .1 : o.ghost, this.n); super.flush(o); }
  buf(d) { return { d, length: d.length, sum: total(d) }; }
  mesh(pos, idx, nrm) { return { pos, idx, nrm, count: idx.length, sum: [total(pos), total(idx), nrm ? total(nrm) : 0] }; }
  occlude(m) { this.log('occlude', this.camOf(), m); }
  fill(m, o = {}) { this.log('fill', this.camOf(), m, o.rim || .1, o.power || 3, o.flat || 0, o.bias || .02); }
  dim(x, y, w, h, a = .85, soft = 90) { this.log('dim', x, y, w, h, a, soft); }
  sheet(b, off, count, o) { super.sheet(b, off, count, o); this.log('sheet', this.camOf(), b, off, count, o.O, o.Du, o.Dv, o.cols, o.gain, o.wid || .7, o.rise || 0, o.pulse || [0, 1, 0, 0]); }
}

// the numbers of a call: arguments as they are, buffers and meshes as the sum of what they hold
const numbers = a => (typeof a === 'number' ? [a] : typeof a === 'boolean' ? [+a] : a?.sum != null ? [a.sum].flat() : a?.length != null ? [...a].flatMap(numbers) : []);

// what one moment draws, small enough to keep: strokes per pass, their sums, and every graphics call
export function moment(R, scene, t, data, draw) {
  draw(R, scene, t, { data }); const round = v => +v.toPrecision(9);
  return { t, n: R.passes.map(p => p.n), sum: R.passes.flatMap(p => p.sum.map(round)), calls: R.calls.map(([name, ...a]) => [name, ...a.flatMap(x => (x?.length === 37 ? [x.reduce((s, v) => s + v, 0)] : numbers(x))).map(round)]) };
}
// The rank picture was approved with these words. They were corrected later; the picture under them did not change.
const WORDS = { rank: { sub: 'and how flat the L-function lands on zero', source: 'computed with PARI' } };
export const approved = (name, l) => { Object.assign(l.scene.shots[0], WORDS[name]); return l; };
export const MOMENTS = [.12, .3, .55, .8, .97], SHOWPIECES = ['descent', 'transformer', 'curve', 'rank', 'legendre', 'fourier'];
