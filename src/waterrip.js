// Water movement for the water cells (the cells WATER FIX handles) when EXTRA ANIM is on, and the NEW submerged player sprites (ART new).
// The water is still, like an indoor pool: nothing flows. What moves:
//  * the picture's own dots wobble a pixel in broad soft patches (they swing back and forth in place),
//  * a slow shimmer never stops: soft light / dark swells and thin bright "caustic" lines (all from looped noise, so no grid or plaid), brighter and
//    livelier in shallow water, darker, slower and calmer in deep water, with sun glints twinkling here and there,
//  * now and then a faint drop ring (2 per loop) and, in deep water, a bubble pop (4 per loop),
//  * the walls: rings fade out before they reach a wall, and a soft light pulses along the wall edge,
//  * the player: a big splash (rings + flying droplets) when stepping into water, bigger for deep water, that leaves a patch of foam and droplets that
//    land as tiny rings; small ripples while wading (a few in deep water); a small ring when stepping out,
//  * with ART new: shallow = waist-deep with a foam line and a faint rippling mirror under him; deep = completely under (a dark shape, outward rings,
//    bubbles; damage without the oxygen adds a small burst of bubbles and a bright ring).
// Works on the finished picture (after WATER FIX) on the pixels WATER FIX counts as water, so it fits the old and new rooms, blue and grey.
// WATER MOTION (OPTIONS -> GRAPHICS): NORMAL or CALM (everything about 55%).
import { EXTRA } from './treeanim.js?v=mx5g0ii5';
import { isWaterRoom, waterKindAt, waterKindOfCell } from './water.js?v=mx5g0ii5';
import { PLAYER } from './config.js?v=mx5g0ii5';
export const RIP = { loopSteps: 180, shimmer: 0.07, lift: 5, calm: 0.55 }; // loopSteps: 12 s (one step = 4 ticks)
const EDGE_AMP = 1.5; // how strong the light along the wall edge is
const PAL = { // foam (l), mid (g), dark (k) per room art / water fix
  oldBlue: { l: [188, 188, 188], g: [0, 136, 136], k: [0, 64, 88] },
  newBlue: { l: [168, 216, 244], g: [22, 88, 160], k: [6, 26, 74] },
  grey: { l: [190, 190, 190], g: [117, 117, 117], k: [0, 0, 0] },
};
export const waterPal = (world) => (world.fixes && world.fixes.water === 'grey' ? PAL.grey : world.version && world.version.rooms === 'new' ? PAL.newBlue : PAL.oldBlue);
export const waterK = (world) => (world.fixes && world.fixes.motion === 'calm' ? RIP.calm : 1);

// smooth value noise that is periodic in time (no straight lines, no grid)
const hv = (ix, iy, it, seed) => { let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(it, 1103515245) ^ Math.imul(seed, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const sm = (a) => a * a * (3 - 2 * a);
function vnoise(x, y, t, sx, sy, TT, seed) {
  const u = x / sx, v = y / sy, ww = (t / RIP.loopSteps) * TT;
  const iu = Math.floor(u), iv = Math.floor(v), iw = Math.floor(ww);
  const fu = sm(u - iu), fv = sm(v - iv), fw = sm(ww - iw);
  const w0 = ((iw % TT) + TT) % TT, w1 = (w0 + 1) % TT, L2 = (a, b, c) => a + (b - a) * c;
  const sl = (wq) => L2(L2(hv(iu, iv, wq, seed), hv(iu + 1, iv, wq, seed), fu), L2(hv(iu, iv + 1, wq, seed), hv(iu + 1, iv + 1, wq, seed), fu), fv);
  return L2(sl(w0), sl(w1), fw);
}

export class WaterRipple {
  // base = { data, mask } the finished picture and the water mask; kmap = per pixel 0 / 1 shallow / 2 deep
  constructor(base, w, h, foam, kmap) {
    this.w = w; this.h = h; this.foam = foam; this.kmap = kmap;
    this.src = new Uint8ClampedArray(base.data); this.mask = base.mask;
    for (let i = 0; i < w * h; i++) if (!this.mask[i]) this.src[i * 4 + 3] = 0; // only the water pixels are drawn over the room
    this.idx = []; for (let i = 0; i < w * h; i++) if (this.mask[i]) this.idx.push(i);
    this.bx0 = w; this.bx1 = -1; this.by0 = h; this.by1 = -1; for (const i of this.idx) { const x = i % w, y = (i - x) / w; if (x < this.bx0) this.bx0 = x; if (x > this.bx1) this.bx1 = x; if (y < this.by0) this.by0 = y; if (y > this.by1) this.by1 = y; } // (the water's bounding box: a ring never needs to look outside it)
    this.out = new ImageData(w, h); this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.g = this.canvas.getContext('2d');
    // distance to the nearest non-water pixel (1 = a water pixel touching a wall), up to 9
    const ed = new Uint8Array(w * h); let q = [];
    for (const i of this.idx) { const x = i % w, y = (i - x) / w; if ((x > 0 && !this.mask[i - 1]) || (x < w - 1 && !this.mask[i + 1]) || (y > 0 && !this.mask[i - w]) || (y < h - 1 && !this.mask[i + w])) { ed[i] = 1; q.push(i); } }
    for (let d = 1; d < 9; d++) { const nq = []; for (const i of q) { const x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < w * (h - 1) ? i + w : -1]) if (j >= 0 && this.mask[j] && !ed[j]) { ed[j] = d + 1; nq.push(j); } } q = nq; }
    for (const i of this.idx) if (!ed[i]) ed[i] = 9;
    this.ed = ed;
    let seed = 4242; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const any = () => { const k = this.idx[Math.floor(rnd() * this.idx.length)]; return { x: k % w, y: Math.floor(k / w) }; };
    this.drops = []; // two faint drop rings per loop
    for (let i = 0; i < 2 && this.idx.length; i++) this.drops.push({ ...any(), t0: Math.round((i + 0.15 + 0.6 * rnd()) * RIP.loopSteps / 2) });
    this.pops = []; // four bubble pops per loop in the deep water
    const deep = this.idx.filter((i) => kmap[i] === 2);
    for (let i = 0; i < 4 && deep.length; i++) { const k = deep[Math.floor(rnd() * deep.length)]; this.pops.push({ x: k % w, y: Math.floor(k / w), t0: Math.round((i + 0.3 + 0.4 * rnd()) * RIP.loopSteps / 4) }); }
    this.hash = (x, y) => (Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663)) >>> 0;
  }

  // rings = [{ x, y, t0, power, life, speed, drops?, big? }] (t0 in steps); K = 1 normal, RIP.calm calm
  // The picture is worked out in pieces (so no single game frame has to spend 15 ms on it, which the sound would hear): start() prepares a frame,
  // work(n) does the next n water pixels and returns true when the picture (this.canvas) is finished. frame() does it all at once.
  frame(step, rings = [], K = 1) { this.start(step, rings, K); while (!this.work(1e9)); return this.canvas; }
  start(step, rings = [], K = 1) {
    const { w, h, src, mask, idx, out, kmap, ed } = this, o = out.data, L = RIP.loopSteps;
    const t = ((step % L) + L) % L;
    o.set(src);
    const level = new Float32Array(w * h);
    const ring = (cx, cy, age, power, life, speed) => {
      if (age < 0 || age >= life || power <= 0) return;
      power *= 0.55 + 0.45 * K;
      const r = 2 + age * speed, fade = Math.pow(1 - age / life, 1.3), R = Math.ceil(r + 6), amp = power * fade;
      const ya = Math.max(this.by0, Math.floor(cy - R)), yb = Math.min(this.by1, Math.ceil(cy + R)), xa = Math.max(this.bx0, Math.floor(cx - R)), xb = Math.min(this.bx1, Math.ceil(cx + R));
      if (yb < ya || xb < xa) return;
      const bw = xb - xa + 1, area = bw * (yb - ya + 1), viaList = this.idx.length < area, cnt = viaList ? this.idx.length : area; // (a small puddle: walk its own pixels instead of the ring's whole box)
      for (let n = 0; n < cnt; n++) {
        let x, y, i;
        if (viaList) { i = this.idx[n]; x = i % w; y = (i - x) / w; if (x < xa || x > xb || y < ya || y > yb) continue; } else { x = xa + (n % bw); y = ya + ((n / bw) | 0); i = y * w + x; if (!mask[i]) continue; }
        const dist = Math.hypot(x - cx, (y - cy) * 1.3);
        const d = Math.abs(dist - r), dt = Math.abs(dist - (r - 2.8)), d2 = Math.abs(dist - (r - 5.6));
        const a = amp * Math.min(1, (ed[i] - 1) / 6); // rings fade out before a wall
        if (d < 1.5) level[i] += a * (1 - d / 1.5) * 1.5;
        if (power >= 1.2 && dt < 1.4) level[i] -= a * 0.75 * (1 - dt / 1.4);
        if (power >= 3 && d2 < 1.3) level[i] += a * 0.35 * (1 - d2 / 1.3);
      }
    };
    const nDrops = Math.max(1, Math.round(2 * (0.4 + 0.6 * K))), nPops = Math.round(4 * K);
    for (let n = 0; n < nDrops && n < this.drops.length; n++) { const d = this.drops[n], age = ((t - d.t0) % L + L) % L; ring(d.x, d.y, age, 2.2, 36, 0.8); ring(d.x, d.y, age - 5, 1.3, 31, 0.75); }
    for (let n = 0; n < nPops && n < this.pops.length; n++) { const p = this.pops[n], age = ((t - p.t0) % L + L) % L; ring(p.x, p.y, age, 1.1, 14, 0.5); if (age < 2) level[p.y * w + p.x] += 3.5; }
    const dropInfo = (r, j) => { const a = (j / r.drops) * Math.PI * 2 + (j % 3) * 0.4, v = (0.45 + 0.25 * ((j * 7) % 5) / 4) * (r.big ? 1.3 : 1), up = (1.9 + 0.5 * (j % 4)) * (r.big ? 1.3 : 1); return { a, v, up }; };
    for (const r of rings) {
      ring(r.x, r.y, step - r.t0, r.power, r.life, r.speed);
      if (r.drops) for (let j = 0; j < r.drops; j++) { const { a, v, up } = dropInfo(r, j), la = Math.min(15, Math.round(up / 0.17)); ring(Math.round(r.x + Math.cos(a) * v * la * 1.8), Math.round(r.y + Math.sin(a) * v * la * 0.8), step - r.t0 - la, 1.3, 10, 0.45); } // droplets land as tiny rings
    }
    const glint = (x, y) => { for (let k = 0; k < 2; k++) { const hh = this.hash(x - k, y); if (hh % 97 === 0 && ((hh >>> 4) % 100) / 100 <= K) { const p = (hh >>> 8) % L, a = ((t - p) % L + L) % L; if (a < 6) return (k ? 2.2 : 3.4) * Math.sin(Math.PI * (a + 0.5) / 6); } } return 0; };
    const wobT = 0.4 + (1 - K) * 0.5;
    this.job = { step, rings, K, t, level, glint, wobT, dropInfo, pos: 0 };
  }
  work(n) {
    const { w, h, src, mask, idx, out, kmap, ed } = this, o = out.data, L = RIP.loopSteps, J = this.job;
    if (!J) return true;
    const { step, rings, K, t, level, glint, wobT, dropInfo } = J, end = Math.min(idx.length, J.pos + n);
    for (let ii = J.pos; ii < end; ii++) {
      const i = idx[ii];
      const x = i % w, y = (i - x) / w, kd = kmap[i];
      const vx = (vnoise(x, y, t, 11, 6, 6, 3) - 0.5) * 2, vy = (vnoise(x, y, t, 11, 6, 6, 4) - 0.5) * 2;
      const dx = vx > wobT ? 1 : vx < -wobT ? -1 : 0, dy = vy > wobT + 0.1 ? 1 : vy < -(wobT + 0.1) ? -1 : 0;
      let sx = x + dx, sy = y + dy; if (sx < 0 || sy < 0 || sx >= w || sy >= h || !mask[sy * w + sx]) { sx = x; sy = y; }
      const s = (sy * w + sx) * 4, q = i * 4;
      // shallow: livelier caustics, a little brighter; deep: calmer, slower, darker with a slow dark swell
      let sw = 1, ca = 1.45, TT = 6, off = 0.5, deepDark = 0;
      if (kd === 2) { sw = 0.7; ca = 0.45; TT = 3; off = -1.1; deepDark = vnoise(x, y, t, 40, 20, 3, 9) * 2.4; }
      const f = ((vnoise(x, y, t, 15, 7, TT, 1) - 0.5) * 2 + (vnoise(x, y, t, 7, 3.5, TT === 3 ? 3 : 9, 2) - 0.5)) * sw;
      const c = Math.pow(1 - Math.abs(2 * vnoise(x, y, t, 10, 5, TT, 5) - 1), 6);
      let lv = level[i] + (f * 1.8 + (c - 0.17) * 2.8 * ca) * K + glint(x, y) + off - deepDark;
      if (ed[i] === 1) lv += 1.6 * EDGE_AMP * vnoise(x, y, t, 6, 6, 6, 7) * K; // a soft light pulses along the wall edge
      const k = 1 + RIP.shimmer * lv, add = lv * RIP.lift;
      o[q] = src[s] * k + add; o[q + 1] = src[s + 1] * k + add; o[q + 2] = src[s + 2] * k + add * 1.2; o[q + 3] = 255;
    }
    J.pos = end;
    if (end < idx.length) return false;
    const F = this.foam, put = (px, py, c) => { if (px < 0 || py < 0 || px >= w || py >= h) return; const q = (py * w + px) * 4; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = 255; };
    for (const r of rings) {
      if (!r.drops) continue;
      const age = step - r.t0;
      if (age >= 4 && age <= 60) { // foam left behind by a splash, thinning out
        const R = r.big ? 10 : 7;
        for (let y = r.y - R; y <= r.y + R; y++) for (let x = Math.round(r.x - R * 1.6); x <= r.x + R * 1.6; x++) {
          const i = y * w + x; if (x < 0 || y < 0 || x >= w || y >= h || !mask[i]) continue;
          const dd = Math.hypot((x - r.x) / 1.6, (y - r.y) * 1.2) / R; if (dd > 1) continue;
          if (this.hash(x * 3 + Math.floor(age / 4), y) % 1000 / 1000 < 0.55 * Math.pow(1 - age / 60, 1.4) * (1 - dd) * (0.55 + 0.45 * K)) put(x, y, F);
        }
      }
      if (age >= 0 && age < 16) for (let j = 0; j < r.drops; j++) { // the flying droplets
        const { a, v, up } = dropInfo(r, j);
        put(Math.round(r.x + Math.cos(a) * v * age * 1.8), Math.round(r.y + Math.sin(a) * v * age * 0.8 - (up * age - 0.17 * age * age)), F);
      }
    }
    this.g.putImageData(out, 0, 0);
    this.job = null;
    return true;
  }
}

// ---- the NEW submerged player (ART new) ----
// ctx: the room picture; drawBody(ctx) draws the standing sprite as usual; step = animation step (4 ticks); pal = waterPal(world); hurts = steps when deep water hurt him
export function drawSubmergedNew(ctx, p, kind, step, pal, drawBody, yFeet, hurts = []) {
  const tmp = (drawSubmergedNew._c = drawSubmergedNew._c || document.createElement('canvas'));
  tmp.width = 64; tmp.height = 64;
  const g = tmp.getContext('2d'); g.imageSmoothingEnabled = false;
  const col = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const X = Math.round(p.x);
  const plot = (px, py, c) => { ctx.fillStyle = col(c); ctx.fillRect(px, py, 1, 1); };
  const body = (rows) => {
    g.save(); g.translate(32 - p.x, 8 - (yFeet - 32));
    const wk = p.walking; p.walking = false; drawBody(g); p.walking = wk;
    g.restore();
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.fillRect(0, 0, 64, 8 + rows); g.globalCompositeOperation = 'source-over';
  };
  if (kind === 1) {
    const off = [8, 9][Math.floor(step / 4) % 2], top = yFeet - 32 + off, y0 = top + 16; // the waterline = the bottom edge of the 16 rows shown
    body(16);
    g.globalCompositeOperation = 'source-atop'; // wet: the lowest rows take on the water's colour (only on the body's own pixels)
    [[8 + 12, 0.18], [8 + 13, 0.32], [8 + 14, 0.5], [8 + 15, 0.68]].forEach(([yy, a]) => { g.fillStyle = col(pal.g, a); g.fillRect(0, yy, 64, 1); });
    g.globalCompositeOperation = 'source-over';
    // the mirror: the body's lowest rows flipped under the waterline, tinted like the water, rippling sideways, fading
    const rt = (drawSubmergedNew._r = drawSubmergedNew._r || document.createElement('canvas')); rt.width = 64; rt.height = 1;
    const rg = rt.getContext('2d');
    for (let r = 0; r < 9; r++) {
      const dx = Math.round(Math.sin(r * 0.9 + step * 0.5));
      rg.globalCompositeOperation = 'source-over'; rg.clearRect(0, 0, 64, 1); rg.drawImage(tmp, 0, 8 + 15 - r, 64, 1, 0, 0, 64, 1);
      rg.globalCompositeOperation = 'source-atop'; rg.fillStyle = col(pal.g, 0.55); rg.fillRect(0, 0, 64, 1);
      ctx.globalAlpha = 0.3 * (1 - r / 14.4) * 1.5; ctx.drawImage(rt, X - 32 + dx, y0 + 1 + r); ctx.globalAlpha = 1;
    }
    ctx.drawImage(tmp, X - 32, top - 8);
    for (let i = -10; i <= 10; i++) { // the waterline: a broken foam line with a trough below it, drifting a pixel every step
      const edge = Math.abs(i) / 10, wave = ((i + Math.floor(step / 2) * (i < 0 ? -1 : 1)) % 5 + 5) % 5;
      if (wave < 3 && edge < 0.95) plot(X + i, y0 - 1, edge > 0.6 ? pal.g : pal.l);
      if (((i + 2 + Math.floor(step / 3)) % 4 + 4) % 4 < 2 && edge < 0.8) plot(X + i, y0, pal.l);
      if (((i + Math.floor(step / 2)) % 6 + 6) % 6 < 2 && edge < 0.65) plot(X + i, y0 + 1, pal.g);
    }
    return;
  }
  // deep: completely under water: a soft dark shape under the surface, rings that only ever move OUTWARD and dissolve, a few bubbles rising
  const cy = Math.round(yFeet - 4);
  for (let yy = -3; yy <= 3; yy++) for (let xx = -7; xx <= 7; xx++) if ((xx / 6.5) ** 2 + (yy / 2.8) ** 2 <= 1 && (xx + yy + Math.floor(step / 6)) % 3 !== 0) { ctx.fillStyle = col(pal.k, 0.55); ctx.fillRect(X + xx, cy + yy, 1, 1); }
  const ringPx = (rx, c, keep = 1, seed = 0, flat = 0.42) => {
    const ry = rx * flat;
    for (let q = 0; q < 64; q++) {
      if (keep < 1 && ((q * 2654435761 + seed * 97) >>> 0) % 1000 / 1000 >= keep) continue;
      const th = (q / 64) * Math.PI * 2;
      plot(Math.round(X + Math.cos(th) * rx), Math.round(cy + Math.sin(th) * ry), c);
    }
  };
  for (let j = 0; j < 2; j++) { // an outward ring every 10 steps, each lives 20 steps (radius 4.5 -> 13)
    const age = (step + j * 10) % 20, r = 4.5 + age * 0.42, f = age / 20;
    ringPx(r, f < 0.7 ? pal.l : pal.g, Math.pow(1 - f, 0.7) * 1.05 + 0.04, j);
  }
  [[-3, 0], [2, 6], [5, 12]].forEach(([dx, off]) => { const a = (step + off) % 18; if (a < 12) plot(X + dx + (a % 6 < 3 ? 0 : 1), Math.round(cy - 1 - a * 0.7), pal.l); });
  for (const hs of hurts) { // damage (no oxygen): a few small bubbles and a bright ring
    const age = step - hs; if (age < 0 || age > 22) continue;
    for (let j = 0; j < 4; j++) {
      const a = age - ((j * 5) % 12) * 0.2; if (a < 0 || a > 12) continue;
      const bx = X + Math.round(((j * 7) % 9) - 4 + Math.sin(a * 0.7 + j) * 1.2), by = Math.round(cy - 2 - a * 0.9 - (j % 3));
      ctx.fillStyle = col(pal.k); ctx.fillRect(bx + 1, by, 1, 2); ctx.fillRect(bx, by + 1, 1, 1);
      ctx.fillStyle = col(pal.l); ctx.fillRect(bx, by, 1, 1);
      if (a > 9) { plot(bx + 1, by, pal.g); plot(bx - 1, by, pal.g); }
    }
    if (age < 10) ringPx(3 + age * 1.1, age < 5 ? [255, 255, 255] : pal.l, 1 - age / 12, 9, 0.45);
  }
}

// ---- in the room: the moving water, over the finished picture (call right after drawWaterFix). key = where the state is kept on the room (the
// GRAPHICS preview keeps its own so it never mixes with the game's) ----
export function drawWaterMotion(ctx, world, room, key = 'waterRip') {
  if ((world.fixes && world.fixes.motion === 'off') || world.editor || !isWaterRoom(room) || !room.bg) return;
  const wf = room.waterFix;
  if (!wf || !wf.canvas) return;
  const grey = Boolean(world.fixes && world.fixes.water === 'grey'), pal = waterPal(world), K = waterK(world);
  let st = room[key];
  if (!st || st.bg !== room.bg || st.wfc !== wf.canvas || st.grey !== grey || st.pal !== pal) {
    try {
      const w = room.bg.width, h = room.bg.height;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(room.bg, 0, 0);
      if (!grey) g.drawImage(wf.canvas, 0, 0);
      const base = g.getImageData(0, 0, w, h).data;
      const m = wf.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
      const mask = new Uint8Array(w * h), kmap = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) if (m[i * 4 + 3]) { mask[i] = 1; const x = i % w; kmap[i] = waterKindOfCell(room, x >> 3, ((i - x) / w) >> 3) || 1; }
      st = room[key] = { bg: room.bg, wfc: wf.canvas, grey, pal, rip: new WaterRipple({ data: base, mask }, w, h, pal.l, kmap), rings: [], kind: 0, lastWade: -99, key: '', lastTick: -99 };
    } catch (e) { room[key] = { bg: room.bg, wfc: wf.canvas, grey, pal, rip: null, rings: [] }; return; }
  }
  if (!st.rip) return;
  const step = Math.floor(world.tickN / 4), p = world.player;
  const fresh = world.tickN - st.lastTick > 8 || world.tickN < st.lastTick; // just came into the room (or the game was paused a while): no splash for where you already stand
  st.lastTick = world.tickN;
  if (fresh) st.rings = [];
  if (p && !p.dead && room === world.room) {
    const k = waterKindAt(world, p), x = Math.round(p.x), y = Math.round(p.y + PLAYER.drawOffsetY - 2);
    if (fresh) { st.kind = k; st.lastWade = step; }
    else if (k > st.kind) { // stepping in: a big splash (deep: bigger), three rings and flying droplets
      const big = k === 2;
      for (let j = 0; j < 3; j++) st.rings.push({ x, y, t0: step + j * 4, power: (big ? 5 : 3.6) - j * 0.9, life: (big ? 46 : 38) - j * 4, speed: big ? 1.25 : 1.05 });
      st.rings.push({ x, y, t0: step, power: 0, life: 60, speed: 0, drops: big ? 14 : 9, big });
      st.lastWade = step;
    } else if (k < st.kind) { // stepping out: a small ring
      st.rings.push({ x, y, t0: step, power: 2, life: 24, speed: 0.9 }, { x, y, t0: step + 5, power: 1.3, life: 20, speed: 0.8 });
    } else if (k > 0 && p.walking && step - st.lastWade >= (k === 1 ? 4 : 6)) { // wading: the displaced water ripples out
      st.lastWade = step;
      st.rings.push({ x, y, t0: step, power: k === 1 ? 2.2 : 1.5, life: k === 1 ? 26 : 22, speed: 0.85 });
    }
    st.kind = k;
  }
  st.rings = st.rings.filter((r) => step - r.t0 < Math.max(r.life, 16) + 2);
  const sig = `${step}:${st.rings.length}:${st.rings.length ? st.rings[st.rings.length - 1].t0 : 0}:${K}`;
  if (!st.rip.job && sig !== st.key) { const first = st.key === ''; st.key = sig; st.rip.start(step, st.rings, K); if (first) while (!st.rip.work(1e9)); } // (a new frame is worked out in four pieces over the next four game frames; the one on show stays until it is finished)
  if (st.rip.job) st.rip.work(Math.ceil(st.rip.idx.length / 4));
  ctx.drawImage(st.rip.canvas, 0, 0);
}
