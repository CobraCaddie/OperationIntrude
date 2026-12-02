// ---------------------------------------------------------------------------
// GAS rooms (room editor: "Gas room"). Without a gas mask EQUIPPED you are hurt like by a guard's hit: 1 damage, then the
// invincibility ticks, then again (you can die from it). The room shows gas clouds (assets/sprites/gas/01.png 16x8, 02.png 16x16,
// pink background). EACH CLOUD cycles: gone (32 ticks), small 01 (32), big 02 (32), gone ... (measured from room 43's footage;
// sprite editor: BULLETS / ITEMS > gas cloud: ticks of the three steps and the offsets of the pictures).
// Where the clouds are: room.meta.gasSpots = [[x, y, phase], ...] (x = middle, y = the bottom of the picture, phase = how many
// ticks into the 96 tick cycle the cloud is the moment you come into the room, 0 = start of "gone"), or the built-in layout of a
// room in GAS_LAYOUTS (room 43), otherwise the clouds are scattered over free floor (never on a solid tile), the same way
// every time for a room (gasScatter).
// ---------------------------------------------------------------------------
import { cycleIndex, ticksOf, offsetOf } from './anims.js?v=mx5f0jo2';

export const GAS_TICKS = 32;
// layouts measured from footage: room id -> [[x, y, phase], ...]
export const GAS_LAYOUTS = {
  43: [[200, 57, 30], [40, 89, 3], [112, 121, 12], [176, 169, 17]],
};
const frames = {}; // 1, 2 -> pictures (set by assets.js)
export const setGasFrames = (map) => { for (const k of Object.keys(frames)) delete frames[k]; Object.assign(frames, map); };
export const gasFrame = (n) => frames[n] || null;

const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// one cloud per 64x48 cell, somewhere in the cell where its whole 16x16 box is free floor. `seed` makes another layout (randomizer: the run's seed).
export function gasScatter(room, seed = 0) {
  const rand = rng(hashStr(room.id) ^ (seed >>> 0));
  const out = [];
  for (let cy = 0; cy < room.h; cy += 48) {
    for (let cx = 0; cx < room.w; cx += 64) {
      for (let tries = 0; tries < 12; tries++) {
        const x = Math.round(cx + 8 + rand() * 48);
        const y = Math.round(cy + 16 + rand() * 32);
        if (x + 8 > room.w || y > room.h) continue;
        if (room.collision.blocked(x - 8, y - 16, x + 8, y)) continue;
        out.push([x, y, Math.floor(rand() * 96)]);
        break;
      }
    }
  }
  return out;
}

export const isGasRoom = (room) => Boolean(room && room.meta && room.meta.gas);
export function gasSpots(room) {
  if (!room.gasSpots) room.gasSpots = Array.isArray(room.meta.gasSpots) && room.meta.gasSpots.length ? room.meta.gasSpots : GAS_LAYOUTS[room.id] || gasScatter(room);
  return room.gasSpots;
}
export const gasMaskOn = (world) => world.flags.equipped === 'gasmask' && world.items.includes('gasmask');

export function drawGas(ctx, world, room) {
  if (!isGasRoom(room)) return;
  const ticks = ticksOf('prop/gas', [GAS_TICKS, GAS_TICKS, GAS_TICKS]); // gone, small, big
  const t = world.editor ? 0 : world.tickN - (room.bridgeT0 || 0); // (the cycle starts when you come in; the editors show the big clouds)
  gasSpots(room).forEach(([x, y, ph = 0]) => {
    const k = world.editor ? 2 : cycleIndex(t + ph, ticks);
    if (k === 0) return; // gone
    const img = frames[k];
    if (!img) return;
    const [dx, dy] = offsetOf(k === 1 ? 'prop/gas1' : 'prop/gas2');
    ctx.drawImage(img, Math.round(x - img.width / 2) + dx, Math.round(y - img.height) + dy);
  });
}
