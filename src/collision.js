import { TILE } from './config.js?v=mx5ek3io';
import { isRoomId } from './util.js?v=mx5ek3io';

// Optional part of a warp tile you must touch (omitted = standing on the tile is enough).
export const WARP_EDGES = ['top', 'left', 'right', 'bottom', 'bl', 'br', 'lr']; // bl / br = corner warps: the main warp is the left (bl) / right (br) one, `alt` is the bottom one; lr = left main + right `alt`

const CELL = TILE / 2; // 8: the collision editor can also paint 8x8 cells

// Per-room collision data: a grid of 16x16 tiles plus warps. A tile is 0 = passable, 1 = solid
// (blocks walking AND sight), 2 = see-through solid (blocks walking, guards still see past it) or
// 3 = deadly (walkable and see-through, but touching it kills the player at once: the black pits of the dark rooms).
// Map edges count as solid, so the player can never leave the room except
// through a warp tile.
export class Collision {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.solid = new Uint8Array(cols * rows); // the type of every tile (for a split tile: its summary, see setCell)
    this.fine = new Map(); // tiles split into four 8x8 cells: key = ty * cols + tx -> Uint8Array(4) of types [top-left, top-right, bottom-left, bottom-right]
    this.warps = new Map(); // key = ty * cols + tx -> { room, x, y } (x / y null = keep the player's own)
    this.electric = new Uint8Array(cols * 2 * rows * 2); // ELECTRIC rooms (electric editor, H): per 8x8 cell: 0 = leave it to the automatic search of the picture, 1 electric, 2 not electric (src/electric.js)
    this.water = new Uint8Array(cols * 2 * rows * 2); // WATER rooms (water editor, J): what you set per 8x8 cell: 0 = leave it to the automatic search of the picture, 1 shallow, 2 deep, 3 no water (src/water.js)
  }

  // data = parsed data/collision/room_N.json (or null). Resized to cols x rows.
  static fromData(data, cols, rows) {
    const c = new Collision(cols, rows);
    if (!data) return c;
    const src = Array.isArray(data.solid) ? data.solid : [];
    for (let y = 0; y < Math.min(rows, src.length); y++) {
      const row = String(src[y]);
      for (let x = 0; x < Math.min(cols, row.length); x++) {
        c.solid[y * cols + x] = row[x] === '1' ? 1 : row[x] === '2' ? 2 : row[x] === '3' ? 3 : 0;
      }
    }
    if (data.fine && typeof data.fine === 'object') { // 8x8 cells: { "tx,ty": "1020" } (top-left, top-right, bottom-left, bottom-right)
      for (const [k, v] of Object.entries(data.fine)) {
        const m = /^(\d+),(\d+)$/.exec(k);
        if (!m || typeof v !== 'string' || !/^[0-3]{4}$/.test(v)) continue;
        const tx = Number(m[1]), ty = Number(m[2]);
        if (!c.inBounds(tx, ty)) continue;
        for (let i = 0; i < 4; i++) c.setCell(tx * 2 + (i & 1), ty * 2 + (i >> 1), Number(v[i]));
      }
    }
    for (const [key, digits] of [['water', '123'], ['electric', '12']]) { // 8x8 cells (2 x cols wide, 2 x rows high); a 16x16 tile list (cols x rows) is accepted too
      const list = data[key];
      if (!Array.isArray(list)) continue;
      const W = cols * 2;
      const half = list.length === rows && list.every((r) => String(r).length === cols);
      for (let y = 0; y < Math.min(rows * 2, half ? rows : list.length); y++) {
        const row = String(list[y]);
        for (let x = 0; x < Math.min(half ? cols : W, row.length); x++) {
          const v = digits.includes(row[x]) ? Number(row[x]) : 0;
          if (half) { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) c[key][(y * 2 + dy) * W + x * 2 + dx] = v; } else c[key][y * W + x] = v;
        }
      }
    }
    for (const w of Array.isArray(data.warps) ? data.warps : []) {
      // x / y may be null = NONE: the player keeps his own coordinate when he walks through
      if (![w.tx, w.ty].every(Number.isInteger) || !isRoomId(w.room)) continue;
      if (!(Number.isInteger(w.x) || w.x == null) || !(Number.isInteger(w.y) || w.y == null)) continue;
      if (w.tx < 0 || w.ty < 0 || w.tx >= cols || w.ty >= rows) continue;
      const warp = { room: w.room, x: w.x ?? null, y: w.y ?? null };
      if (WARP_EDGES.includes(w.edge)) warp.edge = w.edge;
      if (w.nobino) warp.nobino = true;
      if ((w.edge === 'bl' || w.edge === 'br' || w.edge === 'lr') && w.alt && isRoomId(w.alt.room) && (Number.isInteger(w.alt.x) || w.alt.x == null) && (Number.isInteger(w.alt.y) || w.alt.y == null)) {
        warp.alt = { room: w.alt.room, x: w.alt.x ?? null, y: w.alt.y ?? null };
      }
      c.warps.set(w.ty * cols + w.tx, warp);
    }
    return c;
  }

  toData() {
    const solid = [];
    for (let y = 0; y < this.rows; y++) {
      let row = '';
      for (let x = 0; x < this.cols; x++) row += this.solid[y * this.cols + x];
      solid.push(row);
    }
    const warps = [];
    for (const [key, w] of this.warps) {
      const out = { tx: key % this.cols, ty: Math.floor(key / this.cols), room: w.room, x: w.x ?? null, y: w.y ?? null };
      if (w.edge) out.edge = w.edge;
      if (w.nobino) out.nobino = true;
      if (w.alt) out.alt = { room: w.alt.room, x: w.alt.x ?? null, y: w.alt.y ?? null };
      warps.push(out);
    }
    const out = { cols: this.cols, rows: this.rows, solid, warps };
    if (this.water.some((v) => v)) { out.water = []; const W = this.cols * 2; for (let y = 0; y < this.rows * 2; y++) out.water.push([...this.water.slice(y * W, (y + 1) * W)].join('')); }
    if (this.electric.some((v) => v)) { out.electric = []; const W = this.cols * 2; for (let y = 0; y < this.rows * 2; y++) out.electric.push([...this.electric.slice(y * W, (y + 1) * W)].join('')); }
    if (this.fine.size) {
      out.fine = {};
      for (const key of [...this.fine.keys()].sort((a, b) => a - b)) out.fine[`${key % this.cols},${Math.floor(key / this.cols)}`] = [...this.fine.get(key)].join('');
    }
    return out;
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows;
  }

  isSolid(tx, ty) {
    if (!this.inBounds(tx, ty)) return true;
    const v = this.solid[ty * this.cols + tx];
    return v === 1 || v === 2; // 3 (deadly) can be walked onto
  }

  isDeadly(tx, ty) {
    return this.inBounds(tx, ty) && this.solid[ty * this.cols + tx] === 3;
  }

  // ---- 8x8 cells: a tile can be split into four cells with a type of their own (the collision editor's 8x8 mode).
  // Walking, deadly floor and sight all look at the cell under the pixel; tile-based callers see a split tile's summary
  // (solid if any cell is solid, else see-through if any is, else deadly if any is).
  cellType(cx, cy) { // 8x8 cell coordinates
    const tx = cx >> 1, ty = cy >> 1;
    if (!this.inBounds(tx, ty)) return 1;
    const f = this.fine.get(ty * this.cols + tx);
    return f ? f[(cy & 1) * 2 + (cx & 1)] : this.solid[ty * this.cols + tx];
  }

  typeAtPx(px, py) { return this.cellType(Math.floor(px / CELL), Math.floor(py / CELL)); }

  // value: 0 / 1 / 2 / 3 as setSolid; the tile joins back into one when its four cells are the same
  setCell(cx, cy, value) {
    const tx = cx >> 1, ty = cy >> 1;
    if (!this.inBounds(tx, ty)) return;
    const v = value === 2 ? 2 : value === 3 ? 3 : value ? 1 : 0;
    const key = ty * this.cols + tx;
    let f = this.fine.get(key);
    if (!f) { if (this.solid[key] === v) return; f = new Uint8Array(4).fill(this.solid[key]); this.fine.set(key, f); }
    f[(cy & 1) * 2 + (cx & 1)] = v;
    if (f[0] === f[1] && f[1] === f[2] && f[2] === f[3]) { this.fine.delete(key); this.solid[key] = f[0]; return; }
    this.solid[key] = f.includes(1) ? 1 : f.includes(2) ? 2 : 3;
  }

  // does the pixel box [l, r) x [t, b) touch a deadly cell?
  touchesDeadly(l, t, r, b) {
    const x0 = Math.floor(l / CELL), x1 = Math.floor((r - 0.001) / CELL);
    const y0 = Math.floor(t / CELL), y1 = Math.floor((b - 0.001) / CELL);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (this.cellType(cx, cy) === 3) return true;
    return false;
  }

  isDeadlyPx(px, py) { return this.typeAtPx(px, py) === 3; }
  blocksSightPx(px, py) { return this.typeAtPx(px, py) === 1; }

  // does this tile stop a line of sight? (see-through tiles do not)
  blocksSight(tx, ty) {
    return !this.inBounds(tx, ty) || this.solid[ty * this.cols + tx] === 1;
  }

  tileType(tx, ty) {
    return this.inBounds(tx, ty) ? this.solid[ty * this.cols + tx] : 1;
  }

  // value: 0 passable, 1 solid, 2 see-through solid, 3 deadly (true = 1, false = 0)
  setSolid(tx, ty, value) {
    if (this.inBounds(tx, ty)) { this.solid[ty * this.cols + tx] = value === 2 ? 2 : value === 3 ? 3 : value ? 1 : 0; this.fine.delete(ty * this.cols + tx); }
  }

  warp(tx, ty) {
    return this.inBounds(tx, ty) ? this.warps.get(ty * this.cols + tx) || null : null;
  }

  // Binoculars: the room each side of this room leads to, found from the warps on the edge tiles
  // (corners never hold a warp). Warps marked "no binocular" are ignored. A side with no warp = null.
  edgeRooms() {
    const tally = { up: new Map(), down: new Map(), left: new Map(), right: new Map() };
    const add = (side, w) => {
      if (!w || w.nobino) return;
      tally[side].set(w.room, (tally[side].get(w.room) || 0) + 1);
    };
    for (let tx = 1; tx < this.cols - 1; tx++) {
      add('up', this.warp(tx, 0));
      add('down', this.warp(tx, this.rows - 1));
    }
    for (let ty = 1; ty < this.rows - 1; ty++) {
      add('left', this.warp(0, ty));
      add('right', this.warp(this.cols - 1, ty));
    }
    const out = {};
    for (const side of Object.keys(tally)) {
      let best = null;
      let n = 0;
      for (const [room, c] of tally[side]) if (c > n) { best = room; n = c; }
      out[side] = best;
    }
    return out;
  }

  setWarp(tx, ty, warp) {
    if (!this.inBounds(tx, ty)) return;
    const key = ty * this.cols + tx;
    if (warp) this.warps.set(key, warp);
    else this.warps.delete(key);
  }

  // Guards (and dogs) may not step ONTO an open door (it looks wrong). `guardBlockers()` = the rectangles of the open doors; a guard already
  // standing on one (the door opened under him) may still walk off it: only a door the new box touches and the current box does not blocks.
  guardBlocked(nb, cur) {
    return Boolean(this.guardBlockers && this.guardBlockers().some((d) => nb[0] < d[2] && nb[2] > d[0] && nb[1] < d[3] && nb[3] > d[1] && !(cur[0] < d[2] && cur[2] > d[0] && cur[1] < d[3] && cur[3] > d[1])));
  }

  // Does the pixel box [l, r) x [t, b) touch a solid tile (or leave the map)?
  blocked(l, t, r, b) {
    if (this.blockers && this.blockers().some((d) => l < d[2] && r > d[0] && t < d[3] && b > d[1])) return true; // closed doors
    const x0 = Math.floor(l / CELL);
    const x1 = Math.floor((r - 0.001) / CELL);
    const y0 = Math.floor(t / CELL);
    const y1 = Math.floor((b - 0.001) / CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const v = this.cellType(cx, cy);
        if (v === 1 || v === 2) return true;
      }
    }
    return false;
  }
}
