// SHOCK EFFECT (OPTIONS -> GRAPHICS -> EFFECTS -> SHOCK EFFECT: OFF, YELLOW or COLORFUL): while an electric floor square is shocking you, electricity rises out of the floor around you:
// rings spreading over the floor, a plasma globe of filaments, two spirals, sparks and crackles. Drawn in two layers: BACK before your sprite (it peeks out around and above you)
// and FRONT after it (it crosses your body). COLORFUL: every line flashes through yellow, blue, red and purple in its own time.
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const PAL = {
  yellow: { core: '#fcfcfc', mid: '#f8d800', glow: 'rgba(248,184,0,.55)' },
  blue: { core: '#fcfcfc', mid: '#38b8f8', glow: 'rgba(60,120,252,.55)' },
  red: { core: '#fcfcfc', mid: '#fc3820', glow: 'rgba(216,24,0,.55)' },
  violet: { core: '#fcfcfc', mid: '#d060fc', glow: 'rgba(168,64,240,.55)' },
};
const CYCLE = ['yellow', 'blue', 'red', 'violet'];
// a jagged line from (x0,y0) to (x1,y1) as a list of points
function jag(x0, y0, x1, y1, seed, segs, jit) {
  const pts = [[Math.round(x0), Math.round(y0)]];
  for (let s = 1; s <= segs; s++) { const t = s / segs; pts.push([Math.round(x0 + (x1 - x0) * t + (s < segs ? (hash(seed, s) - 0.5) * 2 * jit : 0)), Math.round(y0 + (y1 - y0) * t + (s < segs ? (hash(seed, s + 50) - 0.5) * jit * 0.7 : 0))]); }
  return pts;
}
function line(ctx, a, b, col, w, glow) {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + (dx * i) / n), y = Math.round(a[1] + (dy * i) / n);
    if (glow) { ctx.fillStyle = glow; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  }
  ctx.fillStyle = col;
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a[0] + (dx * i) / n), Math.round(a[1] + (dy * i) / n), w, 1);
}
function poly(ctx, pts, pal, w = 1, enh = false) {
  if (enh) { ctx.globalAlpha = 0.22; ctx.fillStyle = pal.mid; for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], n = Math.max(Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]), 1); for (let k = 0; k <= n; k++) { const x = Math.round(A[0] + ((B[0] - A[0]) * k) / n), y = Math.round(A[1] + ((B[1] - A[1]) * k) / n); ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); } } ctx.globalAlpha = 1; } // (new art: a second, wider and fainter glow)
  for (let i = 1; i < pts.length; i++) line(ctx, pts[i - 1], pts[i], 'rgba(0,0,0,0)', 0, pal.glow);
  for (let i = 1; i < pts.length; i++) line(ctx, pts[i - 1], pts[i], pal.mid, w, null);
  for (let i = 1; i < pts.length; i++) line(ctx, pts[i - 1], pts[i], pal.core, 1, null);
}
// a bolt with forks (a real lightning's look)
function fractal(items, x0, y0, x1, y1, seed, depth, jit, layer, pal, w) {
  const pts = jag(x0, y0, x1, y1, seed, Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4)), jit);
  items.push({ layer, pts, pal, w });
  if (depth > 0) for (let i = 2; i < pts.length - 1; i++) if (hash(seed, i + 90) < 0.35) {
    const a = pts[i], ang = (hash(seed, i + 91) - 0.5) * 2.4, len = 5 + hash(seed, i + 92) * 6, dirx = x1 - x0, diry = y1 - y0, dl = Math.hypot(dirx, diry) || 1;
    const ux = dirx / dl, uy = diry / dl, vx = ux * Math.cos(ang) - uy * Math.sin(ang), vy = ux * Math.sin(ang) + uy * Math.cos(ang);
    fractal(items, a[0], a[1], a[0] + vx * len, a[1] + vy * len, seed * 7 + i, depth - 1, jit * 0.7, layer, pal, 1);
  }
}

// geometry: cx = your middle, fy = your feet
const shellPt = (cx, fy, phi, h, R) => [cx + Math.cos(phi) * R, fy - h + Math.sin(phi) * 2];
const front = (phi) => Math.sin(phi) > 0.15 ? 'front' : 'back';

// the electricity, one list of parts per frame: { grp, layer, pts | dots | ring | aura } (grp = the part, it gets its own colour with SHOCK COLORS on)
function build(items, cx, fy, f) {
  const Y = PAL.yellow;
  // floor rings spreading out, with a halo of sparks round you
  for (let k = 0; k < 3; k++) { const t = ((f + k * 4) % 12) / 12; items.push({ grp: 'r' + k, layer: 'back', ring: [cx, fy, 4 + t * 14, t * 22], pal: Y, dashed: true }); }
  for (let k = 0; k < 10; k++) { const phi = k * 0.63 + f * 0.4, p = shellPt(cx, fy, phi, 3 + hash(f, k) * 24, 11); items.push({ grp: 'h' + (k % 5), layer: front(phi), dots: [[p[0], p[1], hash(f, k + 3) > 0.5 ? '#fcfcfc' : null]], pal: Y }); }
  // a few plasma globe filaments from the floor under you out to a glass shell
  for (let k = 0; k < 4; k++) {
    const phi = (k / 4) * Math.PI * 2 + f * 0.21 + hash(f, k) * 0.5, h = 5 + hash(f, k + 20) * 22, R = 11 + hash(f, k + 40) * 3, e = shellPt(cx, fy, phi, h, R);
    items.push({ grp: 'g' + k, layer: front(phi), pts: jag(cx + (hash(f, k + 60) - 0.5) * 4, fy, e[0], e[1], f * 31 + k, 5, 3), pal: Y, w: 1 });
  }
  // two spirals winding up round your body
  for (let sp = 0; sp < 2; sp++) {
    let prev = null;
    for (let i = 0; i <= 14; i++) {
      const h = (i / 14) * 28, phi = sp * Math.PI + i * 0.62 - f * 0.55, R = 10 + (hash(f, i + sp * 20) - 0.5) * 3, p = shellPt(cx, fy, phi, h, R);
      if (prev) items.push({ grp: 's' + sp, layer: front((phi + prev.phi) / 2), pts: [prev.p, p], pal: Y, w: 1 });
      prev = { p, phi };
    }
  }
  // sparks flying up out of the floor, and short crackles at the feet
  for (let k = 0; k < 22; k++) {
    const life = (f * 2 + k * 5) % 14, t = life / 14, a = hash(k, Math.floor((f * 2 + k * 5) / 14)) * Math.PI, vx = Math.cos(a) * 14, vy = 18 + hash(k, 9) * 8;
    items.push({ grp: 'p' + (k % 6), layer: k % 2 ? 'front' : 'back', dots: [[cx + vx * t * (hash(k, 3) > 0.5 ? 1 : -1) * 0.8, fy - (vy * t - 22 * t * t), t < 0.5 ? '#fcfcfc' : null]], pal: Y });
  }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + hash(f, k), e = [cx + Math.cos(a) * 12, fy + Math.sin(a) * 2 - hash(f, k + 5) * 5]; items.push({ grp: 'c' + k, layer: front(a), pts: jag(cx, fy, e[0], e[1], f * 3 + k, 3, 2), pal: Y, w: 1 }); }
}

function paint(ctx, it, enh) {
  if (it.pts) poly(ctx, it.pts, it.pal, it.w || 1, enh);
  else if (it.dots) for (const d of it.dots) { ctx.fillStyle = d[2] || it.pal.mid; const x = Math.round(d[0]), y = Math.round(d[1]); ctx.fillRect(x, y, 1, 1); ctx.fillStyle = it.pal.glow; ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); if (enh) { ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1); } }
  else if (it.ring) { // a ring on the floor (an ellipse), optionally rising by lift
    const [x, y, r, lift] = it.ring, n = Math.max(10, Math.round(r * 3));
    for (let i = 0; i < n; i++) { if (it.dashed && i % 3 === 2) continue; const a = (i / n) * Math.PI * 2, px = Math.round(x + Math.cos(a) * r), py = Math.round(y - (lift || 0) + Math.sin(a) * r * 0.22); if (enh) { ctx.fillStyle = it.pal.glow; ctx.fillRect(px, py + 1, 1, 1); } ctx.fillStyle = i % 2 ? it.pal.core : it.pal.mid; ctx.fillRect(px, py, 1, 1); }
  } else if (it.aura) { const [x, y, rx, ry] = it.aura; ctx.globalAlpha = 0.2; ctx.fillStyle = it.pal.mid; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}

// you vibrate while the electricity shocks you: 1 px up / down, flipping every 2 ticks (the shock setting must not be OFF)
export function shockOffset(world) {
  if (!(world.shockUntil > world.tickN) || world.shockUntil - world.tickN > 20 || (world.fixes && world.fixes.shock === 'off')) return 0;
  return Math.floor(world.tickN / 2) % 2 ? 1 : -1;
}

// layer: 'back' (before the player's sprite is drawn) or 'front' (after it). COLORFUL: every line flashes through yellow, blue, red and purple on its own
// cycle (its own start colour, speed and direction). With the new sprites the electricity is drawn more finished: a wider second glow, a soft aura round you.
export function drawShock(ctx, world, p, layer = 'front') {
  const mode = world.fixes && world.fixes.shock;
  if (!p || p.dead || !(world.shockUntil > world.tickN) || world.shockUntil - world.tickN > 20 || mode === 'off') return; // (more than 20 ticks ahead = left over from before the clock was reset)
  const f = Math.floor(world.tickN / 2), cx = Math.round(p.x), fy = Math.round(p.y) - 1, items = [], enh = world.version.art !== 'old';
  build(items, cx, fy, f);
  if (enh) items.push({ grp: 'aura', layer: 'back', aura: [cx, fy - 13, 13 + (f % 2), 18], pal: PAL.yellow });
  const GRPS = [...new Set(items.map((q) => q.grp))];
  ctx.save();
  for (const it of items) {
    if (it.layer !== layer) continue;
    if (mode === 'colors') { const i = GRPS.indexOf(it.grp), step = 1 + (i % 2), dir = i % 3 === 2 ? -1 : 1; it.pal = PAL[CYCLE[(((Math.floor(world.tickN / step) * dir + i) % 4) + 4) % 4]]; } // (a new colour every tick or two: quick flashing)
    paint(ctx, it, enh);
  }
  ctx.restore();
}
