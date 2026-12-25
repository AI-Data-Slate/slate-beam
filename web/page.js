// Runs in the browser. window.BEAM = { font, scene, data, clean } is set by the host page.
import { Beam } from '../src/engine/beam.js';
import { drawFrame } from '../src/scene.js';

const q = new URLSearchParams(location.search), headless = q.has('headless'), box = document.getElementById('stage'), msg = document.getElementById('msg');
let S = window.BEAM, B;
const fail = text => { msg.textContent = text; msg.hidden = !text; };
try { B = new Beam(document.getElementById('c'), +(q.get('w') || S.w || 1920), +(q.get('h') || S.h || 1080)); B.font = S.font; B.mute = !!S.mute; }
catch (e) { fail('This picture needs a browser with WebGL2 and a graphics card.\n' + e.message); throw e; }

const draw = (t, hold) => drawFrame(B, S.scene, t, { clean: !!S.clean, hold, data: S.data });
if (headless) {
  window.beam = { B, seconds: S.scene.seconds, frame: (t, hold) => { draw(t, hold); return B.stat; }, png: () => B.canvas.toDataURL('image/png') };
} else {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, play = document.getElementById('play'), at = document.getElementById('at'), clock = document.getElementById('clock');
  let t = still ? S.scene.seconds * .8 : 0, on = !still, last = 0, dirty = true;
  const mark = () => { play.textContent = on ? 'Pause' : 'Play'; };
  const seek = v => { t = Math.min(S.scene.seconds, Math.max(0, v)); on = false; dirty = true; mark(); };
  play.onclick = () => { on = !on; if (on && t >= S.scene.seconds) t = 0; mark(); };
  at.oninput = () => seek(at.value * S.scene.seconds);
  addEventListener('keydown', e => { if (e.target === play && e.key === ' ') return; if (e.key === ' ') { e.preventDefault(); play.click(); } else if (e.key === 'ArrowRight') { e.preventDefault(); seek(t + (e.shiftKey ? 1 : 1 / 30)); } else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(t - (e.shiftKey ? 1 : 1 / 30)); } });
  mark();
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (on) { t += dt; if (t > S.scene.seconds + 1.2) t = 0; dirty = true; }
    if (dirty) { try { draw(Math.min(t, S.scene.seconds), !on); } catch (e) { on = false; mark(); fail(e.message); } at.value = Math.min(1, t / S.scene.seconds); clock.textContent = Math.min(t, S.scene.seconds).toFixed(1) + ' s'; dirty = false; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (S.live) { // preview: swap the scene in place on save, keep the moment being looked at
    const src = new EventSource('/events');
    src.onmessage = e => { const m = JSON.parse(e.data); if (m.error) { fail(m.error); box.classList.add('stale'); return; } fail(m.warn || ''); box.classList.remove('stale'); if (m.scene) { S = { ...S, scene: m.scene, data: m.data || S.data }; t = Math.min(t, S.scene.seconds); dirty = true; } };
  }
}
