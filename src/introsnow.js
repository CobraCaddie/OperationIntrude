// The snowfall of the INTRO with MAP SKIN snow. The intro is a picture from far above, so the game's big 2x2 flakes would look wrong: this is a finer, more generic snowfall of 1 pixel dots
// that move in fixed, repeating patterns. Four looks to choose from (INTRO_SNOW.style): 'fine', 'flurry', 'wind', 'layers'; 'off' = no snowfall.
import { brightMap } from './snow.js?v=mx86y55h';
import { SW } from './snowweather.js?v=mx86y55h';

export const INTRO_SNOW = { style: 'layers' }; // chosen: LAYERS
const WHITE = '#fcfcfc', BLUE = '#8ab4ec';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const cache = {};
function dots(key, n, make) { return cache[key] || (cache[key] = Array.from({ length: n }, (_, i) => make(i))); }

// st = scene time in ticks; holder = { bg } (the intro picture, to tell dark places from bright snowy ones)
export function drawIntroSnow(ctx, st, holder, ox = 0, style = INTRO_SNOW.style) {
  if (!holder || !holder.bg || style === 'off') return;
  const w = holder.bg.width, h = holder.bg.height, b = brightMap(holder);
  const dot = (x, y, a = 1, len = 1, dx = 0) => {
    x = ((Math.round(x) % w) + w) % w; y = ((Math.round(y) % h) + h) % h;
    ctx.globalAlpha = a; ctx.fillStyle = b.m[y * w + x] ? BLUE : WHITE;
    ctx.fillRect(ox + x, y, 1, 1);
    for (let k = 1; k < len; k++) { const xx = ((Math.round(x - dx * k) % w) + w) % w, yy = ((y - k) % h + h) % h; ctx.fillRect(ox + xx, yy, 1, 1); }
  };
  const save = ctx.globalAlpha;
  if (style === 'fine') { // two layers of dots: many far ones that fall slowly, a few near ones that fall faster; all lean slowly to the left
    const L = dots('fine', 150, (i) => { const r = rng(100 + i); return { x: r() * w, y: r() * h, near: i >= 100, ph: r() * 6.28 }; });
    for (const d of L) {
      const v = d.near ? 1 / 3 : 1 / 6, lean = d.near ? -1 / 14 : -1 / 22;
      dot(d.x + lean * st + Math.sin(st / 40 + d.ph) * (d.near ? 1.2 : 0.6), d.y + v * st, d.near ? 1 : 0.65);
    }
  } else if (style === 'flurry') { // a few dots that drift and sway gently, twinkling in and out
    const L = dots('flurry', 60, (i) => { const r = rng(300 + i); return { x: r() * w, y: r() * h, ph: r() * 6.28, sp: 1 / (7 + r() * 6) }; });
    for (const d of L) {
      const tw = 0.5 + 0.5 * Math.sin(st / 22 + d.ph * 3);
      if (tw < 0.25) continue;
      dot(d.x + Math.sin(st / 55 + d.ph) * 4, d.y + d.sp * st, Math.min(1, tw + 0.2));
    }
  } else if (style === 'wind') { // follows the game's weather: how much it snows and which way the wind blows; short streaks along the wind
    const L = dots('wind', 130, (i) => { const r = rng(500 + i); return { x: r() * w, y: r() * h, th: (i + 0.5) / 130, k: 0.8 + r() * 0.6 }; });
    const dirv = SW.dir, fall = 0.14 + 0.1 * SW.amount;
    for (const d of L) {
      const a = Math.min(1, Math.max(0, (SW.amount - d.th) * 7)); if (a <= 0) continue;
      const vx = dirv * 0.35 * d.k, vy = fall * d.k;
      dot(d.x + vx * st, d.y + vy * st, a, 2, Math.sign(vx));
    }
  } else if (style === 'layers') { // the retro look: three layers of dots in a regular pattern, scrolling at three speeds
    const P = 32;
    const layers = [{ v: 1 / 7, a: 0.55, dx: -1 / 30, o: [[3, 5], [19, 14], [11, 27]] }, { v: 1 / 5, a: 0.8, dx: -1 / 24, o: [[8, 1], [24, 20], [14, 12]] }, { v: 1 / 3, a: 1, dx: -1 / 16, o: [[1, 17], [21, 8], [29, 28]] }];
    for (const l of layers) for (let ty = -1; ty <= h / P + 1; ty++) for (let tx = -1; tx <= w / P + 1; tx++) for (const [ox2, oy2] of l.o) {
      const x = tx * P + ox2 + ((tx + ty) % 2 ? 7 : 0) + l.dx * st, y = ty * P + oy2 + ((l.v * st) % P);
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      dot(x, y, l.a);
    }
  }
  ctx.globalAlpha = save;
}
