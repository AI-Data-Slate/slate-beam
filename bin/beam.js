#!/usr/bin/env bun
import { existsSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { FORMATS, PARTS, SceneError, sized } from '../src/scene.js';
import { check } from '../src/check.js';
import { FONT, subset, html, load } from '../src/host/page.js';
import { preview } from '../src/host/preview.js';
import { plan, render } from '../src/host/render.js';
import { gallery } from '../src/host/gallery.js';
import { soundtrack, wav } from '../src/sound.js';

const pad = (rows, gap = 3) => { const w = Math.max(...rows.map(r => r[0].length)); return rows.map(([a, b]) => `  ${a.padEnd(w + gap)}${b}`).join('\n'); };
const HELP = `beam: phosphor diagrams from small text files

${pad([['beam parts', 'list what you can draw'], ['beam new <part> [file]', 'write a starter file'], ['beam check <file>... [--for <format>,...]', 'find mistakes and layout problems, without drawing; --words also lists every word on screen'], ['beam preview <file> [--for <format>]', 'watch it live in your browser; updates when you save'], ['beam render <file> --for <format>', 'save a clip, a still or a web page'], ['beam sound <file>', 'save only its soundtrack, as a WAV file'], ['beam gallery <file>... --out <folder>', 'a page that plays many scenes, to pick from']])}

Formats:
${pad(Object.entries(FORMATS).map(([k, f]) => [k, `${f.about} (${f.w}x${f.h})`]))}

Render options:
${pad([['--out <path>', 'where to save'], ['--at <seconds>', 'which moment a still shows'], ['--scale <n>', '2 gives a 4K episode clip'], ['--size <w>x<h>', 'an exact size, to fit a screen inside a set'], ['--sound', 'add a quiet soundtrack made from the scene'], ['--no-words', 'the picture alone, for a thumbnail or a poster'], ['--dry-run', 'show what would be made, and stop'], ['--force', 'render even if the check finds problems']])}
`;

const die = (msg, code) => { console.error(msg); process.exit(code); };
let args; try { args = parseArgs({ allowPositionals: true, options: { for: { type: 'string', multiple: true }, out: { type: 'string' }, at: { type: 'string' }, scale: { type: 'string' }, size: { type: 'string' }, sound: { type: 'boolean' }, 'no-words': { type: 'boolean' }, words: { type: 'boolean' }, port: { type: 'string' }, 'dry-run': { type: 'boolean' }, force: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } }); } catch (e) { die(e.message + '\nRun "beam --help" for the commands.', 2); }
const { values: o, positionals: [cmd, ...rest] } = args, num = (k, lo, hi) => { if (o[k] == null) return undefined; const v = Number(o[k]); if (!Number.isFinite(v) || v < lo || v > hi) die(`--${k} must be a number from ${lo} to ${hi}`, 2); return v; };
const formats = d => { const l = [...new Set((o.for || [d]).flatMap(f => f.split(',')).map(f => f.trim()))]; for (const f of l) if (!Object.hasOwn(FORMATS, f)) die(`unknown format "${f}". Use one of: ${Object.keys(FORMATS).join(', ')}`, 2); return l; };
const format = d => { const l = formats(d); if (l.length > 1) die(`"beam ${cmd}" takes one format at a time; only "beam check" takes several`, 2); return l[0]; };
const need = many => { if (!rest[0]) die(`which file? For example: beam ${cmd} my-scene.json`, 2); if (!many && rest.length > 1) die(`"beam ${cmd}" takes one file at a time`, 2); return rest[0]; };
const times = scene => scene.shots.map((s, i) => `  ${scene.shots.length > 1 ? `shot ${i + 1}, ${s.start.toFixed(1)} to ${(s.start + s.seconds).toFixed(1)} s. Steps, counted from the start of the shot` : `${s.seconds.toFixed(1)} s long. Steps`}: ${s.steps.map((n, k) => `${n.replace(/[\^_]/g, '')} ${s.at[k].toFixed(1)}-${s.ends[k].toFixed(1)}`).join(', ')}`).join('\n');
const unsaid = (scene, f) => (FORMATS[f].clean ? [...new Set(scene.shots.map(s => s.source).filter(Boolean))].map(s => `  this format has no source line, so show this elsewhere: ${s}`) : []);
const report = (file, r) => { console.log(`${file} (${r.format}): ${r.problems.length ? r.problems.length + ' to fix' : 'ok'}`); for (const p of r.problems) console.log('  - ' + p); for (const h of r.hurried) console.log('  hurry: ' + h); return r.problems.length; };

try {
  if (o.help || !cmd || cmd === 'help') console.log(HELP);
  else if (cmd === 'parts') console.log(pad(Object.entries(PARTS).map(([k, p]) => [k, p.about])));
  else if (cmd === 'new') {
    const k = rest[0]; if (!Object.hasOwn(PARTS, k ?? '')) die(`${k ? `no part called "${k}"` : 'which part?'} Choose one of: ${Object.keys(PARTS).join(', ')}`, 2);
    const file = rest[1] || `${k}.json`; if (existsSync(file)) die(`${file} already exists; choose another name`, 2);
    writeFileSync(file, JSON.stringify(PARTS[k].starter, null, 2) + '\n'); console.log(`wrote ${file}\nnext: beam preview ${file}`);
  } else if (cmd === 'check') {
    need(true); const F = formats('episode'); F.forEach(f => sized(f, o.size)); let bad = 0;
    for (const file of rest) try { const l = load(file); for (const f of F) { const r = check(l.scene, f, { font: subset(FONT, l.scene, l.data), data: l.data, size: o.size }); bad += report(file, r); if (o.words) console.log('  words: ' + r.words.join('  /  ')); for (const s of unsaid(l.scene, f)) console.log(s); } if (rest.length === 1) console.log(times(l.scene)); } catch (e) { if (!(e instanceof SceneError)) throw e; bad++; console.log(`${file}: cannot be drawn`); for (const p of e.problems) console.log('  - ' + p); }
    process.exitCode = bad ? 1 : 0;
  } else if (cmd === 'preview') {
    const p = preview(need(), { format: format('episode'), size: sized(format('episode'), o.size) && o.size, port: num('port', 0, 65535) ?? 4173 }), s = p.state(); console.log(`${p.url}\nopen that in your browser; press Ctrl-C to stop`); if (s.error || s.warn) console.log(s.error || s.warn);
  } else if (cmd === 'render') {
    const file = need(), f = format('episode'), at = num('at', 0, 1e4), scale = num('scale', .1, 4), size = o.size, mute = !!o['no-words'], l = load(file), n = report(file, check(l.scene, f, { font: subset(FONT, l.scene, l.data), data: l.data, size, mute }));
    if (o.sound && !FORMATS[f].fps) die(`--sound needs a clip, and "${f}" is not one`, 2);
    if (n && !o.force) die('not rendered. Fix the problems above, or add --force', 1);
    const out = o.out || basename(file).replace(/\.json$/, '') + `.${f}.${f === 'web' ? 'html' : FORMATS[f].fps ? 'mp4' : 'png'}`;
    if (o['dry-run']) console.log(JSON.stringify(f === 'web' ? { format: f, out } : plan(l.scene, f, { out, at, scale, size }), null, 2));
    else if (f === 'web') { writeFileSync(out, await html(l, f, { size })); console.log(`wrote ${out}`); }
    else { const r = await render(l, f, { out, at, scale, size, sound: o.sound, mute }); console.log(`wrote ${r.out} (${r.w}x${r.h}, ${r.frames} frame${r.frames > 1 ? 's' : ''}, ${r.clip ? `${(r.frames / r.fps).toFixed(1)} s long, ` : ''}made in ${r.seconds.toFixed(1)} s)`); for (const s of unsaid(l.scene, f)) console.log(s); }
  } else if (cmd === 'sound') {
    const file = need(), l = load(file), out = o.out || basename(file).replace(/\.json$/, '') + '.wav'; writeFileSync(out, wav(soundtrack(l.scene, { font: FONT, data: l.data }))); console.log(`wrote ${out} (${l.scene.seconds} s)`);
  } else if (cmd === 'gallery') {
    need(true); const out = o.out || 'gallery', made = await gallery(rest, out); console.log(`wrote ${out}/index.html (${made.length} scenes)`);
  } else die(`unknown command "${cmd}". Run "beam --help" for the commands.`, 2);
} catch (e) { if (e instanceof SceneError) { console.error('This scene cannot be drawn:'); for (const p of e.problems) console.error('  - ' + p); process.exit(2); } console.error(e.message); process.exit(1); }
