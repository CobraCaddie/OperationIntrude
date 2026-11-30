// ---------------------------------------------------------------------------
// ELECTRIC rooms (room editor: "Electric room"). The grey floor squares of the room picture (the ones of room 44) are electric:
//  - while the electricity is ON the grey of those squares cycles through ELECTRIC.colours, each colour for ELECTRIC.stepTicks ticks
//    (5 colours, 16 ticks each, going up and back down: 8 steps = 128 ticks for the round; coming into the room it starts part-way
//    through the round; the very first picture still shows the plain grey for 1 tick like the footage);
//  - standing on one of those tiles (a 16x16 piece of floor that holds the grey squares, the dark corner of its edge pieces included) hurts
//    you for 1 pixel of life, and the invincibility after that hit is only 16 ticks (ELECTRIC.invuln; a normal hit gives RULES.invulnTicks);
//  - the PANEL (item editor: PANEL, 8x16, art assets/sprites/items/panel.png, GREEN (0,148,0) = see-through because the picture has pink in it)
//    switches it off: a MISSILE (the only weapon that can) that explodes on it or next to it destroys it until you leave the room (it is back when you come in again) and the squares turn back to the plain grey and stop hurting. A room with no panel placed stays dangerous for ever.
// The ELECTRIC EDITOR (H) sets which 8x8 cells are electric by hand (saved with the collision as "electric"); see docs/electric_rooms.txt.
// Everything you may want to change is in ELECTRIC below.
// ---------------------------------------------------------------------------
export const ELECTRIC = {
  stepTicks: 16, // every colour is shown this long
  // the 5 colours, darkest first (exact colours from your pictures). The floor goes 1 2 3 4 5 4 3 2 1 2 ... (up to the end, then back in order)
  colours: ['#c84c0c', '#fc9838', '#fcd8a8', '#fcbcb0', '#fcfcfc'],
  sequence: [0, 1, 2, 3, 4, 3, 2, 1], // one round = 8 steps = 128 ticks
  startPos: 3, // coming into the room the floor is already part-way through the round: it starts at colour 4 going up (as in the footage: 4, 5, 4, 3, 2, 1, 2, 3, 4 ...)
  startTick: 2, // the colours start on the 2nd tick in the room (tick 1 = the plain grey, as in the footage)
  greys: [[116, 116, 116, 4]], // the colour of the squares in the room pictures (grey 116, every electric room uses it) + how many of the 64 middle pixels of a tile must have it
  minGrey: 4, // (the search of the picture) a 16x16 tile counts as electric when this many grey pixels sit in the middle of its 8x8 cells
  damage: 1,
  invuln: 16, // the invincibility after the shock (ticks)
  tile: 16,
};

export const isElectricRoom = (room) => Boolean(room && room.meta && room.meta.electric);

// the panels of the room that are still there / the ones the room has at all
const panelsLeft = (room) => (room.items || []).filter((it) => it.id === 'panel');
const panelsAll = (room) => (room.itemDefs || []).filter((it) => it.id === 'panel');
// is the electricity on? (a room without any panel: always)
export function electricOn(world, room = world.room) {
  if (!isElectricRoom(room)) return false;
  if (!panelsAll(room).length) return true;
  return world.editor ? true : panelsLeft(room).length > 0;
}

// find the electric cells (8x8) and the grey pixels in them. The picture is searched once (per 16x16 tile, as always); what you set in the
// electric editor (collision "electric": 1 = electric, 2 = not electric) is then laid over it. Cached on the room (room.electricData is
// deleted whenever the picture or your settings change).
function base(room) {
  const bg = room.bg;
  if (room.electricBase && room.electricBase.bg === bg) return room.electricBase;
  const b = { bg, tiles: new Set(), cols: 0, rows: 0, px: null, w: 0, h: 0, ok: false };
  room.electricBase = b;
  try {
    const w = bg.width, h = bg.height, T = ELECTRIC.tile;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(room.bgOrig || bg, 0, 0);
    const px = g.getImageData(0, 0, w, h).data;
    const cols = Math.ceil(w / T), rows = Math.ceil(h / T);
    b.cols = cols; b.rows = rows; b.w = w; b.h = h;
    // the squares are the grey 116 of the room pictures
    let best = null;
    for (const [gr, gg, gb, need] of ELECTRIC.greys) {
      const grey = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (px[i] === gr && px[i + 1] === gg && px[i + 2] === gb) grey[y * w + x] = 1; }
      const tiles = new Set();
      for (let ty = 0; ty < rows; ty++) {
        for (let tx = 0; tx < cols; tx++) {
          let n = 0;
          for (let y = ty * T; y < Math.min(h, ty * T + T); y++) for (let x = tx * T; x < Math.min(w, tx * T + T); x++) if (x % 8 >= 3 && x % 8 <= 6 && y % 8 >= 3 && y % 8 <= 6 && grey[y * w + x]) n++;
          if (n >= need) tiles.add(ty * cols + tx);
        }
      }
      if (!best || tiles.size > best.tiles.size) best = { grey, tiles };
    }
    b.grey = best.grey; b.tiles = best.tiles;
    b.ok = true;
  } catch { /* a picture that cannot be read: the room just stays plain */ }
  return b;
}

// is cell (cx, cy) electric? (your setting, else the search of the picture)
const autoCell = (b, cx, cy) => b.tiles.has((cy >> 1) * b.cols + (cx >> 1));
export function electricCell(room, cx, cy) {
  const b = base(room);
  if (!b.ok) return false;
  const W = b.cols * 2;
  const o = room.collision && room.collision.electric ? room.collision.electric[cy * W + cx] : 0;
  return o ? o === 1 : autoCell(b, cx, cy);
}
// what the picture alone says (the editor shows it under your own settings)
export const autoElectricCell = (room, cx, cy) => { if (!room.bg) return false; const b = base(room); return b.ok && autoCell(b, cx, cy); };

function analyse(room) {
  const bg = room.bg;
  if (room.electricData && room.electricData.bg === bg) return room.electricData;
  const b = base(room);
  const data = { bg, cells: new Set(), cols: b.cols * 2, mask: null, colourCanvas: {}, ok: false };
  room.electricData = data;
  if (!b.ok) return data;
  try {
    const { w, h } = b;
    const W = b.cols * 2;
    const rowsC = b.rows * 2;
    for (let cy = 0; cy < rowsC; cy++) for (let cx = 0; cx < W; cx++) if (electricCell(room, cx, cy)) data.cells.add(cy * W + cx);
    // the mask: every grey pixel inside an electric cell
    const m = document.createElement('canvas');
    m.width = w; m.height = h;
    const mg = m.getContext('2d', { willReadFrequently: true });
    const out = mg.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!b.grey[y * w + x] || !data.cells.has((y >> 3) * W + (x >> 3))) continue;
      const i = (y * w + x) * 4;
      out.data[i] = out.data[i + 1] = out.data[i + 2] = out.data[i + 3] = 255;
    }
    mg.putImageData(out, 0, 0);
    data.mask = m;
    data.ok = true;
  } catch { /* the room just stays plain */ }
  return data;
}

// which colour (0 .. colours.length - 1) at `t` ticks into the room, or -1 for the plain grey
export function electricStep(t) {
  if (t < ELECTRIC.startTick) return -1;
  const n = ELECTRIC.sequence.length;
  return ELECTRIC.sequence[(ELECTRIC.startPos + Math.floor((t - ELECTRIC.startTick) / ELECTRIC.stepTicks)) % n];
}

function colourCanvas(data, k) {
  if (data.colourCanvas[k]) return data.colourCanvas[k];
  const c = document.createElement('canvas');
  c.width = data.mask.width; c.height = data.mask.height;
  const g = c.getContext('2d');
  g.drawImage(data.mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = ELECTRIC.colours[k];
  g.fillRect(0, 0, c.width, c.height);
  return (data.colourCanvas[k] = c);
}

// drawn right after the room picture (everything else stands on top of it)
export function drawElectric(ctx, world, room) {
  if (!isElectricRoom(room) || !room.bg) return;
  const data = analyse(room);
  if (!data.ok) return;
  const on = electricOn(world, room);
  if (!on && !world.editor) return; // switched off: the plain grey of the picture
  const t = world.editor ? ELECTRIC.startTick : world.tickN - (room.bridgeT0 || 0); // (the cycle starts when you come in; the editors show the first colour)
  const k = electricStep(t);
  if (k < 0) return;
  ctx.drawImage(colourCanvas(data, k), 0, 0);
}

// is the player's hit box on an electric cell?
export function electricHit(world, p) {
  const room = world.room;
  if (!isElectricRoom(room) || !room.bg || !electricOn(world, room)) return false;
  const d = analyse(room);
  if (!d.ok) return false;
  const [l, t, r, b] = p.box();
  for (let cy = Math.floor(t / 8); cy <= Math.floor((b - 0.001) / 8); cy++) {
    for (let cx = Math.floor(l / 8); cx <= Math.floor((r - 0.001) / 8); cx++) if (d.cells.has(cy * d.cols + cx)) return true;
  }
  return false;
}

// does `box` touch a panel? (the missile explodes on it)
export function panelHit(world, box, img) {
  if (!world.room || world.editor) return false;
  return panelsLeft(world.room).some((it) => { const p = panelBox(it, img); return box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1]; });
}

// an explosion that covers `box` ([l, t, r, b]) destroys the panels it touches (only the MISSILE calls this: src/missile.js)
const panelBox = (it, img) => { const w = img ? img.width : 8, h = img ? img.height : 16; const l = Math.round(it.x - w / 2), t = Math.round(it.y) - h + 4; return [l, t, l + w, t + h]; };
export function panelBlast(world, box, img) {
  const room = world.room;
  if (!room || world.editor) return;
  for (const it of panelsLeft(room)) {
    const p = panelBox(it, img);
    if (!(box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
    room.items = room.items.filter((x) => x !== it);
    // (not saved as taken: the panel is back, and the electricity with it, the next time you come into the room)
    if (world.net && world.net.online && it.uid) { // co-op: gone for the partner too
      world.net.send('take', { room: room.id, uid: it.uid, panel: true });
    }
  }
}
