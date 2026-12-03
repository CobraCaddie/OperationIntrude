// MAP SKINS (OPTIONS -> GRAPHICS -> MAP SKIN): DEFAULT or SNOW.
// SNOW swaps the pictures of rooms 1-10 for assets/maps/snow/room_<n>.png (made by tools/make-snow-skin.py) and drops a light snowfall over them.
// The snowfall: 72 flakes, all the same 2 x 2 squares, each with its own speed (2, 4 or 6 px per 4 ticks), its own sideways sway, and about a third
// drift left. The motion repeats every 96 steps (96 x 4 ticks). Flakes are white over dark places and light blue over bright snow.
import { EXTRA } from './treeanim.js?v=mx86i6h2';
import { SW, updateWeather, fallSpeed } from './snowweather.js?v=mx86i6h2';
export const MAP_SKINS = ['default', 'snow', 'fall', 'spring'];
// the MAP SKIN menu choices in their order, and the names shown (the internal values 'default' / 'snow' stay; they are SUMMER / WINTER to the player)
export const SKIN_CHOICES = ['default', 'snow', 'fall', 'spring', 'seasonal'];
export const SKIN_LABEL = { default: 'SUMMER', snow: 'WINTER', fall: 'FALL', spring: 'SPRING', seasonal: 'SEASONAL' };
// SEASONAL: the skin of the computer's date (only the month is read, nothing leaves the computer): Dec-Feb winter, Mar-May the rainy spring, Sep-Nov fall, the rest summer
export function seasonSkin(date = new Date()) {
  const m = date.getMonth(); // 0 = January
  return m === 11 || m <= 1 ? 'snow' : m >= 2 && m <= 4 ? 'spring' : m >= 8 && m <= 10 ? 'fall' : 'default';
}
// the skin actually used for a menu choice
export const effectiveSkin = (choice) => (choice === 'seasonal' ? seasonSkin() : choice);
// SPRING (src/spring.js): the rain, lightning, puddles and ponchos are in the outdoor jungle rooms 1-10 and 63-70 (the desert 71-76 and the rooftops have none yet)
export const isSpringWeatherRoom = (id) => /^\d+$/.test(String(id)) && ((Number(id) >= 1 && Number(id) <= 10) || (Number(id) >= 63 && Number(id) <= 70));
export const SNOW_ROOMS = 10; // rooms 1 - 10 have a snow picture ...
export const SNOW_ROOMS_2 = [63, 76]; // ... and so do the outdoor rooms 63 - 76 (sections 7 and 8; 71 - 76 hold the desert, whose snow floor is blue ice)
export const isSnowRoomId = (id) => /^\d+$/.test(String(id)) && ((Number(id) >= 1 && Number(id) <= SNOW_ROOMS) || (Number(id) >= SNOW_ROOMS_2[0] && Number(id) <= SNOW_ROOMS_2[1]));

// ... and the INDOOR rooms (the green-floor rooms 11 - 48 and 77 - 91, the blue / orange rooftop rooms 49 - 53, 55, 56, 58 - 62) have a dark blue WINTER picture
// (tools/make-winter-interior.py): no snowfall indoors, and the guards wear their normal clothes with the pants in the colour of the shirt.
const WINTER_RANGES = [[11, 48], [77, 120], [126, 127], [129, 135]]; // the indoor rooms: dark blue picture, no snowfall, normal guards with shirt-coloured pants
const ROOFTOP_RANGES = [[49, 53], [55, 56], [58, 62], [121, 125]]; // the rooftops: dark blue / dark orange picture AND the snowfall and snow guards of the outdoor rooms
export const isWinterIndoorId = (id) => /^\d+$/.test(String(id)) && WINTER_RANGES.some(([a, b]) => Number(id) >= a && Number(id) <= b);
export const isRooftopId = (id) => /^\d+$/.test(String(id)) && ROOFTOP_RANGES.some(([a, b]) => Number(id) >= a && Number(id) <= b);
export const hasFallPicture = (id) => isSnowRoomId(id) || isWinterIndoorId(id); // FALL skin: the outdoor jungle rooms (1-10, 63-76: red / yellow / brown trees) and the indoor rooms (dark red floor tiles); everything else keeps the default picture
export const hasSkinPicture = (id) => isSnowRoomId(id) || isWinterIndoorId(id) || isRooftopId(id);
export const skinNameOf = (id) => (isSnowRoomId(id) || isRooftopId(id) ? 'snow' : isWinterIndoorId(id) ? 'winter' : 'default');

export const SNOW = { flakes: 72, steps: 96, ticksPerStep: 4, white: '#fcfcfc', blue: '#5896ec' };

// the same flakes every time (a small seeded random generator)
function makeFlakes(w, h) {
  let s = 11;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const list = [];
  for (let i = 0; i < SNOW.flakes; i++) {
    const k = pick([1, 1, 2, 2, 2, 3]); // 2, 4 or 6 px per step
    list.push({ x: Math.floor(rnd() * w), y: Math.floor(rnd() * h), k, wind: k === 3 || (k === 2 && rnd() < 0.4) ? -w : 0, amp: pick([1, 2, 3]), cyc: pick([1, 2, 3, 4]), ph: rnd() * Math.PI * 2 });
  }
  return list;
}
let flakes = null;

// is the picture bright (snow) around x, y? (cached per room picture)
export function brightMap(room) {
  if (room.snowBright) return room.snowBright;
  const w = room.bg.width, h = room.bg.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(room.bg, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] > 500 ? 1 : 0;
  room.snowBright = { w, h, m };
  return room.snowBright;
}

export function drawSnow(ctx, world) {
  const room = world.room;
  if (!room || room.skin !== 'snow' || !room.bg) return;
  if (!world.editor && !(world.fixes && world.fixes.snowfx === 'off')) { updateWeather(world.tickN); drawWeatherFlakes(ctx, world.tickN, room); return; } // SNOW WIND on: the changing weather
  drawFlakes(ctx, world.tickN, room, 0);
}

// ---- the changing snowfall (src/snowweather.js): up to 130 flakes; the AMOUNT decides how many of them are there (each has its own limit, so they come and go one by one and fade),
// the amount also sets how fast they fall, and the wind direction pushes them sideways (they all lean the same way as the trees and the blown snow)
const MAXF = 130;
let wf = null;
function makeWeatherFlakes(w, h) {
  let s = 29;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const order = Array.from({ length: MAXF }, (_, i) => i).sort(() => rnd() - 0.5);
  return { tick: -1, step: 0, f: order.map((o) => ({ x: rnd() * w, y: rnd() * h, k: [1, 1, 2, 2, 2, 3][Math.floor(rnd() * 6)], th: (o + 0.5) / MAXF, amp: 1 + Math.floor(rnd() * 3), cyc: 1 + Math.floor(rnd() * 4), ph: rnd() * Math.PI * 2 })) };
}
function drawWeatherFlakes(ctx, tick, room) {
  const w = room.bg.width, h = room.bg.height;
  if (!wf) wf = makeWeatherFlakes(w, h);
  const n = wf.tick < 0 || tick < wf.tick ? 0 : Math.min(8, Math.floor((tick - wf.tick) / SNOW.ticksPerStep));
  if (wf.tick < 0 || tick < wf.tick) wf.tick = tick; else wf.tick += n * SNOW.ticksPerStep;
  const sp = fallSpeed(), lean = SW.dir * (0.5 + 0.8 * SW.amount);
  for (let s = 0; s < n; s++) {
    wf.step++;
    for (const f of wf.f) { f.y += 2 * f.k * sp; f.x += lean * (1.1 + 0.9 * f.k); if (f.y >= h) { f.y -= h; } f.x = ((f.x % w) + w) % w; }
  }
  const b = brightMap(room), save = ctx.globalAlpha;
  for (const f of wf.f) {
    const a = Math.min(1, Math.max(0, (SW.amount - f.th) * 7));
    if (a <= 0) continue;
    const y = Math.floor(f.y), x = ((Math.round(f.x + f.amp * Math.sin((2 * Math.PI * f.cyc * wf.step) / SNOW.steps + f.ph)) % w) + w) % w;
    let c = 0, m = 0;
    for (let j = y - 2; j < y + 4; j++) for (let i = x - 2; i < x + 4; i++) if (i >= 0 && i < w && j >= 0 && j < h) { c++; m += b.m[j * w + i]; }
    ctx.globalAlpha = a;
    ctx.fillStyle = m / Math.max(c, 1) > 0.4 ? SNOW.blue : SNOW.white;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = save;
}

// the falling snow for any picture holder { bg } (a room, or the intro scene); ox = where the picture's left edge is
export function drawFlakes(ctx, tick, room, ox = 0) {
  const w = room.bg.width, h = room.bg.height;
  if (!flakes) flakes = makeFlakes(w, h);
  const t = Math.floor(tick / SNOW.ticksPerStep) % SNOW.steps;
  const b = brightMap(room);
  for (const f of flakes) {
    const y = (f.y + 2 * f.k * t) % h;
    let x = f.x + Math.round((f.wind * t) / SNOW.steps) + Math.round(f.amp * Math.sin((2 * Math.PI * f.cyc * t) / SNOW.steps + f.ph));
    x = ((x % w) + w) % w;
    let n = 0, c = 0;
    for (let j = y - 2; j < y + 4; j++) for (let i = x - 2; i < x + 4; i++) if (i >= 0 && i < w && j >= 0 && j < h) { c++; n += b.m[j * w + i]; }
    ctx.fillStyle = n / Math.max(c, 1) > 0.4 ? SNOW.blue : SNOW.white;
    ctx.fillRect(ox + x, y, 2, 2);
  }
}

// ---- snow outfits for the guards and the dogs (only in the snow rooms (1-10, 63-76) while MAP SKIN is SNOW)
// which sprite set an enemy is drawn from: the normal one, or its snow one
export function spriteSet(world, e) {
  const key = e.type.sprite;
  if (world.mapSkin === 'fall' && key === 'guard') return 'guard_fall'; // FALL: the guards wear long sleeves (every room)
  if (world.mapSkin === 'spring' && key === 'guard' && world.room && isSpringWeatherRoom(world.room.id)) return 'guard_spring'; // SPRING: dark green trousers under the rain poncho (outdoor rooms; the poncho itself is drawn by src/spring.js)
  if (world.mapSkin !== 'snow' || !world.room) return key;
  if (isWinterIndoorId(world.room.id)) return key === 'guard' ? 'guard_winter' : key; // indoors: the same guards, the pants in the colour of the shirt (the dogs stay as they are)
  if (!isSnowRoomId(world.room.id) && !isRooftopId(world.room.id)) return key; // (the rooftops wear the snow suits too)
  if (key === 'guard') return 'guard_snow';
  if (key === 'dog') return 'dog_snow_scarf'; // the dogs wear a festive scarf
  return key;
}
