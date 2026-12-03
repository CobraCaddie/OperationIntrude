// ---------------------------------------------------------------------------
// The NEW look of the HUD (OPTIONS -> GRAPHICS -> HUD - NEW; the OLD look is every drawing exactly as it was before).
// Built from the picture you sent: a dark blue gradient background (4 bands, a dithered step between them), and a border of
// 2 px white, 1 px grey and 1 px black with rounded corners. The same panel is the background of the side boxes, the text windows,
// the menus and the bottom box of the transceiver screen. The font (src/fontsheet.js) is shaded when HUD is NEW.
// Panels are drawn once into a small canvas and reused (cache key = size + tint).
// ---------------------------------------------------------------------------
import { VERSION } from './versions.js?v=mx86i6h2';

export const hudNew = () => VERSION.hud === 'new';

export const HUD_BG = [[8, 12, 56], [0, 4, 48], [0, 4, 32], [0, 4, 24]]; // top -> bottom (the bands of the picture)
export const HUD_WHITE = '#f8f8f8';
export const HUD_GREY = '#a8a8a8';
export const HUD_BLACK = '#080800';

// HUD COLOR (OPTIONS -> GRAPHICS): blue (the default), red, green, black, slate. Each theme has bands for the main panels ('blue'),
// the lighter boxes / buttons ('grey') and a lit state ('green' = on / picked; blue in the green theme so it still stands out).
const THEMES = {
  blue: { blue: HUD_BG, grey: [[40, 44, 72], [28, 32, 60], [20, 22, 44], [14, 16, 32]], green: [[8, 52, 32], [0, 44, 24], [0, 32, 16], [0, 22, 12]] },
  red: { blue: [[56, 8, 12], [44, 4, 8], [32, 4, 4], [24, 0, 4]], grey: [[88, 28, 32], [68, 20, 24], [48, 12, 16], [36, 8, 12]], green: [[8, 52, 32], [0, 44, 24], [0, 32, 16], [0, 22, 12]] },
  green: { blue: [[8, 52, 24], [0, 44, 16], [0, 32, 12], [0, 22, 8]], grey: [[32, 84, 52], [20, 68, 40], [12, 48, 28], [8, 36, 20]], green: HUD_BG },
  black: { blue: [[36, 36, 40], [24, 24, 28], [16, 16, 20], [8, 8, 12]], grey: [[64, 64, 72], [48, 48, 56], [32, 32, 40], [20, 20, 28]], green: [[8, 52, 32], [0, 44, 24], [0, 32, 16], [0, 22, 12]] },
  slate: { blue: [[112, 112, 124], [92, 92, 104], [72, 72, 84], [56, 56, 68]], grey: [[160, 160, 172], [136, 136, 148], [112, 112, 124], [92, 92, 104]], green: [[8, 52, 32], [0, 44, 24], [0, 32, 16], [0, 22, 12]] },
};
export const HUD_COLORS = Object.keys(THEMES);
const LS_HUDCOLOR = 'stealthgame.hudcolor.v1';
let theme = 'blue';
try { let v = localStorage.getItem(LS_HUDCOLOR); if (v === 'grey') v = 'slate'; /* (renamed) */ if (THEMES[v]) theme = v; } catch { /* default */ }
export const getHudColor = () => theme;
export function setHudColor(c) {
  if (!THEMES[c]) return;
  theme = c;
  try { localStorage.setItem(LS_HUDCOLOR, c); } catch { /* storage blocked */ }
}
export function cycleHudColor(dir = 1) { const n = HUD_COLORS.length; setHudColor(HUD_COLORS[(HUD_COLORS.indexOf(theme) + (dir < 0 ? -1 : 1) + n) % n]); } // (dir: 1 = next colour, -1 = the one before)

const cache = new Map();
const px = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

// the dithered 4-band gradient inside the border (rows: the band index, plus a checkerboard row pair between two bands)
function gradient(g, x, y, w, h, bands) {
  const n = bands.length;
  for (let yy = 0; yy < h; yy++) {
    const t = ((yy + 0.5) / h) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const f = t - i;
    const c = bands[i];
    px(g, `rgb(${c[0]},${c[1]},${c[2]})`, x, y + yy, w, 1);
    if (h >= 20 && i < n - 1 && f > 0.86) { // the last rows of a band: every other pixel already the next band (a soft step)
      const d = bands[i + 1];
      g.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`;
      for (let xx = (yy & 1); xx < w; xx += 2) g.fillRect(x + xx, y + yy, 1, 1);
    }
  }
}

// HUD COLOR slate (was called grey): a mottled slate background (like the picture you sent: three neighbouring slate tones scattered at random) that is lighter at the top and darker toward
// the bottom, and a border of a near-black outline, a light grey line inside it, a cream glint in the two top corners and a little corner shading.
const SLATE = [[72, 80, 88], [64, 72, 80], [56, 64, 72], [48, 56, 64], [40, 48, 56], [32, 40, 48], [26, 32, 40], [20, 26, 34], [15, 19, 27], [10, 13, 20], [6, 8, 14]]; // light -> dark
const G_LINE = '#687070', G_BLACK = '#181010', G_SHADE = '#585860', G_GLINT = '#f8f8e0';
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function slateFill(g, w, h, tint) {
  const lift = tint === 'grey' ? 2.2 : 0; // the lighter boxes / buttons: about two tones lighter
  for (let y = 0; y < h; y++) {
    const t = (y + 0.5) / h; // 0 top -> 1 bottom
    for (let x = 0; x < w; x++) {
      const v = 0.9 + t * (SLATE.length - 2.6) - lift + (hash2(x, y) - 0.5) * 1.7; // tone index: the gradient plus the mottling
      const c = SLATE[Math.max(0, Math.min(SLATE.length - 1, Math.round(v)))];
      px(g, `rgb(${c[0]},${c[1]},${c[2]})`, x, y);
    }
  }
}
function slatePanel(w, h, tint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  slateFill(g, w, h, tint);
  px(g, G_BLACK, 0, 0, w, 1); px(g, G_BLACK, 0, h - 1, w, 1); px(g, G_BLACK, 0, 0, 1, h); px(g, G_BLACK, w - 1, 0, 1, h);
  if (w > 4 && h > 4) {
    px(g, G_LINE, 1, 1, w - 2, 1); px(g, G_LINE, 1, h - 2, w - 2, 1); px(g, G_LINE, 1, 1, 1, h - 2); px(g, G_LINE, w - 2, 1, 1, h - 2);
    if (w > 10 && h > 10) { // the top corners are lit: a small shaded wedge and a cream glint
      for (const [sx, d] of [[2, 1], [w - 3, -1]]) {
        px(g, G_SHADE, sx + d * 1, 2, 1, 1); px(g, G_SHADE, sx + d * 2, 2, 1, 1); px(g, G_SHADE, sx + d * 3, 2, 1, 1); px(g, G_SHADE, sx + d * 1, 3, 1, 1); px(g, G_SHADE, sx + d * 2, 3, 1, 1);
      }
      px(g, G_GLINT, 1, 1); px(g, G_GLINT, w - 2, 1);
    }
  }
  for (const [sx, sy] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) g.clearRect(sx, sy, 1, 1); // rounded corners
  return c;
}

// a panel canvas of w x h px: gradient + a border of `bw` = [white, grey, black] px (default 2 + 1 + 1, as in the picture),
// corners rounded by `r` px (1 or 2)
export function hudPanelCanvas(w, h, tint = 'blue', r = 2, bw = [2, 1, 1]) {
  const key = `${theme}:${w}x${h}:${tint}:${r}:${bw.join('')}`;
  let c = cache.get(key);
  if (c) return c;
  if (theme === 'slate' && tint !== 'green') { c = slatePanel(w, h, tint); cache.set(key, c); return c; }
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  gradient(g, 0, 0, w, h, THEMES[theme][tint] || THEMES[theme].blue);
  const ring = (k, color, t) => { // a ring `t` px thick at inset k
    if (t <= 0) return;
    px(g, color, k, k, w - 2 * k, t); px(g, color, k, h - k - t, w - 2 * k, t);
    px(g, color, k, k, t, h - 2 * k); px(g, color, w - k - t, k, t, h - 2 * k);
  };
  ring(0, HUD_WHITE, bw[0]); ring(bw[0], HUD_GREY, bw[1]); ring(bw[0] + bw[1], HUD_BLACK, bw[2]);
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  const cut = r >= 2 && bw[0] >= 2 ? [[0, 0], [1, 0], [0, 1]] : [[0, 0]];
  for (const [dx, dy] of cut) for (const [sx, sy] of corners) g.clearRect(sx === 0 ? dx : sx - dx, sy === 0 ? dy : sy - dy, 1, 1);
  if (cut.length > 1) { // a grey pixel on the new edge of the white band, so the curve is not jagged
    for (const [sx, sy] of corners) px(g, HUD_GREY, sx === 0 ? 1 : w - 2, sy === 0 ? 1 : h - 2);
  }
  cache.set(key, c);
  return c;
}

export function hudPanel(ctx, x, y, w, h, { tint = 'blue', r = 2, bw = [2, 1, 1] } = {}) {
  ctx.drawImage(hudPanelCanvas(w, h, tint, h < 16 || w < 16 ? 1 : r, bw), Math.round(x), Math.round(y));
}

export const HUD_SIDE = [1, 1, 1];   // the thin border of the two side boxes (they are only 40 px wide)
export const HUD_BTN = [1, 0, 1];    // small buttons: a white line and a black line

// the inner area a panel leaves for contents (border = 4 px)
export const HUD_INSET = 4;
