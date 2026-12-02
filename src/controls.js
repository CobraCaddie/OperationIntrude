// ---------------------------------------------------------------------------
// Control bindings: defaults from ACTIONS (src/config.js), overrides stored in the browser.
//   { keys: { punch: 'KeyA', ... }, pad: { punch: 2, ... } }     (null = unbound)
// ---------------------------------------------------------------------------
import { ACTIONS } from './config.js?v=mx5g0ii5';

const LS_KEY = 'stealthgame.controls.v1';

export function defaultControls() {
  const keys = {};
  const pad = {};
  for (const [n, a] of Object.entries(ACTIONS)) { keys[n] = a.key; pad[n] = a.pad; }
  return { keys, pad };
}

export function loadControls() {
  const c = defaultControls();
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY));
    if (d && typeof d === 'object') {
      for (const n of Object.keys(ACTIONS)) {
        if (d.keys && (typeof d.keys[n] === 'string' || d.keys[n] === null)) c.keys[n] = d.keys[n];
        if (d.pad && (Number.isInteger(d.pad[n]) || d.pad[n] === null)) c.pad[n] = d.pad[n];
      }
    }
  } catch { /* defaults */ }
  return c;
}

export function saveControls(c) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(c));
  } catch { /* storage blocked */ }
}

// short names for the menus (the menu font has letters, digits and a few marks only)
export function keyName(code) {
  if (!code) return 'NONE';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `NUM ${code.slice(6)}`;
  return code.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
}

export const padName = (i) => (i === null || i === undefined ? 'NONE' : `BUTTON ${i + 1}`);

// ---- volume settings (percent), saved in the browser too -----------------------------------------
const LS_AUDIO = 'stealthgame.audio.v1';
export const DEFAULT_AUDIO = { music: 100, sfx: 100 };

export function loadAudio() {
  const a = { ...DEFAULT_AUDIO };
  try {
    const d = JSON.parse(localStorage.getItem(LS_AUDIO));
    if (d && typeof d === 'object') for (const k of Object.keys(a)) if (Number.isFinite(d[k])) a[k] = Math.max(0, Math.min(100, Math.round(d[k])));
  } catch { /* defaults */ }
  return a;
}

export function saveAudio(a) {
  try {
    localStorage.setItem(LS_AUDIO, JSON.stringify(a));
  } catch { /* storage blocked */ }
}

// ---- SCRIPT / ART version switches (OPTIONS). They do nothing yet; the game can read world.version later.
const LS_VERSION = 'stealthgame.version.v1';
export const DEFAULT_VERSION = { script: 'old', art: 'new', rooms: 'new', hud: 'new' };

export function loadVersion() {
  const v = { ...DEFAULT_VERSION };
  try {
    const d = JSON.parse(localStorage.getItem(LS_VERSION));
    if (d && typeof d === 'object') for (const k of Object.keys(v)) if (d[k] === 'old' || d[k] === 'new') v[k] = d[k];
  } catch { /* defaults */ }
  return v;
}

export function saveVersion(v) {
  try {
    localStorage.setItem(LS_VERSION, JSON.stringify(v));
  } catch { /* storage blocked */ }
}

// ---- ROOM LOOPING (OPTIONS): a room whose edge warps lead back into the same room. Off by default.
const LS_LOOPS = 'stealthgame.roomloops.v1';
export function loadRoomLoops() {
  try { return localStorage.getItem(LS_LOOPS) === 'on'; } catch { return false; }
}
export function saveRoomLoops(on) {
  try { localStorage.setItem(LS_LOOPS, on ? 'on' : 'off'); } catch { /* storage blocked */ }
}

// ---- CLOCK (OPTIONS): which time the bottom of the left box shows during play: 'play' (PLAY TIME) or 'total' (TOTAL TIME)
const LS_CLOCK = 'stealthgame.hudclock.v1';
export function loadHudClock() {
  try { return localStorage.getItem(LS_CLOCK) === 'total' ? 'total' : 'play'; } catch { return 'play'; }
}
export function saveHudClock(v) {
  try { localStorage.setItem(LS_CLOCK, v === 'total' ? 'total' : 'play'); } catch { /* storage blocked */ }
}

// ---- MUSIC source (OPTIONS): the normal NSF music, or the unlockable KSS (MSX) music. Unlocks are remembered by name.
const LS_MUSIC = 'stealthgame.musicsource.v1';
export function loadMusicSource() {
  try { return localStorage.getItem(LS_MUSIC) === 'kss' ? 'kss' : 'nsf'; } catch { return 'nsf'; }
}
export function saveMusicSource(src) {
  try { localStorage.setItem(LS_MUSIC, src === 'kss' ? 'kss' : 'nsf'); } catch { /* storage blocked */ }
}
// ---- MAP SKIN (OPTIONS -> GRAPHICS): the choice 'default' (shown as SUMMER) | 'snow' (WINTER) | 'fall' | 'spring' | 'seasonal' (see src/snow.js)
const LS_SKIN = 'stealthgame.mapskin.v1';
export function loadMapSkin() {
  try { const v = localStorage.getItem(LS_SKIN); return v === 'snow' || v === 'fall' || v === 'spring' || v === 'seasonal' ? v : 'default'; } catch { return 'default'; }
}
export function saveMapSkin(v) {
  try { localStorage.setItem(LS_SKIN, v === 'snow' || v === 'fall' || v === 'spring' || v === 'seasonal' ? v : 'default'); } catch { /* storage blocked */ }
}
// ---- EXTRA ANIM (OPTIONS -> GRAPHICS): wind-swaying jungle trees, grass and twinkling stars (src/treeanim.js). On by default.
const LS_EXTRA = 'stealthgame.extraanim.v1';
export function loadExtraAnim() {
  try { return localStorage.getItem(LS_EXTRA) !== 'off'; } catch { return true; }
}
export function saveExtraAnim(v) {
  try { localStorage.setItem(LS_EXTRA, v ? 'on' : 'off'); } catch { /* storage blocked */ }
}
// ---- TOP MESSAGES and HELPER ARROWS (OPTIONS -> GAMEPLAY). Each kind of top-of-the-screen message can be switched off on its own; all on by default.
export const MSG_KINDS = ['pickup', 'item', 'warn', 'rank', 'sys'];
const LS_MSGS = 'stealthgame.msgs.v1';
export function loadMsgOpts() {
  const o = {}; for (const k of MSG_KINDS) o[k] = true;
  try { const v = JSON.parse(localStorage.getItem(LS_MSGS) || '{}'); for (const k of MSG_KINDS) if (v[k] === false) o[k] = false; } catch { /* defaults */ }
  return o;
}
export function saveMsgOpts(o) {
  try { localStorage.setItem(LS_MSGS, JSON.stringify(o)); } catch { /* storage blocked */ }
}
const LS_ARROWS = 'stealthgame.helperarrows.v1';
export function loadHelperArrows() {
  try { return localStorage.getItem(LS_ARROWS) !== 'off'; } catch { return true; }
}
export function saveHelperArrows(v) {
  try { localStorage.setItem(LS_ARROWS, v ? 'on' : 'off'); } catch { /* storage blocked */ }
}
// ---- FIXES (OPTIONS -> GRAPHICS): optional fixes. water: 'blue' (default, the new water look) | 'grey' (the water as it was drawn);
// laser / jetpack: 'on' (default) | 'off'. LASER (ART OLD only): ON = the fixed laser pictures (items/laserh_fix.png, laserv_fix.png), OFF = the first old ones. JETPACK: still nothing reads it.
export const FIX_DEFAULTS = { water: 'blue', motion: 'normal', desert: 'on', gas: 'on', laser: 'on', jetpack: 'on', traps: 'bricks', night: 'off', nightlight: 'on', nightin: 'dark', shock: 'colors', snowfx: 'on', sway: 'on' };
export const FIX_CHOICES = { water: ['blue', 'grey'], motion: ['normal', 'calm', 'off'], desert: ['on', 'off'], gas: ['on', 'off'], laser: ['on', 'off'], jetpack: ['on', 'off'], traps: ['bricks', 'hole'], night: ['off', 'light', 'dark'], nightlight: ['on', 'off'], nightin: ['dark', 'lit'], shock: ['colors', 'yellow', 'off'], snowfx: ['on', 'off'], sway: ['on', 'off'] };
const LS_FIXES = 'stealthgame.fixes.v1';
// the options EXTRA ANIM (OPTIONS -> GRAPHICS -> EFFECTS) switches all together: ALL ON / ALL OFF / CUSTOM (WATER MOTION counts as on when NORMAL or CALM)
export const EXTRA_FIXES = ['sway', 'motion', 'desert', 'gas', 'snowfx', 'shock'];
export function loadFixes() {
  const out = { ...FIX_DEFAULTS };
  try {
    const o = JSON.parse(localStorage.getItem(LS_FIXES) || '{}');
    for (const k of Object.keys(FIX_DEFAULTS)) if (o && FIX_CHOICES[k].includes(o[k])) out[k] = o[k];
    if (o && o.shock === 'on') out.shock = o.shockcol === 'off' ? 'yellow' : 'colors'; // (SHOCK EFFECT used to be ON/OFF plus SHOCK COLORS)
    if (!(o && o.sway) && localStorage.getItem(LS_EXTRA) === 'off') { for (const k of EXTRA_FIXES) out[k] = 'off'; localStorage.setItem(LS_FIXES, JSON.stringify(out)); } // (EXTRA ANIM used to be one switch: its OFF now means all of them off)
  } catch { /* none saved */ }
  return out;
}
export function saveFixes(f) {
  try { localStorage.setItem(LS_FIXES, JSON.stringify(f)); } catch { /* storage blocked */ }
}
// everything that can be unlocked, in the order the UNLOCKABLES screen lists it. `auto`: unlocked from the start.
export const UNLOCKABLES = [{ id: 'kss', label: 'MSX SOUND', auto: true }];
const LS_UNLOCKS = 'stealthgame.unlocks.v1';
export function loadUnlocks() {
  const set = new Set(UNLOCKABLES.filter((u) => u.auto).map((u) => u.id));
  try { const a = JSON.parse(localStorage.getItem(LS_UNLOCKS) || '[]'); if (Array.isArray(a)) for (const x of a) set.add(String(x)); } catch { /* none saved */ }
  return set;
}
export function saveUnlocks(set) {
  try { localStorage.setItem(LS_UNLOCKS, JSON.stringify([...set])); } catch { /* storage blocked */ }
}

// ---- the character (palette) you picked on SELECT YOUR CHARACTER
const LS_LOOK = 'stealthgame.look.v1';
export function loadPalettePick(valid) {
  try { const v = localStorage.getItem(LS_LOOK); return valid.includes(v) ? v : 'default'; } catch { return 'default'; }
}
export function savePalettePick(v) {
  try { localStorage.setItem(LS_LOOK, v); } catch { /* storage blocked */ }
}

// ---- the head picked on SELECT YOUR CHARACTER
const LS_HEAD = 'stealthgame.head.v1';
export function loadHeadPick(valid) {
  try { const v = localStorage.getItem(LS_HEAD); return valid.includes(v) ? v : 'default'; } catch { return 'default'; }
}
export function saveHeadPick(v) {
  try { localStorage.setItem(LS_HEAD, v); } catch { /* storage blocked */ }
}
