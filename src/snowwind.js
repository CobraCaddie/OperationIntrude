// SNOW WIND (EXTRA ANIM + MAP SKIN snow; OPTIONS -> GRAPHICS -> EFFECTS -> SNOW WIND): the wind and the weather of the snow rooms (src/snowweather.js has the shared weather:
// wind direction, how much it snows, how much snow lies on the ground).
// Every few seconds a gust crosses the screen in the direction the wind blows. While it passes it shakes little bits of snow (1 - 3 pixels at a time, anywhere on any tree
// it reaches) off the trees; now and then a bit comes off in a steady wind too. Each bit either drifts and fades away, is blown right off the screen, or falls and lands on the
// ground (and settles into it). The tree shows its green for a while, until the falling snow has covered it again (about 8 - 24 s).
// The trees sway in the snow rooms too (main.js roomPic, a milder wind that leans the same way), so the bare spots move with the leaves (treeanim leafShiftAt).
// Also here: the snow on the ground thickens a little in a long heavy snowfall and thins out in a long light one (a layer over the floor of the room).
// Drawn over the finished room picture, under the sprites. Nothing is stored in the room picture itself.
import { EXTRA, leafShiftAt, roomAnimName } from './treeanim.js?v=mx5fgtzh';
import { SW, updateWeather } from './snowweather.js?v=mx5fgtzh';

const SLOT = 540; // a gust may come in every slot of 9 seconds
const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lum = (d, i) => (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;

function build(room, tag) {
  const w = room.bg.width, h = room.bg.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room.bg, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  const dark = new Uint8Array(w * h), snowPx = new Uint8Array(w * h), ground = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const L = lum(d, i * 4); dark[i] = L < 0.3 ? 1 : 0; snowPx[i] = L > 0.58 && d[i * 4 + 2] > d[i * 4] + 8 ? 1 : 0; ground[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] > 500 ? 1 : 0; }
  // tree snow = snow-coloured pixels that sit in a dark neighbourhood
  const tree = new Uint8Array(w * h);
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
    const i = y * w + x; if (!snowPx[i]) continue;
    let n = 0; for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) n += dark[(y + j) * w + x + k];
    if (n >= 28) tree[i] = 1;
  }
  const colorFor = (x, y) => { // a tree colour taken from the neighbourhood (a dark or green pixel nearby)
    const cand = [];
    for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const xx = x + k, yy = y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const i = yy * w + xx; if (!snowPx[i] && lum(d, i * 4) < 0.35) cand.push(i * 4); }
    const o = cand.length ? cand[Math.floor(hash(x, y, 5) * cand.length)] : 0; return `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`;
  };
  // every pixel of tree snow in the room (the bits that can be shaken off)
  const list = []; for (let i = 0; i < w * h; i++) if (tree[i]) list.push(i);
  // the ground layer: pixels that heavy snow fills in (spots inside the snowy floor) and pixels that light snow lets thin out
  const fillPx = [], thinPx = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; let gn = 0, r = 0, gg = 0, bb = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { if (!j && !k) continue; const q = i + j * w + k; if (ground[q]) { gn++; r += d[q * 4]; gg += d[q * 4 + 1]; bb += d[q * 4 + 2]; } }
    if (!ground[i] && gn >= 4) fillPx.push({ x, y, r: hash(x, y, 41), c: `rgb(${Math.round(r / gn)},${Math.round(gg / gn)},${Math.round(bb / gn)})` });
    else if (ground[i] && gn === 8) { thinPx.push({ x, y, r: 0, c: `rgb(${Math.round(d[i * 4] * 0.72 + 112 * 0.28)},${Math.round(d[i * 4 + 1] * 0.72 + 140 * 0.28)},${Math.round(d[i * 4 + 2] * 0.72 + 200 * 0.28)})` }); }
  }
  // snow piles up / dries up in CLUMPS, not single dots: each pixel's order is a smooth noise (patches about 5 px wide) with only a little randomness, then spread evenly over 0..1
  const vn = (x, y, sd) => { const cs = 5, gx = Math.floor(x / cs), gy = Math.floor(y / cs), fx = x / cs - gx, fy = y / cs - gy, sm = (t) => t * t * (3 - 2 * t), a = hash(gx, gy, sd), b = hash(gx + 1, gy, sd), c = hash(gx, gy + 1, sd), e = hash(gx + 1, gy + 1, sd); return (a + (b - a) * sm(fx)) * (1 - sm(fy)) + (c + (e - c) * sm(fx)) * sm(fy); };
  for (const [arr, sd] of [[fillPx, 61], [thinPx, 62]]) {
    for (const q of arr) q.k = vn(q.x, q.y, sd) * 0.85 + hash(q.x, q.y, sd + 5) * 0.15;
    const so = arr.slice().sort((m, n) => m.k - n.k); so.forEach((q, i) => { q.r = (i + 0.5) / so.length; });
  }
  thinPx.splice(0, thinPx.length, ...thinPx.filter((q) => q.r < 0.3).map((q) => ({ ...q, r: q.r / 0.3 }))); // (only about 30% of the snow can dry up, in patches)
  const ov = document.createElement('canvas'); ov.width = w; ov.height = h;
  return { bg: room.bg, w, h, tree, ground, fillPx, thinPx, ov, ovQ: -1, list: Int32Array.from(list), colorFor, bits: [], parts: [], lastTick: -99, tag, anim: room.animName || roomAnimName(room.id), noGround: Boolean(room.noGround) };
}

const BLUE = 'rgb(150,190,228)', WHITE = 'rgb(246,250,255)';

export function drawSnowWind(ctx, world, room) {
  if (world.editor || !room || room.skin !== 'snow' || !room.bg || world.mapSkin !== 'snow' || (world.fixes && world.fixes.snowfx === 'off')) return;
  let st = room.snowWind;
  if (!st || st.bg !== room.bg) { try { st = room.snowWind = build(room, Number(room.id) || 0); } catch (e) { st = room.snowWind = { bg: room.bg, off: true }; } }
  if (st.off) return;
  const tick = world.tickN, { w, h } = st;
  updateWeather(tick);
  if (tick - st.lastTick > 8 || tick < st.lastTick) { st.bits = []; st.parts = []; st.lastTick = tick - 1; } // entered the room (or paused a while): start clean
  const steps = Math.min(3, tick - st.lastTick);
  st.lastTick = tick;
  ctx.save();
  // the snow on the ground
  const q = st.noGround ? 10 : Math.round(SW.cover * 20); // (the intro has no ground layer)
  if (q !== st.ovQ) {
    st.ovQ = q; const og = st.ov.getContext('2d'); og.clearRect(0, 0, w, h);
    const up = (SW.cover - 0.5) * 2, down = (0.5 - SW.cover) * 2;
    if (up > 0) for (const p of st.fillPx) if (up > p.r) { og.fillStyle = p.c; og.fillRect(p.x, p.y, 1, 1); }
    if (down > 0) for (const p of st.thinPx) if (down > p.r) { og.fillStyle = p.c; og.fillRect(p.x, p.y, 1, 1); }
  }
  if (q !== 10) ctx.drawImage(st.ov, 0, 0);
  // the gusts: one may come in every slot, travelling the way the wind blows
  const dir = SW.dir >= 0 ? 1 : -1, wstr = Math.min(1, Math.abs(SW.dir) / 0.6), slot = Math.floor(tick / SLOT);
  const G0 = 30 + hash(slot, 1) * 150, GL = 150 + hash(slot, 2) * 60, on = hash(slot, 3) < 0.9, a = (tick - slot * SLOT) - G0;
  if (on && a >= 0 && a < GL) {
    const fr = a / GL, gx = dir > 0 ? -24 + (w + 48) * fr : w + 24 - (w + 48) * fr, gy = 40 + hash(slot, 4) * 110 + 6 * Math.sin(a / 22);
    const fade = Math.min(1, a / 15) * Math.min(1, (GL - a) / 25);
    for (let k = 0; k < 9; k++) { // a few pale flakes riding the gust
      const x = gx - dir * (k * 6 + hash(slot, k) * 12), y = gy + (hash(slot, k, 3) - 0.5) * 60 + Math.sin(a / 9 + k) * 2.5;
      if (x < 0 || x >= w || y < 0 || y >= h || hash(slot, k, 7) > fade * 0.8 * (0.4 + 0.6 * wstr)) continue;
      ctx.fillStyle = st.ground[Math.round(y) * w + Math.round(x)] ? BLUE : WHITE; ctx.globalAlpha = 0.8;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    if (steps > 0 && hash(tick, slot, 21) < 0.75 * fade * (0.45 + 0.55 * wstr)) shake(st, tick, dir, (i) => Math.abs((i % w) - gx) <= 55);
  } else if (steps > 0 && Math.abs(SW.dir) > 0.4 && hash(tick, 77, 31) < 0.02 * Math.abs(SW.dir)) shake(st, tick, dir, () => true); // a steady wind loosens a bit now and then
  // the bare spots on the trees: the snow comes back bit by bit (they follow the swaying leaves)
  ctx.globalAlpha = 1;
  if (st.bits.length) {
    st.bits = st.bits.filter((b) => tick < b.rt);
    for (const b of st.bits) { const sh = leafShiftAt(st.anim, b.x, b.y); ctx.fillStyle = b.c; ctx.fillRect(b.x + sh.x, b.y + sh.y, 1, 1); }
  }
  // the blown snow: drifts and fades, is blown off the screen, or falls and lands on the ground
  for (let s = 0; s < steps; s++) for (const p of st.parts) {
    if (p.landed) { p.landed++; continue; }
    p.age++; p.x += p.vx; p.y += p.vy; p.vy += p.g;
    if (p.type === 'fall' || (p.type === 'fade' && p.age > p.life)) {
      const gi = Math.round(p.y) * w + Math.round(p.x);
      if (p.x >= 0 && p.x < w && p.y >= 0 && p.y < h && st.ground[gi]) p.landed = 1;
    }
  }
  st.parts = st.parts.filter((p) => !(p.x < -4 || p.x > w + 4 || p.y > h + 4 || p.y < -8 || (p.landed && p.landed > 14) || (p.type === 'fade' && p.age > p.life + 14 && !p.landed)));
  for (const p of st.parts) {
    const x = Math.round(p.x), y = Math.round(p.y);
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const onGround = st.ground[y * w + x] === 1;
    ctx.globalAlpha = p.landed ? Math.max(0, 1 - p.landed / 14) * 0.8 : p.type === 'fade' ? Math.max(0.1, Math.min(1, (p.life + 12 - p.age) / 18)) : 1;
    ctx.fillStyle = onGround ? BLUE : WHITE; ctx.fillRect(x, y, p.big ? 2 : 1, 1);
  }
  ctx.restore();
}

// shake little bits of snow off the trees: pick a tree-snow pixel (that `near` accepts) and knock it, and sometimes a neighbour or two, loose
function shake(st, tick, dir, near) {
  const { w, h } = st, n = st.list.length; if (!n) return;
  for (let tries = 0; tries < 10; tries++) {
    const i = st.list[Math.floor(hash(tick, 17 + tries, 22) * n)];
    if (!near(i) || st.bits.some((b) => b.i === i)) continue;
    const cnt = 1 + (hash(tick, tries, 23) < 0.35 ? 1 : 0) + (hash(tick, tries, 24) < 0.12 ? 1 : 0);
    for (let c = 0; c < cnt; c++) {
      const j = c === 0 ? i : i + [1, w, -1, -w][Math.floor(hash(tick, c, 25) * 4)];
      if (j < 0 || j >= w * h || !st.tree[j] || st.bits.some((b) => b.i === j)) continue;
      const jx = j % w, jy = (j - jx) / w, u = hash(j, tick, 8), sp = 0.5 + 1.3 * Math.min(1, Math.abs(SW.dir)) * (0.6 + 0.8 * hash(j, tick, 3));
      st.bits.push({ i: j, x: jx, y: jy, c: st.colorFor(jx, jy), rt: tick + 480 + hash(j, tick, 26) * 960 });
      if (st.parts.length > 160) continue;
      if (u < 0.34) st.parts.push({ x: jx, y: jy, vx: dir * sp * 0.7, vy: -0.1 + hash(j, tick, 4) * 0.3, g: 0.004, age: 0, life: 50 + hash(j, tick, 5) * 90, type: 'fade', big: false }); // drifts and melts away
      else if (u < 0.62) st.parts.push({ x: jx, y: jy, vx: dir * sp * 1.7, vy: -0.05 + hash(j, tick, 4) * 0.2, g: 0.0015, age: 0, life: 900, type: 'blow', big: hash(j, tick, 6) < 0.1 }); // blown off the screen
      else st.parts.push({ x: jx, y: jy, vx: dir * sp * 0.35, vy: 0.05, g: 0.03, age: 0, life: 900, type: 'fall', big: false }); // falls to the ground
    }
    return;
  }
}
