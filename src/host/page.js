// Read a scene file from disk and turn it into one self-contained page.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { PARTS, SceneError, compile, sized, voicePaths } from '../scene.js';

export const ROOT = resolve(import.meta.dir, '../..');
export const FONT = JSON.parse(readFileSync(join(ROOT, 'assets/fonts.json'), 'utf8'));

const parse = (path, what) => {
  let txt; try { txt = readFileSync(path, 'utf8'); } catch { throw new SceneError([`cannot read ${what} ${path}`]); }
  try { return JSON.parse(txt); } catch (e) { throw new SceneError([`${path} is not valid JSON: ${e.message}`]); }
};

export function load(file) {
  const raw = parse(file, 'the scene file'), near = p => resolve(dirname(resolve(file)), p), voices = {}, watch = [resolve(file)];
  for (const v of voicePaths(raw)) {
    const p = near(v), d = parse(p, 'the voice file'); watch.push(p);
    if (!Array.isArray(d) || !d.length || d.some(l => typeof l.text !== 'string' || !Number.isFinite(l.start_s) || !Number.isFinite(l.end_s))) throw new SceneError([`${v}: must be a list of lines with "text", "start_s" and "end_s"`]);
    voices[v] = d;
  }
  // parts that read files (a drawing, a dataset) say how; the result travels inside the scene
  const shots = raw && Array.isArray(raw.shots) ? raw.shots : [raw], data = {};
  for (const s of shots) for (const k of Object.keys(s && typeof s === 'object' ? s : {})) if (PARTS[k]?.load) Object.assign(data, PARTS[k].load(s, { read: p => { const f = near(p); watch.push(f); if (!existsSync(f)) throw new SceneError([`${k}: cannot find ${p}`]); return readFileSync(f); }, asset: p => readFileSync(join(ROOT, 'assets', p)), fail: m => { throw new SceneError([m]); } }));
  return { scene: compile(raw, voices), data, watch };
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let code;
export async function bundle() {
  if (code) return code;
  const r = await Bun.build({ entrypoints: [join(ROOT, 'web/page.js')], target: 'browser', minify: true });
  if (!r.success) throw new Error(r.logs.join('\n'));
  return code = (await r.outputs[0].text()).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

// only the letters this scene and its files can write; numbers and signs are always kept because parts format their own
export function subset(font, scene, data) {
  const used = new Set(' 0123456789.,:;%$+-−=×/()<>#°…·' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' + JSON.stringify(scene) + (JSON.stringify(data ?? '').match(/[^\x00-\x7f]/g) || []).join('')); return Object.fromEntries(Object.entries(font).filter(([c]) => used.has(c)));
}

export async function html({ scene, data }, format, { size, ...extra } = {}) {
  const F = sized(format, size), first = scene.shots[0], title = first.title || 'slate-beam', alt = scene.shots.map(s => [s.title, s.sub].filter(Boolean).join(': ')).filter(Boolean).join('. ') || 'Animated diagram';
  const state = JSON.stringify({ font: extra.live ? FONT : subset(FONT, scene, data), scene, data, w: F.w, h: F.h, clean: !!F.clean, ...extra }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const js = await bundle(), parts = { __TITLE__: esc(title), __ALT__: esc(alt), __STATE__: state, __CODE__: js };
  return readFileSync(join(ROOT, 'web/page.html'), 'utf8').replace(/__(TITLE|ALT|STATE|CODE)__/g, m => parts[m]);
}
