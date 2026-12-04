// ---------------------------------------------------------------------------
// The player's LOOK = an outfit (a palette name, or a camo sprite set) + a HEAD, and in snow WINTER arms. The pictures are the normal indexed pictures
// (src/palette.js Sprite: one palette slot number per pixel) edited here, once, when they are first needed, so every outfit gets every head / winter arm
// without a folder of pictures for each. Slots of the NEW art: 2 outline, 3 / 4 / 8 uniform (dark / mid / light), 5 hair brown, 7 hair gold, 6 / 9 / 10 skin.
// The OLD art only has 1 outline, 11 (uniform) and 12 skin; there the beard and the hair are the outline black and the gloves are black.
// ---------------------------------------------------------------------------
import { Sprite } from './palette.js?v=mx8b1p39';

// Both heads are switched OFF for now (set on: true to bring them back); the code and the drawn patches stay.
const ALL_HEADS = [{ id: 'default', label: 'DEFAULT', on: true }, { id: 'mullet', label: 'MULLET AND BEARD', on: false }, { id: 'balaclava', label: 'BALACLAVA', on: false }];
export const HEADS = ALL_HEADS.filter((h) => h.on);
export const HEAD_IDS = HEADS.map((h) => h.id);

const mod = (a, n) => ((a % n) + n) % n;
// The camo patterns (the same functions as tools/make-camo.py): true = the pattern colour (slot 11) at pixel x, y of the 16 x 32 picture.
export const PATTERNS = {
  camo: (x, y) => [0, 1, 2, 3].includes(mod(x * 2 + y * 3, 10)) && mod(Math.floor((x + 2) / 5) + Math.floor(y / 7), 3) !== 2,
  woodland: (x, y) => { const bx = Math.floor(x / 3), by = Math.floor(y / 3); return [0, 1].includes(mod(bx * 7 + by * 13 + bx * by * 5, 5)) || mod(x * 5 + y * 3, 13) === 0; },
  tiger: (x, y) => [0, 1].includes(mod(x * 3 - y, 6)) && mod(Math.floor(y / 4) + Math.floor(x / 3), 4) !== 3,
  desert: (x, y) => { const bx = Math.floor(x / 2), by = Math.floor(y / 2); return [0, 1].includes(mod(bx * 5 + by * 3 + bx * by * 3, 7)); },
};

// HEAD patches: [dx, dy, slot] from the picture's top-left pixel (xl, yt = the first pixel of its first row), absolute palette slots.
// MULLET AND BEARD = the head he drew (front / side / back; 'left' = the side one mirrored). BALACLAVA = the early design (read from the preview he approved).
// Written on every pixel listed, also on transparent ones (the hair sticks out past the old outline).
const MULLET = {
  right: [[-1, 0, 2],[-2, 1, 2],[-1, 1, 5],[-2, 2, 2],[-1, 2, 3],[-3, 3, 2],[-2, 3, 5],[-1, 3, 5],[-2, 4, 5],[0, 4, 5],[1, 4, 7],[-2, 5, 2],[0, 5, 2],[1, 5, 5],[2, 5, 5],[1, 6, 2],[3, 6, 2]],
  down: [[-1, 0, 2],[3, 0, 2],[-2, 1, 2],[-1, 1, 5],[4, 1, 2],[-2, 2, 2],[-1, 2, 4],[3, 2, 3],[-2, 3, 5],[4, 3, 2],[-2, 4, 2],[-1, 4, 5],[-2, 5, 2],[0, 5, 5],[1, 5, 7],[2, 5, 5],[1, 6, 5]],
  up: [[0, 2, 7],[-1, 3, 5],[0, 3, 5],[1, 3, 5],[2, 3, 5],[-2, 4, 2],[0, 4, 5],[1, 4, 5],[4, 4, 2],[-2, 5, 2],[1, 5, 5],[2, 5, 2],[4, 5, 2],[0, 6, 2],[1, 6, 2],[2, 6, 2],[3, 6, 2]],
};
const BALACLAVA = {
  down: [[0, 1, 3],[1, 1, 4],[2, 1, 3],[0, 3, 3],[-2, 4, 3],[1, 5, 4]],
  right: [[0, 1, 3],[1, 1, 3],[2, 1, 4],[1, 4, 3],[2, 4, 4],[0, 5, 3],[1, 6, 3]],
  up: [[0, 2, 3],[1, 2, 4],[2, 2, 3],[-1, 4, 3],[4, 4, 3]],
  left: [[0, 1, 4],[1, 1, 3],[2, 1, 3],[0, 4, 3],[1, 4, 4]],
};
// the same heads on the one-off pictures (punch / death), absolute pixels [x, y, slot], drawn from the examples (the punch ones are the standing patches moved onto the picture's head; the back-view punch and the death pictures are hand-placed)
const EXTRA_PATCHES = {
  mullet: {"punch_down":[[5,0,2],[9,0,2],[4,1,2],[5,1,5],[10,1,2],[4,2,2],[5,2,4],[9,2,3],[4,3,5],[10,3,2],[4,4,2],[5,4,5],[4,5,2],[6,5,5],[7,5,7],[8,5,5],[7,6,5]],"punch_right":[[5,0,2],[4,1,2],[5,1,5],[4,2,2],[5,2,3],[3,3,2],[4,3,5],[5,3,5],[4,4,5],[6,4,5],[7,4,7],[4,5,2],[6,5,2],[7,5,5],[8,5,5],[7,6,2],[9,6,2]],"punch_left":[[11,0,2],[12,1,2],[11,1,5],[12,2,2],[11,2,3],[13,3,2],[12,3,5],[11,3,5],[12,4,5],[10,4,5],[9,4,7],[12,5,2],[10,5,2],[9,5,5],[8,5,5],[9,6,2],[7,6,2]],"punch_up":[[5,6,5],[6,6,5],[5,7,5],[5,8,5],[6,8,5]],"death1":[[7,4,5],[8,4,5]],"death2":[[5,4,5],[6,4,5],[7,4,5]]},
  balaclava: {"punch_down":[[6,1,3],[7,1,4],[8,1,3],[6,3,3],[4,4,3],[7,5,4]],"punch_right":[[6,1,3],[7,1,3],[8,1,4],[7,4,3],[8,4,4],[6,5,3],[7,6,3]],"punch_left":[[8,1,4],[9,1,3],[10,1,3],[8,4,3],[9,4,4]],"punch_up":[[5,7,4],[6,7,3]],"death1":[[4,2,3],[4,3,3],[4,4,4],[4,5,3],[4,7,3],[5,6,4],[6,3,3],[6,6,3],[7,3,3],[7,6,3],[8,3,3],[8,6,4],[9,3,3],[9,4,4],[9,5,3],[9,7,3]],"death2":[[3,5,3],[3,6,3],[4,4,4],[4,6,4],[5,3,3],[6,3,3],[7,3,3],[7,6,4],[8,4,4],[8,6,3]]},
};
const HEAD_PATCHES = { mullet: MULLET, balaclava: BALACLAVA };

function isOld(idx) { // the OLD art: skin is slot 12 and there are no slots 9 / 10
  let s12 = 0, s9 = 0;
  for (const v of idx) { if (v === 12) s12++; else if (v === 9 || v === 10) s9++; }
  return s12 > 0 && s9 === 0;
}
function baseSlot(idx, old) { // the slot the uniform mostly uses (4, or 11 in the old art; a camo set has 11 as its pattern, which is the smaller one)
  let c4 = 0, c11 = 0;
  for (const v of idx) { if (v === 4) c4++; else if (v === 11) c11++; }
  return c4 >= c11 ? 4 : 11;
}
function topRow(idx, w, h) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (idx[y * w + x]) { let xl = x; return [xl, y]; }
  return null;
}

// a picture with the head of `head` ('mullet' / 'balaclava'); dir = the way the picture faces
export function withHead(spr, head, dir) {
  const patches = HEAD_PATCHES[head];
  if (!patches) return spr;
  let patch = patches[dir];
  let flip = false;
  if (!patch && dir === 'left' && patches.right) { patch = patches.right; flip = true; } // the left picture = the right one mirrored
  if (!patch) return spr;
  const base = flip ? spr.mirrored() : spr;
  const { width: w, height: h } = base;
  const idx = base.idx.slice();
  const a = topRow(idx, w, h);
  if (!a) return spr;
  const [xl, yt] = a;
  const old = isOld(idx);
  const bs = baseSlot(idx, old);
  for (const [dx, dy, s] of patch) {
    const x = xl + dx, y = yt + dy;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    if (old) idx[y * w + x] = s === 3 || s === 4 || s === 8 ? bs : (s === 6 || s === 9 || s === 10 ? 12 : 1); // the old art: outline black for hair and outline, the flat uniform, skin 12
    else idx[y * w + x] = s;
  }
  const out = new Sprite(base.set, w, h, idx);
  return flip ? out.mirrored() : out;
}

// long sleeves and gloves (snow): the bare arms (skin outside the head) become the uniform (with the outfit's pattern), the hands become dark gloves
export function withWinterArms(spr, dir, outfit, noHead = false) {
  const { width: w, height: h } = spr;
  const idx = spr.idx.slice();
  const old = isOld(idx);
  const skin = old ? new Set([12]) : new Set([6, 9, 10]);
  const a = topRow(idx, w, h);
  if (!a) return spr;
  const [xl, yt] = a;
  const bs = baseSlot(idx, old);
  const cx = xl + 1;
  const sx = cx, sy = yt + 7; // the shoulder, where the hand distance is measured from
  const pat = PATTERNS[outfit];
  const sleeve = (x, y) => (pat && pat(x, y) ? 11 : (old ? bs : [8, 3, 3, 4, 4, 4, 4][mod(x * 3 + y * 5, 7)] === 8 && !old ? 8 : [8, 3, 3, 4, 4, 4, 4][mod(x * 3 + y * 5, 7)]));
  const glove = old ? 1 : 3;
  const inHead = (x, y) => !noHead && x >= xl - 1 && x <= xl + 3 && y >= yt && y <= yt + 6;
  const centre = (x, y) => (dir === 'down' || dir === 'up') && x >= cx - 1 && x <= cx + 1 && y >= yt + 6 && y <= yt + 10; // the belt buckle / neck
  const seen = new Uint8Array(w * h);
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      if (seen[y0 * w + x0] || !skin.has(idx[y0 * w + x0])) continue;
      const comp = [];
      const st = [[x0, y0]];
      seen[y0 * w + x0] = 1;
      while (st.length) {
        const [x, y] = st.pop();
        comp.push([x, y]);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || !skin.has(idx[ny * w + nx])) continue;
          seen[ny * w + nx] = 1;
          st.push([nx, ny]);
        }
      }
      if (comp.some(([x, y]) => inHead(x, y))) continue; // the face
      const arm = comp.filter(([x, y]) => !centre(x, y));
      if (!arm.length) continue;
      let hx = arm[0][0], hy = arm[0][1], best = -1;
      for (const [x, y] of arm) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d > best) { best = d; hx = x; hy = y; } }
      for (const [x, y] of arm) {
        const hand = arm.length <= 3 || (x - hx) ** 2 + (y - hy) ** 2 <= 4;
        idx[y * w + x] = hand ? glove : (old ? (pat && pat(x, y) ? 11 : bs) : sleeve(x, y));
      }
    }
  }
  return new Sprite(spr.set, w, h, idx);
}


// ---------------------------------------------------------------------------
// PLAYER 98: the player's pictures with a dark vest, long sleeves, gloves, elbow pads and knee pads (his example picture decides the colours). It is a look of its own ('p98').
// The colours are fixed (not a palette swap): each one gets a palette slot of its own, found or added in the picture's PaletteSet the first time.
// Parts (rows counted from the top of the head, dy): head gear 0-3 = pad colours; torso 4-12 = vest (straps become the vest's dark grey); belt 13; legs: 14-17 pads,
// 18-19 dark, 20-21 pads, 22+ dark (the rows his example uses). Arms (the skin outside the head) = sleeve colour, with a pad on the middle and a glove on the hand.
// ---------------------------------------------------------------------------
const P98 = { sleeve: '#304850', pad: '#5870b8', padHi: '#80a0d0', dark: '#303030', mid: '#404040', glove: '#887088' };
const P98_LIKE = { sleeve: 3, pad: 4, padHi: 8, dark: 3, mid: 4, glove: 8 }; // (which uniform slot each one flashes like)
// like = the slot whose colour a palette (the pink hit flash ...) uses for this one, so his clothes flash like the normal uniform does: 3 dark, 4 mid, 8 light
function slotOf(set, hex, like) {
  const def = set.palettes.default;
  let i = def.indexOf(hex);
  if (i < 0) { def.push(hex); i = def.length - 1; }
  for (const [name, arr] of Object.entries(set.palettes)) {
    if (name === 'default' || (arr[i] != null && arr[i] !== undefined)) continue;
    while (arr.length < i) arr.push(null);
    arr[i] = arr[like] != null ? arr[like] : def[like];
  }
  set.touch();
  return i;
}
export function withP98(spr, dir, kind = 'body') {
  const { width: w, height: h } = spr;
  const set = spr.set;
  const S = {}; for (const k of Object.keys(P98)) S[k] = slotOf(set, P98[k], P98_LIKE[k]);
  const idx = spr.idx.slice();
  const old = isOld(idx);
  const skin = old ? new Set([12]) : new Set([6, 9, 10]);
  const uni = old ? new Set([11]) : new Set([3, 4, 8]);
  const a = topRow(idx, w, h);
  if (!a) return spr;
  const [xl, yt] = a;
  const shade = (v) => (v === 3 || v === 6 ? 0 : v === 8 || v === 10 ? 2 : 1); // 0 dark, 1 mid, 2 light
  const padCol = (v) => (shade(v) === 0 ? S.sleeve : shade(v) === 1 ? S.pad : S.padHi);
  const vestCol = (v) => (shade(v) === 0 ? S.dark : shade(v) === 1 ? S.mid : S.glove);
  const bodyLike = kind === 'body' || kind === 'punch';
  // ---- the arms: skin components outside the head
  const noFace = kind === 'death' || kind === 'punch_up';
  const inHead = (x, y) => !noFace && x >= xl - 1 && x <= xl + 3 && y >= yt && y <= yt + 6;
  const centre = (x, y) => (dir === 'down' || dir === 'up') && x >= xl && x <= xl + 2 && y >= yt + 6 && y <= yt + 10;
  const seen = new Uint8Array(w * h);
  const armPix = new Set();
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      if (seen[y0 * w + x0] || !skin.has(idx[y0 * w + x0])) continue;
      const comp = [];
      const st = [[x0, y0]];
      seen[y0 * w + x0] = 1;
      while (st.length) {
        const [x, y] = st.pop();
        comp.push([x, y]);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || !skin.has(idx[ny * w + nx])) continue;
          seen[ny * w + nx] = 1;
          st.push([nx, ny]);
        }
      }
      if (kind !== 'death' && comp.some(([x, y]) => inHead(x, y))) continue; // the face
      const arm = kind === 'death' ? comp : comp.filter(([x, y]) => !centre(x, y));
      if (!arm.length) continue;
      if (kind === 'death') { for (const [x, y] of arm) { idx[y * w + x] = vestCol(idx[y * w + x]) === S.glove ? S.glove : S.mid; armPix.add(y * w + x); } continue; }
      const sx = xl + 1, sy = yt + 7; // the shoulder
      let hx = arm[0][0], hy = arm[0][1], best = -1;
      for (const [x, y] of arm) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d > best) { best = d; hx = x; hy = y; } }
      for (const [x, y] of arm) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d >= best - 4 && Math.abs(y - sy) < Math.abs(hy - sy)) { hx = x; hy = y; } } // (of the farthest pixels, the one on the shoulder's row)
      // a second hand: an arm piece that reaches far from the first hand (both hands on the gun) has a glove at that end too
      let h2x = -1, h2y = -1;
      if (arm.length > 8) {
        let b2 = -1;
        for (const [x, y] of arm) { const d = (x - hx) ** 2 + (y - hy) ** 2; if (d > b2) { b2 = d; h2x = x; h2y = y; } }
        if (b2 < 30 || (h2x - sx) ** 2 + (h2y - sy) ** 2 < 12) h2x = -1;
      }
      for (const [x, y] of arm) {
        const v = idx[y * w + x];
        const d = (x - hx) ** 2 + (y - hy) ** 2;
        const d2 = h2x < 0 ? 99 : (x - h2x) ** 2 + (y - h2y) ** 2;
        idx[y * w + x] = arm.length <= 3 || d <= 4 || d2 <= 2 ? (shade(v) === 0 ? S.dark : shade(v) === 1 ? S.mid : S.glove) // the glove
          : d >= 5 && d <= 20 && d2 >= 3 && arm.length > 6 ? padCol(v) // the elbow pad (dark = sleeve blue, mid = pad, light = highlight)
          : S.sleeve;
        armPix.add(y * w + x);
      }
    }
  }
  // ---- the shoulders and upper arms: uniform pieces in the upper torso rows that touch an arm and are cut off from the body by the outline get the PAD colours (dark = sleeve blue, mid = pad blue, light = pad highlight), shading kept
  const shoulderPix = new Set();
  if (bodyLike) {
    const rowTop = yt + 4, rowBot = yt + 8;
    if (dir === 'down' || dir === 'up') { // seen from the front / back the arms hang outside the body
      for (let y = rowTop; y <= rowBot && y < h; y++) for (let x = 0; x < w; x++) if ((x <= xl - 1 || x >= xl + 5) && uni.has(idx[y * w + x]) && !armPix.has(y * w + x)) shoulderPix.add(y * w + x);
    } else {
      const seen2 = new Uint8Array(w * h);
      for (let y0 = rowTop; y0 <= rowBot && y0 < h; y0++) {
        for (let x0 = 0; x0 < w; x0++) {
          const p0 = y0 * w + x0;
          if (seen2[p0] || armPix.has(p0) || !uni.has(idx[p0])) continue;
          const comp = []; const st = [[x0, y0]]; seen2[p0] = 1; let touch = false;
          while (st.length) {
            const [x, y] = st.pop(); comp.push([x, y]);
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
              const q = ny * w + nx;
              if (armPix.has(q)) { touch = true; continue; }
              if ((dx && dy) || seen2[q] || !uni.has(idx[q]) || ny < rowTop || ny > rowBot) continue;
              seen2[q] = 1; st.push([nx, ny]);
            }
          }
          if (touch && comp.length <= 40) for (const [x, y] of comp) shoulderPix.add(y * w + x);
        }
      }
    }
  }
  // ---- the uniform: head gear, vest, belt, legs
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const v = idx[p];
      if (armPix.has(p)) continue;
      const dy = y - yt;
      if (kind === 'death') { if (uni.has(v)) idx[p] = vestCol(v); else if (v === 5) idx[p] = S.mid; continue; }
      if (uni.has(v)) {
        if (dy <= 3) idx[p] = padCol(v);
        else if (dy <= 12) idx[p] = shoulderPix.has(p) ? padCol(v) : vestCol(v);
        else if (dy === 13) idx[p] = S.sleeve;
        else if (dy <= 17) idx[p] = padCol(v);
        else if (dy <= 19) idx[p] = vestCol(v);
        else if (dy <= 21) idx[p] = padCol(v);
        else idx[p] = vestCol(v);
      } else if (bodyLike && dy >= 4 && dy <= 12 && !old) {
        if (v === 5) idx[p] = S.mid; // the straps
        else if (v === 7) idx[p] = S.glove; // the buckle
      }
    }
  }
  return new Sprite(spr.set, w, h, idx);
}

// the picture sets the player is drawn with right now: `base` = the outfit's sets ({armed, unarmed, extra}), edited for the head and (in snow) the sleeves. Built once, then cached.
const CACHE = new WeakMap();
// a punch / death picture with the head of `head` (absolute pixels)
function extraWithHead(spr, head, name) {
  const patch = EXTRA_PATCHES[head] && EXTRA_PATCHES[head][name];
  if (!patch || !spr || !spr.idx) return spr;
  const { width: w, height: h } = spr;
  const idx = spr.idx.slice();
  const old = isOld(idx);
  const bs = baseSlot(idx, old);
  for (const [x, y, s] of patch) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    idx[y * w + x] = old ? (s === 3 || s === 4 || s === 8 ? bs : (s === 6 || s === 9 || s === 10 ? 12 : 1)) : s;
  }
  return new Sprite(spr.set, w, h, idx);
}
export function lookSets(base, outfit, head, winter) {
  const own = outfit === 'p98' || String(outfit).startsWith('boss'); // the characters with pictures of their own: no winter change, no head change (PLAYER 98 already has long sleeves)
  const h = !own && HEAD_PATCHES[head] ? head : 'default';
  if (own) return base;
  if (h === 'default' && !winter) return base;
  let m = CACHE.get(base);
  if (!m) CACHE.set(base, (m = new Map()));
  const key = `${outfit}|${h}|${winter ? 1 : 0}`;
  let out = m.get(key);
  if (out) return out;
  out = { extra: base.extra };
  if (h !== 'default' || winter) {
    out.extra = {};
    for (const [k, v] of Object.entries(base.extra)) {
      let s = v;
      if (winter && s && s.idx) { // the back-view punch and the death pictures show no face: nothing to leave alone
        const noFace = k === 'punch_up' || k.startsWith('death');
        s = withWinterArms(s, k === 'punch_down' ? 'down' : k === 'punch_up' ? 'up' : k === 'punch_left' ? 'left' : k === 'punch_right' ? 'right' : 'x', outfit, noFace);
      }
      out.extra[k] = h !== 'default' ? extraWithHead(s, h, k) : s;
    }
  }
  for (const set of ['armed', 'unarmed']) {
    out[set] = {};
    for (const dir of Object.keys(base[set])) {
      out[set][dir] = {};
      for (const [frame, spr] of Object.entries(base[set][dir])) {
        let s = spr;
        if (s && s.idx) {
          if (winter) s = withWinterArms(s, dir, outfit); // (first: the face is still skin then, so it is left alone)
          if (h !== 'default') s = withHead(s, h, dir);
        }
        out[set][dir][frame] = s;
      }
    }
  }
  m.set(key, out);
  return out;
}
export function playerLook(world, p) {
  const sp0 = world.sprites.player;
  const base = (sp0.variants && sp0.variants[p.palette]) || sp0;
  return lookSets(base, p.palette, p.head || 'default', !!(world.room && world.room.skin === 'snow'));
}

// PLAYER 98 as a character of his own: the player's pictures, recoloured (built once when the sprites load, kept as sprites.player.variants.p98)
export function buildP98(base) {
  const out = { extra: {} };
  for (const [k, v] of Object.entries(base.extra)) {
    out.extra[k] = v && v.idx ? withP98(v, k === 'punch_down' ? 'down' : k === 'punch_up' ? 'up' : k === 'punch_left' ? 'left' : k === 'punch_right' ? 'right' : 'x', k.startsWith('death') ? 'death' : k === 'punch_up' ? 'punch_up' : 'punch') : v;
  }
  for (const set of ['armed', 'unarmed']) {
    out[set] = {};
    for (const dir of Object.keys(base[set])) {
      out[set][dir] = {};
      for (const [frame, spr] of Object.entries(base[set][dir])) out[set][dir][frame] = spr && spr.idx ? withP98(spr, dir) : spr;
    }
  }
  return out;
}

// animation-offset keys (data/animations/all.json, src/anim-defaults.js): the characters with pictures of their own have their own ('boss/unarmed/down/stand', ...);
// everyone else uses the player's. Keys start with 'player/'.
const OFFSET_PREFIX = { boss: 'boss' };
export const lookOffsetKey = (look, k) => (String(look).startsWith('boss') ? 'boss' + k.slice(6) : OFFSET_PREFIX[look] ? OFFSET_PREFIX[look] + k.slice(6) : k); // (every outfit of THE LAST BOSS: his own offsets)
