// EXTRA ANIM: wind-swaying jungle trees, a little grass movement and twinkling stars in the jungle rooms (and the trees of the intro).
// The data comes from tools/make-tree-anim.py (assets/anim/trees/<room>.png + .json, read from the OLD picture; the new picture has the same layout);
// the motion is a port of tools/tree_anim_ref.py (the version that was approved). One shared wind drives everything: gusts come and go,
// the direction eases round, leaves lean and flutter, treetops swing more than their bases, palm fronds and branches follow a moment later.
// The picture shown (old or new room, whatever the room has loaded) is re-drawn every STEP_TICKS ticks; only 'default' map skin animates.
import { loadImage } from './assets.js?v=mx5fgtzh';

export const EXTRA = { on: true }; // the EXTRA ANIM option (set by main.js)
const T = 48; // steps in one loop
const TAU = Math.PI * 2;
export const STEP_TICKS = 9; // 150 ms per step
export const ANIM_ROOMS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 63, 64, 65, 66, 67, 68, 69, 71, 72, 73]);
const W = 256, H = 192, N = W * H;

const rnd = (x) => { const f = Math.floor(x), d = x - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); }; // round half to even, like the reference
const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gust = (u) => { const p = TAU * u / T; const g = 0.55 * Math.sin(p) + 0.40 * Math.sin(2 * p + 1.0) + 0.22 * Math.sin(3 * p + 2.1); return clampi(0.12 + 0.85 * g, 0, 1); };
const dirn = (u) => Math.tanh(1.8 * Math.sin(TAU * u / T - 0.5) + 0.35);
let ma = 0, md = 0; // moodAt() leaves its answer here (no array per call: the wind is asked thousands of times per frame, and garbage collection pauses make the sound crackle)
let ws = 0, wd = 0; // wind() leaves its answer here (strength, direction) so nothing is allocated
// ---- WEATHER (the wind test): instead of one looping gust pattern the wind moves through random "moods" ----------------------------------
//   NORMAL = the approved gust pattern, HOLD = a steady wind at one of a few speeds, CALM = almost still, GUST = a small gust out of a calm,
//   STRONG = (rare) a short, very strong blast that is held for a few frames. Every mood has its own random length / direction / phase and
//   they are blended into each other, so nothing ever repeats exactly. EXTRA.weather = false gives the old looping wind back.
EXTRA.weather = true;
const smooth = (x) => { x = clampi(x, 0, 1); return x * x * (3 - 2 * x); };
const BLEND = 5; // steps the moods are blended over
const W0 = 400; // time offset so that the wind lag never asks for a negative time
let wr = mulberry(1), segs = [], segCur = 0, segPrev = '';
const rr2 = (a, b) => a + (b - a) * wr();
const pickSeg = (prev, t0) => {
  const r = wr(); let type;
  if (prev === 'calm') type = r < 0.65 ? 'gust' : r < 0.85 ? 'hold' : 'normal';
  else if (prev === 'gust') type = r < 0.6 ? 'normal' : 'hold';
  else if (prev === 'strong') type = r < 0.4 ? 'hold' : r < 0.75 ? 'calm' : 'normal';
  else type = r < 0.34 ? 'normal' : r < 0.64 ? 'hold' : r < 0.92 ? 'calm' : 'strong';
  const sg = wr() < 0.5 ? -1 : 1, s = { type, t0, ph: rr2(0, 48), f1: rr2(0, TAU), f2: rr2(0, TAU), f3: rr2(0, TAU), sg };
  if (type === 'normal') s.len = Math.round(rr2(48, 100));
  else if (type === 'hold') { s.len = Math.round(rr2(36, 90)); s.lvl = [0.2, 0.38, 0.6][Math.floor(wr() * 3)]; s.d0 = sg * rr2(0.35, 0.85); }
  else if (type === 'calm') { s.len = Math.round(rr2(22, 56)); s.lvl = rr2(0.02, 0.07); s.d0 = sg * rr2(0.1, 0.5); }
  else if (type === 'gust') { s.len = Math.round(rr2(13, 21)); s.lvl = rr2(0.42, 0.66); s.d0 = sg * rr2(0.55, 0.9); }
  else { s.len = Math.round(rr2(24, 32)); s.lvl = rr2(1.15, 1.32); s.d0 = sg * rr2(0.88, 0.99); }
  s.type = type; return s;
};
function segAt(i) { while (segs.length <= i) { const l = segs[segs.length - 1]; segs.push(pickSeg(l ? l.type : '', l ? l.t0 + l.len : 0)); } return segs[i]; }
// strength and direction of one mood at its local time tau (may lie outside 0..len: the blend asks for the mood before / after)
function moodAt(m, tau) {
  switch (m.type) {
    case 'normal': { const u = tau + m.ph; ma = gust(u); md = dirn(u); return; }
    case 'hold': ma = clampi(m.lvl * (1 + 0.2 * Math.sin(TAU * tau / 17 + m.f1) + 0.12 * Math.sin(TAU * tau / 7.3 + m.f2)), 0, 1); md = Math.tanh(1.2 * (m.d0 + 0.3 * Math.sin(TAU * tau / 23 + m.f3))); return;
    case 'calm': ma = m.lvl * (1 + 0.5 * Math.sin(TAU * tau / 9 + m.f1)); md = Math.tanh(m.d0 + 0.3 * Math.sin(TAU * tau / 15 + m.f3)); return;
    case 'gust': { const x = tau / m.len; const env = x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2; ma = m.lvl * env * (1 + 0.15 * Math.sin(TAU * tau / 3.5 + m.f1)); md = Math.tanh(1.4 * m.d0 * (0.4 + env)); return; }
    default: { // strong: quick rise, a few frames held at the top (a fast little loop), then it settles
      const up = 7, down = 13, hold = m.len - up - down;
      const env = tau <= 0 ? 0 : tau < up ? smooth(tau / up) : tau < up + hold ? 1 : 1 - smooth((tau - up - hold) / down);
      ma = m.lvl * env * (0.94 + 0.06 * Math.sin(TAU * tau / 4 + m.f1)); md = Math.tanh(2.4 * m.d0 * (0.3 + env) + 0.15 * Math.sin(TAU * tau / 5 + m.f2)); return;
    }
  }
}
function weather(u) {
  u += W0;
  while (true) { const s = segAt(segCur); if (u >= s.t0 + s.len) segCur++; else break; }
  while (segCur > 0 && u < segAt(segCur).t0) segCur--;
  const s = segAt(segCur); moodAt(s, u - s.t0); let a = ma, d = md;
  const k = (u - s.t0) / BLEND;
  if (k < 1 && segCur > 0) { const q = segAt(segCur - 1); moodAt(q, u - q.t0); const pa = ma, pd = md, w = smooth(k); a = pa + (a - pa) * w; d = pd + (d - pd) * w; }
  if (segCur > 40 && segs.length > 80) { segs = segs.slice(segCur - 4); segCur = 4; } // (long sessions: forget the past)
  ws = a; wd = d;
}
export function seedWeather(n) { wr = mulberry(n); segs = []; segCur = 0; }
seedWeather(Math.floor(Math.random() * 1e9));
export function weatherDebug() { return segs.map(s => ({ ...s })); }
export function weatherSamples(from, to, step = 1) { const o = []; for (let u = from; u < to; u += step) { weather(u); o.push([u, ws, wd]); } return o; }
let GAIN = 1, WDIR = null; // WDIR: the snow weather's wind direction (-1 .. 1) that all the trees lean along, or null for the jungle's own wind
 // how strong the wind is for the picture being drawn (1 = the jungle; the snow rooms use a milder wind)
function wind(u, x, y) { const lag = (x * 0.9 + y * 0.35) / 12; if (EXTRA.weather) weather(u - lag); else { ws = gust(u - lag); wd = dirn(u - lag * 0.5); } if (WDIR !== null) { wd = WDIR * (0.5 + 0.5 * Math.abs(wd)); ws *= 0.6 + 0.6 * Math.abs(WDIR); } ws *= GAIN; }

const cache = new Map(); // name -> Promise<data | null>
async function fetchJson(url) {
  const B = window.__BUILD;
  if (B) return B.data[url] ?? null;
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}
function loadData(name) {
  if (!cache.has(name)) {
    cache.set(name, (async () => {
      const [img, js] = await Promise.all([loadImage(`assets/anim/trees/${name}.png`), fetchJson(`assets/anim/trees/${name}.json`)]);
      if (!img || !js) return null;
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      return parse(g.getImageData(0, 0, img.width, img.height).data, js);
    })());
  }
  return cache.get(name);
}

function parse(d, js) {
  const stride = W * 4;
  const flags = new Uint8Array(N), cid = new Uint16Array(N), ry = new Float32Array(N), g1 = new Float32Array(N), allowed = new Uint8Array(N), fill = new Int32Array(N), ids = new Uint16Array(N);
  const leaf = [], bright = [], grass = [], star = [];
  const palms = [], branches = []; // per id: list of pixel indexes
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, o = y * stride * 4 + x * 4;
      const o1 = o + W * 4, o2 = o + 2 * W * 4, o3 = o + 3 * W * 4;
      const f = d[o]; flags[i] = f; cid[i] = d[o + 1] | (d[o + 2] << 8);
      ry[i] = d[o1] / 255; g1[i] = d[o1 + 1] / 255; allowed[i] = d[o1 + 2] ? 1 : 0;
      fill[i] = d[o2 + 1] * W + d[o2]; ids[i] = d[o3] | (d[o3 + 1] << 8);
      if (f & 1) leaf.push(i);
      if (f & 2) bright.push(i);
      if (f & 16) grass.push(i);
      if (f & 32) star.push(i);
      if (f & 4) (palms[ids[i]] = palms[ids[i]] || []).push(i);
      if (f & 8) (branches[ids[i]] = branches[ids[i]] || []).push(i);
    }
  }
  const nid = Math.max(0, ...Object.keys(js.clumps).map(Number)) + 1;
  const cx = new Float32Array(nid), cy = new Float32Array(nid), camp = new Float32Array(nid), cj = new Float32Array(nid), cph = new Float32Array(nid);
  for (const [k, v] of Object.entries(js.clumps)) { cx[k] = v[0]; cy[k] = v[1]; camp[k] = v[2]; cj[k] = v[3]; cph[k] = v[4]; }
  return { flags, cid, ry, g1, allowed, fill, ids, leaf: Int32Array.from(leaf), bright: Int32Array.from(bright), grass: Int32Array.from(grass), star: Int32Array.from(star),
    palms, branches, js, cx, cy, camp, cj, cph, nid };
}

// one animated picture (one room, or the intro), for whichever picture it is given
class Animator {
  constructor(data) {
    this.d = data;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.srcImg = null; this.step = -1;
    this.cs = new Float32Array(data.nid); this.cd = new Float32Array(data.nid); this.cf = new Float32Array(data.nid);
    this.dxf = new Float32Array(N); this.dyf = new Float32Array(N);
    this.out = new Uint32Array(N);
    this.img = new ImageData(new Uint8ClampedArray(this.out.buffer), W, H); // (made once: nothing is allocated per frame)
    this.hit = new Int32Array(Math.max(2, data.bright.length * 2));
    this.o8 = new Uint8Array(this.out.buffer);
    this.sv = new Float32Array(((data.js && data.js.stars && data.js.stars.length) || 0) + 2);
  }
  setSource(img) {
    if (this.srcImg === img) return true;
    if (!img || img.width !== W || img.height !== H) return false;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    const src = new Uint32Array(px.buffer.slice(0)), d = this.d;
    const base = src.slice();
    for (let i = 0; i < N; i++) if (d.flags[i] & 12) base[i] = src[d.fill[i]]; // a frond / branch pixel: what is behind it
    const dark = base.slice();
    for (const i of d.bright) dark[i] = base[d.fill[i]];
    const gbase = src.slice();
    for (const i of d.grass) gbase[i] = src[d.fill[i]];
    const skyb = src.slice();
    for (const i of d.star) skyb[i] = src[d.fill[i]];
    this.s8 = new Uint8Array(src.buffer); this.k8 = new Uint8Array(skyb.buffer);
    this.src = src; this.base = base; this.dark = dark; this.gbase = gbase; this.skyb = skyb; this.srcImg = img; this.step = -1;
    return true;
  }
  draw(t) {
    if (t === this.step) return this.canvas;
    this.step = t;
    const d = this.d, out = this.out, src = this.src, flags = d.flags, dxf = this.dxf, dyf = this.dyf;
    out.set(this.base);
    // leaf clumps: lean with the local wind, flutter, treetops swing more than the bases
    for (let c = 0; c < d.nid; c++) {
      if (!d.camp[c]) continue;
      wind(t + d.cj[c], d.cx[c], d.cy[c]);
      this.cs[c] = ws; this.cd[c] = wd; this.cf[c] = 0.6 * ws * Math.sin(TAU * 8 * t / T + d.cph[c]);
    }
    for (const p of d.leaf) {
      const c = d.cid[p], s = this.cs[c], dd = this.cd[c], fl = this.cf[c], r = d.ry[p], k = d.camp[c];
      const fx = k * (0.55 + 1.1 * r) * (2.6 * s * dd + fl);
      const fy = k * (1.6 * s * Math.sin(TAU * 3 * t / T + d.cph[c] * 1.7) * (0.5 + r) + 0.9 * s * Math.abs(dd) * r + 0.5 * fl);
      dxf[p] = fx; dyf[p] = fy;
      const x = p % W, y = (p - x) / W;
      const sx = x - rnd(fx), sy = y - rnd(fy); if (sx < 0 || sx >= W || sy < 0 || sy >= H) continue; // (nothing is pulled in from beyond the picture's edge: that smeared the edge pixels in a gale)
      const q = sy * W + sx;
      if (flags[q] & 1) out[p] = this.dark[q];
    }
    // bright highlights ride further than the dark mass; in a gust some of them hop a pixel
    const rr = mulberry(100 + t);
    const hits = this.hit; let hn = 0;
    for (const p of d.bright) {
      const x = p % W, y = (p - x) / W;
      const ty = y + rnd(1.5 * dyf[p]), tx = x + rnd(1.7 * dxf[p]); if (tx < 0 || tx >= W || ty < 0 || ty >= H) continue; const q = ty * W + tx;
      if (flags[q] & 1) { out[q] = src[p]; hits[hn++] = q; hits[hn++] = p; }
    }
    for (let h = 0; h < hn; h += 2) {
      const q = hits[h], p = hits[h + 1], c = d.cid[p];
      if (rr() < 0.16 * this.cs[c]) {
        const x = q % W, y = (q - x) / W;
        const n = clampi(y + Math.floor(rr() * 3) - 1, 0, H - 1) * W + clampi(x + rnd(this.cd[c]), 0, W - 1);
        if (flags[n] & 1) { const a = out[q]; out[q] = out[n]; out[n] = a; }
      }
    }
    // grass: a very mild up / down bob when a gust passes, only near the trees
    if (d.grass.length) {
      for (const p of d.grass) out[p] = this.gbase[p];
      for (const p of d.grass) {
        const x = p % W, y = (p - x) / W, tf = d.js.tufts[d.ids[p]];
        if (!tf) { out[p] = src[p]; continue; }
        wind(t, tf[0], tf[1]);
        const e = d.g1[p];
        const ty = clampi(y + rnd(2.3 * e * ws * Math.sin(TAU * 3 * t / T + tf[2])), 0, H - 1), tx = clampi(x + rnd(1.5 * e * ws * wd), 0, W - 1);
        out[d.allowed[ty * W + tx] ? ty * W + tx : p] = src[p];
      }
    }
    // palm fronds: lean with the wind, the tip lags behind and moves most
    d.palms.forEach((list, id) => {
      if (!list) return;
      const m = d.js.palms[id - 1];
      for (const p of list) {
        const x = p % W, y = (p - x) / W, r = d.g1[p];
        wind(t - 2.5 * r, m[0], m[1]);
        const fl = 0.45 * ws * r * Math.sin(TAU * 6 * t / T + id);
        const ty = clampi(y + rnd(1.0 * ws * Math.abs(wd) * r + 0.5 * fl), 0, H - 1), tx = clampi(x + rnd(3.2 * ws * wd * r + 1.2 * fl), 0, W - 1);
        out[ty * W + tx] = src[p];
      }
    });
    // branches: pivot at the base, stiffer than leaves, the top moves most
    d.branches.forEach((list, id) => {
      if (!list) return;
      const m = d.js.branches[id - 1];
      for (const p of list) {
        const x = p % W, y = (p - x) / W, r = d.g1[p];
        wind(t - 3.0, m[0], m[1]);
        out[y * W + clampi(x + rnd(2.6 * ws * wd * r), 0, W - 1)] = src[p];
      }
    });
    // stars twinkle: every star has its own random, slow dips
    if (d.star.length) {
      const dips = d.js.stars, sv = this.sv, o8 = this.o8, s8 = this.s8, k8 = this.k8;
      sv.fill(-1);
      for (const p of d.star) {
        const lab = d.ids[p];
        let v = sv[lab];
        if (v < 0) {
          v = 0;
          for (const [c, wdh, dp] of dips[lab] || []) { const dd = Math.abs(((t - c + T / 2) % T + T) % T - T / 2); if (dd < wdh) v = Math.max(v, dp * 0.5 * (1 + Math.cos(Math.PI * dd / wdh))); }
          sv[lab] = v;
        }
        const bl = Math.min(1, 1.05 * v);
        for (let k = 0; k < 3; k++) o8[p * 4 + k] = rnd(s8[p * 4 + k] * (1 - bl) + k8[p * 4 + k] * bl);
        o8[p * 4 + 3] = 255;
      }
    }
    this.g.putImageData(this.img, 0, 0);
    return this.canvas;
  }
}

const animators = new Map(); // name -> Animator
// The picture to draw for `pic` (the picture a room or the intro would normally show). Returns `pic` itself when nothing animates (or while the data loads).
export function treeBg(name, pic, tick, on = EXTRA.on, gain = 1, wdir = null) {
  if (!on || !pic || !name) return pic;
  let a = animators.get(name);
  if (a === undefined) {
    animators.set(name, null);
    loadData(name).then((data) => { if (data) animators.set(name, new Animator(data)); });
    return pic;
  }
  if (!a || !a.setSource(pic)) return pic;
  const st = Math.floor(tick / STEP_TICKS);
  if (a.gain !== gain) { a.gain = gain; a.step = -1; }
  GAIN = gain; WDIR = wdir;
  try { return a.draw(EXTRA.weather ? st : st % T); } finally { GAIN = 1; WDIR = null; } // (never leave the snow wind settings on for the jungle) // (the weather never repeats, so it needs the running step count)
}
// the game's tree wind at a step (the FALL skin's leaves blow in the same wind as the trees): { s: strength 0..1.3, d: direction -1..1 }
const windOut = { s: 0, d: 0 };
export function windAt(u) { weather(u); windOut.s = ws; windOut.d = wd; return windOut; }
export const roomAnimName = (id) => (ANIM_ROOMS.has(id) ? `room_${id}` : null);

// how far the leaf at (x, y) of this room's picture is moved by the wind right now (the SNOW WIND effect keeps its bare patches on the swaying trees)
export const leafShift = { x: 0, y: 0 };
export function leafShiftAt(name, x, y) {
  const a = name && animators.get(name);
  if (!a || !a.dxf) { leafShift.x = 0; leafShift.y = 0; return leafShift; }
  const i = y * W + x; leafShift.x = rnd(a.dxf[i]); leafShift.y = rnd(a.dyf[i]); return leafShift;
}
