// ---------------------------------------------------------------------------
// Save data (one slot). Written to the browser's localStorage and, when the dev server is
// running, mirrored to data/save/slot1.json so you can see / copy / send the file.
//
//   {
//     "version": 1, "savedAt": 1761234567890,
//     "difficulty": "normal",
//     "room": { "id": 1, "x": 128, "y": 150, "facing": "down" },   // exact spot you left off
//     "player": { "hp": 5, "ammo": 60, "armed": false },
//     "rank": 1, "kills": 0, "alerts": 0, "time": 0 (ticks played),
//     "weapons": ["fist", "pistol"], "items": [],
//     "progress": {
//       "visited": [1, 2], "map": { "1": [0, 0], "2": [1, 0] }, "links": ["1-2"],
//       "killedGuards": { "2": [{ "x": 200, "y": 60, "away": [1, 3] }] },   // shot dead, with the
//                                                                          // rooms entered since
//       "flags": {}                                                        // story / events later
//     }
//   }
// ---------------------------------------------------------------------------
import { RULES } from './config.js?v=mx8b1p39';

export const SAVE_VERSION = 1;
const LS_KEY = 'stealthgame.save.v1';

// opts.atEntry: the moment you came into this room with full health (used when you die)
export function buildSave(world, opts = {}) {
  const p = world.player;
  // atEntry: also full health (dying). landing: the autosave on entering a room stores exactly where you landed.
  const at = (opts.atEntry || opts.landing) && world.entry ? world.entry : null;
  const killed = {};
  for (const r of world.rooms.values()) {
    const list = r.enemies
      .filter((e) => e.bulletKilled)
      .map((e) => ({ x: e.def.x, y: e.def.y, away: [...e.awayRooms] }));
    if (list.length) killed[r.id] = list;
  }
  // kills of rooms not loaded in this session (from a previous load) stay in the save
  for (const [id, list] of Object.entries(world.pendingKills || {})) if (!killed[id]) killed[id] = list;
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    ...(world.coopActive && world.coopActive() ? { coop: true } : {}), // saved while playing with a partner (a single player can still load it)
    difficulty: RULES.name,
    look: (p && p.palette) || 'default', // the character / outfit shown on the save file's picture
    room: { id: at ? at.id : world.room.id, x: Math.round((at ? at.x : p.x) * 100) / 100, y: Math.round((at ? at.y : p.y) * 100) / 100, facing: p.facing },
    player: { hp: opts.atEntry && at ? p.hpMax : p.hp, ammo: p.ammo, ammos: { ...world.ammo }, armed: p.armed },
    landing: world.entry ? { id: world.entry.id, x: Math.round(world.entry.x * 100) / 100, y: Math.round(world.entry.y * 100) / 100 } : null, // where you came into this room
    checkpoint: world.checkpoint ? { ...world.checkpoint } : null, // the last checkpoint room you came into
    rank: world.rank,
    rankPts: world.rankPts || 0, // rescued prisoners towards the next rank
    kills: world.kills,
    alerts: world.alertCount,
    time: world.runTicks || 0, // PLAY TIME in ticks: only real play (BEST SCORES uses it)
    totalTime: world.totalTicks || 0, // TOTAL TIME in ticks: everything spent in this file's game, paused and in menus too
    deaths: world.deaths || 0,
    ...(world.coopUsed ? { coopUsed: true } : {}), // co-op was used at some time during this run
    weapons: [...world.weapons],
    items: [...world.items],
    progress: {
      visited: [...world.visited],
      viewed: [...world.viewed],
      sections: Object.fromEntries(world.roomSection),
      map: Object.fromEntries(world.mapPos),
      links: [...world.mapLinks],
      mapRoom: world.mapRoom,
      randomizer: world.randomizer || null, // { seed, options, assignment } of a randomizer run, null for the normal game
      killedGuards: killed,
      flags: { ...world.flags },
    },
  };
}

// Light sanity check so a damaged / hand-edited file can't break the game.
export function validSave(d) {
  const num = Number.isFinite;
  return Boolean(
    d && typeof d === 'object' && d.version === SAVE_VERSION &&
      typeof d.difficulty === 'string' &&
      d.room && (Number.isInteger(d.room.id) || /^[tie]\d+$/.test(String(d.room.id))) && num(d.room.x) && num(d.room.y) &&
      d.player && num(d.player.hp) && num(d.player.ammo) &&
      Array.isArray(d.weapons) && Array.isArray(d.items) &&
      d.progress && typeof d.progress === 'object'
  );
}

// Slot 0 = AUTOSAVE (written on every room change), slots 1-10 = your save files (written only by
// the SAVE button and when you die).
export const SAVE_FILES = 10; // how many save files there are (slots 1 - 10)
export const SLOTS = Array.from({ length: SAVE_FILES + 1 }, (_, i) => i);
export const slotLabel = (n) => (n === 0 ? 'AUTOSAVE' : `SAVE ${n}`);
const key = (n) => `${LS_KEY}.${n}`;

function lsGet(n) {
  try {
    if (n === 1 && !localStorage.getItem(key(1)) && localStorage.getItem(LS_KEY)) {
      localStorage.setItem(key(1), localStorage.getItem(LS_KEY)); // the single save of the first version
    }
    const d = JSON.parse(localStorage.getItem(key(n)));
    return validSave(d) ? d : null;
  } catch {
    return null;
  }
}

export async function writeSave(slot, data, { build = false } = {}) {
  try {
    localStorage.setItem(key(slot), JSON.stringify(data));
  } catch { /* storage blocked: the file below may still work */ }
  if (build) return;
  try {
    await fetch(`/api/save/slot${slot}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch { /* no server: localStorage only */ }
}

// The newest valid copy of one slot (browser storage or data/save/slotN.json), or null.
export async function readSave(slot, { build = false } = {}) {
  let best = lsGet(slot);
  if (!build) {
    try {
      const res = await fetch(`data/save/slot${slot}.json`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (validSave(d) && (!best || d.savedAt > best.savedAt)) best = d;
      }
    } catch { /* none */ }
  }
  return best;
}

export async function listSaves(opts) {
  return Promise.all(SLOTS.map((n) => readSave(n, opts)));
}
