// ---------------------------------------------------------------------------
// UPSCALE filter (OPTIONS -> GRAPHICS -> UPSCALE: OFF / 2X / 4X): our own dither-aware edge smoother (no outside code).
// Pixel art in this game is full of checkerboard dithering, which ordinary smoothers (Scale2x, ScaleFX ...) read as edges and wreck.
//   1. A pass finds the pixels that belong to a checker dither (3x3 centre + 4 diagonals vs 4 sides) and makes a "flat" picture
//      in which each dither pair is averaged.
//   2. Each 2x step looks at the FLAT picture to decide where the real edges and corners are (EPX / Scale2x rule) and rounds those
//      corners off; dither pixels themselves are never touched, and a corner next to dither copies the dither's average colour.
//   3. 4X runs the 2x step twice (the dither mask is carried along).
// WebGL1 shaders, RGBA8 render targets only. tools/ditherscale-lab.py is the same idea in Python (used to design it).
// ---------------------------------------------------------------------------
const LS_UP = 'stealthgame.upscale.v1';
export const UP_MODES = ['off', '2x', '4x'];
export const UP_LABEL = { off: 'OFF', '2x': '2X', '4x': '4X' };
export function loadUp() { try { const v = localStorage.getItem(LS_UP); if (UP_MODES.includes(v)) return v; } catch { /* storage blocked */ } return 'off'; }
export function saveUp(v) { try { localStorage.setItem(LS_UP, v); } catch { /* storage blocked */ } }

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const HEAD = `precision highp float;
uniform sampler2D tex; uniform vec2 sz;
vec3 T(vec2 p, float dx, float dy){ return texture2D(tex, (p + vec2(dx, dy) + 0.5) / sz).rgb; }
bool eq(vec3 a, vec3 b){ vec3 d = abs(a - b); return d.x + d.y + d.z < 0.006; }
`;
// pass A: dither mask + flat picture (rgb = flat colour, a = 1 for dither pixels)
const FRAG_A = HEAD + `
bool strictAt(vec2 q, out vec3 oth){
  vec3 c = T(q, 0., 0.), N = T(q, 0., -1.), S = T(q, 0., 1.), W = T(q, -1., 0.), E = T(q, 1., 0.);
  oth = N;
  if (!(eq(N, S) && eq(N, W) && eq(N, E)) || eq(c, N)) return false;
  return eq(c, T(q, -1., -1.)) && eq(c, T(q, 1., -1.)) && eq(c, T(q, -1., 1.)) && eq(c, T(q, 1., 1.));
}
void main(){
  vec2 p = floor(gl_FragCoord.xy);
  vec3 c = T(p, 0., 0.), o, o2;
  bool m = strictAt(p, o);
  vec3 fl = m ? (c + o) * 0.5 : c;
  for (int i = 0; i < 4; i++) {          // the rim of a checker patch: neighbours of a dither pixel whose colour belongs to its pair
    vec2 d = i == 0 ? vec2(0., -1.) : i == 1 ? vec2(0., 1.) : i == 2 ? vec2(-1., 0.) : vec2(1., 0.);
    if (!m && strictAt(p + d, o2)) {
      vec3 nc = T(p + d, 0., 0.);
      if (eq(c, nc) || eq(c, o2)) { m = true; fl = (nc + o2) * 0.5; }
    }
  }
  gl_FragColor = vec4(fl, m ? 1.0 : 0.0);
}`;
// pass S: one 2x step. tex = flat picture (a = dither mask), img = the picture itself. mode 0 = picture, 1 = flat picture for the next step
const FRAG_S = HEAD + `
uniform sampler2D img; uniform float mode;
void main(){
  vec2 o = floor(gl_FragCoord.xy), p = floor(o * 0.5), q = o - 2. * p;
  vec4 f = texture2D(tex, (p + 0.5) / sz);
  bool m = f.a > 0.5;
  vec3 res = mode > 0.5 ? f.rgb : texture2D(img, (p + 0.5) / sz).rgb;
  if (!m) {
    vec3 P = f.rgb, A = T(p, 0., -1.), B = T(p, 1., 0.), C = T(p, -1., 0.), D = T(p, 0., 1.);
    bool sel = false; vec3 s = A;
    if (q.y < 0.5) {
      if (q.x < 0.5) sel = eq(C, A) && !eq(C, D) && !eq(A, B);
      else sel = eq(A, B) && !eq(A, C) && !eq(B, D);
    } else {
      if (q.x < 0.5) { sel = eq(D, C) && !eq(D, B) && !eq(C, A); s = C; }
      else { sel = eq(B, D) && !eq(B, A) && !eq(D, C); s = D; }
    }
    if (sel) res = s;
  }
  gl_FragColor = vec4(res, m ? 1.0 : 0.0);
}`;

export class Upscaler {
  constructor(gl) {
    this.gl = gl;
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.pa = this.program(FRAG_A); this.ps = this.program(FRAG_S);
    this.fbo = gl.createFramebuffer();
    this.src = this.tex(1, 1, false); this.size = ''; this.t = null;
  }
  program(fs) {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    return pr;
  }
  tex(w, h, alloc = true) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.filter(t, false);
    if (alloc) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return { t, w, h };
  }
  filter(t, linear) {
    const gl = this.gl, f = linear ? gl.LINEAR : gl.NEAREST;
    gl.bindTexture(gl.TEXTURE_2D, t.t || t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  }
  alloc(w, h) {
    const key = `${w}x${h}`; if (key === this.size) return; this.size = key;
    const gl = this.gl; for (const k of ['a', 'i1', 'f1', 'i2']) if (this[k]) gl.deleteTexture(this[k].t);
    this.a = this.tex(w, h); this.i1 = this.tex(w * 2, h * 2); this.f1 = this.tex(w * 2, h * 2); this.i2 = this.tex(w * 4, h * 4);
  }
  pass(prog, target, units, uniforms) {
    const gl = this.gl; gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.t, 0);
    gl.viewport(0, 0, target.w, target.h);
    units.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(gl.getUniformLocation(prog, name), i); });
    for (const [n, v] of Object.entries(uniforms)) { const l = gl.getUniformLocation(prog, n); if (Array.isArray(v)) gl.uniform2f(l, v[0], v[1]); else gl.uniform1f(l, v); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // canvas -> texture of the upscaled picture (2x or 4x its size), smoothly filtered for the final stretch to the screen
  run(canvas, level) {
    const gl = this.gl, w = canvas.width, h = canvas.height; this.alloc(w, h);
    gl.bindTexture(gl.TEXTURE_2D, this.src.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    this.filter(this.src, false);
    this.pass(this.pa, this.a, [['tex', this.src]], { sz: [w, h] });
    this.filter(this.a, false);
    this.pass(this.ps, this.i1, [['tex', this.a], ['img', this.src]], { sz: [w, h], mode: 0 });
    let out = this.i1;
    if (level >= 2) {
      this.pass(this.ps, this.f1, [['tex', this.a], ['img', this.src]], { sz: [w, h], mode: 1 });
      this.filter(this.i1, false); this.filter(this.f1, false);
      this.pass(this.ps, this.i2, [['tex', this.f1], ['img', this.i1]], { sz: [w * 2, h * 2], mode: 0 });
      out = this.i2;
    }
    this.filter(out, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return out;
  }
}
