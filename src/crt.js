// ---------------------------------------------------------------------------
// CRT / scanline filter (OPTIONS -> CRT FILTER: OFF / SCANLINES / CRT).
// A WebGL layer drawn over the game canvas: the game itself is untouched (mouse, editors, screenshots still use
// the plain canvas). One pass, in the style of CRT-Geom / CRT-Easymode / Lottes, the ones the libretro community
// recommends for pixel art at any window size (not only whole-number scales):
//   * the picture is turned to linear light, then every source row is a gaussian "beam" whose width grows with
//     its brightness (bright pixels bloom into the dark gap), with the rows above and below overlapping it;
//   * horizontally it samples "sharp bilinear" (crisp pixels, smoothed only at the edges);
//   * CRT mode adds an RGB aperture-grille mask, a little halation glow, a flat picture (no bending), rounded
//     corners and a soft vignette. SCANLINES mode is just the beams: sharp and bright.
// If WebGL is not available the filter simply stays off.
// ---------------------------------------------------------------------------
import { Upscaler, UP_MODES } from './upscale.js?v=mx5ek3io';
import { FX_LISTS, FX_DEFAULTS } from './screenfx.js?v=mx5ek3io';
const LS_CRT = 'stealthgame.crt.v1';
export const CRT_MODES = ['off', 'scanlines', 'crt'];

export function loadCrt() {
  try {
    const v = localStorage.getItem(LS_CRT);
    if (CRT_MODES.includes(v)) return v;
  } catch { /* storage blocked */ }
  return 'off';
}
export function saveCrt(v) {
  try { localStorage.setItem(LS_CRT, v); } catch { /* storage blocked */ }
}

const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 src;      // source size in pixels
uniform vec2 outSize;  // output size in device pixels
uniform float mode;    // 0 = plain (only the UPSCALE filter / screen effects), 1 = scanlines, 2 = crt
uniform vec2 texSize;  // size of the texture (the game picture, or the upscaled one)
uniform float lcd;     // LCD GRID: 0 / 1
uniform float comp;    // COMPOSITE BLUR: 0 / 0.6 / 1
uniform float tint;    // COLOR: 0 off, 1 sepia, 2 mono, 3 amber, 4 green, 5 game boy, 6 cold
uniform float night;   // NIGHT: 0 off, 1 light, 2 dark (only inside nightX, the play area)
uniform float nightAmb; // 1 = NIGHT LIGHT is on: the surroundings are a bit darker
uniform vec3 glow[8];  // NIGHT LIGHT: x, y (picture pixels) and radius of the circles of light (the player, the guards); radius 0 = unused
uniform vec4 nightR;   // the rectangle the night look covers, in picture pixels: x0, y0, x1, y1 (the play area, or the menu preview)
uniform float sharp;   // plain path: 0 = ordinary smoothing, 1 = crisp texel edges, 2 = crisp + a little sharpening


// crisp texel edges with only about one output pixel of smoothing (sharp bilinear): fixes the uneven, soft look of a 3.5x stretch
vec3 sbil(vec2 u){
  if (sharp < 0.5) return texture2D(tex, u).rgb;
  vec2 pix = u * texSize;
  vec2 w = clamp(0.5 * texSize / outSize, 0.001, 0.5);
  vec2 cd = fract(pix) - 0.5;
  vec2 reg = 0.5 - w;
  vec2 off = (cd - clamp(cd, -reg, reg)) * (0.5 / w);
  return texture2D(tex, (floor(pix) + 0.5 + off) / texSize).rgb;
}
vec3 plainSample(vec2 u){
  vec3 c = sbil(u);
  if (sharp > 1.5) {
    vec2 o = 0.6 / texSize;
    vec3 bl = 0.25 * (sbil(u + vec2(o.x, 0.0)) + sbil(u - vec2(o.x, 0.0)) + sbil(u + vec2(0.0, o.y)) + sbil(u - vec2(0.0, o.y)));
    c = clamp(c + 0.45 * (c - bl), 0.0, 1.0);
  }
  return c;
}
// LCD GRID and COLOR, applied to the finished picture (q = 0..1 across the picture)
vec3 nightFx(vec3 c, vec2 q){
  vec2 pp = q * src;
  if (night < 0.5 || pp.x < nightR.x || pp.x >= nightR.z || pp.y < nightR.y || pp.y >= nightR.w) return c;
  bool dk = night > 1.5;
  vec3 dm = dk ? vec3(0.40, 0.49, 0.80) : vec3(0.62, 0.70, 0.92);
  vec3 lm = dk ? vec3(0.80, 0.86, 1.0) : vec3(0.92, 0.95, 1.0);
  float lift = (dk ? 9.0 : 5.0) / 255.0;
  float g = 0.0;
  if (nightAmb > 0.5) dm *= 0.8; // darker around
  if (glow[0].z > 0.5) { // soft circles of light at the player, the guards and the helper arrows
    for (int i = 0; i < 8; i++) {
      if (glow[i].z > 0.5) { float gi = 1.0 - smoothstep(glow[i].z * 0.35, glow[i].z, distance(pp, glow[i].xy)); g = max(g, gi * gi * (3.0 - 2.0 * gi)); }
    }
  }
  float L = dot(c, vec3(0.3, 0.59, 0.11));
  float k = smoothstep(0.28, 0.62, L) * ((c.r > c.b + 8.0 / 255.0) ? 1.0 : 0.7);
  vec3 m = mix(dm, lm, k);
  m = mix(m, vec3(1.04, 1.0, 0.9), g * 0.92);            // inside the circle: back to the real colours, with a slightly warm light
  return clamp(c * m + vec3(0.0, 0.0, lift * (1.0 - k) * (1.0 - g)), 0.0, 1.0);
}
vec3 post(vec3 c, vec2 q){
  c = nightFx(c, q);
  if (lcd > 0.5) {
    float scale = outSize.x / src.x;
    vec2 g = fract(q * src);
    vec2 e = min(g, 1.0 - g) * scale;                       // distance to the pixel border in device pixels
    float lines = min(smoothstep(0.0, 1.1, e.x), smoothstep(0.0, 1.1, e.y));
    float fade = clamp((scale - 1.6) / 2.0, 0.0, 1.0);      // small windows: the grid would just dirty the picture
    c = c * mix(1.0, mix(0.62, 1.0, lines), fade) * mix(1.0, 1.1, fade);
  }
  if (tint > 0.5) {
    float L = dot(c, vec3(0.299, 0.587, 0.114));
    if (tint < 1.5) c = vec3(L * 1.14, L * 0.89, L * 0.62);
    else if (tint < 2.5) c = vec3(L);
    else if (tint < 3.5) c = vec3(1.0, 0.62, 0.06) * (L * 1.2);
    else if (tint < 4.5) c = vec3(0.25, 1.0, 0.38) * (L * 1.15);
    else if (tint < 5.5) {
      float v = pow(L, 0.85);
      c = v < 0.2 ? vec3(0.059, 0.22, 0.059) : v < 0.4 ? vec3(0.188, 0.384, 0.188) : v < 0.62 ? vec3(0.545, 0.675, 0.059) : vec3(0.608, 0.737, 0.059);
    } else c = vec3(0.72, 0.9, 1.15) * L;
    c = clamp(c, 0.0, 1.0);
  }
  return c;
}

vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 toSrgb(vec3 c){ return pow(c, vec3(1.0 / 2.2)); }

vec3 fetch1(float x, float row){
  return toLin(texture2D(tex, vec2(x, (row + 0.5) / src.y)).rgb);
}
// soft horizontal blend: plain bilinear plus a small 3-tap blur, like the analogue signal smearing a pixel into its neighbours
vec3 fetch(float x, float row){
  float dx = mix(0.55, 1.0, step(0.1, comp)) / src.x;
  float sd = mix(0.25, 0.25 * comp, step(0.1, comp));
  return (1.0 - 2.0 * sd) * fetch1(x, row) + sd * fetch1(x - dx, row) + sd * fetch1(x + dx, row);
}

float beam(float d, vec3 c, float lo, float hi){
  float lum = max(c.r, max(c.g, c.b));
  float sg = mix(lo, hi, lum);                       // brighter = wider beam
  return exp(-(d * d) / (2.0 * sg * sg));
}

void main(){
  if (mode < 0.5) {
    vec3 pc = plainSample(uv);
    if (comp > 0.1) {                                       // COMPOSITE BLUR: a horizontal smear of one source pixel (turns checker dither into soft shading)
      float sd = 0.25 * comp; vec2 d = vec2(1.0 / src.x, 0.0);
      pc = (1.0 - 2.0 * sd) * pc + sd * (plainSample(uv + d) + plainSample(uv - d));
    }
    gl_FragColor = vec4(post(pc, uv), 1.0); return;
  }
  float crt = step(1.5, mode);
  // narrow beams with real dark gaps between the rows; brighter pixels get a wider beam (they "bloom" into the gap)
  float lo = mix(0.25, 0.26, crt);
  float hi = mix(0.40, 0.42, crt);

  // CRT mode: the whole picture (nothing is cropped) with a very slight, even bulge. The tube's edge is not a separate
  // border: the outer part of the picture itself falls off into darkness (a vignette), the corners are rounded, and the
  // scanlines run on through it, like the glass of a real set.
  vec2 asp = vec2(outSize.x / outSize.y, 1.0);
  // The picture sits INSIDE a black frame: it is scaled down by 'mar' on every side, so the frame is outside the game
  // window and no game pixel is ever cut off. Heights are used as the unit (0.5 = half the screen).
  float mar = 0.012 * crt;
  vec2 hs = 0.5 * asp - vec2(mar, mar / asp.x);                                    // half size of the picture rectangle
  vec2 p = (uv - 0.5) * asp;
  vec2 pn = p / hs;                                             // -1 .. 1 across the picture
  float k = 0.016 * crt;                                        // slight, even bulge; edges and corners stay in range
  vec2 pb = pn * (1.0 + k * (dot(pn, pn) - 2.0));
  vec2 q = 0.5 + 0.5 * pb;
  float r2 = 0.25 * dot(pn, pn);
  vec2 ed = min(q, 1.0 - q);
  if (min(ed.x, ed.y) < -0.012) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  q = clamp(q, 0.0, 1.0);

  float y = q.y * src.y;
  float row = floor(y);
  float d = y - (row + 0.5);                         // -0.5 .. 0.5 from the middle of the beam

  vec3 c1 = fetch(q.x, row);
  vec3 cu = fetch(q.x, max(row - 1.0, 0.0));
  vec3 cd = fetch(q.x, min(row + 1.0, src.y - 1.0));
  vec3 col = c1 * beam(d, c1, lo, hi) + cu * beam(d + 1.0, cu, lo, hi) + cd * beam(d - 1.0, cd, lo, hi);
  col *= 1.28;                                       // the gaps cost light: win it back so bright areas stay bright

  if (crt > 0.5) {
    // RGB aperture grille: one phosphor stripe per device pixel, three per triad (fades out on small windows)
    float ph = mod(gl_FragCoord.x, 3.0);
    vec3 m = vec3(0.70);
    if (ph < 1.0) m.r = 1.15; else if (ph < 2.0) m.g = 1.15; else m.b = 1.15;
    float strength = clamp((outSize.x / src.x - 2.5) / 3.0, 0.0, 1.0);
    col *= mix(vec3(1.0), m, 0.12 * strength);
    // faint halation: a little light spilling into the dark gaps
    col += 0.05 * (fetch(q.x, max(row - 1.0, 0.0)) + fetch(q.x, min(row + 1.0, src.y - 1.0)));
    // mild vignette inside the picture, and a soft rounded edge: the picture's own outline blurs a few pixels into the frame
    col *= 1.0 - 0.6 * r2 * r2;
    vec2 dd = abs(p) - (hs - 0.02);
    float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.02;      // < 0 inside the rounded picture rectangle
    col *= mix(0.92, 1.0, smoothstep(0.0, 0.03, -sd));                        // outer edge of the picture darkens gently
    col *= 1.0 - smoothstep(0.0, 0.006, sd);          // fades out just OUTSIDE the game's own outline: the white line stays, and blends into the black
  }
  gl_FragColor = vec4(post(toSrgb(clamp(col, 0.0, 1.0)), q), 1.0);
}`;

export class Crt {
  constructor(game) {
    this.game = game;
    this.mode = 'off';
    this.up = 'off'; // OPTIONS -> UPSCALE (src/upscale.js): 2x / 4x dither-aware smoothing, runs before the CRT look
    this.upscaler = null;
    this.nightLevel = 'off'; this.nightLive = false; this.nightGlow = null; this.nightRect = null; // NIGHT (setNight)
    this.fx = { ...FX_DEFAULTS }; // OPTIONS -> LCD GRID / COMPOSITE BLUR / COLOR (src/screenfx.js)
    this.sharp = 2; // how the finished picture is stretched to the window (see sbil() in the shader)
    this.gl = null;
    this.uc = {};
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'crt';
    Object.assign(this.canvas.style, { position: 'fixed', pointerEvents: 'none', display: 'none', zIndex: '5', imageRendering: 'auto' });
    game.parentNode.insertBefore(this.canvas, game.nextSibling);
    // the graphics card can take the WebGL context away (a driver reset, low memory): show the plain game picture meanwhile and rebuild everything when it comes back
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; this.uc = {}; this.upscaler = null; this.show(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this.init(); if (this.up !== 'off') { const u = this.up; this.up = 'off'; this.upFailed = false; this.setUp(u); } this.show(); });
  }

  init() {
    if (this.gl || this.failed) return Boolean(this.gl);
    try {
      const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false });
      if (!gl) throw new Error('no webgl');
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = this.prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = this.buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = this.loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const tex = this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.u = { src: gl.getUniformLocation(prog, 'src'), out: gl.getUniformLocation(prog, 'outSize'), mode: gl.getUniformLocation(prog, 'mode') };
      this.gl = gl;
    } catch (err) {
      console.warn('CRT filter unavailable:', err.message);
      this.failed = true;
      this.mode = 'off';
      this.canvas.style.display = 'none';
    }
    return Boolean(this.gl);
  }

  fxOn() { return this.fx.lcd !== 'off' || this.fx.comp !== 'off' || this.fx.tint !== 'off' || this.nightLevel !== 'off'; }

  // NIGHT filter on the graphics card (no pixel readback, so no stalls). level: 'off' | 'light' | 'dark'. Returns false when WebGL is not available (the caller then uses the slow canvas version).
  setNight(level) {
    if (level === this.nightLevel) return Boolean(this.gl) || level === 'off';
    this.nightLevel = level;
    if (level !== 'off' && !this.init()) { this.nightLevel = 'off'; this.show(); return false; }
    this.show();
    return true;
  }

  active() { return (this.mode !== 'off' || this.up !== 'off' || this.fxOn()) && Boolean(this.gl); }

  show() {
    const on = this.active();
    this.canvas.style.display = on ? 'block' : 'none';
    this.game.style.opacity = on ? '0' : '1'; // (invisible, not removed: it keeps its place and still takes the mouse)
  }

  setMode(m) {
    this.mode = CRT_MODES.includes(m) ? m : 'off';
    if ((this.mode !== 'off' || this.up !== 'off' || this.fxOn()) && !this.init()) { this.mode = 'off'; this.up = 'off'; this.fx = { ...FX_DEFAULTS }; }
    this.show();
  }

  // OPTIONS -> LCD GRID / COMPOSITE BLUR / COLOR: key 'lcd' | 'comp' | 'tint'
  setFx(key, val) {
    if (!FX_LISTS[key] || !FX_LISTS[key].includes(val)) return;
    this.fx[key] = val;
    if (this.fxOn() && !this.init()) this.fx = { ...FX_DEFAULTS };
    this.show();
  }

  // OPTIONS -> UPSCALE: 'off' | '2x' | '4x' (WebGL needed, otherwise it stays off)
  setUp(m) {
    this.up = UP_MODES.includes(m) ? m : 'off';
    if (this.up !== 'off') {
      try {
        if (!this.init()) throw new Error('no webgl');
        if (!this.upscaler && !this.upFailed) this.upscaler = new Upscaler(this.gl);
        if (!this.upscaler) throw new Error('unavailable');
      } catch (err) { console.warn('Upscale filter unavailable:', err.message); this.upFailed = true; this.upscaler = null; this.up = 'off'; }
    }
    this.show();
  }

  // F9: the picture as it is shown right now (filter on, at the size it has on screen) as a PNG data URL; null if the filter is off
  snapshot() {
    if (!this.active()) return null;
    this.present(); // draw again and read it straight away (the buffer is only valid until the browser shows it)
    return this.canvas.toDataURL('image/png');
  }

  // call after the game has drawn a frame
  present() {
    if (!this.active()) return;
    const gl = this.gl;
    const r = this.game.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    const s = this.canvas.style;
    s.left = `${r.left}px`;
    s.top = `${r.top}px`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    let up = null;
    if (this.up !== 'off' && this.upscaler) {
      try { up = this.upscaler.run(this.game, this.up === '4x' ? 2 : 1); } catch (err) { console.warn('Upscale filter failed:', err.message); this.upFailed = true; this.upscaler = null; this.up = 'off'; this.show(); if (this.mode === 'off') return; }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, up ? up.t : this.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(this.loc);
    gl.vertexAttribPointer(this.loc, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, w, h);
    if (!up) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.game);
    gl.uniform2f(this.u.src, this.game.width, this.game.height);
    gl.uniform2f(this.u.out, w, h);
    gl.uniform1f(this.u.mode, this.mode === 'crt' ? 2 : this.mode === 'scanlines' ? 1 : 0);
    const U = (n) => (this.uc[n] ||= gl.getUniformLocation(this.prog, n));
    gl.uniform2f(U('texSize'), up ? up.w : this.game.width, up ? up.h : this.game.height);
    gl.uniform1f(U('lcd'), this.fx.lcd === 'on' ? 1 : 0);
    gl.uniform1f(U('comp'), this.fx.comp === 'full' ? 1 : this.fx.comp === 'light' ? 0.6 : 0);
    gl.uniform1f(U('tint'), Math.max(0, FX_LISTS.tint.indexOf(this.fx.tint)));
    gl.uniform1f(U('sharp'), this.sharp);
    gl.uniform1f(U('night'), this.nightLive ? ['off', 'light', 'dark'].indexOf(this.nightLevel) : 0);
    const gw = this.nightGlow;
    const ga = this.glowArr || (this.glowArr = new Float32Array(24)); ga.fill(0);
    if (gw) for (let i = 0; i < gw.length && i < 8; i++) { ga[i * 3] = gw[i].x; ga[i * 3 + 1] = gw[i].y; ga[i * 3 + 2] = gw[i].r; }
    gl.uniform3fv(U('glow[0]'), ga);
    gl.uniform1f(U('nightAmb'), this.nightAmbient ? 1 : 0);
    const nr = this.nightRect || [43, 0, 299, 192];
    gl.uniform4f(U('nightR'), nr[0], nr[1], nr[2], nr[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
