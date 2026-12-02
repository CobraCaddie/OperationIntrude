// Mines. With the MINE weapon drawn, the shoot button lays a mine at your feet (3 at most on a screen; leaving the screen
// clears them). A guard or dog that steps onto a mine is hurt by it (guards and dogs: killed outright) and a blast picture
// plays there. The blast itself hurts nobody (it is only for the eyes), and mines never hurt you.
// Everything you may want to change is in MINE below; the blast pictures are assets/sprites/effects/explosion_1.png,
// explosion_2.png ... (pink = see-through); until they exist a plain placeholder blast is drawn.
import { loadImage } from './assets.js?v=mx5g0ii5';
import { carryMax } from './config.js?v=mx5g0ii5';
import { itemSprite } from './inventory.js?v=mx5g0ii5';

export const MINE = {
  max: 3, // mines that can be on a screen at once
  cooldown: 18, // ticks before you can lay (or shoot) again
  size: 8, // the mine picture (assets/sprites/effects/mine.png) is 8x8; its hit box is the same square on the floor
  damage: { guard: 999, dog: 999 }, // by enemy type; 999 = dead. Types not listed take `otherDamage`
  otherDamage: 0,
  blastTicks: 24, // how long the blast shows (placeholder; when explosion pictures exist: frameTicks below)
  frameTicks: [6, 8, 8], // ticks each explosion picture shows (explosion_1..3.png, centred on the mine)
  blastDy: 0, // the blast is centred exactly on the mine (+ moves it down, - up)
};

let art = { mine: null, blast: [] };

export async function loadMineArt() {
  const keyed = (img) => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i] === 255 && d.data[i + 1] === 85 && d.data[i + 2] === 255) d.data[i + 3] = 0;
    g.putImageData(d, 0, 0);
    return c;
  };
  const m = await loadImage('assets/sprites/effects/mine.png');
  art.mine = m ? keyed(m) : null;
  art.blast = [];
  for (let n = 1; n < 40; n++) {
    const b = await loadImage(`assets/sprites/effects/explosion_${n}.png`);
    if (!b) break;
    art.blast.push(keyed(b));
  }
}

const rect = (m) => [m.x - MINE.size / 2, m.y - MINE.size / 2, m.x + MINE.size / 2, m.y + MINE.size / 2];
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// co-op: every mine / explosive carries `mid` (its own id) and `by` (the player who put it down); the partners' ones have `remote: true`.
// The room's OWNER (the one who runs the guards) decides when a mine goes off and tells the others ('mboom'); explosives count their fuse
// on every screen, but only the owner hurts the guards. The limits (3 mines, 1 explosive) count your own ones only.
const online = (world) => Boolean(world.net && world.net.online);
const me = (world) => (world.myId ? world.myId() : 1);
let mineSeq = 0;
export const newMid = (world) => `${me(world)}-${++mineSeq}`;

export function minesClear(world) {
  if (online(world)) world.net.send('mclear', {}); // the partner drops my mines / explosives of the room I leave
  world.mines = []; world.blasts = []; world.explosives = []; world.grenades = []; world.missile = null;
}

// what the partner's messages do (src/coop.js calls these)
export function coopMineMessage(world, t, m, here) {
  world.mines = world.mines || []; world.explosives = world.explosives || [];
  switch (t) {
    case 'mplace':
      if (m.room !== here || world.mines.some((x) => x.mid === m.mid)) return;
      world.mines.push({ x: m.x, y: m.y, mid: m.mid, by: m.id, remote: true });
      world.sfx('minePlace');
      return;
    case 'mboom':
      if (m.room !== here) return;
      world.mines = world.mines.filter((x) => x.mid !== m.mid);
      (world.blasts = world.blasts || []).push({ x: m.x, y: m.y, t: 0, len: MINE.frameTicks.length ? MINE.frameTicks.reduce((a, b) => a + b, 0) : MINE.blastTicks });
      world.sfx('mineBlast');
      return;
    case 'xplace':
      if (m.room !== here || world.explosives.some((x) => x.mid === m.mid)) return;
      world.explosives.push({ x: m.x, y: m.y, t: 0, mid: m.mid, by: m.id, remote: true }); // (m.t is the message type, not a fuse)
      world.sfx('explosivePlace');
      return;
    case 'mclear':
      world.mines = world.mines.filter((x) => x.by !== m.id);
      world.explosives = world.explosives.filter((x) => x.by !== m.id);
      return;
    case 'msync': // the partner who was in the room before me tells me what he put down
      if (m.room !== here) return;
      for (const x of m.mines || []) if (!world.mines.some((y) => y.mid === x.mid)) world.mines.push({ x: x.x, y: x.y, mid: x.mid, by: m.id, remote: true });
      for (const x of m.expl || []) if (!world.explosives.some((y) => y.mid === x.mid)) world.explosives.push({ x: x.x, y: x.y, t: x.t, mid: x.mid, by: m.id, remote: true });
      return;
    default:
  }
}
// somebody walked into the room I am in: tell him which of my mines / explosives are down
export function coopMineSync(world, to, here) {
  if (!online(world)) return;
  const mines = (world.mines || []).filter((x) => !x.remote).map((x) => ({ mid: x.mid, x: x.x, y: x.y }));
  const expl = (world.explosives || []).filter((x) => !x.remote).map((x) => ({ mid: x.mid, x: x.x, y: x.y, t: x.t }));
  if (mines.length || expl.length) world.net.send('msync', { to, room: here, mines, expl });
}

// the shoot button with the MINE weapon: returns true when a mine was laid
export function placeMine(world) {
  const p = world.player;
  world.mines = world.mines || [];
  if ((world.ammo.mine || 0) <= 0 && !world.cheat.ammo) { world.ui.say('NO MINES', 'error', 1000, 'warn'); return false; }
  if (world.mines.filter((x) => !x.remote).length >= MINE.max) { world.ui.say(`ONLY ${MINE.max} MINES ON A SCREEN`, 'error', 1000, 'warn'); return false; }
  if (!world.cheat.ammo) world.ammo.mine = (world.ammo.mine || 0) - 1;
  const mine = { x: Math.round(p.x), y: Math.round(p.y), mid: newMid(world), by: me(world) };
  world.mines.push(mine);
  if (online(world)) world.net.send('mplace', { room: world.room.id, mid: mine.mid, x: mine.x, y: mine.y });
  world.sfx('minePlace');
  return true;
}

// every tick: a living guard / dog whose feet box touches a mine sets it off
export function mineTick(world) {
  const room = world.room;
  if (!room) return;
  world.blasts = (world.blasts || []).filter((b) => ++b.t < b.len);
  if (!world.mines || !world.mines.length) return;
  if (world.isPuppetRoom && world.isPuppetRoom(room)) return; // co-op: the room's owner decides (and sends 'mboom')
  for (const m of [...world.mines]) {
    const r = rect(m);
    const hit = room.enemies.filter((e) => !e.dead && !e.hiding && !e.type.roller && overlap(r, e.box()));
    if (!hit.length) continue;
    world.mines = world.mines.filter((x) => x !== m);
    const frames = Math.max(1, art.blast.length);
    const total = MINE.frameTicks.length ? MINE.frameTicks.reduce((a, b) => a + b, 0) : MINE.blastTicks;
    world.blasts.push({ x: m.x, y: m.y, t: 0, len: total });
    world.sfx('mineBlast');
    if (online(world)) world.net.send('mboom', { room: room.id, mid: m.mid, x: m.x, y: m.y });
    for (const e of hit) {
      const dmg = e.type.blastDamage ?? (MINE.damage[e.type && e.type.dog ? 'dog' : 'guard'] ?? MINE.otherDamage);
      if (dmg > 0) world.damageEnemy(e, dmg, 'bullet'); // (counts as a kill, like a shot)
    }
    world.alertAllGuards(); // the bang is heard: every guard still alive goes into his grace period (as after a loud shot)
  }
}

export function drawMines(ctx, world) {
  for (const m of world.mines || []) {
    if (art.mine) ctx.drawImage(art.mine, Math.round(m.x - MINE.size / 2), Math.round(m.y - MINE.size / 2));
    else { ctx.fillStyle = '#000'; ctx.fillRect(Math.round(m.x) - 3, Math.round(m.y) - 3, 6, 6); }
  }
}

export function drawBlasts(ctx, world) {
  for (const b of world.blasts || []) {
    const n = art.blast.length;
    if (n) {
      let f = 0;
      if (MINE.frameTicks.length) { let t = b.t; while (f < n - 1 && f < MINE.frameTicks.length && t >= MINE.frameTicks[f]) { t -= MINE.frameTicks[f]; f++; } }
      else f = Math.min(n - 1, Math.floor((b.t / b.len) * n));
      const img = art.blast[f];
      ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y + MINE.blastDy - img.height / 2));
    } else { // placeholder: a growing white / orange burst
      const k = b.t / b.len;
      const r = Math.round(3 + k * 10);
      ctx.fillStyle = k < 0.5 ? '#ffffff' : '#ff9a2e';
      ctx.fillRect(Math.round(b.x) - r, Math.round(b.y + MINE.blastDy) - r, r * 2, r * 2);
      ctx.fillStyle = k < 0.5 ? '#ff9a2e' : '#d03020';
      ctx.fillRect(Math.round(b.x) - (r >> 1), Math.round(b.y + MINE.blastDy) - (r >> 1), r, r);
    }
  }
}

export const mineCount = (world) => (world.cheat.ammo ? 'INF' : String((world.ammo && world.ammo.mine) || 0));
export const mineFull = (world) => carryMax('mine', world.rank);
