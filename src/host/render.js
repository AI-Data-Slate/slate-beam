// Draw a page in headless Chrome and save a clip or a still. No npm packages: DevTools over one WebSocket.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SceneError, sized } from '../scene.js';
import { soundtrack, wav } from '../sound.js';
import { FONT, html } from './page.js';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', WIN = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const findChrome = () => process.env.BEAM_CHROME || [MAC, WIN].find(existsSync) || ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(b => Bun.which(b)).find(Boolean);

// Windows over SSH has no desktop (no SESSIONNAME), and Direct3D drops its picture there; Vulkan outside the sandbox keeps it
export const chromeArgs = (profile, platform = process.platform, desktop = !!process.env.SESSIONNAME) => ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist',
  ...(platform === 'darwin' ? ['--use-angle=metal'] : platform === 'win32' ? (desktop ? [] : ['--use-angle=vulkan', '--disable-gpu-sandbox']) : ['--use-angle=gl-egl', '--ozone-platform=headless'])];

export const plan = (scene, format, { out, at, scale = 1, size } = {}) => {
  const F = sized(format, size), even = v => Math.round(v * scale / 2) * 2, w = even(F.w), h = even(F.h), clip = !!F.fps, mbps = Math.max(12, Math.round(w * h * (F.fps || 30) / 1.9e6));
  if (w * h > (clip ? 4096 * 2304 : 7680 * 4320) || Math.max(w, h) > 7680) throw new SceneError([`${w}x${h} is too big. The most is ${clip ? '4096x2304 for a clip' : '7680x4320 for a still'}; lower --scale or --size`]);
  if (clip && mbps * scene.seconds / 8 > 1800) throw new SceneError([`a ${scene.seconds} s clip at ${w}x${h} is too much to save in one go. Render it in parts of ${Math.floor(1800 * 8 / mbps)} s or less, or lower --scale`]);
  return { format, w, h, clip, hold: !!F.hold, fps: F.fps, frames: clip ? Math.round(scene.seconds * F.fps) : 1, at: clip ? null : at == null ? scene.seconds * .85 : Math.min(at, scene.seconds), codec: clip ? (w * h > 2100000 ? 'avc1.640034' : 'avc1.640033') : null, mbps, out };
};

// full: the encoder wrote full-range video (Windows' software encoder does). Every clip leaves here in video range, or clips from two machines cannot be joined
export const muxArgs = (raw, fps, out, sound, full) => ['-v', 'error', '-y', '-framerate', String(fps), '-i', raw, ...(sound ? ['-i', sound, '-map', '0:v', '-map', '1:a'] : []),
  ...(full ? ['-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '8', '-bf', '0', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'] : ['-c:v', 'copy']), ...(sound ? ['-c:a', 'aac', '-b:a', '192k'] : []), '-bsf:v', `setts=ts=N/(${fps}*TB)`, '-video_track_timescale', String(fps * 512), '-movflags', '+faststart', out];

// stopping a render half way must not leave Chrome running or folders behind
const undo = new Set(), quit = () => { for (const f of undo) try { f(); } catch {} process.exit(130); };
function whenStopped(f) { if (!undo.size) for (const s of ['SIGINT', 'SIGTERM']) process.on(s, quit); undo.add(f); return () => { undo.delete(f); if (!undo.size) for (const s of ['SIGINT', 'SIGTERM']) process.off(s, quit); }; }
const drop = dir => rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });

async function open(url) {
  const bin = findChrome(); if (!bin) throw new Error('Chrome was not found. Install it, or set BEAM_CHROME to its path');
  const profile = mkdtempSync(join(tmpdir(), 'beam-')), ch = spawn(bin, chromeArgs(profile), { stdio: ['ignore', 'ignore', 'pipe'] }), settled = whenStopped(() => { ch.kill('SIGKILL'); drop(profile); });
  const close = async () => { settled(); ch.removeAllListeners('exit'); ch.kill(); await Bun.sleep(300); try { drop(profile); } catch {} };
  try {
    const ws = await new Promise((ok, no) => { let s = ''; const timer = setTimeout(() => no(new Error('Chrome did not start within 20 s\n' + s.slice(-600))), 20000); ch.on('error', no); ch.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) { clearTimeout(timer); ok(m[0]); } }); ch.on('exit', c => no(new Error(`Chrome exited (${c})\n` + s.slice(-600)))); });
    const tab = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json/new?about:blank`, { method: 'PUT' })).json(), sock = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map(), errors = []; let id = 0;
    await new Promise((ok, no) => { sock.onopen = ok; sock.onerror = () => no(new Error('could not talk to Chrome')); });
    sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    sock.onclose = () => { for (const f of wait.values()) f({ result: { exceptionDetails: { text: 'Chrome closed during the render' } } }); wait.clear(); };
    const cdp = (method, params = {}) => new Promise(r => { wait.set(++id, r); sock.send(JSON.stringify({ id, method, params })); });
    const ev = async x => { const m = await cdp('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }), bad = m.result?.exceptionDetails; if (bad) throw new Error(bad.exception?.description || bad.text); return m.result?.result?.value; };
    await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Page.navigate', { url });
    for (let i = 0; ; i++) { if (await ev('typeof window.beam').catch(() => '') === 'object') break; if (errors.length) throw new Error(errors.join('\n')); if (i > 300) throw new Error('the page never became ready'); await Bun.sleep(100); }
    return { ev, close };
  } catch (e) { await close(); throw e; }
}

const run = (cmd, args) => new Promise((ok, no) => { const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('error', e => no(new Error(`${cmd}: ${e.message}`))); p.on('exit', c => c ? no(new Error(`${cmd} failed (${c})`)) : ok()); });

export async function render(loaded, format, opts) {
  const J = plan(loaded.scene, format, opts), out = resolve(J.out), t0 = performance.now(), awake = "if (beam.B.gl.isContextLost()) throw new Error('the graphics card dropped the picture; try a smaller size')";
  if (J.clip && !Bun.which('ffmpeg')) throw new Error('ffmpeg was not found; it is needed to save a clip');
  const dir = mkdtempSync(join(tmpdir(), 'beam-job-')), settled = whenStopped(() => drop(dir)); let page;
  try {
    const file = join(dir, 'page.html'); writeFileSync(file, await html(loaded, format, { size: opts.size, mute: opts.mute })); mkdirSync(dirname(out), { recursive: true });
    rmSync(out, { force: true }); // an old picture must never pass for the new one
    page = await open(pathToFileURL(file).href + `?headless=1&w=${J.w}&h=${J.h}`);
    if (!J.clip) { await page.ev(`beam.frame(${J.at}, true); ${awake}`); writeFileSync(out, Buffer.from((await page.ev('beam.png()')).split(',')[1], 'base64')); return { ...J, out, seconds: (performance.now() - t0) / 1000 }; }
    // encode on the GPU inside Chrome and post the stream here; handing frames over as PNG is 20 times slower
    let got; const body = new Promise(r => got = r), key = crypto.randomUUID(), srv = Bun.serve({ port: 0, hostname: '127.0.0.1', maxRequestBodySize: 2 ** 31, async fetch(q) { if (new URL(q.url).pathname !== '/' + key) return new Response('', { status: 404 }); got(new Uint8Array(await q.arrayBuffer())); return new Response('ok'); } });
    try {
      await page.ev(`(async () => { const parts = [], n = ${J.frames}, fps = ${J.fps}; let err = null; const enc = new VideoEncoder({ output: c => { const u = new Uint8Array(c.byteLength); c.copyTo(u); parts.push(u); }, error: e => err = e });
        const base = { codec: '${J.codec}', width: ${J.w}, height: ${J.h}, framerate: fps, bitrate: ${J.mbps}e6, avc: { format: 'annexb' }, latencyMode: 'quality' }; beam.frame(0, ${J.hold});
        // "supported" is only a promise (Windows over SSH breaks it), so each encoder has to save one real frame first
        const works = async c => { if (!(await VideoEncoder.isConfigSupported(c)).supported) return false; let ok = 0, bad = 0; const e = new VideoEncoder({ output: () => ok++, error: () => bad++ }); try { e.configure(c); const f = new VideoFrame(beam.B.canvas, { timestamp: 0 }); e.encode(f, { keyFrame: true }); f.close(); await e.flush(); } catch { bad++; } try { e.close(); } catch {} return ok > 0 && !bad; };
        let c = null; for (const h of ['prefer-hardware', 'no-preference', 'prefer-software']) if (await works({ ...base, hardwareAcceleration: h })) { c = { ...base, hardwareAcceleration: h }; break; } if (!c) throw new Error('this Chrome cannot encode H.264'); enc.configure(c);
        for (let i = 0; i < n; i++) { beam.frame(i / fps, ${J.hold}); const f = new VideoFrame(beam.B.canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % fps === 0 }); f.close(); while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 1)); if (err) throw err; }
        await enc.flush(); if (err) throw err; ${awake}; await fetch('http://127.0.0.1:${srv.port}/${key}', { method: 'POST', mode: 'no-cors', body: new Blob(parts) }); })()`);
      const raw = join(dir, 'clip.h264'); let late; const never = new Promise((_, no) => { late = setTimeout(() => no(new Error('Chrome never handed over the finished clip')), 60000); });
      try { writeFileSync(raw, await Promise.race([body, never])); } finally { clearTimeout(late); } // a timer left running keeps the whole command waiting
      let snd; if (opts.sound) { snd = join(dir, 'sound.wav'); writeFileSync(snd, wav(soundtrack(loaded.scene, { font: FONT, data: loaded.data }))); } const full = /yuvj|pc/.test(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt,color_range', '-of', 'csv=p=0', raw]).stdout?.toString() || ''); await run('ffmpeg', muxArgs(raw, J.fps, out, snd, full));
    } finally { srv.stop(true); }
    if (!existsSync(out)) throw new Error(`nothing was saved at ${out}`);
    return { ...J, out, seconds: (performance.now() - t0) / 1000 };
  } finally { await page?.close(); settled(); drop(dir); }
}
