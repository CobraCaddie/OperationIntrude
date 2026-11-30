// TEST: the new intro picture's sun slowly sets, and the picture darkens as it goes (graphics NEW only).
// No pixel reads per frame (those stall the audio): the sky mask is worked out once; each frame is
// built from canvas draws only (multiply layers for the darkening, a masked canvas for the sun).
const W = 256, H = 192;
const SUN = { x: 146, y0: 90, y1: 106, core: 7, halo: 12 }; // the sun's centre moves from y0 down to y1 (where the picture's own baked glow sits)
const DARK = { sky: [96, 52, 140], land: [132, 112, 168] }; // multiply colours at full darkness (skyline: orange turns deep purple)
const FULL = 0.85; // how far (0..1) the darkness goes by the end of the scene
let skyMask = null, work = null, layer = null, sunC = null, sunG = null, wg = null, lg = null;

function cv() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

function setup(pic) {
  const a = cv(), g = a.getContext('2d', { willReadFrequently: true });
  g.drawImage(pic, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  const hor = new Int16Array(W); // per column: the first row of the mountains (below it is not sky)
  for (let x = 0; x < W; x++) {
    let y = 80; // (clouds are thin: the mountains are the first spot with a long run of non-sky pixels)
    const dark = (yy) => Math.max(d[(yy * W + x) * 4], d[(yy * W + (x ^ 1)) * 4]) < 235; // (the picture's columns alternate in colour: look at the pair)
    while (y < 130 && !(dark(y) && dark(y + 1) && dark(y + 2) && dark(y + 3) && dark(y + 4) && dark(y + 5) && dark(y + 6) && dark(y + 7))) y++;
    hor[x] = y;
  }
  skyMask = cv(); const mg = skyMask.getContext('2d');
  const md = mg.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (y < hor[x]) { md.data[i] = md.data[i + 1] = md.data[i + 2] = 255; md.data[i + 3] = 255; }
  }
  mg.putImageData(md, 0, 0);
  work = cv(); wg = work.getContext('2d');
  layer = cv(); lg = layer.getContext('2d');
  sunC = cv(); sunG = sunC.getContext('2d');
}

const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// pic = the (maybe tree-animated) background, p = 0..1 progress through the scene. Returns a canvas to draw.
export function sunsetBg(pic, srcPic, p) {
  if (!pic) return pic;
  if (!skyMask) setup(srcPic || pic);
  const e = p * p * (3 - 2 * p), k = e * FULL;
  wg.globalCompositeOperation = 'source-over';
  wg.drawImage(pic, 0, 0);
  // darkening: the sky takes the strong colour, the land a light touch
  wg.globalCompositeOperation = 'multiply';
  wg.fillStyle = rgb(mix([255, 255, 255], DARK.land, k)); wg.fillRect(0, 0, W, H);
  lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, W, H);
  lg.fillStyle = rgb(mix([255, 255, 255], DARK.sky, k)); lg.fillRect(0, 0, W, H);
  lg.globalCompositeOperation = 'destination-in'; lg.drawImage(skyMask, 0, 0);
  wg.drawImage(layer, 0, 0);
  // the sun: a halo, then the core; it reddens as it sinks, and shows only in front of the sky
  const cy = Math.round(lerp(SUN.y0, SUN.y1, e)), red = Math.min(1, k * 1.25);
  sunG.globalCompositeOperation = 'source-over'; sunG.clearRect(0, 0, W, H);
  const disc = (r, col, dither) => {
    sunG.fillStyle = rgb(col);
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y));
      if (!dither) { sunG.fillRect(SUN.x - hw, cy + y, hw * 2 + 1, 1); continue; }
      for (let x = -hw; x <= hw; x++) if (((x + y) & 1) === 0) sunG.fillRect(SUN.x + x, cy + y, 1, 1);
    }
  };
  disc(SUN.halo, mix([254, 208, 120], [120, 34, 86], red), true);
  disc(SUN.halo - 3, mix([255, 232, 160], [170, 46, 76], red), false);
  disc(SUN.core, mix([255, 250, 214], [206, 66, 66], red), false);
  sunG.globalCompositeOperation = 'destination-in'; sunG.drawImage(skyMask, 0, 0);
  wg.globalCompositeOperation = 'source-over';
  // (the sun is drawn before the darkening multiply would dim it: so draw it after, with its own redder colour)
  wg.globalAlpha = 1 - 0.3 * e; wg.drawImage(sunC, 0, 0); wg.globalAlpha = 1; // (it also blends into the sky a little as it goes)
  return work;
}
