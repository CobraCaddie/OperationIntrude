// WET FEET (part of the water effects, WATER MOTION must not be OFF): when you step out of the water you drip for a little while, the drops stain the floor
// for a short time, and for a while you track wet footprints, the way you track sand in the desert. Drawn over the finished room picture (never over water).
import { waterKindAt, waterKindOfCell, isWaterRoom } from './water.js?v=mx5gra86';

const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// the examples (A-E): dripT = how long (ticks) you drip, dripEvery = ticks between drops, stainLife, prints = how long you leave wet footprints (0 = none), printLife
export const WET_VARIANTS = {
  A: { dripT: 90, dripEvery: 5, stainLife: 150, prints: 0, printLife: 0, splash: false },
  B: { dripT: 0, dripEvery: 9, stainLife: 0, prints: 150, printLife: 60, splash: false },
  C: { dripT: 50, dripEvery: 8, stainLife: 80, prints: 100, printLife: 50, splash: false },
  D: { dripT: 70, dripEvery: 4, stainLife: 110, prints: 110, printLife: 55, splash: true },
  E: { dripT: 170, dripEvery: 6, stainLife: 220, prints: 170, printLife: 70, splash: false, shrink: true },
};
export const WET = { variant: 'D' };

export function drawWetFeet(ctx, world, room, key = 'wetFeet', variant = null) {
  if ((world.fixes && world.fixes.motion === 'off') || world.editor || !isWaterRoom(room) || !room.bg) return;
  const V = WET_VARIANTS[variant || WET.variant] || WET_VARIANTS.C;
  let st = room[key]; if (!st) st = room[key] = { kind: 0, start: -999, lastTick: -99, nextDrip: 0, lastStep: -99, foot: 0, drops: [], stains: [], prints: [], fx: [] };
  const tick = world.tickN, p = world.player;
  if (tick - st.lastTick > 8 || tick < st.lastTick) { st.drops = []; st.stains = []; st.prints = []; st.fx = []; st.start = -999; st.kind = p && room === world.room ? waterKindAt(world, p) : 0; }
  st.lastTick = tick;
  const dry = (x, y) => !waterKindOfCell(room, x >> 3, y >> 3);
  if (p && !p.dead && room === world.room) {
    const k = waterKindAt(world, p);
    if (st.kind > 0 && k === 0) { st.start = tick; st.nextDrip = tick; } // just stepped out
    st.kind = k;
    const age = tick - st.start, fx = Math.round(p.x), fy = Math.round(p.y);
    if (k === 0 && age >= 0 && age < V.dripT && tick >= st.nextDrip) { // a drop falls off your body
      const rate = V.shrink ? 1 + age / V.dripT * 1.4 : 1; st.nextDrip = tick + Math.round(V.dripEvery * rate * (0.7 + Math.random() * 0.6));
      const sx = fx + Math.round((Math.random() - 0.5) * 8), top = 8 + Math.round(Math.random() * 12);
      st.drops.push({ t: tick, x: sx, y0: fy - top, y1: fy + 1 - Math.round(Math.random() * 2), big: Math.random() < 0.4 });
    }
    if (k === 0 && V.prints && age >= 0 && age < V.prints && p.walking && tick - st.lastStep >= 8) { // wet footprints
      st.lastStep = tick; st.foot ^= 1; const [dx, dy] = DIRV[p.facing] || [0, 1];
      st.prints.push({ t: tick, x: dx ? fx - 1 - 3 * dx : fx - 1 + (st.foot ? 2 : -2), y: dx ? fy + (st.foot ? 2 : -1) : fy - 3 * dy, s: V.shrink ? 1 - age / V.prints * 0.6 : 1 });
    }
  }
  // the drops fall, land and stain the floor
  const G = 0.22;
  st.drops = st.drops.filter((d) => {
    const a = tick - d.t, fall = Math.sqrt((2 * (d.y1 - d.y0)) / G);
    if (a >= fall) {
      if (dry(d.x, d.y1)) { if (V.stainLife) st.stains.push({ t: tick, x: d.x, y: d.y1, w: d.big ? 3 : 2, seed: Math.floor(Math.random() * 999) }); if (V.splash) st.fx.push({ t: tick, x: d.x, y: d.y1 }); }
      return false;
    }
    return true;
  });
  st.stains = st.stains.filter((s) => tick - s.t < V.stainLife);
  st.prints = st.prints.filter((q) => tick - q.t < V.printLife);
  st.fx = st.fx.filter((f) => tick - f.t < 8);
  const dk = (x, y, a, c = '0,8,36') => { if (a <= 0 || !dry(Math.round(x), Math.round(y))) return; ctx.fillStyle = `rgba(${c},${a})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  ctx.save();
  for (const s of st.stains) { // a small dark wet patch that shrinks away and fades
    const f = 1 - (tick - s.t) / V.stainLife, w = Math.max(1, Math.round(s.w * (0.5 + 0.5 * f)));
    for (let i = 0; i < w; i++) { { const A = Math.min(1, f * 1.6); dk(s.x + i - (w >> 1), s.y, 0.8 * A); dk(s.x + i - (w >> 1), s.y + 1, 0.55 * A); dk(s.x + i - (w >> 1), s.y - 1, 0.3 * A, '110,180,250'); } }
    if (V.splash && f > 0.8) dk(s.x, s.y, 0.7, '150,210,255');
  }
  for (const q of st.prints) { // wet footprints: dark with a light rim, drying away
    const f = 1 - (tick - q.t) / V.printLife, h = q.s < 0.8 ? 2 : 3;
    for (let j = 0; j < h * 2; j++) dk(q.x + (j & 1), q.y - h + (j >> 1), 0.8 * Math.min(1, f * 1.5));
    dk(q.x, q.y - h - 1, 0.4 * f, '110,180,250'); // (a light rim on the far edge)
  }
  for (const d of st.drops) { // the falling drop: light blue, a streak when it is big
    const a = tick - d.t, y = d.y0 + 0.5 * G * a * a; ctx.fillStyle = '#c8ecff'; ctx.fillRect(d.x, Math.round(y), 1, d.big ? 2 : 1); ctx.fillStyle = 'rgba(90,170,250,.8)'; ctx.fillRect(d.x, Math.round(y) - 1, 1, 2);
  }
  for (const f of st.fx) { const a = tick - f.t; ctx.fillStyle = `rgba(200,236,255,${1 - a / 8})`; ctx.fillRect(f.x - 1 - (a >> 2), f.y - (a >> 1), 1, 1); ctx.fillRect(f.x + 1 + (a >> 2), f.y - (a >> 1), 1, 1); }
  ctx.restore();
}
