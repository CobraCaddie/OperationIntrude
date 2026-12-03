// The INTRO cutscene for the FALL and SPRING map skins (no sound is added to the intro).
//  * FALL: leaves (red / yellow / brown, 2x1 pixels) blow down and to the left from the treetops, in a regular pattern like the snowfall (src/introsnow.js).
//  * SPRING: the picture turns into a dark dreary grey sky over dark wet trees, two layers of rain lean with the wind, and now and then a soft flash of lightning
//    (same shape as in the game: quick rise, one softer echo) lights the sky. The flashes are at fixed times so the intro always plays the same.
import { treeBg, EXTRA } from './treeanim.js?v=mx86i6h2';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cache = {};
const list = (k, n, f) => cache[k] || (cache[k] = Array.from({ length: n }, (_, i) => f(i, rng(1000 + i * 97 + k.length))));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- FALL
const LEAF_NEW = ['rgb(176,32,16)', 'rgb(216,160,16)', 'rgb(140,80,28)', 'rgb(220,64,28)'];
const LEAF_OLD = ['rgb(168,16,0)', 'rgb(248,184,0)', 'rgb(152,88,8)', 'rgb(168,16,0)'];
export function drawIntroFall(ctx, st, w, h, ox, nu) {
  const col = nu ? LEAF_NEW : LEAF_OLD, top = 70;
  const L = list('fall', 90, (i, r) => ({ x: r() * w, y: r() * (h - top), v: 1 / (5 + r() * 5), vx: -(1 / (10 + r() * 14)), ph: r() * 6.28, sw: 2 + r() * 4, c: (r() * 4) | 0, big: r() < 0.3 }));
  for (const d of L) {
    const y = top + ((d.y + d.v * st) % (h - top)), x = (((d.x + d.vx * st + Math.sin(st / (28 + d.ph * 3) + d.ph) * d.sw) % w) + w) % w;
    const a = 0.55 + 0.45 * Math.sin(st / 17 + d.ph), flip = Math.sin(st / 9 + d.ph) > 0;
    ctx.fillStyle = col[d.c]; ctx.globalAlpha = 0.85 + 0.15 * a;
    ctx.fillRect(ox + Math.round(x), Math.round(y), flip ? 2 : 1, flip ? 1 : 2);
    if (d.big && flip) ctx.fillRect(ox + Math.round(x) + 1, Math.round(y) + 1, 1, 1);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- SPRING
const SKY_OLD = new Map([['216,40,0', [40, 44, 52]], ['252,116,96', [54, 58, 68]], ['252,252,252', [66, 70, 80]], ['128,0,240', [40, 44, 52]], ['252,188,176', [58, 62, 72]], ['200,76,12', [54, 58, 68]]]);
const FOL_OLD = new Map([['136,112,0', [0, 44, 14]], ['128,208,16', [10, 92, 30]]]);
const tc = mk(256, 192), tg = tc.getContext('2d', { willReadFrequently: true });
// toned picture of the swaying intro picture; f = lightning amount 0..1
function tone(pic, nu, f) {
  const w = pic.width, h = pic.height; if (tc.width !== w) { tc.width = w; tc.height = h; }
  tg.clearRect(0, 0, w, h); tg.drawImage(pic, 0, 0); const im = tg.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < w * h; i++) {
    const q = i * 4, r = d[q], g = d[q + 1], b = d[q + 2], y = (i / w) | 0; let R, G, B;
    if (nu) {
      if (g > r + 8 && g >= b) { R = r * 0.55; G = g * 0.6; B = b * 0.62; } // wet dark trees
      else { const l = 0.3 * r + 0.59 * g + 0.11 * b, k = 26 + l * 0.12; R = k * 0.92 + f * 70; G = k * 0.98 + f * 78; B = k * 1.12 + f * 92; if (r + g + b < 60) { R *= 0.4; G *= 0.4; B *= 0.45; } } // flat dull grey sky, dark mountains
    } else {
      const key = r + ',' + g + ',' + b, fo = FOL_OLD.get(key);
      if (fo && y >= 100) { R = fo[0]; G = fo[1]; B = fo[2]; }
      else if (r + g + b === 0) { R = G = B = 0; }
      else { const s = SKY_OLD.get(key) || [54, 58, 68]; R = s[0] + f * 70; G = s[1] + f * 78; B = s[2] + f * 92; }
    }
    d[q] = clamp(R, 0, 255); d[q + 1] = clamp(G, 0, 255); d[q + 2] = clamp(B, 0, 255);
  }
  tg.putImageData(im, 0, 0); return tc;
}
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const BOLTS = [150, 380]; // scene ticks of the flashes
export function introBolt(st) {
  let m = 0;
  for (const b of BOLTS) { const tt = (st - b) / 60; if (tt < 0 || tt > 1.6) continue; const p1 = tt < 0.16 ? sm(tt / 0.16) : Math.exp(-(tt - 0.16) / 0.28), t2 = tt - 0.6, p2 = t2 < 0 ? 0 : 0.55 * (t2 < 0.2 ? sm(t2 / 0.2) : Math.exp(-(t2 - 0.2) / 0.3)); m = Math.max(m, p1, p2); }
  return clamp(m * 0.6 * 1.25, 0, 1);
}
let last = { key: '', c: null };
// the finished picture (swaying, toned) for scene time st
export function springIntroPic(animName, bgPic, st, nu) {
  const step = Math.floor(st / 4), f = introBolt(st), key = `${animName}|${step}|${Math.round(f * 40)}|${EXTRA.on ? 1 : 0}`;
  if (last.key === key && last.c) return last.c;
  const base = EXTRA.on ? treeBg(animName, bgPic, st, true, 1.3) : bgPic, c = tone(base, nu, f);
  if (!last.c) last.c = mk(256, 192); last.c.width = bgPic.width; last.c.height = bgPic.height; last.c.getContext('2d').drawImage(c, 0, 0); last.key = key; return last.c;
}
export function drawIntroRain(ctx, st, w, h, ox) {
  const t = st / 60, sl = -0.34, f = introBolt(st), k2 = 1 + f * 2.6;
  const BG = list('rbg', 520, (i, r) => ({ x: r(), y: r(), v: 150 + r() * 40, L: 2 + ((r() * 3) | 0), a: 0.12 + r() * 0.1 }));
  for (const b of BG) { const y = (b.y * (h + 10) + b.v * t) % (h + 10) - 5, x = (((b.x * w + sl * y) % w) + w) % w; ctx.fillStyle = `rgba(176,192,208,${Math.min(1, b.a * k2)})`; for (let k = 0; k < b.L; k++) ctx.fillRect(ox + Math.round(x - sl * k), Math.round(y - k), 1, 1); }
  const FG = list('rfg', 55, (i, r) => ({ x: r(), y: r(), v: 230 + r() * 60, L: 4 + ((r() * 4) | 0), a: 0.25 + r() * 0.3 }));
  for (const b of FG) { const y = (b.y * (h + 16) + b.v * t) % (h + 16) - 8, x = (((b.x * w + sl * y) % w) + w) % w; ctx.fillStyle = `rgba(196,212,228,${Math.min(1, b.a * k2)})`; for (let k = 0; k < b.L; k++) ctx.fillRect(ox + Math.round(x - sl * k), Math.round(y - k), 1, 1); }
}
