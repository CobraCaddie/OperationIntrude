// BACKUP guards and SECURITY CAMERAS.
//  * Backup: once the alert is triggered (the chase has begun; not during a guard's grace period), while at least one guard of the room is alive, more guards walk in from the room's EDGE WARPS (warp tiles
//    on the outer ring of the room). On by default; the room editor (R) can switch it off per room (truck and I rooms: off by default).
//    Rules (all numbers in BACKUP below):
//     - at most 4 living guards in the room at a time, at most 5 backup guards per visit to the room;
//     - every 340 ticks on the game's global clock (so the first wave comes 0 - 340 ticks into the alert) a wave of up to 5 guards is
//       sent (fewer if the room is already full); the first guard of a wave comes at once, the next one 26 ticks later, and so on;
//     - a wave comes in through ONE warp; the next wave uses a different one;
//     - spawn warps are picked away from you (BACKUP.minDist) unless there is no choice (then the farthest one);
//     - if every guard of the room is dead, backup stops. Co-op: the room's OWNER (the player who runs the guards) sends the waves; the partner's game gets each guard with a 'bkspawn' message.
//  * Camera: an item "CAMERA" placed in the item editor (COUNT field = the way it looks: 1 up, 2 right, 3 down, 4 left, empty = down).
//    If it sees you it raises the alert (every guard of the room goes into his grace period) and the first backup guard
//    comes 1 tick later; the 340 tick clock of that room then counts from that first guard instead of the global one.
//    A room's alert can be triggered once: when a guard spots you first, the camera is out of action, and after the camera has
//    fired it cannot fire again.
import { TILE, RULES } from './config.js?v=mx86i6h2';
import { Enemy } from './enemy.js?v=mx86i6h2';
import { loadImage } from './assets.js?v=mx86i6h2';
import { itemSprite } from './inventory.js?v=mx86i6h2';
import { laserGlow, laserSparks } from './laserfx.js?v=mx86i6h2';

export const BACKUP = {
  maxGuards: 4, // living guards in a room at once
  maxBackup: 5, // backup guards per visit to a room
  waveSize: 5, // guards sent per wave
  checkEvery: 340, // ticks between checks (global clock)
  gap: 26, // ticks between the guards of a wave
  minDist: 90, // spawn warps closer than this to you are only used when there is nothing farther
  cameraDelay: 1, // ticks from the camera seeing you to the first guard
};
export const CAMERA = {
  stallTicks: 64, // a camera that stalls (STALL % chance, item field) stands still this long (the item's own STALL TICKS overrides it)
  stallAt: 2, // ... starting this many ticks before the end of its first trip along the rail (item field STALL AT)
  endPause: 2, // ticks a camera stands still at each end of its rail (the item's own WAIT overrides it; WAIT 0 = no pause)
  range: 999, // to the edge of the room
  beam: 8, // it sees a straight rectangle in front of it, 2 x beam = 16 px wide (tall for left / right cameras)
  half: 9, // half the picture
  skip: { up: 14, right: 24, left: 24, down: 40 }, // px next to the camera where walls do not block its view (a down camera sees 40 px through walls)
  blind: { up: [1, 7], right: [9, 19], left: [9, 19], down: [9, 39] }, // blind spot: from / to, px ahead of the camera's centre
  blindHalf: 10, // the blind spot is 2 x this wide
};
const FACING = ['up', 'right', 'down', 'left'];

export const roomBackupDefault = (id) => !(typeof id === 'string' && (/^t\d+$/.test(id) || /^i\d+$/.test(id))); // truck and I rooms: off
export const backupOn = (room) => (room && room.meta && typeof room.meta.backup === 'boolean' ? room.meta.backup : roomBackupDefault(room && room.id));

const fresh = () => ({ cam: false, spawned: 0, last: null, wave: null, base: null, camAt: null });

// a new room (or a restart): backup guards of earlier visits are gone, the camera works again
export function backupReset(world) {
  world.backup = fresh();
  world.camSpent = false;
  world.camSpotted = undefined;
  world.camClock = 0;
  world.camRoll = new Map(); // the cameras' dice rolls of this visit (STALL)
  for (const r of world.rooms ? world.rooms.values() : []) if (r.enemies.some((e) => e.def && e.def.backup)) r.enemies = r.enemies.filter((e) => !(e.def && e.def.backup));
}

const living = (world) => world.room.enemies.filter((e) => !e.dead && !e.type.dog && !e.type.roller);

// the spawn points: the room's edge warps, as { key, x, y, facing }. Where a guard appears is what the warp editor uses for the
// LEFT / RIGHT / TOP / BOTTOM destination shortcuts: x 10 (left), x width - 9 (right), y 30 (top), y height - 2 (bottom), with the
// warp tile's own y (left / right) or x (top / bottom). Only warp tiles on the outer ring of the room count; warps into truck rooms never do.
export const SPAWN_AT = { left: 10, right: 9, top: 30, bottom: 2 }; // right / bottom = distance from the far edge
export function edgeSpots(world) {
  const room = world.room;
  const col = room.collision;
  const closed = world.closedDoors(room);
  const out = [];
  for (const [key, w] of col.warps) {
    if (typeof w.room === 'string' && /^t\d+$/.test(w.room)) continue; // trucks are not the edge of the screen
    const tx = key % col.cols;
    const ty = Math.floor(key / col.cols);
    const ring = tx === 0 || ty === 0 || tx === col.cols - 1 || ty === col.rows - 1;
    if (!ring) continue; // (a warp's touch edge only says which side of the TILE triggers it: the side of the room is where the tile is)
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    if (closed.some((d) => x0 < d[2] && x0 + TILE > d[0] && y0 < d[3] && y0 + TILE > d[1])) continue;
    const d = { left: tx, right: col.cols - 1 - tx, top: ty, bottom: col.rows - 1 - ty };
    const side = Object.keys(d).reduce((m, k) => (d[k] < d[m] ? k : m)); // the nearest side of the room
    const cx = x0 + TILE / 2;
    const cy = y0 + TILE - 4;
    const spot = side === 'left' ? { x: SPAWN_AT.left, y: cy, facing: 'right' } : side === 'right' ? { x: room.w - SPAWN_AT.right, y: cy, facing: 'left' } : side === 'top' ? { x: cx, y: SPAWN_AT.top, facing: 'down' } : { x: cx, y: room.h - SPAWN_AT.bottom, facing: 'up' };
    out.push({ key, ...spot });
  }
  return out;
}

function pickSpot(world, b) {
  let spots = edgeSpots(world);
  if (!spots.length) return null;
  if (spots.length > 1 && b.last != null) spots = spots.filter((s) => s.key !== b.last); // a different warp every wave
  const p = world.player;
  const far = spots.filter((s) => Math.hypot(s.x - p.x, s.y - p.y) >= BACKUP.minDist);
  if (far.length) return far[Math.floor(Math.random() * far.length)];
  return spots.reduce((a, c) => (Math.hypot(c.x - p.x, c.y - p.y) > Math.hypot(a.x - p.x, a.y - p.y) ? c : a));
}

function startWave(world, b) {
  const n = Math.min(BACKUP.waveSize, BACKUP.maxGuards - living(world).length, BACKUP.maxBackup - b.spawned);
  if (n <= 0) return false;
  const spot = pickSpot(world, b);
  if (!spot) return false;
  b.last = spot.key;
  b.wave = { left: n, next: world.tickN, spot };
  return true;
}

// a backup guard as the room's owner makes him; the partner's game makes the same one when he is told ('bkspawn', or in the room's snapshot)
export function makeBackupGuard(x, y, facing) {
  const e = new Enemy({ type: 'guard', x, y, facing, script: [], backup: true });
  e.x = x;
  e.y = y;
  return e;
}

function spawn(world, b) {
  const { spot } = b.wave;
  const e = makeBackupGuard(spot.x, spot.y, spot.facing);
  world.room.enemies.push(e);
  if (world.net && world.net.online) world.net.send('bkspawn', { room: world.room.id, x: spot.x, y: spot.y, facing: spot.facing }); // co-op: the partner gets him too
  const p = world.player;
  e.lastSeen = { x: p.x, y: p.y };
  // backup comes in already in the alert (chasing): no grace period of his own
  e.meter = RULES.detectTicks;
  e.graceT = 0;
  e.path = [];
  e.state = 'chase';
  b.spawned++;
}

const camActive = (world) => !world.editor && !world.preview && world.mode === 'play' && world.room && world.transition <= 0 && !world.busy && !world.player.dead && !world.room.enemies.some((e) => e.isBoss); // cameras work in every room (backup on or off)
const active = (world) => !world.editor && !world.preview && world.mode === 'play' && world.room && world.transition <= 0 && !world.busy && !world.player.dead && !(world.isPuppetRoom && world.isPuppetRoom(world.room)) && backupOn(world.room) && !world.room.enemies.some((e) => e.isBoss);

export function backupTick(world) {
  if (!world.backup) backupReset(world);
  const b = world.backup;
  if (!active(world) || !world.alert.active || !(world.alert.chasing || b.cam)) { b.wave = null; return; } // no backup during a guard's grace period: only once the alert is triggered (a camera's own alert counts at once)
  if (!living(world).length && !b.cam) { b.wave = null; return; } // every guard is dead: no more backup (a camera's alert still brings them)
  const t = world.tickN;
  if (b.camAt !== null && t >= b.camAt) { // the camera's first guard
    b.camAt = null;
    b.base = t;
    startWave(world, b);
  } else if (!b.wave && (b.base === null ? t % BACKUP.checkEvery === 0 : t > b.base && (t - b.base) % BACKUP.checkEvery === 0)) startWave(world, b);
  const w = b.wave;
  if (w && t >= w.next) {
    if (living(world).length >= BACKUP.maxGuards || b.spawned >= BACKUP.maxBackup) b.wave = null;
    else {
      spawn(world, b);
      if (!world.alert.chasing && !living(world).some((e) => e.state === 'react')) world.beginChase(); // nobody was in his grace period (a camera spotted you in an empty room): the chase begins with the first backup guard
      w.left--;
      w.next = t + BACKUP.gap;
      if (w.left <= 0) b.wave = null;
    }
  }
}

// ---- cameras
// Art: assets/sprites/items/camera_<down|up|left|right>.png (18x18) and camera_<dir>_alert.png (the palette a camera turns when IT spots you).
// A camera may ride a RAIL: the same fields as a bridge (End X / End Y, Speed, Wait) plus START (ticks into the back-and-forth when the room
// is entered, so it need not begin at an end). Cameras cannot be destroyed. When an alert happens or a camera spots you, every camera stops;
// only the camera that spotted you changes colour. It sees a 16 px wide rectangle straight ahead to the end of the room (down cameras
// see 40 px through walls), except for a BLIND SPOT right in front of it (per direction, see CAMERA): all tunable below.
const camFacing = (it) => FACING[((it.count || 3) - 1) % 4] || 'down';
const FDIR = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const camArt = {};

export async function loadCameraArt() {
  for (const f of FACING) for (const a of ['', '_alert', '_rooms']) camArt[f + a] = await loadImage(`assets/sprites/items/camera_${f}${a}.png`); // ('_rooms': the palette that goes with ROOMS NEW)
}

// the dice roll of a camera that may stall (item field STALL = the chance in percent): rolled once per visit to the room, kept in world.camRoll; returns the stall's length in ticks (0 = no stall this time)
function stallOf(world, it) {
  if (!(it.stall > 0)) return 0;
  const m = world.camRoll || (world.camRoll = new Map()), k = camKey(it);
  if (!m.has(k)) m.set(k, Math.random() * 100 < it.stall);
  return m.get(k) ? (it.stallTicks > 0 ? it.stallTicks : CAMERA.stallTicks) : 0;
}

// where the camera is now (the editors show the first spot); the rail clock only runs while nothing has stopped the cameras
export function cameraPos(world, it) {
  const bx = it.bx ?? it.x, by = it.by ?? it.y;
  const L = Math.hypot(bx - it.x, by - it.y);
  if (world.editor || L === 0) return [it.x, it.y];
  const speed = it.speed > 0 ? it.speed : 0.5;
  const leg = L / speed, wait = it.wait ?? CAMERA.endPause, period = 2 * (leg + wait);
  let c = world.camClock || 0;
  const S = stallOf(world, it); // a camera that stalls stands still for S ticks the FIRST time its rail clock gets to (end of the trip - STALL AT)
  if (S > 0) {
    const at = Math.min(Math.max(it.stallAt ?? CAMERA.stallAt, 0), Math.ceil(leg) - 1);
    const c0 = (((Math.ceil(leg) - at - (it.start || 0)) % period) + period) % period;
    c = c <= c0 ? c : c < c0 + S ? c0 : c - S;
  }
  const t = (c + (it.start || 0)) % period;
  const f = t < leg ? t / leg : t < leg + wait ? 1 : t < 2 * leg + wait ? 1 - (t - leg - wait) / leg : 0;
  return [it.x + (bx - it.x) * f, it.y + (by - it.y) * f];
}

const camKey = (it) => (it.uid !== undefined ? it.uid : `${it.x},${it.y}`);

// Blind spot: if ANY part of your body box touches it you are not seen (the box is drawn in the V debug view)
function inBlindSpot(it, pos, box) {
  const f = camFacing(it);
  const [fx, fy] = FDIR[f];
  const [a0, a1] = CAMERA.blind[f];
  const w = CAMERA.blindHalf;
  const pt = (a, l) => [pos[0] + fx * a - fy * l, pos[1] + fy * a + fx * l];
  const p0 = pt(a0, -w), p1 = pt(a1, w);
  const r = [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])];
  return box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1];
}

// the alert a camera raises (on the machine that runs the room's guards)
function cameraAlert(world) {
  world.backup.camAt = world.tickN + BACKUP.cameraDelay;
  world.backup.cam = true;
  world.startAlert(); // the alert itself (also in a room without guards)
  world.alertAllGuards();
}

// co-op: a camera of this room saw the PARTNER
export function coopCameraSpot(world, m) {
  if (!world.room || m.room !== world.room.id || world.camSpent) return;
  world.camSpent = true;
  world.camSpotted = m.key;
  world.sfx('cameraSpot');
  if (!world.isPuppetRoom(world.room)) cameraAlert(world);
}

// co-op: the room's owner sent a backup guard
export function coopBackupSpawn(world, m) {
  if (!world.room || m.room !== world.room.id || !world.isPuppetRoom(world.room)) return;
  const e = makeBackupGuard(m.x, m.y, m.facing);
  world.room.enemies.push(e);
  const p = world.player;
  e.lastSeen = { x: p.x, y: p.y };
  e.meter = RULES.detectTicks;
  e.graceT = 0;
  e.path = [];
  e.state = 'chase';
}

export function cameraTick(world) {
  if (!world.backup) backupReset(world);
  if (!camActive(world)) return;
  if (world.camSpent || world.alert.active) return; // an alert (or a camera that spotted you) stops every camera
  world.camClock = (world.camClock || 0) + 1;
  if (world.playerHidden(world.player)) return;
  const cams = (world.room.items || []).filter((i) => i.id === 'camera');
  for (const it of cams) {
    const pos = cameraPos(world, it);
    const bb = world.player.hurtBox(); // the camera looks at the middle of your body (the same point for the view and the blind spot)
    const body = { x: (bb[0] + bb[2]) / 2, y: (bb[1] + bb[3]) / 2 };
    if (inBlindSpot(it, pos, bb)) continue;
    if (!world.canSee({ x: pos[0], y: pos[1] + 3, facing: camFacing(it) }, { x: body.x, y: body.y + 3 }, { range: CAMERA.range, beam: CAMERA.beam, closeSense: 0, skip: CAMERA.skip[camFacing(it)] })) continue;
    world.camSpent = true;
    world.camSpotted = camKey(it);
    const online = world.net && world.net.online;
    if (online) world.net.send('camspot', { room: world.room.id, key: camKey(it) }); // co-op: every camera of the room stops for the partner too
    world.sfx('cameraSpot');
    if (online && world.isPuppetRoom(world.room)) return; // the room's owner raises the alert (his guards, his backup): he is told above
    cameraAlert(world);
    return;
  }
}

// ---- lasers (item LASER H / LASER V): invisible unless the GOGGLES are equipped; touching one raises the alert exactly like a camera that spotted you
export const gogglesOn = (world) => world.flags.equipped === 'goggles' && world.items.includes('goggles');
export const LASER = { piece: 16, thick: 4, defaultPieces: 4 };
export const laserRect = (it) => {
  const n = Math.max(1, Math.round(it.count ?? LASER.defaultPieces)), len = n * LASER.piece;
  return it.id === 'laserv' ? [it.x, it.y, it.x + LASER.thick, it.y + len] : [it.x, it.y, it.x + len, it.y + LASER.thick];
};
export function laserTick(world) {
  if (!camActive(world)) return;
  if (world.camSpent || world.alert.active) return; // (a room's alert can only be raised once)
  const lasers = (world.room.items || []).filter((i) => i.id === 'laserh' || i.id === 'laserv');
  if (!lasers.length) return;
  const [l, t, r, b] = world.player.hurtBox();
  for (const it of lasers) {
    const [x0, y0, x1, y1] = laserRect(it);
    if (!(l < x1 && r > x0 && t < y1 && b > y0)) continue;
    world.camSpent = true;
    world.camSpotted = camKey(it);
    const online = world.net && world.net.online;
    if (online) world.net.send('camspot', { room: world.room.id, key: camKey(it) });
    world.sfx('cameraSpot');
    if (online && world.isPuppetRoom(world.room)) return;
    cameraAlert(world);
    return;
  }
}
export function drawLaser(ctx, world, it, ix = 0, iy = 0) {
  if (!world.editor && !gogglesOn(world)) return; // invisible without the goggles
  if (!world.editor && (world.camSpent || world.alert.active)) return; // the alarm has gone off: the lasers are switched off and disappear (until the room is entered again)
  const fixed = world.version && world.version.art === 'old' && world.fixes && world.fixes.laser === 'on';
  const img = (fixed && itemSprite(`${it.id}_fix`)) || itemSprite(it.id);
  if (!img) return;
  const [x0, y0, x1, y1] = laserRect(it);
  const v = it.id === 'laserv';
  const fx = world.version && world.version.art !== 'old' && world.fixes && world.fixes.shock !== 'off' ? (window.__lzfx || (world.fixes.shock === 'yellow' ? 'yellow' : 'colors')) : null; // ART NEW: electricity on the beam (src/laserfx.js); follows the SHOCK EFFECT setting (OFF = none)
  const t = world.animTicks || world.tickN || 0, bx = Math.round(x0) + ix, by = Math.round(y0) + iy, bw = x1 - x0, bh = y1 - y0;
  if (fx && fx !== 'none') laserGlow(ctx, t, bx, by, bx + bw, by + bh, v);
  for (let p = 0; p < Math.round((v ? y1 - y0 : x1 - x0) / LASER.piece); p++) ctx.drawImage(img, Math.round(x0) + (v ? 0 : p * LASER.piece) + ix, Math.round(y0) + (v ? p * LASER.piece : 0) + iy);
  if (fx && fx !== 'none') laserSparks(ctx, t, bx, by, bx + bw, by + bh, v, fx);
}

export function drawCameras(ctx, world, it, img, ox = 0, oy = 0) {
  const [px, py] = cameraPos(world, it);
  const f = camFacing(it);
  const spotted = world.camSpotted !== undefined && world.camSpotted === camKey(it) && !world.editor;
  const a = camArt[spotted ? `${f}_alert` : world.version && world.version.rooms === 'new' && camArt[`${f}_rooms`] ? `${f}_rooms` : f];
  if (a) { ctx.drawImage(a, Math.round(px - a.width / 2) + ox, Math.round(py - a.height / 2) + oy); return true; }
  if (img) return false;
  const x = Math.round(px);
  const y = Math.round(py);
  ctx.fillStyle = '#555';
  ctx.fillRect(x - 4, y - 8, 8, 6);
  ctx.fillStyle = world.camSpent ? '#333' : '#d02020';
  ctx.fillRect(x - 1 + (f === 'right' ? 3 : f === 'left' ? -3 : 0), y - 7 + (f === 'down' ? 3 : f === 'up' ? -2 : 0), 2, 2);
  return true;
}

// V key / editors: the camera's cone (blind spot cut out in front of it), drawn like the guards' cones
export function drawCameraCones(ctx, world) {
  const col = world.room.collision;
  for (const it of world.room.items || []) {
    if (it.id !== 'camera') continue;
    const [px, py] = cameraPos(world, it);
    const face = camFacing(it);
    const [fx, fy] = FDIR[face];
    const skip = CAMERA.skip[face];
    const R = Math.min(CAMERA.range, 400);
    const pt = (a, l) => [px + fx * a - fy * l, py + fy * a + fx * l];
    const reach = (l) => { // how far the view goes at sideways offset l
      let r = 0;
      while (r < R) {
        const nr = r + 2;
        const [x, y] = pt(nr, l);
        if (nr > skip && col.blocksSightPx(x, y)) break;
        r = nr;
      }
      return r;
    };
    const ls = [];
    for (let l = -CAMERA.beam; l <= CAMERA.beam; l += 2) ls.push(l);
    ctx.beginPath();
    ctx.moveTo(...pt(0, -CAMERA.beam));
    for (const l of ls) ctx.lineTo(...pt(reach(l), l));
    ctx.lineTo(...pt(0, CAMERA.beam));
    ctx.closePath();
    ctx.fillStyle = world.camSpotted === camKey(it) ? 'rgba(255,60,60,0.22)' : 'rgba(255,225,70,0.20)';
    ctx.fill();
    const [a0, a1] = CAMERA.blind[face];
    const w = CAMERA.blindHalf;
    ctx.beginPath();
    [pt(a0, -w), pt(a1, -w), pt(a1, w), pt(a0, w)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(40,40,40,0.55)';
    ctx.fill();
  }
}

// has a camera's backup come and gone (the room's backup is used up and nobody is left)?
export const backupDone = (world) => !backupOn(world.room) || (world.backup.spawned >= BACKUP.maxBackup && !world.backup.wave);
