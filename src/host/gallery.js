// Build a folder of live pages, one per scene, with an index to pick from. One picture plays at a time.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { html, load } from './page.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export async function gallery(files, dir) {
  mkdirSync(dir, { recursive: true }); const items = [], used = new Set(['index']); // index.html is the list itself
  for (const f of files) {
    const l = load(f), id = basename(f).replace(/\.json$/, '').replace(/[^\w-]+/g, '-'), parts = [...new Set(l.scene.shots.map(s => s.key))];
    if (used.has(id)) throw new Error(id === 'index' ? `${f}: a scene cannot be called index, which is the list itself; rename it` : `two scenes are called ${id}; rename one`); used.add(id);
    writeFileSync(join(dir, id + '.html'), await html(l, 'web')); items.push({ id, title: l.scene.shots.length > 1 ? `${id} (${l.scene.shots.length} shots)` : l.scene.shots[0].title || id, parts, seconds: l.scene.seconds });
  }
  const row = (x, i) => `<li><a href="${x.id}.html" target="view"${i ? '' : ' aria-current="true"'}><strong>${esc(x.title)}</strong><span>${esc(x.parts.join(', '))} · ${Math.round(x.seconds)} s</span></a></li>`;
  writeFileSync(join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>slate-beam gallery</title>
<style>
  * { box-sizing: border-box; } html, body { margin: 0; height: 100%; background: #000; color: #b9f5cb; font: 16px/1.4 ui-monospace, Menlo, Consolas, monospace; }
  body { display: grid; grid-template-columns: minmax(230px, 320px) minmax(0, 1fr); } nav { overflow: auto; padding: 20px 12px; } h1 { font-size: 18px; margin: 0 10px 14px; }
  ul { list-style: none; margin: 0; padding: 0; } a { display: block; padding: 10px; color: inherit; text-decoration: none; border-radius: 4px; } a span { display: block; color: #7fbf95; font-size: 14px; }
  a:hover { background: #06180d; } a[aria-current] { background: #0b2a17; } a:focus-visible { outline: 2px solid #54e88c; outline-offset: -2px; } iframe { width: 100%; height: 100%; border: 0; }
  @media (max-width: 760px) { body { grid-template-columns: 1fr; grid-template-rows: 62vw minmax(0, 1fr); } iframe { order: -1; } }
</style></head><body>
<nav aria-label="Scenes"><h1>slate-beam gallery</h1><ul>${items.map(row).join('')}</ul></nav>
<iframe name="view" title="The selected picture, playing live" src="${items[0]?.id}.html"></iframe>
<script>const A = [...document.querySelectorAll('nav a')]; A.forEach(a => a.addEventListener('click', () => A.forEach(b => b === a ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))));</script>
</body></html>
`);
  return items;
}
