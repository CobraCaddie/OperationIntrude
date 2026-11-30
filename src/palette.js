// ---------------------------------------------------------------------------
// Indexed palettes. Every character (player, guard, ...) has its own palette set
// in data/palettes/<character>.json:
//
//   { "character": "guard",
//     "palettes": { "default": [null, "#181818", ...], "blue": [null, ...] } }
//
// Slot 0 is always transparent (the pink background). Slots 1..N are the colours
// the sprites use. A sprite is stored as a map of slot numbers, so drawing it with
// another palette name recolours it instantly, at any time:
//
//   guard.def.palette = 'blue'            (per guard, set in the guard editor)
//   game.player.palette = 'night'         (swap on the fly from code)
//   guard.setPalette('flash')             (temporary override; setPalette(null) clears it)
//
// Colours missing from a palette fall back to the default palette's colour, and an
// unknown palette name falls back to "default". Edit palettes in /palettes.html.
// ---------------------------------------------------------------------------

export const toHex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

export function parseHex(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h || ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// slots 3, 4, 8 (the green uniform's dark / mid / light in the new art) and 11 (the green of the old art)
// the electric shock (src/shock.js, SHOCK EFFECT on): brighter skin (9, 12) and hair (5, 6), and the uniform (3 / 4 / 8 / 11) in a bright colour. shk0-3 = yellow, red, pink, blue
// (COLORFUL cycles them); shky0 / shky1 = a bright yellow and an even brighter one (YELLOW swaps between them)
const SHOCK_SKIN = { 5: '#a85c18', 6: '#f09858', 9: '#ffe0b8', 12: '#fff0d8' };
export const EXTRA_PLAYER_PALETTES = {
  shk0: { ...SHOCK_SKIN, 3: '#8c6800', 4: '#f8c800', 8: '#fff878', 11: '#fce000' },
  shk1: { ...SHOCK_SKIN, 3: '#900000', 4: '#f82010', 8: '#ff9078', 11: '#ff2818' },
  shk2: { ...SHOCK_SKIN, 3: '#a01868', 4: '#f850b8', 8: '#ffb8e8', 11: '#ff40b0' },
  shk3: { ...SHOCK_SKIN, 3: '#0020a0', 4: '#2890ff', 8: '#a8d8ff', 11: '#30a0ff' },
  shky0: { ...SHOCK_SKIN, 3: '#a88000', 4: '#f8d000', 8: '#fff070', 11: '#f8d800' },
  shky1: { ...SHOCK_SKIN, 3: '#f0d838', 4: '#ffffa0', 8: '#fffff0', 11: '#ffffb8' },
  // the CAMO outfit (a sprite set, assets/sprites/player_camo, made by tools/make-camo.py; picked like a palette): grey; slot 11 is the stripe
  camo: { 3: '#60645c', 4: '#a4a89e', 8: '#cfd2c8', 11: '#3a3d35' },
  // the other camo outfits (sprite sets player_woodland / player_tiger / player_desert; 3 = shading, 4 = base, 8 = highlight, 11 = the pattern colour)
  woodland: { 3: '#2a3a1a', 4: '#6e9040', 8: '#a8c470', 11: '#573418' }, // olive green with brown blotches
  tiger: { 3: '#b8600c', 4: '#e8960e', 8: '#f8c43c', 11: '#6a2e06' }, // orange-yellow with dark rust-brown stripes
  desert: { 3: '#a08256', 4: '#dcbc82', 8: '#f2e0b4', 11: '#8a5428' }, // sand with brown blotches
  p3: { 3: '#0d1953', 4: '#14268a', 8: '#6070c0', 11: '#1030a0' },
  p4: { 3: '#380408', 4: '#5c0c14', 8: '#b06068', 11: '#7c0818' },
  // versus teams (src/versus.js): bright blue and red like the Double Dare teams
  vsblue: { 3: '#0000a8', 4: '#0040f0', 8: '#78a8ff', 11: '#0058f8' },
  vsred: { 3: '#900000', 4: '#e81010', 8: '#ff9090', 11: '#f01818' },
};

// THE LAST BOSS's camo outfits wear the player's camo colours (his pictures put the pattern in slot 11, like tools/make-camo.py)
EXTRA_PLAYER_PALETTES.bosscamo = EXTRA_PLAYER_PALETTES.camo;
EXTRA_PLAYER_PALETTES.bosswoodland = EXTRA_PLAYER_PALETTES.woodland;
EXTRA_PLAYER_PALETTES.bosstiger = EXTRA_PLAYER_PALETTES.tiger;
EXTRA_PLAYER_PALETTES.bossdesert = EXTRA_PLAYER_PALETTES.desert;

// guards for versus (src/versus.js): the same bright blue / red as the players' vsblue / vsred, used only in that mode
export const EXTRA_GUARD_PALETTES = {
  vsblue: {2: '#000080', 3: '#001088', 4: '#0040f0', 5: '#78a8ff', 7: '#0058f8', 9: '#c0d8ff', 10: '#b0d0ff', 12: '#2878ff'},
  vsred: {2: '#780000', 3: '#8c0808', 4: '#e81010', 5: '#ff9090', 7: '#f01818', 9: '#ffd0d0', 10: '#ffb0b0', 12: '#ff3010'},
};
const EXTRA_PALETTES = { player: EXTRA_PLAYER_PALETTES, guard: EXTRA_GUARD_PALETTES };

export class PaletteSet {
  // data = parsed data/palettes/<character>.json, or null (then the sprites' own
  // colours become "default", darkest first).
  constructor(character, data) {
    this.character = character;
    this.palettes = {};
    const src = data && data.palettes;
    if (src && Array.isArray(src.default)) {
      for (const [name, arr] of Object.entries(src)) if (Array.isArray(arr)) this.palettes[name] = arr.slice();
    }
    this.fromFile = Boolean(this.palettes.default);
    if (EXTRA_PALETTES[character] && this.fromFile) { // co-op players 3 and 4 (dark blue / dark maroon, like 'p2' does orange), the versus colours: added unless the file has its own
      for (const [name, swap] of Object.entries(EXTRA_PALETTES[character])) {
        if (this.palettes[name]) continue;
        const arr = this.palettes.default.slice();
        for (const [slot, col] of Object.entries(swap)) if (slot < arr.length) arr[slot] = col;
        this.palettes[name] = arr;
      }
    }
    if (!this.fromFile) this.palettes.default = [null];
    this.palettes.default[0] = null;
    this.added = []; // colours the sprites use that the file didn't list yet
    this._rgb = new Map();
  }

  names() {
    return Object.keys(this.palettes);
  }

  // number of slots including the transparent slot 0
  size() {
    return this.palettes.default.length;
  }

  // ---- building the index from the sprite images ---------------------------
  learn(canvases) {
    if (this.fromFile) return;
    const seen = new Map();
    for (const c of canvases) {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) seen.set(toHex(d[i], d[i + 1], d[i + 2]), [d[i], d[i + 1], d[i + 2]]);
    }
    const sorted = [...seen.entries()].sort((a, b) => luma(a[1]) - luma(b[1]));
    this.palettes.default = [null, ...sorted.map(([hex]) => hex)];
  }

  // canvas -> Sprite made of slot numbers
  index(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    const idx = new Uint8Array(w * h);
    const def = this.palettes.default;
    for (let p = 0; p < idx.length; p++) {
      const o = p * 4;
      if (d[o + 3] < 128) continue;
      const hex = toHex(d[o], d[o + 1], d[o + 2]);
      let slot = def.indexOf(hex);
      if (slot < 0) {
        def.push(hex); // a colour the file doesn't know yet: new slot at the end
        this.added.push(hex);
        slot = def.length - 1;
        this._likeNearest(slot); // the other palettes (hit flash, co-op colours ...) colour it like the nearest known slot
      }
      idx[p] = slot;
    }
    return new Sprite(this, w, h, idx);
  }

  // a slot added after the palettes were made: every other palette gets the colour of the known slot nearest to it (so a new colour flashes / recolours with the rest)
  _likeNearest(slot) {
    const def = this.palettes.default;
    const c = parseHex(def[slot]);
    if (!c) return;
    let best = -1, bd = Infinity;
    for (let i = 1; i < slot; i++) {
      const d = parseHex(def[i]);
      if (!d) continue;
      const dist = (c[0] - d[0]) ** 2 + (c[1] - d[1]) ** 2 + (c[2] - d[2]) ** 2;
      if (dist < bd) { bd = dist; best = i; }
    }
    if (best < 0) return;
    for (const [name, arr] of Object.entries(this.palettes)) {
      if (name === 'default') continue;
      while (arr.length < slot) arr.push(null);
      arr[slot] = arr[best] != null ? arr[best] : def[best];
    }
    this.touch();
  }

  // ---- reading palettes ------------------------------------------------------
  // [null, [r,g,b], ...] for a palette name (cached until the palette changes)
  rgb(name) {
    const key = this.palettes[name] ? name : 'default';
    let out = this._rgb.get(key);
    if (out) return out;
    const def = this.palettes.default;
    const pal = this.palettes[key];
    out = [null];
    for (let i = 1; i < def.length; i++) {
      out.push(parseHex(pal[i] != null ? pal[i] : def[i]) || parseHex(def[i]) || [255, 0, 255]);
    }
    this._rgb.set(key, out);
    return out;
  }

  hex(name, slot) {
    const pal = this.palettes[name] || this.palettes.default;
    return (pal[slot] != null ? pal[slot] : this.palettes.default[slot]) || '#ff00ff';
  }

  // ---- editing (used by the palette editor) ----------------------------------
  touch() {
    this._rgb.clear();
  }

  setColor(name, slot, hex) {
    if (slot < 1 || !parseHex(hex)) return;
    const pal = this.palettes[name];
    if (!pal) return;
    while (pal.length <= slot) pal.push(this.palettes.default[pal.length]);
    pal[slot] = hex.toLowerCase();
    this.touch();
  }

  add(name, fromName = 'default') {
    this.palettes[name] = Array.from({ length: this.size() }, (_, i) => (i === 0 ? null : this.hex(fromName, i)));
    this.touch();
  }

  remove(name) {
    if (name === 'default') return;
    delete this.palettes[name];
    this.touch();
  }

  // every palette padded to the full slot count, ready to save
  toJSON() {
    const palettes = {};
    for (const name of this.names()) {
      palettes[name] = Array.from({ length: this.size() }, (_, i) => (i === 0 ? null : this.hex(name, i).toLowerCase()));
    }
    return { character: this.character, palettes };
  }
}

// A sprite stored as slot numbers; canvas(paletteName) gives the recoloured image.
export class Sprite {
  constructor(set, w, h, idx) {
    this.set = set;
    this.width = w;
    this.height = h;
    this.idx = idx;
    this._cache = new Map(); // palette name -> { rgb, canvas }
  }

  canvas(name = 'default') {
    const rgb = this.set.rgb(name);
    const hit = this._cache.get(name);
    if (hit && hit.rgb === rgb) return hit.canvas;
    const c = makeCanvas(this.width, this.height);
    const g = c.getContext('2d');
    const img = g.createImageData(this.width, this.height);
    const out = img.data;
    for (let p = 0; p < this.idx.length; p++) {
      const col = rgb[this.idx[p]];
      if (!col) continue;
      out[p * 4] = col[0];
      out[p * 4 + 1] = col[1];
      out[p * 4 + 2] = col[2];
      out[p * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this._cache.set(name, { rgb, canvas: c });
    return c;
  }

  mirrored() {
    const idx = new Uint8Array(this.idx.length);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) idx[y * this.width + x] = this.idx[y * this.width + (this.width - 1 - x)];
    }
    return new Sprite(this.set, this.width, this.height, idx);
  }

  // how many pixels use each slot (for the palette editor)
  histogram(n) {
    const h = new Array(n).fill(0);
    for (const v of this.idx) if (v < n) h[v]++;
    return h;
  }
}

// An ordinary image that ignores palettes (the generated placeholder characters).
export class FixedSprite {
  constructor(canvas) {
    this._canvas = canvas;
    this.width = canvas.width;
    this.height = canvas.height;
  }

  canvas() {
    return this._canvas;
  }

  mirrored() {
    const c = makeCanvas(this.width, this.height);
    const g = c.getContext('2d');
    g.translate(this.width, 0);
    g.scale(-1, 1);
    g.drawImage(this._canvas, 0, 0);
    return new FixedSprite(c);
  }

  histogram() {
    return [];
  }
}
