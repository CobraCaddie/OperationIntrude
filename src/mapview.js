// ---------------------------------------------------------------------------
// Map helpers shared by the small map in the right box and the full-screen map of the W menu.
//   room colours : yellow = you are in it, maroon = a guard is alive in it, blue = it holds (or held) an item, or the truck / interior room you enter from it does (even if guards are in it),
//                  green = neither; a room seen only through binoculars is an outline
//   blinking dot : red / yellow = where a living guard roughly is (his post: only the room you are in is simulated)
//   partner dot  : magenta, where your co-op partner is
// A room only shows when you or your partner has been in it or looked into it with binoculars.
// ---------------------------------------------------------------------------
import { PICKUPS } from './inventory.js?v=mx5f0jo2';
import { GAME_W, GAME_H } from './config.js?v=mx5f0jo2';

export const MAP_COLORS = {
  here: '#ffd23f',
  enemy: '#7a1020', // maroon
  item: '#3a63d8', // blue
  clear: '#4f7a58', // green
  outline: '#8a93a8',
  link: '#7a8399',
  partner: '#ff4df0', // shows on yellow, green, blue, maroon and black
  blinkA: '#ff2a2a',
  blinkB: '#ffe23a',
};

// what a room looks like on the map: { kind: 'enemy' | 'item' | 'clear', guards: [[fx, fy], ...] } (fractions of the room)
export function roomInfo(world, id) {
  const r = world.rooms.get(id);
  if (!r) {
    world.ensureRoomLoaded(id); // coloured as soon as its data has loaded
    return { kind: 'clear', guards: [], items: [] };
  }
  const living = r.enemies.filter((e) => !e.dead);
  const collectable = (room) => (room.itemDefs || []).filter((d) => PICKUPS[d.id] && !PICKUPS[d.id].decor).map((d) => d.id); // collectable items only (not arrows, doors, traps)
  const found = collectable(r);
  // a truck (t) or interior (i) room with an item makes the room you enter it from (its parent) an item room too:
  // blue even when the parent has guards in it, with the item icons of the truck / interior room
  const inner = [];
  if (typeof id === 'number' && r.collision) {
    const seen = new Set();
    for (const w of r.collision.warps.values()) {
      for (const dest of [w.room, w.alt && w.alt.room]) {
        if (typeof dest !== 'string' || !/^[ti]\d+$/.test(dest) || seen.has(dest)) continue;
        seen.add(dest);
        const child = world.rooms.get(dest);
        if (!child) { world.ensureRoomLoaded(dest); continue; }
        inner.push(...collectable(child));
      }
    }
  }
  const hasItem = found.length > 0 || inner.length > 0;
  return {
    own: [...new Set(found)].slice(0, 4), // only this room's own items (what the parent shows while you are in its side room)
    items: [...new Set([...found, ...inner])].slice(0, 4), // what the full map draws on a blue room
    kind: inner.length ? 'item' : living.length ? 'enemy' : hasItem ? 'item' : 'clear',
    guards: living.map((e) => [Math.min(0.999, Math.max(0, e.x / r.w)), Math.min(0.999, Math.max(0, e.y / r.h))]),
  };
}

export function colorOf(kind, here) {
  return here ? MAP_COLORS.here : MAP_COLORS[kind] || MAP_COLORS.clear;
}

// the guard dots flash between bright red and yellow
export function blinkColor() {
  return Math.floor(performance.now() / 250) % 2 === 0 ? MAP_COLORS.blinkA : MAP_COLORS.blinkB;
}

// where the co-op partner(s) are: [{ room, fx, fy }]
export function partnerSpots(world) {
  const out = [];
  if (!world.net || !world.net.online) return out;
  for (const r of world.remotes.values()) {
    if (typeof r.room !== 'number' || r.p.dead && r.p.deadT > 600) continue;
    const room = world.rooms.get(r.room);
    const rw = room ? room.w : GAME_W;
    const rh = room ? room.h : GAME_H;
    out.push({ room: r.room, fx: Math.min(0.999, Math.max(0, r.p.x / rw)), fy: Math.min(0.999, Math.max(0, r.p.y / rh)) });
  }
  return out;
}

// the rooms of one section that you may see: [{ id, pos, seen (been there) }]
export function visibleRooms(world, sec) {
  const out = [];
  for (const [id, pos] of world.mapPos) {
    const seen = world.visited.has(id);
    if ((!seen && !world.viewed.has(id)) || world.sectionOf(id) !== sec) continue;
    out.push({ id, pos, seen });
  }
  return out;
}

// the sections with something to see, in order
export function visibleSections(world) {
  const s = new Set();
  for (const [id] of world.mapPos) if (world.visited.has(id) || world.viewed.has(id)) s.add(world.sectionOf(id));
  return [...s].sort((a, b) => a - b);
}

// ---- side rooms (truck t / interior i rooms) -------------------------------------------------------------
// They never move you on the map: the yellow marker stays on the room you came in from (the parent). So while you are in one the
// maps draw a small branch tile off the parent, and the parent's guard dots are hidden (they are not in the room you are in).
export const SIDE_COLORS = { I: '#2fc9d6', T: '#e8892a' };
export function sideInfo(world) {
  const id = world.room && world.room.id;
  if (typeof id !== 'string') return null;
  const kind = /^t\d+$/.test(id) ? 'T' : /^i\d+$/.test(id) ? 'I' : null;
  if (!kind) return null;
  const r = world.room;
  const guards = (r.enemies || []).filter((e) => !e.dead).map((e) => [Math.min(0.999, Math.max(0, e.x / r.w)), Math.min(0.999, Math.max(0, e.y / r.h))]);
  const items = [...new Set((r.itemDefs || []).filter((d) => PICKUPS[d.id] && !PICKUPS[d.id].decor).map((d) => d.id))].slice(0, 4);
  return { kind, color: SIDE_COLORS[kind], guards, items };
}

// which side of the parent room has space for the branch: [dx, dy] (right, left, down, up), or null when all four are taken
export function branchDir(world, hereId, sec) {
  const pos = world.mapPos.get(hereId);
  if (!pos) return null;
  const taken = new Set(visibleRooms(world, sec).map((r) => r.pos[0] + ',' + r.pos[1]));
  for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!taken.has(pos[0] + d[0] + ',' + (pos[1] + d[1]))) return d;
  return null;
}
