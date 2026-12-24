// Re-record approved strokes. Only run this after someone has looked at the new picture and approved it.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Recorder } from '../src/engine/recorder.js';
import { drawFrame } from '../src/scene.js';
import { FONT, ROOT, load } from '../src/host/page.js';

const out = {};
for (const name of process.argv.slice(2)) {
  const l = load(join(ROOT, 'examples', name + '.json')), R = new Recorder(); R.font = FONT;
  out[name] = [.12, .3, .55, .8, .97].map(k => { const t = +(l.scene.seconds * k).toFixed(3); drawFrame(R, l.scene, t, { data: l.data }); return { t, n: R.passes.map(p => p.n), sum: R.passes.flatMap(p => p.sum.map(v => +v.toPrecision(9))) }; });
}
writeFileSync(join(ROOT, 'test/golden.json'), JSON.stringify(out) + '\n');
