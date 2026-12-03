// SPRING skin (OPTIONS -> GRAPHICS -> MAP SKIN -> SPRING, or SEASONAL in March - May): a rainy, windy, dreary spring in the outdoor rooms.
// What it does (all of it only while MAP SKIN is SPRING, in the outdoor rooms; see isSpringWeatherRoom in src/snow.js):
//   * the pictures are the normal ones, toned darker, the sky a dull grey (new art: a colour pass; old art: a fixed colour table), the trees sway in a stronger wind;
//   * WIND: four strengths (DEFAULT, SPRING, STORMY, GALE: the last two are new and only here) that change on their own; they all ride on the tree wind of src/treeanim.js;
//   * RAIN: a thick, even, faint curtain behind everybody plus fewer, brighter streaks in front; both lean with the wind; some drops land and splash;
//   * LIGHTNING: a soft flash (0.16 s rise, one softer echo, never faster than 2 a second, rare) that mostly lights the sky, brightens the rain and the ponchos;
//   * PUDDLES on the road: small ones (a reflection only) and big ones (the water motion of the water rooms + reflections of whoever stands near); the rain makes rings,
//     walking in makes splashes and rings, stepping out leaves drips and damp footprints for a while (the same drops as src/wetfeet.js);
//   * the player is a little damp (a darker palette) and drips from the edge of his body; the GUARDS wear a dark olive rain poncho blown by the tree wind
//     (art: assets/sprites/enemies/guard_spring, tools/make-spring-guards.py; the dogs wear nothing);
//   * SOUND (made in the browser, no files): a soft rain bed, a very quiet breeze and thunder after each flash, all scaled by the SFX VOLUME.
// The preview this was approved from: the Spring Season Lab (artifact). Nothing here changes the other skins.
import { windAt, STEP_TICKS, treeBg, roomAnimName, EXTRA } from './treeanim.js?v=mx86y55h';
import { WaterRipple } from './waterrip.js?v=mx86y55h';
import { loadImage } from './assets.js?v=mx86y55h';
import { VERSION } from './versions.js?v=mx86y55h';
import { isSpringWeatherRoom } from './snow.js?v=mx86y55h';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const TAU = Math.PI * 2;

// the look (the values the preview was approved with)
const LOOK = { dark: 0.62, sky: 0.5, rain: 1, flash: 0.6 };
// wind strengths: L multiplies the tree wind, gain is the tree sway, base is the wind that is always there
export const LV = {
  def: { L: 1, gain: 1, base: 0 },
  spring: { L: 1.5, gain: 1.5, base: 0.12 },
  storm: { L: 2.1, gain: 2.1, base: 0.3 },
  gale: { L: 3, gain: 2.8, base: 0.5 },
};
const S = { rd: 0, rdT: 1, flipT: 0, cur: { ...LV.spring }, key: 'spring', keyT: 0, s: 0, d: 0, s2: 0, FL: 0, boltT: -99, nextBolt: 0, lastTick: -1, roomId: null, drops: [], splashes: [], hitAcc: 0, seed: 1, bg: null };
let rndSeed = 11;
const rnd = () => { rndSeed = (rndSeed * 1664525 + 1013904223) >>> 0; return rndSeed / 4294967296; };

export const springActive = (world, room = world.room) => !!(world && world.mapSkin === 'spring' && room && room.bg && !world.editor && isSpringWeatherRoom(room.id));
const tSec = (world) => world.animTicks / 60;

// ---------------------------------------------------------------- per room data
const SC = mk(256, 192); const SG = SC.getContext('2d', { willReadFrequently: true });
const OLDMAP = new Map([[0x005000, [0, 44, 14]], [0x009400, [10, 92, 30]], [0xc84c0c, [116, 54, 20]]]);
function scan(R, pic, w, h) {
  const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pic, 0, 0); const d = x.getImageData(0, 0, w, h).data;
  const dd = new Uint8Array(w * h), sk = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    if (r > g + 14 && r > b + 40 && r > 130 && g > 70) dd[i] = 1;
    const skyLike = R.old ? r + g + b < 40 : b >= g + 6 && b >= r + 10 && r < 70 && g < 95;
    if (skyLike) sk[i] = 1;
  }
  const sk2 = sk.slice(); // stars: bright pixels with sky around them
  for (let y = 2; y < h - 2; y++) for (let xx = 2; xx < w - 2; xx++) {
    const i = y * w + xx; if (sk[i]) continue; const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    if (r > 120 && g > 120 && b > 120) { let k = 0; for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) k += sk[(y + j) * w + xx + q]; if (k >= 14) sk2[i] = 1; }
  }
  const reg = new Uint8Array(w * h), stack = [];
  for (let xx = 0; xx < w; xx++) for (let y = 0; y < 4; y++) if (sk2[y * w + xx] && !reg[y * w + xx]) { reg[y * w + xx] = 1; stack.push(y * w + xx); }
  while (stack.length) {
    const i = stack.pop(), x0 = i % w, y0 = (i - x0) / w;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x1 = x0 + a, y1 = y0 + b; if (x1 < 0 || y1 < 0 || x1 >= w || y1 >= h) continue; const j = y1 * w + x1; if (sk2[j] && !reg[j]) { reg[j] = 1; stack.push(j); } }
  }
  let cnt = 0; for (let i = 0; i < w * h; i++) cnt += reg[i];
  R.hasSky = cnt > 600;
  let reg2 = reg;
  if (R.old && R.hasSky) { // the old sky is pure black like the shading in the trees: keep only the places that are solid black around (no leaks into the leaves)
    reg2 = new Uint8Array(w * h);
    for (let y = 2; y < h - 2; y++) for (let xx = 2; xx < w - 2; xx++) { if (!reg[y * w + xx]) continue; let k = 0; for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) k += reg[(y + j) * w + xx + q]; if (k >= 21) reg2[y * w + xx] = 1; }
  }
  R.skyM = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { if (!R.hasSky) break; let on = 0; for (let j = -1; j <= 1 && !on; j++) for (let q = -1; q <= 1; q++) { const y1 = y + j, x1 = xx + q; if (y1 >= 0 && x1 >= 0 && y1 < h && x1 < w && reg2[y1 * w + x1]) { on = 1; break; } } R.skyM[y * w + xx] = on; }
  R.dirt = new Uint8Array(w * h);
  for (let y = 2; y < h - 2; y++) for (let xx = 2; xx < w - 2; xx++) { let k = 0; for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) k += dd[(y + j) * w + xx + q]; R.dirt[y * w + xx] = k >= 14 ? 1 : 0; }
}

// the toned picture: draws pic onto SC, returns SC (shared: copy it if you keep it)
function tone(R, pic, f) {
  const w = R.w, h = R.h; if (SC.width !== w || SC.height !== h) { SC.width = w; SC.height = h; }
  SG.drawImage(pic, 0, 0);
  const im = SG.getImageData(0, 0, w, h), d = im.data;
  const D = LOOK.dark, mR = 1 - 0.66 * D, mG = 1 - 0.56 * D, mB = 1 - 0.46 * D, sd = 1 - LOOK.sky * 0.55;
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  if (R.skyFrac === undefined) { let n = 0; if (R.skyM) for (let i = 0; i < w * h; i++) if (R.skyM[i]) n++; R.skyFrac = n / (w * h); }
  const ng = 1 + 1.6 * clamp(1 - R.skyFrac / 0.25, 0, 1); // rooms with little sky: the flash lights the trees and the ground more, so it still shows
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    let r = d[p], g = d[p + 1], b = d[p + 2];
    if (!d[p + 3]) continue;
    if (R.old) {
      if (R.skyM[i] && (r + g + b < 40 || (r > 110 && g > 110 && b > 110))) {
        if (r + g + b < 40) { r = 30; g = 32; b = 38; } else { r = 150; g = 156; b = 166; }
        if (f > 0) { const k = clamp(f * 0.9, 0, 1); r = lerp(r, 150, k); g = lerp(g, 156, k); b = lerp(b, 170, k); }
      } else {
        const m = OLDMAP.get((r << 16) | (g << 8) | b);
        if (m) { r = m[0]; g = m[1]; b = m[2]; } else if (r + g + b > 0) { r *= 0.6; g *= 0.6; b *= 0.62; }
        if (f > 0) { const q = f * ng; r = r * (1 + 0.16 * q) + 7 * q; g = g * (1 + 0.16 * q) + 8 * q; b = b * (1 + 0.17 * q) + 11 * q; }
      }
    } else if (R.skyM[i] && ((b >= g + 6 && b >= r + 10 && r < 70 && g < 95) || (r > 110 && g > 110 && b > 110 && Math.abs(r - b) < 60))) {
      const l = lum(r, g, b), c = (l > 90 ? l * 0.6 + 14 : l * 1.1 + 36) * sd; r = c; g = c + 1; b = c + 3;
      if (f > 0) { const k = clamp(f * 0.9, 0, 1); r = lerp(r, 172, k); g = lerp(g, 178, k); b = lerp(b, 192, k); }
    } else {
      const l = lum(r, g, b); r = lerp(r, l, 0.3) * mR; g = lerp(g, l, 0.3) * mG; b = lerp(b, l, 0.3) * mB;
      if (f > 0) { const q = f * ng; r = r * (1 + 0.16 * q) + 7 * q; g = g * (1 + 0.16 * q) + 8 * q; b = b * (1 + 0.17 * q) + 11 * q; }
    }
    d[p] = r; d[p + 1] = g; d[p + 2] = b;
  }
  SG.putImageData(im, 0, 0);
  return SC;
}

const isD = (R, x, y) => x >= 0 && y >= 0 && x < R.w && y < R.h && R.dirt[(y | 0) * R.w + (x | 0)] === 1;
const PALP = { l: [128, 144, 164] };
// PUDDLE STYLE: nes = the OLD art's puddles are drawn with three flat colours and a slower, steppier ripple (like an NES game); outline = a partial dark pixel outline round every puddle (both arts)
export const PUD = { nes: true, outline: 'both' }; // outline: false | 'line' | 'blend' | 'both'
const pud = () => (typeof window !== 'undefined' && window.__pud) || PUD;
const NES_C = [[30, 32, 38], [84, 90, 104], [150, 156, 166]];
function shapeMask(R, M, cx, cy, rx, ry) {
  const p1 = rnd() * 6.28, p2 = rnd() * 6.28, a = 0.12 + rnd() * 0.12, b = 0.08 + rnd() * 0.1; let n = 0;
  for (let y = Math.floor(cy - ry * 1.5); y <= cy + ry * 1.5; y++) for (let x = Math.floor(cx - rx * 1.5); x <= cx + rx * 1.5; x++) {
    if (x < 0 || y < 0 || x >= R.w || y >= R.h) continue; const ex = (x - cx) / rx, ey = (y - cy) / ry, e = ex * ex + ey * ey, th = Math.atan2(ey, ex), lim = Math.pow(1 + a * Math.sin(2 * th + p1) + b * Math.sin(3 * th + p2), 2);
    if (e < lim * 0.92 && isD(R, x, y)) { M[y * R.w + x] = 1; n++; }
  }
  return n;
}
function genPuddles(R, still) {
  const w = R.w, h = R.h; R.puds = []; R.bigM = new Uint8Array(w * h); R.smallM = new Uint8Array(w * h);
  const tryAdd = (big) => {
    for (let k = 0; k < 500; k++) {
      const rx = big ? 13 + rnd() * 9 : 2.6 + rnd() * 2.4, ry = big ? rx * (0.4 + rnd() * 0.14) : rx * (0.4 + rnd() * 0.15), x = 16 + rnd() * (w - 32), y = 40 + rnd() * (h - 56);
      let ok = true; for (let a = 0; a < 8 && ok; a++) { const q = a * 0.785; if (!isD(R, x + Math.cos(q) * rx * 1.15, y + Math.sin(q) * ry * 1.15)) ok = false; }
      if (!ok || !isD(R, x, y)) continue; if (R.puds.some((p) => Math.hypot((p.x - x) / (p.rx + rx), ((p.y - y) / (p.ry + ry)) * 1.4) < 1.5)) continue;
      const M = big ? R.bigM : R.smallM; if (shapeMask(R, M, x, y, rx, ry) < 6) continue; R.puds.push({ x, y, rx, ry, big }); return true;
    }
    return false;
  };
  const nb = 2 + ((rnd() * 2) | 0), ns = 6 + ((rnd() * 5) | 0); for (let i = 0; i < nb; i++) tryAdd(true); for (let i = 0; i < ns; i++) tryAdd(false);
  R.anyM = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) R.anyM[i] = R.bigM[i] | R.smallM[i];
  R.anyC = mk(w, h); { const x = R.anyC.getContext('2d'), im = x.createImageData(w, h); for (let i = 0; i < w * h; i++) if (R.anyM[i]) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }
  { // the partial dark outline: pixels just outside a puddle, most of them along its top edge, fewer at the sides, few along the bottom
    R.outC = mk(w, h); const og = R.outC.getContext('2d'), oi = og.createImageData(w, h), od = oi.data, col = R.old ? [0, 0, 0, 255] : [6, 8, 14, 215];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (R.anyM[i]) continue;
      const below = y < h - 1 && R.anyM[i + w], above = y > 0 && R.anyM[i - w], side = (x > 0 && R.anyM[i - 1]) || (x < w - 1 && R.anyM[i + 1]);
      const p = below ? 0.9 : side ? 0.55 : above ? 0.3 : 0; if (!p) continue;
      if (hash(x, y, 77) < p) { od[i * 4] = col[0]; od[i * 4 + 1] = col[1]; od[i * 4 + 2] = col[2]; od[i * 4 + 3] = col[3]; }
    }
    og.putImageData(oi, 0, 0);
    // the soft alternative: the puddle's own outermost pixels, darkened part-way so the water melts into the ground
    R.blendC = mk(w, h); const bg = R.blendC.getContext('2d'), bi = bg.createImageData(w, h), bd = bi.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!R.anyM[i]) continue;
      const e = (x === 0 || !R.anyM[i - 1]) || (x === w - 1 || !R.anyM[i + 1]) || (y === 0 || !R.anyM[i - w]) || (y === h - 1 || !R.anyM[i + w]);
      if (e && hash(x, y, 91) < 0.7) { bd[i * 4] = 40; bd[i * 4 + 1] = 28; bd[i * 4 + 2] = 22; bd[i * 4 + 3] = R.old ? 255 : 140; }
    }
    bg.putImageData(bi, 0, 0);
  }
  const sim = still.data;
  const mkW = (M) => {
    const data = new Uint8ClampedArray(w * h * 4), idx = [];
    for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) {
      const i = y * w + x2; if (!M[i]) continue; idx.push(i);
      let top = y; while (top > 0 && M[(top - 1) * w + x2]) top--; const sy = clamp(2 * top - y - 1, 0, h - 1), q = (sy * w + x2) * 4;
      const sky = [58, 70, 92], f = 0.62; data[i * 4] = lerp(sky[0], sim[q], 0.4) * f + 6; data[i * 4 + 1] = lerp(sky[1], sim[q + 1], 0.4) * f + 9; data[i * 4 + 2] = lerp(sky[2], sim[q + 2], 0.4) * f + 16; data[i * 4 + 3] = 255;
    }
    const kmap = new Uint8Array(w * h); for (const i of idx) kmap[i] = 1;
    return { w: idx.length ? new WaterRipple({ data, mask: M }, w, h, PALP.l, kmap) : null, idx };
  };
  const bw = mkW(R.bigM), sw = mkW(R.smallM); R.bigW = bw.w; R.bigIdx = bw.idx; R.smallW = sw.w; R.smallIdx = sw.idx; R.bigR = []; R.smallR = [];
}
const puddleAt = (R, x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= R.w || y >= R.h) return 0; const i = y * R.w + x; return R.bigM[i] ? 2 : R.smallM[i] ? 1 : 0; };
function addRing(R, x, y, step, o) { (puddleAt(R, x, y) === 2 ? R.bigR : R.smallR).push({ x: Math.round(x), y: Math.round(y), t0: step, power: o.power, life: o.life, speed: o.speed, drops: o.drops, big: !!o.big }); }

function prepare(world, room) {
  const w = room.bg.width, h = room.bg.height, R = { w, h, old: !(world.version && world.version.rooms === 'new'), id: room.id, picKey: '', pic: null };
  scan(R, room.bg, w, h);
  rndSeed = (room.id * 7919 + 13 + ((world.springSeed || 0) * 104729)) >>> 0 || 11;
  const still = (tone(R, room.bg, 0), SG.getImageData(0, 0, w, h));
  genPuddles(R, still);
  room.spring = R; return R;
}
const dataOfRoom = (world, room) => { if (!room.spring || room.spring.old !== !(world.version && world.version.rooms === 'new') || room.spring.w !== room.bg.width) prepare(world, room); return room.spring; };

// ---------------------------------------------------------------- the picture of the room
export function springPic(world, room) {
  const R = dataOfRoom(world, room), step = Math.floor(world.animTicks / STEP_TICKS), fq = Math.round(S.FL * 40);
  const key = `${step}|${fq}|${Math.round(S.cur.gain * 20)}|${EXTRA.on ? 1 : 0}`;
  if (R.pic && R.picKey === key) return R.pic;
  const base = EXTRA.on ? treeBg(roomAnimName(room.id), room.bg, world.animTicks, true, Math.round(S.cur.gain * 20) / 20) : room.bg;
  const c = tone(R, base, S.FL);
  if (!R.pic) R.pic = mk(R.w, R.h);
  const g = R.pic.getContext('2d'); g.clearRect(0, 0, R.w, R.h); g.drawImage(c, 0, 0); R.picKey = key; return R.pic;
}
export function springReset(world) { for (const r of world.rooms.values()) delete r.spring; world.springSeed = (world.springSeed || 0) + 1; S.drops = []; S.splashes = []; }

// ---------------------------------------------------------------- wind + lightning + rain (once per drawn frame)
const ES = new WeakMap();
const newWet = () => ({ kind: 0, start: -999, lastTick: -99, nextDrip: 0, lastStep: -99, foot: 0, drops: [], stains: [], prints: [], fx: [] });
const stOf = (e) => { let s = ES.get(e); if (!s) { s = { wet: newWet(), pk: 0, rt: -99, pkk: 0 }; ES.set(e, s); } return s; };
const BG = []; { let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1100; i++) BG.push({ x: r(), y: r(), v: 170 + r() * 40, L: 3 + ((r() * 3) | 0), a: Math.round((0.13 + r() * 0.1) * 255) / 255 }); }
const BGG = new Map(); BG.forEach((b, i) => { const k = Math.round(b.a * 255); if (!BGG.has(k)) BGG.set(k, []); BGG.get(k).push(i); }); // the curtain's streaks grouped by their brightness: one fill per brightness (the same picture, far fewer draw calls)
const A8 = Array.from({ length: 256 }, (_, i) => []); const fillA = (ctx, rgb, a) => { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fill(); };
const rainSlant = () => clamp(S.rd * (0.12 + 0.5 * Math.min(1, S.s2 / 1.5) + 0.1 * Math.max(0, S.s2 - 1.5)), -0.95, 0.95);
const boltAmount = (tt) => {
  const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const p1 = tt < 0 ? 0 : tt < 0.16 ? sm(tt / 0.16) : Math.exp(-(tt - 0.16) / 0.28);
  const t2 = tt - 0.6, p2 = t2 < 0 ? 0 : 0.55 * (t2 < 0.2 ? sm(t2 / 0.2) : Math.exp(-(t2 - 0.2) / 0.3));
  return Math.max(p1, p2) * (tt > 1.6 ? 0 : 1);
};
function pickGround(R) {
  if (rnd() < 0.5 && (R.bigIdx.length || R.smallIdx.length)) { const useBig = R.bigIdx.length && (!R.smallIdx.length || rnd() < 0.7), A = useBig ? R.bigIdx : R.smallIdx, i = A[(rnd() * A.length) | 0]; return [i % R.w, (i / R.w) | 0]; }
  for (let k = 0; k < 20; k++) { const x = rnd() * R.w, y = R.hasSky ? clamp(rnd() * R.h, 80, R.h - 2) : rnd() * R.h; if (!R.skyM[(y | 0) * R.w + (x | 0)]) return [x, y]; }
  return [rnd() * R.w, R.h - 8 + rnd() * 6];
}
function tick(world, room) {
  if (S.lastTick === world.animTicks) return;
  const dt = Math.min(0.05, Math.max(1, world.animTicks - S.lastTick) / 60); S.lastTick = world.animTicks;
  const t = tSec(world), R = room.spring;
  if (S.roomId !== room.id) { S.roomId = room.id; S.drops = []; S.splashes = []; S.hitAcc = 0; if (S.nextBolt < t + 6) S.nextBolt = t + 8 + Math.random() * 20; }
  // wind: wanders between the four strengths
  if (t > S.keyT) { const r = Math.random(); S.key = r < 0.06 ? 'def' : r < 0.5 ? 'spring' : r < 0.85 ? 'storm' : 'gale'; S.keyT = t + 25 + Math.random() * 45; }
  const tg = LV[S.key]; for (const k of ['L', 'gain', 'base']) S.cur[k] += (tg[k] - S.cur[k]) * Math.min(1, dt * 0.5);
  const w = windAt(Math.floor(world.animTicks / STEP_TICKS)); S.s = w.s; S.d = w.d; S.s2 = clamp(w.s * S.cur.L + S.cur.base, 0, 3.4);
  // the rain keeps its lean: it only turns round after the wind has blown the other way for a long while (40 s), and then turns slowly
  { const wdn = Math.sign(S.d) || S.rdT; if (Math.abs(S.d) > 0.3 && wdn !== S.rdT) { S.flipT += dt; if (S.flipT > 40) { S.rdT = wdn; S.flipT = 0; } } else S.flipT = Math.max(0, S.flipT - dt); S.rd += (S.rdT * clamp(Math.abs(S.d), 0.55, 1) - S.rd) * Math.min(1, dt * 0.35); }
  // lightning: rare, soft
  if (t > S.nextBolt) { S.boltT = t; S.nextBolt = t + 25 + Math.random() * 40; thunder(world); }
  S.FL = clamp(boltAmount(t - S.boltT) * LOOK.flash * 1.25, 0, 1);
  // rain
  const sl = rainSlant(), amt = LOOK.rain, step = Math.floor(t * 15);
  S.hitAcc += dt * amt * (60 + 16 * S.s2);
  while (S.hitAcc >= 1) { S.hitAcc--; const [tx, ty] = pickGround(R), hh = 45 + rnd() * 55, vy = 190 + rnd() * 50; S.drops.push({ x: tx - sl * hh, y: ty - hh, vy, sl, z: 1, land: [tx, ty] }); }
  const want = Math.round(115 * amt * (1 + 0.3 * S.s2)); let nAmb = 0; for (const d of S.drops) if (!d.land) nAmb++;
  for (let k = nAmb; k < want && k < nAmb + 12; k++) { const z = rnd() < 0.8 ? 0.3 + rnd() * 0.3 : 0.85 + rnd() * 0.15, vy = (150 + rnd() * 70) * z; S.drops.push({ x: -20 + rnd() * (R.w + 40) - sl * R.h * 0.5, y: -8 - rnd() * 10, vy, sl, z, end: R.h * (0.45 + rnd() * 0.7) }); }
  for (let i = S.drops.length - 1; i >= 0; i--) {
    const d = S.drops[i]; d.y += d.vy * dt; d.sl = sl; // every drop leans the way the rain leans NOW (so no streak ever points against the flow)
    if (d.land) d.x = d.land[0] - sl * (d.land[1] - d.y); else d.x += d.vy * dt * sl;
    if (d.land) {
      if (d.y >= d.land[1]) {
        const x = Math.round(d.land[0]), y = Math.round(d.land[1]), k = puddleAt(R, x, y);
        if (k) { addRing(R, x, y - 1, step, { power: k === 2 ? 1.7 : 1.1, life: k === 2 ? 26 : 20, speed: 0.72 }); S.splashes.push({ x, y, age: 0, k }); }
        else if (!(R.hasSky && R.skyM[y * R.w + x]) && y > 6) S.splashes.push({ x, y, age: 0, k: 0 });
        S.drops.splice(i, 1);
      }
    } else if (d.y > d.end || d.x < -30 || d.x > R.w + 30) S.drops.splice(i, 1);
  }
  for (let i = S.splashes.length - 1; i >= 0; i--) { S.splashes[i].age += dt; if (S.splashes[i].age > 0.22) S.splashes.splice(i, 1); }
  if (R.bigR.length > 70) R.bigR.splice(0, R.bigR.length - 70); if (R.smallR.length > 50) R.smallR.splice(0, R.smallR.length - 50);
  // the people: rings in the puddles, damp feet
  for (const e of actors(world, room)) { puddleWalk(R, e, t); updateWet(R, e, world); }
  audioUpdate(world);
}
const actors = (world, room) => {
  const a = []; if (world.player && !world.player.dead && room === world.room) a.push(world.player);
  for (const e of room.enemies || []) if (!e.dead) a.push(e);
  return a;
};
const moving = (e) => !!(e.walking || e.moving);
const kindOf = (e) => (e.type && e.type.dog ? 'dog' : e.type && e.type.sprite === 'guard' ? 'guard' : e.type ? 'other' : 'pl');

// ---------------------------------------------------------------- puddle rings, damp feet
function puddleWalk(R, e, t) {
  const s = stOf(e), step = Math.floor(t * 15), k = puddleAt(R, e.x, e.y), x = Math.round(e.x), y = Math.round(e.y - 2), sc2 = kindOf(e) === 'dog' ? 0.7 : 1;
  if (s.rt === -99) { s.pk = k; s.rt = step; return; }
  if (k && !s.pk) { const big = k === 2; // stepping in: a big splash like the water rooms (three rings, foam and flying droplets), the water is pushed out of the way
    for (let j = 0; j < 3; j++) addRing(R, x, y, step + j * 4, { power: ((big ? 5.2 : 4.2) - j * 0.9) * sc2, life: (big ? 46 : 38) - j * 4, speed: big ? 1.25 : 1.05 });
    addRing(R, x, y, step, { power: 0, life: 40, speed: 0, drops: big ? 14 : 9, big: false }); s.rt = step; s.wade = step; }
  else if (!k && s.pk) { (s.pkk === 2 ? R.bigR : R.smallR).push({ x, y, t0: step, power: 2.6 * sc2, life: 26, speed: 0.95 }, { x, y, t0: step + 5, power: 1.7 * sc2, life: 22, speed: 0.85 }, { x, y, t0: step, power: 0, life: 24, speed: 0, drops: 3, big: false }); }
  else if (k && moving(e) && step - s.rt >= 3) { s.rt = step; s.wade = (s.wade || 0) + 1; // wading: the displaced water ripples out, and every few steps it throws up droplets and a little foam
    addRing(R, x, y, step, { power: 3.2 * sc2, life: 28, speed: 0.9 }); if (s.wade % 5 === 0) addRing(R, x, y, step, { power: 0, life: 24, speed: 0, drops: 3, big: false }); }
  s.pkk = k || s.pkk; s.pk = k;
}
const WV = { dripT: 70, dripEvery: 4, stainLife: 110, prints: 30, printLife: 10 };
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function updateWet(R, e, world) {
  const tk = world.animTicks, s = stOf(e).wet, k = puddleAt(R, e.x, e.y), dry = (x, y) => !puddleAt(R, x, y), dog = kindOf(e) === 'dog';
  if (tk - s.lastTick > 8 || tk < s.lastTick) { s.drops = []; s.stains = []; s.prints = []; s.fx = []; s.start = -999; s.kind = k; }
  s.lastTick = tk;
  if (k > 0) s.maxK = Math.max(s.maxK || 0, k);
  if (s.kind > 0 && k === 0) { s.start = tk; s.nextDrip = tk; s.big = s.maxK === 2; } // footprints only after a BIG puddle
  if (k === 0 && s.kind === 0) s.maxK = 0;
  s.kind = k; const age = tk - s.start, fx = Math.round(e.x), fy = Math.round(e.y), scale = dog ? 0.6 : 1;
  if (k === 0 && s.big && age >= 0 && age < WV.dripT * scale && tk >= s.nextDrip) { s.nextDrip = tk + Math.round((WV.dripEvery * (0.7 + Math.random() * 0.6)) / scale); const sx = fx + Math.round((Math.random() - 0.5) * 8), top = (dog ? 4 : 8) + Math.round(Math.random() * 12); s.drops.push({ t: tk, x: sx, y0: fy - top, y1: fy + 1 - Math.round(Math.random() * 2), big: Math.random() < 0.4 }); }
  const facing = e.facing || 'down';
  if (k === 0 && s.big && age >= 0 && age < WV.prints && moving(e) && tk - s.lastStep >= 28) { s.lastStep = tk; s.foot ^= 1; const [dx, dy] = DIRV[facing] || [0, 1]; s.prints.push({ t: tk, x: dx ? fx - 1 - 3 * dx : fx - 1 + (s.foot ? 2 : -2), y: dx ? fy + (s.foot ? 2 : -1) : fy - 3 * dy, s: 1 }); }
  const G = 0.22;
  s.drops = s.drops.filter((d) => { const a = tk - d.t, fall = Math.sqrt((2 * (d.y1 - d.y0)) / G); if (a >= fall) { if (dry(d.x, d.y1)) { s.stains.push({ t: tk, x: d.x, y: d.y1, w: d.big ? 3 : 2 }); s.fx.push({ t: tk, x: d.x, y: d.y1 }); } return false; } return true; });
  s.stains = s.stains.filter((q) => tk - q.t < WV.stainLife); s.prints = s.prints.filter((q) => tk - q.t < WV.printLife); s.fx = s.fx.filter((q) => tk - q.t < 8);
}
function drawWet(ctx, R, e, world) {
  const tk = world.animTicks, s = stOf(e).wet;
  const dk = (x, y, a, c = '8,10,18') => { if (a <= 0 || puddleAt(R, x, y)) return; ctx.fillStyle = `rgba(${c},${a})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  for (const q of s.stains) { const f = 1 - (tk - q.t) / WV.stainLife, wd = Math.max(1, Math.round(q.w * (0.5 + 0.5 * f))); for (let i = 0; i < wd; i++) { const A = Math.min(1, f * 1.6); dk(q.x + i - (wd >> 1), q.y, 0.8 * A); dk(q.x + i - (wd >> 1), q.y + 1, 0.55 * A); dk(q.x + i - (wd >> 1), q.y - 1, 0.3 * A, '150,172,196'); } }
  for (const q of s.prints) { const f = 1 - (tk - q.t) / WV.printLife, h = 3; for (let j = 0; j < h * 2; j++) dk(q.x + (j & 1), q.y - h + (j >> 1), 0.06 * Math.pow(f, 1.8)); dk(q.x, q.y - h - 1, 0.02 * Math.pow(f, 1.6), '150,172,196'); }
  for (const d of s.drops) { const a = tk - d.t, y = d.y0 + 0.5 * 0.22 * a * a; ctx.fillStyle = '#c8dcec'; ctx.fillRect(d.x, Math.round(y), 1, d.big ? 2 : 1); ctx.fillStyle = 'rgba(120,150,190,.8)'; ctx.fillRect(d.x, Math.round(y) - 1, 1, 2); }
  for (const f of s.fx) { const a = tk - f.t; ctx.fillStyle = `rgba(196,216,236,${1 - a / 8})`; ctx.fillRect(f.x - 1 - (a >> 2), f.y - (a >> 1), 1, 1); ctx.fillRect(f.x + 1 + (a >> 2), f.y - (a >> 1), 1, 1); }
}

// ---------------------------------------------------------------- drawing: behind everybody (rain curtain, puddles, damp marks, reflections)
const rf = mk(256, 192), rfg = rf.getContext('2d'), wt = mk(64, 64), wtg = wt.getContext('2d', { willReadFrequently: true }), rt1 = mk(64, 1), rtg = rt1.getContext('2d');
export function drawSpringGround(ctx, world, room) {
  if (!springActive(world, room)) { audioUpdate(world); return; }
  const R = dataOfRoom(world, room); tick(world, room); const t = tSec(world), step = Math.floor(t * 15);
  // the thick, even rain curtain behind everybody
  { const sl = rainSlant(), n = Math.round(BG.length * Math.min(1, LOOK.rain)), k2 = 1 + S.FL * 2.6, H2 = R.h + 14;
    for (const [a8, idx] of BGG) {
      ctx.beginPath(); let any = false;
      for (const i of idx) { if (i >= n) continue; any = true; const b = BG[i], y = (b.y * H2 + b.v * t) % H2 - 7, x = (((b.x * R.w + sl * y) % R.w) + R.w) % R.w; for (let k = 0; k < b.L; k++) ctx.rect(Math.round(x - sl * k), Math.round(y - k), 1, 1); }
      if (any) fillA(ctx, '176,192,208', Math.min(1, (a8 / 255) * k2));
    } }
  // the puddles (the water motion of the water rooms)
  const NES = R.old && pud().nes, fstep = NES ? step - (step % 2) : step; // (the NES look moves the water 7.5 times a second)
  const frame = (wr, rings, K) => {
    if (!wr) return;
    if (!wr._c || wr._s !== fstep) {
      wr._c = wr.frame(fstep, rings.filter((r) => fstep - r.t0 < Math.max(r.life, 16) + 2), K); wr._s = fstep; wr._q = null;
      if (NES) { // three flat colours: dark water, mid water, light (ripple crests, foam, droplets)
        const im = wr.g.getImageData(0, 0, R.w, R.h), d = im.data;
        for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], c = NES_C[l < 56 ? 0 : l < 82 ? 1 : 2]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
        if (!wr._qc) wr._qc = mk(R.w, R.h); wr._qc.getContext('2d').putImageData(im, 0, 0); wr._q = wr._qc;
      }
    }
    ctx.drawImage(NES && wr._q ? wr._q : wr._c, 0, 0);
  };
  frame(R.bigW, R.bigR, 1); frame(R.smallW, R.smallR, 0.8);
  { const o = pud().outline; if (o === 'blend' && R.blendC) ctx.drawImage(R.blendC, 0, 0); else if (o && o !== 'blend' && R.outC) ctx.drawImage(R.outC, 0, 0); if (o === 'both' && R.blendC) ctx.drawImage(R.blendC, 0, 0); }
  R.bigR = R.bigR.filter((r) => step - r.t0 < Math.max(r.life, 16) + 2); R.smallR = R.smallR.filter((r) => step - r.t0 < Math.max(r.life, 16) + 2);
  if (S.FL > 0) { if (!R.flashC) { const c = mk(R.w, R.h), x = c.getContext('2d'); x.drawImage(R.anyC, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(190,202,224)'; x.fillRect(0, 0, R.w, R.h); R.flashC = c; } ctx.globalAlpha = S.FL * 0.12; ctx.drawImage(R.flashC, 0, 0); ctx.globalAlpha = 1; }
  const list = actors(world, room);
  for (const e of list) drawWet(ctx, R, e, world);
  // reflections of whoever stands in or beside a puddle (the game's rippling mirror: the lowest rows flipped under the feet, tinted like the water, wobbling, fading)
  if (!R.puds.length) return;
  if (rf.width !== R.w || rf.height !== R.h) { rf.width = R.w; rf.height = R.h; }
  rfg.clearRect(0, 0, R.w, R.h); let any = false;
  for (const e of list) {
    const fx = Math.round(e.x), fy = Math.round(e.y); let near = false; for (let dy = -2; dy <= 14 && !near; dy += 4) for (let dx = -6; dx <= 6; dx += 3) if (puddleAt(R, fx + dx, fy + dy)) { near = true; break; }
    if (!near) continue; any = true;
    wtg.clearRect(0, 0, 64, 64); wtg.save(); wtg.translate(32 - fx, 40 - fy); try { e.draw(wtg, world); } catch { /* a reflection is optional */ } wtg.restore();
    wtg.globalCompositeOperation = 'source-atop'; wtg.fillStyle = 'rgba(150,172,204,.5)'; wtg.fillRect(0, 0, 64, 64); wtg.globalCompositeOperation = 'source-over';
    const depth = kindOf(e) === 'dog' ? 6 : 9, inP = puddleAt(R, fx, fy) > 0;
    for (let r = 0; r < depth; r++) { const dx = Math.round(Math.sin(r * 0.9 + step * 0.5) * (1 + 0.5 * Math.min(2, S.s2))); rtg.globalCompositeOperation = 'source-over'; rtg.clearRect(0, 0, 64, 1); rtg.drawImage(wt, 0, 39 - Math.round(r * (kindOf(e) === 'dog' ? 1.6 : 3)), 64, 1, 0, 0, 64, 1); rfg.globalAlpha = clamp(1.0 * (1 - r / (depth + 4)), 0, 1); rfg.drawImage(rt1, fx - 32 + dx, fy + 1 + r); rfg.globalAlpha = 1; }
    if (inP) { // standing in the water: a broken foam line around the feet that drifts a pixel every step, like the water rooms
      const half = kindOf(e) === 'dog' ? 8 : 9;
      for (let i = -half; i <= half; i++) { const edge = Math.abs(i) / half, wave = ((i + Math.floor(step / 2) * (i < 0 ? -1 : 1)) % 5 + 5) % 5; if (wave < 3 && edge < 0.95) { rfg.fillStyle = edge > 0.6 ? 'rgba(120,138,160,.8)' : 'rgba(190,206,224,.85)'; rfg.fillRect(fx + i, fy, 1, 1); } if (((i + 2 + Math.floor(step / 3)) % 4 + 4) % 4 < 2 && edge < 0.8) { rfg.fillStyle = 'rgba(190,206,224,.7)'; rfg.fillRect(fx + i, fy + 1, 1, 1); } }
    }
  }
  if (any) { rfg.globalCompositeOperation = 'destination-in'; rfg.drawImage(R.anyC, 0, 0); rfg.globalCompositeOperation = 'source-over'; ctx.drawImage(rf, 0, 0); }
}
// ---------------------------------------------------------------- drawing: in front of everybody (the brighter streaks and the splashes)
export function drawSpringRain(ctx, world) {
  const room = world.room; if (!springActive(world, room) || !room.spring) return; const k2 = 1 + S.FL * 2.6;
  for (const s of S.splashes) { const a = 1 - s.age / 0.22, f = s.age < 0.08 ? 0 : 1, c = s.k ? '190,212,232' : '176,190,204'; ctx.fillStyle = `rgba(${c},${0.8 * a})`; if (!f) { ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1); ctx.fillRect(s.x, s.y - 1, 1, 1); } else { ctx.fillRect(s.x - 2, s.y - 1, 1, 1); ctx.fillRect(s.x + 2, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y - 2, 1, 1); } }
  for (const d of S.drops) { const a = d.land ? 0.5 : 0.1 + 0.4 * d.z * d.z; A8[Math.round(Math.min(1, a * k2) * 255)].push(d); } // (grouped by the exact 8-bit brightness: the same picture with one fill per brightness)
  for (let q = 1; q < 256; q++) {
    const g = A8[q]; if (!g.length) continue;
    ctx.beginPath();
    for (const d of g) { const L = Math.round(3 + 6 * d.z); for (let i = 0; i < L; i++) { const px = Math.round(d.x - d.sl * i), py = Math.round(d.y - i); if (d.land && py >= d.land[1]) continue; ctx.rect(px, py, 1, 1); } }
    fillA(ctx, '196,212,228', q / 255); g.length = 0;
  }
  A8[0].length = 0;
}

// ---------------------------------------------------------------- the player: damp, with drips that leave the edge of his body (never through it)
const wbT = mk(80, 72), wbG = wbT.getContext('2d', { willReadFrequently: true });
function dripAt(c, x, y, i, len, free) {
  const ph = (S.dripT * 0.75 + i * 0.37) % 1; if (ph < 0.3) return;
  if (ph < 0.55) { if (free && !free(1)) return; c.fillStyle = `rgba(176,200,224,${0.4 + (ph - 0.3) * 2})`; c.fillRect(x, y + 1, 1, 1); return; }
  const f = (ph - 0.55) / 0.45, yy = y + 1 + Math.round(f * f * len); if (free && (!free(yy - y) || !free(yy - y - 1))) return;
  c.fillStyle = `rgba(190,212,232,${1 - f * 0.7})`; c.fillRect(x, yy, 1, 1); c.fillStyle = `rgba(120,150,180,${0.6 * (1 - f)})`; c.fillRect(x, yy - 1, 1, 1);
}
S.dripT = 0;
export function springWetDraw(ctx, world, p, drawFn) {
  if (!springActive(world) || p !== world.player || p.dead || p.cb) return false;
  S.dripT = tSec(world);
  const ox = 40, oy = 56, fx = Math.floor(p.x), fy = Math.floor(p.y);
  wbG.clearRect(0, 0, 80, 72); wbG.save(); wbG.translate(ox - fx, oy - fy); drawFn(wbG); wbG.restore();
  const im = wbG.getImageData(0, 0, 80, 72), d = im.data;
  for (let i = 0; i < 80 * 72; i++) { const q = i * 4; if (!d[q + 3]) continue; d[q] *= 0.8; d[q + 1] *= 0.85; d[q + 2] = Math.min(255, d[q + 2] * 0.95 + 8); }
  wbG.putImageData(im, 0, 0);
  ctx.drawImage(wbT, fx - ox, fy - oy);
  // drips: from hands / sleeves hanging with empty air under them, falling through empty air only
  const al = (x, y) => x >= 0 && y >= 0 && x < 80 && y < 72 && d[(y * 80 + x) * 4 + 3] > 0, cand = [];
  for (let col = ox - 12; col < ox + 12; col++) { let hy = -1; for (let py = oy - 6; py >= oy - 26; py--) if (al(col, py)) { hy = py; break; } if (hy < 0) continue; let ok = true; for (let k = 1; k <= 7; k++) if (al(col, hy + k)) { ok = false; break; } if (ok) cand.push([col, hy]); }
  cand.filter((q, i) => i % 2 === 0).slice(0, 4).forEach(([col, hy], i) => dripAt(ctx, fx - ox + col, fy - oy + hy, i + 7, 6, (dy) => !al(col, hy + dy)));
  return true;
}

// ---------------------------------------------------------------- the guards' rain poncho (art: guard_spring/pon_*, top_*; see tools/make-spring-guards.py)
const ART = { key: '', pon: {}, top: {}, loading: false };
function ensureArt() {
  const key = VERSION.art; if (ART.key === key || ART.loading) return ART.key === key; ART.loading = true;
  (async () => { const pon = {}, top = {}; await Promise.all(['up', 'down', 'left', 'right'].flatMap((d) => [1, 2, 3].flatMap((n) => [loadImage(`assets/sprites/enemies/guard_spring/pon_${d}_${n}.png`).then((i) => { if (i) pon[`${d}_${n}`] = i; }), loadImage(`assets/sprites/enemies/guard_spring/top_${d}_${n}.png`).then((i) => { if (i) top[`${d}_${n}`] = i; })]))); ART.pon = pon; ART.top = top; ART.key = key; ART.loading = false; ART.data = new Map(); })();
  return false;
}
const warpC = mk(48, 48), warpG = warpC.getContext('2d', { willReadFrequently: true });
function dataOf(img) { let d = ART.data.get(img); if (!d) { const c = mk(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); d = x.getImageData(0, 0, img.width, img.height); ART.data.set(img, d); } return d; }
const windCache = new Map(); let windCacheU = -1;
function windHere(u, wx, wy) {
  if (u !== windCacheU) { windCache.clear(); windCacheU = u; }
  const k = ((wx | 0) + 4096) * 8192 + ((wy | 0) + 4096); let r = windCache.get(k); if (r) return r;
  const lag = (wx * 0.9 + wy * 0.35) / 12, w = windAt(u - lag), sp = clamp(w.s * S.cur.L + S.cur.base, 0, 3.4); r = { s: Math.min(sp, 2.4), d: w.d }; windCache.set(k, r); return r;
}
const P_T = 48;
// X, Y = the top left of the guard's body picture; frameN 1 = standing, 2 / 3 = walking
export function drawSpringPoncho(ctx, world, e, X, Y, facing, frameN) {
  if (!springActive(world) || !ensureArt()) return;
  const img = ART.pon[`${facing}_${frameN}`]; if (!img) return;
  warpDraw(ctx, world, e, img, X, Y, 5, 19, 1, true);
  const top = ART.top[`${facing}_${frameN}`]; if (top) ctx.drawImage(top, X, Y);
}
const NEAR = new WeakMap(); let WBUF = null;
// which pixels of the warped picture can possibly be filled (a source pixel within the largest shift): the others are skipped, the picture is the same
function nearMask(img, src, M, w, h) {
  let m = NEAR.get(img); if (m) return m; m = new Uint8Array(w * h); const sd = src.data, iw = img.width, ih = img.height;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const ox = px - M, oy = py - 2; let hit = 0; for (let dy = -3; dy <= 3 && !hit; dy++) for (let dx = -4; dx <= 4; dx++) { const sx = ox + dx, sy = oy + dy; if (sx >= 0 && sy >= 0 && sx < iw && sy < ih && sd[(sy * iw + sx) * 4 + 3]) { hit = 1; break; } } m[py * w + px] = hit; }
  NEAR.set(img, m); return m;
}
function warpDraw(ctx, world, e, img, X, Y, r0, r1, wscale, drips) {
  S.dripT = tSec(world);
  const src = dataOf(img), M = 7, w = img.width + 2 * M, h = img.height + 4, span = r1 - r0, near = nearMask(img, src, M, w, h);
  if (!WBUF || WBUF.width !== w || WBUF.height !== h) WBUF = warpG.createImageData(w, h); else WBUF.data.fill(0);
  const out = WBUF, o = out.data, sd = src.data;
  const u = Math.floor(world.animTicks / STEP_TICKS), uf = world.animTicks / STEP_TICKS, cl = 3.6, wx = e.x, wy = e.y, sh = S.FL;
  for (let py = 0; py < h; py++) {
    const oy = py - 2, v = clamp((oy - r0) / span, 0, 1);
    for (let px = 0; px < w; px++) {
      if (!near[py * w + px]) continue;
      const ox = px - M, k = oy >= r0 ? 0.25 + 1.4 * Math.pow(v, 1.3) : 0.12;
      const wd0 = windHere(u, wx + ox, wy - 30 + oy), wd = { s: wd0.s * wscale, d: wd0.d }, ph = ox * 0.7 + oy * 0.45, fl = 0.6 * wd.s * Math.sin((TAU * 8 * u) / P_T + ph);
      let fx = k * (1.7 * wd.s * wd.d + fl), fy = -k * (0.8 * wd.s * Math.abs(wd.d)) * v + k * 0.5 * wd.s * Math.sin((TAU * 3 * u) / P_T + ph * 1.7) * v;
      if (oy >= r0) { const hv = Math.pow(v, 1.6); fx += hv * wd.s * (1.0 * Math.sin((TAU * 10 * uf) / P_T + ox * 1.25) + 0.5 * Math.sin((TAU * 17 * uf) / P_T + ox * 2.3 + oy * 0.5)); fy += hv * wd.s * 1.1 * Math.sin((TAU * 7 * uf) / P_T + ox * 1.6); }
      fx = cl * Math.tanh(fx / cl); fy = 2.5 * Math.tanh(fy / 2.5);
      const sx = ox - Math.round(fx), sy = oy - Math.round(fy);
      if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue; const q = (sy * img.width + sx) * 4; if (!sd[q + 3]) continue;
      const p = (py * w + px) * 4; o[p] = sd[q]; o[p + 1] = sd[q + 1]; o[p + 2] = sd[q + 2]; o[p + 3] = 255;
      if (sh > 0.02) { const l = 0.3 * o[p] + 0.59 * o[p + 1] + 0.11 * o[p + 2]; if (l >= 30) { const a = sh * (l > 70 ? 80 : 44); o[p] = Math.min(255, o[p] + a * 0.7); o[p + 1] = Math.min(255, o[p + 1] + a * 0.8); o[p + 2] = Math.min(255, o[p + 2] + a); } } // the lightning on the cloth
    }
  }
  warpG.putImageData(out, 0, 0); ctx.drawImage(warpC, 0, 0, w, h, X - M, Y - 2, w, h);
  if (drips) for (let s2 = 0; s2 < 4; s2++) { const col = M + 2 + s2 * 3; let hy = -1; for (let py = h - 1; py >= 0; py--) if (o[(py * w + col) * 4 + 3]) { hy = py; break; } if (hy < 0) continue; dripAt(ctx, X - M + col, Y - 2 + hy, s2, 5, null); } // drips only at the hem
}

// ---------------------------------------------------------------- sound: made in the browser (rain bed, a very quiet breeze, thunder). Replace with real recordings later if you like.
const AU = { ctx: null, on: false };
function audioStart() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended' && AU.ctx.resume) AU.ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    const ctx = new A(); AU.ctx = ctx; const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); AU.master = master;
    const white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.white = white;
    const chain = (type, f, q, gain) => { const s = ctx.createBufferSource(); s.buffer = white; s.loop = true; s.start(0, Math.random() * 3); const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = ctx.createGain(); gn.gain.value = gain; s.connect(fl); fl.connect(gn); gn.connect(master); return { fl, gn }; };
    AU.hiss = chain('highpass', 2600, 0.5, 0); AU.body = chain('bandpass', 850, 0.45, 0); AU.breeze = chain('lowpass', 300, 0.8, 0);
  } catch { AU.ctx = null; }
}
function audioUpdate(world) {
  // the rain only plays while the game is really being played: not paused, in any menu or text window, dead, on the game over or title screen
  const nowT = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (world && world.tickN !== AU.seenTick) { AU.seenTick = world.tickN; AU.seenAt = nowT; } // the game clock only moves while the game really runs (not paused, no menu, no text window, no transceiver...)
  const running = nowT - (AU.seenAt || 0) < 350;
  const w = world, want = !!(running && w && w.mode === 'play' && w.room && springActive(w) && !w.pmenu && !w.paused && !w.dialogOpen && !w.saveMenu && !w.textBox && !(w.xcvr && w.xcvr.open) && !w.bino && !(w.player && w.player.dead) && w.audio && w.audio.sfx > 0);
  if (want && !AU.ctx) audioStart();
  if (!AU.ctx) return; const n = AU.ctx.currentTime, k = want ? 1 : 0; AU.on = want;
  { const nowU = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (AU.lastWant === want && nowU - (AU.lastUpd || 0) < 120) return; AU.lastWant = want; AU.lastUpd = nowU; } // (the sound settings only need setting about 8 times a second; every frame piled up thousands of scheduled changes)
  if (want && AU.ctx.state === 'suspended' && AU.ctx.resume) AU.ctx.resume().catch(() => {});
  AU.master.gain.setTargetAtTime(0.6 * k * (world && world.audio ? world.audio.sfx / 100 : 1), n, want ? 0.4 : 0.1);
  AU.hiss.gn.gain.setTargetAtTime(0.02 * LOOK.rain, n, 0.3); AU.body.gn.gain.setTargetAtTime(0.024 * LOOK.rain, n, 0.3);
  AU.breeze.gn.gain.setTargetAtTime(0.012 + 0.01 * S.s2, n, 0.8); AU.breeze.fl.frequency.setTargetAtTime(220 + 110 * S.s2, n, 0.8);
}
function thunder(world) {
  if (!AU.ctx || !AU.on) return; const ctx = AU.ctx, n = ctx.currentTime + 0.4 + Math.random() * 2.2;
  const burst = (type, f, q, peak, att, dec, dur) => { const s = ctx.createBufferSource(); s.buffer = AU.white; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = ctx.createGain(); gn.gain.setValueAtTime(0, n); gn.gain.linearRampToValueAtTime(peak, n + att); gn.gain.setTargetAtTime(0, n + att, dec); s.connect(fl); fl.connect(gn); gn.connect(AU.master); s.start(n, Math.random() * 3); s.stop(n + dur); };
  burst('bandpass', 1500, 0.8, 0.05, 0.01, 0.07, 0.7); burst('lowpass', 170, 0.7, 0.32, 0.35, 1.1, 6); burst('lowpass', 70, 0.7, 0.4, 0.6, 1.6, 7);
}
// the sound follows the game even when no spring room is being drawn (title screen, game over, menus)
let auWorld = null; export const setAudioWorld = (w) => { auWorld = w; }; // (the demo has no window.game)
try { setInterval(() => { const g = auWorld || (typeof window !== 'undefined' ? window.game : null); if (AU.ctx && g) audioUpdate(g); }, 150); } catch { /* no timers: the draw calls still update it */ }
