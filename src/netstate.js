// ---------------------------------------------------------------------------
// Co-op groundwork: turning the state of a room into plain data and back, so it can be sent
// to the other player, cached when someone leaves, and compared with a checksum.
//
// A room snapshot = everything that makes the room "what the player sees":
//   enemies (position, hp, dead, ai state ...), bullets in flight, items on the floor
//   (none exist yet: the list is here so they sync from day one), the room's alert phase.
// Anything new that you add to a room later (doors, pickups, ...) should be added to
// roomSnapshot() / applyRoomSnapshot() so it follows the player between rooms in co-op.
// ---------------------------------------------------------------------------

import { makeBackupGuard } from './backup.js?v=mx5fgtzh';

const r2 = (n) => Math.round(n * 100) / 100;

export function enemyToNet(e, world) {
  return {
    x: r2(e.x), y: r2(e.y), f: e.facing, hp: e.hp, d: e.dead ? 1 : 0, bk: e.bulletKilled ? 1 : 0,
    aw: [...e.awayRooms], s: e.state, g: e.graceT, st: e.stunT, as: e.afterStun, sc: e.shotCd,
    ls: e.lastSeen ? [r2(e.lastSeen.x), r2(e.lastSeen.y)] : null, ut: e.unseenT,
    pi: e.patrolIdx, w: e.waitT, si: e.scriptI, stt: e.scriptT, sd: e.scriptDone ? 1 : 0, sdu: e.scriptDur,
    hit: Math.max(0, Math.min(255, world.tickN - e.hitAt)), mv: e.moving ? 1 : 0, rn: e.running ? 1 : 0, an: e.anim,
    po: e.paletteOverride, la: e.lookAround, sf: e.scriptFace || null,
    ...(e.isBoss ? { bh: e.bulletHp } : {}), // the boss's health (damage points left): the partner's copy shows the right flash colour and keeps it if he takes the room over
  };
}

export function enemyFromNet(e, s, world, smooth = false) {
  // positions arrive every few ticks: when only watching, the guard glides on from where he is (Enemy.netSmooth) instead of jumping
  const gap = Math.max(1, e.nSince || 6);
  const was = e.nPrev;
  if (smooth && e.netSeen && !s.d && !e.dead && Math.hypot(s.x - e.x, s.y - e.y) < 40) {
    if (e.nx != null && (e.nSince ?? 99) < 3) { // a second copy sent right after the first (checksum tick): same data, not a new measurement
      e.nx = s.x; e.ny = s.y;
    } else {
      const ok = s.mv && was && gap <= 30;
      e.nvx = ok ? Math.max(-3, Math.min(3, (s.x - was.x) / gap)) : (s.mv ? e.nvx || 0 : 0); // (no recent earlier snapshot: keep the speed he was last seen at)
      e.nvy = ok ? Math.max(-3, Math.min(3, (s.y - was.y) / gap)) : (s.mv ? e.nvy || 0 : 0);
      e.nx = s.x; e.ny = s.y; e.nSince = 0; e.nPrev = { x: s.x, y: s.y };
    }
  } else { e.x = s.x; e.y = s.y; e.nx = null; e.nvx = 0; e.nvy = 0; e.nSince = 0; e.nPrev = { x: s.x, y: s.y }; }
  e.netSeen = true;
  e.facing = s.f; e.hp = s.hp; e.dead = Boolean(s.d); e.deathT = 0;
  if (e.dead && e.isBoss) e.bossDead = true;
  e.bulletKilled = Boolean(s.bk); e.awayRooms = [...(s.aw || [])];
  e.state = s.s; e.graceT = s.g; e.stunT = s.st; e.afterStun = s.as; e.shotCd = s.sc;
  e.lastSeen = s.ls ? { x: s.ls[0], y: s.ls[1] } : null; e.unseenT = s.ut;
  e.patrolIdx = s.pi; e.waitT = s.w; e.scriptI = s.si; e.scriptT = s.stt; e.scriptDone = Boolean(s.sd); e.scriptDur = s.sdu ?? null;
  e.hitAt = world.tickN - s.hit; e.moving = Boolean(s.mv); e.running = Boolean(s.rn); e.lookAround = s.la || 0; if (e.nx == null) e.anim = s.an;
  e.paletteOverride = s.po || null;
  if (s.bh != null && e.isBoss) e.bulletHp = s.bh;
  e.scriptFace = s.sf || e.scriptFace; // (the direction picked for a random-direction / cycle step: a copy that takes the room over mid-step needs it)
  e.path = [];
}

export function roomSnapshot(room, world) {
  return {
    enemies: room.enemies.map((e) => enemyToNet(e, world)),
    bullets: world.room === room ? world.bullets.map((b) => ({ x: r2(b.x), y: r2(b.y), vx: b.vx, vy: b.vy, o: b.owner, d: b.damage, l: b.life, lf: b.lift ?? null, ...(b.sg ? { sg: [b.sx, b.sy, b.pierce ? 1 : 0] } : {}) })) : [],
    items: (room.items || []).map((i) => ({ ...i })),
    bk: room.enemies.filter((e) => e.def && e.def.backup).map((e) => [e.x, e.y, e.facing]), // backup guards (they are not in the room's data: the partner makes them)
    cam: world.room === room ? (world.camClock || 0) : null, // the cameras' rail clock
    camRoll: world.room === room && world.camRoll ? [...world.camRoll] : null, // which cameras stall this visit
    camSpent: world.room === room ? Boolean(world.camSpent) : null, camSpotted: world.room === room ? (world.camSpotted ?? null) : null,
    alert: world.room === room ? { a: world.alert.active, c: world.alert.chasing } : null,
  };
}

// Overwrites the room with a snapshot. If the guard list differs (different data files on the
// two computers) it refuses and returns false so the caller can flag a desync.
export function applyRoomSnapshot(room, snap, world) {
  if (snap && Array.isArray(snap.bk) && Array.isArray(snap.enemies)) { // backup guards that came before I got here: make them first
    let have = room.enemies.filter((e) => e.def && e.def.backup).length;
    while (have < snap.bk.length) { const [x, y, f] = snap.bk[have++]; room.enemies.push(makeBackupGuard(x, y, f)); }
  }
  if (!snap || !Array.isArray(snap.enemies) || snap.enemies.length !== room.enemies.length) return false;
  // only a room I am just WATCHING (partner's room, binocular view) glides to the new positions; a room I simulate myself takes them at once
  const smooth = world.isPuppetRoom ? (world.isPuppetRoom(room) || Boolean(world.bino && world.bino.room === room)) : false;
  snap.enemies.forEach((s, i) => enemyFromNet(room.enemies[i], s, world, smooth));
  room.items = (snap.items || []).map((i) => ({ ...i }));
  if (world.doorForce) { // a door I opened a moment ago that the owner has not heard about yet (only for a short while: after that the owner is right)
    for (const [uid, t] of world.doorForce) if (world.tickN - t > 90) world.doorForce.delete(uid);
    for (const i of room.items) if (i.open === false && world.doorForce.has(i.uid)) i.open = true;
  }
  if (world.pendingTakes && world.pendingTakes.size) { // items I just took are not back yet on the owner's side
    for (const [uid, t] of world.pendingTakes) if (world.tickN - t > 120) world.pendingTakes.delete(uid);
    room.items = room.items.filter((i) => !world.pendingTakes.has(i.uid));
  }
  if (world.room === room && world.isPuppetRoom && world.isPuppetRoom(room)) { // the room's owner's clock and camera state are the true ones
    if (snap.cam != null) world.camClock = snap.cam;
    if (Array.isArray(snap.camRoll)) world.camRoll = new Map(snap.camRoll);
    if (snap.camSpent) { world.camSpent = true; world.camSpotted = snap.camSpotted ?? world.camSpotted; }
  }
  if (world.room === room) {
    world.bullets = (snap.bullets || []).map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, owner: b.o, damage: b.d, life: b.l, ...(b.lf != null ? { lift: b.lf } : {}), ...(b.sg ? { sg: true, sx: b.sg[0], sy: b.sg[1], pierce: Boolean(b.sg[2]) } : {}) }));
    if (snap.alert) {
      world.alert.active = Boolean(snap.alert.a);
      world.alert.chasing = Boolean(snap.alert.c);
    }
  }
  return true;
}

// Small, stable checksum (FNV-1a) of the parts of a snapshot that must match on both sides.
// Positions are rounded to whole pixels so tiny float differences don't count as a desync.
export function snapshotHash(snap) {
  const keep = {
    e: snap.enemies.map((e) => [Math.round(e.x), Math.round(e.y), e.hp, e.d, e.bk, e.s]),
    i: (snap.items || []).map((i) => [i.uid, i.id, i.x, i.y, i.count ?? null, i.open ?? null]), // only the stable parts (traps move on both sides, warnAt is local)
  };
  const text = JSON.stringify(keep);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}
