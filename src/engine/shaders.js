// GLSL for the beam. Copied unchanged from the approved look test: edit only with a visual check.
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
`;
const BEAM_COMMON = `
uniform mat4 V, P; uniform vec2 R;
uniform vec4 U;      // beam sigma px, focus distance, aperture, fog per unit
uniform vec2 W;      // max blur px, fog start
float blur(float z){ return min(W.x, U.z * abs(z - U.y) / max(z, 1e-3) * R.y); }
float fog(float z){ return exp(-U.w * max(0., z - W.y)); }
`;
export const VS_LINE = HEAD + BEAM_COMMON + `
layout(location=0) in vec2 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec4 e; // e0 e1 width flags
flat out vec4 g0, g1, g2; flat out float gw; out vec2 p;
void main(){
  vec4 A = V * vec4(a,1.), B = V * vec4(b,1.); float n = -.05;
  if (A.z > n && B.z > n) { gl_Position = vec4(9.,9.,9.,1.); return; }
  float ta = 0., tb = 1.;
  if (A.z > n) ta = (n - A.z) / (B.z - A.z); else if (B.z > n) tb = (n - A.z) / (B.z - A.z);
  vec4 ca = mix(A,B,ta), cb = mix(A,B,tb), pa = P * ca, pb = P * cb;
  vec2 sa = (pa.xy / pa.w * .5 + .5) * R, sb = (pb.xy / pb.w * .5 + .5) * R;
  float w = U.x * e.z, za = -ca.z, zb = -cb.z;
  float ga = sqrt(w*w + pow(blur(za),2.)), gb = sqrt(w*w + pow(blur(zb),2.));
  float L = length(sb - sa); vec2 d = L > 1e-3 ? (sb - sa) / L : vec2(1.,0.), m = vec2(-d.y, d.x);
  float pad = 3.3 * max(ga, gb) + .5;
  vec2 s = mix(sa, sb, q.x * .5 + .5) + d * q.x * pad + m * q.y * pad;
  gl_Position = vec4(s / R * 2. - 1., 0., 1.);
  p = vec2(dot(s - sa, d), dot(s - sa, m));
  g0 = vec4(sa, d); g1 = vec4(L, ga, gb, e.w);
  g2 = vec4(mix(e.x,e.y,ta) * fog(za), mix(e.x,e.y,tb) * fog(zb), 1./za, 1./zb);
  gw = w;
}`;
export const FS_LINE = HEAD + `
flat in vec4 g0, g1, g2; flat in float gw; in vec2 p; out vec4 o;
uniform sampler2D Z; uniform vec4 H; uniform vec2 R; // H: use depth, bias, ghost, -
float erf1(float x){ float s = sign(x), a = abs(x); x = 1. + (.278393 + (.230389 + .078108*a*a)*a)*a; x *= x; return s - s/(x*x); }
void main(){
  float fl = g1.w, w = gw;
  float L = g1.x, t = clamp(p.x / max(L, 1e-3), 0., 1.), s = mix(g1.y, g1.z, t), E = mix(g2.x, g2.y, t), I;
  if (fl >= 2.) I = exp(-.5 * dot(p,p) / (s*s)) * w*w / (s*s);
  else { float k = .70710678 / s; I = exp(-.5 * p.y*p.y / (s*s)) * .5 * (erf1(p.x*k) - erf1((p.x - L)*k)) * w / s; }
  if (H.x > .5) {
    vec2 c = g0.xy + g0.zw * (t * L); float z = 1. / mix(g2.z, g2.w, t), v = 0.;
    for (int i = 0; i < 4; i++) { vec2 k = vec2(i&1, i>>1) * 1.5 - .75; float zs = texture(Z, (c + k) / R).r; v += zs <= 0. ? 1. : 1. - smoothstep(H.y, 2.2*H.y, z - zs); }
    E *= mix(H.z, 1., v * .25);
  }
  float ch = mod(fl, 2.), e = E * I; o = vec4(e * (1. - ch), e * ch, 0., 0.);
}`;
// a weight matrix as a sheet of points; position from the instance id, brightness from one byte
export const VS_SHEET = HEAD + BEAM_COMMON + `
layout(location=0) in vec2 q; layout(location=1) in float w;
uniform vec3 O, Du, Dv; uniform float cols, gain, wid, rise; uniform vec4 pulse; // pulse: x position, width, strength, -
flat out float E; flat out float sg; out vec2 p;
void main(){
  float i = float(gl_InstanceID), c = mod(i, cols), r = floor(i / cols);
  float m = abs(w); vec3 X = O + Du * c + Dv * r; X.z += rise * m;
  vec4 A = V * vec4(X,1.); if (A.z > -.05) { gl_Position = vec4(9.,9.,9.,1.); return; }
  vec4 a = P * A; vec2 sa = (a.xy / a.w * .5 + .5) * R; float z = -A.z, b0 = U.x * wid; sg = sqrt(b0*b0 + pow(blur(z),2.));
  float hit = pulse.z * exp(-pow((X.x - pulse.x) / pulse.y, 2.));
  E = gain * (.04 + 1.6 * m * m) * (1. + hit) * fog(z) * b0*b0 / (sg*sg);
  if (E < 4e-4) { gl_Position = vec4(9.,9.,9.,1.); return; }
  float pad = 3. * sg + .5; p = q * pad; gl_Position = vec4((sa + p) / R * 2. - 1., 0., 1.);
}`;
export const FS_SHEET = HEAD + `flat in float E; flat in float sg; in vec2 p; out vec4 o; void main(){ o = vec4(E * exp(-.5 * dot(p,p) / (sg*sg)), 0., 0., 0.); }`;
export const VS_DEPTH = HEAD + `layout(location=0) in vec3 a; uniform mat4 V, P; out float z; void main(){ vec4 A = V * vec4(a,1.); z = -A.z; gl_Position = P * A; }`;
export const FS_DEPTH = HEAD + `in float z; out vec4 o; void main(){ o = vec4(z,0.,0.,1.); }`;
export const VS_FILL = HEAD + `layout(location=0) in vec3 a; layout(location=1) in vec4 n; uniform mat4 V, P; out vec3 N, X; out float e;
void main(){ vec4 A = V * vec4(a,1.); X = A.xyz; N = mat3(V) * n.xyz; e = n.w; gl_Position = P * A; }`;
export const FS_FILL = HEAD + `in vec3 N, X; in float e; out vec4 o; uniform vec4 F; uniform sampler2D Z; uniform vec2 R; // rim gain, rim power, flat gain, bias
void main(){ float zs = texture(Z, gl_FragCoord.xy / R).r; if (zs > 0. && -X.z > zs + F.w) discard;
  float c = abs(dot(normalize(N), normalize(-X))), k = smoothstep(.02, .30, c); // the raster edge has no smoothing, so the light is gone before it
  o = vec4(e * k * (F.x * pow(1. - c, F.y) + F.z), 0., 0., 0.); }`;
export const VS_DIM = HEAD + `layout(location=0) in vec2 q; uniform vec4 B; uniform vec2 S; out vec2 p; out vec2 hs; void main(){ hs = B.zw * .5; p = q * (hs + S.x); vec2 c = B.xy + hs + p; gl_Position = vec4(c.x / S.y * 2. - 1., 1. - c.y / 540., 0., 1.); }`;
export const FS_DIM = HEAD + `in vec2 p, hs; uniform float a; uniform vec2 S; out vec4 o; void main(){ vec2 d = max(abs(p) - hs + S.x * .35, 0.) / (S.x * 1.35); o = vec4(mix(1. - a, 1., smoothstep(0., 1., length(d)))); }`;
export const VS_POST = HEAD + `out vec2 u; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); u = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
export const FS_DOWN = HEAD + `in vec2 u; out vec4 o; uniform sampler2D T; uniform vec2 px;
#define S(x,y) texture(T, u + px*vec2(x,y))
void main(){ vec4 c = S(0,0)*.125 + (S(-2,-2)+S(2,-2)+S(-2,2)+S(2,2))*.03125 + (S(-2,0)+S(2,0)+S(0,-2)+S(0,2))*.0625 + (S(-1,-1)+S(1,-1)+S(-1,1)+S(1,1))*.125; o = c; }`;
export const FS_UP = HEAD + `in vec2 u; out vec4 o; uniform sampler2D T; uniform vec2 px; uniform float g;
#define S(x,y) texture(T, u + px*vec2(x,y))
void main(){ o = g * ((S(-1,-1)+S(1,-1)+S(-1,1)+S(1,1)) + 2.*(S(-1,0)+S(1,0)+S(0,-1)+S(0,1)) + 4.*S(0,0)) / 16.; }`;
export const FS_OUT = HEAD + `in vec2 u; out vec4 o; uniform sampler2D C, B; uniform vec2 R; uniform vec4 G; uniform float seed; // exposure, glow, base, vignette
float h(vec2 p){ p = fract(p * vec2(443.897, 441.423) + seed); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main(){
  vec2 c = (u - .5) * vec2(R.x / R.y, 1.); float r2 = dot(c,c);
  vec2 e = texture(C, u).rg + G.y * texture(B, u).rg;
  e.r += G.z * exp(-1.6 * r2);
  e *= G.x * (1. - G.w * smoothstep(.25, 1.15, r2));
  vec3 k = e.r * vec3(.078, 1.50, .235) + e.g * vec3(2.1, .74, .060);     // one curve from ember to white-hot
  vec3 v = 1. - exp(-k);
  v = mix(12.92 * v, 1.055 * pow(max(v, 1e-5), vec3(1./2.4)) - .055, step(.0031308, v));
  float d = (h(gl_FragCoord.xy) + h(gl_FragCoord.xy + 71.3) - 1.) / 255.;
  o = vec4(v + d, 1.);
}`;
