// FALL SKIN LEAVES (OPTIONS -> GRAPHICS -> MAP SKIN -> FALL, rooms 1-10 and 63-76; EXTRA ANIM / WIND SWAY decides whether the trees move, the leaves always do).
// Everything here is drawn over the room picture; nothing is stored in the picture itself.
//  * The wind is the game's own tree wind (treeanim.js windAt): in a breeze a few leaves come off the trees, in a gust many do, and leaves lift out of the piles on the ground
//    and blow along the wind; new leaves also fly in from the upwind edge.
//  * Leaves lie on the ground in PILES (5 - 11, each a 2x2-leaf mound, lighter on top) and a few loose leaves. Anyone who walks through them (you, guards, dogs, a partner)
//    pushes them aside (they hop and slide away from the feet) and crushes some of them (a crushed leaf goes flat and dark and throws a few bits).
//  * After the wind has stripped a pile, the leaves that land settle on the piles that are not full, and a pile that was emptied is given up: a new one starts somewhere else
//    (so every rebuild has its own places and its own number of piles).
//  * ROOMS NEW leaves use the new shaded tones, ROOMS OLD the flat NES colours. About 6 of 10 leaves carry one black fleck like the leaves in the trees.
// The ground and the trees are read from the ORIGINAL picture (room.bgOrig): its orange is the dirt, its greens are the trees (the new picture has the same layout).
import { windAt, STEP_TICKS } from './treeanim.js?v=mx5f0jo2';
import { isSnowRoomId } from './snow.js?v=mx5f0jo2';

const TICK = 60;
const OR = [200, 76, 12];
const NEW = { red: [[56, 6, 0], [112, 14, 4], [176, 32, 16], [220, 64, 28]], yel: [[88, 56, 0], [152, 104, 0], [216, 160, 16], [248, 208, 56]], brn: [[56, 28, 8], [96, 52, 16], [140, 80, 28], [184, 112, 44]] };
const OLD = { red: [[96, 8, 0], [96, 8, 0], [168, 16, 0], [168, 16, 0]], yel: [[136, 112, 0], [136, 112, 0], [248, 184, 0], [248, 184, 0]], brn: [[88, 40, 0], [88, 40, 0], [152, 88, 8], [152, 88, 8]] };
const GRN_NEW = [[0, 56, 0], [8, 104, 0], [24, 160, 0], [104, 208, 40]], GRN_OLD = [[0, 80, 0], [0, 80, 0], [0, 148, 0], [0, 148, 0]];
const rgb = (a) => `rgb(${a[0]},${a[1]},${a[2]})`;
const CAP_LEAVES = 520, MAX_LEAVES = 1300;

const rnd = Math.random;
const hh = (a, b, sd) => { const v = Math.sin(a * 127.1 + b * 311.7 + sd * 74.7) * 43758.5453; return v - Math.floor(v); };
function vn(x, y, sd, cs) {
  const gx = Math.floor(x / cs), gy = Math.floor(y / cs), fx = x / cs - gx, fy = y / cs - gy, sm = (t) => t * t * (3 - 2 * t), u = sm(fx), v = sm(fy);
  return (hh(gx, gy, sd) * (1 - u) + hh(gx + 1, gy, sd) * u) * (1 - v) + (hh(gx, gy + 1, sd) * (1 - u) + hh(gx + 1, gy + 1, sd) * u) * v;
}
const pickFam = () => { const r = rnd(); return r < 0.52 ? 'red' : r < 0.74 ? 'yel' : r < 0.94 ? 'brn' : 'grn'; };

// which family / tone a tree pixel of the fall picture is (so a leaf coming off a tree has the colour of the tree there)
const REF = [];
for (const pal of [NEW, OLD]) for (const f of ['red', 'yel', 'brn']) pal[f].forEach((c, t) => REF.push([c, f, t]));
[...GRN_NEW, ...GRN_OLD].forEach((c, t) => REF.push([c, 'grn', t % 4]));
function nearFam(r, g, b) { let best = REF[0], bd = 1e9; for (const q of REF) { const d = (q[0][0] - r) ** 2 + (q[0][1] - g) ** 2 + (q[0][2] - b) ** 2; if (d < bd) { bd = d; best = q; } } return best; }

function build(room) {
  const pic = room.bgOrig || room.bg, W = pic.width, H = pic.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  const or = new Uint8Array(W * H), fol = [];
  for (let i = 0; i < W * H; i++) {
    const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
    if (Math.abs(r - OR[0]) < 18 && Math.abs(gg - OR[1]) < 18 && Math.abs(b - OR[2]) < 18) or[i] = 1;
    else if (gg > r + 40 && gg > b + 20) fol.push(i);
  }
  const dirt = new Uint8Array(W * H);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let k = 0; for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) k += or[(y + j) * W + x + q]; dirt[y * W + x] = k >= 14 ? 1 : 0; }
  return { W, H, dirt, fol: Int32Array.from(fol), leaves: [], sites: [], target: 5 + Math.floor(rnd() * 7), t: 0, last: -1, siteT: 0, rcount: 0, snd: 0, px: null, pxBg: null, crunch: 0.4 };
}
const isD = (S, x, y) => x >= 0 && y >= 0 && x < S.W && y < S.H && S.dirt[(y | 0) * S.W + (x | 0)] === 1;

function mkLeaf(x, y, fam, state) {
  return { x, y, z: 0, vx: 0, vy: 0, vz: 0, fam: fam || pickFam(), tone: Math.min(3, 2 + (rnd() < 0.35 ? 1 : 0) - (rnd() < 0.2 ? 1 : 0)), sh: Math.floor(rnd() * 3), dk: rnd() < 0.6 ? Math.floor(rnd() * 4) : -1, s: state || 'rest', ph: rnd() * 6.28, cd: 0, fly: 0, crushed: false };
}
function setSites(S, pl) { S.sites = pl.map((p) => { const rx = p[2] * 1.5, ry = p[2] * 0.8; return { x: p[0], y: p[1], rx, ry, cap: 10, n: 0, grown: true, empty: 0 }; }); }
function countSites(S) {
  for (const q of S.sites) q.n = 0;
  for (const l of S.leaves) if (l.s === 'rest' && l.sh === 2) for (const q of S.sites) { const gx = (l.x - q.x) / q.rx, gy = (l.y - q.y) / q.ry; if (gx * gx + gy * gy < 1.2) { q.n++; break; } }
}
function stylePile(l, q) {
  const gx = (l.x - q.x) / q.rx, gy = (l.y - q.y) / q.ry, e = gx * gx + gy * gy, f = vn(l.x, l.y, 5, 4), top = gx + gy < -0.2;
  l.fam = f < 0.34 ? 'yel' : f < 0.5 ? 'brn' : 'red'; l.tone = e > 0.6 ? 1 : top ? 3 : 2; l.sh = 2;
}
function seed(S) {
  S.leaves = []; const pl = []; S.target = 5 + Math.floor(rnd() * 7);
  let tries = 0;
  while (pl.length < S.target && tries++ < 600) {
    const x = 18 + rnd() * (S.W - 36), y = 34 + rnd() * (S.H - 56), r = 6 + rnd() * 4;
    if (isD(S, x, y) && isD(S, x - r * 1.5, y) && isD(S, x + r * 1.5, y) && isD(S, x, y - r * 0.8) && isD(S, x, y + r * 0.8) && pl.every((p) => Math.hypot(p[0] - x, (p[1] - y) * 1.6) > 38)) pl.push([x, y, r]);
  }
  setSites(S, pl);
  for (const q of S.sites) {
    for (let gy = -q.ry; gy <= q.ry; gy += 2) for (let gx = -q.rx; gx <= q.rx; gx += 2) {
      const e = (gx / q.rx) ** 2 + (gy / q.ry) ** 2; if (e > 1 || rnd() < e * 0.5) continue;
      const x = q.x + gx + (rnd() - 0.5), y = q.y + gy + (rnd() - 0.5); if (!isD(S, x, y)) continue;
      const l = mkLeaf(x, y); stylePile(l, q); S.leaves.push(l);
    }
  }
  countSites(S); for (const q of S.sites) q.cap = Math.max(10, Math.round(q.n * 1.08));
  for (let i = 0; i < 22; i++) { const x = rnd() * S.W, y = rnd() * S.H; if (isD(S, x, y)) S.leaves.push(mkLeaf(x, y)); }
}
function newSite(S) {
  for (let k = 0; k < 250; k++) {
    const r = 5 + rnd() * 5, x = 18 + rnd() * (S.W - 36), y = 34 + rnd() * (S.H - 56), rx = r * 1.5, ry = r * 0.8;
    if (isD(S, x, y) && isD(S, x - rx, y) && isD(S, x + rx, y) && isD(S, x, y - ry) && isD(S, x, y + ry) && S.sites.every((q) => Math.hypot(q.x - x, (q.y - y) * 1.6) > 38)) return { x, y, rx, ry, cap: Math.round(Math.PI * rx * ry / 4 * 0.75), n: 0, grown: false, empty: 0 };
  }
  return null;
}
// a pile the wind has emptied is given up and a new one starts somewhere else; the number of piles drifts between 5 and 11
function reshuffle(S, wind) {
  if (wind > 0.3) return;
  for (let i = S.sites.length - 1; i >= 0; i--) {
    const q = S.sites[i]; if (q.n >= q.cap * 0.8) q.grown = true;
    if (q.grown && q.n < q.cap * 0.65) { if (++q.empty >= 2) { S.sites.splice(i, 1); S.target = 5 + Math.floor(rnd() * 7); } } else q.empty = 0;
  }
  for (let k = 0; k < 2 && S.sites.length < S.target; k++) { const n = newSite(S); if (n) S.sites.push(n); }
}
function pickSite(S, x, y, maxd) {
  let best = null, bd = 1e9;
  for (const q of S.sites) { if (q.n >= q.cap * 0.95) continue; const d = Math.hypot(q.x - x, q.y - y) + rnd() * 25; if (d < maxd && d < bd) { bd = d; best = q; } }
  return best;
}
function pileSpot(S, q) {
  for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, r = Math.pow(rnd(), 0.7), x = q.x + Math.cos(a) * r * q.rx, y = q.y + Math.sin(a) * r * q.ry; if (isD(S, x, y)) return [x, y]; }
  return null;
}
function glideTo(S, l, q) { const p = pileSpot(S, q); if (!p) return false; l.s = 'glide'; l.tx = p[0]; l.ty = p[1]; l.site = q; q.n++; l.fly = 0; return true; }

// a leaf coming off a tree takes the colour of the tree pixel it leaves from
function treeLeaf(S, room, state) {
  if (!S.fol.length) return null;
  const i = S.fol[Math.floor(rnd() * S.fol.length)], x = i % S.W, y = (i - x) / S.W;
  if (!S.px || S.pxBg !== room.bg) { const c = document.createElement('canvas'); c.width = S.W; c.height = S.H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room.bg, 0, 0); S.px = g.getImageData(0, 0, S.W, S.H).data; S.pxBg = room.bg; }
  const q = nearFam(S.px[i * 4], S.px[i * 4 + 1], S.px[i * 4 + 2]);
  if (q[1] === 'grn' && rnd() < 0.7) return null; // few green leaves
  const l = mkLeaf(x, y, q[1], state); l.tone = Math.max(1, q[2]);
  return l;
}

function step(S, room, world, dt, pushers, wd, ws) {
  S.t += dt;
  const fallRate = 0.45, leaves = S.leaves;
  if (rnd() < dt * fallRate * (1.2 + 14 * ws * ws)) for (let k = 0; k < 1 + ((ws * 3) | 0); k++) { const l = treeLeaf(S, room, 'blow'); if (l) { l.vx = wd * (25 + rnd() * 50 + ws * 90); l.vy = -6 + rnd() * 14; l.fly = 1.2 + rnd() * 1.6; leaves.push(l); } }
  if (rnd() < dt * fallRate * 16 * (0.6 + ws * 1.5)) {
    const l = treeLeaf(S, room, 'fall');
    if (l) { l.vy = 10 + rnd() * 8; l.vx = wd * (rnd() * 8 + ws * 22); l.fall = 6 + rnd() * 34; const q = rnd() < 0.75 ? pickSite(S, l.x, l.y, 120) : null; if (q) glideTo(S, l, q); leaves.push(l); }
  }
  // in a wind new leaves come in from the upwind edge and fly across; the ones that land by a pile join it
  if (ws > 0.3 && rnd() < dt * ws * 16) { const l = mkLeaf(wd > 0 ? -4 : S.W + 4, 10 + rnd() * (S.H - 20), pickFam(), 'blow'); l.tone = 2; l.vx = wd * (40 + rnd() * 50 + ws * 80); l.vy = -4 + rnd() * 10; l.fly = 1.5 + rnd() * 2.5; leaves.push(l); }
  S.siteT -= dt; if (S.siteT <= 0) { S.siteT = 0.5; countSites(S); if ((S.rcount += 1) % 2 === 0) reshuffle(S, ws); }
  let nRest = 0; for (const q of leaves) if (q.s === 'rest') nRest++;
  for (let i = leaves.length - 1; i >= 0; i--) {
    const l = leaves[i]; l.cd -= dt;
    if (l.s === 'rest') {
      if (ws > 0.3 && rnd() < dt * (ws - 0.3) * 0.55) { l.s = 'blow'; l.vx = wd * (30 + rnd() * 60 * ws + ws * 30); l.vy = -8 - rnd() * 10; l.vz = 0; l.fly = 0.5 + rnd() * 1.3; l.z = 0; if (l.sh === 3) l.sh = 0; continue; }
      for (const w of pushers) {
        if (!w.moving || l.cd > 0) continue;
        const dx = l.x - w.x, dy = (l.y - w.y) * 1.8, d2 = dx * dx + dy * dy;
        if (d2 >= (w.dog ? 30 : 44)) continue;
        if (!l.crushed && rnd() < S.crunch * (d2 < 26 ? 1.6 : 0.6)) { // trodden on: flattened, a few bits fly
          l.crushed = true; l.sh = 3; l.cd = 0.3;
          for (let q = 0, n = 2 + Math.floor(rnd() * 2); q < n; q++) { const b = mkLeaf(l.x, l.y, 'brn', 'bit'); b.tone = 1 + Math.floor(rnd() * 3); b.sh = 3; b.vx = (rnd() - 0.5) * 40; b.vy = (rnd() - 0.5) * 22; b.vz = 18 + rnd() * 22; b.fly = 0.28 + rnd() * 0.15; leaves.push(b); }
          if (w.me && S.t - S.snd > 0.15) { S.snd = S.t; try { world.sfx('leafCrunch'); } catch { /* no sound */ } }
          break;
        }
        const d = Math.hypot(dx, dy) || 1, sp = 22 + rnd() * 26;
        l.s = 'kick'; l.vx = dx / d * sp + w.vx * 0.55; l.vy = dy / d * sp * 0.55 + w.vy * 0.55; l.vz = 26 + rnd() * 22; l.z = 0.1; l.cd = 0.25; break;
      }
    } else if (l.s === 'bit') {
      l.x += l.vx * dt; l.y += l.vy * dt; l.vz -= 200 * dt; l.z = Math.max(0, l.z + l.vz * dt); l.vx *= 0.97; l.fly -= dt; if (l.fly <= 0) leaves.splice(i, 1);
    } else if (l.s === 'kick') {
      l.x += l.vx * dt; l.y += l.vy * dt; l.vz -= 170 * dt; l.z = Math.max(0, l.z + l.vz * dt);
      if (l.z === 0) { l.vz = 0; const f = Math.exp(-6 * dt); l.vx *= f; l.vy *= f; }
      if (!isD(S, l.x, l.y)) { l.x -= l.vx * dt; l.y -= l.vy * dt; l.vx = l.vy = 0; }
      if (l.z === 0 && Math.hypot(l.vx, l.vy) < 4) { l.s = 'rest'; l.vx = l.vy = 0; l.cd = 0.12; }
    } else if (l.s === 'glide') {
      const dx = l.tx - l.x, dy = l.ty - l.y, d = Math.hypot(dx, dy); l.ph += dt * 6;
      if (d < 1.6) { l.x = l.tx; l.y = l.ty; l.s = 'rest'; l.cd = 0.15; l.crushed = false; stylePile(l, l.site); }
      else { const sp = (26 + ws * 30) * Math.min(1, 0.35 + d / 30); l.x += dx / d * sp * dt + Math.sin(l.ph) * 5 * dt; l.y += dy / d * sp * dt * 0.8 + Math.cos(l.ph * 0.8) * 4 * dt; }
    } else if (l.s === 'fall') {
      l.ph += dt * 4; l.x += (l.vx + Math.sin(l.ph) * 9) * dt; l.y += l.vy * dt; l.fall -= l.vy * dt;
      if (l.fall <= 0) { if (isD(S, l.x, l.y) && nRest < CAP_LEAVES) { l.s = 'rest'; l.cd = 0.1; } else leaves.splice(i, 1); }
    } else if (l.s === 'blow') {
      l.ph += dt * 7; l.x += l.vx * dt; l.y += (l.vy + Math.sin(l.ph) * 16) * dt; l.vy += dt * 3; l.fly -= dt;
      if (l.x < -6 || l.x > S.W + 6 || l.y > S.H + 6 || l.y < -8) { leaves.splice(i, 1); continue; }
      if (l.fly <= 0 && ws < 0.3) {
        const q = rnd() < 0.8 ? pickSite(S, l.x, l.y, 75) : null;
        if (q && glideTo(S, l, q)) { /* settles on a pile */ } else if (isD(S, l.x, l.y) && nRest < CAP_LEAVES && rnd() < 0.15) l.s = 'rest'; else if (!isD(S, l.x, l.y) || rnd() < 0.5) leaves.splice(i, 1); else l.fly = 0.5;
      }
    }
  }
  if (leaves.length > MAX_LEAVES) leaves.splice(0, leaves.length - MAX_LEAVES);
}

// who pushes leaves: you, the guards and dogs of the room, and a partner in this room (moving = the position changed since the last frame)
function pushersOf(world, room, dt) {
  const out = [];
  const add = (e, me, dog) => {
    if (!e) return;
    let m = e._fl; if (!m) m = e._fl = { x: e.x, y: e.y };
    const dx = e.x - m.x, dy = e.y - m.y; m.x = e.x; m.y = e.y;
    const mv = Math.abs(dx) + Math.abs(dy) > 0.02 && Math.abs(dx) + Math.abs(dy) < 8;
    out.push({ x: e.x, y: e.y, vx: mv ? dx / Math.max(dt, 1 / 120) : 0, vy: mv ? dy / Math.max(dt, 1 / 120) : 0, moving: mv, me, dog });
  };
  if (world.player && !world.player.dead) add(world.player, true, false);
  for (const e of room.enemies || []) if (!e.dead && !e.sleeping) add(e, false, Boolean(e.type && e.type.dog));
  if (world.net && world.net.online && world.remotes) for (const r of world.remotes.values()) if (r.room === room.id && r.p) add(r.p, false, false);
  return out;
}

const active = (world, room) => world.mapSkin === 'fall' && room && room.skin === 'fall' && room.bg && !world.editor && isSnowRoomId(room.id); // (the leaves are outdoors only: the indoor rooms just have the red floor)

function update(world, room) {
  let S = room.fl;
  const key = room.bgOrig || room.bg;
  if (!S || S.key !== key) { S = room.fl = build(room); S.key = key; seed(S); S.last = world.tickN; }
  const dt = Math.min(0.05, Math.max(0, (world.tickN - S.last) / TICK)); S.last = world.tickN;
  if (dt <= 0) return S;
  const w = windAt(Math.floor((world.animTicks || 0) / STEP_TICKS));
  step(S, room, world, dt, pushersOf(world, room, dt), w.d, w.s);
  return S;
}

function drawLeaf(g, l, pal, dk, pass) {
  const x = Math.round(l.x), y = Math.round(l.y - l.z), P = pal[l.fam === 'grn' ? 'red' : l.fam] || pal.red;
  if (l.s === 'rest' || l.s === 'kick') {
    if (l.s === 'kick' && l.z > 1) { g.fillStyle = 'rgba(30,12,0,.55)'; g.fillRect(Math.round(l.x), Math.round(l.y) + 1, 2, 1); }
    else if (pass !== 2 && l.sh !== 3) { g.fillStyle = pal === NEW ? 'rgb(40,14,2)' : '#000'; g.fillRect(x + 1, y + 1, l.sh === 1 ? 1 : 2, l.sh === 0 ? 1 : 2); }
  }
  if (pass === 1) return;
  const c = l.fam === 'grn' ? (pal === NEW ? GRN_NEW : GRN_OLD)[l.tone] : P[l.tone];
  g.fillStyle = rgb(l.crushed ? (pal === NEW ? c.map((v) => Math.round(v * 0.6)) : P[0]) : c);
  if (l.s === 'bit') { g.fillRect(x, Math.round(l.y - l.z), 1, 1); return; }
  if (l.sh === 3) { g.fillRect(x, y, 1, 1); return; }
  if (l.sh === 0) { g.fillRect(x, y, 2, 1); if (l.dk >= 0) { g.fillStyle = dk; g.fillRect(x + (l.dk & 1), y, 1, 1); } }
  else if (l.sh === 1) { g.fillRect(x, y, 1, 2); if (l.dk >= 0) { g.fillStyle = dk; g.fillRect(x, y + (l.dk & 1), 1, 1); } }
  else { g.fillRect(x, y, 2, 2); if (l.dk >= 0) { g.fillStyle = dk; g.fillRect(x + (l.dk & 1), y + (l.dk >> 1), 1, 1); } }
}

export function drawFallGround(ctx, world, room) {
  if (!active(world, room)) return;
  const S = update(world, room);
  const pal = world.version && world.version.rooms === 'new' ? NEW : OLD, dk = pal === NEW ? 'rgb(22,6,0)' : '#000';
  for (const l of S.leaves) if (l.s === 'rest' || (l.s === 'kick' && l.z < 2)) drawLeaf(ctx, l, pal, dk, 1);
  for (const l of S.leaves) if (l.s === 'rest' || (l.s === 'kick' && l.z < 2)) drawLeaf(ctx, l, pal, dk, 2);
}
export function drawFallAir(ctx, world, room) {
  if (!active(world, room) || !room.fl) return;
  const pal = world.version && world.version.rooms === 'new' ? NEW : OLD, dk = pal === NEW ? 'rgb(22,6,0)' : '#000';
  for (const l of room.fl.leaves) if (l.s === 'blow' || l.s === 'fall' || l.s === 'glide' || l.s === 'bit' || (l.s === 'kick' && l.z >= 2)) drawLeaf(ctx, l, pal, dk, 0);
}
// for the tests: the leaf state of a room
export const fallState = (room) => room && room.fl;
