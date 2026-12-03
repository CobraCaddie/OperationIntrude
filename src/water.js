// ---------------------------------------------------------------------------
// WATER rooms (room editor: "Water room"). Two kinds of 16x16 floor tiles are found in the room picture:
//  - SHALLOW water: light grey dotted floor (grey 117 with a few lighter 190 dots, no black). Your hit box stays the same, but
//    you always use your STANDING sprite (armed or not), only its top 16 pixels are drawn, and the sprite sits 8 pixels lower
//    for 16 ticks, then 9 pixels lower for 16 ticks, and so on. The offset starts again at 8 when you step in and is gone the
//    moment you step out.
//  - DEEP water: dark grey wavy floor (two exact 8x8 patterns, WATER.deepBlocks). Your sprite is replaced by a white PUDDLE
//    (assets/sprites/effects/puddle_1.png / puddle_2.png, 16 x 8) that swaps its two pictures every 16 ticks. Bullets cannot hit
//    you in deep water. Without the OXYGEN equipped (and owned) you lose 1 life with the invincibility of 16 ticks (the
//    "Deep water" sound event of the M screen; if it has no track of its own the normal hurt sound plays).
// The 8x8 cell under the middle of your hit box decides (the hit box itself never changes). Everything you may tune is in WATER.
// You can change which cells are water in the WATER editor (J): SHALLOW, DEEP and NO WATER brushes at 8x8 (G: 16x16), right click hands
// a cell back to the search of the picture (saved with the collision as "water", 8x8 cells); the collision itself is never touched.
// ---------------------------------------------------------------------------
import { loadImage } from './assets.js?v=mx86y55h';
import { drawSubmergedNew, waterPal } from './waterrip.js?v=mx86y55h';

export const WATER = {
  tile: 8, // the water is set per 8x8 cell
  shallowOffsets: [8, 9], // pixels lower than normal, each for stepTicks
  stepTicks: 16,
  puddleTicks: 16, // the puddle changes picture this often
  puddleDy: 0, // puddle: its bottom edge sits at the bottom of the standing sprite (feet + 3) + this
  puddleDx: 0, // ... and it is centred on the player's x + this
  damage: 1,
  invuln: 16,
  keep: 16, // shallow: how many rows of the sprite are drawn (the top ones)
  // the two exact 8x8 patterns of the deep water (k = black, g = grey 117, l = light grey 190), row by row
  deepBlocks: [
    'glgkkkkkkkkkkglgkgllgkkklgkkkkglkkglgkkkkkkkkglgkkglgkkkkkkkkkkk',
    'kkkglgkkllgkkklgkkglgkkkgkkkgllgglgkkkkkkkkkkkkkglgkgllgkgllgkkk',
  ],
};
const DEEP = new Set(WATER.deepBlocks);

export const isWaterRoom = (room) => Boolean(room && room.meta && room.meta.water);

let art = [null, null];
export async function loadWaterArt() {
  art = [await loadImage('assets/sprites/effects/puddle_1.png'), await loadImage('assets/sprites/effects/puddle_2.png')];
}

// work out the 8x8 cells (cached on the room; again when the picture changes): kind[cy * cols + cx] = 0 none, 1 shallow, 2 deep
function analyse(room) {
  const bg = room.bg;
  if (room.waterData && room.waterData.bg === bg) return room.waterData;
  const T = WATER.tile;
  const cols = Math.floor(bg.width / T), rows = Math.floor(bg.height / T);
  const data = { bg, cols, rows, kind: new Uint8Array(cols * rows), ok: false };
  room.waterData = data;
  try {
    const w = bg.width, h = bg.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(room.bgOrig || bg, 0, 0);
    const px = g.getImageData(0, 0, w, h).data;
    const code = (x, y) => { const i = (y * w + x) * 4; const r = px[i], gg = px[i + 1], b = px[i + 2]; return r === 0 && gg === 0 && b === 0 ? 'k' : r === 117 && gg === 117 && b === 117 ? 'g' : r === 190 && gg === 190 && b === 190 ? 'l' : '?'; };
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        let s = '', k = 0, gr = 0, l = 0;
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const q = code(cx * T + x, cy * T + y); s += q; if (q === 'k') k++; else if (q === 'g') gr++; else if (q === 'l') l++; }
        const n = T * T;
        if (DEEP.has(s)) data.kind[cy * cols + cx] = 2;
        else if (k / n < 0.02 && gr / n >= 0.6 && (gr + l) / n >= 0.99) data.kind[cy * cols + cx] = 1;
      }
    }
    data.ok = true;
  } catch { /* a picture that cannot be read: the room just has no water */ }
  return data;
}

// cell = 8x8 square of the room picture (cx, cy); what you set in the water editor overrides the search of the picture
export const waterKindOfCell = (room, cx, cy) => {
  if (!isWaterRoom(room) || !room.bg) return 0;
  const d = analyse(room);
  if (!(d.ok && cx >= 0 && cy >= 0 && cx < d.cols && cy < d.rows)) return 0;
  const o = room.collision && room.collision.water ? room.collision.water[cy * d.cols + cx] : 0;
  return o ? (o === 3 ? 0 : o) : d.kind[cy * d.cols + cx];
};
// what the picture alone says for a cell (the editor shows it under your own settings)
export const autoWaterKind = (room, cx, cy) => { if (!room.bg) return 0; const d = analyse(room); return d.ok && cx >= 0 && cy >= 0 && cx < d.cols && cy < d.rows ? d.kind[cy * d.cols + cx] : 0; };

// 0 = dry, 1 = shallow, 2 = deep: the 8x8 cell under the middle of the player's hit box
export function waterKindAt(world, p) {
  const room = world.room;
  if (!isWaterRoom(room) || !room.bg || world.editor || !p || p.dead) return 0;
  const [l, t, r, b] = p.box();
  const T = WATER.tile;
  return waterKindOfCell(room, Math.floor((l + r) / 2 / T), Math.floor((t + b) / 2 / T));
}

export const oxygenOn = (world) => world.flags.equipped === 'oxygen' && world.items.includes('oxygen');

// the player's own tick: deep water without oxygen hurts; stepping into (deeper) water makes the splash sound
export function waterTick(world, p) {
  if (p.dead || world.editor || world.preview || world.transition > 0 || world.busy) return;
  const kind = waterKindAt(world, p), rid = world.room && world.room.id;
  if (p._wsRoom !== rid) { p._wsRoom = rid; p._wsKind = kind; } // (no splash for the water you already stand in when you come into a room)
  else { if (kind > p._wsKind) world.sfx('waterSplash'); p._wsKind = kind; }
  if (kind === 2 && !oxygenOn(world) && p.invuln <= 0) {
    p.hurt(world, WATER.damage, WATER.invuln, 'deepWater');
    const step = Math.floor(world.tickN / 4);
    p._wHurts = (p._wHurts || []).filter((q) => step - q < 30); p._wHurts.push(step); // (the submerged drawing shows a few bubbles and a ring)
  }
}

// draws the player (drawFn draws him as usual) the way the water asks; true = it was drawn here
export function drawInWater(ctx, world, p, drawFn, yFeet) {
  const kind = waterKindAt(world, p);
  if (kind !== p._wk) { p._wk = kind; p._wSince = world.tickN; } // (the offsets start again each time you step in or out)
  if (!kind) return false;
  const t = Math.max(0, world.tickN - (p._wSince || 0));
  if (world.version && world.version.art === 'new') { // NEW sprites: under the water (deep) / to the waist with a foam line (shallow), both with rings and bubbles
    drawSubmergedNew(ctx, p, kind, Math.floor(world.tickN / 4), waterPal(world), drawFn, yFeet, p._wHurts || []);
    return true;
  }
  if (kind === 2) {
    const img = art[Math.floor(t / WATER.puddleTicks) % 2];
    if (img) ctx.drawImage(img, Math.round(p.x - img.width / 2 + WATER.puddleDx), Math.round(yFeet - img.height + WATER.puddleDy));
    return true;
  }
  const off = WATER.shallowOffsets[Math.floor(t / WATER.stepTicks) % WATER.shallowOffsets.length];
  const top = yFeet - 32; // the standing sprite is 32 high: its top
  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.round(p.x) - 24, top + off, 48, WATER.keep);
  ctx.clip();
  ctx.translate(0, off);
  const walking = p.walking;
  p.walking = false; // the standing sprite, always
  drawFn();
  p.walking = walking;
  ctx.restore();
  return true;
}

// ---- WATER FIX (OPTIONS -> GRAPHICS -> WATER FIX: BLUE, the default / GREY) ------------------------------------------------------------
// BLUE draws the water cells (the 8x8 cells the room counts as water, what you set in the water editor included) with a blue palette:
// black -> (0,64,88) dark blue, grey 117 -> (0,136,136) teal, light grey 190 -> (188,188,188). Deep water gets the dark blue base, shallow
// water the teal one. Only the water cells change; the picture itself is never touched. GREY leaves everything as drawn.
const BLUE_OLD = { k: [0, 64, 88], g: [0, 136, 136], l: [188, 188, 188] };
const BLUE_RAMP = [[6, 20, 58], [8, 34, 82], [12, 58, 120], [22, 88, 160], [42, 124, 196], [90, 168, 226], [168, 216, 244]];
const BLUE_NEW = { k: [6, 26, 74], g: [14, 88, 150], l: [136, 200, 234] }; // ROOMS NEW: a 16-bit blue (deep navy, ocean blue, pale foam)
// cells [cx, cy, width, height] (8x8 cells) that are short dark-water edge strips, too short for the general rules above (they need 5 / 8 in a row)
const EDGE_EXTRA = { 89: [[12, 4, 4, 1], [5, 13, 1, 5]] };
export function drawWaterFix(ctx, world, room) {
  if (!isWaterRoom(room) || !room.bg) return;
  const BLUE = world.version && world.version.rooms === 'new' ? BLUE_NEW : BLUE_OLD;
  let wf = room.waterFix;
  if (!wf || wf.bg !== room.bg || wf.pal !== BLUE) {
    wf = room.waterFix = { bg: room.bg, canvas: null, pal: BLUE };
    try {
      const w = room.bg.width, h = room.bg.height, T = WATER.tile;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(room.bgOrig || room.bg, 0, 0);
      const img = g.getImageData(0, 0, w, h);
      const px = img.data;
      const out = new Uint8ClampedArray(px.length);
      let any = false;
      for (let cy = 0; cy < Math.floor(h / T); cy++) {
        for (let cx = 0; cx < Math.floor(w / T); cx++) {
          if (!waterKindOfCell(room, cx, cy)) continue;
          for (let y = cy * T; y < cy * T + T; y++) {
            for (let x = cx * T; x < cx * T + T; x++) {
              const i = (y * w + x) * 4;
              const r = px[i], gg = px[i + 1], b = px[i + 2];
              const m = r === 0 && gg === 0 && b === 0 ? BLUE.k : r === 117 && gg === 117 && b === 117 ? BLUE.g : r === 190 && gg === 190 && b === 190 ? BLUE.l : null;
              if (!m) continue;
              out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2]; out[i + 3] = 255; any = true;
            }
          }
        }
      }
      // the edge: the sparse 8x8 cell between a rail and the water (only black with a few grey / light dots, nothing else) is water too;
      // only on the left of the water, only that one cell wide, and only when it runs 8 cells or more along the rail (a few such cells beside a wall are left alone)
      const cols = Math.floor(w / T), rows = Math.floor(h / T);
      const sparseAt = (cx, cy, dx, dy, white = false) => { // a cell that is not water, with water next to it (dx, dy: on its right / below), made only of black with a few grey / light dots
        if (waterKindOfCell(room, cx, cy) || !waterKindOfCell(room, cx + dx, cy + dy)) return false;
        let black = 0;
        for (let y = 0; y < T; y++) {
          for (let x = 0; x < T; x++) {
            const i = (((cy * T + y) * w) + cx * T + x) * 4;
            if (px[i] === 0 && px[i + 1] === 0 && px[i + 2] === 0) black++;
            else if (!((px[i] === 117 && px[i + 1] === 117 && px[i + 2] === 117) || (px[i] === 190 && px[i + 1] === 190 && px[i + 2] === 190) || (white && px[i] === 255 && px[i + 1] === 255 && px[i + 2] === 255))) return false;
          }
        }
        return black >= T * T * 0.75;
      };
      const sparse = (cx, cy) => sparseAt(cx, cy, 1, 0);
      for (let cx = 0; cx < cols - 1; cx++) {
        // only a long strip along the rail counts (8 cells or more in a column); a few such cells beside a wall are left alone.
        for (let cy = 0; cy < rows;) {
          if (!sparse(cx, cy)) { cy++; continue; }
          let end = cy;
          while (end < rows && sparse(cx, end)) end++;
          if (end - cy >= 8) {
            for (let yy = cy; yy < end; yy++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
              const i = (((yy * T + y) * w) + cx * T + x) * 4;
              const m = px[i] === 0 ? BLUE.k : px[i] === 117 ? BLUE.g : BLUE.l;
              out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2]; out[i + 3] = 255; any = true;
            }
          }
          cy = end;
        }
      }
      // the same under the rails: the black row between the black bricks and the water (water below it, a run of 5 cells or more along the wall; its white dots become light water dots)
      for (let cy = 0; cy < rows - 1; cy++) {
        for (let cx = 0; cx < cols;) {
          if (!sparseAt(cx, cy, 0, 1, true)) { cx++; continue; }
          let end = cx;
          while (end < cols && sparseAt(end, cy, 0, 1, true)) end++;
          if (end - cx >= 5) {
            for (let xx = cx; xx < end; xx++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
              const i = (((cy * T + y) * w) + xx * T + x) * 4;
              const m = px[i] === 0 ? BLUE.k : px[i] === 117 ? BLUE.g : BLUE.l; // (black, grey, light grey / white)
              out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2]; out[i + 3] = 255; any = true;
            }
          }
          cx = end;
        }
      }
      for (const [ex, ey, ew, eh] of EDGE_EXTRA[room.id] || []) {
        for (let y = ey * T; y < (ey + eh) * T; y++) for (let x = ex * T; x < (ex + ew) * T; x++) {
          const i = (y * w + x) * 4;
          const r = px[i], gg = px[i + 1], b = px[i + 2];
          const m = r === 0 && gg === 0 && b === 0 ? BLUE.k : r === 117 && gg === 117 && b === 117 ? BLUE.g : (r === 190 && gg === 190 && b === 190) || (r === 255 && gg === 255 && b === 255) ? BLUE.l : null;
          if (!m) continue;
          out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2]; out[i + 3] = 255; any = true;
        }
      }
      if (any && room.bgOrig && room.bg !== room.bgOrig) {
        // ROOMS NEW: the water cells keep the shading of the new picture (its vignette, dithers and lit edges); only the colour changes, to a 7-step blue ramp by brightness
        const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
        const g2 = c2.getContext('2d', { willReadFrequently: true });
        g2.drawImage(room.bg, 0, 0);
        const nd = g2.getImageData(0, 0, w, h).data;
        for (let i = 0; i < out.length; i += 4) {
          if (out[i + 3] !== 255) continue;
          const lum = (0.3 * nd[i] + 0.59 * nd[i + 1] + 0.11 * nd[i + 2]) / 255;
          const m = BLUE_RAMP[Math.max(0, Math.min(6, Math.round(lum * 6.4)))];
          out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2];
        }
      }
      if (any) { g.clearRect(0, 0, w, h); g.putImageData(new ImageData(out, w, h), 0, 0); wf.canvas = c; }
    } catch (e) { console.warn('waterfix', e); }
  }
  if (wf.canvas && !(world.fixes && world.fixes.water === 'grey')) ctx.drawImage(wf.canvas, 0, 0); // (GREY: the picture as drawn; the cells are still worked out, the moving water uses them)
}
