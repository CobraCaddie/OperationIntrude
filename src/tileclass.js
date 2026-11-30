// What 8x8 / 16x16 pieces of the room art look like, judged from their colours (the art uses a few NES colours:
// dirt orange, two greens, black, grey...). Shared by tools/build-tileset.mjs and src/tilegen.js.

// 'J' jungle, 'D' dirt, 'M' mixed jungle / dirt, 'S' sky (black, maybe stars), 'O' something else (vehicles, buildings, fences)
// px: RGB bytes
export function classifyTile(px) {
  let d = 0, g = 0, k = 0, x = 0, white = 0;
  const n = px.length / 3;
  for (let i = 0; i < px.length; i += 3) {
    const r = px[i], gr = px[i + 1], b = px[i + 2];
    if (r === 200 && gr === 76 && b === 12) d++;
    else if (gr > r && gr > b) g++;
    else if (r === 0 && gr === 0 && b === 0) k++;
    else if (r > 240 && gr > 240 && b > 240) white++;
    else x++;
  }
  if (x > n * 0.12) return 'O';
  if (g === 0 && d === 0) return 'S';
  const share = d / (d + g + (g > 0 ? k : 0) || 1);
  return share < 0.25 ? 'J' : share > 0.5 ? 'D' : 'M';
}

// the four sides of a 16x16 piece (top, right, bottom, left): 4 letters each (J / D / S / O), one per 4 pixels.
// Two pieces fit side by side when the sides that touch have the same letters.
export function sideProfile(px, size = 16) {
  const seg = (get) => {
    let s = '';
    for (let q = 0; q < size; q += 4) {
      let d = 0, g = 0, k = 0, x = 0;
      for (let i = q; i < q + 4; i++) { const [r, gr, b] = get(i); if (r === 200 && gr === 76 && b === 12) d++; else if (gr > r && gr > b) g++; else if (r === 0 && gr === 0 && b === 0) k++; else x++; }
      s += x >= 2 ? 'O' : d >= 2 && d >= g ? 'D' : g + k >= 2 ? (g === 0 ? 'S' : 'J') : d ? 'D' : 'J';
    }
    return s;
  };
  const at = (x, y) => [px[(y * size + x) * 3], px[(y * size + x) * 3 + 1], px[(y * size + x) * 3 + 2]];
  return [seg((i) => at(i, 0)), seg((i) => at(size - 1, i)), seg((i) => at(i, size - 1)), seg((i) => at(0, i))];
}

export function quadClass(classes) { return classes.join(''); }

// ---- styles. A style decides how pieces are judged, what the mask values of the random fill mean and which colours are the set's own.
const near = (r, g, b, c, tol = 14) => Math.abs(r - c[0]) <= tol && Math.abs(g - c[1]) <= tol && Math.abs(b - c[2]) <= tol;

// the jungle set's own colours (rooms 1 - 9); other pictures can be matched to them
export const JUNGLE_PALETTE = [[0, 0, 0], [200, 76, 12], [0, 80, 0], [0, 148, 0], [188, 188, 188], [116, 116, 116], [124, 8, 0], [136, 112, 0], [252, 252, 252]];

export function nearestColor(r, g, b, palette) {
  let best = palette[0], bd = 1e9;
  for (const c of palette) { const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
}

// 'base': lit green floor (F), floor in shadow (D: dark green only), black (K), walls and everything grey (W), and pieces with something else in them (O)
export function classifyBase(px) {
  let bright = 0, dim = 0, k = 0, grey = 0, x = 0;
  const n = px.length / 3;
  for (let i = 0; i < px.length; i += 3) {
    const r = px[i], gr = px[i + 1], b = px[i + 2];
    if (gr > r + 20 && gr > b) { if (gr > 110) bright++; else dim++; }
    else if (r < 20 && gr < 20 && b < 20) k++;
    else if (Math.abs(r - gr) < 12 && Math.abs(gr - b) < 12) grey++;
    else x++;
  }
  if (x > n * 0.1 || (bright > n * 0.3 && dim < n * 0.12)) return 'O';
  if (grey > n * 0.12 && bright + dim < n * 0.45) return 'W';
  if (bright > n * 0.04) return 'F';
  if (dim > n * 0.04) return 'D';
  return 'K';
}

export const STYLES = {
  jungle: { classify: classifyTile, names: { J: 'jungle', D: 'dirt', S: 'sky' }, mask: { 1: 'J', 2: 'D', 3: 'S' }, mixed: 'M', fillClasses: { jungle: 'J', dirt: 'D', sky: 'S' } },
  base: { classify: classifyBase, names: { F: 'floor', D: 'shade', K: 'dark', W: 'wall' }, mask: { 1: 'F', 2: 'D', 3: 'K' }, mixed: null, fillClasses: { floor: 'F', shade: 'D', dark: 'K' } },
};
