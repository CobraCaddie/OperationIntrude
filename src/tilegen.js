// ---------------------------------------------------------------------------
// Tile pieces of the room art + the "random" fill for greenery / dirt / sky.   (see assets/tileset/, tools/build-tileset.mjs)
//
// The art is built from 8x8 tiles; 2x2 tiles make a 16x16 "meta" tile; 2x2 meta tiles make a 32x32 "block".
// Jungle and dirt are mostly one repeating fill (a 32x32 block of four meta tiles, laid on the 32x32 grid), and the
// borders between jungle and dirt are special pieces that were drawn to fit each other.
//
//   const ts = makeTileset(tilesetJson, roomsJson);
//   // explicit pieces (for hand drawing):
//   setTile(map, w, tx, ty, tileId)  setMeta(ts, map, w, mx, my, metaId)  setBlock(ts, map, w, bx, by, blockId)
//   // the best-guess fill: paint a mask (1 jungle, 2 dirt, 3 sky, 0 leave alone) and let it choose the pieces
//   const out = randomFill(ts, mask, w, h, { seed: 1, variety: 1 });     // tile ids (-1 where the mask is 0)
//
// A "map" is a flat array of tile numbers, w tiles wide (8x8 level; w and h should be even).
// ---------------------------------------------------------------------------
import { classifyTile } from './tileclass.js?v=mx5ek3io';

// mask values: 0 = leave alone; what 1, 2, 3 mean depends on the set (tileset.json "maskClasses"):
//   jungle set: 1 jungle, 2 dirt, 3 sky      base set: 1 floor (green), 2 dark floor
// (and 4 = "mixed", only in the jungle set: a spot where jungle and dirt meet, which maskFromTiles makes from mixed tiles)
export const MASK = { NONE: 0, JUNGLE: 1, DIRT: 2, SKY: 3 };

export function makeTileset(set, rooms = {}) {
  const ts = { set, rooms, tileClass: set.tiles.kind, meta: set.meta.tiles, metaKind: set.meta.kind, metaQuad: set.meta.quad, metaSides: set.meta.sides, metaUses: set.meta.uses, blocks: set.blocks.meta, fills: set.fills };
  ts.right = new Set(set.pairs.right.map((p) => p[0] * 4096 + p[1]));
  ts.below = new Set(set.pairs.below.map((p) => p[0] * 4096 + p[1]));
  ts.maskClass = set.maskClasses; ts.mixed = set.mixedClass; ts.maskFills = set.maskFills;
  // the meta tiles the random fill may use: fills and their borders (not buildings, fences, walls...: those are placed by hand)
  ts.candidates = ts.metaKind.map((k, i) => (k === 'piece' || k === 'wall' || k === 'wall-edge' || (set.style === 'base' && k === 'edge') ? -1 : i)).filter((i) => i >= 0);
  if (set.style === 'base') {
    const keep = new Set(Object.values(set.fills).flatMap((f) => (f.block !== undefined ? f.meta : [f.meta])));
    ts.candidates = ts.candidates.filter((i) => keep.has(i));
  }
  return ts;
}

// ---- explicit pieces
export const setTile = (map, w, tx, ty, id) => { map[ty * w + tx] = id; };
export function setMeta(ts, map, w, mx, my, id) {
  const q = ts.meta[id];
  for (let k = 0; k < 4; k++) map[(my * 2 + (k >> 1)) * w + mx * 2 + (k & 1)] = q[k];
}
export function setBlock(ts, map, w, bx, by, id) {
  const b = ts.blocks[id];
  for (let k = 0; k < 4; k++) setMeta(ts, map, w, bx * 2 + (k & 1), by * 2 + (k >> 1), b[k]);
}

// the mask (1 jungle / 2 dirt / 3 sky / 0 none) of a tile map, judged from the tiles
export function maskFromTiles(ts, map) {
  const back = Object.fromEntries(Object.entries(ts.maskClass).map(([v, l]) => [l, Number(v)]));
  return Uint8Array.from(map, (t) => { if (t < 0) return 0; const c = ts.tileClass[t]; return c === ts.mixed && c ? 4 : back[c] || 0; });
}

// ---- the random fill
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// how well a tile class fits a mask value
function fit(ts, want, cls) {
  if (want === 0) return 1;
  if (want === 4) return cls === ts.mixed ? 1 : cls === ts.maskClass[1] || cls === ts.maskClass[2] ? 0.5 : 0; // a mixed spot: any of the two, the mixed ones best
  const c = ts.maskClass[want];
  return cls === c ? 1 : cls === ts.mixed && want <= 2 ? 0.5 : 0;
}

// opts: { seed, variety (0 = always the plainest choice, 1 = default, 3 = very mixed), pattern (keep the original repeating fill, default true) }
export function randomFill(ts, mask, w, h, opts = {}) {
  const rand = rng(opts.seed ?? 1), variety = opts.variety ?? 1, pattern = opts.pattern !== false;
  const out = new Int32Array(w * h).fill(-1);
  const mw = Math.floor(w / 2), mh = Math.floor(h / 2), chosen = new Int32Array(mw * mh).fill(-1);
  const fills = ts.fills;
  const patternMeta = (v, mx, my) => { const f = fills[ts.maskFills[v]]; return !f ? -1 : f.block !== undefined ? f.meta[(my & 1) * 2 + (mx & 1)] : f.meta; };
  const segMatch = (a, b) => { let n = 0; for (let i = 0; i < 4; i++) if (a[i] === b[i]) n++; return n / 4; };
  for (let my = 0; my < mh; my++) for (let mx = 0; mx < mw; mx++) {
    const want = [0, 1, 2, 3].map((k) => mask[(my * 2 + (k >> 1)) * w + mx * 2 + (k & 1)]);
    if (want.every((v) => v === 0)) continue;
    const set = want.filter((v) => v !== 0); // the parts of this spot that the mask paints (the rest is left alone: walls, objects...)
    const pure = set.length > 0 && set.every((v) => v === set[0]) && set[0] >= 1 && set[0] <= 3;
    const left = mx > 0 ? chosen[my * mw + mx - 1] : -1, up = my > 0 ? chosen[(my - 1) * mw + mx] : -1;
    let bestScore = -1e9, best = -1;
    for (const id of ts.candidates) {
      const quad = ts.metaQuad[id];
      let s = 0;
      for (let k = 0; k < 4; k++) s += 10 * fit(ts, want[k], quad[k]);
      if (pure && pattern && id === patternMeta(set[0], mx, my)) s += 6;
      if (left >= 0) { s += 3 * segMatch(ts.metaSides[left][1], ts.metaSides[id][3]) + (ts.right.has(left * 4096 + id) ? 3 : 0); }
      if (up >= 0) { s += 3 * segMatch(ts.metaSides[up][2], ts.metaSides[id][0]) + (ts.below.has(up * 4096 + id) ? 3 : 0); }
      s += 0.3 * Math.log(1 + ts.metaUses[id]) + rand() * 1.5 * variety;
      if (s > bestScore) { bestScore = s; best = id; }
    }
    chosen[my * mw + mx] = best;
    for (let k = 0; k < 4; k++) if (want[k] !== 0) out[(my * 2 + (k >> 1)) * w + mx * 2 + (k & 1)] = ts.meta[best][k];
  }
  return out;
}

// draw a tile map into an RGBA buffer (atlas: { data: RGBA bytes, w }); tiles < 0 are left alone
export function renderMap(ts, atlas, map, w, h, rgba) {
  const cols = ts.set.atlas.cols;
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const t = map[ty * w + tx];
    if (t < 0) continue;
    const ax = (t % cols) * 8, ay = Math.floor(t / cols) * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const s = ((ay + y) * atlas.w + ax + x) * 4, d = ((ty * 8 + y) * w * 8 + tx * 8 + x) * 4;
      rgba[d] = atlas.data[s]; rgba[d + 1] = atlas.data[s + 1]; rgba[d + 2] = atlas.data[s + 2]; rgba[d + 3] = 255;
    }
  }
  return rgba;
}
