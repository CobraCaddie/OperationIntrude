// NIGHT filter (OPTIONS -> GRAPHICS -> FILTERS -> NIGHT: OFF / LIGHT / DARK): the game takes place at night, so the picture of the play area
// (rooms, sprites, effects - NOT the HUD panels or the text windows) gets a low-light dark blue tint. Bright places stay lit: the warm, bright ground
// (the paths outside), snow and lamps keep most of their light, dark ground (grass, trees, indoor floors) goes darker and bluer.
// It reads the finished picture of the play area and writes it back (256 x 192 pixels, about 1 ms).
import { GAME_W, GAME_H, SIDE_PAD } from './config.js?v=mx86y55h';

export const NIGHT_LEVELS = {
  off: null,
  light: { dark: [0.62, 0.70, 0.92], lit: [0.92, 0.95, 1.0], lift: 5 },
  dark: { dark: [0.40, 0.49, 0.80], lit: [0.80, 0.86, 1.0], lift: 9 },
};
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// level = 'light' | 'dark'; the rectangle (x, y, w, h) is in canvas pixels
export function nightPass(ctx, x, y, w, h, level) {
  const lv = NIGHT_LEVELS[level];
  if (!lv) return;
  let im;
  try { im = ctx.getImageData(x, y, w, h); } catch { return; }
  const d = im.data, n = w * h;
  const [dr, dg, db] = lv.dark, [lr, lg, lb] = lv.lit, lift = lv.lift;
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
    const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const warm = r > b + 8 ? 1 : 0.7; // paths are brown (warm); snow and metal are cooler
    const k = sstep(0.28, 0.62, L) * warm;
    const k1 = 1 - k;
    d[o] = r * (dr * k1 + lr * k);
    d[o + 1] = g * (dg * k1 + lg * k);
    d[o + 2] = Math.min(255, b * (db * k1 + lb * k) + lift * k1);
  }
  ctx.putImageData(im, x, y);
}

// Rooms that are outside: the jungle 1 - 10, the rooftops 49 - 62 and the outdoor rooms / desert 63 - 76
export const isOutdoorRoom = (id) => /^\d+$/.test(String(id)) && ((Number(id) >= 1 && Number(id) <= 10) || (Number(id) >= 49 && Number(id) <= 76));
// Rooms that are ALWAYS lit up, whatever the settings: the I rooms and boss rooms (a room with a boss in it, or one marked boss in its room data later)
export function alwaysLit(room) {
  if (!room) return false;
  if (/^i\d+$/.test(String(room.id))) return true;
  if (room.meta && room.meta.boss) return true;
  return Boolean(room.enemies && room.enemies.some((e) => e.isBoss));
}
// does the night look apply in this room with these settings? (the interiors can be left lit with NIGHT INSIDE - LIT)
export function nightApplies(room, fixes) {
  if (!room || !fixes || fixes.night === 'off' || alwaysLit(room)) return false;
  return isOutdoorRoom(room.id) || fixes.nightin !== 'lit';
}

// The play picture is tinted on the graphics card (crt.js, no readback). Only when WebGL is missing does the slow canvas version run.
export function drawNight(ctx, world) {
  const level = (world.fixes && world.fixes.night) || 'off';
  const crt = world.crt;
  const applies = nightApplies(world.room, world.fixes);
  const gpu = crt && crt.setNight(level);
  if (crt) {
    crt.nightRect = null;
    crt.nightLive = Boolean(gpu) && !world.editor && applies;
    const p = world.player, cam = world.cam;
    const light = world.fixes.nightlight !== 'off';
    crt.nightAmbient = crt.nightLive && light; // NIGHT LIGHT: the surroundings a bit darker ...
    let glows = null;
    if (crt.nightLive && cam) {
      glows = [];
      if (light && p && !p.dead) glows.push({ x: SIDE_PAD + p.x - cam.x, y: p.y - cam.y - 14, r: 46 }); // ... a circle of light around you ...
      for (const it of (world.room && world.room.items) || []) { // ... a small one around every helper arrow, so they can always be seen (even with NIGHT LIGHT off) ...
        if (glows.length >= 8) break;
        if ((it.id !== 'arrow' && it.id !== 'arrowdown') || world.markerHidden(it)) continue;
        const gx = SIDE_PAD + it.x - cam.x, gy = it.y - cam.y - 1;
        if (gx < SIDE_PAD - 24 || gx > SIDE_PAD + GAME_W + 24 || gy < -24 || gy > GAME_H + 24) continue;
        glows.push({ x: gx, y: gy, r: 22 });
      }
      if (light) for (const e of (world.room && world.room.enemies) || []) { // ... and a smaller one around every guard that is on the screen
        if (glows.length >= 8) break;
        if (e.dead) continue;
        const gx = SIDE_PAD + e.x - cam.x, gy = e.y - cam.y - 14;
        if (gx < SIDE_PAD - 30 || gx > SIDE_PAD + GAME_W + 30 || gy < -30 || gy > GAME_H + 30) continue;
        glows.push({ x: gx, y: gy, r: 32 });
      }
      if (!glows.length) glows = null;
    }
    crt.nightGlow = glows;
  }
  if (gpu || world.editor || !applies) return;
  nightPass(ctx, SIDE_PAD, 0, GAME_W, GAME_H, level);
}
