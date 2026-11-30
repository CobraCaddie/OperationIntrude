// SHOTGUN, the first boss (type 'shotgun' in config.js ENEMY_TYPES; room 118). His whole behaviour is here.
//   wait  - nobody to fight (you are dead / not in the room yet): he stands.
//   fire  - he stands facing front and fires a volley at you every shotInterval ticks. The aim is snapped to the nearest of
//           fireAngles (degrees: 0 = straight left on the screen, 90 = straight down in front of him, 180 = straight right).
//           After shotsBeforeRoll volleys (easy 4, the other difficulties 3: see DIFFICULTIES[x].guards.stats.shotgun) he rolls.
//   roll  - the tick after the last volley he rolls ONE STEP of rollDistance (32 px, 2 px per tick, the pictures of rollFrames) toward you.
//           His middle can only stand at rollMin, +32, +64 ... rollMax (80..208): at the end of the room he rolls the other way. If you
//           are straight in front of him (within CENTRE px sideways) he rolls toward the middle of the room. Then he stands and shoots again.
//           (All of it measured from your two videos.)
// His picture state is carried in the usual enemy fields so co-op needs nothing extra: moving = rolling, facing = 'left' / 'right'
// while rolling (otherwise 'down'), anim = ticks into the roll (it picks the rolling picture).
const CENTRE = 16; // px: "directly in front" (half a roll step)

function nearestAngle(list, a) {
  let best = list[0], bd = 1e9;
  for (const v of list) {
    const d = Math.abs(((a - v + 540) % 360) - 180); // the angle between them, 0..180
    if (d < bd - 1e-9) { bd = d; best = v; }
  }
  return best;
}

export function shotgunAim(e, p) {
  const T = e.type;
  const mx = e.x, my = e.y - 3; // (his gun, from the footage: just above his feet)
  const dx = p.x - mx, dy = (p.y - 8) - my; // (the middle of your body)
  const a = (Math.atan2(dy, -dx) * 180) / Math.PI; // 0 = left, 90 = down, 180 = right
  return nearestAngle(T.fireAngles, a);
}

export function shotgunReset(e) {
  e.sg = null;
  if (e.type.startX != null) e.x = e.type.startX; // (the harder difficulties start on the 4th spot of their own grid)
  e.facing = 'down';
  e.moving = false;
}

export function stepShotgun(e, world) {
  const T = e.type;
  const p = world.targetFor(e);
  if (!p || p.dead) { e.sg = null; e.moving = false; e.facing = 'down'; e.anim = 0; return; }
  if (T.smart) return stepSmart(e, world, p);
  if (!e.sg) e.sg = { mode: 'fire', t: T.firstShotDelay, shots: 0, dir: 0, tick: 0, left: 0 };
  const s = e.sg;
  if (s.mode === 'fire') {
    e.moving = false; e.facing = 'down'; e.anim = 0;
    if (--s.t > 0) return;
    e.volley(world, shotgunAim(e, p));
    s.shots++;
    if (s.shots >= T.shotsBeforeRoll) { // the roll starts the next tick: one step toward you, or the other way at the end of the room
      const dx = p.x - e.x;
      let dir;
      if (Math.abs(dx) > CENTRE) dir = dx > 0 ? 1 : -1;
      else dir = e.x > (T.rollMin + T.rollMax) / 2 ? -1 : e.x < (T.rollMin + T.rollMax) / 2 ? 1 : (Math.random() < 0.5 ? -1 : 1); // directly in front: toward the middle of the room
      if (e.x + dir * T.rollDistance > T.rollMax + 0.01 || e.x + dir * T.rollDistance < T.rollMin - 0.01) dir = -dir;
      s.dir = dir; s.mode = 'roll'; s.tick = 0; s.t = T.rollPause;
    } else s.t = T.shotInterval;
    return;
  }
  if (s.mode === 'roll') {
    if (s.t > 0) { s.t--; return; }
    const seq = T.rollFrames;
    e.moving = true; e.facing = s.dir > 0 ? 'right' : 'left';
    e.anim = Math.min(s.tick, seq.length - 1); // (the picture of this tick; drawShotgun reads it)
    e.x += s.dir * T.rollSpeed;
    s.tick++;
    if (s.tick >= seq.length) { e.x = Math.round(e.x); s.mode = 'fire'; s.t = T.firstShotDelay; s.shots = 0; e.moving = false; e.facing = 'down'; e.anim = 0; }
  }
}

// which picture to draw: 0 = standing 01, 1..3 = 02..04
export function shotgunPicture(e) {
  if (!e.moving) return 0;
  const seq = e.type.rollFrames;
  return seq[Math.min(Math.max(0, e.anim | 0), seq.length - 1)];
}

// his bullet: picture stage (0..2 = bullet1..3) from the distance it has flown, and its hit box
export function shotgunBulletStage(b, T) {
  const d = Math.hypot(b.x - b.sx, b.y - b.sy);
  let n = 0;
  for (let i = 0; i < T.bulletFrom.length; i++) if (d >= T.bulletFrom[i]) n = i;
  return n;
}
export function shotgunBulletBox(b, T) {
  const s = T.bulletSize[shotgunBulletStage(b, T)] / 2;
  return [b.x - s, b.y - s, b.x + s, b.y + s];
}

// ---- the harder difficulties (T.smart; measured from your footage of normal-and-up) ------------------------------------------
// He stands for standMin..standMax ticks. In that time he fires every shotInterval ticks, the first one firstShot[0]..[1] ticks in
// (so two or three volleys fit before he rolls, the third only when it still fits). He aims at you at ANY angle (not 7), and does
// not fire while the line from his gun to you runs into something (the boxes). Then he rolls ONE step toward you
// (rollStep px, 2 px per tick, curled the whole way); at the ends of the room the step is shorter (he stops at rollMin / rollMax).
// Directly in front of him (within rollCentre px sideways) he rolls toward the middle of the room.
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// the angle (degrees: 0 = left, 90 = down, 180 = right) from his gun to the middle of your body, not snapped
export function shotgunAimFree(e, p) {
  const m = e.type.muzzle[0] || [0, 0];
  const dx = p.x - (e.x + m[0]), dy = (p.y - 8) - (e.y + m[1]);
  return (Math.atan2(dy, -dx) * 180) / Math.PI;
}

// is the straight line from his gun to you free? (the same test your bullets use against solids)
function lineFree(e, world, p) {
  const col = world.room && world.room.collision;
  if (!col || !col.blocked) return true;
  const m = e.type.muzzle[0] || [0, 0];
  const x0 = e.x + m[0], y0 = e.y + m[1], x1 = p.x, y1 = p.y - 8;
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let d = 10; d < len; d += 3) {
    const x = x0 + ((x1 - x0) * d) / len, y = y0 + ((y1 - y0) * d) / len;
    if (col.blocked(x - 1, y - 1, x + 1, y + 1)) return false;
  }
  return true;
}

function startStand(e) {
  const T = e.type;
  e.sg = { mode: 'stand', t: 0, len: rnd(T.standMin, T.standMax), next: rnd(T.firstShot[0], T.firstShot[1]), shots: 0, dir: 0, tick: 0, left: 0, n: 0, dx: 0, to: e.x };
  e.moving = false; e.facing = 'down'; e.anim = 0;
}

function stepSmart(e, world, p) {
  const T = e.type;
  if (!e.sg) startStand(e);
  const s = e.sg;
  if (s.mode === 'stand') {
    e.moving = false; e.facing = 'down'; e.anim = 0;
    s.t++;
    if (s.t === s.next) {
      s.next += T.shotInterval;
      if (s.t < s.len && lineFree(e, world, p)) { e.volley(world, shotgunAimFree(e, p)); s.shots++; }
    }
    if (s.t < s.len) return;
    // roll one step toward you (or toward the middle when you are right in front of him)
    const mid = (T.rollMin + T.rollMax) / 2;
    const dx = p.x - e.x;
    let dir = Math.abs(dx) > T.rollCentre ? (dx > 0 ? 1 : -1) : e.x > mid ? -1 : 1;
    let to = Math.min(T.rollMax, Math.max(T.rollMin, e.x + dir * T.rollStep));
    if (Math.abs(to - e.x) < 1) { dir = -dir; to = Math.min(T.rollMax, Math.max(T.rollMin, e.x + dir * T.rollStep)); } // at the wall: the other way
    const dist = Math.abs(to - e.x);
    s.mode = 'roll'; s.dir = dir; s.to = to; s.tick = 0;
    s.n = Math.max(1, Math.round(dist / T.rollSpeed)); s.dx = (to - e.x) / s.n;
    return;
  }
  // roll
  const seq = T.rollFrames;
  e.moving = true; e.facing = s.dir > 0 ? 'right' : 'left';
  e.anim = Math.min(s.tick, seq.length - 1);
  e.x += s.dx;
  s.tick++;
  if (s.tick >= s.n) { e.x = s.to; startStand(e); }
}
