// The GPU half. Each stroke is a Gaussian spot swept along a segment, integrated exactly; blur is another Gaussian.
// All light lands in one HDR buffer (R = phosphor, G = amber) and colour is decided once, at the end.
import { M4 } from './math.js';
import { Stage } from './stage.js';
import { FS_DEPTH, FS_DIM, FS_DOWN, FS_FILL, FS_LINE, FS_OUT, FS_SHEET, FS_UP, VS_DEPTH, VS_DIM, VS_FILL, VS_LINE, VS_POST, VS_SHEET } from './shaders.js';

export class Beam extends Stage {
  constructor(canvas, W = 1920, H = 1080) {
    super(W, H);
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float render targets are not available');
    gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    this.canvas = canvas;
    this.pr = { line: this.prog(VS_LINE, FS_LINE), sheet: this.prog(VS_SHEET, FS_SHEET), depth: this.prog(VS_DEPTH, FS_DEPTH), fill: this.prog(VS_FILL, FS_FILL),
      dim: this.prog(VS_DIM, FS_DIM), down: this.prog(VS_POST, FS_DOWN), up: this.prog(VS_POST, FS_UP), out: this.prog(VS_POST, FS_OUT) };
    this.quad = this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.lineBuf = gl.createBuffer(); this.vao = gl.createVertexArray(); this.empty = gl.createVertexArray();
    this.resize(W, H);
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).join('\n'));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  buf(d, target) { const gl = this.gl, b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, d, gl.STATIC_DRAW); return b; }
  tex(w, h, fmt, type, internal, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, fmt, type, null);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  resize(W, H) {
    const gl = this.gl; this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    if (this.rb) gl.deleteRenderbuffer(this.rb);
    for (const x of [this.acc, this.zt, ...(this.mips || [])]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
    this.acc = this.tex(W, H, gl.RGBA, gl.HALF_FLOAT, gl.RGBA16F, gl.LINEAR);
    this.zt = this.tex(W, H, gl.RED, gl.FLOAT, gl.R32F, gl.NEAREST);
    this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.zt.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb);
    this.mips = []; let w = W, h = H;
    for (let i = 0; i < 7; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(this.tex(w, h, gl.RGBA, gl.HALF_FLOAT, gl.RGBA16F, gl.LINEAR)); }
  }
  // ---- frame
  begin(o = {}) {
    const gl = this.gl; this.look = Object.assign({ sigma: .82, exposure: 1, glow: .055, base: .0032, vignette: .35 }, o);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    this.clearDepth(); this.n = 0; this.stat = { seg: 0, dots: 0 };
  }
  clearDepth() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.zt.f); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.hasZ = false; }
  setCam(u) { const gl = this.gl, c = this.cam, s = this.H / 1080; gl.uniformMatrix4fv(u.V, false, c.V); gl.uniformMatrix4fv(u.P, false, c.P); gl.uniform2f(u.R, this.W, this.H); gl.uniform4f(u.U, this.look.sigma * s, c.focus, c.aperture, c.fog); gl.uniform2f(u.W, c.maxBlur * s, c.fogStart); }
  flush(o = {}) {
    const gl = this.gl, { p, u } = this.pr.line; if (!this.n) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(p); this.setCam(u); gl.uniform4f(u.H, o.hide && this.hasZ ? 1 : 0, o.bias || .02, o.ghost == null ? .1 : o.ghost, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.zt.t); gl.uniform1i(u.Z, 0);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf); gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * 10), gl.DYNAMIC_DRAW);
    [[1, 3, 0], [2, 3, 12], [3, 4, 24]].forEach(([l, s, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 40, off); gl.vertexAttribDivisor(l, 1); });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); this.stat.seg += this.n; this.n = 0;
  }
  sheet(buf, offset, count, o) {
    const gl = this.gl, { p, u } = this.pr.sheet;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(p); this.setCam(u); gl.uniform3fv(u.O, o.O); gl.uniform3fv(u.Du, o.Du); gl.uniform3fv(u.Dv, o.Dv); gl.uniform1f(u.cols, o.cols); gl.uniform1f(u.gain, o.gain); gl.uniform1f(u.wid, o.wid || .7); gl.uniform1f(u.rise, o.rise || 0); gl.uniform4fv(u.pulse, o.pulse || [0, 1, 0, 0]);
    this.svao = this.svao || gl.createVertexArray(); gl.bindVertexArray(this.svao); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.BYTE, true, 1, offset); gl.vertexAttribDivisor(1, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); this.stat.dots += count;
  }
  // ---- solids: they only hide strokes and catch a little rim light
  mesh(pos, idx, nrm) { const gl = this.gl; gl.bindVertexArray(null); return { p: this.buf(pos), i: this.buf(idx, gl.ELEMENT_ARRAY_BUFFER), n: nrm && this.buf(nrm), count: idx.length }; }
  free(m) { const gl = this.gl; gl.deleteBuffer(m.p); gl.deleteBuffer(m.i); if (m.n) gl.deleteBuffer(m.n); }
  occlude(m) {
    const gl = this.gl, { p, u } = this.pr.depth; gl.bindFramebuffer(gl.FRAMEBUFFER, this.zt.f); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, this.cam.V); gl.uniformMatrix4fv(u.P, false, this.cam.P); gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.disableVertexAttribArray(1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); gl.disable(gl.DEPTH_TEST); this.hasZ = true;
  }
  fill(m, o = {}) {
    const gl = this.gl, { p, u } = this.pr.fill; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(p); gl.uniformMatrix4fv(u.V, false, this.cam.V); gl.uniformMatrix4fv(u.P, false, this.cam.P); gl.uniform2f(u.R, this.W, this.H); gl.uniform4f(u.F, o.rim || .1, o.power || 3, o.flat || 0, o.bias || .02); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.zt.t); gl.uniform1i(u.Z, 0);
    gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, m.n); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }
  dim(x, y, w, h, a = .85, soft = 90) { // page units; multiplies the light already on the glass
    const gl = this.gl, { p, u } = this.pr.dim; gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    gl.useProgram(p); gl.uniform4f(u.B, x, y, w, h); gl.uniform2f(u.S, soft, 1080 * this.W / this.H); gl.uniform1f(u.a, a); gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.ONE, gl.ONE);
  }
  end(seed = 0) {
    const gl = this.gl; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
    const pass = (pr, src, dst, set) => { gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : this.W, dst ? dst.h : this.H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); set(pr.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let s = this.acc; for (const m of this.mips) { pass(this.pr.down, s, m, u => { gl.uniform1i(u.T, 0); gl.uniform2f(u.px, 1 / s.w, 1 / s.h); }); s = m; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const spread = [1, .95, .9, .85, .8, .7];
    for (let i = this.mips.length - 1; i > 0; i--) pass(this.pr.up, this.mips[i], this.mips[i - 1], u => { gl.uniform1i(u.T, 0); gl.uniform1f(u.g, spread[i - 1]); gl.uniform2f(u.px, 1 / this.mips[i].w, 1 / this.mips[i].h); });
    gl.disable(gl.BLEND); const k = this.look;
    pass(this.pr.out, this.acc, null, u => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mips[0].t); gl.uniform1i(u.C, 0); gl.uniform1i(u.B, 1); gl.uniform2f(u.R, this.W, this.H); gl.uniform4f(u.G, k.exposure, k.glow, k.base, k.vignette); gl.uniform1f(u.seed, (seed % 97) * .013); });
  }
}
