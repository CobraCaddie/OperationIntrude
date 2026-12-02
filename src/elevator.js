// ---------------------------------------------------------------------------
// Elevator rooms (ids e1 - e4). Side view: you only walk left / right. You are never locked in place: stand on the elevator
// (x at or left of ELEVATOR.boardX) and UP / DOWN (a fresh press) moves it to the next stop at 0.5 px per tick; only part
// way onto it (or on the walkway) UP / DOWN says STEP FULLY ONTO ELEVATOR. While it stands still you can walk back out to
// the right; while it moves you can still walk about on it (kept inside its 32 px).
// An elevator is one tall picture cut into 256x192 screens, like the map sections: the shaft lists them top to bottom.
// Going out of the top / bottom of a screen is a room change (black screen) into the next screen of the shaft.
// Elevator rooms never touch the map, binoculars are blocked in them, and in co-op every player has a room of
// their own (see soloRoom in src/coop.js).
// ---------------------------------------------------------------------------
import { keyOutPink, loadImage } from './assets.js?v=mx5fgtzh';

export const ELEVATOR = {
  speed: 0.5, // pixels per tick
  cabX: 96, // left edge of the elevator (its 32 px sit over the pole, the walkways start at x = 128)
  cabW: 32,
  boardX: 120, // UP / DOWN work when your x is at or left of this (the elevator spans x 96 - 128); further right = only part way on
  edge: 4, // while it moves you stay at least this far inside the elevator's edges
  cabH: 64,
  standUp: 16, // the floor you stand on is 16 px above the bottom of the picture
  drawUp: 3, // the picture is drawn this many px higher (looks only: where you stand and the stops do not change)
  // the elevators of the game: screens top -> bottom, stops = the floor (feet) y of every walkway, counted from the
  // top of the first screen. Every screen is 192 px tall. Add an entry here when another tall elevator picture comes.
  shafts: [
    { screens: ['e1', 'e2'], stops: [120, 184, 248, 312] },
    { screens: ['e3'], stops: [56, 120, 184] }, // one screen: top = e2's top stop, middle = e1's top stop (the elevator stops there but there is no walkway), bottom = e1's bottom stop
  ],
};
const SCREEN_H = 192;
export const isElevatorId = (id) => typeof id === 'string' && /^e\d+$/.test(id);

function shaftOf(id) {
  for (const s of ELEVATOR.shafts) { const i = s.screens.indexOf(id); if (i >= 0) return { shaft: s, index: i, off: i * SCREEN_H }; }
  return null;
}

let cabImg = null;
let cabNew = null; // the palette that goes with ROOMS NEW (tools/make-rooms-palette.py)
export async function loadElevatorSprite() {
  if (cabImg) return cabImg;
  const img = await loadImage('assets/sprites/elevator/elevator.png');
  cabImg = img ? keyOutPink(img, 'elevator') : null;
  const im2 = await loadImage('assets/sprites/elevator/elevator_rooms.png');
  cabNew = im2 ? keyOutPink(im2, 'elevator') : null;
  return cabImg;
}

// Arriving in a room. Returns the y the player should stand at (an elevator room puts you on the walkway level you came in at).
export function elevatorEnter(world, room, x, y) {
  world.elev = null;
  const found = isElevatorId(room.id) && !world.editor ? shaftOf(room.id) : null;
  if (!found) return y;
  const { shaft, index, off } = found;
  const carry = world.elevCarry; // set when the elevator rode through the edge of the screen above / below
  world.elevCarry = null;
  const E = { shaft, index, off, gy: 0, phase: 'walk', dir: 0, target: 0 };
  if (carry && carry.id === room.id) {
    Object.assign(E, { gy: carry.gy, phase: carry.phase, dir: carry.dir, target: carry.target, stop: carry.stop });
    world.elev = E;
    return Math.round(E.gy - off);
  }
  // the elevator starts level with you: the nearest stop of this screen
  const here = shaft.stops.map((g, i) => [i, Math.abs(g - off - y)]).filter(([i]) => shaft.stops[i] >= off && shaft.stops[i] < off + SCREEN_H + 24);
  here.sort((a, b) => a[1] - b[1]);
  const i = here.length ? here[0][0] : 0;
  E.gy = shaft.stops[i];
  E.stop = i;
  world.player.facing = 'left'; // you walk in from the right
  world.elev = E;
  return Math.round(E.gy - off);
}

// the arrow keys that count right now (the player never walks up / down here: only the elevator does)
export function elevatorHeld(world, held) {
  const E = world.elev;
  if (!E) return held;
  return held.filter((d) => d === 'left' || d === 'right');
}

// every tick, before the player moves
export function elevatorTick(world, KEYS) {
  const E = world.elev;
  if (!E || world.busy) return;
  const p = world.player;
  const inp = world.input;
  const stops = E.shaft.stops;
  const lo = ELEVATOR.cabX + ELEVATOR.edge;
  const hi = ELEVATOR.cabX + ELEVATOR.cabW - ELEVATOR.edge;
  if (E.phase === 'walk') {
    const up = inp.pressed(KEYS.up), down = inp.pressed(KEYS.down);
    if (up || down) {
      if (p.x > ELEVATOR.boardX) world.ui.say('STEP FULLY ONTO ELEVATOR', 'error', 1200, 'warn'); // only part way on
      else {
        const next = E.stop + (up ? -1 : 1);
        if (next >= 0 && next < stops.length) { E.target = next; E.dir = up ? -1 : 1; E.phase = 'move'; }
      }
    }
    if (E.phase === 'walk') {
      if (p.x < ELEVATOR.cabX + ELEVATOR.cabW && p.x < lo) p.x = lo; // on the elevator: not off its left edge
      return;
    }
  }
  // moving: 0.5 px per tick to the next stop; through the top / bottom of the screen = a room change
  p.x = Math.max(lo, Math.min(hi, p.x)); // (you may walk about on it, but not off it while it moves)
  E.gy += E.dir * ELEVATOR.speed;
  const arrived = E.dir < 0 ? E.gy <= stops[E.target] : E.gy >= stops[E.target];
  if (arrived) { E.gy = stops[E.target]; E.stop = E.target; E.phase = 'walk'; E.dir = 0; }
  const local = E.gy - E.off;
  p.setPos(p.x, Math.round(local));
  if (E.phase !== 'move') return;
  const screens = E.shaft.screens;
  const half = ELEVATOR.cabH / 2 - ELEVATOR.standUp; // the middle of the elevator is 16 px above your feet
  let to = null;
  if (E.dir > 0 && local >= SCREEN_H + half && E.index < screens.length - 1) to = screens[E.index + 1];
  else if (E.dir < 0 && local <= half && E.index > 0) to = screens[E.index - 1];
  if (to) {
    const nextOff = screens.indexOf(to) * SCREEN_H;
    world.elevCarry = { id: to, gy: E.gy, phase: 'move', dir: E.dir, target: E.target, stop: E.stop };
    world.enterRoom(to, p.x, Math.max(0, Math.min(SCREEN_H - 1, Math.round(E.gy - nextOff))), { elev: true });
  }
}

export function drawElevator(ctx, world) {
  const E = world.elev;
  if (!E || !cabImg) return;
  const y = Math.round(E.gy - E.off) + ELEVATOR.standUp - ELEVATOR.cabH - ELEVATOR.drawUp; // drawn a little higher than where it works
  ctx.drawImage(world.version && world.version.rooms === 'new' && cabNew ? cabNew : cabImg, ELEVATOR.cabX, y);
}
