import { loadTrapArt } from './trapart.js?v=mx5g0ii5';
import { loadCardboardArt } from './cardboard.js?v=mx5g0ii5';
import { loadGrenadeArt } from './grenade.js?v=mx5g0ii5';
import { ITEM_SPRITE_IDS, WEAPON_SPRITE_IDS, setItemSprites, setMenuSprites, setPrisonerBase } from './inventory.js?v=mx5g0ii5';
import { setGasFrames } from './gas.js?v=mx5g0ii5';
import { CHARACTERS, DIRS, FRAMES, KEY_TOLERANCE, SHOTGUN_PALETTE } from './config.js?v=mx5g0ii5';
import { drawText, textWidth } from './font.js?v=mx5g0ii5';
import { PaletteSet, FixedSprite } from './palette.js?v=mx5g0ii5';
import { VERSION } from './versions.js?v=mx5g0ii5';
import { buildP98 } from './looks.js?v=mx5g0ii5';

// ---------------------------------------------------------------------------
// Image loading
// ---------------------------------------------------------------------------

// Resolves to the image, or null if it doesn't exist (never rejects).
export async function loadImage(url) {
  // ART: OLD: a picture under assets/sprites/ comes from assets/old/sprites/ when that exists (see versions.js)
  if (VERSION.art === 'old' && url.startsWith('assets/sprites/')) {
    const o = await loadImageFile(`assets/old/${url.slice(7)}`);
    if (o) return o;
  }
  return loadImageFile(url);
}

function loadImageFile(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    // the play-only build (tools/build-play.mjs) carries its images inline
    const baked = window.__BUILD && window.__BUILD.assets;
    if (baked && !baked[url]) return resolve(null);
    img.src = baked ? baked[url] : url;
  });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------------------------------------------------------------------------
// Pink background -> transparency (sprites only)
// ---------------------------------------------------------------------------
// The top-left pixel is taken as the background colour. If it looks pink/magenta,
// every pixel within KEY_TOLERANCE of it becomes transparent. Images that
// already have transparency are left alone.
// The crosshair is white on pink, but its top-left pixel is white: key out the pink itself.
export function keyOutMagenta(img) {
  const c = makeCanvas(img.width, img.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  try {
    const data = g.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 2] > 200 && d[i + 1] < 140) d[i + 3] = 0;
    g.putImageData(data, 0, 0);
  } catch { /* leave as is */ }
  return c;
}

// a picture whose see-through colour is plain green (0,148,0) (the electric panel has pink in it)
export function keyOutGreen(img) {
  const c = makeCanvas(img.width, img.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  try {
    const data = g.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) if (d[i] === 0 && d[i + 1] === 148 && d[i + 2] === 0) d[i + 3] = 0;
    g.putImageData(data, 0, 0);
  } catch { /* leave as is */ }
  return c;
}

export function keyOutPink(img, name = '') {
  const c = makeCanvas(img.width, img.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);

  let data;
  try {
    data = g.getImageData(0, 0, c.width, c.height);
  } catch {
    return c;
  }
  const d = data.data;
  if (d[3] < 255) return c; // already transparent
  // the key is the top-left pixel; when that one is a sprite pixel (e.g. an ear tip) another corner's pink is used
  let ki = 0;
  for (const [cx, cy] of [[0, 0], [c.width - 1, c.height - 1], [c.width - 1, 0], [0, c.height - 1]]) {
    const j = (cy * c.width + cx) * 4;
    if (d[j] > 150 && d[j + 2] > 100 && d[j + 1] < d[j] - 30) { ki = j; break; }
  }
  const [kr, kg, kb] = [d[ki], d[ki + 1], d[ki + 2]];

  const pinkish = kr > 150 && kb > 100 && kg < kr - 30;
  if (!pinkish) {
    console.warn(`[sprites] ${name}: top-left pixel is not pink (${kr},${kg},${kb}); left as is.`);
    return c;
  }
  for (let i = 0; i < d.length; i += 4) {
    if (
      Math.abs(d[i] - kr) <= KEY_TOLERANCE &&
      Math.abs(d[i + 1] - kg) <= KEY_TOLERANCE &&
      Math.abs(d[i + 2] - kb) <= KEY_TOLERANCE
    ) {
      d[i + 3] = 0;
    }
  }
  g.putImageData(data, 0, 0);
  return c;
}

// ---------------------------------------------------------------------------
// Placeholder characters (used until real sprites are dropped in)
// ---------------------------------------------------------------------------
function makePlaceholder(colors, dir, frame, armed) {
  const W = 16;
  const H = 24;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const r = (col, x, y, w, h) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };

  // legs (walk frames lift alternate feet)
  const lift1 = frame === 'walk1' ? 2 : 0;
  const lift2 = frame === 'walk2' ? 2 : 0;
  r('#222', 5, 17, 3, 7 - lift1);
  r('#222', 9, 17, 3, 7 - lift2);
  // torso + arms
  r(colors.body, 4, 10, 8, 8);
  r(colors.accent, 3, 11, 1, 6);
  r(colors.accent, 12, 11, 1, 6);
  // head
  r(colors.skin, 5, 2, 6, 8);
  if (dir === 'up') {
    r(colors.hair, 5, 2, 6, 7);
  } else if (dir === 'down') {
    r(colors.hair, 5, 2, 6, 3);
    r('#111', 6, 6, 1, 1);
    r('#111', 9, 6, 1, 1);
  } else if (dir === 'left') {
    r(colors.hair, 7, 2, 4, 6);
    r(colors.hair, 5, 2, 2, 2);
    r('#111', 5, 6, 1, 1);
  } else {
    r(colors.hair, 5, 2, 4, 6);
    r(colors.hair, 9, 2, 2, 2);
    r('#111', 10, 6, 1, 1);
  }
  if (armed) {
    g.fillStyle = '#1a1a1a';
    if (dir === 'down') g.fillRect(11, 13, 3, 5);
    else if (dir === 'up') g.fillRect(2, 12, 3, 5);
    else if (dir === 'left') g.fillRect(0, 13, 5, 2);
    else g.fillRect(11, 13, 5, 2);
  }
  return c;
}

// ---------------------------------------------------------------------------
// Character sprite sets
// ---------------------------------------------------------------------------
// sprites[character][set][dir][frame] -> drawable (canvas)
function resolveSet(raw, colors, armed, label, report) {
  const out = {};
  const opposite = { left: 'right', right: 'left' };
  let realCount = 0;
  for (const dir of DIRS) {
    out[dir] = {};
    for (const frame of FRAMES) {
      let s = raw[`${dir}_${frame}`];
      if (s) realCount++;
      // right <-> left mirror, same frame
      if (!s && opposite[dir] && raw[`${opposite[dir]}_${frame}`]) {
        s = raw[`${opposite[dir]}_${frame}`].mirrored();
      }
      // up/down: missing 2nd walk frame is the 1st one flipped horizontally
      if (!s && frame === 'walk2' && raw[`${dir}_walk1`]) s = raw[`${dir}_walk1`].mirrored();
      // missing walk frame -> standing frame of the same direction
      if (!s && frame !== 'stand') {
        s = raw[`${dir}_stand`] || (opposite[dir] && raw[`${opposite[dir]}_stand`] && raw[`${opposite[dir]}_stand`].mirrored());
      }
      if (!s) s = new FixedSprite(makePlaceholder(colors, dir, frame, armed));
      out[dir][frame] = s;
    }
  }
  if (realCount === 0) report.placeholder.push(label);
  else if (realCount < DIRS.length * FRAMES.length) report.partial.push(`${label} (${realCount}/${DIRS.length * FRAMES.length})`);
  return out;
}

// paletteData = { player: <data/palettes/player.json or null>, guard: ... }
export async function loadSprites(paletteData = {}) {
  const sprites = {};
  const report = { placeholder: [], partial: [] };
  for (const [key, def] of Object.entries(CHARACTERS)) {
    sprites[key] = { extra: {} };
    // 1) load every file of every set
    const raws = {};
    for (const set of def.sets) {
      const raw = (raws[set] = {});
      await Promise.all(
        DIRS.flatMap((dir) =>
          FRAMES.map(async (frame) => {
            const rel = def.files ? def.files(set, dir, frame) : `${set}/${dir}_${frame}.png`;
            if (!rel) return;
            const url = `${def.folder}/${rel}`;
            const img = await loadImage(url);
            if (img) raw[`${dir}_${frame}`] = keyOutPink(img, url);
          })
        )
      );
    }
    // 2) one-off sprites (punch, death, ...)
    await Promise.all(
      Object.entries(def.extras || {}).map(async ([name, rel]) => {
        const url = `${def.folder}/${rel}`;
        const img = await loadImage(url);
        if (img) sprites[key].extra[name] = keyOutPink(img, url);
      })
    );
    // 3) index every image against this character's palette
    const pset = new PaletteSet(key, paletteData[key]);
    pset.learn([...Object.values(raws).flatMap((r) => Object.values(r)), ...Object.values(sprites[key].extra)]);
    for (const r of Object.values(raws)) for (const k of Object.keys(r)) r[k] = pset.index(r[k]);
    for (const k of Object.keys(sprites[key].extra)) sprites[key].extra[k] = pset.index(sprites[key].extra[k]);
    sprites[key].palette = pset;
    if (pset.fromFile && pset.added.length) {
      console.info(`[palettes] ${key}: ${pset.added.length} colour(s) in the sprites are not in data/palettes/${key}.json yet; open palettes.html and save to add them.`);
    }
    // 4) build the sets; an empty set borrows its fallback set
    for (const set of def.sets) {
      if (!Object.keys(raws[set]).length && def.fallback && def.fallback[set]) continue; // borrow fallback set
      sprites[key][set] = resolveSet(raws[set], def.colors, set === 'armed', `${key}/${set}`, report);
    }
    for (const set of def.sets) {
      if (!sprites[key][set]) sprites[key][set] = sprites[key][def.fallback[set]];
    }
    // 5) looks that are another set of pictures (the player's camo outfit, THE LAST BOSS): same files in another folder (or the variant's own `files` / `extras`), indexed with the SAME palette set
    for (const [vname, vspec] of Object.entries(def.variants || {})) {
      if (vspec && vspec.build === 'p98') continue; // made below, after all the others
      const vfolder = typeof vspec === 'string' ? vspec : vspec.folder;
      const vfiles = (vspec && vspec.files) || def.files;
      const vextras = (vspec && vspec.extras) || def.extras;
      const vraws = {};
      const vextra = {};
      for (const set of def.sets) {
        const raw = (vraws[set] = {});
        await Promise.all(DIRS.flatMap((dir) => FRAMES.map(async (frame) => {
          const rel = vfiles ? vfiles(set, dir, frame) : `${set}/${dir}_${frame}.png`;
          if (!rel) return;
          const url = `${vfolder}/${rel}`;
          const img = await loadImage(url);
          if (img) raw[`${dir}_${frame}`] = pset.index(keyOutPink(img, url));
        })));
      }
      await Promise.all(Object.entries(vextras || {}).map(async ([name, rel]) => {
        const url = `${vfolder}/${rel}`;
        const img = await loadImage(url);
        if (img) vextra[name] = pset.index(keyOutPink(img, url));
      }));
      if (!Object.values(vraws).some((r) => Object.keys(r).length)) continue; // no pictures: the look is not offered (the player keeps the normal ones)
      const variant = { extra: { ...sprites[key].extra, ...vextra } };
      for (const set of def.sets) {
        if (vspec && vspec.armedLikeUnarmed && set === 'armed' && !Object.keys(vraws.armed).length) continue; // (borrowed below)
        variant[set] = resolveSet(vraws[set], def.colors, set === 'armed', `${key}/${vname}/${set}`, report);
      }
      if (!variant.armed) variant.armed = variant.unarmed;
      (sprites[key].variants = sprites[key].variants || {})[vname] = variant;
    }
    if (def.variants && def.variants.p98) (sprites[key].variants = sprites[key].variants || {}).p98 = buildP98(sprites[key]);
  }
  // UI marker shown beside a guard while you are "dealing with them" (alert grace)
  const alertUrl = 'assets/sprites/ui/alert.png';
  const alertImg = await loadImage(alertUrl);
  // the 2x2 bullet has no pink background, so it is used as-is (flipped when drawn)
  const bulletImg = await loadImage('assets/sprites/ui/bullet.png');
  const xcvrImg = await loadImage('assets/sprites/ui/transceiver.png'); // pause screen picture (no transparency)
  const xcvrNewImg = await loadImage('assets/sprites/ui/transceiver_new.png'); // HUD NEW: the upgraded picture (tools/make-new-transceiver.py)
  // item pictures. ART NEW: floor pick-ups use the menu pictures (assets/sprites/menu/<id>.png, else assets/sprites/items|weapons/<id>.png).
  // ART OLD: floor pick-ups use the old pictures (assets/old/sprites/items|weapons/<id>.png) and fall back to the new ones.
  // The MENUS (equipment / weapon screens, right-hand boxes) ALWAYS use the new pictures, whatever ART is set to.
  const keyed = (id, img) => (id === 'panel' ? keyOutGreen(img) : id.startsWith('arrow') || id.startsWith('door') ? keyOutMagenta(img) : img); // arrows and doors have a pink background
  const oldArt = VERSION.art === 'old';
  const items = {};
  const menuItems = {};
  for (const id of [...ITEM_SPRITE_IDS, ...WEAPON_SPRITE_IDS]) {
    const isWeapon = WEAPON_SPRITE_IDS.includes(id);
    const dir = isWeapon ? 'weapons' : 'items';
    const base = await loadImageFile(`assets/sprites/${dir}/${id}.png`);
    const menu = await loadImageFile(`assets/sprites/menu/${id}.png`);
    const old = oldArt ? await loadImageFile(`assets/old/sprites/${dir}/${id}.png`) : null;
    const floor = old || menu || base;
    if (floor) items[id] = keyed(id, floor);
    const mpic = menu || base;
    if (mpic) menuItems[id] = keyed(id, mpic);
  }
  await loadTrapArt(loadImageFile);
  await loadGrenadeArt();
  await loadCardboardArt(loadImage, keyOutPink); // (loadImage: ART OLD uses assets/old/sprites/...)
  const pr = {};
  let prOld = false;
  for (const n of [1, 2, 3]) { // ART OLD: assets/old/sprites/prisoner/ (4 colours: the clothes are one grey) when all three exist
    const o = oldArt ? await loadImageFile(`assets/old/sprites/prisoner/0${n}.png`) : null;
    const im = o || await loadImageFile(`assets/sprites/prisoner/0${n}.png`);
    if (im) pr[n] = keyOutMagenta(im);
    if (o && n === 1) prOld = true;
  }
  setPrisonerBase(pr, prOld);
  const gs = {};
  for (const n of [1, 2]) { const im = await loadImageFile(`assets/sprites/gas/0${n}.png`); if (im) gs[n] = keyOutMagenta(im); }
  setGasFrames(gs);
  if (pr[1]) items.prisoner = pr[1]; // (its box in the item editor)
  setItemSprites(items);
  setMenuSprites(menuItems);
  const crossUrl = 'assets/sprites/ui/crosshair.png';
  const crossImg = await loadImage(crossUrl);
  const retUrl = 'assets/sprites/ui/return.png';
  const retImg = await loadImage(retUrl);
  // z's drawn beside a sleeping guard: three pictures on one sheet (small, medium, large), cut out here;
  // dx / dy = where each one sits from the guard's feet (measured from the room 5 footage)
  const zzzUrl = 'assets/sprites/ui/zzz.png';
  const zzzImg = await loadImage(zzzUrl);
  let zzz = null;
  if (zzzImg) {
    const sheet = keyOutPink(zzzImg, zzzUrl);
    const cut = (x, y, w, h, dx, dy) => {
      const c = makeCanvas(w, h);
      c.getContext('2d').drawImage(sheet, x, y, w, h, 0, 0, w, h);
      return { img: c, dx, dy };
    };
    zzz = { small: cut(6, 6, 3, 3, -7, -32), medium: cut(12, 1, 8, 8, -12, -37), large: cut(23, 1, 16, 15, -22, -47) };
  }
  const rollerFrames = [];
  for (const n of [1, 2]) { const im = await loadImage(`assets/sprites/enemies/roller/0${n}.png`); if (im) rollerFrames.push(keyOutMagenta(im)); }
  const sgFrames = [];
  for (const n of [1, 2, 3, 4]) { const im = await loadImage(`assets/sprites/enemies/shotgun/0${n}.png`); if (im) sgFrames.push(keyOutMagenta(im)); }
  const sgBul = [];
  for (const n of [1, 2, 3, 4]) { const im = await loadImage(`assets/sprites/enemies/shotgun/bullet${n}.png`); if (im) sgBul.push(keyOutMagenta(im)); }
  sprites.shotgun = sgFrames.length === 4 ? { frames: sgFrames, alt: await shotgunAlt(sgFrames, loadImage), bullets: sgBul.length >= 3 ? sgBul : null } : null;
  sprites.roller = rollerFrames.length === 2 ? { frames: rollerFrames } : null;
  sprites.ui = { zzz, cross: crossImg ? keyOutMagenta(crossImg) : null, ret: retImg ? keyOutPink(retImg, retUrl) : null, alert: alertImg ? keyOutPink(alertImg, alertUrl) : null, bullet: bulletImg || null, transceiver: xcvrImg || null, transceiverNew: xcvrNewImg || null };
  if (report.placeholder.length) console.info('[sprites] using placeholders for:', report.placeholder.join(', '));
  if (report.partial.length) console.info('[sprites] partially loaded:', report.partial.join(', '));
  return sprites;
}

// palette = the palette name to draw with (see src/palette.js)
export function drawSprite(ctx, spr, x, y, palette = 'default') {
  ctx.drawImage(spr.canvas(palette), Math.round(x - spr.width / 2), Math.round(y - spr.height));
}

// ---------------------------------------------------------------------------
// Placeholder room background (used when assets/maps/room_N.png is missing)
// ---------------------------------------------------------------------------
export function makePlaceholderBg(id, w, h, name = '') {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  for (let y = 0; y < h; y += 16) {
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = ((x + y) / 16) % 2 === 0 ? '#2c3b30' : '#304235';
      g.fillRect(x, y, 16, 16);
    }
  }
  const label = String(id);
  const scale = 8;
  g.save();
  g.globalAlpha = 0.22;
  g.translate(Math.round(w / 2 - (textWidth(label) * scale) / 2), Math.round(h / 2 - (5 * scale) / 2));
  g.scale(scale, scale);
  drawText(g, label, 0, 0, '#fff');
  g.restore();
  drawText(g, `ROOM ${id}${name ? ' - ' + name : ''}`, 4, h - 8, '#8fa596');
  drawText(g, 'PLACEHOLDER - ADD ASSETS/MAPS/ROOM_' + id + '.PNG', 4, h - 15, '#6d8274');
  return c;
}

// the shotgun boss's colours off easy. New art: his own pictures alt01-04.png (brown pants, drawn by you). Old art (it has #fcd8a8): the whole
// picture is recoloured with SHOTGUN_PALETTE.oldArt in config.js
async function shotgunAlt(frames, load) {
  const isOld = (c) => {
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] === 0xfc && d[i + 1] === 0xd8 && d[i + 2] === 0xa8) return true;
    return false;
  };
  if (frames.length === 4 && isOld(frames[0]) || frames.length === 4 && frames.some(isOld)) return frames.map(recolorShotgun);
  const alt = [];
  for (const n of [1, 2, 3, 4]) { const im = await load(`assets/sprites/enemies/shotgun/alt0${n}.png`); alt.push(im ? keyOutMagenta(im) : frames[n - 1]); }
  return alt;
}
function recolorShotgun(c) {
  const out = makeCanvas(c.width, c.height);
  const g = out.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  const hex = (i) => '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = SHOTGUN_PALETTE.oldArt.map[hex(i)];
    if (to) { d[i] = parseInt(to.slice(1, 3), 16); d[i + 1] = parseInt(to.slice(3, 5), 16); d[i + 2] = parseInt(to.slice(5, 7), 16); }
  }
  g.putImageData(data, 0, 0);
  return out;
}
