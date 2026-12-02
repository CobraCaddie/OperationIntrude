// EXTRA ANIM, gas rooms: a very mild wavy sway of the open floor plus a slowly drifting sickly yellow-green mist over it (crates, walls and the like stay still).
// The gas clouds themselves (gas.js) are still drawn on top. The option GAS MIST in OPTIONS > GRAPHICS turns it off. Lab: tools/gaslab.js.
import { EXTRA } from './treeanim.js?v=mx5f0jo2';
import { isGasRoom } from './gas.js?v=mx5f0jo2';

const TAU = Math.PI * 2, T = 360, TINT = [176, 204, 84], AMP = 0.12, WAVE = 0.9, STEP = 2;
const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 144665) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; };
const sm = (t) => t * t * (3 - 2 * t);
function vn(x, y, z, px, pz, s) { // value noise, periodic in x and time
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = sm(x - x0), fy = sm(y - y0), fz = sm(z - z0);
  const H = (a, b, c) => hash(((a % px) + px) % px, b, ((c % pz) + pz) % pz, s); const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(H(x0, y0, z0), H(x0 + 1, y0, z0), fx), l(H(x0, y0 + 1, z0), H(x0 + 1, y0 + 1, z0), fx), fy), l(l(H(x0, y0, z0 + 1), H(x0 + 1, y0, z0 + 1), fx), l(H(x0, y0 + 1, z0 + 1), H(x0 + 1, y0 + 1, z0 + 1), fx), fy), fz);
}

function build(room) {
  const w = room.bg.width, h = room.bg.height, floor = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy += 8) for (let cx = 0; cx < w; cx += 8) {
    if (room.collision && room.collision.blocked(cx, cy, cx + 8, cy + 8)) continue;
    for (let y = cy; y < Math.min(h, cy + 8); y++) for (let x = cx; x < Math.min(w, cx + 8); x++) floor[y * w + x] = 1;
  }
  const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room.bg, 0, 0);
  return { bg: room.bg, w, h, floor, oc, ocT: -999, base: g.getImageData(0, 0, w, h).data };
}

function floorLayer(st, t) { // the open floor, swayed sideways in slow bands that creep upward, with two drifting layers of soft mist blobs on it
  const { w, h, floor, oc, base } = st, g = oc.getContext('2d'), im = g.createImageData(w, h), d = im.data, ph = t / T;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!floor[i]) continue;
    const patch = 0.35 + 0.9 * vn(x / 48, y / 36, ph * 2, 6, 2, 61);
    const w1 = Math.sin(TAU * (y / 26 - 2 * ph) + 3 * vn(x / 44, y / 30, 0, 6, 1, 62));
    let sx = x + Math.round(WAVE * patch * w1); if (sx < 0) sx = 0; else if (sx >= w) sx = w - 1; if (!floor[y * w + sx]) sx = x;
    const s = (y * w + sx) * 4; let r = base[s], gg = base[s + 1], b = base[s + 2];
    const m1 = vn((x - 256 * ph) / 42, y / 30, ph * 2, 7, 2, 71), m2 = vn((x + 256 * ph) / 28, y / 22 + 0.5, ph * 2, 10, 2, 72);
    const k = (Math.max(0, Math.min(1, (m1 - 0.42) * 2.2)) * 0.7 + Math.max(0, Math.min(1, (m2 - 0.5) * 2.2)) * 0.3) * AMP;
    r += (TINT[0] - r) * k; gg += (TINT[1] - gg) * k; b += (TINT[2] - b) * k;
    d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

export function drawGasMist(ctx, world, room, key = 'gasMist') {
  if (world.editor || !isGasRoom(room) || !room.bg || (world.fixes && world.fixes.gas === 'off')) return;
  let st = room[key]; if (!st || st.bg !== room.bg) st = room[key] = build(room);
  const t = world.tickN % T;
  if (Math.abs(t - st.ocT) >= STEP || t < st.ocT) { floorLayer(st, t); st.ocT = t; }
  ctx.drawImage(st.oc, 0, 0);
}
