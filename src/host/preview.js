// Live preview on this computer only: open the page, save the file, the picture updates in place.
import { existsSync, watch as watchFile } from 'node:fs';
import { basename, dirname } from 'node:path';
import { SceneError, sized } from '../scene.js';
import { check } from '../check.js';
import { FONT, html, load } from './page.js';

export function preview(file, { format = 'episode', size, port = 4173, log = console.log } = {}) {
  let cur = null, state = {}, watchers = []; const clients = new Set(), enc = new TextEncoder();
  const read = () => {
    try {
      cur = load(file); const { problems } = check(cur.scene, format, { font: FONT, data: cur.data, fps: 4, size });
      state = { scene: cur.scene, data: cur.data, warn: problems.join('\n') }; rewatch(cur.watch);
    } catch (e) { state = { error: e instanceof SceneError ? e.message : String(e.stack || e) }; rewatch([file, ...(e.watch || [])]); } // also watch the file that is broken, so fixing it is noticed
    return state;
  };
  const push = () => { const s = read(); log(s.error ? `problem:\n${s.error}` : s.warn ? `updated, with warnings:\n${s.warn}` : 'updated'); const b = enc.encode(`data: ${JSON.stringify(s)}\n\n`); for (const c of clients) try { c.enqueue(b); } catch { clients.delete(c); } };
  // editors often save by replacing the file, so watch the folder and filter by name
  let timer; const rewatch = files => { watchers.forEach(w => w.close()); const by = {}; for (const f of files) (by[dirname(f) || '.'] = by[dirname(f) || '.'] || new Set()).add(basename(f)); watchers = Object.entries(by).filter(([d]) => existsSync(d)).map(([d, names]) => watchFile(d, (_, n) => { if (!n || names.has(n)) { clearTimeout(timer); timer = setTimeout(push, 60); } })); };
  read();
  const text = (s, status = 200, type = 'text/plain') => new Response(s, { status, headers: { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' } });
  const server = Bun.serve({
    port, hostname: '127.0.0.1', idleTimeout: 0,
    async fetch(req) {
      const u = new URL(req.url); if (!['127.0.0.1', 'localhost'].includes(u.hostname)) return text('not here', 403); // a web page elsewhere must not read this
      if (u.pathname === '/events') { let c; return new Response(new ReadableStream({ start(k) { c = k; clients.add(k); k.enqueue(enc.encode(`data: ${JSON.stringify(state.error ? state : { warn: state.warn })}\n\n`)); }, cancel() { clients.delete(c); } }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } }); }
      if (u.pathname !== '/') return text('not found', 404);
      if (!cur) return text(state.error + '\n\nFix the file, then reload this page.', 422);
      return text(await html(cur, format, { live: true, size }), 200, 'text/html');
    },
  });
  return { url: `http://127.0.0.1:${server.port}/`, state: () => state, stop: () => { clearTimeout(timer); watchers.forEach(w => w.close()); for (const c of clients) try { c.close(); } catch {} server.stop(true); }, size: sized(format, size) };
}
