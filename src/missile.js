// MISSILE (the "missile" weapon: a remote-controlled one). With it drawn, the shoot button fires a missile from your gun. You then stand still
// and STEER the missile with the arrows: it always flies, 1 pixel a tick, in ONE direction at a time (the arrow you pressed last; no diagonals;
// with no arrow pressed it keeps its way). Whatever it touches ends the flight with the explosion pictures of the mines (explosion_1..3):
//  - an enemy: killed outright (the missile kills ONE enemy; the explosion itself hurts nobody),
//  - a wall (anything solid, a closed door too) or the edge of the room,
//  - a PANEL (electric rooms: src/electric.js). The missile is the weapon that destroys panels: the explosion square (32x32) touching a panel does it.
// The bang is heard: every guard still alive goes into his grace period. Pictures: assets/sprites/effects/missile_down|up|left|right.png
// (8x16 or 16x8; blue was the see-through colour in the sheet). Everything you may want to change is in MISSILE below.
import { loadImage } from './assets.js?v=mx8b1p39';
import { carryMax, PRISONER_HURT } from './config.js?v=mx8b1p39';
import { itemSprite } from './inventory.js?v=mx8b1p39';
import { MINE } from './mines.js?v=mx8b1p39';
import { panelBlast, panelHit } from './electric.js?v=mx8b1p39';

export const MISSILE = {
  speed: 2, // pixels a tick (measured from the footage: 2 pixels every tick)
  cooldown: 18, // ticks after the explosion before you can fire (or do anything else with the weapon) again
  noseWide: 4, // for walls the hit box is only this wide across (so it fits inside the player's own width: fire down with your side against a wall)
  nose: 6, // the hit box is a square this big at the front of the picture
  noseBack: 3, // ... whose centre is this far in from the tip
  length: 16, // the pictures are 16 long
  // where the picture's CENTRE starts, from the player's position [x, y] (measured from the footage; it starts under the player and flies out from behind him)
  start: { down: [3, 7], up: [3, -30], left: [-12, -14], right: [16, -14] },
  // how high above the floor it flies when fired that way: walls and the panel are checked on the FLOOR plane (the picture's spot + lift), so a 16 px high corridor lets you fire straight ahead
  lift: { down: 0, up: 0, left: 11, right: 11 },
  damage: 999, // 999 = dead (guards, dogs, everything that can be hurt; rollers cannot be and are flown through)
  blastSize: 32, // the explosion square that destroys panels (the biggest explosion picture)
};

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const art = {};

export async function loadMissileArt() {
  for (const d of Object.keys(DIRS)) art[d] = await loadImage(`assets/sprites/effects/missile_${d}.png`);
}

export const missileArt = (dir) => art[dir]; // (the Arena draws its steered missile with the same pictures)

// the explosion pictures (also used for the partner's missile in co-op)
export function spawnMissileBlast(world, x, y) {
  const total = MINE.frameTicks.length ? MINE.frameTicks.reduce((a, b) => a + b, 0) : MINE.blastTicks;
  (world.blasts = world.blasts || []).push({ x: Math.round(x), y: Math.round(y), t: 0, len: total, missile: true }); // (no damage: the explosion hurts nobody)
}
const online = (world) => Boolean(world.net && world.net.online);

export const missileClear = (world) => { world.missile = null; };

// the shoot button with the MISSILE weapon: returns true when one was fired
export function fireMissile(world) {
  const p = world.player;
  if (world.missile) return false;
  if ((world.ammo.missile || 0) <= 0 && !world.cheat.ammo) { world.ui.say('NO MISSILES', 'error', 1000, 'warn'); return false; }
  if (!world.cheat.ammo) world.ammo.missile = (world.ammo.missile || 0) - 1;
  const dir = p.facing in DIRS ? p.facing : 'down';
  const [vx, vy] = DIRS[dir];
  const [sx, sy] = MISSILE.start[dir];
  world.missile = { x: p.x + sx, y: p.y + sy, dir, t: 0, lift: MISSILE.lift[dir] || 0 };
  world.sfx('missileFire');
  return true;
}

// the hit box: a small square at the front
const noseBox = (m) => {
  const [vx, vy] = DIRS[m.dir];
  const cx = m.x + vx * (MISSILE.length / 2 - MISSILE.noseBack);
  const cy = m.y + vy * (MISSILE.length / 2 - MISSILE.noseBack);
  const h = MISSILE.nose / 2;
  return [cx - h, cy - h, cx + h, cy + h];
};

function explode(world, m, box) {
  const room = world.room;
  const x = Math.min(Math.max((box[0] + box[2]) / 2, 0), room.w);
  const y = Math.min(Math.max((box[1] + box[3]) / 2, 0), room.h);
  spawnMissileBlast(world, x, y);
  world.sfx('missileBlast');
  if (online(world)) { // co-op: the partner sees the explosion; guards that belong to his game hear it
    world.net.send('mslend', { room: room.id, x: Math.round(x), y: Math.round(y) });
    if (world.isPuppetRoom(room)) world.net.send('bang', { room: room.id });
  }
  const h = MISSILE.blastSize / 2;
  panelBlast(world, [x - h, y - h, x + h, y + h], itemSprite('panel'));
  world.missile = null;
  world.player.shotCd = MISSILE.cooldown;
  world.alertAllGuards(); // the bang is heard
}

// every tick: steer, fly one pixel, and see what it touches
export function missileTick(world) {
  const m = world.missile;
  const room = world.room;
  if (!m || !room) return;
  if (world.player.dead) { world.missile = null; return; }
  const held = world.input.heldDirs();
  const want = held.length ? held[held.length - 1] : null; // the arrow pressed last
  if (want && DIRS[want]) m.dir = want;
  m.t++;
  for (let s = 0; s < MISSILE.speed; s++) { // one pixel at a time so nothing thin is flown through
    const [vx, vy] = DIRS[m.dir];
    m.x += vx;
    m.y += vy;
    if (hitCheck(world, m, room)) return;
  }
  if (online(world) && (m.t === 1 || m.t % 2 === 0)) world.net.send('msl', { room: room.id, x: Math.round(m.x * 10) / 10, y: Math.round(m.y * 10) / 10, dir: m.dir, n: m.t }); // co-op: the partner draws it
}

// the checks after one pixel of flight: true when it exploded
function hitCheck(world, m, room) {
  const box = noseBox(m);
  // the edge of the room
  if (box[0] < 0 || box[1] < 0 || box[2] > room.w || box[3] > room.h) { explode(world, m, box); return true; }
  // an enemy: the one nearest the nose is killed (ONE only)
  let best = null;
  let bestD = Infinity;
  const nx = (box[0] + box[2]) / 2;
  const ny = (box[1] + box[3]) / 2;
  for (const e of room.enemies) {
    if (e.dead || e.hiding || e.type.roller) continue;
    const b = e.hurtBox();
    if (!(box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
    const d = Math.hypot((b[0] + b[2]) / 2 - nx, (b[1] + b[3]) / 2 - ny);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) {
    world.damageEnemy(best, best.type.blastDamage ?? MISSILE.damage, 'bullet'); // (counts as a kill, like a shot)
    explode(world, m, box);
    return true;
  }
  if (world.shotPrisoner(box, PRISONER_HURT.missile, 0)) { explode(world, m, box); return true; } // a prisoner: the missile blows up on him and hurts YOU
  const lf = m.lift || 0;
  const cut = (MISSILE.nose - MISSILE.noseWide) / 2;
  const horiz = m.dir === 'left' || m.dir === 'right';
  const fb = horiz ? [box[0], box[1] + lf + cut, box[2], box[3] + lf - cut] : [box[0] + cut, box[1] + lf, box[2] - cut, box[3] + lf]; // the same box on the floor, narrower across
  if (room.collision.blocked(...fb) || panelHit(world, fb, itemSprite('panel'))) { explode(world, m, box); return true; }
  return false;
}

// drawn under the player and the guards (it comes out from behind the player, as in the footage)
export function drawMissile(ctx, world) {
  const one = (m) => {
    const img = art[m.dir];
    if (img) ctx.drawImage(img, Math.round(m.x - img.width / 2), Math.round(m.y - img.height / 2));
    else { ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y) - 2, 4, 4); }
  };
  if (world.missile) one(world.missile);
  const now = performance.now();
  for (const [id, r] of world.remoteMissiles || []) { // the partners' missiles (co-op)
    if (now - r.at > 400) { world.remoteMissiles.delete(id); continue; }
    if (world.room && r.room === world.room.id) one(r);
  }
}

export const missileCount = (world) => (world.cheat.ammo ? 'INF' : String((world.ammo && world.ammo.missile) || 0));
export const missileFull = (world) => carryMax('missile', world.rank);
