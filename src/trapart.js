// Floor trap pictures (assets/sprites/traps/, made by tools/make-trap-pics.py). A trap has a palette: green (default),
// green2 (the same, without the dark first column of tiles) or grey. The floor is the picture before and while the trap
// grows; with GRAPHICS -> TRAPS = BRICKS the erased square shows the bricks picture (green bricks for both greens, grey for grey).
// The SNOW map skin uses the snow/ copies (the colours of the winter rooms).
export const TRAP_PALETTES = ['green', 'green2', 'grey'];
export const TRAP_PAL_LABELS = { green: 'green', green2: 'green 2', grey: 'grey' };
const NAMES = ['green', 'green2', 'grey', 'bricks_green', 'bricks_grey'];
const art = {};
export async function loadTrapArt(loadImageFile) {
  for (const n of NAMES) {
    art[n] = await loadImageFile(`assets/sprites/traps/${n}.png`);
    art[`snow/${n}`] = await loadImageFile(`assets/sprites/traps/snow/${n}.png`);
    art[`new/${n}`] = await loadImageFile(`assets/sprites/traps/new/${n}.png`) || art[n]; // ROOMS NEW (tools/make-new-traps.py)
    art[`new/snow/${n}`] = await loadImageFile(`assets/sprites/traps/new/snow/${n}.png`) || art[`snow/${n}`];
  }
}
export const trapPal = (it) => (TRAP_PALETTES.includes(it.trapPal) ? it.trapPal : 'green');
export const trapFloor = (it, snow, nu) => art[`${nu ? 'new/' : ''}${snow ? 'snow/' : ''}${trapPal(it)}`] || null;
export const trapBricks = (it, snow, nu) => art[`${nu ? 'new/' : ''}${snow ? 'snow/' : ''}bricks_${trapPal(it) === 'grey' ? 'grey' : 'green'}`] || null;

// ROOMS NEW: the room pictures are lit by position (darker toward the corners, a little lift in the middle: tools/newrooms/reshade.py vignette()), but the
// floor trap pictures were flat, so the trap square showed up as a lighter / different square. litPic() applies the SAME lighting to a trap picture
// for the place it is drawn at (x0, y0 = its top left in the 256x192 room), so it matches the floor around it exactly.
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const lit = new WeakMap();
export function litPic(pic, x0, y0, W = 256, H = 192) {
  if (!pic || !pic.width) return pic;
  let m = lit.get(pic); if (!m) { m = new Map(); lit.set(pic, m); }
  const key = `${x0},${y0}`; if (m.has(key)) return m.get(key);
  const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const xx = x0 + x, yy = y0 + y, i = (y * c.width + x) * 4;
    if (!d[i + 3]) continue;
    const bay = BAYER[((yy % 4) + 4) % 4][((xx % 4) + 4) % 4] / 16;
    const r = Math.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / 1.414;
    const tt = Math.min(1, Math.max(0, (r - 0.5) / 0.5));
    let f = 1 - 0.11 * Math.floor(tt * 2 + bay);
    const gl = Math.min(1, Math.max(0, (0.55 - r) / 0.55));
    if (Math.floor(gl + bay) > 0) f *= 1.12;
    for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.max(0, Math.floor(d[i + k] * f)));
  }
  g.putImageData(im, 0, 0);
  m.set(key, c);
  return c;
}
