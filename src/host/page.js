// Read a scene file from disk and turn it into one self-contained page.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { PARTS, SceneError, compile, sized, voicePaths } from '../scene.js';

export const ROOT = resolve(import.meta.dir, '../..');
export const FONT = JSON.parse(readFileSync(join(ROOT, 'assets/fonts.json'), 'utf8'));

const parse = (path, what) => {
  let txt; try { if (!statSync(path).isFile()) throw 0; txt = readFileSync(path, 'utf8'); } catch { throw new SceneError([`cannot read ${what} ${path}`]); }
  try { return JSON.parse(txt); } catch (e) { throw new SceneError([`${path} is not valid JSON: ${e.message}`]); }
};

// a problem carries the list of files that were read, so a preview knows what to watch until it is fixed
export function load(file) { const watch = [resolve(file)]; try { return read(file, watch); } catch (e) { e.watch = watch; throw e; } }

function read(file, watch) {
  const raw = parse(file, 'the scene file'), home = dirname(resolve(file)), folder = new Map(), near = (p, s) => resolve(folder.get(s) || home, p), voices = {};
  // a shot may be the name of another scene file. Its own files are looked up beside it, and its own voice keeps its own clock
  if (raw && Array.isArray(raw.shots)) raw.shots = raw.shots.map((s, i) => {
    if (typeof s !== 'string') return s; const p = near(s); watch.push(p); const d = parse(p, `shot ${i + 1}:`);
    if (!d || typeof d !== 'object' || Array.isArray(d) || d.shots) throw new SceneError([`shot ${i + 1}: ${s} ${d?.shots ? 'holds several shots itself; name them one by one' : 'must hold one scene'}`]);
    folder.set(d, dirname(p)); if (typeof d.voice === 'string') { d.voice = near(d.voice, d); d.voice_start ??= 0; } return d;
  });
  for (const v of voicePaths(raw)) {
    const p = near(v); watch.push(p); const d = parse(p, 'the voice file');
    if (!Array.isArray(d) || !d.length || d.some(l => typeof l?.text !== 'string' || !Number.isFinite(l.start_s) || !Number.isFinite(l.end_s))) throw new SceneError([`${v}: must be a list of lines with "text", "start_s" and "end_s"`]);
    voices[v] = d;
  }
  // parts that read files (a drawing, a dataset) say how; the result travels inside the scene
  const shots = raw && Array.isArray(raw.shots) ? raw.shots : [raw], data = {};
  for (const s of shots) for (const k of Object.keys(s && typeof s === 'object' ? s : {})) if (Object.hasOwn(PARTS, k) && PARTS[k].load) {
    const got = PARTS[k].load(s, { read: p => { const f = near(p, s); watch.push(f); if (!existsSync(f)) throw new SceneError([`${k}: cannot find ${p}`]); if (!statSync(f).isFile()) throw new SceneError([`${k}: ${p} is not a file`]); return readFileSync(f); }, asset: p => readFileSync(join(ROOT, 'assets', p)), fail: m => { throw new SceneError([m]); } });
    for (const [n, v] of Object.entries(got)) { if (n in data && JSON.stringify(data[n]) !== JSON.stringify(v)) throw new SceneError([`${k}: two shots use different files with the same name, ${s[k]}. Rename one`]); data[n] = v; }
  }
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
  const text = JSON.stringify(scene); // parts may change the case of a word
  const used = new Set(' 0123456789.,:;%$+-−=≈×÷/()<>#°…·?≤≥' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' + text + text.toUpperCase() + text.toLowerCase() + (JSON.stringify(data ?? '').match(/[^\x00-\x7f]/g) || []).join('')); return Object.fromEntries(Object.entries(font).filter(([c]) => used.has(c)));
}

export async function html({ scene, data }, format, { size, ...extra } = {}) {
  const F = sized(format, size), first = scene.shots[0], title = first.title || 'slate-beam', alt = scene.shots.map(s => [s.title, s.sub].filter(Boolean).join(': ')).filter(Boolean).join('. ') || 'Animated diagram';
  const state = JSON.stringify({ font: extra.live ? FONT : subset(FONT, scene, data), scene, data, w: F.w, h: F.h, clean: !!F.clean, ...extra }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const js = await bundle(), parts = { __TITLE__: esc(title), __ALT__: esc(alt), __STATE__: state, __CODE__: js };
  return readFileSync(join(ROOT, 'web/page.html'), 'utf8').replace(/__(TITLE|ALT|STATE|CODE)__/g, m => parts[m]);
}
