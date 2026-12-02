// EXTRA ANIM, desert rooms (73-76): drifting wind-ripples in the sand, small wind puffs that lift and drop dust, quickly fading footprints
// and a few grains flung up by his feet. Everything is drawn over the finished room picture, so it works for new and old art.
// With the snow MAP SKIN the desert rooms are snow: no wind (it is snowing), only the footprints and the flung bits, in the snow's blue palette.
// (The option DESERT EFFECTS in OPTIONS > GRAPHICS turns it off. The preview lab for it is tools/desertlab4.js.)
import { EXTRA } from './treeanim.js?v=mx5ek3io';

const TAU = Math.PI * 2, T = 720, FADE = 480, PRINT_LIFE = 45;
export const isDesertRoom = (room) => Boolean(room && room.bg && room.id >= 73 && room.id <= 76);

const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 144665) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; };
const sm = (t) => t * t * (3 - 2 * t);
function vn(x, y, z, px, pz, s) { // value noise, periodic in x and time
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = sm(x - x0), fy = sm(y - y0), fz = sm(z - z0);
  const H = (a, b, c) => hash(((a % px) + px) % px, b, ((c % pz) + pz) % pz, s); const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(H(x0, y0, z0), H(x0 + 1, y0, z0), fx), l(H(x0, y0 + 1, z0), H(x0 + 1, y0 + 1, z0), fx), fy), l(l(H(x0, y0, z0 + 1), H(x0 + 1, y0, z0 + 1), fx), l(H(x0, y0 + 1, z0 + 1), H(x0 + 1, y0 + 1, z0 + 1), fx), fy), fz);
}
// four wind puffs per 12 s loop: never more than two at once, a quiet gap with none; x0 < 0 starts off screen, and they blow off the right edge
const PUFFS = [
  { t0: 40, L: 340, x0: -26, y0: 70, spd: 0.86, n: 8, spread: 20, amp: 3, ph: 0.3 },
  { t0: 170, L: 230, x0: -30, y0: 122, spd: 1.05, n: 6, spread: 16, amp: 2, ph: 1.7 },
  { t0: 470, L: 190, x0: 70, y0: 98, spd: 0.78, n: 9, spread: 24, amp: 3.5, ph: 2.9 },
  { t0: 590, L: 110, x0: 150, y0: 42, spd: 1.1, n: 6, spread: 17, amp: 2.5, ph: 4.1 },
];
const pathX = (P, a) => P.x0 + P.spd * a + 5 * Math.sin(a / 45 + P.ph);
const pathY = (P, a) => P.y0 + P.amp * Math.sin(a / 60 + P.ph) + 0.5 * P.amp * Math.sin(a / 23 + P.ph * 2);
const env = (P, a) => Math.max(0, Math.min(1, a / 30) * Math.min(1, (P.L - a) / 45));
const curlCache = new Map();
function makeCurl(seed, wd) { // a tiny hooked crest: light top, darker underside, a drip on the left end
  const k = seed + ':' + wd; let r = curlCache.get(k); if (r) return r; const px = [];
  for (let i = 0; i < wd; i++) {
    const u = i / (wd - 1), top = -Math.round(1.6 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1)));
    px.push({ dx: i, dy: top, c: 0 }); px.push({ dx: i, dy: top + 1, c: u > 0.75 ? 0 : 1 }); if (i === 0) px.push({ dx: 0, dy: top + 2, c: 2 });
  }
  r = px.map((p, n) => ({ ...p, th: hash(seed, n, 1, 77) })); curlCache.set(k, r); return r;
}
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function build(room, key) {
  const snow = room.skin === 'snow';
  const w = room.bg.width, h = room.bg.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room.bg, 0, 0);
  const base = g.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const r = base[i * 4], b = base[i * 4 + 2]; mask[i] = snow ? ((b > r + 40 && b > 110) ? 1 : 0) : ((r > b + 18 && r > 60) ? 1 : 0); }
  let r = 0, gg = 0, b = 0, n = 0; const lum = [];
  for (let i = 0; i < w * h; i++) if (mask[i]) { lum.push([base[i * 4] + base[i * 4 + 1] + base[i * 4 + 2], i]); if (i % 7 === 0) { r += base[i * 4]; gg += base[i * 4 + 1]; b += base[i * 4 + 2]; n++; } }
  if (n < 50) return { bg: room.bg, snow, off: true };
  r /= n; gg /= n; b /= n;
  lum.sort((p, q) => q[0] - p[0]); const top = lum.slice(0, Math.max(8, Math.floor(lum.length * 0.01))); let lr = 0, lg = 0, lb = 0;
  for (const [, i] of top) { lr += base[i * 4]; lg += base[i * 4 + 1]; lb += base[i * 4 + 2]; }
  const f = 1.12 / top.length, light = [Math.min(255, lr * f), Math.min(255, lg * f), Math.min(255, lb * f)];
  const pal = [[Math.min(255, r * 1.6 + 55), Math.min(255, gg * 2.1 + 70), Math.min(255, b * 1.7 + 40)], [Math.min(255, r * 1.3 + 30), Math.min(255, gg * 1.55 + 35), Math.min(255, b * 1.25 + 15)], [r * 0.95, gg * 0.9, b * 0.85]];
  if (snow) { // winter palette: pale snow thrown up, darker blue dents for the footprints with a light rim; no wind at all
    pal[0] = [214, 232, 250]; pal[1] = [196, 218, 244]; pal[2] = [60, 92, 156];
    return { bg: room.bg, snow, w, h, base, mask, pal, light: [200, 222, 246], dk: [44, 70, 130], pdk: [22, 36, 92], oc: null, ocT: -999, puffs: [], prints: [], kicks: [], lastTick: -99, lastStep: -99, foot: 0, key };
  }
  const oc = document.createElement('canvas'); oc.width = w; oc.height = h; // the wind-ripple layer (rebuilt every 8 ticks)
  const puffs = PUFFS.map((P, pi) => {
    const slots = Array.from({ length: P.n }, (_, k) => ({ k, life: 34 + hash(pi, k, 0, 3) * 20, phase: hash(pi, k, 1, 3) * 40 })), dep = [];
    for (let a = 0; a < P.L; a += 3) { // where the puff lifts dust off the ground (dark bare grains) and where it drops it (pale grains)
      const lift = a < 0.35 * P.L, land = a > 0.55 * P.L; if (!lift && !land) continue; if (hash(pi, a, 5, 3) > (lift ? 0.45 : 0.6)) continue;
      const x = pathX(P, a) + (hash(pi, a, 6, 3) - 0.5) * 18, y = pathY(P, a) + 3 + hash(pi, a, 7, 3) * 5; if (x < 0 || x >= w) continue;
      dep.push({ x: Math.round(x), y: Math.round(y), t: (P.t0 + a) % T, land });
    }
    return { ...P, id: pi, slots, dep };
  });
  return { bg: room.bg, snow, w, h, base, mask, pal, light, dk: [pal[2][0] * 0.6, pal[2][1] * 0.58, pal[2][2] * 0.58], pdk: [pal[2][0] * 0.5, pal[2][1] * 0.48, pal[2][2] * 0.48], oc, ocT: -999, puffs, prints: [], kicks: [], lastTick: -99, lastStep: -99, foot: 0, key };
}

function ripples(st, t) { // the creeping wind ripples: fine, patchy light and dark lines (only the changed pixels are drawn)
  const { w, h, base, mask, oc } = st, g = oc.getContext('2d'), im = g.createImageData(w, h), d = im.data, ph = t / T;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    const q = vn(x / 22, y / 9, ph * 2, 12, 2, 52); if (q <= 0.5) continue; const wv = (q - 0.5) * 3;
    const line = Math.sin(TAU * (y / 6.5 + 0.8 * vn(x / 34, y / 22, ph * 2, 8, 2, 51) + 0.15 * Math.sin(x / 11)));
    let k = 0; if (line > 0.7) k = 0.2 * wv; else if (line < -0.7) k = -0.16 * wv; else continue;
    d[i * 4] = base[i * 4] * (1 + k); d[i * 4 + 1] = base[i * 4 + 1] * (1 + k); d[i * 4 + 2] = base[i * 4 + 2] * (1 + k); d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

export function drawDesertFx(ctx, world, room, key = 'desertFx') {
  if (world.editor || !isDesertRoom(room) || (world.fixes && world.fixes.desert === 'off')) return;
  let st = room[key];
  if (!st || st.bg !== room.bg || st.snow !== (room.skin === 'snow')) { try { st = room[key] = build(room, key); } catch (e) { st = room[key] = { bg: room.bg, snow: room.skin === 'snow', off: true }; } }
  if (st.off) return;
  const tick = world.tickN, t = tick % T, { w, h, mask, pal, light } = st, p = world.player;
  const fresh = tick - st.lastTick > 8 || tick < st.lastTick; st.lastTick = tick; // entered the room (or paused a while): start clean
  if (fresh) { st.prints = []; st.kicks = []; st.ocT = -999; }
  if (!st.snow) { // (snow: no wind ripples)
    if (Math.abs(t - st.ocT) >= 8 || t < st.ocT) { ripples(st, t); st.ocT = t; }
    ctx.drawImage(st.oc, 0, 0);
  }
  const put = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h || !mask[y * w + x]) return; ctx.globalAlpha = a; ctx.fillStyle = rgb(c); ctx.fillRect(x, y, 1, 1); };
  // footprints and flung grains while he walks
  if (p && !p.dead && room === world.room && p.walking && tick - st.lastStep >= 8) {
    st.lastStep = tick; st.foot ^= 1; const [dx, dy] = DIRV[p.facing] || [0, 1];
    const fx = Math.round(p.x), fy = Math.round(p.y);
    st.prints.push({ t: tick, x: dx ? fx - 1 - 3 * dx : fx - 1 + (st.foot ? 2 : -2), y: dx ? fy + (st.foot ? 2 : -1) : fy - 3 * dy });
    const nk = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let z = 0; z < nk; z++) st.kicks.push({ t: tick + z * 1.5, x: fx - 2 * dx + (dx ? 0 : (Math.random() - 0.5) * 4), y: fy + 1 - (dx ? 0 : 2 * dy), g: 0.14 + Math.random() * 0.08, vy: 0.9 + Math.random() * 0.9,
      vx: dx ? -dx * (0.1 + Math.random() * 0.55) + (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 0.9, big: Math.random() < 0.3 });
  }
  st.prints = st.prints.filter((q) => tick - q.t < PRINT_LIFE); st.kicks = st.kicks.filter((k) => tick - k.t < (2 * k.vy) / k.g + 15);
  ctx.save();
  // the wind's work on the ground: dust pulled up leaves a few darker grains, dust that lands adds a few pale ones; both settle away slowly
  for (const P of st.puffs) for (const d of P.dep) { const age = (t - d.t + T) % T; if (age >= FADE) continue; const f = 1 - age / FADE; if (d.land) put(d.x, d.y, pal[1], 0.5 * f); else put(d.x, d.y, st.dk, 0.45 * f); }
  for (const q of st.prints) { const f = 1 - (tick - q.t) / PRINT_LIFE; for (let j = 0; j < 4; j++) put(q.x + (j & 1), q.y - 2 + (j >> 1), st.pdk, 0.85 * f); put(q.x, q.y - 3, pal[1], 0.5 * f); put(q.x + 1, q.y - 3, pal[1], 0.5 * f); }
  for (const k of st.kicks) {
    const age = tick - k.t; if (age < 0) continue; const flight = (2 * k.vy) / k.g, pos = (a) => [k.x + k.vx * a, k.y - (k.vy * a - 0.5 * k.g * a * a)];
    if (age <= flight) { for (let q = 2; q >= 1; q--) { const a = age - q * 1.6; if (a < 0) continue; const [x, y] = pos(a); put(x, y, light, 0.25 * (3 - q)); } const [x, y] = pos(age); put(x, y, light); if (k.big) put(x + 1, y, light, 0.8); }
    else { const [x, y] = pos(flight); put(x, y, pal[2], 0.8 * (1 - (age - flight) / 14)); }
  }
  // wind puffs: curls keep re-forming inside, the puff thins and melts into loose grains; half see-through (a fixed checkerboard)
  const dput = (x, y, c, a) => { if ((Math.round(x) + Math.round(y)) % 2) return; put(x, y, c, a); };
  for (const P of st.puffs) {
    const a = (t - P.t0 + T) % T; if (a >= P.L) continue; const px0 = pathX(P, a), py0 = pathY(P, a);
    if (px0 < -40 || px0 > w + 40) continue;
    for (const sl of P.slots) {
      const u = a + sl.phase, c = Math.floor(u / sl.life), la = u - c * sl.life, seed = P.id * 1000 + sl.k * 37 + c;
      if (hash(seed, 9, 0, 6) > env(P, a - la)) continue;
      const wd = 3 + Math.floor(hash(seed, 1, 0, 6) * 3), ox = (hash(seed, 2, 0, 6) - 0.5) * P.spread + 0.2 * la, oy = (hash(seed, 3, 0, 6) - 0.5) * 5;
      const cx = px0 + ox, cy = py0 + oy + Math.sin(TAU * (la / 22 + hash(seed, 4, 0, 6))) * 0.6, prog = la / sl.life, grow = Math.min(1, la / 3), melt = Math.max(0, (prog - 0.55) / 0.45);
      for (const q of makeCurl(seed, wd)) {
        if (q.th > grow + 0.02) continue;
        if (melt > 0 && q.th < melt) { const ga = (melt - q.th) * sl.life * 0.5; if (ga > 9) continue; dput(cx + q.dx + ga * (1.1 + q.th * 0.6), cy + q.dy + ga * (0.05 + (q.th - 0.4) * 0.2), pal[ga > 5 ? 2 : 1], 1 - ga / 10); continue; }
        dput(cx + q.dx, cy + q.dy, pal[q.c], 1);
      }
    }
  }
  ctx.restore();
}
