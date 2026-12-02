// EXPLOSIVES (the "explosive" weapon). With it drawn, the shoot button puts an explosive (the pick-up's picture) on the floor in
// front of you, UNDER the player picture. 60 ticks later it goes off: the same blast pictures as the mines (explosion_1..3.png) and
// every enemy that can be hurt and touches the blast square is hurt (guards and dogs: killed outright), any number of them.
// The player is not hurt by it. Placement, fuse and blast timing were measured from the footage Untitled_468 (old art).
// Everything you may want to change is in EXPLOSIVE below.
import { itemSprite } from './inventory.js?v=mx5g0ii5';
import { MINE, newMid } from './mines.js?v=mx5g0ii5';
import { carryMax } from './config.js?v=mx5g0ii5';

export const EXPLOSIVE = {
  max: 1, // explosives that can be on a screen at once: one, and the next only once its blast picture is completely gone
  cooldown: 18, // ticks before you can place (or shoot) again
  fuse: 60, // ticks from placing to the blast (footage: 154 -> 216, 316 -> 376, 484 -> 545, 653 -> 713 frames = 60 - 62)
  size: 16, // the explosive picture (assets/sprites/items/explosive.png) is 16x16
  // where the picture's CENTRE lands, from the player's feet (x, y), by the way he faces (measured from the footage, four placements,
  // each against the player's own pose in the picture before it appeared; the old player art with the standing offsets in anim-defaults.js)
  at: { down: [-1, -3], up: [-1, -19], left: [-8, -18], right: [8, -18] },
  blastSize: 32, // the blast hurts what touches this square (the biggest blast picture, 32x32), centred on the explosive
  damage: { guard: 999, dog: 999 }, // by enemy type; 999 = dead
  otherDamage: 999, // every other enemy type that weapons can hurt (rollers cannot be hurt at all)
};

export const explosiveClear = (world) => { world.explosives = []; };

// the shoot button with the EXPLOSIVE weapon: returns true when one was placed
export function placeExplosive(world) {
  const p = world.player;
  world.explosives = world.explosives || [];
  if ((world.ammo.explosive || 0) <= 0 && !world.cheat.ammo) { world.ui.say('NO EXPLOSIVES', 'error', 1000, 'warn'); return false; }
  const live = world.explosives.filter((x) => !x.remote).length + (world.blasts || []).filter((b) => b.explosive && !b.remote).length; // yours, lying there or still blowing up (a partner's do not count)
  if (live >= EXPLOSIVE.max) { world.ui.say(EXPLOSIVE.max === 1 ? 'ONE EXPLOSIVE AT A TIME' : `ONLY ${EXPLOSIVE.max} EXPLOSIVES AT A TIME`, 'error', 1000, 'warn'); return false; }
  if (!world.cheat.ammo) world.ammo.explosive = (world.ammo.explosive || 0) - 1;
  const [dx, dy] = EXPLOSIVE.at[p.facing] || EXPLOSIVE.at.down;
  const ex = { x: Math.round(p.x) + dx, y: Math.round(p.y) + dy, t: 0, mid: newMid(world), by: world.myId ? world.myId() : 1 };
  world.explosives.push(ex); // x, y = the centre of the picture (and of the blast)
  if (world.net && world.net.online) world.net.send('xplace', { room: world.room.id, mid: ex.mid, x: ex.x, y: ex.y });
  world.sfx('explosivePlace');
  return true;
}

// every tick: count the fuses down; at 0 the blast goes off and hurts everything hurtable that touches it
export function explosiveTick(world) {
  const room = world.room;
  if (!room || !world.explosives || !world.explosives.length) return;
  for (const ex of [...world.explosives]) {
    if (++ex.t < EXPLOSIVE.fuse) continue;
    world.explosives = world.explosives.filter((x) => x !== ex);
    explosiveBlast(world, ex.x, ex.y, Boolean(ex.remote));
  }
}

// the blast itself (the explosive's, and the grenade's: the same picture, size and damage): the blast pictures, the bang, everything
// hurtable that touches the 32x32 square killed, and every guard still alive goes into his grace period
export function explosiveBlast(world, x, y, remote = false) {
  const room = world.room;
  const total = MINE.frameTicks.length ? MINE.frameTicks.reduce((a, b) => a + b, 0) : MINE.blastTicks;
  (world.blasts = world.blasts || []).push({ x, y, t: 0, len: total, explosive: true, remote });
  world.sfx('explosiveBlast');
  if (world.isPuppetRoom && world.isPuppetRoom(room)) return; // co-op: the room's owner hurts the guards and tells them about the noise
  const h = EXPLOSIVE.blastSize / 2;
  const r = [x - h, y - h, x + h, y + h];
  for (const e of room.enemies) {
    if (e.dead || e.hiding || e.type.roller) continue;
    const b = e.hurtBox();
    if (!(r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1])) continue;
    const dmg = e.type.blastDamage ?? (EXPLOSIVE.damage[e.type && e.type.dog ? 'dog' : 'guard'] ?? EXPLOSIVE.otherDamage); // (a type's own blastDamage wins: the shotgun boss takes 5)
    if (dmg > 0) world.damageEnemy(e, dmg, 'bullet'); // (counts as a kill, like a shot)
  }
  world.alertAllGuards(); // the bang is heard: every guard still alive goes into his grace period (as after a loud shot)
}

// drawn BEFORE the player and the guards, so they stand on top of it
export function drawExplosives(ctx, world) {
  const img = itemSprite('explosive');
  for (const ex of world.explosives || []) {
    if (img) ctx.drawImage(img, Math.round(ex.x - EXPLOSIVE.size / 2), Math.round(ex.y - EXPLOSIVE.size / 2));
    else { ctx.fillStyle = '#444'; ctx.fillRect(Math.round(ex.x) - 6, Math.round(ex.y) - 4, 12, 8); }
  }
}

export const explosiveCount = (world) => (world.cheat.ammo ? 'INF' : String((world.ammo && world.ammo.explosive) || 0));
export const explosiveFull = (world) => carryMax('explosive', world.rank);
