// GRENADE LAUNCHER (the "grenade" weapon). With it drawn, the CROSSHAIR (the binoculars' one) shows where the grenade will come down,
// a fixed distance from you in the way you face (measured from the original's screenshots: facing right 71 px out, left the same the
// other way, up 70 and down 66, centred on the crosshair). The shoot button throws a grenade in an ARCH that lands on the crosshair;
// the moment it comes down it goes off there with the EXPLOSIVES' blast (the same pictures, the same 32x32 square): every guard and
// dog it touches is killed, and every guard still alive goes into his grace period. The grenade picture is the same way up whichever
// way you throw, and it is drawn over the player. The flight was measured from the footage Untitled_520 (the original game, four throws):
// it lasts 65 ticks (launch to landing; left / right start from the first picture you can see, so 61), the floor path is a straight line at constant speed (about 1 px a tick sideways), the
// height is a parabola 31.5 px high at the top (when the arch is lopsided, as up / down, the top of the picture is simply later or
// earlier), and the blast starts the very next tick after the last picture of the grenade (Untitled_521, with the crosshair out of the
// way: its first, small stage had been hidden behind the crosshair in the first footage; it is 3 stages of 8 ticks there). The first 3-5 ticks are hidden behind the player in
// the footage; they are estimated by the same line / parabola (the starts below come from there).
// Everything you may want to change is in GRENADE below. Pictures: assets/sprites/effects/grenade.png (12x12, pink = see-through;
// the old one is in assets/old/sprites/effects/).
import { loadImage } from './assets.js?v=mx86i6h2';
import { carryMax } from './config.js?v=mx86i6h2';
import { explosiveBlast } from './explosives.js?v=mx86i6h2';

export const GRENADE = {
  cooldown: 30, // ticks after the throw before you can throw (or do anything else with the weapon) again
  // where the crosshair's CENTRE sits from the player's x and y (his position is the bottom of his feet), by the way he faces
  target: { right: [71, -11], left: [-71, -11], up: [0, -70], down: [0, 66] },
  // where the grenade's CENTRE starts (his hand), from the player's x and y (from the footage; the first ticks are estimated)
  // Left / right: the footage's FIRST VISIBLE picture (it comes out from behind the player at about the height of his gun, its centre 12.5 px from
  // his middle); the ticks before that are hidden behind him there, so the flight starts from this picture (and is drawn over the player).
  // Up / down: the estimated start (the first ticks hidden behind the player, as before).
  start: { right: [8.5, -19], left: [-8.5, -19], up: [0, -13], down: [0, -13] },
  flight: { right: 61, left: 61, up: 65, down: 65 }, // ticks from the first picture to the landing (left / right: the footage's 189 -> 250)
  arch: { right: 27.5, left: 27.5, up: 31.5, down: 31.5 }, // height of the top of the arch above the straight line start -> target, in pixels (left / right: the same top as the footage)
  blastDelay: 0, // ticks from the landing (last picture of the grenade) to the blast: none (the first footage only seemed to wait 9: the crosshair hid the small first stage of the blast)
  size: 12, // the grenade picture is 12x12 (the crosshair's is 16x16)
};

let art = null;
export async function loadGrenadeArt() {
  const img = await loadImage('assets/sprites/effects/grenade.png');
  if (!img) { art = null; return; }
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 200 && d.data[i + 1] < 140 && d.data[i + 2] > 200) d.data[i + 3] = 0; // pink = see-through
  g.putImageData(d, 0, 0);
  art = c;
}

export const grenadeArt = () => art; // (the ARENA draws its own grenades with it)
export const grenadeClear = (world) => { world.grenades = []; };

// where the grenade would land if thrown now (the crosshair's centre), kept inside the room
export function grenadeTarget(world, p = world.player) {
  const [dx, dy] = GRENADE.target[p.facing] || GRENADE.target.down;
  const r = world.room;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return [clamp(Math.round(p.x) + dx, 0, r ? r.w : 256), clamp(Math.round(p.y) + dy, 0, r ? r.h : 192)];
}

// the shoot button with the GRENADE weapon: returns true when one was thrown
export function fireGrenade(world) {
  const p = world.player;
  world.grenades = world.grenades || [];
  if ((world.ammo.grenade || 0) <= 0 && !world.cheat.ammo) { world.ui.say('NO GRENADES', 'error', 1000, 'warn'); return false; }
  if (world.grenades.length) return false; // one at a time (in the air or waiting to go off)
  if (!world.cheat.ammo) world.ammo.grenade = (world.ammo.grenade || 0) - 1;
  const [tx, ty] = grenadeTarget(world, p);
  const [dx, dy] = GRENADE.start[p.facing] || GRENADE.start.down;
  world.grenades.push({ sx: Math.round(p.x) + dx, sy: Math.round(p.y) + dy, tx, ty, t: 0, len: GRENADE.flight[p.facing] || 65, arch: GRENADE.arch[p.facing] || 31.5, wait: 0, dir: p.facing });
  world.sfx('explosivePlace');
  return true;
}

// every tick: the flight; on the last tick it lands (and is gone) and goes off at once (blastDelay ticks later if you set one)
export function grenadeTick(world) {
  if (!world.grenades || !world.grenades.length) return;
  for (const g of [...world.grenades]) {
    if (g.t < g.len) g.t++;
    if (g.t < g.len) continue; // still in the air
    if (g.wait++ < GRENADE.blastDelay) continue;
    world.grenades = world.grenades.filter((x) => x !== g);
    explosiveBlast(world, g.tx, g.ty);
  }
}

// [x, y of the CENTRE of the picture] at this moment of the flight: the floor point moves in a straight line, the picture is lifted by the arch
export function grenadePos(g) {
  const k = Math.min(1, g.t / g.len);
  return [g.sx + (g.tx - g.sx) * k, g.sy + (g.ty - g.sy) * k - (g.arch ?? 31.5) * 4 * k * (1 - k)];
}

// the crosshair (while the launcher is drawn) and the grenade in the air: drawn over the player and the guards
export function drawGrenades(ctx, world, layer = 'over') { // layer 'under': a grenade thrown UP is drawn under the player (before him); 'over': everything else
  const p = world.player;
  if (layer === 'over' && !p.dead && p.armed && (world.flags.weapon || 'pistol') === 'grenade') {
    const cross = world.sprites.ui && world.sprites.ui.cross;
    const [tx, ty] = grenadeTarget(world);
    if (cross) ctx.drawImage(cross, Math.round(tx - cross.width / 2), Math.round(ty - cross.height / 2));
  }
  for (const g of world.grenades || []) {
    if ((g.dir === 'up') !== (layer === 'under')) continue;
    if (g.t >= g.len) continue; // landed: not drawn while it waits to go off (as in the footage)
    const [x, y] = grenadePos(g);
    if (art) ctx.drawImage(art, Math.round(x - art.width / 2), Math.round(y - art.height / 2));
    else { ctx.fillStyle = '#4a7a2a'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6); }
  }
}

export const grenadeCount = (world) => (world.cheat.ammo ? 'INF' : String((world.ammo && world.ammo.grenade) || 0));
export const grenadeFull = (world) => carryMax('grenade', world.rank);
