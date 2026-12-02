// ---------------------------------------------------------------------------
// ARENA level model + navigation. PURE (runs in node: tools/test-arena-level.mjs). The level data is src/arenalevel.js (made by
// tools/make-arena.py: collision, warps, doors, pickups, spawn points of the 24 rooms).
//   ArenaLevel   rooms with collision + doors, the warp rule (the main game's touchedWarp), a spot-finder
//   Nav          a breadth-first map of the whole level on an 8 px grid, for the bots (and the tests: is everything reachable?)
// ---------------------------------------------------------------------------
import { Collision } from './collision.js?v=mx5fgtzh';
import { TILE, PLAYER } from './config.js?v=mx5fgtzh';

const W = 256, H = 192, CELL = 8, CW = W / CELL, CH = H / CELL;
const BOXW = PLAYER.hitbox.w, BOXH = PLAYER.hitbox.h;
const boxAt = (x, y) => [x - BOXW / 2, y - BOXH, x + BOXW / 2, y];
const DOOR = 32; // the door picture (assets/sprites/items/doorup.png) is 32 x 32, centred on x, y

export class ArenaLevel {
  constructor(data) {
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.start = data.start;
    this.rooms = new Map();
    for (const [rid, r] of Object.entries(data.rooms)) {
      const col = Collision.fromData(r.collision, 16, 12);
      const doors = (r.doors || []).map((d, i) => ({ uid: `${rid}:${i}`, id: d.id, x: d.x, y: d.y, open: false, rect: [d.x - DOOR / 2, d.y - DOOR / 2, d.x + DOOR / 2, d.y + DOOR / 2] }));
      const room = { id: rid, title: r.title, kind: r.kind, music: r.music, w: W, h: H, collision: col, doors };
      col.blockers = () => room.doors.filter((d) => !d.open).map((d) => d.rect); // closed doors are walls
      this.rooms.set(rid, room);
    }
    this.spawns = data.spawns.map((s) => ({ ...s }));
    this.pickups = data.pickups.map((p) => ({ ...p }));
  }

  room(id) { return this.rooms.get(id); }
  resetDoors() { for (const r of this.rooms.values()) for (const d of r.doors) d.open = false; }

  // the warp a body at feet (x, y) triggers right now (the main game's rule: an edge warp needs the feet box to reach that side of the tile)
  touchedWarp(room, x, y) {
    const col = room.collision;
    const [l, t, r, b] = boxAt(x, y);
    const cx = Math.floor(x / TILE);
    const cy = Math.floor((y - 3) / TILE);
    for (let ty = Math.floor(t / TILE); ty <= Math.floor((b - 0.001) / TILE); ty++) {
      for (let tx = Math.floor(l / TILE); tx <= Math.floor((r - 0.001) / TILE); tx++) {
        const w = col.warp(tx, ty);
        if (!w) continue;
        const x0 = tx * TILE, y0 = ty * TILE;
        if (room.doors.some((d) => !d.open && x0 < d.rect[2] && x0 + TILE > d.rect[0] && y0 < d.rect[3] && y0 + TILE > d.rect[1])) continue; // a closed door over the warp turns it off
        if (!w.edge) { if (tx === cx && ty === cy) return { ...w, tx, ty }; continue; }
        if ((w.edge === 'right' && r >= x0 + TILE) || (w.edge === 'left' && l <= x0) || (w.edge === 'top' && t <= y0) || (w.edge === 'bottom' && b >= y0 + TILE)) return { ...w, tx, ty };
      }
    }
    return null;
  }

  // the nearest free spot to (x, y) (a body's feet box not inside anything solid or a closed door)
  freeSpot(room, x, y) {
    const free = (px, py) => px >= 0 && py >= 0 && px < W && py < H && !room.collision.blocked(...boxAt(px, py));
    if (free(x, y)) return [x, y];
    for (let r = 1; r <= 96; r++) {
      for (let a = 0; a < 24; a++) {
        const px = Math.round(x + Math.cos((a / 24) * Math.PI * 2) * r);
        const py = Math.round(y + Math.sin((a / 24) * Math.PI * 2) * r);
        if (free(px, py)) return [px, py];
      }
    }
    return [x, y];
  }

  // where the warp w, taken from feet (x, y), puts you down: { room, x, y }
  arrival(w, x, y) {
    const dest = this.rooms.get(w.room);
    const [ax, ay] = this.freeSpot(dest, w.x ?? x, w.y ?? y);
    return { room: w.room, x: ax, y: ay };
  }

  // a body at feet (x, y) touching a closed door opens it (no door here is locked). Returns the doors opened.
  touchDoors(room, x, y) {
    const [l, t, r, b] = boxAt(x, y);
    const opened = [];
    for (const d of room.doors) {
      if (d.open) continue;
      if (l - 1 < d.rect[2] && r + 1 > d.rect[0] && t - 1 < d.rect[3] && b + 1 > d.rect[1]) { d.open = true; opened.push(d); }
    }
    return opened;
  }
}

// ---- navigation ------------------------------------------------------------------------------------------
export class Nav {
  constructor(level) {
    this.level = level;
    this.ids = [...level.rooms.keys()];
    this.index = new Map(this.ids.map((id, i) => [id, i]));
    this.per = CW * CH;
    this.N = this.ids.length * this.per;
    this.free = new Uint8Array(this.N); // 1 = a body can stand on this cell's spot (doors count as open)
    this.jump = new Map(); // node -> [{ to, dir }]: a warp reached by walking `dir` from this cell
    this.build();
  }

  node(room, cx, cy) { return this.index.get(room) * this.per + cy * CW + cx; }
  split(n) { const ri = Math.floor(n / this.per); const k = n % this.per; return { room: this.ids[ri], cx: k % CW, cy: Math.floor(k / CW) }; }
  // the spot a cell stands for: the feet are at the bottom of the cell
  spot(cx, cy) { return [cx * CELL + CELL / 2, cy * CELL + CELL - 1]; }

  build() {
    const lv = this.level;
    for (const [rid, room] of lv.rooms) {
      const saved = room.collision.blockers;
      room.collision.blockers = null; // (static: closed doors do not stop the planner, a bot just opens them on the way)
      for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
        const [x, y] = this.spot(cx, cy);
        if (!room.collision.blocked(...boxAt(x, y))) this.free[this.node(rid, cx, cy)] = 1;
      }
      room.collision.blockers = saved;
    }
    // warps: from a free cell near a warp tile walk each way up to 14 px; the first warp touched is the link
    const saveDoors = new Map();
    for (const [rid, room] of lv.rooms) { saveDoors.set(rid, room.doors.map((d) => d.open)); room.doors.forEach((d) => { d.open = true; }); }
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    for (const [rid, room] of lv.rooms) {
      const wt = [...room.collision.warps.keys()].map((k) => [k % 16, Math.floor(k / 16)]);
      if (!wt.length) continue;
      for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
        const n = this.node(rid, cx, cy);
        if (!this.free[n]) continue;
        const [x0, y0] = this.spot(cx, cy);
        if (!wt.some(([tx, ty]) => Math.abs(tx * TILE + 8 - x0) < 36 && Math.abs(ty * TILE + 8 - y0) < 36)) continue;
        for (const [dn, [dx, dy]] of Object.entries(dirs)) {
          let x = x0, y = y0;
          for (let s = 0; s < 14; s++) {
            const nx = x + dx, ny = y + dy;
            if (room.collision.blocked(...boxAt(nx, ny))) break;
            x = nx; y = ny;
            const w = lv.touchedWarp(room, x, y);
            if (w) {
              const a = lv.arrival(w, x, y);
              const cell = this.cellOf(a.room, a.x, a.y);
              if (cell !== null) (this.jump.get(n) || this.jump.set(n, []).get(n)).push({ to: cell, dir: dn });
              break;
            }
          }
        }
      }
    }
    for (const [rid, room] of lv.rooms) room.doors.forEach((d, i) => { d.open = saveDoors.get(rid)[i]; });
  }

  // the free cell nearest to (x, y) of a room (null if none)
  cellOf(room, x, y) {
    const cx0 = Math.max(0, Math.min(CW - 1, Math.floor(x / CELL)));
    const cy0 = Math.max(0, Math.min(CH - 1, Math.floor((y - 1) / CELL)));
    for (let r = 0; r < 12; r++) {
      let best = null, bd = 1e9;
      for (let cy = cy0 - r; cy <= cy0 + r; cy++) for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
        if (cx < 0 || cy < 0 || cx >= CW || cy >= CH) continue;
        if (Math.max(Math.abs(cx - cx0), Math.abs(cy - cy0)) !== r) continue;
        const n = this.node(room, cx, cy);
        if (!this.free[n]) continue;
        const d = Math.hypot(cx - cx0, cy - cy0);
        if (d < bd) { bd = d; best = n; }
      }
      if (best !== null) return best;
    }
    return null;
  }

  // breadth-first from a spot: { dist, from, dir } (dist -1 = not reachable; from = the node before; dir = set when that step was a warp walk)
  search(room, x, y) {
    const start = this.cellOf(room, x, y);
    const dist = new Int32Array(this.N).fill(-1);
    const from = new Int32Array(this.N).fill(-1);
    const wdir = new Array(this.N);
    if (start === null) return { start: null, dist, from, wdir };
    const q = new Int32Array(this.N);
    let h = 0, t = 0;
    q[t++] = start; dist[start] = 0;
    while (h < t) {
      const n = q[h++];
      const k = n % this.per, cx = k % CW, cy = Math.floor(k / CW), base = n - k;
      const nb = [];
      if (cx > 0) nb.push([base + k - 1, null]);
      if (cx < CW - 1) nb.push([base + k + 1, null]);
      if (cy > 0) nb.push([base + k - CW, null]);
      if (cy < CH - 1) nb.push([base + k + CW, null]);
      const js = this.jump.get(n);
      if (js) for (const j of js) nb.push([j.to, j.dir]);
      for (const [m, d] of nb) {
        if (!this.free[m] || dist[m] >= 0) continue;
        dist[m] = dist[n] + 1; from[m] = n; if (d) wdir[m] = d;
        q[t++] = m;
      }
    }
    return { start, dist, from, wdir };
  }

  // the cells to walk from the search's start to `goal`: [{ room, cx, cy, warp?: dir }] (warp = walk that way from the PREVIOUS cell)
  pathTo(res, goal) {
    if (goal === null || res.dist[goal] < 0) return null;
    const out = [];
    for (let n = goal; n !== -1 && n !== res.start; n = res.from[n]) out.push({ ...this.split(n), warp: res.wdir[n] || null, node: n });
    return out.reverse();
  }
}
