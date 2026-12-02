// ---------------------------------------------------------------------------
// FIRST RUN: the very first time the game starts (no saved settings of any kind) a screen offers three looks:
//   RECOMMENDED  all the new graphics and effects, with SCANLINES on
//   NEW          all the new graphics and effects, scanlines off
//   CLASSIC      old sprites / rooms / HUD, every extra animation, fix and top message switched off
// Each one is an animated PREVIEW (assets/firstrun/<id>.png: a strip of 104 x 80 frames, played forwards and back; made from the real game by
// tools/make-firstrun-previews.cjs, so the sway of the trees and the guard are the real thing).
// Once one is picked, the flag below is saved and the screen never comes back, unless ALL the saved settings of the game are removed
// (clear the browser's site data for the game). A player who already has settings from an older copy is never shown it.
// ---------------------------------------------------------------------------
import { GAME_W, SIDE_PAD, KEYS } from './config.js?v=mx5g0ii5';
import { drawFont, drawFontCentered } from './fontsheet.js?v=mx5g0ii5';
import { loadImage } from './assets.js?v=mx5g0ii5';
import { hudNew, hudPanel } from './hudstyle.js?v=mx5g0ii5';
import { saveVersion, saveFixes, saveMsgOpts, FIX_DEFAULTS, EXTRA_FIXES, MSG_KINDS } from './controls.js?v=mx5g0ii5';
import { saveCrt } from './crt.js?v=mx5g0ii5';
import { setVersion } from './versions.js?v=mx5g0ii5';
import { EXTRA } from './treeanim.js?v=mx5g0ii5';

const TOTAL_W = GAME_W + SIDE_PAD * 2;
const LS_FIRST = 'stealthgame.firstrun.v1';
const PREFIX = 'stealthgame.';

// true only on a start with NO settings at all: the flag is missing and so is every other saved key of the game
export function firstRunNeeded() {
  try {
    if (new URLSearchParams(location.search).has('firstrun')) return true; // (testing: index.html?firstrun)
    if (localStorage.getItem(LS_FIRST)) return false;
    for (let i = 0; i < localStorage.length; i++) if (String(localStorage.key(i)).startsWith(PREFIX)) { localStorage.setItem(LS_FIRST, 'old-settings'); return false; } // (an older copy: its settings stay as they are)
  } catch { return false; /* storage blocked: nothing could be remembered, so never ask */ }
  return true;
}
function markFirstRunDone(id) {
  try { localStorage.setItem(LS_FIRST, id); } catch { /* storage blocked */ }
}

export const FIRST_RUN_PRESETS = [
  { id: 'recommended', label: 'RECOMMENDED', lines: ['ALL THE NEW GRAPHICS AND EFFECTS,', 'WITH SCANLINES ON. THE BEST WAY TO PLAY.'] },
  { id: 'new', label: 'NEW', lines: ['ALL THE NEW GRAPHICS AND EFFECTS,', 'BUT WITH SCANLINES OFF.'] },
  { id: 'classic', label: 'CLASSIC', lines: ['OLD SPRITES, ROOMS AND HUD. NO EXTRA', 'ANIMATIONS, FIXES OR TOP MESSAGES.'] },
];

// what each look sets (everything else is left as it is)
export function presetSettings(id) {
  const classic = id === 'classic';
  const fixes = { ...FIX_DEFAULTS };
  if (classic) {
    for (const k of EXTRA_FIXES) fixes[k] = 'off'; // every extra animation
    Object.assign(fixes, { water: 'grey', traps: 'hole', laser: 'off', jetpack: 'off', night: 'off' }); // every fix: the game as it was drawn
  }
  const msgs = {}; for (const k of MSG_KINDS) msgs[k] = !classic; // the top-of-the-screen messages
  return { version: { art: classic ? 'old' : 'new', rooms: classic ? 'old' : 'new', hud: classic ? 'old' : 'new' }, fixes, msgs, crt: id === 'recommended' ? 'scanlines' : 'off' };
}

// switch the running game to a look and save it (the same keys the OPTIONS screens write)
export async function applyPreset(world, id) {
  const s = presetSettings(id);
  Object.assign(world.version, s.version);
  saveVersion(world.version);
  setVersion(world.version);
  Object.assign(world.fixes, s.fixes);
  saveFixes(world.fixes);
  EXTRA.on = world.fixes.sway !== 'off';
  for (const r of world.rooms.values()) delete r.waterFix;
  Object.assign(world.msgOpts, s.msgs);
  world.ui.show = world.msgOpts;
  saveMsgOpts(world.msgOpts);
  world.crt.setMode(s.crt);
  saveCrt(world.crt.mode);
  await world.reloadArt(); // the sprites of the chosen art
  await world.applyMapSkin(); // the room pictures of the chosen rooms
}

// ---- the screen ----
const PV = { w: 104, h: 80, gap: 9, top: 34 };
let art = null; // id -> picture
export async function loadFirstRunArt() {
  art = {};
  for (const p of FIRST_RUN_PRESETS) art[p.id] = await loadImage(`assets/firstrun/${p.id}.png`);
}
const panelX = (i) => Math.round((TOTAL_W - (PV.w * 3 + PV.gap * 2)) / 2) + i * (PV.w + PV.gap);

export function newFirstRunMenu() {
  return { screen: 'firstrun', index: 0, rects: [], applying: false };
}

function pick(world, m, i) {
  if (m.applying) return;
  m.index = i;
  m.applying = true;
  const id = FIRST_RUN_PRESETS[i].id;
  world.sfx('menuSelect');
  applyPreset(world, id).catch(() => {}).then(() => {
    markFirstRunDone(id);
    world.menu = { screen: 'main', index: 0, rects: [] };
  });
}

export function firstRunUpdate(world, m) {
  if (m.applying) return;
  const inp = world.input;
  const n = FIRST_RUN_PRESETS.length;
  if (inp.pressed(KEYS.left)) { m.index = (m.index + n - 1) % n; world.sfx('menuMove'); }
  if (inp.pressed(KEYS.right)) { m.index = (m.index + 1) % n; world.sfx('menuMove'); }
  if (inp.pressed('Enter') || inp.pressed('PadConfirm') || inp.pressed(KEYS.punch)) pick(world, m, m.index);
}

export function firstRunPointer(world, cx, cy, click) {
  const m = world.menu;
  for (let i = 0; i < FIRST_RUN_PRESETS.length; i++) {
    const x = panelX(i);
    if (cx >= x - 3 && cx < x + PV.w + 3 && cy >= PV.top - 3 && cy < PV.top + PV.h + 17) {
      if (m.index !== i) { m.index = i; world.sfx('menuMove'); }
      if (click) pick(world, m, i);
      return true;
    }
  }
  return true;
}

export function drawFirstRun(ctx, world, m) {
  drawFontCentered(ctx, 'WELCOME! CHOOSE YOUR LOOK', TOTAL_W / 2, 9, '#ffd23f');
  drawFontCentered(ctx, 'YOU CAN CHANGE ANY OF IT LATER IN OPTIONS', TOTAL_W / 2, 20, '#7f8aa3');
  FIRST_RUN_PRESETS.forEach((p, i) => {
    const x = panelX(i), y = PV.top, sel = m.index === i;
    if (hudNew()) hudPanel(ctx, x - 3, y - 3, PV.w + 6, PV.h + 6, { tint: 'blue', r: 1, bw: [1, 1, 1] }); // the same frame as the PREVIEW in OPTIONS
    ctx.fillStyle = sel ? '#ffd23f' : '#3a4560';
    ctx.fillRect(x - 2, y - 2, PV.w + 4, PV.h + 4);
    ctx.fillStyle = '#000'; ctx.fillRect(x, y, PV.w, PV.h);
    const img = art && art[p.id];
    if (img) { // the strip of frames: forwards, then back (about 12 frames a second)
      const n = Math.max(1, Math.floor(img.height / PV.h)), cyc = Math.max(1, n * 2 - 2), k = Math.floor(performance.now() / 83) % cyc, f = k < n ? k : cyc - k;
      ctx.drawImage(img, 0, f * PV.h, PV.w, PV.h, x, y, PV.w, PV.h);
    }
    if (p.id === 'recommended') { // scanlines: every second row a little darker (the real filter does this over the whole screen)
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let r = 1; r < PV.h; r += 2) ctx.fillRect(x, y + r, PV.w, 1);
    }
    if (!sel) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y, PV.w, PV.h); }
    drawFontCentered(ctx, p.label, x + PV.w / 2, y + PV.h + 7, sel ? '#ffd23f' : '#9aa7c0');
  });
  const cur = FIRST_RUN_PRESETS[m.index];
  cur.lines.forEach((l, i) => drawFontCentered(ctx, l, TOTAL_W / 2, 142 + i * 11, '#d8e0f0'));
  drawFontCentered(ctx, m.applying ? 'LOADING PICTURES...' : 'LEFT OR RIGHT: LOOK   ENTER: OK', TOTAL_W / 2, 176, m.applying ? '#7fd99a' : '#7f8aa3');
}
