// ---------------------------------------------------------------------------
// Title screen + the in-game save menu, drawn with the 8x8 title font (src/fontsheet.js).
//
//  title:  START -> difficulty select -> fresh new game
//          CONTINUE -> AUTOSAVE (top) + 10 save files
//          OPTIONS (CO-OP in the dev build)     EXIT
//  in game (SAVE button): pick a file; a file that already has data asks "ARE YOU SURE?" first.
// No title artwork yet: the space above the menu is empty on purpose.
// Keyboard: up / down / Enter, Esc = back. The mouse works too.
// ---------------------------------------------------------------------------
import { PLAYER_LOOKS, PLAYER_CHARACTERS, SIDE_PAD, GAME_W, GAME_H, KEYS, DIFFICULTIES, DIFFICULTY_ORDER, ACTIONS, RESERVED_KEYS, RULES, TICK_RATE } from './config.js?v=mx8b1p39';
import { hudNew, hudPanel, getHudColor, cycleHudColor } from './hudstyle.js?v=mx8b1p39';
import { defaultControls, saveControls, keyName, padName, DEFAULT_AUDIO, saveAudio, saveVersion, saveRoomLoops, saveHudClock, saveMusicSource, saveMapSkin, saveFixes, EXTRA_FIXES, MSG_KINDS, saveMsgOpts, saveHelperArrows, savePalettePick, saveHeadPick, FIX_CHOICES, UNLOCKABLES } from './controls.js?v=mx8b1p39';
import { SKIN_CHOICES, SKIN_LABEL, effectiveSkin } from './snow.js?v=mx8b1p39';
import { drawSpringGround, drawSpringRain } from './spring.js?v=mx8b1p39';
import { HEADS, HEAD_IDS, lookSets } from './looks.js?v=mx8b1p39';
import { drawFont, drawFontCentered, fontWidth } from './fontsheet.js?v=mx8b1p39';
import { slotLabel, SAVE_FILES } from './save.js?v=mx8b1p39';
import { newPauseMenu, modeIndex } from './pausemenu.js?v=mx8b1p39';
import { CRT_MODES, saveCrt } from './crt.js?v=mx8b1p39';
import { UP_MODES, UP_LABEL, saveUp } from './upscale.js?v=mx8b1p39';
import { FX_LISTS, FX_LABEL, saveFx } from './screenfx.js?v=mx8b1p39';
import { nightPass } from './night.js?v=mx8b1p39';
import { setVersion } from './versions.js?v=mx8b1p39';
import { VERSUS, VERSUS_MODES, VERSUS_ORDER, VERSUS_PLAYABLE, TEAMS, teamLayouts, assignTeams } from './versus.js?v=mx8b1p39';
import { ARENA_LEVEL_LIST } from './arenagame.js?v=mx8b1p39';
import { WEAPON_TYPES, weaponTypeLabel } from './arena.js?v=mx8b1p39';
import { drawIntro, introTicks, loadIntroArt, INTRO } from './intro.js?v=mx8b1p39';
import { loadImage } from './assets.js?v=mx8b1p39';
import { firstRunUpdate, firstRunPointer, drawFirstRun } from './firstrun.js?v=mx8b1p39';
import { EXTRA } from './treeanim.js?v=mx8b1p39';
import { itemSprite } from './inventory.js?v=mx8b1p39';
import { drawTextCentered } from './font.js?v=mx8b1p39';
import { ensureGpPreview, drawGpPreview } from './gpreview.js?v=mx8b1p39';
import { drawShock, shockOffset } from './shock.js?v=mx8b1p39';
import { drawWetFeet } from './wetfeet.js?v=mx8b1p39';
import { drawElectric } from './electric.js?v=mx8b1p39';
import { Player } from './player.js?v=mx8b1p39';
import { drawWaterFix, isWaterRoom } from './water.js?v=mx8b1p39';
import { drawWaterMotion } from './waterrip.js?v=mx8b1p39';
import { drawDesertFx } from './desert.js?v=mx8b1p39';
import { drawGasMist } from './gasfx.js?v=mx8b1p39';
import { PAGES, MAIN_HEADER, mainLine, versusLines, fmtClock } from './scores.js?v=mx8b1p39';

const TOTAL_W = GAME_W + SIDE_PAD * 2;
const ITEM_H = 16;
const MAIN_TOP = 92;
const LIST_TOP = 56;

// the title logo (a room-sized 256x192 picture drawn at the game area's origin): assets/ui/title_logo.png (HUD OLD), assets/ui/new/title_logo.png (HUD NEW, tools/make-new-title.py)
let titleLogo = null;
export async function loadTitleLogos() {
  const [o, n] = await Promise.all(['assets/ui/title_logo.png', 'assets/ui/new/title_logo.png'].map((p) => loadImage(p)));
  titleLogo = { old: o, new: n };
}
function drawTitleLogo(ctx) {
  const img = titleLogo && (hudNew() ? titleLogo.new || titleLogo.old : titleLogo.old);
  if (img) ctx.drawImage(img, SIDE_PAD, 0);
}

// the sub-menus of OPTIONS > GRAPHICS (each shows the preview)
const GFX_SUBS = ['gfx_art', 'gfx_filters', 'gfx_effects', 'gfx_fixes'];
export const GFX_SCREENS = GFX_SUBS;

export function newMenu(screen = 'main', index = 0) {
  return { screen, index, rects: [] };
}


// ---- item lists ---------------------------------------------------------------
export function titleItems(world) {
  const m = world.menu;
  if (m.screen === 'charsel') return []; // (its own keys: menuUpdate)
  if (m.screen === 'difficulty') {
    return [
      ...DIFFICULTY_ORDER.map((id) => ({ id: `diff:${id}`, label: (DIFFICULTIES[id].label || id).toUpperCase() })),
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gameover') {
    return [
      { id: 'go:continue', label: 'CONTINUE' },
      { id: 'go:checkpoint', label: 'CHECKPOINT' },
      { id: 'go:load', label: 'LOAD' },
      { id: 'go:exit', label: 'MAIN MENU' },
    ];
  }
  if (m.screen === 'slots') {
    const list = Array.from({ length: SAVE_FILES + 1 }, (_, n) => n).map((n) => ({
      id: `load:${n}`, label: `${slotLabel(n)}`, slot: n, data: world.saves[n], disabled: !world.saves[n],
    }));
    list.push({ id: 'back', label: 'BACK' });
    return list;
  }
  if (m.screen === 'keys' || m.screen === 'pad') {
    const kb = m.screen === 'keys';
    const list = Object.entries(ACTIONS).map(([name, a]) => ({
      id: `bind:${name}`,
      label: `${a.label} - ${m.waiting === name ? (kb ? 'PRESS A KEY' : 'PRESS A BUTTON') : kb ? keyName(world.controls.keys[name]) : padName(world.controls.pad[name])}`,
    }));
    list.push({ id: kb ? 'reset:keys' : 'reset:pad', label: 'DEFAULT' }, { id: 'back', label: 'BACK' });
    return list;
  }
  if (m.screen === 'controls') return [{ id: 'opt:keys', label: 'KEYBOARD' }, { id: 'opt:pad', label: 'CONTROLLER' }, { id: 'back', label: 'BACK' }];
  if (m.screen === 'volume') {
    return [
      { id: 'vol:music', label: `MUSIC VOLUME - ${world.audio.music}%` },
      { id: 'vol:sfx', label: `SFX VOLUME - ${world.audio.sfx}%` },
      { id: 'reset:vol', label: 'DEFAULT VOLUME' },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'graphics') { // the hub: four sub-menus (no preview here)
    return [
      { id: 'sub:gfx_art', label: 'ART STYLE' },
      { id: 'sub:gfx_filters', label: 'FILTERS' },
      { id: 'sub:gfx_effects', label: 'EFFECTS' },
      { id: 'sub:gfx_fixes', label: 'FIXES' },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gfx_art') { // old / new pictures
    return [
      { id: 'ver:art', label: `SPRITES - ${world.version.art.toUpperCase()}` },
      { id: 'ver:rooms', label: `ROOMS - ${world.version.rooms.toUpperCase()}` },
      { id: 'ver:hud', label: `HUD - ${world.version.hud.toUpperCase()}` },
      { id: 'hudcolor', label: `HUD COLOR - ${getHudColor().toUpperCase()}`, locked: !hudNew() }, // (the old HUD has no colours: greyed out)
      { id: 'skin', label: `MAP SKIN - ${SKIN_LABEL[world.skinChoice] || 'SUMMER'}` },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gfx_filters') { // how the whole screen is drawn
    return [
      { id: 'crt', label: `CRT FILTER - ${world.crt.mode === 'crt' ? 'CRT' : world.crt.mode.toUpperCase()}` },
      { id: 'upscale', label: `UPSCALE - ${UP_LABEL[world.crt.up]}` },
      { id: 'lcd', label: `LCD GRID - ${FX_LABEL[world.crt.fx.lcd]}` },
      { id: 'comp', label: `COMPOSITE BLUR - ${FX_LABEL[world.crt.fx.comp]}` },
      { id: 'tint', label: `COLOR - ${FX_LABEL[world.crt.fx.tint]}` },
      { id: 'fix:night', label: `NIGHT - ${world.fixes.night.toUpperCase()}` },
      { id: 'fix:nightin', label: `NIGHT INSIDE - ${world.fixes.nightin.toUpperCase()}`, locked: world.fixes.night === 'off' },
      { id: 'fix:nightlight', label: `NIGHT LIGHT - ${world.fixes.nightlight.toUpperCase()}`, locked: world.fixes.night === 'off' },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gfx_effects') { // the new animated extras
    return [
      { id: 'extra', label: `EXTRA ANIM - ${extraState(world)}` },
      { id: 'fix:sway', label: `WIND SWAY - ${world.fixes.sway.toUpperCase()}` },
      { id: 'fix:motion', label: `WATER MOTION - ${world.fixes.motion.toUpperCase()}` },
      { id: 'fix:desert', label: `DESERT EFFECTS - ${world.fixes.desert.toUpperCase()}` },
      { id: 'fix:gas', label: `GAS MIST - ${world.fixes.gas.toUpperCase()}` },
      { id: 'fix:snowfx', label: `SNOW WIND - ${world.fixes.snowfx.toUpperCase()}` },
      { id: 'fix:shock', label: `SHOCK EFFECT - ${world.fixes.shock.toUpperCase()}` },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gfx_fixes') {
    return [
      { id: 'fix:water', label: `WATER FIX - ${world.fixes.water.toUpperCase()}` },
      { id: 'fix:traps', label: `TRAPS - ${world.fixes.traps.toUpperCase()}` },
      { id: 'fix:laser', label: `LASER - ${world.fixes.laser.toUpperCase()}`, locked: world.version.art === 'new' }, // (a fix for the old sprites only: greyed out with the new ones)
      { id: 'fix:jetpack', label: `JETPACK - ${world.fixes.jetpack.toUpperCase()}`, locked: world.version.art === 'new' },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'gameplay') {
    const list = [
      { id: 'ver:script', label: `SCRIPT - ${world.version.script.toUpperCase()}` },
      { id: 'loops', label: `ROOM LOOPING - ${world.roomLoops ? 'ON' : 'OFF'}` },
      { id: 'clock', label: `HUD TIME - ${world.hudClock === 'total' ? 'TOTAL' : 'PLAY'}` },
    ];
    if (world.kssAvailable()) list.push({ id: 'music', label: `MUSIC - ${world.music.source === 'kss' ? 'KSS' : 'NSF'}` }); // only once unlocked
    list.push({ id: 'msgall', label: `DEBUG MSGS - ${msgAllState(world)}` });
    for (const k of MSG_KINDS.filter((k) => k !== 'sys')) list.push({ id: 'msg:' + k, label: `${MSG_NAMES[k]} MSGS - ${world.msgOpts[k] ? 'ON' : 'OFF'}` });
    list.push({ id: 'arrows', label: `HELPER ARROWS - ${world.helperArrows ? 'ON' : 'OFF'}` });
    list.push({ id: 'msg:sys', label: `${MSG_NAMES.sys} MSGS - ${world.msgOpts.sys ? 'ON' : 'OFF'}` });
    list.push({ id: 'back', label: 'BACK' });
    return list;
  }
  if (m.screen === 'options') {
    const list = [
      { id: 'sub:controls', label: 'CONTROLS' },
      { id: 'sub:volume', label: 'VOLUME' },
      { id: 'sub:graphics', label: 'GRAPHICS' },
      { id: 'sub:gameplay', label: 'GAMEPLAY' },
    ];
    if (m.from === 'ingame') { // inside a game there is no title screen: CO-OP lives here
      if (world.coopAvailable()) list.push({ id: 'coop', label: `CO-OP - ${world.coopLabel()}` });
      if (world.coopGuest()) list.push({ id: 'join', label: 'JOIN PLAYER 1' });
    }
    list.push({ id: 'back', label: 'BACK' });
    return list;
  }
  if (m.screen === 'unlockables') {
    const list = UNLOCKABLES.filter((u) => world.hasUnlock(u.id)).map((u) => ({ id: `unl:${u.id}`, label: u.label }));
    list.push({ id: 'back', label: 'BACK' });
    return list;
  }
  if (m.screen === 'versus') return [...VERSUS_ORDER.map((id) => ({ id: `vs:mode:${id}`, label: VERSUS_MODES[id].label, locked: !VERSUS_PLAYABLE.includes(id) })), { id: 'back', label: 'BACK' }]; // (locked: the cursor goes there, nothing happens)
  if (m.screen === 'arenaopts') { // player 1: READY on top, then the options
    const L = world.arenaLobby;
    const max = world.arenaMaxBots();
    const lvl = L ? (ARENA_LEVEL_LIST.find((l) => l.id === L.level) || ARENA_LEVEL_LIST[0]).label : '';
    return [
      { id: 'arena:ready', label: world.arenaIsReady() ? 'READY - WAITING' : 'READY' },
      { id: 'arena:char', label: `CHARACTER - ${world.arenaCharLabel(world.arenaMyChar())}` },
      { id: 'arena:level', label: `LEVEL - ${lvl}` },
      { id: 'arena:weapons', label: `WEAPONS - ${weaponTypeLabel(L ? L.weapons : 'guns')}` },
      { id: 'arena:bots', label: `BOTS - ${L ? L.bots : 0}`, locked: max === 0 },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'arenaguest') { // the others: READY and their character
    return [
      { id: 'arena:ready', label: world.arenaIsReady() ? 'READY - WAITING' : 'READY' },
      { id: 'arena:char', label: `CHARACTER - ${world.arenaCharLabel(world.arenaMyChar())}` },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'vsteams' && m.vs) {
    return [
      { id: 'vs:layout', label: `TEAMS - ${m.vs.layout.toUpperCase()}`, disabled: m.vs.ids.length === 1 },
      ...m.vs.ids.map((id) => ({ id: `vs:team:${id}`, label: `PLAYER ${id} - ${TEAMS[m.vs.teams[id]].label}`, disabled: m.vs.ids.length === 1 })),
      { id: 'vs:start', label: 'START' },
      { id: 'back', label: 'BACK' },
    ];
  }
  if (m.screen === 'vsclash' && m.vs) return [{ id: 'vs:players', label: `PLAYERS - ${m.vs.ids.length}`, disabled: true }, { id: 'vs:start', label: 'START' }, { id: 'back', label: 'BACK' }];
  if (m.screen === 'scores') return [{ id: 'back', label: 'BACK' }];
  if (m.screen === 'waiting') return [{ id: 'cancel', label: 'CANCEL' }];
  if (m.screen === 'joinwarn') return [{ id: 'joinyes', label: 'YES' }, { id: 'joinno', label: 'NO' }];
  if (world.coopGuest() && m.screen === 'main') { // player 2 cannot start or continue a game of his own
    return [
      { id: 'join', label: 'JOIN PLAYER 1' },
      ...(world.coopAvailable() ? [{ id: 'coop', label: 'CONNECT TO CO-OP' }] : []),
      { id: 'unlockables', label: 'UNLOCKABLES' },
      { id: 'scores', label: 'BEST SCORES' },
      { id: 'options', label: 'OPTIONS' },
      { id: 'exit', label: 'EXIT' },
    ];
  }
  // two columns (col 0 left, col 1 right) and EXIT alone in the middle at the bottom (col 2). RESUME is always there, greyed out when no game is in progress.
  return [
    { id: 'resume', label: 'RESUME', col: 0, disabled: !world.canResume() },
    { id: 'start', label: 'START', col: 0 },
    { id: 'continue', label: 'LOAD FILE', col: 0, disabled: !world.hasSave },
    { id: 'options', label: 'OPTIONS', col: 0 },
    ...(world.versusAvailable() ? [{ id: 'versus', label: 'VERSUS', col: 1 }] : []), // (alone it is a practice run, connected only player 1 sees it)
    ...(world.coopAvailable() ? [{ id: 'coop', label: 'CONNECT TO CO-OP', col: 1 }] : []),
    { id: 'scores', label: 'BEST SCORES', col: 1 },
    { id: 'unlockables', label: 'UNLOCKABLES', col: 1 },
    { id: 'exit', label: 'EXIT', col: 2 },
  ];
}

function saveItems(world) {
  const m = world.saveMenu;
  if (m.screen === 'confirm') return [{ id: 'yes', label: 'YES' }, { id: 'no', label: 'NO' }];
  const list = Array.from({ length: SAVE_FILES }, (_, i) => i + 1).map((n) => ({ id: `file:${n}`, label: slotLabel(n), slot: n, data: world.saves[n] }));
  list.push({ id: 'cancel', label: 'CANCEL' });
  return list;
}

// ---- actions ----------------------------------------------------------------------
// change a volume row by `delta` percent (0-100), save it, and let you hear the new level
function toggleVersion(world, which) {
  world.version[which] = world.version[which] === 'old' ? 'new' : 'old';
  saveVersion(world.version);
  setVersion(world.version);
  if (which === 'art') { // the pictures are loaded again
    world.menu.note = 'LOADING PICTURES...';
    world.reloadArt().then(() => { if (world.menu) world.menu.note = ''; });
  }
  if (which === 'rooms') { // the pictures of the rooms already loaded are swapped
    world.menu.note = 'LOADING PICTURES...';
    world.applyMapSkin().then(() => { if (world.menu) world.menu.note = ''; });
  }
}

function toggleMusicSource(world) {
  const src = world.music.source === 'kss' ? 'nsf' : 'kss';
  world.music.setSource(src);
  saveMusicSource(src);
}

function toggleFix(world, key, d = 1) { // d = 1 next choice, -1 previous
  const c = FIX_CHOICES[key];
  world.fixes[key] = c[(c.indexOf(world.fixes[key]) + d + c.length) % c.length];
  saveFixes(world.fixes);
  if (key === 'sway') EXTRA.on = world.fixes.sway !== 'off';
  if (key === 'water') for (const r of world.rooms.values()) delete r.waterFix; // (the water is drawn again)
}

function toggleSkin(world, d = 1) { // d = 1 next skin, -1 previous
  world.skinChoice = SKIN_CHOICES[(SKIN_CHOICES.indexOf(world.skinChoice) + d + SKIN_CHOICES.length) % SKIN_CHOICES.length]; // SUMMER -> WINTER -> FALL -> SPRING -> SEASONAL
  world.mapSkin = effectiveSkin(world.skinChoice);
  saveMapSkin(world.skinChoice);
  world.applyMapSkin();
}

const MSG_NAMES = { pickup: 'PICKUP', item: 'ITEM', warn: 'WARNING', rank: 'RANK', sys: 'SYSTEM' };
function msgAllState(world) {
  const n = MSG_KINDS.filter((k) => world.msgOpts[k]).length;
  return n === MSG_KINDS.length ? 'ALL ON' : n === 0 ? 'ALL OFF' : 'CUSTOM';
}
function applyMsgOpts(world) { world.ui.show = world.msgOpts; saveMsgOpts(world.msgOpts); }
function toggleMsgAll(world) {
  const on = msgAllState(world) !== 'ALL ON';
  for (const k of MSG_KINDS) world.msgOpts[k] = on;
  applyMsgOpts(world);
}
function toggleMsg(world, k) { world.msgOpts[k] = !world.msgOpts[k]; applyMsgOpts(world); }
function toggleArrows(world) { world.helperArrows = !world.helperArrows; saveHelperArrows(world.helperArrows); }

function extraState(world) { // EXTRA ANIM is an all on / all off switch for the effects below it, like DEBUG MSGS
  const n = EXTRA_FIXES.filter((k) => world.fixes[k] !== 'off').length;
  return n === EXTRA_FIXES.length ? 'ALL ON' : n === 0 ? 'ALL OFF' : 'CUSTOM';
}
function toggleExtra(world) {
  const on = extraState(world) !== 'ALL ON';
  for (const k of EXTRA_FIXES) if (on) { if (world.fixes[k] === 'off') world.fixes[k] = k === 'motion' ? 'normal' : k === 'shock' ? 'colors' : 'on'; } else world.fixes[k] = 'off';
  EXTRA.on = world.fixes.sway !== 'off';
  saveFixes(world.fixes);
}

function toggleClock(world) {
  world.hudClock = world.hudClock === 'total' ? 'play' : 'total';
  saveHudClock(world.hudClock);
}

function toggleLoops(world) {
  world.roomLoops = !world.roomLoops;
  saveRoomLoops(world.roomLoops);
}

function changeVolume(world, which, delta, wrap = false) {
  const a = world.audio;
  let v = a[which] + delta;
  if (wrap && v > 100) v = 0;
  v = Math.max(0, Math.min(100, v));
  if (v === a[which]) return;
  a[which] = v;
  saveAudio(a);
  world.applyAudio();
  if (which === 'sfx') world.sfx('menuSelect');
}

// open an OPTIONS sub-screen (it remembers whether the options came from inside a game)
function openSub(world, screen, index = 0) {
  const from = world.menu.from;
  world.menu = newMenu(screen, index);
  world.menu.from = from;
}

// ---- SELECT YOUR CHARACTER (after START for player 1; after JOIN PLAYER 1 for the others, who then skip the difficulty: they play on player 1's)
// LEFT / RIGHT change the CHARACTER (the default player, PLAYER 98, THE LAST BOSS: PLAYER_CHARACTERS), UP / DOWN change his look (a palette name; 'camo' ... are sets of pictures of their own).
// A look another connected player has picked is skipped. (The HEAD choice, src/looks.js HEADS, is switched off; when it comes back it needs a key of its own.)
function lookFree(world, id, taken) {
  const l = PLAYER_LOOKS.find((x) => x.id === id);
  const v = world.sprites && world.sprites.player && world.sprites.player.variants;
  return !!l && !taken.has(id) && (!l.sprites || !!(v && v[id]));
}
function freeLooksOf(world, ch) {
  const taken = world.takenLooks();
  return ch.looks.filter((id) => lookFree(world, id, taken)).map((id) => PLAYER_LOOKS.find((l) => l.id === id));
}
function freeChars(world) {
  return PLAYER_CHARACTERS.filter((c) => freeLooksOf(world, c).length > 0);
}
const charOf = (look) => PLAYER_CHARACTERS.find((c) => c.looks.includes(look)) || PLAYER_CHARACTERS[0];
function openCharSel(world, guest) {
  const from = world.menu.from;
  const m = newMenu('charsel');
  m.guest = guest;
  m.from = from;
  const fc = freeChars(world);
  let ch = charOf(world.palettePick);
  if (!fc.includes(ch) && fc[0]) ch = fc[0];
  const free = freeLooksOf(world, ch);
  m.char = ch.id;
  m.look = free.some((l) => l.id === world.palettePick) ? world.palettePick : (free[0] ? free[0].id : 'default');
  m.head = world.headPick || 'default';
  world.menu = m;
}
function charSelConfirm(world, m) {
  world.palettePick = m.look;
  savePalettePick(m.look);
  world.player.palette = m.look;
  world.headPick = m.head;
  saveHeadPick(m.head);
  world.player.head = m.head;
  world.sendLook();
  world.sfx('menuSelect');
  if (m.guest) startWaiting(world);
  else world.menu = newMenu('difficulty', DIFFICULTY_ORDER.indexOf('normal'));
}
function charSelUpdate(world, m) {
  const inp = world.input;
  if (m.guest && !world.coopGuest()) { leaveJoin(world); world.menu.note = 'NOT CONNECTED TO PLAYER 1'; return; }
  let ch = PLAYER_CHARACTERS.find((c) => c.id === m.char) || PLAYER_CHARACTERS[0];
  let free = freeLooksOf(world, ch);
  if (!free.some((l) => l.id === m.look)) { // somebody just took the one on the screen
    const fc = freeChars(world);
    if (!free.length && fc[0]) { ch = fc[0]; m.char = ch.id; free = freeLooksOf(world, ch); }
    if (free[0]) m.look = free[0].id;
  }
  const d = (inp.pressed(KEYS.down) ? 1 : 0) - (inp.pressed(KEYS.up) ? 1 : 0);
  if (d && free.length > 1) {
    const i = free.findIndex((l) => l.id === m.look);
    m.look = free[(i + d + free.length) % free.length].id;
    world.sfx('menuMove');
  }
  const dh = (inp.pressed(KEYS.right) ? 1 : 0) - (inp.pressed(KEYS.left) ? 1 : 0);
  const fc = freeChars(world);
  if (dh && fc.length > 1) {
    const i = Math.max(0, fc.findIndex((c) => c.id === m.char));
    const nc = fc[(i + dh + fc.length) % fc.length];
    const nf = freeLooksOf(world, nc);
    m.char = nc.id;
    m.look = nf.some((l) => l.id === world.palettePick) ? world.palettePick : nf[0].id; // (the look he last chose, when it is one of this character's)
    world.sfx('menuMove');
  }
  if (inp.pressed('Enter') || inp.pressed('PadConfirm') || inp.pressed(KEYS.punch)) charSelConfirm(world, m);
  else if (backPressed(world)) titleActivate(world, { id: 'back' });
}

function drawCharSel(ctx, world, m) {
  m.rects = [];
  drawFontCentered(ctx, 'SELECT YOUR CHARACTER', TOTAL_W / 2, 18, '#ffd23f');
  const bw = 72, bh = 80, bx = Math.round(TOTAL_W / 2 - bw / 2), by = 28;
  if (hudNew()) hudPanel(ctx, bx, by, bw, bh, { tint: 'grey', r: 1, bw: [1, 1, 1] });
  else { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = '#9aa7c0'; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1); }
  const sp0 = world.sprites && world.sprites.player;
  const sp = sp0 && lookSets((sp0.variants && sp0.variants[m.look]) || sp0, m.look, m.head, false);
  if (sp) {
    const spr = sp.unarmed.down.stand;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.canvas(m.look), Math.round(TOTAL_W / 2 - spr.width), by + 8, spr.width * 2, spr.height * 2);
  }
  const ch = PLAYER_CHARACTERS.find((c) => c.id === m.char) || PLAYER_CHARACTERS[0];
  const free = freeLooksOf(world, ch);
  const fc = freeChars(world);
  const cx = Math.round(TOTAL_W / 2);
  const colV = free.length > 1 ? '#ffd23f' : '#4a4f5c';
  const colH = fc.length > 1 ? '#ffd23f' : '#4a4f5c';
  for (let i = 0; i < 4; i++) { // the arrows: up above the character, down below (looks); left and right of the box (characters)
    ctx.fillStyle = colV;
    ctx.fillRect(cx - 1 - i, by + 4 + i, 3 + i * 2, 1);
    ctx.fillRect(cx - 1 - i, by + bh - 5 - i, 3 + i * 2, 1);
    ctx.fillStyle = colH;
    ctx.fillRect(bx - 8 + i, by + bh / 2 - 1 - i, 1, 3 + i * 2);
    ctx.fillRect(bx + bw + 7 - i, by + bh / 2 - 1 - i, 1, 3 + i * 2);
  }
  drawFontCentered(ctx, ch.label, TOTAL_W / 2, by + bh + 5, '#ffffff');
  if (free.length > 1) {
    const l = PLAYER_LOOKS.find((x) => x.id === m.look);
    drawFontCentered(ctx, `${l ? l.label : m.look.toUpperCase()}  ${free.findIndex((x) => x.id === m.look) + 1} OF ${free.length}`, TOTAL_W / 2, by + bh + 15, '#7f8aa3');
  }
  drawFontCentered(ctx, fc.length > 1 ? 'LEFT RIGHT: CHARACTER' : 'NO OTHER CHARACTER FREE', TOTAL_W / 2, by + bh + 28, '#9aa7c0');
  drawFontCentered(ctx, free.length > 1 ? 'UP DOWN: OUTFIT' : 'NO OTHER OUTFIT', TOTAL_W / 2, by + bh + 38, '#9aa7c0');
  drawFontCentered(ctx, m.guest ? 'ENTER OR PUNCH: JOIN' : 'ENTER OR PUNCH: START', TOTAL_W / 2, by + bh + 52, '#9aa7c0');
}

function startWaiting(world) {
  const from = world.menu.from;
  world.menu = newMenu('waiting');
  world.menu.from = from;
  world.coopJoinReset();
}

// leave the "waiting for player 1" / warning screens: back to where you came from
function leaveJoin(world) {
  const from = world.menu.from;
  if (from === 'ingame') {
    world.menu = newMenu('options');
    world.menu.from = from;
  } else world.menu = newMenu('main', 0);
}

function cycleFx(world, key, d) {
  const list = FX_LISTS[key];
  const next = list[(list.indexOf(world.crt.fx[key]) + d + list.length) % list.length];
  world.crt.setFx(key, next);
  saveFx(world.crt.fx);
  world.menu.note = world.crt.fx[key] !== next ? 'NOT SUPPORTED HERE' : '';
}

function cycleUp(world, d) {
  const next = UP_MODES[(UP_MODES.indexOf(world.crt.up) + d + UP_MODES.length) % UP_MODES.length];
  world.crt.setUp(next);
  saveUp(world.crt.up);
  world.menu.note = world.crt.up !== next ? 'UPSCALE NOT SUPPORTED HERE' : '';
}

function cycleCrt(world, d) {
  const i = CRT_MODES.indexOf(world.crt.mode);
  const next = CRT_MODES[(i + d + CRT_MODES.length) % CRT_MODES.length];
  world.crt.setMode(next);
  saveCrt(world.crt.mode);
  world.menu.note = world.crt.mode !== next ? 'CRT FILTER NOT SUPPORTED HERE' : '';
}

async function titleActivate(world, item, cx = null) {
  if (!item || item.disabled || item.locked) return;
  const id = item.id;
  if (id !== 'back' && !id.startsWith('diff:')) world.sfx('menuSelect'); // (a difficulty has its own jingle, below)
  if (id === 'resume') world.resumeGame();
  else if (id === 'start') openCharSel(world, false);
  else if (id === 'unlockables') world.menu = newMenu('unlockables', 0);
  else if (id.startsWith('unl:')) { /* just a list */ }
  else if (id === 'continue') {
    await world.refreshSaves();
    world.menu = newMenu('slots', Math.max(0, world.saves.findIndex(Boolean)));
  } else if (id === 'options') world.menu = newMenu('options');
  else if (id.startsWith('sub:')) openSub(world, id.slice(4));
  else if (id === 'opt:keys' || id === 'opt:pad') openSub(world, id === 'opt:keys' ? 'keys' : 'pad');
  else if (id === 'reset:keys' || id === 'reset:pad') { // DEFAULT: only the device you are looking at
    const d = defaultControls();
    const which = id === 'reset:keys' ? 'keys' : 'pad';
    world.controls[which] = d[which];
    saveControls(world.controls);
    world.input.setControls(world.controls);
    world.menu.note = which === 'keys' ? 'KEYBOARD SET TO DEFAULT' : 'CONTROLLER SET TO DEFAULT';
  } else if (id === 'reset:vol') {
    world.audio = { ...DEFAULT_AUDIO };
    saveAudio(world.audio);
    world.applyAudio();
    world.menu.note = 'VOLUME SET TO DEFAULT';
  } else if (id === 'loops') {
    toggleLoops(world);
  } else if (id === 'clock') {
    toggleClock(world);
  } else if (id === 'msgall') {
    toggleMsgAll(world);
  } else if (id.startsWith('msg:')) {
    toggleMsg(world, id.slice(4));
  } else if (id === 'arrows') {
    toggleArrows(world);
  } else if (id === 'skin') {
    toggleSkin(world);
  } else if (id === 'extra') {
    toggleExtra(world);
  } else if (id.startsWith('fix:')) {
    toggleFix(world, id.slice(4));
  } else if (id === 'music') {
    toggleMusicSource(world);
    startMusicPreview(world);
  } else if (id === 'crt') {
    cycleCrt(world, 1);
  } else if (id === 'upscale') {
    cycleUp(world, 1);
  } else if (id === 'lcd' || id === 'comp' || id === 'tint') {
    cycleFx(world, id, 1);
  } else if (id === 'hudcolor') {
    cycleHudColor();
  } else if (id.startsWith('ver:')) { // SCRIPT / ART: OLD <-> NEW
    toggleVersion(world, id.slice(4));
  } else if (id.startsWith('vol:')) {
    // click: the left half lowers, the right half raises; Enter raises by 10 (and wraps to 0)
    const which = id.slice(4);
    if (cx === null) changeVolume(world, which, 10, true);
    else changeVolume(world, which, cx < TOTAL_W / 2 ? -5 : 5);
  } else if (id.startsWith('bind:')) {
    // wait for the next key / button (Esc cancels)
    const name = id.slice(5);
    const kb = world.menu.screen === 'keys';
    const m = world.menu;
    m.waiting = name;
    m.note = '';
    world.input.beginCapture(kb ? 'key' : 'pad', (v) => {
      m.waiting = null;
      if (v === null) return;
      if (kb && RESERVED_KEYS.has(v)) {
        m.note = 'THAT KEY IS RESERVED';
        return;
      }
      const slot = kb ? world.controls.keys : world.controls.pad;
      for (const other of Object.keys(slot)) if (other !== name && slot[other] === v) slot[other] = null; // one use per key
      slot[name] = v;
      saveControls(world.controls);
      world.input.setControls(world.controls);
    });
  }
  else if (id === 'exit') world.exitGame();
  else if (id === 'go:continue') world.gameOverContinue();
  else if (id === 'go:checkpoint') world.gameOverCheckpoint();
  else if (id === 'go:load') {
    await world.refreshSaves();
    world.menu = newMenu('slots', Math.max(0, world.saves.findIndex(Boolean)));
    world.menu.from = 'gameover';
  } else if (id === 'go:exit') world.goTitle();
  else if (id === 'coop') world.openCoop();
  else if (id === 'versus') openSub(world, 'versus', 0);
  else if (id === 'scores') { openSub(world, 'scores', 0); world.menu.page = Math.max(0, PAGES.findIndex((p) => p.id === RULES.name)); } // opens on the difficulty you play on
  else if (id === 'vs:mode:arena') world.arenaOpen();
  else if (id === 'arena:ready') world.arenaToggleReady();
  else if (id === 'arena:char') world.arenaCycleChar(1);
  else if (id === 'arena:level') world.arenaCycleLevel(1);
  else if (id === 'arena:weapons') world.arenaCycleWeapons(1);
  else if (id === 'arena:bots') world.arenaCycleBots(1);
  else if (id.startsWith('vs:mode:')) {
    const mode = id.slice(8);
    openSub(world, mode === 'teams' ? 'vsteams' : 'vsclash', 0);
    world.menu.vs = world.versusNewLobby(mode);
    if (world.menu.vs.ids.length === 1) world.menu.index = mode === 'teams' ? 2 : 1; // solo: START is the first thing you can pick
  } else if (id === 'vs:layout') { // cycle through the ways to split the players into teams
    const v = world.menu.vs, all = teamLayouts(v.ids.length);
    v.layout = all[(all.indexOf(v.layout) + 1) % all.length];
    v.teams = assignTeams(v.ids, v.layout);
  } else if (id.startsWith('vs:team:')) { // move one player to the other team (both teams need somebody)
    const v = world.menu.vs, who = Number(id.slice(8));
    const next = { ...v.teams, [who]: v.teams[who] === 'blue' ? 'red' : 'blue' };
    const blue = Object.values(next).filter((t) => t === 'blue').length;
    if (blue < 1 || blue >= v.ids.length) world.menu.note = 'BOTH TEAMS NEED A PLAYER';
    else { v.teams = next; v.layout = `${blue}v${v.ids.length - blue}`; world.menu.note = ''; }
  } else if (id === 'vs:start') world.menu.note = world.versusStart(world.menu.vs);
  else if (id === 'join') { // (player 2) join player 1's game; from inside a game, warn first
    if (world.menu.from === 'ingame') { const from = world.menu.from; world.menu = newMenu('joinwarn', 1); world.menu.from = from; }
    else openCharSel(world, true);
  } else if (id === 'joinyes') openCharSel(world, true);
  else if (id === 'joinno' || id === 'cancel') leaveJoin(world);
  else if (id === 'back') {
    const was = world.menu.screen;
    if (was === 'arenaopts') { world.arenaClose(); openSub(world, 'versus', 0); }
    else if (was === 'arenaguest') { if (world.net) world.net.send('ar_ready', { ready: false }); world.arenaDismissed = true; world.arenaGuest = null; world.menu = newMenu('main', 0); }
    else if (was === 'waiting' || was === 'joinwarn') leaveJoin(world);
    else if (was === 'charsel') {
      if (world.menu.guest) leaveJoin(world);
      else { world.menu = newMenu('main'); world.menu.index = Math.max(0, titleItems(world).findIndex((i) => i.id === 'start')); }
    }
    else if (was === 'difficulty') openCharSel(world, false);
    else if (was === 'vsteams' || was === 'vsclash') openSub(world, 'versus', was === 'vsteams' ? 0 : 1);
    else if (was === 'keys' || was === 'pad') openSub(world, 'controls', was === 'keys' ? 0 : 1);
    else if (GFX_SUBS.includes(was)) openSub(world, 'graphics', GFX_SUBS.indexOf(was));
    else if (was === 'controls' || was === 'volume' || was === 'graphics' || was === 'gameplay') openSub(world, 'options', ['controls', 'volume', 'graphics', 'gameplay'].indexOf(was));
    else if (world.menu.from === 'ingame') { // OPTION from the W menu: back into the game, on that menu
      world.mode = 'play';
      world.input.clear();
      world.pmenu = newPauseMenu();
      world.pmenu.index = modeIndex('option');
    }
    else if (world.menu.from === 'gameover') world.menu = newMenu('gameover', 1);
    else {
      world.menu = newMenu('main');
      const want = was === 'difficulty' ? 'start' : was === 'slots' ? 'continue' : was === 'unlockables' ? 'unlockables' : was === 'versus' ? 'versus' : was === 'scores' ? 'scores' : 'options';
      world.menu.index = Math.max(0, titleItems(world).findIndex((i) => i.id === want));
    }
  } else if (id.startsWith('diff:')) {
    // the chosen difficulty and the cursor flash for 1.5 s while NSF track 54 plays, then the game starts (menuUpdate finishes it)
    if (!world.menu.flash) { world.menu.flash = { t: 0, id }; world.sfxTrack(DIFF_JINGLE_TRACK); }
  } else if (id.startsWith('load:')) world.continueGame(Number(id.slice(5)));
}

function saveActivate(world, item) {
  const m = world.saveMenu;
  if (!item) return;
  if (item.id === 'cancel' || item.id === 'no') {
    if (item.id === 'no') {
      world.saveMenu = { screen: 'pick', index: m.slot - 1, rects: [] };
    } else world.closeSaveMenu();
  } else if (item.id === 'yes') {
    world.manualSave(m.slot);
  } else if (item.id.startsWith('file:')) {
    const n = Number(item.id.slice(5));
    if (world.saves[n]) world.saveMenu = { screen: 'confirm', index: 1, slot: n, rects: [] }; // NO is highlighted first
    else world.manualSave(n);
  }
}

// ---- input --------------------------------------------------------------------------
const backPressed = (world) => world.input.pressed('Escape') || world.input.pressed('PadBack'); // controller button 2

// the two-column main screen: up / down move inside a column (down from the bottom of either column goes to EXIT, up from the top too),
// left / right change column on the same row, and from EXIT up / down / left / right return to the column you came from (or the one you press toward)
function mainNavigate(world, m, list) {
  const inp = world.input;
  const colOf = (c) => list.map((it, i) => ({ it, i })).filter((x) => x.it.col === c && !x.it.disabled).map((x) => x.i);
  const all = (c) => list.map((it, i) => ({ it, i })).filter((x) => x.it.col === c).map((x) => x.i); // (with the greyed ones: rows count them)
  if (list[m.index] && list[m.index].disabled) m.index = list.findIndex((it) => it.id === 'start'); // (never rest on a greyed-out entry)
  const cur = list[m.index] || list[0];
  if (cur.col < 2) m.lastCol = cur.col;
  const lastCol = m.lastCol || 0;
  const exit = list.findIndex((it) => it.col === 2);
  const bottom = (c) => { const v = colOf(c); return v.length ? v[v.length - 1] : exit; };
  const top = (c) => { const v = colOf(c); return v.length ? v[0] : exit; };
  let to = m.index;
  if (inp.pressed(KEYS.down)) {
    if (cur.col === 2) to = top(lastCol);
    else { const v = colOf(cur.col); const k = v.indexOf(m.index); to = k + 1 < v.length ? v[k + 1] : exit; }
  } else if (inp.pressed(KEYS.up)) {
    if (cur.col === 2) to = bottom(lastCol);
    else { const v = colOf(cur.col); const k = v.indexOf(m.index); to = k > 0 ? v[k - 1] : exit; }
  } else if (inp.pressed(KEYS.left) || inp.pressed(KEYS.right)) {
    const want = inp.pressed(KEYS.left) ? 0 : 1;
    if (cur.col === 2) to = bottom(want);
    else if (cur.col !== want) { // the same row in the other column (the nearest one that is not greyed out)
      const row = all(cur.col).indexOf(m.index);
      const v = colOf(want);
      if (v.length) to = v.reduce((a, b) => (Math.abs(all(want).indexOf(b) - row) < Math.abs(all(want).indexOf(a) - row) ? b : a), v[0]);
    }
  }
  m.index = to;
  return inp.pressed('Enter') || inp.pressed('PadConfirm');
}

function navigate(world, m, list) {
  const inp = world.input;
  const step = (d) => {
    let i = m.index;
    for (let n = 0; n < list.length; n++) {
      i = (i + d + list.length) % list.length;
      if (!list[i].disabled) break;
    }
    m.index = i;
  };
  if (inp.pressed(KEYS.down)) step(1);
  if (inp.pressed(KEYS.up)) step(-1);
  return inp.pressed('Enter') || inp.pressed('PadConfirm'); // controller button 1 = confirm
}

const DIFF_JINGLE_TRACK = 54; // NSF track (from 1) played when a difficulty is picked
const DIFF_FLASH_SEC = 1.5; // the picked option and the star flash this long before the game starts
export function menuUpdate(world) {
  const m = world.menu;
  if (world.musPv && !(m === world.musPv.m && m.screen === 'gameplay' && m.index === world.musPv.index)) stopMusicPreview(world); // the MUSIC sample plays until the cursor moves or you back out
  if (m.screen === 'firstrun') return firstRunUpdate(world, m); // (the FIRST RUN look picker, src/firstrun.js)
  if (m.intro) { // the intro cutscene (intro.js): the game starts when it is over
    const it = m.intro;
    if (it.wait) return; // black screen until the new game has loaded (newGame clears the intro)
    if (it.skipT === undefined && it.t > 0 && (world.input.pressed(KEYS.punch) || world.input.pressed(KEYS.shoot))) it.skipT = 0; // punch / shoot: black screen now
    if (it.skipT !== undefined) { // skipped: the black screen lasts INTRO.fadeOut ticks
      if (++it.skipT >= INTRO.fadeOut) { it.wait = true; world.newGame(); }
      return;
    }
    if (++it.t >= introTicks()) { it.wait = true; world.newGame(); } // a fresh game on the chosen difficulty
    return;
  }
  if (m.flash) { // a difficulty was picked: nothing else works until the flash is over
    if (++m.flash.t >= Math.round(DIFF_FLASH_SEC * TICK_RATE)) {
      const id = m.flash.id;
      m.flash = null;
      world.setDifficultyById(id.slice(5));
      m.intro = { t: 0 }; // the cutscene first
      loadIntroArt();
    }
    return;
  }
  if (m.waiting) return; // OPTIONS is waiting for a key / button
  if (m.screen === 'waiting' || m.screen === 'joinwarn') {
    if (!world.coopGuest()) { // the link to player 1 is gone
      leaveJoin(world);
      world.menu.note = 'NOT CONNECTED TO PLAYER 1';
      return;
    }
    if (m.screen === 'waiting') world.coopWaitTick();
  }
  if ((m.screen === 'versus' || m.screen === 'vsteams' || m.screen === 'vsclash' || m.screen === 'arenaopts') && !world.versusAvailable()) { // the link is gone (or versus is off)
    world.menu = newMenu('main');
    return;
  }
  if (m.vs && (m.screen === 'vsteams' || m.screen === 'vsclash') && m.vs.ids.join() !== world.versusPlayerIds().join()) { // somebody joined or left: set the teams up again
    openSub(world, 'versus', 0);
    world.menu.note = 'PLAYERS CHANGED';
    return;
  }
  if (m.screen === 'arenaopts') {
    if (world.coopGuest() || !world.arenaLobby) { world.menu = newMenu('main'); return; } // (not player 1 any more)
    world.arenaHostTick();
  } else if (m.screen === 'arenaguest') {
    if (!world.coopGuest()) { world.menu = newMenu('main'); return; } // the link to player 1 is gone
    world.arenaGuestTick();
  } else if (world.coopGuest() && world.mode === 'title') world.arenaGuestCheck(); // (player 1 may be on the arena screen already)
  if ((world.mode !== 'title' && world.mode !== 'gameover') || world.menu !== m) return; // (a match may have started; the GAME OVER screen is a menu too)
  if (m.screen === 'charsel') { charSelUpdate(world, m); return; }
  const list = titleItems(world);
  const cur = list[m.index];
  if (cur && cur.id.startsWith('arena:') && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) { // LEFT / RIGHT change the option
    const d = world.input.pressed(KEYS.right) ? 1 : -1;
    if (cur.id === 'arena:char') world.arenaCycleChar(d);
    else if (cur.id === 'arena:level') world.arenaCycleLevel(d);
    else if (cur.id === 'arena:weapons' && world.arenaLobby) world.arenaCycleWeapons(d);
    else if (cur.id === 'arena:bots' && !cur.locked) world.arenaCycleBots(d);
    world.sfx('menuMove');
  }
  if (cur && cur.id.startsWith('vol:')) { // LEFT / RIGHT change the volume (hold to keep going)
    const dir = (world.input.down(KEYS.right) ? 1 : 0) - (world.input.down(KEYS.left) ? 1 : 0);
    if (dir) {
      m.hold = (m.hold || 0) + 1;
      if (m.hold === 1 || (m.hold > 20 && (m.hold - 20) % 3 === 0)) changeVolume(world, cur.id.slice(4), dir * 5);
    } else m.hold = 0;
  }
  if (m.screen === 'scores') { // LEFT / RIGHT turn the pages
    const d = (world.input.pressed(KEYS.right) ? 1 : 0) - (world.input.pressed(KEYS.left) ? 1 : 0);
    if (d) { m.page = (m.page + d + PAGES.length) % PAGES.length; world.sfx('menuMove'); }
  }
  if (cur && cur.id === 'loops' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleLoops(world);
    world.sfx('menuMove');
  }
  if (cur && !cur.locked && cur.id.startsWith('fix:') && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleFix(world, cur.id.slice(4), world.input.pressed(KEYS.left) ? -1 : 1);
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'skin' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleSkin(world, world.input.pressed(KEYS.left) ? -1 : 1);
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'extra' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleExtra(world);
    world.sfx('menuMove');
  }
  if (cur && (cur.id === 'msgall' || cur.id === 'arrows' || cur.id.startsWith('msg:')) && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    if (cur.id === 'msgall') toggleMsgAll(world); else if (cur.id === 'arrows') toggleArrows(world); else toggleMsg(world, cur.id.slice(4));
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'clock' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleClock(world);
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'music' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    toggleMusicSource(world);
    startMusicPreview(world);
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'crt' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    cycleCrt(world, world.input.pressed(KEYS.right) ? 1 : -1);
    world.sfx('menuMove');
  }
  if (cur && (cur.id === 'lcd' || cur.id === 'comp' || cur.id === 'tint') && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    cycleFx(world, cur.id, world.input.pressed(KEYS.right) ? 1 : -1);
    world.sfx('menuMove');
  }
  if (cur && cur.id === 'upscale' && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    cycleUp(world, world.input.pressed(KEYS.right) ? 1 : -1);
    world.sfx('menuMove');
  }
  if (cur && !cur.locked && (cur.id.startsWith('ver:') || cur.id === 'hudcolor') && (world.input.pressed(KEYS.left) || world.input.pressed(KEYS.right))) {
    if (cur.id === 'hudcolor') cycleHudColor(world.input.pressed(KEYS.left) ? -1 : 1); else toggleVersion(world, cur.id.slice(4));
    world.sfx('menuMove');
  }
  const before = m.index;
  const go = m.screen === 'main' && list.length && list[0].col !== undefined ? mainNavigate(world, m, list) : navigate(world, m, list);
  if (m.index !== before) world.sfx('menuMove');
  if (go) titleActivate(world, list[m.index]);
  if (backPressed(world) && m.screen !== 'main' && m.screen !== 'gameover') titleActivate(world, { id: 'back' });
}

export function saveMenuUpdate(world) {
  const m = world.saveMenu;
  const list = saveItems(world);
  if (navigate(world, m, list)) saveActivate(world, list[m.index]);
  if (backPressed(world)) saveActivate(world, { id: m.screen === 'confirm' ? 'no' : 'cancel' });
}

function hit(m, list, cx, cy, click, act) {
  for (let i = 0; i < list.length; i++) {
    const r = m.rects[i];
    if (r && cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h) {
      if (!list[i].disabled) {
        m.index = i;
        if (click) act(list[i], cx);
      }
      return true;
    }
  }
  return false;
}

export function menuPointer(world, cx, cy, click) {
  if (world.menu.screen === 'firstrun') return firstRunPointer(world, cx, cy, click);
  if (world.menu.flash || world.menu.intro) return true;
  return hit(world.menu, titleItems(world), cx, cy, click, (it, x) => titleActivate(world, it, x));
}
export function saveMenuPointer(world, cx, cy, click) {
  return hit(world.saveMenu, saveItems(world), cx, cy, click, (it) => saveActivate(world, it));
}

// mouse wheel over a save file list (CONTINUE / LOAD / SAVE): one file up or down per notch (no wrap). Returns true if it used the wheel.
export function menuWheel(world, dir) {
  let m = null;
  let list = null;
  if (world.mode === 'play' && world.saveMenu && world.saveMenu.screen !== 'confirm') { m = world.saveMenu; list = saveItems(world); }
  else if (world.mode !== 'play' && world.menu && world.menu.screen === 'slots' && !world.menu.flash && !world.menu.intro) { m = world.menu; list = titleItems(world); }
  if (!m) return false;
  let i = m.index;
  for (let n = i + dir; n >= 0 && n < list.length; n += dir) if (!list[n].disabled) { i = n; break; }
  if (i !== m.index) { m.index = i; world.sfx('menuMove'); }
  return true;
}

// ---- drawing --------------------------------------------------------------------------
// a scroll arrow in pixel art (11 x 7 px, black outline): yellow, a lit left edge, a shaded right edge and a darker bottom row.
// x = its centre column, y = its top row, `up` = points up. It bobs 0-1-2-1 px in the direction it points (a step every 130 ms)
// and is a touch brighter at the top of the bob.
function scrollArrow(ctx, x, y, up) {
  const ph = Math.floor(performance.now() / 130) % 4;
  const oy = y + (up ? -[0, 1, 2, 1][ph] : [0, 1, 2, 1][ph]);
  const at = (k) => (up ? oy + k : oy + 6 - k); // k = 0 is the tip row, 6 the base row
  const px = (c, xx, k, w = 1) => { ctx.fillStyle = c; ctx.fillRect(xx, at(k), w, 1); };
  const BASE = ph === 2 ? '#ffe45c' : '#ffd23f', LIT = '#fff6b8', SHADE = '#c47c10', DARK = '#8a5208';
  px('#000', x, 0);                                    // the tip outline
  for (let r = 0; r < 5; r++) {                        // body rows: 1, 3, 5, 7, 9 px wide
    px('#000', x - r - 1, r + 1); px('#000', x + r + 1, r + 1);
    px(BASE, x - r, r + 1, r * 2 + 1);
    if (r) { px(LIT, x - r, r + 1); px(SHADE, x + r, r + 1); }
    if (r === 4) px(SHADE, x - 3, 5, 7);               // the bottom body row is a step darker
    if (r === 4) { px(LIT, x - 4, 5); px(DARK, x + 4, 5); }
  }
  px('#000', x - 5, 6, 11);                            // the base outline
}

// maxVis: when the list is longer, only that many rows show and the list scrolls with the cursor (small arrows mark more above / below)
// ---- the GRAPHICS preview: the player in a small piece of a water room, drawn with the options as they are right now (ART, ROOMS, MAP SKIN, WATER FIX, ...).
// The room is a real one (so ROOMS / MAP SKIN swap its picture like any room); the player is a separate Player standing on the dry strip beside the water.
const GFX_PV = { x: 214, y: 23, w: 122, h: 88, rooms: [79, 78, 80, 81, 82, 83], crop: [18, 58], player: [44, 128], jungle: 6, jcrop: [100, 52], jplayer: [160, 112], desert: 74, dcrop: [60, 56], dplayer: [84, 120], elec: 44, ecrop: [59, 80], eplayer: [120, 140], gas: 43, gcrop: [60, 50], gplayer: [150, 112] };
let gfxPv = null; // { room, jroom, player, jplayer }
let gfxPvLoading = false;
export function ensureGfxPreview(world) {
  if (gfxPv && gfxPv.world === world) return;
  if (gfxPvLoading) return;
  gfxPvLoading = true;
  (async () => {
    try {
      let room = null;
      for (const id of GFX_PV.rooms) { const r = await world.getRoom(id); if (!room) room = r; if (r && isWaterRoom(r)) { room = r; break; } }
      const player = new Player();
      player.facing = 'right'; player.x = GFX_PV.player[0]; player.y = GFX_PV.player[1];
      const jroom = await world.getRoom(GFX_PV.jungle); // the outdoor scene (shown for every option except WATER FIX): jungle ground, so the MAP SKIN snow shows
      const jplayer = new Player();
      jplayer.facing = 'right'; jplayer.x = GFX_PV.jplayer[0]; jplayer.y = GFX_PV.jplayer[1];
      const droom = await world.getRoom(GFX_PV.desert); // the desert scene (shown for DESERT EFFECTS)
      const dplayer = new Player();
      dplayer.facing = 'right'; dplayer.x = GFX_PV.dplayer[0]; dplayer.y = GFX_PV.dplayer[1];
      const groom = await world.getRoom(GFX_PV.gas); // the gas room scene (shown for GAS MIST)
      const gplayer = new Player();
      gplayer.facing = 'down'; gplayer.x = GFX_PV.gplayer[0]; gplayer.y = GFX_PV.gplayer[1];
      const eroom = await world.getRoom(GFX_PV.elec); // the electric floor room (shown for SHOCK EFFECT)
      const eplayer = new Player();
      eplayer.facing = 'down'; eplayer.x = GFX_PV.eplayer[0]; eplayer.y = GFX_PV.eplayer[1];
      gfxPv = { world, room, player, jroom, jplayer, droom, dplayer, groom, gplayer, eroom, eplayer };
      warmGfxPreview(world); // (the heavy first-time work of the water / desert / gas previews, one piece at a time, so switching to them does not stall the sound)
    } catch { /* no preview */ }
    gfxPvLoading = false;
  })();
}
function warmGfxPreview(world) {
  const g = gfxPv;
  if (!g) return;
  const pw = Object.create(world); pw.tickN = 0; pw.editor = false; pw.transition = 0;
  const c = document.createElement('canvas'); c.width = 8; c.height = 8; const cx = c.getContext('2d');
  const steps = [
    () => { pw.room = g.room; pw.player = g.player; drawWaterFix(cx, pw, g.room); },
    () => { pw.room = g.room; pw.player = g.player; drawWaterMotion(cx, pw, g.room, 'waterRipPv'); },
    () => { pw.room = g.droom; pw.player = g.dplayer; drawDesertFx(cx, pw, g.droom, 'desertPv'); },
    () => { pw.room = g.groom; pw.player = g.gplayer; drawGasMist(cx, pw, g.groom, 'gasMistPv'); },
  ];
  steps.forEach((fn, i) => setTimeout(() => { try { if (g.room) fn(); } catch { /* not ready */ } }, 150 + i * 250));
}
function drawGpFrame(ctx, world, id, m) { // GAMEPLAY: the animated preview (src/gpreview.js)
  const { x, y, w, h } = GFX_PV;
  if (hudNew()) hudPanel(ctx, x - 2, y - 2, w + 4, h + 4, { tint: 'blue', r: 1, bw: [1, 1, 1] });
  else { ctx.strokeStyle = '#5a6580'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3); }
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
  drawFontCentered(ctx, 'PREVIEW', x + w / 2, 4, '#ffd23f');
  drawGpPreview(ctx, world, id, GFX_PV, Boolean(world.musPv));
}

// MUSIC: changing the source plays a sample (KSS: song 45, NSF: track 2) until the cursor moves or you leave the screen
const KSS_PREVIEW_SEEK = 0.44; // seconds: song 45 starts with about this much silence in the file, so the sample skips it (change here if it is off)
function startMusicPreview(world) {
  const m = world.menu;
  if (world.music.source === 'kss') world.music.playAux(44, 0, 0, 'kss', KSS_PREVIEW_SEEK); else world.music.playAux(1, 0, 0);
  world.musPv = { m, index: m.index };
}
function stopMusicPreview(world) {
  world.musPv = null;
  world.auxCur = -1; // (the options music comes back by itself)
}

const EXTRA_LABEL = { sway: 'WIND SWAY', motion: 'WATER', desert: 'DESERT', gas: 'GAS MIST', snowfx: 'SNOW WIND', shock: 'SHOCK' };
function drawGfxPreview(ctx, world, water, opt) {
  const { x, y, w, h } = GFX_PV;
  let capText = null;
  if (opt === 'extra') { // EXTRA ANIM: the previews of all its effects, one after the other, each as it is set right now (like DEBUG MSGS)
    const keys = EXTRA_FIXES.filter((k) => k !== 'snowfx' || world.mapSkin === 'snow'), n = Math.floor(performance.now() / 4200) % keys.length, k = keys[n];
    opt = 'fix:' + k; water = k === 'motion';
    capText = `${EXTRA_LABEL[k]}: ${world.fixes[k] === 'colors' ? 'COLORFUL' : world.fixes[k].toUpperCase()}`;
  }
  if (hudNew()) hudPanel(ctx, x - 2, y - 2, w + 4, h + 4, { tint: 'blue', r: 1, bw: [1, 1, 1] });
  else { ctx.strokeStyle = '#5a6580'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3); }
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
  drawFontCentered(ctx, 'PREVIEW', x + w / 2, 4, '#ffd23f');
  if (!gfxPv) return;
  const desert = opt === 'fix:desert' && !!gfxPv.droom;
  const gasPv = (opt === 'fix:gas' || opt === 'fix:nightin') && !!gfxPv.groom; // (NIGHT INSIDE borrows the gas room: a dry building interior)
  const elecPv = opt === 'fix:shock' && !!gfxPv.eroom;
  const useJ = !water && !desert && !gasPv && !elecPv && opt !== 'fix:nightin' && !!gfxPv.jroom; // (NIGHT INSIDE shows the inside of a building)
  const room = elecPv ? gfxPv.eroom : gasPv ? gfxPv.groom : desert ? gfxPv.droom : useJ ? gfxPv.jroom : gfxPv.room, pl = elecPv ? gfxPv.eplayer : gasPv ? gfxPv.gplayer : desert ? gfxPv.dplayer : useJ ? gfxPv.jplayer : gfxPv.player, crop = elecPv ? GFX_PV.ecrop : gasPv ? GFX_PV.gcrop : desert ? GFX_PV.dcrop : useJ ? GFX_PV.jcrop : GFX_PV.crop;
  if (!gfxPv || !room || !room.bg || !world.sprites || !world.sprites.player) return;
  const pw = Object.create(world); // (the world, but with the preview room as the room)
  pw.room = room;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x - crop[0], y - crop[1]);
  ctx.drawImage(world.roomPic(room), 0, 0); // (the jungle scene sways too when EXTRA ANIM is on)
  const springPv = useJ && world.mapSkin === 'spring'; if (springPv) { pw.animTicks = world.animTicks; drawSpringGround(ctx, pw, room); } // SPRING: the rain curtain and the puddles in the preview too
  if (elecPv) { pw.tickN = Math.floor(world.animTicks || 0); pw.editor = false; drawElectric(ctx, pw, room); } // (the grey floor squares flash through their colours)
  if (room === gfxPv.room) {
    // the water preview: he walks from the dry floor into the deep water and back (so the splashes show), over and over
    pw.tickN = Math.floor(world.animTicks || 0); pw.player = pl; pw.editor = false; pw.transition = 0;
    const t = pw.tickN % 640;
    pl.y = GFX_PV.player[1];
    if (t < 60) { pl.x = GFX_PV.player[0]; pl.facing = 'right'; pl.walking = false; }
    else if (t < 116) { pl.x = GFX_PV.player[0] + (t - 60); pl.facing = 'right'; pl.walking = true; }
    else if (t < 300) { pl.x = GFX_PV.player[0] + 56; pl.facing = 'right'; pl.walking = false; }
    else if (t < 356) { pl.x = GFX_PV.player[0] + 56 - (t - 300); pl.facing = 'left'; pl.walking = true; }
    else { pl.x = GFX_PV.player[0]; pl.facing = 'left'; pl.walking = false; }
    pl.anim = t;
    drawWaterFix(ctx, pw, room);
    drawWaterMotion(ctx, pw, room, 'waterRipPv');
    drawWetFeet(ctx, pw, room, 'wetFeetPv');
  } else if (gasPv) {
    pw.tickN = Math.floor(world.animTicks || 0); pw.player = pl; pw.editor = false; pw.transition = 0; pl.walking = false;
    if (opt === 'fix:gas') drawGasMist(ctx, pw, room, 'gasMistPv');
  } else if (desert) {
    // the desert preview: he walks right and back over the sand (footprints, kicked-up grains) while the wind puffs go by
    pw.tickN = Math.floor(world.animTicks || 0); pw.player = pl; pw.editor = false; pw.transition = 0;
    const t = pw.tickN % 360;
    pl.y = GFX_PV.dplayer[1];
    if (t < 40) { pl.x = GFX_PV.dplayer[0]; pl.facing = 'right'; pl.walking = false; }
    else if (t < 100) { pl.x = GFX_PV.dplayer[0] + (t - 40); pl.facing = 'right'; pl.walking = true; }
    else if (t < 220) { pl.x = GFX_PV.dplayer[0] + 60; pl.facing = 'right'; pl.walking = false; }
    else if (t < 280) { pl.x = GFX_PV.dplayer[0] + 60 - (t - 220); pl.facing = 'left'; pl.walking = true; }
    else { pl.x = GFX_PV.dplayer[0]; pl.facing = 'left'; pl.walking = false; }
    pl.anim = t;
    drawDesertFx(ctx, pw, room, 'desertPv');
  }
  if (elecPv) { // the shock effect: you stand on the grass and get shocked for a moment, then a rest, over and over
    const t = Math.floor(world.animTicks || 0) % 170;
    pw.tickN = Math.floor(world.animTicks || 0); pw.shockUntil = t < 110 ? pw.tickN + 10 : 0; pl.walking = false; pl.dead = false;
    drawShock(ctx, pw, pl, 'back');
    const so = shockOffset(pw); ctx.save(); ctx.translate(0, so);
    try { pl.draw(ctx, pw); } catch { /* sprites still loading */ }
    ctx.restore();
    drawShock(ctx, pw, pl, 'front');
  } else try { pl.draw(ctx, pw); } catch { /* sprites still loading */ }
  if (springPv) drawSpringRain(ctx, pw); // (the rain streaks and splashes in front of him)
  gfxPv.lastPl = { x: x + pl.x - crop[0], y: y + pl.y - crop[1] }; // (where he stands in the picture: the NIGHT LIGHT circle follows him)
  ctx.restore();
  if (capText) { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x, y + h - 11, w, 11); drawFontCentered(ctx, capText, x + w / 2, y + h - 9, '#ffd23f'); }
}

// the main screen: two columns of entries (col 0 left, col 1 right) with EXIT centred under both. Greyed entries are dim and cannot be picked.
function drawMainColumns(ctx, list, m) {
  m.rects = list.map(() => null);
  const PITCH = 16, TOP = 86, CX = [TOTAL_W / 2 - 78, TOTAL_W / 2 + 70];
  const rowIn = {};
  list.forEach((it, i) => {
    let x, y;
    if (it.col === 2) { x = TOTAL_W / 2; y = TOP + 4 * PITCH + 6; } else { rowIn[it.col] = (rowIn[it.col] ?? -1) + 1; x = CX[it.col]; y = TOP + rowIn[it.col] * PITCH; }
    const sel = i === m.index && !it.disabled;
    const w = fontWidth(it.label);
    m.rects[i] = { x: x - w / 2 - 12, y: y - 3, w: w + 24, h: PITCH - 2 };
    if (sel) {
      if (hudNew()) hudPanel(ctx, x - w / 2 - 12, y - 3, w + 24, 13, { tint: 'grey', r: 1, bw: [1, 0, 1] });
      else { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(x - w / 2 - 12, y - 3, w + 24, 13); }
      drawFont(ctx, '*', x - w / 2 - 10, y, '#ffd23f');
    }
    drawFontCentered(ctx, it.label, x, y, it.disabled ? '#4a4f5c' : sel ? '#ffffff' : '#9aa7c0');
  });
}

function drawList(ctx, list, m, top, heading, pitch = ITEM_H, maxVis = 0, cx = TOTAL_W / 2) {
  m.rects = list.map(() => null);
  let y0 = top;
  const vis = maxVis && list.length > maxVis ? maxVis : list.length;
  let first = 0;
  if (vis < list.length) {
    first = Math.max(0, Math.min(m.scroll || 0, list.length - vis));
    if (m.index < first) first = m.index;
    if (m.index >= first + vis) first = m.index - vis + 1;
    m.scroll = first;
    const ax = cx === TOTAL_W / 2 ? cx + 120 : cx + 98;
    if (first > 0) scrollArrow(ctx, ax, top - 4, true);
    if (first + vis < list.length) scrollArrow(ctx, ax, top + (vis - 1) * pitch + 3, false);
  }
  if (heading) {
    drawFontCentered(ctx, heading, cx, y0 - 22, '#ffd23f');
  }
  list.forEach((it, i) => {
    if (i < first || i >= first + vis) return;
    const y = y0 + (i - first) * pitch;
    const sel = i === m.index && !it.disabled;
    const w = fontWidth(it.label);
    m.rects[i] = { x: cx - w / 2 - 12, y: y - 3, w: w + 24, h: pitch - 2 };
    const blinkOff = sel && m.flash && Math.floor(m.flash.t / 6) % 2 === 1; // a picked difficulty: the label and the star flash (6 ticks on, 6 off)
    if (sel) {
      if (hudNew()) hudPanel(ctx, cx - w / 2 - 12, y - 3, w + 24, 13, { tint: 'grey', r: 1, bw: [1, 0, 1] }); // (always 13 tall: it fits the font whatever the spacing)
      else { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(cx - w / 2 - 12, y - 3, w + 24, Math.max(pitch - 2, 13)); } // (always 13 tall: it fits the font whatever the spacing, as in the new HUD)
      if (!blinkOff) drawFont(ctx, '*', cx - w / 2 - 10, y, '#ffd23f'); // the star is the cursor
    }
    if (!blinkOff) drawFontCentered(ctx, it.label, cx, y, it.disabled ? '#4a4f5c' : it.locked ? (sel ? '#8a93a8' : '#4a4f5c') : sel ? '#ffffff' : '#9aa7c0');
  });
}

const DIFF_COLOR = { easy: '#7fd99a', normal: '#e8ecf5', hard: '#ffb04a', extreme: '#ff5a5a' };
const BOX_W = 316;
const BOX_H = 34;
let slotWorld = null;
let slotSprite = null; // the player's standing picture shown in every save file box (set each time a list is drawn)

// one save file as a box: the player's picture in a frame on the left; then the save name with the difficulty under it (and CO-OP once
// co-op was used in that file); PLAY time with TOTAL time under it; ROOM with DEATHS under it. Times are h:mm:ss, capped at 9:59:59.
function drawSlotBox(ctx, x, y, label, d, sel, dim) {
  if (hudNew()) hudPanel(ctx, x, y, BOX_W, BOX_H, { tint: sel ? 'grey' : 'blue', r: 1, bw: [1, 1, 1] });
  else {
    ctx.fillStyle = sel ? '#1b2a4a' : '#0b0f1a';
    ctx.fillRect(x, y, BOX_W, BOX_H);
    ctx.strokeStyle = sel ? '#ffd23f' : dim ? '#2a2f3c' : '#5a6580';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
  }
  const ink = dim ? '#4a4f5c' : sel ? '#ffffff' : '#c8d0e0';
  const soft = dim ? '#4a4f5c' : '#9aa7c0';
  // the picture frame (22 x 30) with the unarmed, downward-facing standing sprite (its 15 x 29 figure)
  ctx.fillStyle = '#000';
  ctx.fillRect(x + 3, y + 2, 22, 30);
  ctx.strokeStyle = dim ? '#2a2f3c' : '#3f4a66';
  ctx.strokeRect(x + 3.5, y + 2.5, 21, 29);
  if (d && slotSprite) {
    // the character and outfit the file was saved with (older files: the default); winter sleeves are not shown here
    const lk = d.look || 'default';
    const vs = slotWorld && slotWorld.sprites && slotWorld.sprites.player && slotWorld.sprites.player.variants;
    const spr = (vs && vs[lk] && vs[lk].unarmed && vs[lk].unarmed.down.stand) || slotSprite;
    ctx.drawImage(spr.canvas(lk), 0, 0, 16, 29, x + 6, y + 3, 16, 29);
  }
  const tx = x + 31;
  drawFont(ctx, label, tx, y + 3, ink);
  if (!d) {
    drawFont(ctx, 'EMPTY', tx, y + 13, '#4a4f5c');
    return;
  }
  drawFont(ctx, (d.difficulty || '').toUpperCase(), tx, y + 13, dim ? '#4a4f5c' : DIFF_COLOR[d.difficulty] || '#e8ecf5');
  if (d.coopUsed || d.coop) drawFont(ctx, 'CO-OP', tx, y + 23, dim ? '#4a4f5c' : '#7fd99a'); // co-op was used at some time in this file
  const sec = (t) => (Number.isFinite(t) ? fmtClock(t / TICK_RATE) : '--');
  drawFont(ctx, `PLAY ${sec(d.time)}`, x + 104, y + 3, soft);
  drawFont(ctx, `TOTAL ${sec(d.totalTime)}`, x + 104, y + 13, soft);
  const room = `ROOM ${d.room.id}`;
  const deaths = `DEATHS ${d.deaths || 0}`;
  drawFont(ctx, room, x + BOX_W - 6 - fontWidth(room), y + 3, ink);
  drawFont(ctx, deaths, x + BOX_W - 6 - fontWidth(deaths), y + 13, soft);
}

// a list whose entries with a `slot` are boxes (clickable like any row); the rest are text rows underneath
function drawSlotList(ctx, list, m, top, heading, world) {
  slotWorld = world;
  slotSprite = world && world.sprites && world.sprites.player ? world.sprites.player.unarmed.down.stand : null;
  const cx = TOTAL_W / 2;
  m.rects = list.map(() => null);
  if (heading) drawFontCentered(ctx, heading, cx, 4, '#ffd23f');
  // more files than fit on the screen: a window of them scrolls with the cursor
  const hOf = (it) => (it.slot !== undefined ? BOX_H + 2 : 16);
  const bottom = GAME_H - 12;
  let s = Math.min(m.scroll || 0, Math.max(0, list.length - 1));
  if (m.index < s) s = m.index;
  const fits = (from, to) => { let h = 0; for (let k = from; k <= to; k++) h += hOf(list[k]); return top + h <= bottom; };
  while (m.index >= s && !fits(s, m.index) && s < m.index) s++;
  m.scroll = s;
  let y = top;
  let last = s - 1;
  for (let i = s; i < list.length; i++) {
    const it = list[i];
    if (!fits(s, i)) break;
    last = i;
    const sel = i === m.index && !it.disabled;
    if (it.slot !== undefined) {
      const x = Math.round(cx - BOX_W / 2);
      drawSlotBox(ctx, x, y, it.label, it.data, sel, it.disabled);
      m.rects[i] = { x, y, w: BOX_W, h: BOX_H };
      y += BOX_H + 2;
    } else {
      const w = fontWidth(it.label);
      y += 2;
      m.rects[i] = { x: cx - w / 2 - 12, y: y - 3, w: w + 24, h: 14 };
      if (sel) {
        if (hudNew()) hudPanel(ctx, cx - w / 2 - 12, y - 3, w + 24, 13, { tint: 'grey', r: 1, bw: [1, 0, 1] });
        else { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(cx - w / 2 - 12, y - 3, w + 24, 14); }
        drawFont(ctx, '*', cx - w / 2 - 10, y, '#ffd23f');
      }
      drawFontCentered(ctx, it.label, cx, y, sel ? '#ffffff' : '#9aa7c0');
      y += 14;
    }
  }
  // arrows: more files above / below (pixel arrows that bob), with a word at the bottom
  if (s > 0) {
    const hw = heading ? fontWidth(heading) / 2 + 14 : 0;
    scrollArrow(ctx, Math.round(cx - hw - 6), 5, true); scrollArrow(ctx, Math.round(cx + hw + 6), 5, true);
  }
  if (last < list.length - 1) {
    const w = fontWidth('MORE FILES');
    drawFont(ctx, 'MORE FILES', cx - w / 2, GAME_H - 10, '#ffd23f');
    scrollArrow(ctx, Math.round(cx - w / 2 - 10), GAME_H - 10, false); scrollArrow(ctx, Math.round(cx + w / 2 + 10), GAME_H - 10, false);
  }
}

// BEST SCORES: one page per main-game difficulty, then the two versus modes; LEFT / RIGHT turns the pages
function drawScores(ctx, world, m) {
  const page = PAGES[m.page] || PAGES[0];
  const list = world.scores.list(page);
  drawFontCentered(ctx, 'BEST SCORES', TOTAL_W / 2, 4, '#ffd23f');
  drawFont(ctx, 'LEFT', 6, 18, '#555b6b');
  drawFont(ctx, 'RIGHT', TOTAL_W - 6 - fontWidth('RIGHT'), 18, '#555b6b');
  drawFontCentered(ctx, page.kind === 'main' ? `${page.label} DIFFICULTY` : page.label, TOTAL_W / 2, 18, '#ffffff');
  PAGES.forEach((p, i) => { ctx.fillStyle = i === m.page ? '#ffd23f' : '#2a3040'; ctx.fillRect(Math.round(TOTAL_W / 2 - PAGES.length * 5 + i * 10), 31, 8, 3); });
  const x = 20;
  if (!list.length) {
    drawFontCentered(ctx, 'NO SCORES YET', TOTAL_W / 2, 84, '#9aa7c0');
    if (page.kind === 'versus' && !VERSUS.enabled) drawFontCentered(ctx, 'VERSUS IS NOT AVAILABLE YET', TOTAL_W / 2, 98, '#555b6b');
  } else if (page.kind === 'main') {
    drawFont(ctx, MAIN_HEADER, x, 40, '#555b6b');
    list.forEach((rec, i) => drawFont(ctx, mainLine(rec, i), x, 52 + i * 12, i === 0 ? '#ffd23f' : '#c8d0e0'));
  } else {
    list.slice(0, 5).forEach((e, i) => {
      const [a, b] = versusLines(e, i);
      drawFont(ctx, a, x, 42 + i * 25, i === 0 ? '#ffd23f' : '#c8d0e0');
      if (b) drawFont(ctx, b, x, 42 + i * 25 + 10, '#7f8aa3');
    });
  }
  drawList(ctx, titleItems(world), m, GAME_H - 34);
}

// what the selected GAME OVER option does (the menu font: capital letters, digits and . , : ; ' - only)
const GAMEOVER_HELP = {
  'go:continue': ['CONTINUE STARTS THIS ROOM AGAIN', 'FROM WHERE YOU CAME IN. NOTHING IS', 'RESTORED: LIFE, RATIONS AND AMMO', 'ARE AS THEY WERE WHEN YOU ENTERED.'],
  'go:checkpoint': ['CHECKPOINT KEEPS ALL YOUR ITEMS', 'AND PROGRESS BUT SENDS YOU BACK', 'TO THE LAST CHECKPOINT ROOM.', 'LIFE, RATIONS AND AMMO ARE FULL.'],
  'go:load': ['LOAD A SAVE FILE.'],
  'go:exit': ['BACK TO THE MAIN MENU.'],
};

// what the highlighted GRAPHICS / GAMEPLAY option does (menu font: capitals, digits and . , : ; ' - only; 40 letters a line at most)
// the explanation lines are re-flowed to fit the screen (the box border included), so none of them can run off the side
function wrapHelp(lines) {
  const maxW = TOTAL_W - 28;
  const out = [];
  let cur = '';
  for (const word of lines.join(' ').split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (cur && fontWidth(t) > maxW) { out.push(cur); cur = word; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

const OPTION_HELP = {
  crt: ['OFF: NO FILTERS USED.', 'SCANLINES: DARK LINES BETWEEN THE ROWS', 'OF THE PICTURE, LIKE AN OLD SCREEN.', 'CRT: SCANLINES PLUS GLOW, A SCREEN MASK', 'AND ROUNDED CORNERS, LIKE AN OLD TV.'],
  extra: ['ALL ON: EVERY EXTRA ANIMATION BELOW IS ON', '(WIND SWAY, WATER MOTION, DESERT, GAS, SNOW', 'WIND, SHOCK EFFECT). ALL OFF: NONE OF THEM.', 'CUSTOM: YOU PICKED THEM ONE BY ONE.'],
  'fix:sway': ['ON: THE JUNGLE TREES SWAY IN THE WIND,', 'THE GRASS MOVES A LITTLE AND THE STARS', 'TWINKLE. NOT WITH THE SNOW SKIN.'],
  'fix:shock': ['COLORFUL: ELECTRICITY RISES OUT OF THE FLOOR AND', 'FLASHES THROUGH YELLOW, BLUE, RED AND PURPLE,', 'EVERY LINE IN ITS OWN TIME. YELLOW: THE SAME IN', 'YELLOW AND WHITE. OFF: NO SHOCK EFFECT.'],
  skin: ['SUMMER: THE NORMAL MAPS. WINTER: SNOW OUTDOORS,', 'SNOW SUITS, SCARVES, A DARK BLUE LOOK INDOORS.', 'FALL: RED LEAVES, LEAF PILES, RED FLOORS.', 'SPRING: RAIN, WIND, PUDDLES, THUNDER.', 'SEASONAL: THE SEASON OF YOUR COMPUTER DATE.'],
  'fix:water': ['BLUE: THE WATER IN THE WATER ROOMS IS', 'DRAWN BLUE, WITH LIGHTER SHALLOW WATER.', 'GREY: THE WATER AS IT WAS FIRST DRAWN.'],
  'fix:motion': ['NORMAL OR CALM: HOW MUCH THE WATER MOVES', '(CALM IS ABOUT HALF). OFF: STILL WATER.'],
  upscale: ['SMOOTHS THE JAGGED EDGES OF THE PIXEL ART 2X OR 4X,', 'BUT LEAVES THE CHECKERED DITHER SHADING ALONE.', 'WORKS TOGETHER WITH THE CRT FILTER.'],
  lcd: ['A FAINT GRID BETWEEN THE PIXELS, LIKE A HANDHELD', 'SCREEN. A GENTLER ALTERNATIVE TO SCANLINES.', 'FADES OUT ON SMALL WINDOWS.'],
  comp: ['A SOFT HORIZONTAL SMEAR LIKE AN OLD TV CABLE.', 'BLENDS THE CHECKERED DITHER INTO SMOOTH SHADING.', 'LIGHT OR FULL.'],
  tint: ['TINTS THE WHOLE PICTURE: SEPIA, MONOCHROME, AMBER,', 'GREEN, GAME BOY OR COLD. THE GAME ITSELF', 'IS NOT CHANGED, ONLY THE SCREEN.'],
  'fix:snowfx': ['ON: WITH THE SNOW SKIN THERE IS WEATHER. THE WIND', 'CHANGES, TREES SWAY AND LOSE LITTLE BITS OF SNOW,', 'THE SNOWFALL GETS LIGHTER AND HEAVIER. EXTRA ANIM.'],
  'fix:nightin': ['DARK: BUILDINGS GET THE NIGHT LOOK TOO. LIT: THE', 'LIGHTS ARE ON INSIDE, NO NIGHT LOOK. I ROOMS', 'AND BOSS ROOMS ARE ALWAYS LIT.'],
  'fix:nightlight': ['WITH NIGHT ON, A SOFT CIRCLE OF WARM LIGHT', 'FOLLOWS YOU AND EVERY GUARD, AND THE AREAS', 'AROUND GET DARKER. PATHS STAY OPEN.'],
  'fix:night': ['A LOW-LIGHT DARK BLUE NIGHT LOOK FOR THE PLAY AREA', 'INDOORS AND OUTDOORS, NOT THE HUD. PATHS AND', 'BRIGHT PLACES STAY LIT. LIGHT OR DARK.'],
  'fix:gas': ['ON: THE FLOOR OF THE GAS ROOMS SWAYS A LITTLE', 'AND A VERY MILD MIST DRIFTS OVER IT.', 'OFF: PLAIN FLOOR.'],
  'fix:desert': ['ON: THE DESERT ROOMS HAVE WIND RIPPLES, SMALL', 'DUST PUFFS, FOOTPRINTS AND KICKED UP GRAINS.', 'WITH THE SNOW SKIN: ONLY FOOTPRINTS AND SNOW.', 'OFF: PLAIN GROUND.'],
  'fix:laser': ['ON = THE FIXED LASER PICTURES, OFF = THE', 'FIRST OLD ONES. ONLY FOR THE OLD SPRITES:', 'GREYED OUT WHILE SPRITES - NEW.'],
  'fix:traps': ['BRICKS: A FLOOR TRAP ERASES FROM THE MIDDLE', 'AND LEAVES BRICKS UNDERNEATH.', 'HOLE: IT LEAVES A BLACK HOLE.'],
  'fix:jetpack': ['ON OR OFF. KEEPS YOUR CHOICE FOR THE', 'JETPACK FIX. ONLY FOR THE OLD SPRITES: GREYED', 'OUT WHILE SPRITES - NEW.'],
  'ver:art': ['NEW SPRITES ARE THE UPGRADED, 16-BIT', 'PLAYER, GUARDS, DOGS, ITEMS, WEAPONS.'],
  'ver:rooms': ['NEW ROOMS ARE THE UPGRADED, 16-BIT', 'PICTURES. OLD ROOMS ARE THE ORIGINALS.'],
  'hudcolor': ['THE COLOUR OF THE NEW HUD: BLUE, RED,', 'GREEN, BLACK OR SLATE. NEW HUD ONLY.'],
  'ver:hud': ['NEW HUD IS THE SHADED, ROUNDED, BLUE', 'SIDE PANELS, TEXT BOXES AND MENUS.'],
  'ver:script': ['CHOOSE BETWEEN THE ORIGINAL SCRIPT', 'AND A FIXED VERSION OF THE SCRIPT.'],
  loops: ['ON: AN EXIT THAT LEADS BACK INTO ITS OWN', 'ROOM WORKS, SO A ROOM CAN LOOP.', 'OFF: THAT EXIT DOES NOTHING, WHICH', 'PREVENTS ENDLESS ROOM LOOPS.'],
  clock: ['CHOOSE WHETHER THE CLOCK AT THE BOTTOM', 'OF THE LEFT BOX SHOWS PLAY TIME OR', 'TOTAL TIME.'],
  msgall: ['ALL ON: EVERY DEBUG MESSAGE BAR SHOWS.', 'ALL OFF: NONE OF THEM SHOW.', 'CUSTOM: YOU PICKED THEM ONE BY ONE.'],
  'msg:pickup': ['THE BAR AT THE TOP WHEN YOU PICK', 'SOMETHING UP, LIKE GOT AMMO.'],
  'msg:item': ['THE BAR AT THE TOP WHEN YOU USE OR', 'SWITCH ITEMS AND WEAPONS.'],
  'msg:warn': ['THE BAR AT THE TOP FOR WARNINGS, LIKE', 'NO AMMO, NEEDS CARD OR NO ITEM.'],
  'msg:rank': ['THE BAR AT THE TOP WHEN YOU RESCUE', 'SOMEONE OR EARN A RANK POINT.'],
  'msg:sys': ['THE BAR AT THE TOP FOR SAVING, THE', 'DIFFICULTY, SCREENSHOTS AND CO-OP.'],
  arrows: ['ON: THE BLINKING ARROWS THAT POINT', 'THE WAY SHOW IN THE ROOMS.', 'OFF: THEY ARE HIDDEN.'],
  music: ['SWITCH YOUR MUSIC CHOICE BETWEEN THE', 'ORIGINAL NSF SOUNDTRACK AND THE MSX', 'SOUNDTRACK.'],
};

// what the highlighted UNLOCKABLES entry is
const UNLOCK_HELP = {
  'unl:kss': ['ALLOWS PLAYERS TO CHOOSE THE MSX', 'SOUNDTRACK FROM THE GAMEPLAY MENU'],
};

// the arena options / ready screens: who is in, who is ready, and a line about the highlighted option
function drawArenaLobby(ctx, world, m) {
  const host = m.screen === 'arenaopts';
  const L = host ? world.arenaLobby : world.arenaGuest;
  const ids = host ? world.versusPlayerIds() : (L && L.ids && L.ids.length ? L.ids : [1, world.myId()]);
  const ready = host ? (L ? L.ready : {}) : (L ? L.readyMap || {} : {});
  const bots = L ? L.bots || 0 : 0;
  const top = host ? 138 : 92;
  const cols = ['#3fe06a', '#ff9a2e', '#5a7aff', '#c0405a'];
  ids.forEach((id, i) => {
    const y = top + i * 10;
    const you = id === world.myId();
    const isReady = id === world.myId() ? world.arenaIsReady() : Boolean(ready[id]);
    drawFont(ctx, `P${id}${you ? ' YOU' : ''}`, 64, y, cols[(id - 1) % 4]);
    drawFont(ctx, isReady ? 'READY' : 'WAIT', 160, y, isReady ? '#7fd99a' : '#7f8aa3');
  });
  if (host && bots > 0) drawFont(ctx, `${bots} BOT${bots > 1 ? 'S' : ''} JOIN`, 64, top + ids.length * 10, '#9aa7c0');
  if (!host) { drawFontCentered(ctx, 'WAITING FOR PLAYER 1', TOTAL_W / 2, 150, '#9aa7c0'); drawFontCentered(ctx, `WEAPONS - ${weaponTypeLabel(L && L.weapons)}`, TOTAL_W / 2, 162, '#7f8aa3'); }
  const cur = titleItems(world)[m.index];
  const help = { 'arena:weapons': (WEAPON_TYPES.find((w) => w.id === (L && L.weapons)) || WEAPON_TYPES[0]).help, 'arena:bots': host && world.arenaMaxBots() === 0 ? 'THE ARENA IS FULL: 4 PLAYERS' : 'CPU PLAYERS. LEFT OR RIGHT', 'arena:char': ARENA_CHARACTERS_NOTE(world), 'arena:level': 'LEVEL' }[cur && cur.id];
  if (help && cur.id !== 'arena:level') drawFontCentered(ctx, help, TOTAL_W / 2, host ? 126 : 82, '#7f8aa3');
}
const ARENA_CHARACTERS_NOTE = (world) => (world.arenaChars().length > 1 ? 'LEFT OR RIGHT' : 'MORE CHARACTERS LATER');

export function drawMenu(ctx, world) {
  if (world.menu && world.menu.intro) return drawIntro(ctx, world.menu.intro.t, world.menu.intro.skipT, world.mapSkin === 'snow', world.fixes.snowfx !== 'off', world.mapSkin);
  if (hudNew()) hudPanel(ctx, 0, 0, TOTAL_W, GAME_H, { bw: [1, 1, 1] }); // HUD NEW: the blue panel is the background of every menu
  else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, TOTAL_W, GAME_H); }
  const m = world.menu;
  if (m.screen === 'firstrun') return drawFirstRun(ctx, world, m);
  if (m.screen === 'main' && world.mode === 'title') drawTitleLogo(ctx); // (the logo's text ends at row 65: the list starts below it)
  if (m.screen === 'main') { const L = titleItems(world); if (L.length && L[0].col !== undefined) drawMainColumns(ctx, L, m); else drawList(ctx, L, m, L.length > 4 ? MAIN_TOP - 14 : MAIN_TOP); }
  else if (m.screen === 'gameover') {
    drawFontCentered(ctx, 'GAME OVER', TOTAL_W / 2, 24, '#ff5a5a');
    drawList(ctx, titleItems(world), m, 46);
    const cur = titleItems(world)[m.index];
    (GAMEOVER_HELP[cur && cur.id] || []).forEach((t, i) => drawFontCentered(ctx, t, TOTAL_W / 2, 126 + i * 11, '#9aa7c0'));
  }
  else if (m.screen === 'waiting') {
    const dots = '.'.repeat(1 + (Math.floor(performance.now() / 400) % 3));
    drawFontCentered(ctx, world.hostIn ? 'JOINING PLAYER 1' + dots : 'WAITING FOR PLAYER 1' + dots, TOTAL_W / 2, 56, '#ffd23f');
    if (!world.hostIn) drawFontCentered(ctx, 'THEY MUST PRESS START OR LOAD FILE', TOTAL_W / 2, 72, '#9aa7c0');
    drawList(ctx, titleItems(world), m, 110);
  } else if (m.screen === 'joinwarn') {
    drawFontCentered(ctx, 'JOIN PLAYER 1?', TOTAL_W / 2, 34, '#ff8a6a');
    ['YOUR CURRENT GAME WILL BE LOST', 'IF IT IS NOT SAVED.', 'YOU WILL CONTINUE FROM WHERE', 'PLAYER 1 IS IN THEIR GAME.'].forEach((t, i) => drawFontCentered(ctx, t, TOTAL_W / 2, 52 + i * 11, '#c8d0e0'));
    drawList(ctx, titleItems(world), m, 112);
  } else if (m.screen === 'charsel') drawCharSel(ctx, world, m);
  else if (m.screen === 'scores') drawScores(ctx, world, m);
  else if (m.screen === 'slots') drawSlotList(ctx, titleItems(world), m, 16, 'LOAD FILE', world);
  else if (m.screen === 'keys' || m.screen === 'pad') drawList(ctx, titleItems(world), m, 26, m.screen === 'keys' ? 'KEYBOARD' : 'CONTROLLER', 13);
  else {
    const heading = { arenaopts: 'ARENA', arenaguest: 'ARENA', difficulty: 'SELECT DIFFICULTY', options: 'OPTIONS', controls: 'CONTROLS', volume: 'VOLUME', graphics: 'GRAPHICS', gfx_art: 'ART STYLE', gfx_filters: 'FILTERS', gfx_effects: 'EFFECTS', gfx_fixes: 'FIXES', gameplay: 'GAMEPLAY', unlockables: 'UNLOCKABLES', versus: 'VERSUS', vsteams: 'TEAM INFILTRATION', vsclash: 'CLASH' }[m.screen] || 'OPTIONS';
    const arenaScr = m.screen === 'arenaopts' || m.screen === 'arenaguest';
    const gfx = GFX_SUBS.includes(m.screen) || m.screen === 'gameplay';
    if (GFX_SUBS.includes(m.screen)) { ensureGfxPreview(world); ensureGpPreview(world); }
    else if (m.screen === 'options' || m.screen === 'graphics') ensureGfxPreview(world); // (the GRAPHICS previews warm up while you are still in OPTIONS)
    if (m.screen === 'gameplay') ensureGpPreview(world);
    drawList(ctx, titleItems(world), m, m.screen === 'difficulty' ? LIST_TOP : arenaScr ? 44 : gfx ? 26 : 52, heading, gfx ? 11 : arenaScr ? 14 : ITEM_H, gfx ? 7 : 0, gfx ? 106 : TOTAL_W / 2); // GRAPHICS has many options: it scrolls; its list sits on the left, the preview on the right
    if (m.screen === 'gameplay') { const c = titleItems(world)[m.index]; drawGpFrame(ctx, world, c && c.id, m); }
    else if (gfx && (titleItems(world)[m.index] || {}).id === 'fix:traps') drawGpFrame(ctx, world, 'fix:traps', m);
    else if (gfx) { const c = titleItems(world)[m.index]; drawGfxPreview(ctx, world, !!c && (c.id === 'fix:water' || c.id === 'fix:motion'), c && c.id); }
    { // NIGHT / NIGHT LIGHT: the preview is tinted on the graphics card (a canvas readback every frame made the game and sound stutter)
      const cur = titleItems(world)[m.index], lvl = world.fixes.night;
      if (GFX_SUBS.includes(m.screen) && cur && (cur.id === 'fix:night' || cur.id === 'fix:nightlight' || cur.id === 'fix:nightin') && lvl !== 'off' && !(cur.id === 'fix:nightin' && world.fixes.nightin === 'lit')) {
        const crt = world.crt, tr = ctx.getTransform(), ox = Math.round(tr.e), oy = Math.round(tr.f);
        if (crt.setNight(lvl)) {
          crt.nightLive = true; crt.nightRect = [ox + GFX_PV.x + 1, oy + GFX_PV.y + 1, ox + GFX_PV.x + GFX_PV.w - 1, oy + GFX_PV.y + GFX_PV.h - 1];
          crt.nightAmbient = world.fixes.nightlight !== 'off';
          crt.nightGlow = gfxPv && gfxPv.lastPl && crt.nightAmbient ? [{ x: ox + gfxPv.lastPl.x, y: oy + gfxPv.lastPl.y - 14, r: 30 }] : null;
        } else nightPass(ctx, ox + GFX_PV.x + 1, oy + GFX_PV.y + 1, GFX_PV.w - 2, GFX_PV.h - 2, lvl);
      }
    }
    if (GFX_SUBS.includes(m.screen) || m.screen === 'gameplay') {
      const cur = titleItems(world)[m.index];
      wrapHelp(OPTION_HELP[cur && cur.id] || []).forEach((tx, i) => drawFontCentered(ctx, tx, TOTAL_W / 2, 118 + i * 11, '#9aa7c0'));
    }
    if (m.screen === 'unlockables') {
      const cur = titleItems(world)[m.index];
      wrapHelp(UNLOCK_HELP[cur && cur.id] || []).forEach((tx, i) => drawFontCentered(ctx, tx, TOTAL_W / 2, 150 + i * 11, '#9aa7c0'));
    }
    if (m.vs && m.vs.ids.length === 1) drawFontCentered(ctx, 'PRACTICE - NO OPPONENTS', TOTAL_W / 2, 150, '#9aa7c0');
    if (m.screen === 'arenaopts' || m.screen === 'arenaguest') drawArenaLobby(ctx, world, m);
    if (m.screen === 'versus') {
      const cur = titleItems(world)[m.index];
      if (cur && cur.locked) drawFontCentered(ctx, 'NOT AVAILABLE YET', TOTAL_W / 2, 150, '#7f8aa3');
    }
  }
  if (world.net) drawFont(ctx, `CO-OP ${world.coopLabel()}`, 3, GAME_H - 10, '#7fd99a');
  if (m.note) drawFontCentered(ctx, m.note, TOTAL_W / 2, 170, '#ffd23f');
  drawFont(ctx, 'UP DOWN ENTER', TOTAL_W - 3 - fontWidth('UP DOWN ENTER'), GAME_H - 10, '#555b6b');
}

// the SAVE button's menu: drawn over the (paused) game
export function drawSaveMenu(ctx, world) {
  if (hudNew()) hudPanel(ctx, 0, 0, TOTAL_W, GAME_H, { bw: [1, 1, 1] });
  else { ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.fillRect(0, 0, TOTAL_W, GAME_H); }
  const m = world.saveMenu;
  if (m.screen === 'confirm') {
    slotWorld = world;
    slotSprite = world.sprites && world.sprites.player ? world.sprites.player.unarmed.down.stand : null;
    drawFontCentered(ctx, 'OVERWRITING SAVE, ARE YOU SURE?', TOTAL_W / 2, 56, '#ff8a6a');
    drawSlotBox(ctx, Math.round(TOTAL_W / 2 - BOX_W / 2), 66, slotLabel(m.slot), world.saves[m.slot], false, false);
    drawList(ctx, saveItems(world), m, 106);
  } else {
    drawSlotList(ctx, saveItems(world), m, 18, 'SAVE TO WHICH FILE?', world);
  }
}
