// Transformer: every weight of a small real model as one dot, and one sum passing through it. "transformer": "edu-01"
import { V3, clamp, ease, lerp, warp } from '../engine/math.js';
import { unpack } from '../engine/pack.js';
import { wordsEnd } from '../layout.js';

// the city plan: c is the gap between dots, SIDE one 192-wide matrix, AV the avenue the tokens travel down
const c = .0075, SIDE = 192 * c, AV = 1.16, START = -1.2, STOP = 17.5, RAIL = [-.42, -.14, .14, .42], ZR = .11, TOKENS = ['17', '+', '42', '='];
const PLAN = (() => { let x = 99 * c + .34; const att = [], mlp = []; for (let b = 0; b < 2; b++) { att.push(x); x += SIDE + .2; mlp.push(x); for (let m = 0; m < 3; m++) x += SIDE + .12; x += .22; } return { att, mlp, head: x, end: x + 99 * c }; })();
const when = x => 1 + 10 * (x - START) / (STOP - START), MARKS = [0, PLAN.att[0], PLAN.att[1], PLAN.head + .3].map(when), REST = 13; // REST: the camera stops

function city(B, src) {
  const { meta, weights } = unpack(src), down = [0, 1].map(b => { // stored 192 rows of 576; the street needs one row per neuron
    const [at] = meta.params[`blocks.${b}.mlp.W_down.weight`], o = new Int8Array(576 * 192); for (let r = 0; r < 192; r++) for (let k = 0; k < 576; k++) o[k * 192 + r] = weights[at + r * 576 + k]; return B.buf(o); });
  return { meta, all: B.buf(weights), down };
}

export default {
  about: 'Every weight of a small real model, with one sum passing through', measured: true, seconds: 14, options: [],
  starter: { title: '997,440 WEIGHTS. EVERY DOT IS ONE.', sub: 'watch 17 + 42 pass through two layers', source: 'EDU-01 toy model, 997,440 weights', transformer: 'edu-01' },
  validate(q, err) { if (q.transformer !== 'edu-01') err('transformer', 'must be "edu-01", the only model on file'); },
  load: (q, io) => ({ transformer: io.asset('showpieces/transformer.bin').toString('base64') }),
  steps: () => ['embed', 'layer 1', 'layer 2', 'answer'].map((name, i) => ({ name, at: MARKS[i], for: i === 3 ? REST - MARKS[3] : 1.5, stretch: true })),
  words: () => ({ place: 'top' }),
  draw(real, B, q, P, data) {
    const D = B.once('transformer', data.transformer, s => city(B, s)), { params, residual, attention, neurons, answer } = D.meta, wide = !P.tall && !P.clean;
    const t = warp(real, MARKS, q.at, REST - MARKS[3]), flow = lerp(START, STOP, clamp((t - 1) / 10)), u = ease(t / REST);
    const lens = { aperture: .0045, focus: lerp(5.4, 5.6, u), fog: .11, fogStart: 4.5, maxBlur: 20 };
    // a Short flies down the middle of the avenue, higher up; a screen in a set gets the same flight through a wider lens
    if (P.tall) B.camera({ ...lens, eye: [lerp(-6.6, 5.0, u), lerp(-.9, -.35, u), lerp(2.9, 2.5, u)], at: [lerp(3.2, 12.6, u), 0, .1], fov: 44 });
    else B.camera({ ...lens, eye: [lerp(-2.6, 5.6, u), lerp(-2.3, -1.15, u), lerp(2.3, 1.35, u)], at: [lerp(4.4, 11.2, u), 0, .16], fov: wide ? 34 : 44.4 });
    // ---- the weights
    const pulse = [flow, .55, 3.2, 0], g = .17, at = name => params[name][0], look = { cols: 192, gain: g, wid: .62, pulse };
    const sheet = (name, x, y, rows) => B.sheet(D.all, at(name), rows * 192, { O: [x, y, 0], Du: [0, c, 0], Dv: [c, 0, 0], ...look });
    const norm = (name, x) => B.sheet(D.all, at(name), 192, { O: [x, -AV / 2 + .02, 0], Du: [0, (AV - .04) / 191, 0], Dv: [0, 0, 0], ...look, gain: .35, wid: .8 });
    sheet('tok_emb.weight', 0, -SIDE / 2, 99);
    for (let b = 0; b < 2; b++) {
      const n = `blocks.${b}.`, x = PLAN.att[b], y1 = AV / 2, y2 = AV / 2 + SIDE + .10; norm(n + 'attn_norm.weight', x - .06);
      sheet(n + 'attn.W_Q.weight', x, y1, 192); sheet(n + 'attn.W_K.weight', x, -y1 - SIDE, 192); sheet(n + 'attn.W_V.weight', x, y2, 192); sheet(n + 'attn.W_O.weight', x, -y2 - SIDE, 192);
      norm(n + 'mlp_norm.weight', PLAN.mlp[b] - .06); let X = PLAN.mlp[b];
      for (const m of ['gate', 'up', 'down']) { // 576 neurons across, 192 numbers deep, split by the avenue
        const [buf, off] = m === 'down' ? [D.down[b], 0] : [D.all, at(n + `mlp.W_${m}.weight`)];
        for (const s of [1, -1]) B.sheet(buf, off + (s < 0 ? 288 * 192 : 0), 288 * 192, { O: [X, s * AV / 2, 0], Du: [c, 0, 0], Dv: [0, s * c, 0], ...look }); X += SIDE + .12;
      }
    }
    const { att, mlp, head: xu, end: x } = PLAN; norm('final_norm.weight', xu - .06); sheet('lm_head.weight', xu, -SIDE / 2, 99);
    // ---- four tokens on four rails; brightness is the size of the signal at that point
    const lit = q => q > flow ? 0 : 1.0 + 5 * Math.exp(-(flow - q) * 1.6), xs = [.74, att[0] + SIDE, mlp[0] + 3 * SIDE + .24, att[1] + SIDE, mlp[1] + 3 * SIDE + .24], mx = Math.max(...residual.flat());
    RAIL.forEach((y, k) => { const n = 260; for (let i = 0; i < n; i++) { const a = lerp(-.55, x + .1, i / n), b = lerp(-.55, x + .1, (i + 1) / n); let s = 0; while (s < 4 && a > xs[s]) s++; const e = (.30 + 1.1 * residual[s][k] / mx) * lit(a); if (e > 0) B.seg(a, y, ZR, b, y, ZR, e, e, 1.25); } if (flow > -.5 && flow < x) { B.dot([flow, y, ZR], 14, 3.4); B.dot([flow, y, ZR], .6, 14); } });
    // attention: each head's real probabilities as arcs into the rail that reads them
    att.forEach((xa, l) => attention[l].forEach((H, h) => H.forEach((row, d) => row.forEach((p, s) => { if (p < .03 || s === d) return; const X = xa + (h + .5) * SIDE / 4 + d * .03, f = clamp((flow - X) * 2.2); if (f <= 0) return; const w = Math.abs(RAIL[d] - RAIL[s]), pts = []; for (let i = 0; i <= 36 * f; i++) { const u = i / 36; pts.push([X + .10 * u, lerp(RAIL[s], RAIL[d], u), ZR + (.18 + .75 * w) * Math.sin(Math.PI * u)]); } if (pts.length > 1) B.poly(pts, (d === 3 ? 3.6 : .45) * p * (1 + 2 * (1 - f)), 1.25); }))));
    // the 576 neurons of each layer as the "=" token sets them, standing up as a skyline
    mlp.forEach((xm, l) => { const A = neurons[l], m = Math.max(...A.map(Math.abs)), X = xm + SIDE + .06, f = ease((flow - xm) / 1.6); if (f <= 0) return; for (let k = 0; k < 576; k++) { const y = k < 288 ? AV / 2 + k * c : -AV / 2 - (k - 288) * c, h = .95 * Math.pow(Math.abs(A[k]) / m, .75) * f; if (h > .012) B.seg(X, y, 0, X, y, h, .25, 1.3 + 2.4 * h, .78); } });
    // the answer: the model's probability for each of the 97 numbers it can say
    const fx = ease((flow - xu - .3) / 1.4), Xo = x + .55, wy = 3.4; let tip = null; if (fx > 0) for (let k = 0; k < 97; k++) { const y = (48 - k) / 97 * wy, h = 1.15 * answer[k] * fx; B.seg(Xo, y, 0, Xo, y, .03 + h, k === 59 ? 5 : .7, k === 59 ? 9 : .7, k === 59 ? 1.9 : .8); if (k === 59) tip = [Xo, y, .03 + h]; }
    B.flush(); const tp = tip && B.project(tip), tk = RAIL.map(y => B.project([-.62, y, ZR])); if (P.tall) { B.dim(0, 0, P.w, wordsEnd(B, P, q), .8 * clamp((real - .4) / 1.3), 60); if (q.source && !P.clean) B.dim(30, 878, 370, 30, .8 * clamp(real - 1.5), 30); } B.overlay();
    // the token names stand at the start of the rails: seen in a Short, below the picture in the wider formats
    TOKENS.forEach((s, k) => { const [px, py, far] = tk[k]; if (py < (P.tall ? 850 : 1060) && far > 0) B.text(s, { at: [px, py + 14], size: P.tall ? 26 : 40, align: 'right', e: 1.3 * clamp(t - k * .15) * (P.tall ? clamp((850 - py) / 90) : 1), w: 1.1, leaves: true }); });
    if (tp && fx > .3) B.text('59', { at: [tp[0], tp[1] - 22], size: P.tall ? 44 : 54, align: 'center', e: 1.6, w: 1.2 });
  },
};
