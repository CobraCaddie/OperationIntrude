// ---------------------------------------------------------------------------
// Truck rooms (ids t1 - t30). All start with the same picture (assets/maps/truck.png, or room_t<n>.png for one of
// their own), but each has its own guards, items and exits. The room editor (R) can give a truck two events:
//   MOVING   a text window (like a guard's text script), then the whole room shakes 2 px up / 2 px down every
//            8 ticks for 5 seconds while you shake 4 px the same way one tick later and cannot move; then everything is back.
//   CAPTURE  a CUTSCENE (measured from a clip): as you arrive you walk left by yourself to x 134; 2 ticks later a guard appears at x 198 (y 108) and walks left 8 px; after 8 ticks he says the
//            first window (DON'T MOVE.); when it closes he walks 20 px more, 8 ticks later says the second (YOU'RE UNDER ARREST!); 14 ticks after it closes the screen fades out in 3 steps of
//            16 ticks and you are warped (30 tick black screen) to the room / spot set in the editor. (The clip's look-around and look-north of the guard is left out.)
// Data: room.meta.truck = { move: { on, ticks }, capture: { on, ticks, room, x, y } }; the TEXT is the same in every truck room (TRUCK_TEXT)
// ---------------------------------------------------------------------------
import { Enemy } from './enemy.js?v=mx5gra86';
import { startText } from './textbox.js?v=mx5gra86';

export const TRUCK = {
  count: 30,
  shakeTicks: 300, // 5 seconds
  halfPeriod: 8, // the shake flips every 8 ticks
  truckPx: 2,
  playerPx: 4, // you move the same way, one tick after the truck
  captureWalk: 20, // pixels you walk LEFT of where you came in before the guard comes
  guardX: 198, // he always appears here (feet) ...
  guardY: 108,
  guardGap: 18, // ... and always walks left until he is this far from you (right of you)
  guardSpeed: 0.5, // pixels per tick: the guards' walking speed, not the run
  captureSteps: 12, // (old capture, not used any more)
  // ---- the capture cutscene (clip Untitled_541, 60 fps = ticks) ----
  cutX: 134, // you walk left (1 px a tick) until your feet are here
  cutAppear: 2, // ticks after you stop until the guard appears
  guardStop1: 190, // he walks left (0.5 px a tick) to here, ...
  guardStop2: 170, // ... says the first window, walks on to here, ...
  textDelay: 8, // ... and 8 ticks after he stops the window opens
  textTicks: 264, // how long a window stays once all its letters are there (the most; a button press ends it sooner)
  holdTicks: 14, // after the second window closes, before the fade
  fadeStepTicks: 16, // the fade out: 3 steps of 16 ticks (each step takes this much off every colour channel) and then black
  fadeSub: [70, 140, 200],
};
export const isTruckId = (id) => typeof id === 'string' && /^t\d+$/.test(id);

// The text of ALL truck rooms (edit it in the text editor, K; saved in data/text/truck.json):
//   move     the MOVING event (rooms with Moving ticked)
//   capture1 the guard's first window, when he appears behind you
//   capture2 his second window, after he has walked a couple of steps up to you
export const TRUCK_TEXT_DEFAULT = {
  move: ['UH - OH!', 'THE TRUCK HAVE', 'STARTED TO MOVE!'],
  capture1: ["DON'T MOVE.", '', ''],
  capture2: ["YOU'RE UNDER ARREST!", '', ''],
};
export const TRUCK_TEXT = JSON.parse(JSON.stringify(TRUCK_TEXT_DEFAULT));
export function setTruckText(obj) {
  const t = obj && typeof obj === 'object' && obj.truck && typeof obj.truck === 'object' ? obj.truck : {};
  for (const k of Object.keys(TRUCK_TEXT_DEFAULT)) TRUCK_TEXT[k] = Array.isArray(t[k]) ? rows3(t[k]) : TRUCK_TEXT_DEFAULT[k].slice();
}
export const truckTextData = () => ({ truck: { move: rows3(TRUCK_TEXT.move), capture1: rows3(TRUCK_TEXT.capture1), capture2: rows3(TRUCK_TEXT.capture2) } });

const rows3 = (l) => { const a = Array.isArray(l) ? l.slice(0, 3).map((s) => String(s).slice(0, 20)) : []; while (a.length < 3) a.push(''); return a; };

export function normTruck(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const m = r.move || {};
  const c = r.capture || {};
  return {
    move: { on: Boolean(m.on), lines: rows3(m.lines), ticks: Number.isInteger(m.ticks) ? m.ticks : 120 },
    capture: {
      on: Boolean(c.on), lines: rows3(c.lines), ticks: Number.isInteger(c.ticks) ? c.ticks : 120,
      room: c.room === undefined ? null : c.room, x: Number.isInteger(c.x) ? c.x : 128, y: Number.isInteger(c.y) ? c.y : 120,
    },
  };
}

// walls around the truck floor until you draw your own collision for the room (16 x 12 tiles)
export function truckDefaultCollision() {
  const solid = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 16; x++) row += x >= 3 && x <= 12 && y >= 4 && y <= 8 ? '0' : '1';
    solid.push(row);
  }
  return { solid, warps: [] };
}

// called when you arrive in a room
export function truckEnter(world, room) {
  world.truck = null;
  if (!isTruckId(room.id) || world.editor) return;
  const t = room.meta.truck;
  world.truck = { phase: t.move.on ? 'intro' : 'arm', t: 0, guard: null, entry: null };
}

// the shake right now: { dy, pdy } = how far the room / the player are drawn moved (pixels), or null
export function truckShake(world) {
  const T = world.truck;
  if (!T || T.phase !== 'shake') return null;
  const dir = (t) => (Math.floor(t / TRUCK.halfPeriod) % 2 === 0 ? -1 : 1);
  return { dy: dir(T.t) * TRUCK.truckPx, pdy: dir(Math.max(0, T.t - 1)) * TRUCK.playerPx }; // you follow the truck one tick later
}

// each tick (after the room-change black screen); true = the world stands still this tick
export function truckTick(world) {
  const T = world.truck;
  if (!T) return false;
  const meta = world.room.meta.truck;
  const p = world.player;
  if (p.invuln > 0) p.invuln--; // the world stands still, but a hit flash (pink) must not freeze on the player
  switch (T.phase) {
    case 'intro':
      T.phase = 'movetext';
      startText(world, { textFinished: () => { T.phase = 'shake'; T.t = 0; } }, { lines: TRUCK_TEXT.move, ticks: meta.move.ticks });
      return true;
    case 'movetext':
      return true;
    case 'shake':
      if (++T.t >= TRUCK.shakeTicks) T.phase = 'arm';
      return true;
    case 'arm':
      T.entry = { x: p.x, y: p.y };
      // the capture happens only once per truck (remembered in the save), and not at all once YOU have collected the bag (in co-op every player has his own capture and his own bag)
      T.phase = meta.capture.on && !(world.flags.truckCaptured || {})[world.room.id] && !world.flags.bagTaken && !world.items.includes('bag') ? 'cutwalk' : 'done';
      return false;
    case 'cutwalk': { // you walk left by yourself
      const x0 = p.x;
      if (p.x > TRUCK.cutX) p.move(world, -1, 0);
      if (p.x < TRUCK.cutX && x0 > TRUCK.cutX) p.x = TRUCK.cutX; // (never past the spot)
      if (p.x > TRUCK.cutX && p.x < x0) { p.facing = 'left'; p.walking = true; p.anim++; return true; }
      p.facing = 'left'; p.walking = false; p.anim = 0;
      T.phase = 'cutappear'; T.t = 0;
      return true;
    }
    case 'cutappear':
      if (++T.t >= TRUCK.cutAppear) spawnGuard(world, T);
      return true;
    case 'guardin':
    case 'guardstep': {
      const g = T.guard;
      const wantX = T.phase === 'guardin' ? TRUCK.guardStop1 : TRUCK.guardStop2;
      g.moving = true;
      g.running = false;
      g.anim++;
      g.x = Math.max(wantX, g.x - TRUCK.guardSpeed); // only ever to the left
      if (g.x <= wantX) {
        g.x = wantX; g.moving = false; g.anim = 0;
        T.phase = T.phase === 'guardin' ? 'pause1' : 'pause2';
        T.t = 0;
      }
      return true;
    }
    case 'pause1':
      if (++T.t >= TRUCK.textDelay) {
        T.phase = 'captext1';
        startText(world, { dpadClear: true, textFinished: () => { T.phase = 'guardstep'; } }, { lines: TRUCK_TEXT.capture1, ticks: TRUCK.textTicks });
      }
      return true;
    case 'pause2':
      if (++T.t >= TRUCK.textDelay) {
        T.phase = 'captext';
        startText(world, { dpadClear: true, textFinished: () => { T.phase = 'hold'; T.t = 0; } }, { lines: TRUCK_TEXT.capture2, ticks: TRUCK.textTicks });
      }
      return true;
    case 'hold':
      if (++T.t >= TRUCK.holdTicks) { T.phase = 'fade'; T.t = 0; T.fadeStep = 1; }
      return true;
    case 'fade':
      T.t++;
      T.fadeStep = Math.min(3, Math.floor(T.t / TRUCK.fadeStepTicks) + 1);
      if (T.t >= TRUCK.fadeStepTicks * 3) { T.fadeStep = 4; capture(world, T); }
      return true;
    case 'captext1':
    case 'captext':
    case 'warp':
      return true;
    default:
      return false;
  }
}

// the fade out of the cutscene: every colour channel loses TRUCK.fadeSub[step - 1] (step 4 = all black); the HUD stays
export function truckFadeDraw(ctx, world, x0, w, h) {
  const T = world.truck;
  if (!T || !T.fadeStep) return;
  if (T.fadeStep >= 4) { ctx.fillStyle = '#000'; ctx.fillRect(x0, 0, w, h); return; }
  const sub = TRUCK.fadeSub[T.fadeStep - 1];
  const img = ctx.getImageData(x0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.max(0, d[i] - sub);
    d[i + 1] = Math.max(0, d[i + 1] - sub);
    d[i + 2] = Math.max(0, d[i + 2] - sub);
  }
  ctx.putImageData(img, x0, 0);
}

function spawnGuard(world, T) {
  const g = new Enemy({ type: 'guard', x: TRUCK.guardX, y: TRUCK.guardY, facing: 'left' });
  g.facing = 'left';
  g.x = TRUCK.guardX; g.y = TRUCK.guardY;
  T.guard = g;
  T.phase = 'guardin';
}

async function capture(world, T) {
  const c = world.room.meta.truck.capture;
  world.flags.truckCaptured = { ...(world.flags.truckCaptured || {}), [world.room.id]: 1 }; // never again in this truck
  // the capture takes your items, only yours (a partner keeps his). Safeguard, checked once here at the end of the event: if the bag was collected meanwhile (co-op: a partner grabbed it while you were being captured)
  // nothing is taken, so the items can never be lost for good. (If the bag message arrives later, bagCollected() gives the stash back.)
  if (!world.flags.bagTaken) world.loseItems();
  T.phase = 'warp';
  if (c.room === null || c.room === undefined) { T.phase = 'done'; return; }
  world.enterRoom(c.room, c.x, c.y); // 30 ticks of black screen
}
