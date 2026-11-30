// SNOW WEATHER (the snow skin with EXTRA ANIM and SNOW WIND on): one shared weather for the snowfall, the swaying trees, the gusts and the bits of snow blown off the trees.
//   dir   -1 .. 1   which way the wind blows (negative = to the left, positive = to the right) and how hard. It changes only now and then, and only the natural way:
//                   it eases round (a steady wind slowly dies down, goes quiet for a moment, then comes up again from the other side) or just gets stronger / weaker.
//   amount 0 .. 1   how much it snows. Light and heavy spells follow each other, and every now and then it nearly or completely stops for a short while.
//   cover  0 .. 1   how much snow lies on the ground (0.5 = the room as drawn). Heavy snowfall VERY slowly adds to it, a light one lets it evaporate a little.
// Everything is driven by the game's tick counter and only moves forward (a long break just catches up in big steps).
export const SW = { dir: 0.45, amount: 0.5, cover: 0.5, lull: false };

const rnd = (a, b) => a + (b - a) * Math.random();
// SNOW CHANGES FAST (options): everything below changes this many times faster (the timers shrink, the ground gains / loses snow quicker)
let PACE = 1;
const pickPace = () => 1; // (the SNOW CHANGES speed option was removed: always normal)
let last = -1;
let dirTarget = SW.dir, dirNext = 0, dirStage = 0; // dirStage 1 = the wind is dying down on the way to the other side
let amtTarget = 0.5, amtNext = 0, lastKind = 'normal';

function newDirection(t) {
  const strong = Math.abs(SW.dir) > 0.55;
  const r = Math.random();
  if (r < 0.5) { dirTarget = Math.sign(SW.dir || 1) * rnd(0.25, 0.8); dirNext = t + rnd(5400, 14400) / PACE; dirStage = 0; } // the same way, harder or softer
  else if (r < 0.62) { dirTarget = Math.sign(SW.dir || 1) * rnd(0.05, 0.15); dirNext = t + rnd(1500, 3000) / PACE; dirStage = 0; } // a nearly still spell
  else { dirTarget = Math.sign(SW.dir || 1) * 0.04; dirNext = t + (strong ? 1500 : 700) / PACE; dirStage = 1; } // dies down first, then turns round (never flips from a strong wind in one go)
}
function newAmount(t) {
  const r = Math.random();
  let kind = r < 0.3 ? 'light' : r < 0.65 ? 'normal' : r < 0.85 ? 'heavy' : 'lull';
  if (kind === 'lull' && lastKind === 'lull') kind = 'light';
  lastKind = kind;
  if (kind === 'light') { amtTarget = rnd(0.15, 0.32); amtNext = t + rnd(1800, 4200) / PACE; }
  else if (kind === 'normal') { amtTarget = rnd(0.4, 0.62); amtNext = t + rnd(2400, 6000) / PACE; }
  else if (kind === 'heavy') { amtTarget = rnd(0.78, 1.0); amtNext = t + rnd(1800, 4800) / PACE; }
  else { amtTarget = 0; amtNext = t + rnd(700, 2100) / PACE; } // it (almost) stops for 12 - 35 seconds
}

// Every new game (the tick counter starts again) opens with a DIFFERENT weather: the wind blows either way and hard or soft, it snows lightly, normally,
// heavily or hardly at all, and the ground holds a bit more or less snow, so a second playthrough does not open on the same sky.
function randomStart(tick) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const wind = Math.random() < 0.18 ? rnd(0.04, 0.14) : rnd(0.3, 0.8);
  SW.dir = dirTarget = side * wind; dirStage = 0;
  const r = Math.random();
  const [lo, hi, kind] = r < 0.2 ? [0.03, 0.12, 'lull'] : r < 0.45 ? [0.15, 0.32, 'light'] : r < 0.75 ? [0.4, 0.62, 'normal'] : [0.8, 1.0, 'heavy'];
  SW.amount = amtTarget = rnd(lo, hi); lastKind = kind;
  SW.cover = rnd(0.35, 0.65);
  dirNext = tick + rnd(3600, 9000) / PACE; amtNext = tick + rnd(1800, 3600) / PACE;
}
export function updateWeather(tick) {
  PACE = pickPace();
  if (last < 0 || tick < last) { last = tick; randomStart(tick); return; }
  let steps = 0;
  while (last < tick && steps++ < 40) {
    const dt = Math.min(30, tick - last); last += dt;
    if (last >= dirNext) {
      if (dirStage === 1) { dirTarget = -Math.sign(SW.dir || 1) * rnd(0.2, 0.7); dirNext = last + rnd(5400, 12000) / PACE / PACE; dirStage = 0; }
      else newDirection(last);
    }
    if (last >= amtNext) newAmount(last);
    SW.dir += (dirTarget - SW.dir) * Math.min(1, dt * PACE / 700);
    SW.amount += (amtTarget - SW.amount) * Math.min(1, dt * PACE / 420);
    SW.lull = SW.amount < 0.06;
    // the ground: heavy snowfall adds to it, light snowfall lets it evaporate (a full swing takes about 20 - 30 minutes)
    SW.cover = Math.min(1, Math.max(0, SW.cover + (SW.amount - 0.5) * 0.00003 * PACE * dt));
  }
}
// how fast the snow falls (1 = the old fixed snowfall)
export const fallSpeed = () => 0.55 + 0.7 * SW.amount;
