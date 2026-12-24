// Re-record the approved showpieces. Only run this after someone has looked at the new picture and approved it.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawFrame } from '../src/scene.js';
import { FONT, ROOT, load } from '../src/host/page.js';
import { GpuLog, MOMENTS, SHOWPIECES, approved, moment } from './gpu_log.js';

const out = {};
for (const name of SHOWPIECES) { const l = approved(name, load(join(ROOT, 'examples', name + '.json'))), R = new GpuLog(); R.font = FONT; out[name] = MOMENTS.map(k => moment(R, l.scene, +(l.scene.seconds * k).toFixed(3), l.data, drawFrame)); }
writeFileSync(join(ROOT, 'test/golden_showpieces.json'), JSON.stringify(out) + '\n');
