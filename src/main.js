import { shotgunBulletStage, shotgunBulletBox } from './shotgun.js?v=mx5gra86';
import { drawSnow, hasSkinPicture, hasFallPicture, skinNameOf, effectiveSkin, isSpringWeatherRoom } from './snow.js?v=mx5gra86';
import { drawFallGround, drawFallAir } from './fallleaves.js?v=mx5gra86';
import { openP2pDialog } from './p2p.js?v=mx5gra86';
import { springPic, drawSpringGround, drawSpringRain, setAudioWorld } from './spring.js?v=mx5gra86';
import { backupTick, cameraTick, laserTick, drawLaser, laserRect, backupReset, backupOn, roomBackupDefault, drawCameras, drawCameraCones, backupDone, loadCameraArt, cameraPos } from './backup.js?v=mx5gra86';
import { minesClear, mineTick, drawMines, drawBlasts, loadMineArt } from './mines.js?v=mx5gra86';
import { explosiveTick, drawExplosives } from './explosives.js?v=mx5gra86';
import { grenadeTick, drawGrenades } from './grenade.js?v=mx5gra86';
import { missileTick, drawMissile, loadMissileArt } from './missile.js?v=mx5gra86';
import {
  GAME_W, GAME_H, SIDE_PAD, INTEGER_SCALE, TILE, TICK_RATE, KEYS, PLAYER, BULLET_LIFT, ROOM_TRANSITION_TICKS,
  RULES, DIFFICULTIES, DIFFICULTY_ORDER, setDifficulty, CHARACTERS, actionCode, carryMax, AMMO_BOX_SHARE, ENEMY_TYPES, ENEMY_RT } from './config.js?v=mx5gra86';
import { ROOMS, START_ROOM, INTERIOR_COUNT, INTERIOR_DESIGNS } from './rooms.js?v=mx5gra86';
import { Input } from './input.js?v=mx5gra86';
import { UI } from './ui.js?v=mx5gra86';
import { Collision } from './collision.js?v=mx5gra86';
import { Player } from './player.js?v=mx5gra86';
import { Enemy } from './enemy.js?v=mx5gra86';
import { loadSprites, loadImage, makePlaceholderBg, drawSprite } from './assets.js?v=mx5gra86';
import { drawText, drawTextCentered } from './font.js?v=mx5gra86';
import { DIR_VEC, clamp, rectsOverlap, bulletBox, parseRoomId, parseClock, formatClock } from './util.js?v=mx5gra86';
import { deathLength } from './player.js?v=mx5gra86';
import { SFX_EVENTS, SFX_DEFAULTS, SFX_LIMITS, SFX_CHANNEL, SFX_FALLBACK, SFX_SELF_CUT } from './sfx.js?v=mx5gra86';
import { isGasRoom, drawGas, gasMaskOn } from './gas.js?v=mx5gra86';
import { ELECTRIC, drawElectric, electricHit, electricCell, autoElectricCell } from './electric.js?v=mx5gra86';
import { drawWaterMotion } from './waterrip.js?v=mx5gra86';
import { drawDesertFx } from './desert.js?v=mx5gra86';
import { drawGasMist } from './gasfx.js?v=mx5gra86';
import { waterTick, waterKindAt, loadWaterArt, autoWaterKind, isWaterRoom, drawWaterFix } from './water.js?v=mx5gra86';
import { offsetOf, loadAnimData, buildCatalog, ANIM, setOffset, ticksOf, setTicks, defaultOffset } from './anims.js?v=mx5gra86';
import { TRUCK, setTruckText, isTruckId, normTruck, truckDefaultCollision, truckEnter, truckTick, truckShake, truckFadeDraw } from './truck.js?v=mx5gra86';
import { isElevatorId, elevatorEnter, elevatorTick, drawElevator, loadElevatorSprite } from './elevator.js?v=mx5gra86';
import { DEMO, resolveType, TEXT, BOSS_TRACK, PLAYER_LOOKS, DOOR_TOUCH, PRISONER_HURT, KSS_TRACKS, LOOP_ALWAYS_ROOMS, DESERT_LOOPS, XCVR_AUDIO, ALERT_MUSIC, PAUSE_MUSIC, HURT, TRAP_AUDIO, PICKUP_TRACK, PUNCH_DOOR_TRACK, OPTIONS_MUSIC } from './config.js?v=mx5gra86';
import { parseScript, scriptToText, scriptInfo, stepTicksForPath } from './script.js?v=mx5gra86';
import { drawPanels, handlePanelClick } from './panels.js?v=mx5gra86';
import { INTRO, introShowing } from './intro.js?v=mx5gra86';
import { firstRunNeeded, loadFirstRunArt, newFirstRunMenu } from './firstrun.js?v=mx5gra86';
import { newMenu, menuUpdate, menuPointer, menuWheel, drawMenu, saveMenuUpdate, saveMenuPointer, drawSaveMenu, loadTitleLogos } from './menu.js?v=mx5gra86';
import { buildSave, writeSave, readSave, listSaves, SLOTS, slotLabel } from './save.js?v=mx5gra86';
import { installCoop, mirroredBox } from './coop.js?v=mx5gra86';
import { installArena } from './arenaglue.js?v=mx5gra86';
import { newPauseMenu, pauseMenuUpdate, pauseMenuPointer, drawPauseMenu } from './pausemenu.js?v=mx5gra86';
import { START_ITEMS, EQUIP_LIST, WEAPON_LIST, PICKUPS, REGROWS, EDITOR_ITEM_GROUPS, PRISONER_PALETTES, RANK_POINTS_PER_RANK, MAX_RANK, PRISONER_FRAME_TICKS, prisonerImage, isPrisonerId, isCardId, isDoorId, isPunchDoorId, hasDoorLooks, DOOR_LOOKS, isTrapId, isBridgeId, isLaserId, isWindId, isCentredId, itemSprite } from './inventory.js?v=mx5gra86';
import { trapFloor, trapBricks, litPic } from './trapart.js?v=mx5gra86';
import { loadControls, loadAudio, loadVersion, loadRoomLoops, loadHudClock, loadMusicSource, loadMapSkin, loadMsgOpts, loadHelperArrows, loadUnlocks, saveUnlocks, loadFixes, loadPalettePick, loadHeadPick } from './controls.js?v=mx5gra86';
import { HEAD_IDS } from './looks.js?v=mx5gra86';
import { setVersion, setTextTable, textTableData, newTextFor, setNewText, moveNewText, normText } from './versions.js?v=mx5gra86';
import { collectTexts, checkText, textToRows } from './textlist.js?v=mx5gra86';
import { loadDifficultyData } from './difficulty.js?v=mx5gra86';
import { Crt, loadCrt } from './crt.js?v=mx5gra86';
import { loadUp } from './upscale.js?v=mx5gra86';
import { loadFx } from './screenfx.js?v=mx5gra86';
import { drawNight } from './night.js?v=mx5gra86';
import { SW, updateWeather } from './snowweather.js?v=mx5gra86';
import { drawShock, shockOffset } from './shock.js?v=mx5gra86';
import { windRect } from './wind.js?v=mx5gra86';
import { drawWetFeet } from './wetfeet.js?v=mx5gra86';
import { drawSnowWind } from './snowwind.js?v=mx5gra86';
import { startText, textUpdate, drawTextBox } from './textbox.js?v=mx5gra86';
import { normCalls } from '../tools/dataformat.js?v=mx5gra86';
import { setSharedTexts, SHARED, sharedCodes, sharedData, sharedLines, makeSharedCode } from './sharedtext.js?v=mx5gra86';
import { CALL_LIB, setCallLibrary, callLibraryData, migrateInlineCalls, effectiveCalls, libraryCodes, libraryCall, addCall, setCallPages, makeCode, autoLabel, roomsUsing } from './calls.js?v=mx5gra86';
import { newTransceiver, xcvrUpdate, roomHasCall, drawTransceiver, openTransceiver, closeTransceiver, roomCall, callKey, callPending, DEFAULT_CONTACTS, DEFAULT_LATER, CALLER_NAMES, switchFrequencies, CALLERS, wrapCall, CALL_COLS, CALL_ROWS } from './transceiver.js?v=mx5gra86';
import { NsfAudio } from './nsf.js?v=mx5gra86';
import { decodeAudio } from './mp3.js?v=mx5gra86';
import { VERSUS } from './versus.js?v=mx5gra86';
import { EXTRA, treeBg, roomAnimName } from './treeanim.js?v=mx5gra86';
import { ScoreBook, makeRunRecord } from './scores.js?v=mx5gra86';

// The play-only build (tools/build-play.mjs) sets window.__BUILD with all images
// and room data baked in, and leaves the editors out.
const BUILD = window.__BUILD || null;
// THE DEMO (window.__DEMO, src/config.js DEMO): no editors, no debug tools, no dev-server features, no PLAYER 98 / THE LAST BOSS.
// LOCKED = a page with nothing that edits the game or needs the dev server's files: the single-file build and the demo.
const LOCKED = Boolean(BUILD) || DEMO;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME_W + SIDE_PAD * 2;
canvas.height = GAME_H;

// Fill the boxes at the sides of the play area (only visible when SIDE_PAD > 0).
function drawSideBoxes(g) {
  if (!SIDE_PAD) return;
  g.fillStyle = '#0a0a12';
  g.fillRect(0, 0, SIDE_PAD, GAME_H);
  g.fillRect(SIDE_PAD + GAME_W, 0, SIDE_PAD, GAME_H);
}

// ---------------------------------------------------------------------------
// Scaling: keeps the aspect ratio, optionally whole-number only.
// ---------------------------------------------------------------------------
function resize() {
  const reserve = BUILD ? BUILD.reserve || 0 : 0; // room for text under the game
  const gutter = BUILD ? BUILD.gutter || 0 : 0; // page padding left + right
  let s = Math.min((window.innerWidth - gutter) / canvas.width, (window.innerHeight - reserve) / canvas.height);
  if (INTEGER_SCALE) s = Math.max(1, Math.floor(s));
  canvas.style.width = `${canvas.width * s}px`;
  canvas.style.height = `${canvas.height * s}px`;
}
window.addEventListener('resize', resize);
resize();

// the "shared texts" drop-down of the guard and item editors: lists the shared texts (text editor, K) and returns the line to add
const fillSharedSelect = (sel) => {
  const keep = sel.value;
  sel.textContent = '';
  const o = document.createElement('option'); o.value = ''; o.textContent = sharedCodes().length ? '(pick a shared text)' : '(no shared texts yet - K)'; sel.appendChild(o);
  for (const code of sharedCodes()) { const op = document.createElement('option'); op.value = code; op.textContent = `${SHARED.texts[code].label} [${code}]`; sel.appendChild(op); }
  if (keep && SHARED.texts[keep]) sel.value = keep;
};

const demoBundles = new Map(); // (the GitHub demo only) kind -> promise of its one bundle file
async function fetchJson(url) {
  if (BUILD) return BUILD.data[url] ?? null;
  const bm = DEMO && /^data\/(collision|enemies|items|rooms)\/(.+\.json)$/.exec(url); // the GitHub demo keeps each of these as ONE file, data/<kind>.json: { "room_1.json": {...}, ... } (tools/build-demo.mjs)
  if (bm) {
    if (!demoBundles.has(bm[1])) demoBundles.set(bm[1], fetch(`data/${bm[1]}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    const all = await demoBundles.get(bm[1]);
    if (all) return all[bm[2]] ?? null; // (a room that has no file is just not in it, like a 404 before)
  }
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // not saved yet
  }
}

const PICKUP_EXTRA_DOWN = 8; // the box an item is picked up in is its picture box (the box the item editor draws) reaching this many pixels further down
const DOOR_PAUSE_TICKS = 4; // opening a door with its item freezes the player's walking for this many ticks
const isInteriorId = (id) => typeof id === 'string' && /^i\d+$/.test(id);
const interiorDesign = (d) => (Number.isInteger(d) && d >= 1 && d <= INTERIOR_DESIGNS ? d : 1);
const isDirty = (r) => r.dirtyCol || r.dirtyEn || r.dirtyIt || r.dirtyRm;


// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
const ARENA_COUNTDOWN_MUSIC = { song: 42, seekSec: 1.5 }; // the arena countdown plays MSX (KSS) song 42 (1-based), starting 1.5 s into the song

class World {
  constructor(sprites) {
    this.sprites = sprites;
    this.input = new Input();
    this.ui = new UI();
    this.player = new Player();
    this.bullets = []; minesClear(this); backupReset(this);
    this.rooms = new Map(); // id -> loaded room
    this.variants = new Set(); // rooms with a version of their own per difficulty: 'collision:10:hard', 'map:10:hard' (see getRoom)
    this.room = null;
    this.deaths = 0; // times you died in this run (saved in the save files)
    this.totalTicks = 0; // TOTAL TIME: every tick spent in a game, paused and in menus too (saved)
    this.checkpoint = null; // { id, x, y }: the last checkpoint room you came into (null = the start of the game)
    this.entry = null; // where the player last entered a room
    this.cam = { x: 0, y: 0 };
    this.warpLock = true;
    this.busy = false; // loading a room
    this.editor = null; // null | 'collision' | 'guards' | 'items' | 'water' | 'electric'
    this.debug = false;
    this.dialogOpen = false; // warp dialog
    this.hover = null; // collision editor: tile (or 8x8 cell, in 8x8 mode) under the mouse
    this.fine = false; // collision editor: 8x8 mode (G)
    this.hoverPx = null; // guard editor: pixel under the mouse
    this.selected = null; // guard editor: selected guard
    this.selectedItem = null; // item editor: selected item (its entry in room.itemDefs)
    this.itemType = 'rations'; // item editor: what a click on empty floor places
    this.preview = false; // guard editor: running the scripts
    this.nudge = null;
    this.alert = { active: false, chasing: false }; // room alert phase (see startAlert)
    this.alertCount = 0; // alert phases triggered this run
    this.kills = 0; // guards shot dead this run
    this.runTicks = 0; // game ticks played this run (saved: the time of the best-scores table)
    this.coopUsed = false; // co-op was used at any time during this run (saved)
    this.scores = ScoreBook.load(undefined, !LOCKED); // the BEST SCORES table (src/scores.js): browser storage + data/scores/scores.json
    if (!LOCKED) this.scores.loadFile();
    this.rank = 1; // stars: 5 rescued prisoners (rankPts) give the next one, max 4
    this.rankPts = 0;
    this.cheat = { hp: false, ammo: false, blind: false }; // debug buttons (blind: guards cannot see you)
    this.transition = 0; // ticks of black screen left (room change)
    this.buttons = []; // clickable regions of the side boxes (set while drawing)
    this.doorForce = new Map(); // door uid -> tick I opened it (co-op: kept open until the owner has heard)
    this.doorsOpen = new Set(); // door uids that are open (kept when a co-op snapshot says closed before the owner heard)
    this.trapStage = new Map(); // floor trap uid -> how far its sound has got (1 armed, 2 growing, 3 done)
    this.trapKillAt = new Map(); // co-op: when a partner was last told a trap killed him
    this.mapPos = new Map(); // room id -> [gx, gy] on the mini map
    this.mapLinks = new Set(); // 'a-b' pairs of rooms you walked between
    this.roomSection = new Map(); // room id -> section number (each section has its own map)
    this.visited = new Set();
    this.randomizer = null; // { seed, options, assignment } while a randomizer run is active
    this.viewed = new Set(); // seen through binoculars (shown on the map as outlines)
    this.bino = null; // the room viewer while the binoculars are in use
    this.pendingDir = null; // direction of the warp just taken
    this.brush = 1; // collision editor brush: 1 solid, 2 see-through solid, 3 deadly
    this.waterBrush = 1; // water editor brush: 1 shallow, 2 deep, 3 no water
    this.electricBrush = 1; // electric editor brush: 1 electric, 2 not electric
    this.mouse = null; // editors: pixel under the mouse
    this.tickN = 0; // game ticks played (not counting editor pauses)
    this.mode = 'title'; // 'title' | 'play'
    this.menu = newMenu();
    this.saves = SLOTS.map(() => null); // [autosave, save 1..10] as last read (menu lists)
    this.hasSave = false;
    this.slot = null; // the save file (1-10) you last saved to or loaded (highlighted first in the SAVE menu)
    this.xcvr = newTransceiver(); // the Q pause screen (src/transceiver.js)
    this.music = new NsfAudio(); // NSF player (src/nsf.js)
    this.musicData = { tracks: {} }; // track names + loop points (M), data/music/all.json
    this.contactsLater = { ...DEFAULT_LATER }; // the numbers of B, S, D after the frequency event (room editor: "Switches frequency")
    this.contacts = { ...DEFAULT_CONTACTS }; // transceiver numbers of B S D J, data/contacts/all.json
    this.dirtyMusic = false;
    this.dirtyAnims = false;
    this.dirtyContacts = false;
    this.mapData = { sections: {} }; // data/map/all.json: { sections: { '1': { name, rooms: { id: [x, y] } } } } (the L map editor)
    this.dirtyMap = false;
    this.musicCur = -1; // the track number the game is playing now (0 = silence, -1 = nothing asked yet)
    this.callState = null; // the call of the room you are in: { key, rings, wait, done, answered } (starts over every time you enter)
    this.alertOn = false; // the alert music is sounding
    this.alertHeld = false; // the alert music is on hold while the game is paused
    this.alertSilent = false; // a punched guard's grace: all music is off
    this.alertWake = false; // the wake track (ALERT_MUSIC.wakeTrack) plays when the punched guard wakes and the chase begins
    this.alertLive = false; // an alert phase has its music started (it may be paused)
    this.auxCur = 0; // the transceiver page's music track now playing (0 = none)
    this.musicHold = false; // the M / R panels are auditioning a track: the rooms leave the music alone
    this.pmenu = null; // the W menu (src/pausemenu.js) while open
    this.textBox = null; // the script text window while it is up (src/textbox.js)
    this.mapRoom = null; // the last normal room on the map (truck / interior rooms don't move you on it)
    this.paused = false; // controller Start: everything frozen, screen darker
    this.fade = 0; // ticks of black screen left (transceiver in / out)
    this.ammo = {}; // ammo of the weapons other than the handgun (they come later)
    this.controls = loadControls();
    this.crt = new Crt(canvas); // OPTIONS -> CRT FILTER
    this.crt.setMode(loadCrt());
    this.crt.setUp(loadUp()); // OPTIONS -> UPSCALE
    for (const [k, v] of Object.entries(loadFx())) this.crt.setFx(k, v); // OPTIONS -> LCD GRID / COMPOSITE BLUR / COLOR
    this.version = loadVersion(); // { script, art }: 'old' | 'new' (OPTIONS; see src/versions.js)
    setVersion(this.version);
    this.unlocks = loadUnlocks(); // names of unlocked extras (remembered between runs), e.g. 'kss'
    this.roomLoops = loadRoomLoops(); // OPTIONS -> ROOM LOOPING: false (default) = a warp that leads back into its own room does nothing
    this.fixes = loadFixes(); // OPTIONS -> GRAPHICS: { water: 'blue' | 'grey', laser: 'on' | 'off', jetpack: 'on' | 'off' }
    this.skinChoice = loadMapSkin(); // OPTIONS -> GRAPHICS -> MAP SKIN, as picked: 'default' (SUMMER) | 'snow' (WINTER) | 'fall' | 'seasonal'
    this.mapSkin = effectiveSkin(this.skinChoice); // the skin in use: 'default' | 'snow' | 'fall' (SEASONAL = the one of the computer's month)
    this.msgOpts = loadMsgOpts(); this.ui.show = this.msgOpts; // OPTIONS -> GAMEPLAY: which kinds of top-of-the-screen messages show
    this.helperArrows = loadHelperArrows(); // OPTIONS -> GAMEPLAY: the blinking ARROW / ARROW DOWN markers
    EXTRA.on = this.fixes.sway !== 'off'; // OPTIONS -> GRAPHICS -> EFFECTS -> WIND SWAY: the trees and grass sway (src/treeanim.js)
    this.animTicks = 0; // drawn frames (runs also in menus / pauses): the clock of EXTRA ANIM
    this.hudClock = loadHudClock(); // OPTIONS -> CLOCK: 'play' | 'total' (the time shown at the bottom of the left box)
    this.audio = loadAudio(); // { music, sfx } volume in percent (OPTIONS)
    this.applyAudio();
    this.saveMenu = null; // the in-game SAVE menu (see menu.js) while open
    this.items = [...START_ITEMS]; // item ids you carry
    this.weapons = ['fist']; // (you start with no gun: the hand gun is a pickup like the others)
    this.flags = {}; // story progress flags (none yet)
    this.pendingKills = {}; // shot-dead guards of rooms not loaded yet (from a save)
    this.remotes = new Map(); // co-op: partner id -> { p: Player, room }
    this.headPick = loadHeadPick(HEAD_IDS);
    this.palettePick = loadPalettePick(PLAYER_LOOKS.map((l) => l.id)); // the character (palette) picked on SELECT YOUR CHARACTER
    this.peerPals = new Map(); // co-op: partner id -> the look he picked (so nobody picks the same one)
    this.versus = null; // versus match (src/versus.js; off while VERSUS.enabled is false)
    this.net = null; // co-op connection (src/coop.js)
  }

  // ---- title screen / save data -------------------------------------------
  async refreshSaves() {
    this.saves = await listSaves({ build: LOCKED });
    this.hasSave = this.saves.some(Boolean);
  }

  setDifficultyById(id) {
    if (DIFFICULTIES[id]) setDifficulty(id);
  }

  // START: a completely fresh game on the chosen difficulty (no save file attached yet)
  async newGame() {
    this.resumeOK = false;
    await this.restart();
    this.slot = null;
    this.saveMenu = null;
    this.mode = 'play';
    if (this.menu) this.menu.intro = null;
    this.coopAnnounce();
  }

  async continueGame(slot, opts = {}) {
    const s = await readSave(slot, { build: LOCKED });
    if (!s) return;
    await this.applySave(s, slot, opts);
  }

  // lay a save over a fresh game. opts.join: co-op guest joining player 1's game (his save data, spawn beside him)
  async applySave(s, slot, opts = {}) {
    this.resumeOK = false;
    if (DIFFICULTIES[s.difficulty]) setDifficulty(s.difficulty);
    if (opts.join) this.remotes.clear();
    await this.restart(); // resets everything, then the save is laid over it
    const savedCheckpoint = s.checkpoint && s.checkpoint.id !== undefined ? { ...s.checkpoint } : this.defaultCheckpoint(); // exactly the checkpoint the file had (none = the default: room 1 at the start); saving and loading never makes a checkpoint of a room
    this.checkpoint = savedCheckpoint;
    const fileLook = s.look || 'default'; // files from before there were several characters have no look: they are the default character
    if (!opts.join && PLAYER_LOOKS.some((l) => l.id === fileLook)) { // the file's own character and outfit (not the one last picked)
      this.palettePick = fileLook;
      this.player.palette = fileLook;
      if (this.coopPalette) this.coopPalette();
      if (this.sendLook) this.sendLook();
    }
    this.rank = s.rank ?? 1;
    this.rankPts = s.rankPts ?? 0;
    this.refreshMaxHp();
    this.kills = s.kills ?? 0;
    this.alertCount = s.alerts ?? 0;
    const keep = opts.keepStats; // CONTINUE after dying: the deaths and times of this session are not rolled back with the autosave
    this.runTicks = keep ? keep.play : s.time ?? 0;
    this.totalTicks = keep ? keep.total : s.totalTime ?? 0;
    this.deaths = keep ? keep.deaths : s.deaths ?? 0;
    this.coopUsed = Boolean(s.coopUsed || s.coop || (opts.keepStats && opts.keepStats.coopUsed));
    this.weapons = [...s.weapons];
    this.items = [...s.items];
    const g = s.progress;
    this.flags = { ...(g.flags || {}) };
    this.freshBosses(); // (a boss beaten in the game that was open before is not dead in this save, unless this save says so)
    this.pendingKills = JSON.parse(JSON.stringify(g.killedGuards || {}));
    this.mapPos = new Map(Object.entries(g.map || {}).map(([k, v]) => [Number(k), v]));
    this.mapLinks = new Set(g.links || []);
    this.visited = new Set((g.visited || []).map(Number));
    this.roomSection = new Map(Object.entries(g.sections || {}).map(([k, v]) => [Number(k), v]));
    this.viewed = new Set((g.viewed || []).map(Number));
    this.randomizer = g.randomizer || null; // randomizer run (framework, see src/randomizer.js)
    for (const id of [...this.mapPos.keys()]) this.applyLayout(id); // the layout known beforehand wins over positions saved earlier
    this.mapRoom = g.mapRoom ?? (typeof s.room.id === 'number' ? s.room.id : null);
    for (const r of this.rooms.values()) { this.applyKills(r); r.items = this.itemsFor(r); }
    let sx = s.room.x;
    let sy = s.room.y;
    if (opts.join) [sx, sy] = this.coopSpawnSpot(await this.getRoom(s.room.id), sx, sy, [[sx, sy], ...(opts.avoid || [])]);
    await this.enterRoom(s.room.id, sx, sy, { fresh: true });
    this.checkpoint = savedCheckpoint; // (coming into a checkpoint room by loading is not a checkpoint visit: keep the saved one, position included)
    const p = this.player;
    p.hp = opts.join ? p.hpMax : clamp(s.player.hp, 1, p.hpMax);
    p.ammo = Math.min(s.player.ammo, carryMax('pistol', this.rank));
    this.ammo = {};
    for (const [k, v] of Object.entries(s.player.ammos || {})) if (Number.isFinite(v)) this.ammo[k] = Math.min(Math.max(0, v), carryMax(k, this.rank));
    p.armed = Boolean(s.player.armed);
    if (DIR_VEC[s.room.facing]) p.facing = s.room.facing;
    this.slot = slot > 0 && !opts.join ? slot : null; // the autosave is never overwritten by SAVE
    this.mode = 'play';
    this.coopAnnounce();
  }

  // guards that were shot dead when the save was made stay dead (until their respawn rule)
  applyKills(room) {
    const list = this.pendingKills[room.id];
    if (!list) return;
    for (const k of list) {
      const e = room.enemies.find((g) => g.def.x === k.x && g.def.y === k.y && !g.bulletKilled);
      if (!e) continue;
      e.dead = true;
      e.deathT = 0;
      e.bulletKilled = true;
      e.awayRooms = [...(k.away || [])];
    }
    delete this.pendingKills[room.id]; // the loaded room is the truth from now on
  }

  // room change -> the AUTOSAVE file
  async autosave() {
    if (this.mode !== 'play' || !this.room || this.player.dead || this.busy) return;
    await writeSave(0, buildSave(this, { landing: true }), { build: LOCKED });
  }

  // SAVE button: opens the file picker (it is asked every time; the last used file is highlighted)
  async openSaveMenu() {
    if (this.mode !== 'play' || !this.room || this.player.dead || this.busy || this.editor || this.dialogOpen || this.saveMenu) return;
    if (this.transition > 0) return;
    await this.refreshSaves();
    this.saveMenu = { screen: 'pick', index: this.slot ? this.slot - 1 : 0, rects: [] };
  }

  closeSaveMenu() {
    this.saveMenu = null;
  }

  async manualSave(slot) {
    this.saveMenu = null;
    if (this.mode !== 'play' || !this.room || this.player.dead) return;
    await writeSave(slot, buildSave(this), { build: LOCKED });
    this.slot = slot;
    await this.refreshSaves();
    this.ui.say(`SAVED TO ${slotLabel(slot)}`, 'info', 1500, 'sys');
  }

  // the death animation is over: GAME OVER menu (CONTINUE / LOAD / EXIT)
  async gameOver() {
    this.mode = 'gameover';
    this.coopLeftGame();
    this.saveMenu = null;
    this.menu = newMenu('gameover', 0);
    await this.refreshSaves();
  }

  // CONTINUE on the game over screen: reload the last autosave (none yet: start over on the same difficulty)
  async gameOverContinue() {
    if (this.saves[0]) await this.continueGame(0, { keepStats: { deaths: this.deaths, total: this.totalTicks, play: this.runTicks, coopUsed: this.coopUsed } });
    else await this.newGame();
  }

  // CHECKPOINT on the game over screen: everything you have and have done stays (items, weapons, kills, doors, map ...), you
  // are put at the last checkpoint instead of where you died, and life, rations and the ammo of every weapon you own are full.
  async gameOverCheckpoint() {
    const cp = this.checkpoint || this.defaultCheckpoint();
    const s = buildSave(this);
    s.room = { id: cp.id, x: cp.x, y: cp.y, facing: 'down' };
    s.player.hp = 9999; // (applySave keeps it within the maximum)
    if (this.weapons.includes('pistol')) s.player.ammo = carryMax('pistol', this.rank);
    for (const id of this.weapons) if (id !== 'fist' && id !== 'pistol') s.player.ammos[id] = carryMax(id, this.rank);
    if (this.items.includes('rations')) s.progress.flags.counts = { ...(s.progress.flags.counts || {}), rations: carryMax('rations', this.rank) };
    await this.applySave(s, this.slot || 0);
    this.autosave(); // the checkpoint is now what CONTINUE would load too
  }

  goTitle() {
    this.resumeOK = false;
    this.coopLeftGame();
    this.mode = 'title';
    this.menu = newMenu('main', this.coopGuest() ? 0 : 1); // (START)
  }

  // Q: the transceiver. Not while an alert is on. A 30 tick black screen goes in and out; the game
  // resumes exactly where it was.
  toggleTransceiver() {
    if (this.mode !== 'play' || !this.room || this.editor || this.dialogOpen || this.saveMenu || this.pmenu || this.textBox || this.paused || this.fade > 0 || this.bino) return;
    if (this.xcvr.open) return this.startFade(() => closeTransceiver(this));
    if (this.busy || this.player.dead || this.transition > 0) return;
    if (this.coopMenuBlocked()) return;
    if (this.alert.active) {
      this.ui.say('NO TRANSCEIVER DURING AN ALERT', 'error', 1200, 'warn');
      return;
    }
    this.startFade(() => openTransceiver(this));
  }

  // the silencer (an option you collect, switched on in WEAPON SELECT): shots stay quiet
  // the cardboard box is equipped (and carried): you are drawn as the box; standing still in it nobody sees you
  cardboardOn() {
    return this.flags.equipped === 'cardboard' && this.items.includes('cardboard');
  }

  get suppressed() {
    return this.items.includes('silencer') && Boolean(this.flags.silencerOn);
  }

  // add a weapon / item / option to what you carry (pickups call this)
  give(id, count = 1) {
    if (id === 'ammo') { // an ammo box fills EVERY weapon that uses ammo and that you carry (each has its own ammo): hand gun, machine gun, grenade launcher, rocket launcher, missile
      if (this.weapons.includes('pistol')) this.player.ammo = Math.min(this.player.ammo + Math.max(1, Math.round(count * AMMO_BOX_SHARE.pistol)), carryMax('pistol', this.rank));
      for (const w of Object.keys(AMMO_BOX_SHARE)) {
        if (w === 'pistol' || !this.weapons.includes(w)) continue;
        this.ammo[w] = Math.min((this.ammo[w] || 0) + Math.max(1, Math.round(count * AMMO_BOX_SHARE[w])), carryMax(w, this.rank));
      }
      return;
    }
    if (isCardId(id)) { // cards are automatic: the number shows in the CARDS box
      const n = Number(id.slice(4));
      const have = (this.flags.cards = this.flags.cards || []);
      if (!have.includes(n)) have.push(n);
      have.sort((a, b) => a - b);
      return;
    }
    if (id === 'pistol') this.player.ammo = Math.min(this.player.ammo + count, carryMax('pistol', this.rank));
    if (WEAPON_LIST.some((w) => w.id === id)) {
      if (!this.weapons.includes(id)) this.weapons.push(id);
      if (id === 'mine') this.ammo[id] = carryMax(id, this.rank); // a mine pick-up refills you to the full amount
      else if (id !== 'pistol') this.ammo[id] = Math.min((this.ammo[id] || 0) + count, carryMax(id, this.rank));
      return;
    }
    if (id === 'explosive') { // the "explosives" pickup is ammo for the explosive weapon
      this.give('explosive', count);
      return;
    }
    if (id === 'bag') this.bagCollected(true); // the bag gives back what the capture took (everybody's) and the capture stops working
    if (id === 'silencer' && !this.items.includes(id)) this.flags.silencerOn = true; // the silencer switches itself on when you first collect it (WEAPON SELECT can still turn it off)
    if (!this.items.includes(id)) this.items.push(id);
    if (EQUIP_LIST.some((e) => e.id === id && e.counted)) {
      this.flags.counts = this.flags.counts || {};
      this.flags.counts[id] = Math.min((this.flags.counts[id] || 0) + count, carryMax(id, this.rank));
    }
  }

  // put something on the floor of the current room (testing; real rooms list them in src/rooms.js)
  dropItem(id, x, y, count) {
    const r = this.room;
    if (!r || !PICKUPS[id]) return;
    r.items.push({ uid: `drop:${r.id}:${Date.now()}:${r.items.length}`, id, x, y, count: count ?? PICKUPS[id].count });
  }

  // is the player touching a roller? (instant death: not even the invincibility ticks protect him)
  rollerKills(p) {
    const box = p.hurtBox();
    return (this.room.enemies || []).some((e) => e.type.roller && !e.dead && rectsOverlap(box, e.hurtBox()));
  }

  // +1 rank point; returns true when it made the rank go up
  addRankPoint() {
    this.rankPts = (this.rankPts || 0) + 1;
    if (this.rankPts < RANK_POINTS_PER_RANK) return false;
    if (this.rank < MAX_RANK) { this.rankPts -= RANK_POINTS_PER_RANK; this.setRank(this.rank + 1); return true; }
    this.rankPts = RANK_POINTS_PER_RANK - 1; // (max rank: nothing more to earn)
    return false;
  }

  // touching a prisoner: 03.png, +1 rank point (RANK_POINTS_PER_RANK of them = the next rank), and he is gone when the room is entered again
  rescuePrisoner(it, r) {
    it.rescued = true;
    (this.flags.taken = this.flags.taken || []).push(it.uid);
    (this.flags.rescuedRooms = this.flags.rescuedRooms || []).push(r.id); // (Diane's button on the transceiver waits for the prisoner in room i9)
    const up = this.addRankPoint();
    this.sfxTrack(PICKUP_TRACK);
    this.ui.say(up ? `RESCUED - RANK ${this.rank}` : `RESCUED ${this.rankPts}/${RANK_POINTS_PER_RANK}`, 'info', 2200, 'rank');
    if (this.net && this.net.online) { // co-op: the partner gets the same point and the prisoner is gone for him. If both touch the SAME prisoner at once, each keeps only his own point (the second 'rescue' of a uid is ignored)
      this.net.send('rescue', { room: r.id, uid: it.uid });
      if (this.isPuppetRoom(r)) (this.pendingTakes = this.pendingTakes || new Map()).set(it.uid, this.tickN);
    }
    this.itemText(it);
  }

  // walking over an item picks it up
  checkPickups() {
    const r = this.room;
    if (!r.items || !r.items.length) return;
    const box = this.player.hurtBox();
    for (const it of [...r.items]) {
      const over = rectsOverlap(box, this.pickupBox(it));
      if (isPrisonerId(it.id)) { if (over && !it.rescued) this.rescuePrisoner(it, r); continue; } // he stays (rescued picture) until you leave the room
      if (PICKUPS[it.id] && PICKUPS[it.id].decor) continue; // markers cannot be collected
      if (!over) continue;
      r.items = r.items.filter((i) => i !== it);
      if (!REGROWS.has(it.id)) (this.flags.taken = this.flags.taken || []).push(it.uid); // ammo, explosives, mines, missiles and rations grow back
      this.give(it.id, it.count || 1);
      this.sfxTrack(PICKUP_TRACK);
      const n = it.id === 'mine' ? ` X${this.ammo.mine}` : it.count > 1 ? ` X${it.count}` : '';
      this.ui.say(`GOT ${PICKUPS[it.id].label}${n}`, 'info', 1400, 'pickup');
      if (this.net && this.net.online && this.isPuppetRoom(r)) {
        this.net.send('take', { room: r.id, uid: it.uid });
        (this.pendingTakes = this.pendingTakes || new Map()).set(it.uid, this.tickN);
      }
      this.shareGain(it.id);
      this.itemText(it);
    }
  }

  // the text attached to an item (item editor): text windows like a guard's script, one after the other
  itemText(it) {
    if (!it.text) return;
    const list = parseScript(it.text).steps.filter((s) => s.op === 'text' || s.op === 'bosstext');
    if (!list.length) return;
    let i = 0;
    const owner = { dpadClear: true, textFinished: (w) => { if (++i < list.length) w.startText(owner, list[i]); } };
    this.startText(owner, list[0]);
  }

  // a black screen of ROOM_TRANSITION_TICKS (30) ticks; the change happens behind it
  startFade(change) {
    change();
    this.fade = ROOM_TRANSITION_TICKS;
  }

  // ---- W menu ------------------------------------------------------------------
  canPause() {
    return this.mode === 'play' && this.room && !this.editor && !this.dialogOpen && !this.saveMenu && !this.xcvr.open && !this.textBox && !this.paused
      && this.fade <= 0 && !this.busy && !this.player.dead && this.transition <= 0;
  }

  togglePauseMenu() {
    if (this.fade > 0 || this.paused || this.bino || this.saveMenu) return;
    // leaving from inside the WEAPON / EQUIP. screens: black transition
    if (this.pmenu) return this.pmenu.screen === 'mode' ? this.closePauseMenu() : this.startFade(() => this.closePauseMenu());
    if (this.canPause() && !this.coopMenuBlocked()) this.pmenu = newPauseMenu();
  }

  closePauseMenu() {
    this.pmenu = null;
  }

  // OPTION in the W menu: the title screen's options, then back to this menu
  pauseToOptions() {
    this.pmenu = null;
    this.mode = 'title';
    this.menu = newMenu('options');
    this.menu.from = 'ingame';
  }

  // MAIN MENU in the W menu: back to the title screen (the game stays loaded, CONTINUE loads a save)
  pauseToTitle() {
    this.coopLeftGame();
    this.pmenu = null;
    this.mode = 'title';
    this.resumeOK = !this.player.dead;
    this.menu = newMenu();
    this.refreshSaves();
    this.menu.index = this.canResume() ? 0 : 1; // RESUME when there is a game to go back to, else START
  }

  // RESUME on the title screen: the game you left with MAIN MENU is still loaded: back into it exactly where you were
  canResume() {
    return Boolean(this.resumeOK && this.mode === 'title' && this.room && this.player && !this.player.dead && !this.coopGuest());
  }

  resumeGame() {
    if (!this.canResume()) return;
    this.resumeOK = false;
    this.mode = 'play'; // (the room's music starts again by itself)
  }

  // TRCVR in the W menu: same black transition as Q (and the same alert rule)
  pauseToTransceiver() {
    if (this.alert.active) {
      this.ui.say('NO TRANSCEIVER DURING AN ALERT', 'error', 1200, 'warn');
      return;
    }
    this.startFade(() => {
      this.pmenu = null;
      openTransceiver(this);
    });
  }

  // buttons / keys: previous / next weapon among the ones you carry (fist = nothing equipped first)
  cycleWeapon(dir) {
    const p = this.player;
    if (this.paused || this.mode !== 'play' || this.xcvr.open || this.pmenu || this.saveMenu || this.editor || this.fade > 0 || p.dead || p.punchT > 0 || this.bino) return;
    const list = [null, ...WEAPON_LIST.filter((w) => this.weapons.includes(w.id))];
    if (list.length < 2) return;
    const cur = p.armed ? Math.max(0, list.findIndex((w) => w && w.id === (this.flags.weapon || 'pistol'))) : 0;
    const next = list[(cur + dir + list.length) % list.length];
    p.armed = Boolean(next);
    if (next) this.flags.weapon = next.id;
    this.ui.say(next ? next.label : 'WEAPON AWAY', 'info', 900, 'item');
  }

  // previous / next equipment you carry; NONE (nothing equipped) is one of the stops, right before the first item
  cycleItem(dir) {
    if (this.paused || this.mode !== 'play' || this.xcvr.open || this.pmenu || this.saveMenu || this.editor || this.fade > 0 || this.bino) return;
    const list = [null, ...EQUIP_LIST.filter((e) => this.items.includes(e.id))];
    if (list.length < 2) return;
    const cur = Math.max(0, list.findIndex((e) => e && e.id === this.flags.equipped));
    const next = list[(cur + dir + list.length) % list.length];
    this.flags.equipped = next ? next.id : null;
    this.ui.say(next ? next.label : 'NO ITEM', 'info', 900, 'item');
  }

  // the cigarettes are equipped (the final countdown reads this: they add time to it)
  cigarettesEquipped() {
    return this.flags.equipped === 'cigarettes' && this.items.includes('cigarettes');
  }

  // How many rations you carry. At 0 it is as if you had none (they leave the item list).
  rationCount() {
    return (this.items.includes('rations') && this.flags.counts && this.flags.counts.rations) || 0;
  }

  // Eat one ration: it fills your health and comes off the supply. -> 'used' | 'none' | 'full'
  eatRation(force = false) {
    const p = this.player;
    const n = this.rationCount();
    if (n <= 0) return 'none';
    if (p.hp >= p.hpMax && !force) return 'full';
    this.flags.counts.rations = n - 1;
    p.hp = p.hpMax;
    this.sfx('ration');
    if (n - 1 <= 0) {
      this.items = this.items.filter((i) => i !== 'rations');
      if (this.flags.equipped === 'rations') this.flags.equipped = null;
    }
    return 'used';
  }

  // about to die with the rations equipped: eat one instead (true = saved)
  autoRation() {
    if (this.flags.equipped !== 'rations' || this.rationCount() <= 0) return false;
    this.eatRation(true);
    this.ui.say('RATION USED', 'info', 1200, 'item');
    return true;
  }

  // controller Start: freeze everything and darken the screen; Start again carries on
  togglePause() {
    if (this.paused) { this.paused = false; return; }
    if (this.player.dead) return; // no pausing while dying
    if (this.mode !== 'play' || !this.room || this.editor || this.dialogOpen || this.saveMenu || this.xcvr.open || this.pmenu || this.fade > 0 || this.busy) return;
    this.paused = true;
  }

  // USE ITEM button (button 4, key Q; it is the old VIEW TRANSCEIVER button): binoculars = look through them (again = leave), rations = eat one,
  // anything else equipped, or nothing equipped = open / close the transceiver.
  useItem() {
    const p = this.player;
    if (this.xcvr.open) return this.toggleTransceiver();
    const id = this.flags.equipped;
    const bino = id === 'binoculars' || this.bino;
    if (!bino && id !== 'rations') return this.toggleTransceiver();
    if (this.paused || this.mode !== 'play' || this.pmenu || this.saveMenu || this.editor || this.fade > 0 || p.dead) return;
    if (bino) return this.useBinoculars();
    const r = this.eatRation();
    this.ui.say(r === 'used' ? 'RATION USED' : r === 'none' ? 'NO RATIONS' : 'HEALTH FULL', r === 'used' ? 'info' : 'error', 900, 'item');
  }

  // ABILITY button (button 2, key D): for the extra characters later; the original character does nothing with it.
  ability() { /* none yet */ }

  // The truck CAPTURE takes your items AND weapons (all of them, the hand gun too; only the fist stays): the item list (not the transmitter), the cards and the rations are put aside in flags.stash. It only happens to the player who is
  // captured (co-op: nothing is taken from his partner unless the partner is captured too).
  loseItems() {
    const st = (this.flags.stash = this.flags.stash || { items: [], cards: [], rations: 0 });
    st.weapons = st.weapons || []; st.ammo = st.ammo || {};
    // the weapons go too (not the fist and the hand gun you start with), each with its ammo
    for (const w of this.weapons) {
      if (w === 'fist') continue;
      if (!st.weapons.includes(w)) st.weapons.push(w);
      if (w === 'pistol') { st.ammo.pistol = (st.ammo.pistol || 0) + this.player.ammo; this.player.ammo = 0; } else { st.ammo[w] = (st.ammo[w] || 0) + (this.ammo[w] || 0); this.ammo[w] = 0; }
    }
    this.weapons = this.weapons.filter((w) => w === 'fist');
    this.flags.weapon = undefined;
    this.player.armed = false;
    const had = this.rationCount();
    for (const id of this.items) if (id !== 'transmitter' && id !== 'rations' && !st.items.includes(id)) st.items.push(id);
    for (const n of this.flags.cards || []) if (!st.cards.includes(n)) st.cards.push(n);
    st.rations += had;
    this.items = [];
    this.flags.cards = [];
    this.flags.counts = { ...(this.flags.counts || {}), rations: 0 };
    this.flags.equipped = null;
    this.flags.silencerOn = false;
  }

  // gives back what the capture took (whoever collected the bag: every player gets his things back)
  restoreStash() {
    const st = this.flags.stash;
    if (!st) return;
    for (const id of st.items || []) if (!this.items.includes(id)) this.items.push(id);
    for (const w of st.weapons || []) {
      if (!this.weapons.includes(w)) this.weapons.push(w);
      const back = ((st.ammo || {})[w] || 0);
      if (w === 'pistol') this.player.ammo = Math.min(this.player.ammo + back, carryMax('pistol', this.rank));
      else this.ammo[w] = Math.min((this.ammo[w] || 0) + back, carryMax(w, this.rank));
    }
    const cards = (this.flags.cards = this.flags.cards || []);
    for (const n of st.cards || []) if (!cards.includes(n)) cards.push(n);
    cards.sort((a, b) => a - b);
    if (st.rations > 0) {
      this.flags.counts = { ...(this.flags.counts || {}) };
      this.flags.counts.rations = Math.min((this.flags.counts.rations || 0) + st.rations, carryMax('rations', this.rank));
      if (!this.items.includes('rations')) this.items.push('rations');
    }
    delete this.flags.stash;
  }

  // The bag is collected: the capture event stops working (for every player), every player gets what the capture took back, and ONLY the one who collected it (local) gets the transmitter.
  bagCollected(local) {
    this.flags.bagTaken = true;
    this.restoreStash();
    if (local) {
      if (!this.items.includes('transmitter')) this.items.push('transmitter');
      if (this.net && this.net.online) this.net.send('bag', {});
    }
  }

  // using the transmitter takes it out of your inventory (no more auto-alert everywhere)
  useTransmitter() {
    if (!this.items.includes('transmitter')) return false;
    this.items = this.items.filter((i) => i !== 'transmitter');
    if (this.flags.equipped === 'transmitter') this.flags.equipped = null;
    this.sfx('ration'); // the "item used" sound
    this.ui.say('TRANSMITTER REMOVED', 'info', 1200, 'item');
    return true;
  }

  // F12 (plain picture) / F9 (with the filter, as displayed) (local version only): the game as a PNG, saved next to start.bat
  async screenshot(filtered = false) {
    if (LOCKED) return;
    let png = canvas.toDataURL('image/png');
    if (filtered) {
      const f = this.crt.snapshot(); // with the CRT / scanlines filter, at the size it is shown on screen
      if (f) png = f;
      else { // filter off: the plain picture, scaled up to the size it is shown on screen (hard pixels, like the screen)
        const r = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const out = document.createElement('canvas');
        out.width = Math.max(canvas.width, Math.round(r.width * dpr));
        out.height = Math.max(canvas.height, Math.round(r.height * dpr));
        const g = out.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(canvas, 0, 0, out.width, out.height);
        png = out.toDataURL('image/png');
        filtered = false;
      }
    }
    try {
      const res = await fetch('/api/screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ png, filtered }),
      });
      const j = await res.json();
      this.ui.say(j.ok ? `SCREENSHOT ${j.file}`.toUpperCase().slice(0, 60) : 'SCREENSHOT FAILED', j.ok ? 'info' : 'error', 1800, 'sys');
    } catch {
      this.ui.say('SCREENSHOT NEEDS THE SERVER', 'error', 1800, 'sys');
    }
  }

  toTitle() {
    if (this.bino) { if (this.fade <= 0) this.startFade(() => this.exitBino()); return; } // Esc closes the binoculars first
    if (this.fade > 0) return;
    this.paused = false;
    if (this.pmenu) return; // the W menu handles Esc itself (back / close)
    if (this.xcvr.open) return this.startFade(() => closeTransceiver(this)); // Esc closes the transceiver first
    if (this.mode !== 'play' || this.editor || this.dialogOpen || this.busy || this.saveMenu) return;
    this.mode = 'title';
    this.resumeOK = !this.player.dead;
    this.menu = newMenu();
    this.refreshSaves();
    this.menu.index = this.canResume() ? 0 : 1;
  }

  exitGame() {
    window.close(); // only works if this tab was opened by a script
    this.menu.note = 'YOU CAN CLOSE THIS TAB';
  }

  openCoop() {
    if (DEMO) { openP2pDialog(this); return; } // the demo: co-op straight between the players, no server (src/p2p.js)
    const el = document.getElementById('coop');
    if (el) el.hidden = false;
    this.dialogOpen = true;
    // two ways to connect: WebSocket (the game server relays, this dialog) or WebRTC (straight between the players, no server: src/p2p.js). A switch in each dialog goes to the other.
  }
  switchCoopMode(to) {
    const el = document.getElementById('coop');
    if (to === 'rtc') { if (el) el.hidden = true; openP2pDialog(this, { onSwitch: () => this.switchCoopMode('ws'), switchLabel: 'WEBSOCKET (SERVER)' }); return; }
    const p2p = document.getElementById('p2p');
    if (p2p) p2p.hidden = true;
    if (el) el.hidden = false;
    this.dialogOpen = true;
  }

  // ---- rooms -------------------------------------------------------------
  // swap the pictures of the rooms already loaded when the MAP SKIN option changes
  async applyMapSkin() {
    for (const [id, room] of this.rooms) {
      const vk = this.variants.has(`map:${id}:${RULES.name}`) ? RULES.name : null;
      const pic = await this.pickPictures(id, vk);
      if (pic.bg) { room.bg = pic.bg; room.skin = pic.skin; room.snowBright = null; room.bgOrig = pic.bgOrig; delete room.spring; }
      else { // truck (t) and interior (i) rooms have no picture of their own: the shared one, in the old or the new look (ROOMS)
        const special = await this.sharedPicture(id, room.meta && room.meta.design);
        if (special) { room.bg = special; room.bgOrig = null; room.snowBright = null; }
      }
    }
  }

  // the shared picture of a truck room (truck.png) or an I room (interior_N.png): ROOMS NEW gives the new one when there is one
  async sharedPicture(id, design) {
    const nu = async (name) => (this.version.rooms === 'new' && (await loadImage(`assets/maps/new/${name}.png`))) || loadImage(`assets/maps/${name}.png`);
    if (isTruckId(id)) return nu('truck');
    if (isInteriorId(id)) return nu(`interior_${design}`);
    return null;
  }

  // The picture of a room for the MAP SKIN (default / snow) and ROOMS (old / new) options.
  //   ROOMS NEW: assets/maps/new/room_N.png (snow skin: assets/maps/new/snow/room_N.png); a room with no new picture keeps the old one.
  //   bgOrig = the ORIGINAL picture whenever the one shown differs from it (water / electric read the real colours from it).
  async pickPictures(id, vk) {
    const orig = (vk && (await loadImage(`assets/maps/room_${id}_${vk}.png`))) || (await loadImage(`assets/maps/room_${id}.png`));
    const snow = this.mapSkin === 'snow' && hasSkinPicture(id);
    const fall = this.mapSkin === 'fall' && hasFallPicture(id);
    const isNew = this.version.rooms === 'new' && !vk;
    let img = null;
    let skin = 'default';
    if (fall) { // FALL: red / yellow / brown foliage (tools/make-fall-skin.py); the new picture when ROOMS is NEW and it exists
      if (isNew) img = await loadImage(`assets/maps/new/fall/room_${id}.png`);
      if (!img) img = await loadImage(`assets/maps/fall/room_${id}.png`);
      if (img) skin = 'fall';
      else if (isNew) img = await loadImage(`assets/maps/new/room_${id}.png`);
    } else if (snow) {
      if (isNew) img = await loadImage(`assets/maps/new/snow/room_${id}.png`);
      if (img) skin = skinNameOf(id);
      else { img = await loadImage(`assets/maps/snow/room_${id}.png`); if (img) skin = skinNameOf(id); }
    } else if (isNew) img = await loadImage(`assets/maps/new/room_${id}.png`);
    const isNewPic = !!img && isNew && !!orig && (snow ? true : true);
    const bg = img || orig;
    // the old snow pictures keep the real colours (bgOrig only for 'winter'); a new picture always has an original behind it
    const bgOrig = img && orig && (isNewPic || skin === 'winter' || skin === 'fall') ? orig : null;
    return { bg, skin, bgOrig, orig };
  }

  async getRoom(id) {
    if (this.rooms.has(id)) return this.rooms.get(id);
    const def = ROOMS[id] || {};
    // a room may have a version of its own on the difficulty in play (room_<id>_<difficulty>.json / .png); every kind of data
    // falls back to the shared one on its own, so by default a room is the same on all difficulties
    const vk = {};
    for (const kind of ['collision', 'enemies', 'items', 'rooms', 'map']) vk[kind] = this.variants.has(`${kind}:${id}:${RULES.name}`) ? RULES.name : null;
    const dataUrl = (kind) => `data/${kind}/room_${id}${vk[kind] ? `_${vk[kind]}` : ''}.json`;
    const metaData = await fetchJson(dataUrl('rooms'));
    const design = interiorDesign(metaData && metaData.design);
    const pic = await this.pickPictures(id, vk.map); // MAP SKIN + ROOMS
    const bg = pic.bg || (await this.sharedPicture(id, design)) || makePlaceholderBg(id, GAME_W, GAME_H, def.name); // (ROOMS NEW: the new truck / I room picture when there is one)
    const data = await fetchJson(dataUrl('collision'));
    const enData = await fetchJson(dataUrl('enemies'));
    const itData = await fetchJson(dataUrl('items'));
    // saved guard data (data/enemies) wins over the defaults in src/rooms.js
    const guardDefs = enData && Array.isArray(enData.enemies) ? enData.enemies : JSON.parse(JSON.stringify(def.enemies || []));
    const w = bg.width;
    const h = bg.height;
    const room = {
      id,
      def,
      bg,
      skin: pic.bg ? pic.skin : 'default',
      bgOrig: pic.bgOrig, // (the water / electric search reads the original colours)
      w,
      h,
      collision: Collision.fromData(data || (isTruckId(id) ? truckDefaultCollision() : null), Math.ceil(w / TILE), Math.ceil(h / TILE)),
      enemies: guardDefs.map((g) => new Enemy(g)),
      // every item placed in the room (item editor, data/items; else `items` in src/rooms.js): [{ id, x, y, count? }]
      itemDefs: itData && Array.isArray(itData.items) ? itData.items : JSON.parse(JSON.stringify(def.items || [])),
      items: [], // what lies on the floor now: itemDefs minus what was picked up
      vk, // which kinds of this room's data came from the version for the difficulty (null = the shared file)
      loadedDiff: RULES.name,
      dirtyCol: false,
      dirtyEn: false,
      dirtyIt: false,
      dirtyRm: false,
      // music track (null = keep what plays, 0 = silence) and the transceiver call of this room (R editor)
      meta: {
        music: metaData && Number.isInteger(metaData.music) ? metaData.music : null,
        name: metaData && typeof metaData.name === 'string' ? metaData.name : '',
        ...(({ calls, callRefs, callFrom }) => ({ calls, callRefs, callFrom }))(normCalls(metaData || {})),
        truck: normTruck(metaData && metaData.truck),
        design, // interior (I) rooms: which of the 19 pictures (1 - 19)
        section: metaData && Number.isInteger(metaData.section) && metaData.section >= 1 ? metaData.section : 1,
        checkpoint: Boolean(metaData && metaData.checkpoint), // always a checkpoint when you come in (R editor)
        backup: metaData && typeof metaData.backup === 'boolean' ? metaData.backup : roomBackupDefault(id), // more guards arrive during an alert (R editor; off by default in truck and I rooms)
        water: Boolean(metaData && metaData.water), // WATER room (R editor): shallow and deep water tiles are found in the picture (src/water.js)
        electric: Boolean(metaData && metaData.electric), // ELECTRIC room (R editor): the grey floor squares shock you (src/electric.js)
        freqSwitch: Array.isArray(metaData && metaData.freqSwitch) ? metaData.freqSwitch.filter((k) => ['B', 'S', 'D'].includes(k)) : [], // the frequency event: B / S / D use their later number once you come into this room (R editor)
        gas: Boolean(metaData && metaData.gas), // GAS room (R editor): hurts you every time the invincibility ends unless the gas mask is equipped
        ...(metaData && Array.isArray(metaData.gasSpots) ? { gasSpots: metaData.gasSpots } : {}),
        autoAlert: Boolean(metaData && metaData.autoAlert), // the guards see you the moment you come in (R editor); the TRANSMITTER item does this everywhere
      },
    };
    room.items = this.itemsFor(room);
    room.collision.blockers = () => this.closedDoors(room); // closed doors are walls
    room.collision.guardBlockers = () => this.openDoors(room); // open doors are walls for guards (they never walk onto one)
    this.rooms.set(id, room);
    migrateInlineCalls([{ meta: room.meta }]); // calls written inside the room join the call library (repeats become one call)
    this.applyKills(room);
    this.applyBossDead(room);
    return room;
  }

  // the floor items of a room that have not been picked up yet (all = the item editor shows everything)
  itemsFor(room, all = false) {
    const taken = this.flags.taken || [];
    return room.itemDefs
      .map((it, i) => ({ uid: `${room.id}:${i}`, count: PICKUPS[it.id] && PICKUPS[it.id].count, ...it, ...(isDoorId(it.id) ? { open: false } : {}), ...(isTrapId(it.id) ? { tp: { s: 0, t: 0, size: 0 } } : {}) }))
      .filter((it) => PICKUPS[it.id] && (all || !taken.includes(it.uid)));
  }

  // opts.fresh: new run (no previous room). opts.silent: editor jump (no black screen, no map).
  async enterRoom(id, x, y, opts = {}) {
    this.shockUntil = 0; // (no leftover electricity from the room before, or from dying)
    this.busy = true;
    let changed = false;
    try {
      const room = await this.getRoom(id);
      x = clamp(x, 0, room.w - 1);
      y = clamp(y, 0, room.h - 1);
      if (!opts.silent && !this.editor && !opts.elev) [x, y] = this.freeSpot(room, x, y); // never arrive inside a solid (a warp with NONE X / Y, an old save, a changed map)
      changed = !this.room || this.room.id !== id;
      if (changed && this.room && !opts.fresh) this.sendLeave(this.room);
      if (!opts.silent) {
        if (opts.fresh) this.mapVisit(null, room, null);
        else if (changed) {
          // the room you are leaving (not the last one the map saw: editor jumps and loads skip the map)
          const from = this.room && typeof this.room.id === 'number' ? this.room.id : this.mapRoom;
          this.mapVisit(from != null ? { id: from } : null, room, this.pendingDir);
        }
        this.transition = ROOM_TRANSITION_TICKS;
      }
      this.pendingDir = null;
      this.bino = null;
      this.carry = false;
      this.doorLock = false;
      this.doorPause = 0;
      this.resetTraps(room);
      room.bridgeT0 = this.tickN; // the bridges start swaying from their first spot whenever the room is entered
      truckEnter(this, room);
      if (isElevatorId(id)) await loadElevatorSprite();
      y = elevatorEnter(this, room, x, y); // elevator rooms: you stand on the walkway level you came in at
      if (changed) this.changedRoom(room);
      else this.applySkipFrom(room); // (a REDO of the room: the guards are new again, the room you came from is still the same)
      if (changed && !opts.fresh && !opts.silent) { this.resetDoors(room); room.items = this.itemsFor(room); } // ammo, explosives, mines, missiles and rations grow back; doors close
      const fromElevator = Boolean(this.room && isElevatorId(this.room.id) && !isElevatorId(id)); // walking out of an elevator room
      this.room = room;
      this.bullets = []; minesClear(this); backupReset(this);
      this.textBox = null;
      this.player.setPos(x, y);
      if (isTruckId(id) && !opts.silent && !this.editor) this.player.facing = 'left'; // you always come into a truck facing left
      if (fromElevator && !opts.silent) { this.player.facing = 'down'; } // you step out of the elevator door facing down, free to move at once
      this.entry = { id, x, y };
      this.autoAlertPending = !opts.silent && !this.editor; // AUTO-ALERT: checked on the first normal tick after the black screen
      if (room.meta.checkpoint && !opts.silent && !this.editor) this.checkpoint = { id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }; // a checkpoint room: every time you come in
      this.warpLock = true; // don't instantly bounce back through a warp tile
      this.snapCamera();
      if (changed) this.announceEnter(room);
      if (!this.editor && room.meta.freqSwitch && room.meta.freqSwitch.length) switchFrequencies(this, room.meta.freqSwitch); // the frequency event: coming into this room
      this.resetCall();
      if (changed && !opts.fresh && !opts.silent) this.sfx('door');
    } finally {
      this.busy = false;
    }
    if (changed && !opts.fresh && !opts.silent) this.autosave();
  }

  // The nearest spot to (x, y) where the player's feet are not inside something solid (or a closed door).
  freeSpot(room, x, y) {
    const col = room.collision;
    const free = (px, py) => px >= 0 && py >= 0 && px < room.w && py < room.h && !col.blocked(...this.player.box(px, py));
    if (free(x, y)) return [x, y];
    for (let r = 1; r <= 96; r++) {
      for (let a = 0; a < 24; a++) {
        const px = Math.round(x + Math.cos((a / 24) * Math.PI * 2) * r);
        const py = Math.round(y + Math.sin((a / 24) * Math.PI * 2) * r);
        if (free(px, py)) return [px, py];
      }
    }
    return [x, y];
  }

  // ---- mini map ------------------------------------------------------------
  // Which way a warp tile leads: its touch edge, else the nearest edge of the room.
  warpDir(col, tx, ty, edge, facing = null) {
    if (facing && DIR_VEC[facing]) return facing; // the way you were actually walking when you stepped on it (a touch edge only says which side of the tile triggers it, not which way you walk)
    if (edge) return edge === 'top' ? 'up' : edge === 'bottom' ? 'down' : edge;
    const d = { left: tx, right: col.cols - 1 - tx, up: ty, down: col.rows - 1 - ty };
    const best = Object.keys(d).reduce((a, b) => (d[b] < d[a] ? b : a));
    return d[best] <= 3 ? best : 'right';
  }

  // the section a room belongs to (set in the room editor, default 1); every section has its own map
  sectionOf(id) {
    if (this.roomSection.has(id)) return this.roomSection.get(id);
    const r = this.rooms.get(id);
    return r && r.meta ? r.meta.section : 1;
  }

  freeMapCell(pos, except) {
    const sec = this.sectionOf(except);
    const taken = (p) => [...this.mapPos].some(([id, q]) => id !== except && q[0] === p[0] && q[1] === p[1] && this.sectionOf(id) === sec);
    if (!taken(pos)) return pos;
    for (let r = 1; r < 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const p = [pos[0] + dx, pos[1] + dy];
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !taken(p)) return p;
        }
      }
    }
    return pos;
  }

  // ---- map layout known beforehand (data/map/all.json, the L editor) ----------------------------------
  // The section a layout puts a room in (rooms listed there have a fixed place and name for their section).
  layoutSection(id) {
    for (const [sec, s] of Object.entries(this.mapData.sections || {})) if (s.rooms && s.rooms[id] !== undefined) return Number(sec);
    return null;
  }

  // the fixed cell of a room on its section's map, or null (then it is placed as you walk)
  layoutCell(id) {
    const sec = this.layoutSection(id);
    return sec === null ? null : this.mapData.sections[sec].rooms[id].slice();
  }

  sectionName(sec) {
    const s = this.mapData.sections && this.mapData.sections[sec];
    return (s && s.name) || `SECTION ${sec}`;
  }

  // a room with a fixed place always sits there (and in the section the layout says)
  applyLayout(id) {
    const cell = this.layoutCell(id);
    if (!cell) return false;
    this.roomSection.set(id, this.layoutSection(id));
    this.mapPos.set(id, cell);
    return true;
  }

  // load a room's data in the background (the map colours rooms by their guards and items)
  ensureRoomLoaded(id) {
    if ((typeof id !== 'number' && !/^[ti]\d+$/.test(String(id))) || this.rooms.has(id)) return; // normal rooms, and truck / interior rooms (the map needs their items)
    const q = this.loadingRooms || (this.loadingRooms = new Set());
    if (q.has(id)) return;
    q.add(id);
    this.getRoom(id).catch(() => {}).finally(() => q.delete(id));
  }

  mapVisit(prev, room, dir) {
    if (typeof room.id === 'string') return; // truck (t) and interior (i) rooms never touch the map
    this.mapRoom = room.id;
    if (prev) this.applyLayout(prev.id);
    this.roomSection.set(room.id, room.meta.section);
    this.visited.add(room.id);
    this.shareSeen(room.id, 'visited');
    if (this.applyLayout(room.id)) { if (prev && prev.id !== room.id && this.sectionOf(prev.id) === this.sectionOf(room.id)) this.mapLinks.add([prev.id, room.id].sort((a, b) => a - b).join('-')); return; }
    const same = prev && this.sectionOf(prev.id) === room.meta.section; // a room in another section starts its own map
    if (same && !this.mapPos.has(prev.id)) { // we came from a room the map never saw (editor jump): put it on the map first
      this.mapPos.set(prev.id, this.freeMapCell([0, 0], prev.id));
      this.visited.add(prev.id);
    }
    if (!this.mapPos.has(room.id)) {
      const base = same && this.mapPos.get(prev.id);
      const [vx, vy] = DIR_VEC[dir || 'right'];
      this.mapPos.set(room.id, base ? this.freeMapCell([base[0] + vx, base[1] + vy], room.id) : this.freeMapCell([0, 0], room.id));
    }
    if (same && prev.id !== room.id && dir && this.mapPos.has(prev.id)) {
      // heal a wrong spot (an old save, or a room placed before it was walked to): a room you walk to by a warp
      // must sit next to the room you left, on the side of that warp, if that cell is free
      const base = this.mapPos.get(prev.id);
      const [vx, vy] = DIR_VEC[dir];
      const want = [base[0] + vx, base[1] + vy];
      const cur = this.mapPos.get(room.id);
      if (cur[0] !== want[0] || cur[1] !== want[1]) {
        const taken = [...this.mapPos].some(([id, q]) => id !== room.id && q[0] === want[0] && q[1] === want[1] && this.sectionOf(id) === room.meta.section);
        if (!taken) this.mapPos.set(room.id, want);
      }
    }
    if (same && prev.id !== room.id) this.mapLinks.add([prev.id, room.id].sort((a, b) => a - b).join('-'));
  }

  // For binoculars later: mark a room as seen (shows on the map as an outline). Its place on
  // the map comes from a visited room whose warp leads there.
  viewRoom(id, fromId = null, dir = null) {
    const room = this.rooms.get(id);
    if (room) this.roomSection.set(id, room.meta.section);
    this.applyLayout(id);
    if (!this.mapPos.has(id) && fromId != null && dir && this.mapPos.has(fromId)) {
      const base = this.mapPos.get(fromId);
      const [vx, vy] = DIR_VEC[dir];
      const same = this.sectionOf(fromId) === this.sectionOf(id);
      this.mapPos.set(id, this.freeMapCell(same ? [base[0] + vx, base[1] + vy] : [0, 0], id));
    }
    if (!this.mapPos.has(id)) {
      for (const r of this.rooms.values()) {
        const base = this.mapPos.get(r.id);
        if (!base || !this.visited.has(r.id)) continue;
        for (const [key, w] of r.collision.warps) {
          if (w.room !== id) continue;
          const tx = key % r.collision.cols;
          const ty = Math.floor(key / r.collision.cols);
          const [vx, vy] = DIR_VEC[this.warpDir(r.collision, tx, ty, w.edge)];
          this.mapPos.set(id, this.freeMapCell([base[0] + vx, base[1] + vy], id));
          break;
        }
        if (this.mapPos.has(id)) break;
      }
    }
    if (this.mapPos.has(id)) { this.viewed.add(id); this.shareSeen(id, 'viewed'); }
  }

  // ---- doors -----------------------------------------------------------------
  doorRect(it) {
    return this.itemBox(it);
  }

  // the rectangles of the doors in a room that are still closed (they block walking and disable the warp under them)
  openDoors(room) {
    return (room.items || []).filter((it) => isDoorId(it.id) && it.open).map((it) => this.doorRect(it));
  }

  closedDoors(room) {
    return (room.items || []).filter((it) => isDoorId(it.id) && !it.open).map((it) => this.doorRect(it));
  }

  // is the player box pushing against this door? (DOOR_TOUCH in config.js: touching its face, walking and facing it, overlapping it by `inset` px along the face)
  doorTouched(d, [l, t, r, b]) {
    const { gap, inset, push } = DOOR_TOUCH, p = this.player;
    const near = (g) => g < gap && g > -gap - 1; // the box is flush with the face (a hair of overlap is fine; `gap` 1 = as before: less than 1 px away)
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
    const sides = [
      ['up', near(t - d[3]), ov(l, r, d[0], d[2])], // the door is above you
      ['down', near(d[1] - b), ov(l, r, d[0], d[2])], // below you
      ['left', near(l - d[2]), ov(t, b, d[1], d[3])], // to your left
      ['right', near(d[0] - r), ov(t, b, d[1], d[3])], // to your right
    ];
    return sides.some(([dir, flush, lat]) => flush && lat > 0 && lat >= Math.min(inset, Math.max(1, Math.min(r - l, b - t))) && (!push || (p.walking && p.facing === dir)));
  }

  // touching a closed door opens it (with its card, if it needs one). In co-op either player opens it for both:
  // the room's owner is the truth (its snapshots carry `open`), a puppet tells the owner and keeps its own door
  // open meanwhile (doorsOpen), and everybody hears the sound once per door.
  checkDoors() {
    const [l, t, r, b] = this.player.box();
    for (const it of this.room.items || []) {
      if (!isDoorId(it.id)) continue;
      if (it.open) {
        if (!this.doorsOpen.has(it.uid)) { this.doorsOpen.add(it.uid); this.sfx('doorOpen'); } // opened by the partner
        continue;
      }
      this.doorsOpen.delete(it.uid); // closed (again)
      if (isPunchDoorId(it.id)) continue; // a punch door ignores touching: punchDoors() opens it
      const d = this.doorRect(it);
      if (!this.doorTouched(d, [l, t, r, b])) continue;
      this.openDoor(it);
    }
  }

  // open one door (its card, if it needs one, is checked first); in co-op a puppet room tells its owner
  openDoor(it) {
    if (it.open) return;
    if (it.card && !(this.flags.cards || []).includes(it.card)) {
      if (!(this.tickN - (it.warnAt ?? -999) < 90)) { this.ui.say(`NEEDS CARD ${it.card}`, 'error', 1200, 'warn'); it.warnAt = this.tickN; }
      return;
    }
    it.open = true;
    this.doorPause = DOOR_PAUSE_TICKS; // opening a door stops you for a moment
    this.doorsOpen.add(it.uid);
    this.sfx('doorOpen');
    if (this.net && this.net.online && this.isPuppetRoom(this.room)) { this.doorForce.set(it.uid, this.tickN); this.net.send('dooropen', { room: this.room.id, uid: it.uid }); }
  }

  // the player's fist (rect) hits the closed PUNCH doors it overlaps and opens them
  punchDoors(rect) {
    for (const it of this.room.items || []) {
      if (!isPunchDoorId(it.id) || it.open) continue;
      const d = this.doorRect(it);
      if (rect[0] < d[2] && rect[2] > d[0] && rect[1] < d[3] && rect[3] > d[1]) { this.openDoor(it); if (it.open) { this.sfxTrack(PUNCH_DOOR_TRACK); if (this.net && this.net.online) this.net.send('punchsfx', { room: this.room.id }); } }
    }
  }

  // a room was rebuilt (you walked in): its doors are closed again, unless the partner is still in there
  resetDoors(room) {
    if (this.net && this.net.online && [...this.remotes.values()].some((r) => r.room === room.id)) return;
    for (const it of room.items || []) this.doorsOpen.delete(it.uid);
  }

  // ---- floor traps -------------------------------------------------------------
  // idle (s 0) -> stepped on: darkened + sound (s 1) -> after trapArmTicks a black square grows from the centre (s 2)
  // and kills whoever touches it. A trap is fresh again whenever the room is entered.
  resetTraps(room) {
    if (this.net && this.net.online && [...this.remotes.values()].some((r) => r.room === room.id)) return; // the partner is still in here: the trap carries on
    for (const it of room.items || []) if (it.tp) { it.tp = { s: 0, t: 0, size: 0 }; this.trapStage.delete(it.uid); }
  }

  // Co-op: the room's owner decides when a trap is stepped on (by either player) and who it kills; the
  // other player gets the trap's state in the room snapshots and keeps it moving in between.
  checkTraps() {
    if (this.editor || this.busy) return;
    const puppet = this.isPuppetRoom(this.room);
    const players = this.playersIn(this.room.id).filter(({ p }) => !p.dead);
    for (const it of this.room.items || []) {
      const tp = it.tp;
      if (!tp) continue;
      const [x0, y0, x1, y1] = this.itemBox(it);
      const over = (p, x, y, w, h) => { const [l, t, r, b] = p.box(); return l < x + w && r > x && t < y + h && b > y; };
      if (tp.s === 0) {
        this.trapStage.delete(it.uid);
        if (!puppet && this.transition <= 0 && players.some(({ p }) => over(p, x0, y0, x1 - x0, y1 - y0))) { tp.s = 1; tp.t = 0; }
      }
      if (tp.s > 0) { // everyone hears it, once per stage: track 45 while armed, track 22 while growing, then silence
        const stage = tp.s === 1 ? 1 : tp.size < 64 ? 2 : 3;
        if (stage > (this.trapStage.get(it.uid) || 0)) {
          this.trapStage.set(it.uid, stage);
          if (stage === 2) this.music.stopSfxIf(TRAP_AUDIO.armTrack - 1); // mute 45 (only if it is still the one sounding)
          else if (stage === 3) this.music.stopSfxIf(TRAP_AUDIO.growTrack - 1);
          if (stage === 1) this.sfxTrack(TRAP_AUDIO.armTrack);
          else if (stage === 2) this.sfxTrack(TRAP_AUDIO.growTrack);
        }
      }
      if (tp.s === 0) continue;
      tp.t++;
      if (tp.s === 1 && tp.t >= RULES.trapArmTicks) { tp.s = 2; tp.t = 0; tp.size = RULES.trapGrowSide * 2; }
      else if (tp.s === 2 && tp.size < 64 && tp.t % RULES.trapGrowEvery === 0) tp.size = Math.min(64, tp.size + RULES.trapGrowSide * 2);
      if (tp.s !== 2 || puppet) continue;
      const h = tp.size / 2;
      for (const { id, p } of players) {
        if (!over(p, it.x - h, it.y - h, tp.size, tp.size)) continue;
        if (p === this.player) {
          if (this.transition <= 0 && !this.cheat.hp) { p.hp = 0; this.music.stopSfxIf(TRAP_AUDIO.growTrack - 1); this.die(); }
        } else if (this.tickN - (this.trapKillAt.get(id) ?? -999) > 30) { // the partner touched the black: tell them
          this.trapKillAt.set(id, this.tickN);
          this.net.send('trapkill', { to: id });
        }
      }
    }
  }

  // ---- bridges -----------------------------------------------------------------
  // A bridge item sways back and forth between its spot (x, y) and its end spot (bx, by) at `speed` px per tick, waiting `wait`
  // ticks at each end. Its position only depends on the time since the room was entered. The editors show it at its first spot.
  bridgePos(it, room = this.room) {
    const bx = it.bx ?? it.x, by = it.by ?? it.y;
    const L = Math.hypot(bx - it.x, by - it.y);
    const speed = it.speed > 0 ? it.speed : 0.5;
    if (this.editor || L === 0) return [it.x, it.y];
    const leg = L / speed, wait = it.wait || 0, period = 2 * (leg + wait);
    const t = (this.tickN - (room.bridgeT0 || 0)) % period;
    const f = t < leg ? t / leg : t < leg + wait ? 1 : t < 2 * leg + wait ? 1 - (t - leg - wait) / leg : 0;
    return [it.x + (bx - it.x) * f, it.y + (by - it.y) * f];
  }
  bridgeRect(it) {
    const img = itemSprite(it.id);
    const w = img ? img.width : 32, h = img ? img.height : 16;
    const [x, y] = this.bridgePos(it);
    return [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  }
  // does the deadly floor kill the player now? Normally any touch of a deadly tile does. In a room with bridges only the MIDDLE of the
  // hit box counts (so you can step from the floor onto a bridge, its front edge already over the pit): the middle must not be on a
  // deadly tile that has no bridge over it.
  deadlyHit(p) {
    const col = this.room.collision;
    const box = p.box();
    if (this.editor || !(this.room.items || []).some((it) => isBridgeId(it.id))) return col.touchesDeadly(...box);
    const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    return col.isDeadlyPx(cx, cy) && !this.onBridge(p);
  }
  // is the middle of the player's hit box on a bridge? (then the deadly tiles under it do not kill)
  onBridge(p) {
    if (this.editor) return false;
    const [l, t, r, b] = p.box();
    const cx = (l + r) / 2, cy = (t + b) / 2;
    return (this.room.items || []).some((it) => {
      if (!isBridgeId(it.id)) return false;
      const [x0, y0, x1, y1] = this.bridgeRect(it);
      return cx >= x0 && cx < x1 && cy >= y0 && cy < y1;
    });
  }

  // one floor item / marker / door
  // an item may be flipped (item editor: FLIP H / FLIP V): picture only, its box stays where it is
  drawFloorItem(it) {
    if (isLaserId(it.id) || isWindId(it.id)) { this.drawFloorItemRaw(it); return; } // (no flipping, no blinking: the goggles decide whether it shows)
    if ((it.flipH || it.flipV) && !isDoorId(it.id) && !isBridgeId(it.id) && !this.markerHidden(it)) {
      const img = itemSprite(it.id);
      if (img) {
        const [ix, iy] = offsetOf(`prop/item/${it.id}`);
        let l;
        let t;
        if (isTrapId(it.id)) { const b = this.itemBox(it); l = Math.round(b[0]) + ix; t = Math.round(b[1]) + iy; } else if (isCentredId(it.id)) { l = Math.round(it.x - img.width / 2) + ix; t = Math.round(it.y - img.height / 2) + iy; } else { l = Math.round(it.x - img.width / 2) + ix; t = Math.round(it.y) - img.height + 4 + iy; }
        const cx = l + img.width / 2;
        const cy = t + img.height / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(it.flipH ? -1 : 1, it.flipV ? -1 : 1);
        ctx.translate(-cx, -cy);
        this.drawFloorItemRaw(it);
        ctx.restore();
        return;
      }
    }
    this.drawFloorItemRaw(it);
  }

  drawFloorItemRaw(it) {
    if (isLaserId(it.id)) { drawLaser(ctx, this, it); return; }
    if (isWindId(it.id)) { // WIND zone: only the editor shows it (a blue box with an arrow to the STOP AT height)
      if (!this.editor) return;
      const [x0, y0, x1, y1] = windRect(it);
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#38b8f8'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha = 1; ctx.fillStyle = '#fcfcfc';
      if (it.to !== undefined) { const ty = Math.round(it.to); ctx.fillRect(Math.round(x0), ty, Math.round(x1 - x0), 1); const cx = Math.round((x0 + x1) / 2); ctx.fillRect(cx, Math.min(ty, Math.round(y0)), 1, Math.abs(ty - Math.round(y0)) + 1); } // (the white line = STOP AT)
      ctx.restore(); return;
    }
    if (this.markerHidden(it)) return;
    const img = itemSprite(it.id);
    const [ix, iy] = offsetOf(`prop/item/${it.id}`);
    if (it.id === 'camera' && drawCameras(ctx, this, it, img, ix, iy)) return;
    if (isPrisonerId(it.id)) { // 01 / 02 alternating every 32 ticks; 03 once rescued
      const f = it.rescued ? 3 : 1 + (Math.floor(this.tickN / PRISONER_FRAME_TICKS) % 2);
      const pim = prisonerImage(f, it.palette) || img;
      const [px, py] = f === 1 ? [ix, iy] : offsetOf(`prop/item/prisoner${f}`); // each of the 3 pictures has its own offset (sprite editor)
      if (pim) ctx.drawImage(pim, Math.round(it.x - pim.width / 2) + px, Math.round(it.y) - pim.height + 4 + py);
      return;
    }
    if (!img) return;
    if (isDoorId(it.id) && hasDoorLooks(it.id) && it.look === 'blocks') { // look 'blocks': 8 black 8x8 boxes in a column while closed, nothing once open (the hit box is still the door's own)
      if (it.open) return;
      ctx.fillStyle = '#000';
      const bx = Math.round(it.x - 4) + ix, by = Math.round(it.y - 32) + iy;
      for (let i = 0; i < 8; i++) ctx.fillRect(bx, by + i * 8, 8, 8);
      if (this.editor) { ctx.save(); ctx.strokeStyle = '#ff4df0'; const d = this.doorRect(it); ctx.strokeRect(Math.round(d[0]) + 0.5, Math.round(d[1]) + 0.5, d[2] - d[0] - 1, d[3] - d[1] - 1); ctx.restore(); }
      return;
    }
    if (isDoorId(it.id)) {
      if (!it.open && !this.editor) return; // closed: invisible
      ctx.save();
      if (!it.open) ctx.globalAlpha = 0.45; // (editors only) closed doors show faintly
      ctx.drawImage(img, Math.round(it.x - img.width / 2) + ix, Math.round(it.y - img.height / 2) + iy);
      if (!it.open) { ctx.strokeStyle = '#ff4df0'; const d = this.doorRect(it); ctx.strokeRect(Math.round(d[0]) + 0.5, Math.round(d[1]) + 0.5, d[2] - d[0] - 1, d[3] - d[1] - 1); }
      ctx.restore();
      return;
    }
    if (isBridgeId(it.id)) {
      const [bl, bt] = this.bridgeRect(it);
      ctx.drawImage(img, Math.round(bl) + ix, Math.round(bt) + iy);
      return;
    }
    if (isTrapId(it.id)) {
      const [tl, tt] = this.itemBox(it);
      const snowArt = this.mapSkin === 'snow';
      const newRooms = this.version.rooms === 'new';
      let floor = trapFloor(it, snowArt, newRooms) || img;
      if (newRooms && floor !== img) floor = litPic(floor, Math.round(tl), Math.round(tt)); // (lit like the new room floor around it)
      ctx.drawImage(floor, Math.round(tl) + ix, Math.round(tt) + iy);
      const tp = it.tp;
      if (tp && tp.s > 0 && !this.editor) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; // stepped on: the whole trap darkens
        ctx.fillRect(Math.round(tl), Math.round(tt), img.width, img.height);
        if (tp.s === 2) { // the black square grows from the middle
          const h = tp.size / 2;
          let bricks = this.fixes.traps === 'bricks' ? trapBricks(it, snowArt, newRooms) : null;
          if (bricks && newRooms) bricks = litPic(bricks, Math.round(it.x - bricks.width / 2), Math.round(it.y - bricks.height / 2)); // TRAPS = BRICKS: the bricks show where the floor was erased
          if (bricks) {
            const bw = bricks.width, bh = bricks.height, sw = Math.min(bw, tp.size), sh = Math.min(bh, tp.size);
            ctx.drawImage(bricks, Math.round((bw - sw) / 2), Math.round((bh - sh) / 2), sw, sh, Math.round(it.x - sw / 2), Math.round(it.y - sh / 2), sw, sh);
          } else {
            ctx.fillStyle = '#000';
            ctx.fillRect(Math.round(it.x - h), Math.round(it.y - h), tp.size, tp.size);
          }
        }
      }
      return;
    }
    ctx.drawImage(img, Math.round(it.x - img.width / 2) + ix, Math.round(it.y) - img.height + 4 + iy); // lying on the floor (16x16: 8 left, 12 up)
  }

  // the blinking arrow: shown for 60 ticks, gone for 60 (always shown in the editors)
  markerHidden(it) {
    return Boolean(PICKUPS[it.id] && PICKUPS[it.id].decor && !PICKUPS[it.id].camera && !PICKUPS[it.id].door && !PICKUPS[it.id].trap && !PICKUPS[it.id].bridge && !PICKUPS[it.id].panel) && !this.editor && (this.tickN % 120 >= 60 || (!this.helperArrows && (it.id === 'arrow' || it.id === 'arrowdown'))); // only the arrows blink, never the doors
  }

  // ---- binoculars -----------------------------------------------------------
  // Use the binoculars (equipped item): only with no living guard in the room. A room viewer opens that
  // starts in this room; up / down / left / right look one room that way (a + shape around the start room).
  useBinoculars() {
    if (this.bino) return this.startFade(() => this.exitBino()); // 30 ticks of black going out
    const p = this.player;
    if (this.transition > 0 || this.busy || !this.room || p.dead) return;
    if (isElevatorId(this.room.id)) return this.ui.say('NOT IN THE ELEVATOR', 'error', 900, 'warn');
    if (this.room.enemies.some((e) => !e.dead && !e.type.roller)) return this.ui.say('ENEMIES NEARBY', 'error', 900, 'warn');
    this.startFade(() => { // 30 ticks of black going in
      this.bino = { origin: this.room, room: this.room, dir: null, seen: new Set([this.room.id]), loading: false };
      this.binoCam(this.room, null);
      this.input.clear();
    });
  }

  exitBino() {
    if (!this.bino) return;
    this.bino = null;
    this.input.clear();
    this.refreshUnwatched();
  }

  // where the viewer's camera looks in `room` (the start room: where you are; a neighbour: the edge facing the start)
  binoCam(room, dir) {
    const p = this.player;
    const mx = Math.max(0, room.w - GAME_W);
    const my = Math.max(0, room.h - GAME_H);
    let x = clamp(Math.round(p.x - GAME_W / 2), 0, mx);
    let y = clamp(Math.round(p.y - GAME_H / 2), 0, my);
    if (dir === 'up') y = my; // the room above: its bottom edge is next to us
    else if (dir === 'down') y = 0;
    else if (dir === 'left') x = mx;
    else if (dir === 'right') x = 0;
    if (!dir) { x = this.cam.x; y = this.cam.y; }
    this.bino.cam = { x, y };
  }

  async binoMove(dir) {
    const b = this.bino;
    if (!b || b.loading) return;
    const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
    let id = null;
    let to = null;
    if (!b.dir) {
      id = this.room.collision.edgeRooms()[dir]; // from the start room: the room that side
      to = dir;
    } else if (dir === OPP[b.dir]) {
      id = this.room.id; // back to the start room
      to = null;
    }
    if (id == null) return this.sfx('binoNone');
    b.loading = true;
    try {
      const r = id === this.room.id ? this.room : await this.getRoom(id);
      if (this.bino !== b) return;
      this.startFade(() => { // 30 ticks of black while the view switches rooms
        b.room = r;
        b.dir = to;
        this.refreshUnwatched();
        if (r !== this.room && !b.seen.has(r.id)) {
          b.seen.add(r.id);
          if (typeof r.id === 'number') this.viewRoom(r.id, this.room.id, dir);
          if (!this.isPuppetRoom(r)) for (const e of r.enemies) if (!e.bulletKilled) e.reset(); // guards start from their post
          const c = this.net && this.net.online && this.net.cache.get(r.id);
          if (c && this.playersIn(r.id).length) this.net.applyRoom(r, c.snap, c.ver); // the partner is there: see the room as it is
        }
        this.binoCam(r, to ? dir : null);
      });
    } finally {
      b.loading = false;
    }
  }

  // each tick while looking: guards in the viewed room carry on (they cannot see you), arrows move the view
  binoTick() {
    const b = this.bino;
    this.tickN++;
    this.runTicks++;
    const inp = this.input;
    // (the ITEM button and Esc close it through their own handlers: on a controller the same button also counts as PadBack, which used to close it the moment it opened)
    for (const [k, d] of [[KEYS.up, 'up'], [KEYS.down, 'down'], [KEYS.left, 'left'], [KEYS.right, 'right']]) if (inp.pressed(k)) { this.binoMove(d); break; }
    const keep = this.room;
    for (const r of new Set([b.origin, b.room])) {
      if (this.isPuppetRoom(r) && !(r.graceUntil > performance.now())) { for (const e of r.enemies) e.netSmooth(); continue; } // (just after the partner walks in, the guards keep walking here until his first update arrives)
      this.room = r;
      this.viewOnly = r !== keep; // looking into another room: his guards carry on, but nobody is there to trigger a text window
      for (const e of r.enemies) e.update(this);
    }
    this.viewOnly = false;
    this.room = keep;
  }

  // the picture of a room to draw: with EXTRA ANIM the jungle trees sway (the snow skin too, milder; not while an editor is open)
  roomPic(room) {
    if (!room || this.editor) return room.bg;
    if (this.mapSkin === 'spring' && isSpringWeatherRoom(room.id) && room.skin === 'default') return springPic(this, room); // SPRING: the toned picture, the trees swaying in the stronger wind (src/spring.js)
    if (EXTRA.on && ((this.mapSkin === 'default' && room.skin === 'default') || (this.mapSkin === 'fall' && room.skin === 'fall'))) return treeBg(roomAnimName(room.id), room.bg, this.animTicks);
    // the snow skin: the same swaying, with a milder wind (needs SNOW WIND, not WIND SWAY)
    if (this.mapSkin === 'snow' && room.skin === 'snow' && !(this.fixes && this.fixes.snowfx === 'off')) { updateWeather(this.tickN); return treeBg(roomAnimName(room.id), room.bg, this.animTicks, true, 0.45, SW.dir); }
    return room.bg;
  }

  drawBino() {
    const b = this.bino;
    const r = b.room;
    ctx.save();
    ctx.translate(-b.cam.x, -b.cam.y);
    ctx.drawImage(this.roomPic(r), 0, 0);
    {
      const keep = this.room;
      this.room = r;
      for (const it of r.items || []) this.drawFloorItem(it);
      this.room = keep;
    }
    const things = r.enemies.filter((e) => !(e.dead && e.deathT <= 0));
    if (this.net && this.net.online) for (const rm of this.remotes.values()) if (rm.room === r.id && !rm.p.inTrans && !this.soloRoom(r.id)) things.push(rm.p); // you cannot see yourself, but you can see your partner
    things.sort((a, c) => a.y - c.y);
    const keep = this.room;
    this.room = r;
    for (const t of things) t.draw(ctx, this);
    this.room = keep;
    ctx.restore();
    const cross = this.sprites.ui && this.sprites.ui.cross;
    if (cross) ctx.drawImage(cross, Math.round(GAME_W / 2 - cross.width / 2), Math.round(GAME_H / 2 - cross.height / 2));
  }

  // Entering a different room: that ends any alert phase, shot-dead guards count the room
  // toward their respawn, and every other guard here starts fresh (punched ones respawn,
  // except coming back from a T / I / E room to the room you left it from).
  changedRoom(entering) {
    this.endAlert();
    // normal room -> T / I / E room -> the SAME normal room: the guards you stunned on the way out have not respawned (any other way back, they do)
    const prev = this.room;
    let keepStunned = false;
    const heldBefore = this.letterReturn ?? null;
    if (prev && prev.id !== entering.id) {
      if (typeof entering.id === 'number') {
        keepStunned = typeof prev.id === 'string' && this.letterReturn === entering.id;
        this.letterReturn = null;
      } else if (typeof prev.id === 'number') this.letterReturn = prev.id; // (letter -> letter keeps the room I came from)
    }
    if (prev && prev.id !== entering.id) this.arrivedFrom = prev.id; // the room you came from (the `skipfrom` script line); stays the same on a REDO of this room
    this.keptReturn = keepStunned ? entering.id : null; // (co-op: announceEnter fills in what the partner stunned meanwhile)
    if ((this.letterReturn ?? null) !== heldBefore && this.net && this.net.online) this.net.send('hold', { room: this.letterReturn ?? null }); // co-op: the partner keeps that room's stunned guards down too
    for (const r of this.rooms.values()) {
      for (const e of r.enemies) {
        if (!e.bulletKilled) continue;
        e.awayRooms.push(entering.id); // every room change counts, the guard's own room too (the respawn itself: refreshUnwatched)
      }
    }
    // (a room the partner is looking into with binoculars keeps its state, like one he stands in)
    if (!(this.remoteViews && [...this.remoteViews.values()].includes(entering.id))) for (const e of entering.enemies) if (!e.bulletKilled && !(keepStunned && e.dead)) e.reset();
    this.applySkipFrom(entering);
    this.refreshUnwatched(entering);
  }

  // guards with a `skipfrom` line do not spawn when you came from one of the rooms on it: gone like a despawn (not a kill, back next time you come another way)
  applySkipFrom(room) {
    const from = this.arrivedFrom;
    if (from == null || this.editor || this.isPuppetRoom(room)) return;
    for (const e of room.enemies) if (e.skipFrom.includes(from)) { e.dead = true; e.deathT = 0; e.skipped = true; }
  }

  // Is somebody in this room or looking into it with binoculars (me, or the co-op partner)?
  roomWatched(id, cur = this.room) {
    if (cur && cur.id === id) return true;
    if (cur && typeof cur.id === 'string' && this.letterReturn === id) return true; // the normal room I stepped out of into a T / I / E room: its stunned guards stay down until I am back
    if (this.net && this.net.online && this.isHeldByRemote(id)) return true; // ... or the partner did (he is in a T / I / E room, having stepped out of this one)
    if (this.bino && this.bino.room && this.bino.room.id === id) return true;
    if (this.net && this.net.online) {
      if ([...this.remotes.values()].some((x) => x.room === id)) return true;
      if (this.remoteViews && [...this.remoteViews.values()].includes(id)) return true;
    }
    return false;
  }

  // Is a player physically in this room (not just looking into it with binoculars)?
  roomOccupied(id, cur = this.room) {
    if (cur && cur.id === id) return true;
    return Boolean(this.net && this.net.online && [...this.remotes.values()].some((x) => x.room === id));
  }

  // A room somebody is only LOOKING into (binoculars) while nobody is inside: the guards that are still up get their
  // health back and, if they were chasing / searching, walk back to their posts at a stroll (walking animation).
  settleViewed(r) {
    for (const e of r.enemies) {
      if (e.dead) continue;
      if (e.type.dog) { // dogs that were up run home and lie down again (Enemy.beginDogReturn)
        if (e.state === 'dogwake' || e.state === 'dogchase') e.beginDogReturn();
        continue;
      }
      e.hp = RULES.punchesToKill;
      if (e.stunT === 0 && ['react', 'chase', 'investigate', 'search'].includes(e.state)) {
        e.beginReturn();
        e.target = null;
        e.afterStun = null;
        e.graceT = 0;
        e.meter = 0;
      }
    }
  }

  // Rooms nobody is in or looking into: punched guards are back at their posts at once (their map square is maroon again)
  // and ammo, explosives, mines and rations have grown back.
  refreshUnwatched(cur = this.room) {
    for (const r of this.rooms.values()) {
      if (this.roomWatched(r.id, cur)) {
        if (!this.roomOccupied(r.id, cur)) this.settleViewed(r); // only watched through binoculars
        continue;
      }
      r.enemies.forEach((e, i) => {
        if (!e.bulletKilled) e.reset();
        else if (e.awayRooms.length >= RULES.killRespawnRooms) { // enough room changes (counted by either player's game) and nobody there / looking: he is back for both players
          e.reset();
          r.ver = (r.ver || 0) + 1;
          if (this.net && this.net.online) { this.net.cache.delete(r.id); this.net.send('grespawn', { room: r.id, i }); }
        }
      });
      const have = new Set((r.items || []).map((i) => i.uid));
      for (const it of this.itemsFor(r)) if (REGROWS.has(it.id) && !have.has(it.uid)) (r.items = r.items || []).push(it);
    }
  }

  // The first guard to notice you: a grace period to deal with them, then all guards in the
  // room chase you. It ends when you enter a different room or every guard here is down.
  // AUTO-ALERT: a room set to it in the room editor (R), or carrying the TRANSMITTER, has every guard see you the moment you
  // come in (once the black screen is over): each goes into his grace period as if he had spotted you (no chase yet).
  // Not for dogs, bosses (they go for you anyway), sleeping or hidden guards, or guards already alerted. In co-op only the
  // game that runs the room's guards does it.
  autoAlert() {
    const r = this.room;
    if (!r || this.editor || this.player.dead || this.playerHidden(this.player)) return;
    if (!(r.meta.autoAlert || this.items.includes('transmitter'))) return;
    if (this.net && this.net.online && this.isPuppetRoom(r)) return;
    for (const e of r.enemies) e.autoNotice(this);
  }

  startAlert() {
    this.camSpent = true; // a room's alert can be triggered once: after a guard spotted you the camera is out of action
    this.alert.active = true;
    this.alert.chasing = false;
  }

  // A guard's grace ran out (or he recovered after being alerted): every living guard in
  // the room chases you from now until the phase ends.
  beginChase() {
    if (!this.alert.chasing) this.alertCount++; // only counts once the grace period is over and they really chase
    this.alert.active = true;
    this.alert.chasing = true;
    const p = this.player;
    for (const e of this.room.enemies) {
      if (e.dead) continue;
      e.afterStun = null;
      e.graceT = 0;
      e.state = 'chase';
      e.meter = RULES.detectTicks;
      e.lastSeen = { x: p.x, y: p.y };
      e.path = [];
    }
  }

  // the HUD's ALRT / SAFE: it only says ALRT once the guards really chase you (or a camera's backup is coming), not during a guard's grace period
  hudAlert() {
    return Boolean(this.alert.active && (this.alert.chasing || (this.backup && this.backup.cam)));
  }

  endAlert() {
    this.alert.active = false;
    this.alert.chasing = false;
  }

  // the checkpoint you have until you reach a checkpoint room: room 1 at the game's start spot
  defaultCheckpoint() {
    const [x, y] = this.startPos(START_ROOM);
    return { id: START_ROOM, x, y };
  }

  startPos(id) {
    return (ROOMS[id] && ROOMS[id].start) || [GAME_W / 2, GAME_H - 40];
  }

  snapCamera() {
    const r = this.room;
    this.cam.x = clamp(Math.round(this.player.x - GAME_W / 2), 0, Math.max(0, r.w - GAME_W));
    this.cam.y = clamp(Math.round(this.player.y - GAME_H / 2), 0, Math.max(0, r.h - GAME_H));
  }

  // ---- services used by Player / Enemy ---------------------------------
  // Line of sight: inside the cone and range, and no solid tile in between.
  canSee(e, p, vis) {
    if (this.cheat.blind) return false; // debug button BLND: guards are blind
    if (this.preview || this.bino) return false; // guard editor preview ignores the player; guards seen through binoculars cannot see you
    const ox = e.x;
    const oy = e.y - 3;
    const dx = p.x - ox;
    const dy = p.y - 3 - oy;
    const d = Math.hypot(dx, dy);
    if (d > vis.range) return false;
    if (d === 0) return true;
    if (vis.beam) { // a straight line in front of him
      const f = DIR_VEC[e.facing];
      const fl = Math.hypot(f[0], f[1]) || 1;
      const ahead = (dx * f[0] + dy * f[1]) / fl;
      const side = Math.abs(dx * f[1] - dy * f[0]) / fl;
      const lim = vis.nearLen && ahead <= vis.nearLen ? Math.max(vis.beam, vis.nearBeam || 0) : vis.beam; // wider right in front of him
      if (ahead <= 0 || side > lim) return false;
    } else if (d > (vis.closeSense || 0)) {
      const f = DIR_VEC[e.facing];
      const dot = clamp((dx * f[0] + dy * f[1]) / d, -1, 1);
      if (Math.acos(dot) > (vis.halfAngleDeg * Math.PI) / 180) return false;
    }
    const col = this.room.collision;
    const n = Math.ceil(d / 2);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (vis.skip && t * d < vis.skip) continue; // (a camera on a wall: its own mount does not block its view)
      if (col.blocksSightPx(ox + dx * t, oy + dy * t)) return false;
    }
    return true;
  }

  // An unsuppressed shot: every living guard in the room goes into his grace period (or straight
  // to chasing if the chase has already begun).
  alertAllGuards() {
    for (const e of this.room.enemies) {
      if (!e.dead && e.state !== 'react' && e.state !== 'chase') e.alert(this);
    }
  }

  makeNoise(x, y, radius) {
    for (const e of this.room.enemies) {
      if (!e.dead && Math.hypot(e.x - x, e.y - y) <= radius) e.hear(x, y);
    }
  }

  die() {
    if (!this.player.dead) this.deaths++;
    // dying updates your save file (back at the start of this room, full health)
    if (this.slot && this.room) writeSave(this.slot, buildSave(this, { atEntry: true }), { build: LOCKED });
    this.player.dead = true;
    this.player.deadT = 0;
    this.bullets = []; minesClear(this); backupReset(this);
    // (the death/game over music is started by syncMusic)
  }

  // Complete restart (checkpoints come later): everyone back to the start.
  async restart() {
    this.ui.msg = null;
    this.arrivedFrom = null;
    this.player.reset();
    this.endAlert();
    this.alertCount = 0;
    this.kills = 0;
    this.runTicks = 0; // PLAY TIME: only the ticks of real play (not paused, not in a menu or text window)
    this.totalTicks = 0;
    this.deaths = 0;
    this.coopUsed = false;
    this.rank = 1;
    this.rankPts = 0;
    this.checkpoint = this.defaultCheckpoint();
    this.weapons = ['fist']; // (you start with no gun: the hand gun is a pickup like the others)
    this.items = [...START_ITEMS];
    this.flags = {};
    this.player.palette = this.palettePick;
    this.player.head = this.headPick;
    this.pendingKills = {};
    for (const [id, r] of [...this.rooms]) { // a room that has a version for a difficulty is loaded again for the one now in play
      if (r.loadedDiff !== RULES.name && !isDirty(r) && ['collision', 'enemies', 'items', 'rooms', 'map'].some((k) => [...this.variants].some((v) => v.startsWith(`${k}:${id}:`)))) this.rooms.delete(id);
    }
    for (const r of this.rooms.values()) r.items = this.itemsFor(r); // everything back on the floor
    this.doorsOpen.clear();
    this.doorForce.clear();
    this.mapRoom = null;
    this.mapPos.clear();
    this.roomSection.clear();
    this.mapLinks.clear();
    this.visited.clear();
    this.viewed.clear();
    this.freshBosses();
    for (const r of this.rooms.values()) for (const e of r.enemies) e.reset();
    const [x, y] = this.startPos(START_ROOM);
    await this.enterRoom(START_ROOM, x, y, { fresh: true });
  }

  // Back to the start of this room: the spot you came in at, every guard (even shot-dead ones)
  // back at his post, no bullets, no alert. Health, ammo, kills and the alert count stay.
  async restartRoom() {
    if (this.busy || this.editor || this.dialogOpen || !this.room || this.player.dead) return;
    const e = this.entry || { x: this.player.x, y: this.player.y };
    this.endAlert();
    // REDO reloads everything saved for this room (guards, items, collision, picture, room data) from the files, so a file you just saved or dropped
    // into data/ takes effect. Not while you have unsaved editor changes in it, and not in co-op (the partner's game shares the room).
    const id = this.room.id;
    if (!isDirty(this.room) && !(this.net && this.net.online)) { await this.refreshVariants(); this.rooms.delete(id); }
    else for (const g of this.room.enemies) g.reset();
    this.player.invuln = 0;
    await this.enterRoom(id, e.x, e.y);
  }

  // ---- per-tick ------------------------------------------------------------
  update() {
    if (this.mode === 'arena') { // the ARENA match (src/arenagame.js) runs on its own: nothing of the main game moves
      this.syncMusic();
      if (this.arena) this.arena.update();
      return;
    }
    if (this.room && !this.editor && (this.mode === 'play' || this.mode === 'gameover' || (this.mode === 'title' && this.menu && this.menu.from === 'ingame'))) this.totalTicks++; // TOTAL TIME
    this.syncMusic();
    if (this.mode !== 'play') {
      if (!this.dialogOpen) menuUpdate(this);
      return;
    }
    if (this.busy || !this.room) return;
    this.netTick();
    if (this.paused) return; // frozen
    if (this.saveMenu) {
      saveMenuUpdate(this); // the game is paused behind the SAVE menu
      return;
    }
    if (this.fade > 0) {
      this.fade--; // black screen (transceiver in / out)
      return;
    }
    if (this.textBox) {
      textUpdate(this); // everything stands still behind the text window
      return;
    }
    if (!this.bino && this.mirroredBox()) { // the partner's text window is up in this room: it stands still for me too
      if (this.transition > 0) { this.transition--; this.snapCamera(); } // (but the black screen of walking in still has to end, or I would sit in it until he clears the text)
      this.mirroredBoxKeys(); // ...and my buttons count for him too: punch / fire, or (once it is all shown) the D-pad, clear it for both of us
      return;
    }
    if (this.pmenu) {
      pauseMenuUpdate(this); // frozen behind the W menu
      return;
    }
    if (this.xcvr.open) {
      xcvrUpdate(this); // the game is frozen behind the transceiver
      return;
    }
    if (this.editor) {
      if (this.editor === 'guards') this.guardEditorTick();
      else if (this.editor === 'items') this.itemEditorTick();
      else this.editorPan();
      return;
    }
    if (this.dialogOpen) return;
    const p = this.player;
    if (p.dead && !p.downed) {
      // 1s of death1 + 5s of death2, then everything restarts. In co-op, with a partner still alive, you are
      // instead put back at the start of the game to wait there for the partner to touch you.
      if (++p.deadT >= deathLength() + PLAYER.death.blackTicks) {
        if (this.coopPartnerAlive()) this.coopGoDown();
        else this.gameOver();
      }
      return;
    }
    if (p.downed) this.coopDownedTick();

    if (this.transition > 0) {
      // black screen between rooms: nothing moves, nobody can be hurt
      this.transition--;
      this.snapCamera();
      // ... except that the guards of a room the partner is looking into keep walking, so his binocular view does not freeze and jump
      if (this.net && this.net.online && this.remoteViews && [...this.remoteViews.values()].includes(this.room.id) && !this.syncWaiting() && !this.isPuppetRoom(this.room)) {
        this.tickN++;
        for (const e of this.room.enemies) e.update(this);
      }
      return;
    }

    if (this.truck && truckTick(this)) { // truck room events: the world stands still
      this.snapCamera();
      return;
    }
    if (this.carry) { // debug version: the player hangs on the mouse (everything else stands still)
      const r = this.room;
      if (p.dead || !this.carryScr) this.carry = false;
      else {
        p.setPos(clamp(Math.round(this.carryScr.x - SIDE_PAD + this.cam.x), 0, r.w - 1), clamp(Math.round(this.carryScr.y + this.cam.y), 0, r.h - 1));
        this.cam.x = clamp(Math.round(p.x - GAME_W / 2), 0, Math.max(0, r.w - GAME_W));
        this.cam.y = clamp(Math.round(p.y - GAME_H / 2), 0, Math.max(0, r.h - GAME_H));
        return;
      }
    }
    if (this.bino) {
      this.binoTick();
      return;
    }
    this.tickCall();
    if (this.autoAlertPending) { this.autoAlertPending = false; this.autoAlert(); }
    this.tickN++;
    this.runTicks++;
    if (!p.dead) { elevatorTick(this, KEYS); if (!this.busy) p.update(this); }
    // deadly tiles (the black pits of the dark rooms): touching one with the hit box kills at once (Infinite Health protects, like the traps)
    if (!p.dead && this.transition <= 0 && !this.busy && !this.cheat.hp && this.deadlyHit(p)) { p.hp = 0; this.die(); }
    if (!p.dead && this.transition <= 0 && !this.busy && !this.editor && !this.preview && isGasRoom(this.room) && !gasMaskOn(this)) p.hurt(this, 1); // gas: 1 damage, then the invincibility ticks (hurt() ignores the call while they last)
    if (!p.dead && this.transition <= 0 && !this.busy && !this.editor && !this.preview && electricHit(this, p)) { // electric floor: 1 damage, only 16 ticks of invincibility
      if (p.invuln <= 0) p.hurt(this, ELECTRIC.damage, ELECTRIC.invuln, 'electricShock');
      this.shockUntil = this.tickN + 2; // the SHOCK EFFECT shows while you stand on the electric squares, and ends 2 ticks after you step off
    }
    waterTick(this, p); // deep water without the oxygen: 1 damage every 16 ticks (src/water.js)
    if (!p.dead && this.transition <= 0 && !this.busy && !this.editor && !this.preview && !this.cheat.hp && this.rollerKills(p)) { p.hp = 0; this.die(); } // a roller: touching it is instant death (Infinite Health protects, like the traps)
    // in co-op the other player may own this room's guards: then they are puppets here
    if (this.syncWaiting()) { /* guards wait for the viewing partner's copy of the room */ } else if (!this.isPuppetRoom(this.room)) for (const e of this.room.enemies) e.update(this);
    else for (const e of this.room.enemies) e.netSmooth();
    if (this.alert.active && this.room.enemies.every((e) => e.dead || e.type.roller) && !(this.backup && this.backup.cam && !backupDone(this))) this.endAlert(); // (a camera's alert goes on until its backup has come and is beaten)
    cameraTick(this);
    laserTick(this);
    backupTick(this);
    if (!p.dead) { this.checkPickups(); this.checkDoors(); this.checkTraps(); }
    // safety net: the room you are playing in is always on the map (some path may have skipped mapVisit)
    if (!this.editor && !this.busy && typeof this.room.id === 'number' && (!this.mapPos.has(this.room.id) || !this.visited.has(this.room.id))) {
      this.mapVisit(this.mapRoom != null && this.mapRoom !== this.room.id ? { id: this.mapRoom } : null, this.room, null);
    }
    mineTick(this);
    explosiveTick(this);
    grenadeTick(this);
    missileTick(this);
    this.updateBullets();
    this.contactDamage();
    if (!p.dead) this.checkWarp();

    const r = this.room;
    this.cam.x = clamp(Math.round(p.x - GAME_W / 2), 0, Math.max(0, r.w - GAME_W));
    this.cam.y = clamp(Math.round(p.y - GAME_H / 2), 0, Math.max(0, r.h - GAME_H));
  }

  // ---- music ---------------------------------------------------------------------
  applyAudio() {
    this.music.musicGain = this.audio.music / 100;
    this.music.sfxGain = this.audio.sfx / 100;
  }

  // fire a sound effect event (see src/sfx.js); silent when no track is assigned to it
  // cut one sound effect event's sound, but only if it is still the one sounding
  cancelSfx(name) {
    const n = (this.musicData && this.musicData.sfx && this.musicData.sfx[name]) ?? SFX_DEFAULTS[name];
    if (n > 0) this.music.stopSfxIf(n - 1);
  }

  sfx(name) {
    const sd = (this.musicData && this.musicData.sfx) || {};
    let n = sd[name] ?? SFX_DEFAULTS[name];
    for (let k = name, i = 0; !n && SFX_FALLBACK[k] && i < 4; i++) { k = SFX_FALLBACK[k]; n = sd[k] ?? SFX_DEFAULTS[k]; } // no track of its own yet: the sound of its sister event (and its sister's, ...)
    if (!n && name === 'waterSplash') { if (this.audio.sfx > 0) this.music.playSample('splash'); return; } // no track given: the built-in splash sample
    if (n > 0 && this.audio.sfx > 0) {
      const own = SFX_CHANNEL[name] === 'sense';
      const lim = SFX_LIMITS[name] || 0; // (seconds of it that play: the sound system counts them itself, see NsfAudio.playSense)
      if (own) this.music.playSense(n - 1, lim); else this.music.playSfx(n - 1, SFX_SELF_CUT.has(name), lim);
    }
  }

  // the track a room asks for: it keeps playing in the rooms after it until one asks for another (0 = silence)
  syncMusic() {
    // the transceiver page: the room music stands still and silent; its idle page has its own track
    const open = this.mode === 'play' && this.xcvr.open;
    this.syncAlertMusic();
    // dead (or on the game over screen): the room music stops and the track given to "Player dies" plays
    const dead = (this.mode === 'play' && this.player.dead) || this.mode === 'gameover';
    const frozen = this.mode === 'play' && this.paused;
    this.music.bgmPaused = open || this.alertOn || this.alertSilent || dead || frozen;
    if (frozen && this.alertOn && !this.alertHeld) { this.music.pauseAlert(); this.alertHeld = true; }
    else if (!frozen && this.alertHeld) { this.alertHeld = false; if (this.alertOn) this.music.resumeAlert(); }
    const deathTrack = dead ? ((this.musicData && this.musicData.sfx && this.musicData.sfx.death) || 0) : 0;
    const optionsOpen = this.mode === 'title' && this.menu && ['options', 'keys', 'pad', 'controls', 'volume', 'graphics', 'gfx_art', 'gfx_filters', 'gfx_effects', 'gfx_fixes', 'gameplay'].includes(this.menu.screen);
    const intro = this.mode === 'title' && this.menu && this.menu.intro && introShowing(this.menu.intro.t, this.menu.intro.skipT) && !this.menu.intro.wait; // the intro cutscene's music
    const auxWant = (intro ? INTRO.nsfTrack : 0) || deathTrack || (frozen ? PAUSE_MUSIC.track : 0) || (optionsOpen ? OPTIONS_MUSIC.track : 0) || (open && this.xcvr.mode === 'idle' ? XCVR_AUDIO.idleTrack : 0);
    if (auxWant !== this.auxCur) {
      this.auxCur = auxWant;
      if (auxWant > 0 && intro) { if (this.music.source === 'kss' && this.music.kssBytes) this.music.playAux(INTRO.msxSong - 1, 0, 0, 'kss'); else this.music.playAux(auxWant - 1, 0, 0); }
      else if (auxWant > 0) { const t = (this.musicData.tracks || {})[auxWant] || {}; this.music.playAux(auxWant - 1, t.start || 0, t.end > t.start ? t.end : 0); } else this.music.stopAux();
    }
    if (this.mode === 'arena' && this.arena) { // the arena: the music of the room you are in
      this.music.bgmPaused = false;
      const want = this.arena.musicWanted;
      if (want === 'intro') { // the match countdown: MSX (KSS) song 42, from 1.5 s in; the room music takes over when the countdown ends
        if (this.musicCur !== -42) { this.music.play(ARENA_COUNTDOWN_MUSIC.song - 1, 0, 0, 'kss', ARENA_COUNTDOWN_MUSIC.seekSec); this.musicCur = -42; }
        return;
      }
      if (want !== null && want !== undefined && want !== this.musicCur) this.playTrack(want);
      return;
    }
    if (this.mode !== 'play' || !this.room) {
      if (this.musicCur !== -1 && !this.musicHold) { this.music.stop(); this.musicCur = -1; }
      return;
    }
    if (this.musicHold) return;
    let want = this.room.meta ? this.room.meta.music : null;
    if (this.room.enemies.some((e) => e.type.shotgun && !e.dead)) want = BOSS_TRACK; // the boss fight: track 8 while he lives
    if (want === null || want === undefined || want === this.musicCur) return;
    this.playTrack(want);
  }

  // Alert music. Track 5 plays while some guard is in his grace period (or punched out of it, until he
  // wakes and chases) and for the whole chase. Grace over without a chase (he was killed): straight back
  // to the room music. The alert over after a chase: fade out and back to the room music.
  syncAlertMusic() {
    const guards = this.room ? this.room.enemies : [];
    const grace = guards.some((e) => !e.dead && e.state === 'react' && e.graceT > 0 && e.stunT <= 0);
    const phase = this.mode === 'play' && Boolean(this.room) && this.alert.active && !this.player.dead;
    const camAlert = Boolean(this.backup && this.backup.cam); // a camera spotted you: its music plays at once, also with no guard around
    const on = phase && (this.alert.chasing || Boolean(grace) || camAlert);
    // a guard punched during his grace period (and still alive): ALL music stops until he is finished off
    // (back to the room music) or wakes up and the chase starts (ALERT_MUSIC.wakeTrack from its start)
    const numbed = phase && !on && guards.some((e) => !e.dead && e.stunT > 0 && e.afterStun === 'chase');
    this.alertSilent = numbed;
    if (numbed) this.alertWake = true;
    if (on && !this.alertOn) {
      // (a new grace after the old one ended without a chase - the guard was killed - starts the alert track from its beginning, it never resumes the old one part way)
      {
        // the silence ends: the punched guard woke up (nobody stunned any more) = the wake track from its start;
        // another guard caught you while he is still stunned = the normal alert track, and his waking up later changes nothing
        const stillStunned = guards.some((e) => !e.dead && e.stunT > 0 && e.afterStun === 'chase');
        const woke = this.alertWake && !stillStunned && this.alert.chasing; // (no chase = another guard's new grace, or the punched guard was finished off: the normal track)
        this.music.playAlert((woke ? ALERT_MUSIC.wakeTrack : camAlert ? ALERT_MUSIC.cameraTrack : ALERT_MUSIC.track) - 1, 0);
        this.alertLive = true;
      }
      this.alertWake = false;
      this.alertOn = true;
      this.camMusic = camAlert;
    } else if (on && this.alertOn && camAlert && !this.camMusic) { // a camera spots you while the normal alert music already plays: switch to the camera track
      this.music.playAlert(ALERT_MUSIC.cameraTrack - 1, 0);
      this.camMusic = true;
    } else if (!on && this.alertOn) {
      this.alertOn = false;
      if (phase) this.music.pauseAlert(); // grace over without a chase
      else { this.music.stopAlert(this.mode === 'play' && !this.player.dead ? ALERT_MUSIC.fadeSec : 0.02); this.alertLive = false; this.alertWake = false; this.camMusic = false; }
    }
    if (!phase && this.alertLive && !this.alertOn) { // the phase ended while the music was only paused
      this.music.stopAlert(0.02);
      this.alertLive = false;
      this.alertWake = false;
      this.camMusic = false;
    }
  }

  // ---- unlockable extras. world.unlock('kss') (or game.unlock('kss') in the browser console) unlocks the KSS music option
  hasUnlock(name) { return this.unlocks.has(name); }
  unlock(name) {
    if (this.unlocks.has(name)) return false;
    this.unlocks.add(name);
    saveUnlocks(this.unlocks);
    return true;
  }
  lock(name) { // takes it away again (for testing); the music goes back to the NSF
    this.unlocks.delete(name);
    saveUnlocks(this.unlocks);
    if (name === 'kss') this.music.setSource('nsf');
  }
  kssAvailable() { return this.hasUnlock('kss') && this.music.kssReady; }

  // track = NSF track number (1..), 0 = silence
  playTrack(n) {
    this.musicCur = n;
    if (n <= 0) return this.music.stop();
    const t = (this.musicData.tracks || {})[n] || {};
    this.music.play(n - 1, t.start || 0, t.end || 0, null, 0, true); // (already playing = it just goes on: no restart)
  }

  // ---- transceiver calls ---------------------------------------------------------------
  // Walking into a room with a call starts it over: the phone rings (the ring track, 5 times, one after
  // the other) with CALL flashing in the right box, then CALL stays on. Opening the transceiver answers it
  // by itself; once answered, CALL goes out. Nothing opens on its own.
  resetCall() {
    const r = this.room;
    this.callState = r && roomHasCall(this) ? { key: callKey(r), rings: 0, wait: 30, lit: false, litT: 0, done: false, answered: false } : null;
  }

  tickCall() {
    const cs = this.callState;
    if (!cs || cs.answered || cs.done || cs.key !== callKey(this.room) || !callPending(this)) return;
    if (cs.litT > 0 && --cs.litT === 0) cs.lit = false; // the light's off half
    if (--cs.wait > 0) return;
    // each ring sounds exactly when CALL lights up; the 5th time it stays lit
    this.sfxTrack(XCVR_AUDIO.ringTrack);
    cs.rings++;
    cs.lit = true;
    cs.litT = Math.floor(XCVR_AUDIO.ringEvery / 2);
    cs.wait = XCVR_AUDIO.ringEvery;
    if (cs.rings >= XCVR_AUDIO.rings) cs.done = true;
  }

  // play one NSF track as a sound effect (by track number, from 1)
  sfxTrack(n) {
    if (n > 0 && this.audio.sfx > 0) this.music.playSfx(n - 1);
  }

  // the text letter blip: its own sound channel, so it never cuts the other sound effects (and they never cut it)
  blipTrack(n) {
    if (n > 0 && this.audio.sfx > 0) this.music.playBlip(n - 1);
  }

  // ---- script text windows -------------------------------------------------
  startText(owner, step) {
    startText(this, owner, step);
  }

  // boss text plays once per boss (room + guard number), remembered in the save
  bossKey(e) {
    return `${this.room.id}:${this.room.enemies.indexOf(e)}`;
  }

  bossTextSeen(e) {
    return (this.flags.bossSeen || []).includes(this.bossKey(e));
  }

  // a boss that has fallen stays dead for the rest of the run (kept in the save with the other flags)
  markBossDead(e, fromNet) {
    const room = [...this.rooms.values()].find((r) => r.enemies.includes(e));
    if (!room) return;
    const key = `${room.id}:${room.enemies.indexOf(e)}`;
    const list = (this.flags.bossDead = this.flags.bossDead || []);
    if (!list.includes(key)) list.push(key);
    if (!fromNet && this.net && this.net.online) this.net.send('bossdead', { key });
  }

  // rooms already loaded keep their guards: a boss marked beaten there is made alive again, then the ones THIS game's flags
  // say are beaten are made dead again (called when a new game starts and when a save is loaded)
  freshBosses() {
    for (const r of this.rooms.values()) {
      for (const e of r.enemies) if (e.bossDead) { e.bossDead = false; e.dead = false; e.reset(); }
      this.applyBossDead(r);
    }
  }

  applyBossDead(room) {
    for (const key of this.flags.bossDead || []) {
      const [rid, i] = key.split(':');
      if (String(room.id) !== rid) continue;
      const e = room.enemies[Number(i)];
      if (e && e.isBoss) { e.dead = true; e.deathT = 0; e.bossDead = true; }
    }
  }

  mirroredBox() { return mirroredBox(this); }
  mirroredBoxKeys() {
    const inp = this.input;
    const act = inp.pressed(KEYS.punch) || inp.pressed(KEYS.shoot);
    const dpad = inp.pressed(KEYS.up) || inp.pressed(KEYS.down) || inp.pressed(KEYS.left) || inp.pressed(KEYS.right);
    if ((act || dpad) && this.net && this.net.online) this.net.send('tpress', { room: this.room.id, act, dpad });
  }

  markBossText(e) {
    const key = this.bossKey(e);
    (this.flags.bossSeen = this.flags.bossSeen || []).push(key);
    if (this.net && this.net.online) this.net.send('bossseen', { key }); // once per run for both players, even one who is not here
  }

  // Touching a guard hurts (even a stunned one), for less than a bullet does.
  contactDamage() {
    if (this.isPuppetRoom(this.room)) return; // the room's owner decides who gets hurt
    for (const { p } of this.playersIn(this.room.id)) {
      if (p.dead || p.invuln > 0) continue;
      let box = p.hurtBox();
      if (p.cb && !p.dead) { const [bl, bt, br, bb] = p.boxRect(); box = [Math.min(box[0], bl), Math.min(box[1], bt), Math.max(box[2], br), Math.max(box[3], bb)]; } // the cardboard box hurts like you do
      for (const e of this.room.enemies) {
        const [el, et, er, eb] = e.hurtBox();
        if (!e.dead && !e.type.roller && rectsOverlap(box, [el, et, er, eb - HURT.contactTrim])) {
          this.hurtTarget(p, RULES.contactDamage);
          // getting hurt by a guard is the same as being seen by him (a stunned one raises the alarm when he recovers, as usual)
          if (e.stunT <= 0 && e.state !== 'react' && e.state !== 'chase' && !this.cheat.blind) e.alert(this); // (BLND: no alert by touch)
          break;
        }
      }
    }
  }

  // The run is finished (the computer / the end of the game): put it in the BEST SCORES table. NOTHING CALLS THIS YET: the game has
  // no ending. Call game.finishRun() from it (in the browser console it works too). Returns { record, place } (place 0 = not in the table).
  finishRun() {
    const record = makeRunRecord({ seconds: this.runTicks / TICK_RATE, kills: this.kills, alerts: this.alertCount, difficulty: RULES.name, character: 'default', coop: this.coopUsed });
    const place = this.scores.addMain(record);
    this.ui.say(place ? `RANK ${record.rank} - BEST SCORES NO. ${place}` : `RANK ${record.rank}`, 'info', 3000, 'rank');
    return { record, place };
  }

  // max health = the difficulty's start + hpPerRank for every rank above the first (config.js). A bigger maximum fills up by the same amount.
  refreshMaxHp() {
    const p = this.player;
    const max = RULES.playerHp + Math.max(0, (this.rank || 1) - 1) * RULES.hpPerRank;
    if (max > p.hpMax) p.hp = Math.min(max, p.hp + (max - p.hpMax));
    p.hpMax = max;
    p.hp = Math.min(p.hp, max);
  }
  // rank up (or set it, for testing: game.setRank(3))
  setRank(n) {
    this.rank = Math.max(1, Math.min(4, Math.round(n)));
    this.refreshMaxHp();
  }

  // the list of rooms that have a version of their own per difficulty, read again from the folder (dev server only: the single-file build has it baked in)
  async refreshVariants() {
    const vj = LOCKED ? null : await fetchJson('/api/variants');
    if (!vj || !Array.isArray(vj.files)) return;
    this.variants.clear();
    for (const f of vj.files) { const m = /^(collision|enemies|items|rooms|maps)\/room_([tie]?\d+)_(easy|normal|hard|extreme)\.(?:json|png)$/.exec(f); if (m) this.variants.add(`${m[1] === 'maps' ? 'map' : m[1]}:${m[2].replace(/^(\d+)$/, (x) => Number(x))}:${m[3]}`); }
  }

  // The debug difficulty button: the next difficulty, IN PLACE. You stay where you are with everything you have; the rules (damage, guard sight ...) change at
  // once and every room is loaded again for the new difficulty, the one you are in right now included (rooms can be completely different per difficulty).
  // Rooms with unsaved editor changes are kept. In co-op it still restarts the game, as before.
  async cycleDifficulty() {
    if (this.busy || this.editor) return;
    const i = DIFFICULTY_ORDER.indexOf(RULES.name);
    const next = setDifficulty(DIFFICULTY_ORDER[(i + 1) % DIFFICULTY_ORDER.length]);
    if ((this.net && this.net.online) || !this.room || this.mode !== 'play') {
      await this.restart();
      this.ui.say(`DIFFICULTY: ${DIFFICULTIES[next].label} - RESTARTED`, 'info', 1800, 'sys');
      return;
    }
    await this.refreshVariants();
    this.refreshMaxHp();
    const id = this.room.id;
    const p = this.player;
    const keep = isDirty(this.room);
    for (const [rid, r] of [...this.rooms]) if (!isDirty(r)) this.rooms.delete(rid); // every room reloads (lazily) for the new difficulty
    this.endAlert();
    if (keep) for (const g of this.room.enemies) g.reset();
    p.invuln = 0;
    await this.enterRoom(id, p.x, p.y);
    this.ui.say(`DIFFICULTY: ${DIFFICULTIES[next].label}`, 'info', 1800, 'sys');
  }

  // a shot / missile that touches a prisoner hurts the player instead (the normal hit: hearts, flashing, hit sound); true when it touched one
  // The shot flies on the floor but is DRAWN `lift` px higher (BULLET_LIFT), so the prisoner's box is his picture (with its sprite-editor offset)
  // moved down by the same `lift`: a shot hits him where it visually touches the picture (not above his head from the top, not mid-body from below).
  shotPrisoner(box, dmg, lift = BULLET_LIFT) {
    for (const it of this.room.items || []) {
      if (!isPrisonerId(it.id)) continue;
      const f = it.rescued ? 3 : 1 + (Math.floor(this.tickN / PRISONER_FRAME_TICKS) % 2);
      const [, py] = offsetOf(f === 1 ? 'prop/item/prisoner' : `prop/item/prisoner${f}`);
      const [l, t, r, bt] = this.itemBox(it);
      if (!rectsOverlap(box, [l, t + py + lift, r, bt + py + lift])) continue;
      this.player.invuln = 0; // a prisoner's shot ignores the invincibility frames (every shot counts, even right after another hit)
      this.player.hurt(this, dmg);
      return true;
    }
    return false;
  }

  updateBullets() {
    const puppet = this.isPuppetRoom(this.room);
    for (const b of this.bullets) {
      const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy)));
      for (let i = 0; i < steps && b.life > 0; i++) {
        b.x += b.vx / steps;
        b.y += b.vy / steps;
        // bullets pass through walls; they end on a hit or when they leave the room
        if (b.x < 0 || b.y < 0 || b.x > this.room.w || b.y > this.room.h + 40) {
          b.life = 0;
          break;
        }
        // bullets (yours and the guards') stop at a wall or anything solid; a rocket is as before
        // The wall test is made where the bullet is DRAWN (it flies BULLET_LIFT above the ground plane the guards are hit in), so it stops where you see it touch a wall or an object, not 17 px early when
        // it flies down or past things it visibly flies over. A bullet that starts inside a solid (you stand against the wall, the gun is drawn over the wall) flies on until it is out of it.
        if ((b.kind || 'bullet') === 'bullet') { // (your bullets and the guards': a rocket is as before)
          const lift = b.lift ?? BULLET_LIFT;
          const hit = this.room.collision.blocked(b.x - 1, b.y - lift - 1, b.x + 1, b.y - lift + 1);
          if (b.inSolid === undefined) b.inSolid = hit;
          if (!hit) b.inSolid = false;
          else if (!b.inSolid) { b.life = 0; break; }
        }
        if (b.visualOnly || puppet) continue; // co-op: the room's owner works out the hits
        const box = b.sg ? shotgunBulletBox(b, resolveType('shotgun')) : bulletBox(b); // 2x2 bullet box (the shotgun boss's grows with the distance)
        if (b.owner === 'player') {
          if (!b.remote && this.shotPrisoner(box, PRISONER_HURT[b.kind || 'bullet'], b.lift ?? BULLET_LIFT)) { b.life = 0; break; } // a prisoner: the shot hurts YOU
          for (const e of this.room.enemies) {
            if (e.dead || e.type.roller) continue;
            if (rectsOverlap(box, e.hurtBox())) {
              e.takeDamage(this, b.damage);
              b.life = 0;
              break;
            }
          }
        } else {
          for (const { p: t } of this.playersIn(this.room.id)) {
            if (t.dead || t.inTrans) continue;
            if (waterKindAt(this, t) === 2) continue; // deep water: bullets cannot hit you
            if (rectsOverlap(box, t.hurtBox())) {
              if (b.pierce) t.invuln = 0; // the shotgun boss's bullets ignore your invincibility
              this.hurtTarget(t, b.damage, b.pierce);
              b.life = 0;
              break;
            }
          }
        }
      }
      b.life--;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  // The warp the player is triggering right now, if any. A warp with an edge (top, left,
  // right, bottom) needs the player's feet box to reach that edge of the tile; others just
  // need the player standing on the tile.
  touchedWarp() {
    const p = this.player;
    const col = this.room.collision;
    const [l, t, r, b] = p.box();
    const cx = Math.floor(p.x / TILE);
    const cy = Math.floor((p.y - 3) / TILE);
    // ROOM LOOPING off: a warp that leads into the room it is in (the left / right edges of a looping room) is switched off. A second
    // warp on the same tile (the truck in room 10) still works: each of the two is judged by where it leads.
    const always = LOOP_ALWAYS_ROOMS.map(String).includes(String(this.room.id)); // (the desert: loops no matter what the option says)
    const compass = this.flags.equipped === 'compass' && this.items.includes('compass');
    const go = (o) => {
      const d = compass ? null : DESERT_LOOPS.find((l) => String(l.from) === String(this.room.id) && String(l.to) === String(o.room));
      if (d) return { ...o, room: this.room.id, x: null, y: d.landY, alt: undefined }; // the desert without the compass: you end up where you were
      return this.roomLoops || always || String(o.room) !== String(this.room.id) ? o : null;
    };
    for (let ty = Math.floor(t / TILE); ty <= Math.floor((b - 0.001) / TILE); ty++) {
      for (let tx = Math.floor(l / TILE); tx <= Math.floor((r - 0.001) / TILE); tx++) {
        const w = col.warp(tx, ty);
        if (!w) continue;
        const x0 = tx * TILE;
        const y0 = ty * TILE;
        if (this.closedDoors(this.room).some((d) => x0 < d[2] && x0 + TILE > d[0] && y0 < d[3] && y0 + TILE > d[1])) continue; // a closed door over the warp turns it off
        if (w.edge === 'lr') {
          // left-right tile: reach its left side holding left = the main warp; reach its right side holding right = the alt warp
          const held = this.input.heldDirs();
          if (held.includes('left') && l <= x0) { const o = go({ ...w, tx, ty, edge: 'left' }); if (o) return o; }
          if (w.alt && held.includes('right') && r >= x0 + TILE) { const o = go({ ...w.alt, tx, ty, edge: 'right', nobino: w.nobino }); if (o) return o; }
        } else if (w.edge === 'bl' || w.edge === 'br') {
          // corner tile: reach its side (left / right) while holding that way = the main warp; reach its bottom while holding down = the bottom (alt) warp
          const held = this.input.heldDirs();
          const side = w.edge === 'bl' ? 'left' : 'right';
          if (held.includes(side) && (side === 'left' ? l <= x0 : r >= x0 + TILE)) { const o = go({ ...w, tx, ty, edge: side }); if (o) return o; }
          if (w.alt && held.includes('down') && b >= y0 + TILE) { const o = go({ ...w.alt, tx, ty, edge: 'bottom', nobino: w.nobino }); if (o) return o; }
        } else if (!w.edge) {
          if (tx === cx && ty === cy) { const o = go({ ...w, tx, ty }); if (o) return o; }
        } else if (
          (w.edge === 'right' && r >= x0 + TILE) ||
          (w.edge === 'left' && l <= x0) ||
          (w.edge === 'top' && t <= y0) ||
          (w.edge === 'bottom' && b >= y0 + TILE)
        ) {
          const o = go({ ...w, tx, ty });
          if (o) return o;
        }
      }
    }
    return null;
  }

  checkWarp() {
    const w = this.touchedWarp();
    if (!w) {
      this.warpLock = false;
      return;
    }
    if (this.warpLock) return;
    this.pendingDir = this.warpDir(this.room.collision, w.tx, w.ty, w.edge, this.player.facing);
    // x / y NONE: keep the coordinate you walked in with
    this.enterRoom(w.room, w.x ?? this.player.x, w.y ?? this.player.y);
  }

  // ---- drawing -------------------------------------------------------------
  draw() {
    ctx.imageSmoothingEnabled = false;
    if (this.crt.nightLevel !== ((this.fixes && this.fixes.night) || 'off')) this.crt.setNight((this.fixes && this.fixes.night) || 'off'); // (NIGHT turned off in a menu: the graphics card path is released again)
    this.crt.nightLive = false; // the NIGHT tint is only switched on again by drawNight while a room is drawn (menus and the HUD stay clean)
    if (this.mode === 'arena') { if (this.arena) this.arena.draw(ctx); return; }
    if (this.mode !== 'play') {
      drawMenu(ctx, this);
      return;
    }
    this.drawWorld();
    truckFadeDraw(ctx, this, SIDE_PAD, GAME_W, GAME_H); // the capture cutscene's fade out
    if (this.xcvr.open) drawTransceiver(ctx, this);
    if (this.pmenu) drawPauseMenu(ctx, this);
    if (this.fade > 0) {
      ctx.fillStyle = '#000';
      ctx.fillRect(SIDE_PAD, 0, GAME_W, GAME_H);
    }
    if (this.saveMenu) drawSaveMenu(ctx, this);
    if (this.xcvr.open || this.pmenu || this.saveMenu) this.crt.nightLive = false; // the transceiver, the W menus and the save menu are not tinted by NIGHT
    if (this.mode === 'play' && this.player.dead && !this.player.downed && this.player.deadT >= deathLength()) {
      ctx.fillStyle = '#000'; // the black screen before the game over screen
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,.45)'; // paused: the whole screen a little darker
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  drawWorld() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawSideBoxes(ctx);

    ctx.save();
    ctx.translate(SIDE_PAD, 0);
    ctx.beginPath();
    ctx.rect(0, 0, GAME_W, GAME_H);
    ctx.clip();

    if (!this.room) {
      drawTextCentered(ctx, 'LOADING...', GAME_W / 2, GAME_H / 2 - 2, '#fff');
      ctx.restore();
      drawPanels(ctx, this);
      return;
    }
    if (this.transition > 0 && !this.editor) {
      // room change: plain black screen
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      this.ui.draw(ctx);
      ctx.restore();
      drawPanels(ctx, this);
      return;
    }

    if (this.bino) {
      this.drawBino();
      drawTextBox(ctx, this, GAME_W); // (the partner's text window in the room I am looking into)
      this.ui.draw(ctx);
      ctx.restore();
      drawPanels(ctx, this);
      return;
    }

    const shake = truckShake(this);
    ctx.save();
    ctx.translate(-this.cam.x, -this.cam.y + (shake ? shake.dy : 0));
    ctx.drawImage(this.roomPic(this.room), 0, 0);
    drawWaterFix(ctx, this, this.room); // WATER FIX: blue water
    drawWaterMotion(ctx, this, this.room); // EXTRA ANIM: the water ripples, shimmers and splashes
    drawSpringGround(ctx, this, this.room); // SPRING skin: the rain curtain, the puddles, damp marks and reflections (behind everybody)
    drawWetFeet(ctx, this, this.room); // WATER MOTION on: dripping, stains and wet footprints after you step out of the water
    drawDesertFx(ctx, this, this.room); // EXTRA ANIM: the desert rooms' wind ripples, dust puffs, footprints
    drawGasMist(ctx, this, this.room); // EXTRA ANIM: the gas rooms' drifting mist
    drawSnowWind(ctx, this, this.room); // EXTRA ANIM + snow skin: mild gusts, snow blown off the trees
    drawFallGround(ctx, this, this.room); // FALL skin: the leaves on the ground (piles, loose leaves; they are pushed and crushed by anyone walking)
    drawElectric(ctx, this, this.room); // the grey floor squares of an electric room cycle through their colours
    drawElevator(ctx, this);
    // the text window sits behind the guards and the player (they walk in front of it), so it is drawn before them, in screen position
    const textOver = () => { ctx.save(); ctx.translate(this.cam.x, this.cam.y - (shake ? shake.dy : 0)); drawTextBox(ctx, this, GAME_W); ctx.restore(); };
    if (!TEXT.overGuards) textOver(); // (TEXT.overGuards true: it is drawn on top of them instead, after the bullets)

    const hideAll = Boolean(this.pmenu); // behind the W menu nothing but the background shows
    for (const it of this.room.items || []) if (it.id !== 'camera' && (!hideAll || isTrapId(it.id))) this.drawFloorItem(it); // (the floor traps stay while the W menu is up) // (cameras are drawn on top of everybody, below)
    if (!hideAll) drawMines(ctx, this);
    if (!hideAll) drawExplosives(ctx, this); // under the player and the guards
    if (!hideAll) drawGrenades(ctx, this, 'under'); // a grenade thrown UP flies under the player
    if (!hideAll) drawMissile(ctx, this); // the flying missile: under the player too (it comes out from behind him)
    const things = hideAll ? [] : [this.player, ...this.room.enemies.filter((e) => !(e.dead && e.deathT <= 0))];
    if (!hideAll && this.net && this.net.online) for (const r of this.remotes.values()) if (r.room === this.room.id && !r.p.inTrans && !this.soloRoom(r.room)) things.push(r.p);
    things.sort((a, b) => a.y - b.y);
    if (this.truck && this.truck.guard && !hideAll) things.push(this.truck.guard);
    things.sort((a, b) => a.y - b.y);
    for (const t of things) {
      if (t === this.player) drawShock(ctx, this, t, 'back'); // SHOCK EFFECT: the part of the electricity "behind" you
      const sv = t === this.player ? shockOffset(this) : 0; // you vibrate up and down while the electricity shocks you
      if (sv) { ctx.save(); ctx.translate(0, sv); t.draw(ctx, this); ctx.restore(); }
      else if (shake && t === this.player) { ctx.save(); ctx.translate(0, shake.pdy - shake.dy); t.draw(ctx, this); ctx.restore(); } // you shake the other way
      else t.draw(ctx, this);
      if (t === this.player) drawShock(ctx, this, t, 'front'); // ... and the part in front of you
    }
    if (!hideAll) drawGrenades(ctx, this); // the launcher's crosshair and the grenade in the air
    for (const it of hideAll ? [] : this.room.items || []) if (it.id === 'camera') this.drawFloorItem(it); // cameras hang above the player and the guards
    if (!hideAll) drawGas(ctx, this, this.room); // the gas drifts over everybody
    if (!hideAll) drawFallAir(ctx, this, this.room); // FALL skin: the leaves in the air (blown, falling, kicked up)

    for (const b of hideAll ? [] : this.bullets) {
      if (b.sg && this.sprites.shotgun && this.sprites.shotgun.bullets) { // the shotgun boss's bullet: 3 pictures by distance
        const sgb = this.sprites.shotgun.bullets; const im = sgb[Math.min(shotgunBulletStage(b, resolveType('shotgun')), sgb.length - 1)];
        ctx.drawImage(im, Math.round(b.x - im.width / 2), Math.round(b.y - (b.lift ?? BULLET_LIFT) - im.height / 2));
        continue;
      }
      const [bdx, bdy] = offsetOf('prop/bullet');
      const bx = Math.round(b.x - 1) + bdx;
      const by = Math.round(b.y - (b.lift ?? BULLET_LIFT) - 1) + bdy;
      const img = this.sprites.ui && this.sprites.ui.bullet;
      if (img) {
        // fired straight down: flipped vertically; fired to the right (even diagonally): flipped horizontally
        const flipV = b.vx === 0 && b.vy > 0;
        const flipH = b.vx > 0;
        ctx.save();
        ctx.translate(bx + (flipH ? 2 : 0), by + (flipV ? 2 : 0));
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = b.owner === 'player' ? '#fff3a0' : '#ff5050';
        ctx.fillRect(bx, by, 2, 2);
      }
    }

    if (!hideAll) drawBlasts(ctx, this);
    if (TEXT.overGuards) textOver();
    if (!hideAll) drawSpringRain(ctx, this); // SPRING skin: the brighter rain streaks and the splashes, over everything
    if (!hideAll) drawSnow(ctx, this); // MAP SKIN snow: the falling snow, over everything in the room
    if (!hideAll && (this.debug || this.editor)) {
      for (const e of this.room.enemies) if (!e.dead) e.drawVision(ctx, this, this.debug);
      drawCameraCones(ctx, this);
    }
    if (this.debug && !hideAll) this.drawDebugBoxes();
    if (this.editor === 'collision') this.drawCollisionEditor();
    if (this.editor === 'guards') this.drawGuardEditor();
    if (this.editor === 'items') this.drawItemEditor();
    if (this.cellEditor) this.drawWaterEditor();
    ctx.restore();

    drawNight(ctx, this); // NIGHT filter: the play area gets a dark blue low-light tint (not the HUD panels)
    this.drawHud();
    this.ui.draw(ctx);
    ctx.restore();
    drawPanels(ctx, this);
  }

  drawHud() {
    if (this.editor) {
      const r = this.room;
      const guards = this.editor === 'guards';
      const itemEd = this.editor === 'items';
      // the help bar sits at the bottom, but jumps to the top while the mouse is near the bottom so you can see under it
      const mm = this.mouse;
      const barTop = Boolean(mm && mm.y - this.cam.y > GAME_H - 28);
      const by = barTop ? 0 : GAME_H - 17;
      ctx.fillStyle = 'rgba(0,0,0,.7)';
      ctx.fillRect(0, by, GAME_W, 17);
      drawText(ctx, `${guards ? 'GUARD' : itemEd ? 'ITEM' : this.editor === 'water' ? 'WATER' : this.editor === 'electric' ? 'ELECTRIC' : 'COLLISION'} EDITOR - ROOM ${r.id}${isDirty(r) ? '*' : ''}${this.versionTag() ? ' - ' + this.versionTag() : ''}${this.preview ? ' - PREVIEW' : ''}`, 3, by + 2, '#ffd23f');
      drawText(
        ctx,
        guards
          ? 'CLICK PLACE  DRAG MOVE  ARROWS 1PX  P PREVIEW  V SAVE  X EXIT'
          : itemEd
            ? 'CLICK PLACE  DRAG MOVE  ARROWS 1PX  V SAVE  [ ] ROOM  C EXIT'
            : this.editor === 'electric'
              ? `L-CLICK ${['', 'ELECTRIC', 'NOT ELECTRIC'][this.electricBrush]} T BRUSH G ${this.fine ? '16' : '8'}PX R-CLICK AUTO V SAVE H EXIT`
              : this.editor === 'water'
              ? `L-CLICK ${['', 'SHALLOW', 'DEEP', 'NO WATER'][this.waterBrush]} T BRUSH G ${this.fine ? '16' : '8'}PX R-CLICK AUTO V SAVE J EXIT`
              : `L-CLICK ${['', 'SOLID', 'SEE-THRU', 'DEADLY'][this.brush] || 'SOLID'} T BRUSH G ${this.fine ? '16' : '8'}PX R-CLICK WARP V SAVE [ ] ROOM Z EXIT`,
        3,
        by + 9,
        '#aab'
      );
      // the pixel (and tile) under the mouse, always visible while editing
      const m = this.mouse;
      let info = 'X -- Y --';
      if (m) {
        info = `X ${m.x} Y ${m.y}  TILE ${Math.floor(m.x / TILE)},${Math.floor(m.y / TILE)}`;
        if (!guards && !itemEd) {
          const tx = Math.floor(m.x / TILE);
          const ty = Math.floor(m.y / TILE);
          const w = r.collision.warp(tx, ty);
          if (w) info += ` WARP>${w.room}${w.alt ? '/' + w.alt.room : ''}${w.edge ? ' ' + (w.edge === 'bl' ? 'CORNER-L' : w.edge === 'br' ? 'CORNER-R' : w.edge === 'lr' ? 'LEFT-RIGHT' : w.edge.toUpperCase()) : ''}${w.nobino ? ' NOBINO' : ''}`;
          else {
            const ct = this.fine ? r.collision.typeAtPx(m.x, m.y) : r.collision.tileType(tx, ty);
            if (this.fine) info += ` CELL ${Math.floor(m.x / (TILE / 2))},${Math.floor(m.y / (TILE / 2))}`;
            if (ct === 2) info += ' SEE-THRU'; else if (ct === 3) info += ' DEADLY'; else if (ct === 1 || (!this.fine && r.collision.isSolid(tx, ty))) info += ' SOLID';
          }
        }
      }
      const iw = info.length * 4 + 3;
      ctx.fillStyle = 'rgba(0,0,0,.75)';
      const iy = barTop ? 19 : 11;
      ctx.fillRect(GAME_W - iw - 1, iy, iw + 1, 9);
      drawText(ctx, info, GAME_W - iw + 1, iy + 2, '#9fd');
      return;
    }
    const p = this.player;
    if (this.debug) {
      const legend = [['#3cff5a', 'HIT'], ['#27d7ff', 'HURT'], ['#ff9a2e', 'GUARD HIT'], ['#ff3b3b', 'GUARD HURT'], ['#ff4df0', 'FIST'], ['#ffee33', 'SHOT']];
      let lx = 3;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(0, GAME_H - 9, GAME_W, 9);
      for (const [c, t] of legend) {
        ctx.fillStyle = c;
        ctx.fillRect(lx, GAME_H - 6, 3, 3);
        drawText(ctx, t, lx + 5, GAME_H - 7, '#ddd');
        lx += 8 + t.length * 4;
      }
    }
  }

  // B: hit boxes (where things collide / walk), hurt boxes (where bullets and fists land),
  // the punch box, bullet positions; enemy vision cones are drawn by drawVision.
  drawDebugBoxes() {
    const box = (r, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - r[0] - 1, r[3] - r[1] - 1);
    };
    const p = this.player;
    box(p.box(), '#3cff5a'); // player hit box (collision / feet)
    box(p.hurtBox(), '#27d7ff'); // player hurt box
    if (p.punchT > 0) box(p.punchRect(), p.punchActiveNow() ? '#ff4df0' : 'rgba(255,77,240,.35)'); // fist: bright while it can hit
    for (const e of this.room.enemies) {
      if (e.dead) continue;
      box(e.box(), '#ff9a2e'); // guard hit box
      box(e.hurtBox(), '#ff3b3b'); // guard hurt box
    }
    ctx.fillStyle = '#ffee33';
    for (const b of this.bullets) { const bb = bulletBox(b); ctx.fillRect(Math.round(bb[0]), Math.round(bb[1]), 2, 2); } // the 2x2 bullet hit box (the sprite is drawn higher)
  }

  // one square of the overlay: red = solid, purple = solid but guards can see past it, orange = deadly (walkable, kills on touch)
  drawCollisionCell(type, x, y, size, faint) {
    if (type === 1 || type === 2) {
      ctx.fillStyle = type === 2 ? (faint ? 'rgba(190,90,255,.25)' : 'rgba(190,90,255,.5)') : faint ? 'rgba(255,40,40,.22)' : 'rgba(255,40,40,.45)';
      ctx.fillRect(x, y, size, size);
    } else if (type === 3) {
      ctx.fillStyle = faint ? 'rgba(255,150,0,.28)' : 'rgba(255,150,0,.55)';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = faint ? 'rgba(255,230,0,.35)' : 'rgba(255,230,0,.7)';
      const k = size / 4;
      ctx.fillRect(x + k, y + k, size - k * 2, size - k * 2);
    }
  }

  // solid + warp tiles (faint when `faint`)
  // water / electric editor: set one 8x8 cell (0 = back to the automatic search of the picture); in the 16x16 mode a click sets the 2x2 cells of the tile
  get cellEditor() { return this.editor === 'water' || this.editor === 'electric'; }
  paintWater(tx, ty, val) {
    const col = this.room.collision;
    const key = this.editor === 'electric' ? 'electric' : 'water';
    const arr = col[key];
    const W = col.cols * 2;
    const cells = this.fine ? [[tx, ty]] : [[tx * 2, ty * 2], [tx * 2 + 1, ty * 2], [tx * 2, ty * 2 + 1], [tx * 2 + 1, ty * 2 + 1]];
    let changed = false;
    for (const [cx, cy] of cells) {
      if (cx < 0 || cy < 0 || cx >= W || cy >= col.rows * 2) continue;
      if (arr[cy * W + cx] !== val) { arr[cy * W + cx] = val; changed = true; }
    }
    if (!changed) return;
    this.room.dirtyCol = true;
    delete this.room.waterFix; // (the blue water is drawn again)
    if (key === 'electric') delete this.room.electricData; // (the electric cells are worked out again)
    if (val && !this.room.meta[key]) { this.room.meta[key] = true; this.room.dirtyRm = true; this.ui.say(`${key.toUpperCase()} ROOM SWITCHED ON`, 'info', 1200); } // (setting it makes it a water / electric room)
  }

  drawWaterEditor() {
    const room = this.room, col = room.collision;
    const W = col.cols * 2, T = TILE / 2;
    if (this.editor === 'electric') {
      if (room.bg && (room.meta.electric || col.electric.some((v) => v))) {
        for (let cy = 0; cy < col.rows * 2; cy++) {
          for (let cx = 0; cx < W; cx++) {
            const o = col.electric[cy * W + cx];
            const on = o ? o === 1 : room.meta.electric && autoElectricCell(room, cx, cy);
            const x = cx * T, y = cy * T;
            if (on) { ctx.fillStyle = 'rgba(255,150,0,.45)'; ctx.fillRect(x, y, T, T); }
            if (o) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2); if (o === 2) { ctx.fillStyle = '#f33'; ctx.fillRect(x + 1, y + 3, 6, 2); } }
          }
        }
      }
    } else if (room.bg && (isWaterRoom(room) || col.water.some((v) => v))) {
      for (let cy = 0; cy < col.rows * 2; cy++) {
        for (let cx = 0; cx < W; cx++) {
          const o = col.water[cy * W + cx];
          const k = o ? (o === 3 ? 0 : o) : autoWaterKind(room, cx, cy);
          const x = cx * T, y = cy * T;
          if (k) { ctx.fillStyle = k === 2 ? 'rgba(20,60,255,.5)' : 'rgba(80,220,255,.45)'; ctx.fillRect(x, y, T, T); }
          if (o) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2); if (o === 3) { ctx.fillStyle = '#f33'; ctx.fillRect(x + 1, y + 3, 6, 2); } } // a white dot: set by hand (a red bar: forced dry)
        }
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= col.cols * TILE; x += TILE) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, col.rows * TILE); }
    for (let y = 0; y <= col.rows * TILE; y += TILE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(col.cols * TILE, y + 0.5); }
    ctx.stroke();
    if (this.fine) {
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      for (let x = T; x < col.cols * TILE; x += TILE) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, col.rows * TILE); }
      for (let y = T; y < col.rows * TILE; y += TILE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(col.cols * TILE, y + 0.5); }
      ctx.stroke();
    }
    if (this.hover) {
      ctx.strokeStyle = '#ffd23f';
      const z = this.fine ? T : TILE;
      ctx.strokeRect(this.hover.tx * z + 0.5, this.hover.ty * z + 0.5, z - 1, z - 1);
    }
  }

  drawCollisionOverlay(faint) {
    const col = this.room.collision;
    for (let ty = 0; ty < col.rows; ty++) {
      for (let tx = 0; tx < col.cols; tx++) {
        const x = tx * TILE;
        const y = ty * TILE;
        const f = col.fine.get(ty * col.cols + tx);
        if (f) { // a tile split into four 8x8 cells
          for (let i = 0; i < 4; i++) this.drawCollisionCell(f[i], x + (i & 1) * (TILE / 2), y + (i >> 1) * (TILE / 2), TILE / 2, faint);
        } else this.drawCollisionCell(col.tileType(tx, ty), x, y, TILE, faint);
        const w = col.warp(tx, ty);
        if (w) {
          ctx.fillStyle = faint ? 'rgba(40,200,255,.22)' : 'rgba(40,200,255,.45)';
          ctx.fillRect(x, y, TILE, TILE);
          if (w.edge) {
            ctx.fillStyle = '#ffd23f';
            const k = 3;
            if (w.edge === 'top') ctx.fillRect(x, y, TILE, k);
            else if (w.edge === 'bottom') ctx.fillRect(x, y + TILE - k, TILE, k);
            else if (w.edge === 'left') ctx.fillRect(x, y, k, TILE);
            else if (w.edge === 'lr') { // left-right: bars on both sides
              ctx.fillRect(x, y, k, TILE);
              ctx.fillStyle = '#ff9a3c';
              ctx.fillRect(x + TILE - k, y, k, TILE);
            } else if (w.edge === 'bl' || w.edge === 'br') { // corner: side bar + bottom bar
              ctx.fillRect(w.edge === 'bl' ? x : x + TILE - k, y, k, TILE);
              ctx.fillStyle = '#ff9a3c';
              ctx.fillRect(x, y + TILE - k, TILE, k);
            } else ctx.fillRect(x + TILE - k, y, k, TILE);
          }
          if (!faint) drawText(ctx, String(w.room), x + 2, y + 2, '#fff', '#000');
        }
      }
    }
  }

  drawCollisionEditor() {
    const col = this.room.collision;
    this.drawCollisionOverlay(false);
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= col.cols * TILE; x += TILE) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, col.rows * TILE);
    }
    for (let y = 0; y <= col.rows * TILE; y += TILE) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(col.cols * TILE, y + 0.5);
    }
    ctx.stroke();
    if (this.fine) { // 8x8 mode: the half-tile lines too
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      for (let x = TILE / 2; x < col.cols * TILE; x += TILE) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, col.rows * TILE); }
      for (let y = TILE / 2; y < col.rows * TILE; y += TILE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(col.cols * TILE, y + 0.5); }
      ctx.stroke();
    }
    if (this.hover) {
      ctx.strokeStyle = '#ffd23f';
      const z = this.fine ? TILE / 2 : TILE;
      ctx.strokeRect(this.hover.tx * z + 0.5, this.hover.ty * z + 0.5, z - 1, z - 1);
    }
  }

  drawGuardEditor() {
    this.drawCollisionOverlay(true);
    // a see-through guard where a click would place one (his feet on the mouse)
    const gm = this.mouse;
    if (gm && !this.preview && !this.guardAt(gm.x, gm.y)) {
      const spr = this.sprites.guard.armed.down.stand;
      ctx.globalAlpha = 0.5;
      drawSprite(ctx, spr, gm.x, gm.y);
      ctx.globalAlpha = 1;
    }
    this.room.enemies.forEach((e, i) => {
      const sel = e === this.selected;
      // where the script walks to (ignores walls), start -> end
      if (!this.preview && e.def.script.length) {
        let x = e.def.x;
        let y = e.def.y;
        ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,210,63,.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y + 0.5);
        const pts = [];
        for (const s of e.def.script) {
          if (s.op !== 'walk') continue;
          const [vx, vy] = DIR_VEC[s.dir];
          x += vx * s.speed * stepTicksForPath(s);
          y += vy * s.speed * stepTicksForPath(s);
          ctx.lineTo(x + 0.5, y + 0.5);
          pts.push([x, y]);
        }
        ctx.stroke();
        ctx.fillStyle = ctx.strokeStyle;
        for (const [px, py] of pts) ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
      }
      if (this.preview) return;
      // feet marker + box + number
      ctx.fillStyle = sel ? '#ffd23f' : '#fff';
      ctx.fillRect(Math.round(e.def.x) - 1, Math.round(e.def.y) - 1, 3, 3);
      if (sel) {
        ctx.strokeStyle = '#ffd23f';
        ctx.strokeRect(Math.round(e.x) - 8 + 0.5, Math.round(e.y) - 32 + 0.5, 16, 32);
      }
      drawText(ctx, String(i + 1), Math.round(e.def.x) - 2, Math.round(e.def.y) - 40, sel ? '#ffd23f' : '#fff', '#000');
    });
  }

  // ---- editor --------------------------------------------------------------
  editorPan() {
    if ((this.editor !== 'collision' && !this.cellEditor) || this.dialogOpen) return;
    const i = this.input;
    const r = this.room;
    const sp = 4;
    this.cam.x = clamp(this.cam.x + ((i.down(KEYS.right) ? sp : 0) - (i.down(KEYS.left) ? sp : 0)), 0, Math.max(0, r.w - GAME_W));
    this.cam.y = clamp(this.cam.y + ((i.down(KEYS.down) ? sp : 0) - (i.down(KEYS.up) ? sp : 0)), 0, Math.max(0, r.h - GAME_H));
  }

  resetGuards() {
    this.endAlert();
    for (const e of this.room.enemies) e.reset();
  }

  // ART changed (OPTIONS): load the pictures again (assets/old/ when ART is OLD); drawing carries on with the new ones
  async reloadArt() {
    setVersion(this.version);
    await loadMineArt();
    await loadMissileArt();
    await loadWaterArt();
    await loadCameraArt();
    const sprites = await loadSprites(this.paletteData || {});
    this.sprites = sprites;
  }

  toggleEditor(mode) {
    this.exitBino();
    if (LOCKED || this.busy || this.dialogOpen || this.mode !== 'play') return;
    const prev = this.editor;
    const next = prev === mode ? null : mode;
    if (prev === 'guards') this.selectGuard(null);
    if (prev === 'items') this.selectItem(null);
    this.textBox = null;
    this.editor = next;
    if (Boolean(prev) !== Boolean(next)) { // the editors show the guard types as stored; playing uses the difficulty's (config.js guards.swap)
      ENEMY_RT.editing = Boolean(next);
      for (const r of this.rooms.values()) for (const e of r.enemies) e.reset();
    }
    if (next === 'items') this.selectItem(null);
    else if (this.showItemPanel) this.showItemPanel();
    this.preview = false;
    this.input.clear();
    this.hover = null;
    this.hoverPx = null;
    this.mouse = null;
    this.nudge = null;
    this.resetGuards();
    this.room.items = this.itemsFor(this.room, next === 'items'); // the item editor shows everything, even what was picked up
    const names = { collision: 'COLLISION EDITOR', guards: 'GUARD EDITOR', items: 'ITEM EDITOR', water: 'WATER EDITOR', electric: 'ELECTRIC EDITOR' };
    if (next === 'water' || next === 'electric') this.fine = true; // (the water is set per 8x8 cell; G switches to 16x16)
    this.ui.say(next ? `${names[next]} ON${this.versionTag() ? ' - ' + this.versionTag() : ''}` : `${names[prev]} OFF`, 'info', 1200);
    if (!next) this.snapCamera();
  }

  // ---- item editor -----------------------------------------------------
  // arrow keys nudge the selected item 1 pixel (hold to repeat), like the guards
  itemEditorTick() {
    const it = this.selectedItem;
    const i = this.input;
    const keys = [[KEYS.left, -1, 0], [KEYS.right, 1, 0], [KEYS.up, 0, -1], [KEYS.down, 0, 1]];
    if (!it) {
      this.nudge = null;
      return;
    }
    const tapped = keys.find(([k]) => i.pressed(k));
    if (tapped) {
      this.nudge = { k: tapped[0], t: 1 };
      this.moveItem(it, it.x + tapped[1], it.y + tapped[2]);
      return;
    }
    const held = keys.find(([k]) => i.down(k));
    if (!held || !this.nudge || this.nudge.k !== held[0]) {
      this.nudge = null;
      return;
    }
    const t = this.nudge.t++;
    if (t >= 20 && t % 3 === 0) this.moveItem(it, it.x + held[1], it.y + held[2]);
  }

  refreshItems() {
    this.room.items = this.itemsFor(this.room, true);
    this.room.dirtyIt = true;
    if (this.syncItemPanel) this.syncItemPanel();
  }

  moveItem(it, x, y) {
    it.x = clamp(Math.round(x), 0, this.room.w);
    it.y = clamp(Math.round(y), 0, this.room.h);
    this.refreshItems();
  }

  addItem(x, y) {
    const it = { id: this.itemType, x, y };
    if (this.itemFlip && this.itemFlip.h) it.flipH = true;
    if (this.itemFlip && this.itemFlip.v) it.flipV = true;
    this.room.itemDefs.push(it);
    this.refreshItems();
    this.selectItem(it);
  }

  deleteItem(it) {
    const list = this.room.itemDefs;
    const i = list.indexOf(it);
    if (i >= 0) list.splice(i, 1);
    this.selectItem(null);
    this.refreshItems();
  }

  // where the player must touch an item to pick it up: the item's box, 8 px further down
  pickupBox(it) {
    const [l, t, r, b] = this.itemBox(it);
    return [l, t, r, b + PICKUP_EXTRA_DOWN];
  }

  // the picture's box: centred on x, bottom 4 px below y (the same spot the player must touch to pick it up)
  itemBox(it) {
    if (isWindId(it.id)) return windRect(it); // the zone
    if (isLaserId(it.id)) return laserRect(it); // the beam itself (x, y = its top-left corner)
    const img = itemSprite(it.id);
    const w = img ? img.width : 16;
    const h = img ? img.height : 16;
    if (isCentredId(it.id)) return [it.x - w / 2, it.y - h / 2, it.x + w / 2, it.y + h / 2]; // doors and traps are centred on x, y
    return [it.x - w / 2, it.y + 4 - h, it.x + w / 2, it.y + 4];
  }

  itemAt(x, y) {
    let best = null;
    for (const it of this.room.itemDefs) {
      const [l, t, r, b] = this.itemBox(it);
      if (x >= l && x < r && y >= t && y < b && (!best || it.y >= best.y)) best = it;
    }
    return best;
  }

  drawItemEditor() {
    this.drawCollisionOverlay(true);
    // a see-through copy of what a click would place, where it would land
    const gm = this.mouse;
    if (gm && !this.itemAt(gm.x, gm.y)) {
      const img = itemSprite(this.itemType);
      if (img) {
        ctx.globalAlpha = 0.5;
        ctx.drawImage(img, Math.round(gm.x - img.width / 2), isCentredId(this.itemType) ? Math.round(gm.y - img.height / 2) : gm.y + 4 - img.height);
        ctx.globalAlpha = 1;
      }
    }
    this.room.itemDefs.forEach((it, i) => {
      const sel = it === this.selectedItem;
      const [l, t, r, b0] = this.pickupBox(it);
      const b = (PICKUPS[it.id] && (PICKUPS[it.id].decor || PICKUPS[it.id].door || PICKUPS[it.id].trap || PICKUPS[it.id].bridge)) ? b0 - PICKUP_EXTRA_DOWN : b0; // (only what can be picked up has the extra 8 px)
      ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,.35)';
      ctx.strokeRect(Math.round(l) + 0.5, Math.round(t) + 0.5, r - l - 1, b - t - 1);
      ctx.fillStyle = sel ? '#ffd23f' : '#fff';
      ctx.fillRect(Math.round(it.x) - 1, Math.round(it.y) - 1, 3, 3); // the floor spot
      if ((isBridgeId(it.id) || it.id === 'camera') && (it.bx !== undefined || it.by !== undefined)) { // the sway path: a line to the end spot and the bridge's outline there
        const ex = it.bx ?? it.x, ey = it.by ?? it.y;
        ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.moveTo(Math.round(it.x) + 0.5, Math.round(it.y) + 0.5); ctx.lineTo(Math.round(ex) + 0.5, Math.round(ey) + 0.5); ctx.stroke();
        ctx.strokeRect(Math.round(ex - (r - l) / 2) + 0.5, Math.round(ey - (b - t) / 2) + 0.5, r - l - 1, b - t - 1);
      }
      const n = it.count ?? (PICKUPS[it.id] && PICKUPS[it.id].count);
      const label = `${i + 1} ${PICKUPS[it.id] ? PICKUPS[it.id].label : it.id}${n > 1 ? ` X${n}` : ''}`;
      if (sel) drawText(ctx, label, Math.round(l), Math.round(t) - 7, '#ffd23f', '#000');
      else drawText(ctx, String(i + 1), Math.round(l), Math.round(t) - 7, '#fff', '#000');
    });
  }

  // ---- guard editor ----------------------------------------------------
  guardEditorTick() {
    if (this.preview) {
      for (const e of this.room.enemies) e.update(this);
      return;
    }
    // arrow keys nudge the selected guard 1 pixel (hold to repeat)
    const e = this.selected;
    const i = this.input;
    const keys = [[KEYS.left, -1, 0], [KEYS.right, 1, 0], [KEYS.up, 0, -1], [KEYS.down, 0, 1]];
    if (!e) {
      this.nudge = null;
      return;
    }
    const tapped = keys.find(([k]) => i.pressed(k));
    if (tapped) {
      this.nudge = { k: tapped[0], t: 1 };
      this.moveGuard(e, e.def.x + tapped[1], e.def.y + tapped[2]);
      return;
    }
    const held = keys.find(([k]) => i.down(k));
    if (!held || !this.nudge || this.nudge.k !== held[0]) {
      this.nudge = null;
      return;
    }
    const t = this.nudge.t++;
    if (t >= 20 && t % 3 === 0) this.moveGuard(e, e.def.x + held[1], e.def.y + held[2]);
  }

  togglePreview() {
    if (this.editor !== 'guards' || this.busy) return;
    this.preview = !this.preview;
    this.resetGuards();
    this.ui.say(this.preview ? 'PREVIEW - GUARDS RUNNING' : 'PREVIEW STOPPED', 'info', 1000);
  }

  moveGuard(e, x, y) {
    e.def.x = clamp(Math.round(x), 0, this.room.w);
    e.def.y = clamp(Math.round(y), 0, this.room.h);
    e.reset();
    this.room.dirtyEn = true;
    if (this.syncPanel) this.syncPanel();
  }

  addGuard(x, y) {
    const e = new Enemy({ type: 'guard', x, y, facing: 'down', loop: true, script: [] });
    this.room.enemies.push(e);
    this.room.dirtyEn = true;
    this.selectGuard(e);
  }

  deleteGuard(e) {
    const list = this.room.enemies;
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
    this.room.dirtyEn = true;
    this.selectGuard(null);
  }

  // topmost guard whose sprite covers the room pixel (x, y)
  guardAt(x, y) {
    let best = null;
    for (const e of this.room.enemies) {
      if (x >= e.x - 8 && x <= e.x + 8 && y >= e.y - 32 && y <= e.y + 2 && (!best || e.y > best.y)) best = e;
    }
    return best;
  }

  // mouse (client coords) -> room pixel / tile
  pixelAt(e) {
    const rect = canvas.getBoundingClientRect();
    const s = rect.width / canvas.width;
    const gx = (e.clientX - rect.left) / s - SIDE_PAD;
    const gy = (e.clientY - rect.top) / s;
    if (gx < 0 || gy < 0 || gx >= GAME_W || gy >= GAME_H) return null;
    return { x: Math.floor(gx + this.cam.x), y: Math.floor(gy + this.cam.y) };
  }

  tileAt(e) {
    const p = this.pixelAt(e);
    if (!p) return null;
    const z = this.fine && (this.editor === 'collision' || this.cellEditor) ? TILE / 2 : TILE; // 8x8 mode: the 8x8 cell under the mouse
    const tx = Math.floor(p.x / z);
    const ty = Math.floor(p.y / z);
    return this.room.collision.inBounds(Math.floor(tx * z / TILE), Math.floor(ty * z / TILE)) ? { tx, ty } : null;
  }

  // [ ] step through the rooms of the kind you are in; Y changes the kind: normal rooms -> truck rooms -> I (interior) rooms -> normal rooms
  // (each kind remembers the room you were last in)
  async switchEditorRoom(delta, jump = false) {
    if (!this.editor || this.busy || this.dialogOpen) return;
    const cur = this.room.id; // 5 -> 6, t5 -> t6, i5 -> i6
    const kind = typeof cur === 'string' ? cur[0] : 'n';
    this.edLast = this.edLast || {};
    this.edLast[kind] = cur;
    let id;
    if (jump) {
      const next = { n: 't', t: 'i', i: 'n', e: 'n' }[kind];
      id = this.edLast[next] !== undefined ? this.edLast[next] : next === 'n' ? 1 : `${next}1`;
    } else {
      const n = (typeof cur === 'string' ? Number(cur.slice(1)) : cur) + delta;
      if (n < 0) return;
      id = typeof cur === 'string' ? cur[0] + n : n;
    }
    if (isTruckId(id) && Number(String(id).slice(1)) > TRUCK.count) return; // there are 30 truck rooms
    if (isInteriorId(id) && (Number(String(id).slice(1)) > INTERIOR_COUNT || Number(String(id).slice(1)) < 1)) return; // there are 20 I rooms
    if (isElevatorId(id) && Number(String(id).slice(1)) > 4) return; // there are 4 elevator rooms
    this.selectGuard(null);
    this.selectItem(null);
    this.preview = false;
    this.resetGuards();
    const [x, y] = this.startPos(id);
    await this.enterRoom(id, x, y, { silent: true });
    this.room.items = this.itemsFor(this.room, this.editor === 'items');
    this.ui.say(`ROOM ${id}`, 'info', 900);
  }

  // U in an editor: this room gets a version of its own for the difficulty in play (a copy of what it is now; the next
  // save writes room_<id>_<difficulty>.json files). Until then a room is the same on every difficulty.
  makeVersion() {
    if (!this.editor || this.busy || this.dialogOpen || !this.room) return;
    const r = this.room;
    const d = RULES.name;
    const flags = { collision: 'dirtyCol', enemies: 'dirtyEn', items: 'dirtyIt', rooms: 'dirtyRm' };
    if (Object.keys(flags).every((k) => r.vk[k] === d)) return this.ui.say(`ROOM ${r.id} ALREADY HAS A ${d.toUpperCase()} VERSION`, 'info', 1800);
    for (const [k, f] of Object.entries(flags)) if (!r.vk[k]) { r.vk[k] = d; r[f] = true; }
    this.ui.say(`ROOM ${r.id}: NOW THE ${d.toUpperCase()} VERSION - V SAVES IT`.slice(0, 60), 'ok', 3000);
  }

  // what the editors tell you about the room's version ('' = the shared one)
  versionTag() {
    const r = this.room;
    const d = r && r.vk && Object.values(r.vk).find(Boolean);
    return d ? `${String(d).toUpperCase()} VERSION` : '';
  }

  // ---- saving --------------------------------------------------------------
  enemyPayload(r) {
    return {
      enemies: r.enemies.map((e) => ({
        type: e.def.type,
        x: e.def.x,
        y: e.def.y,
        facing: e.def.facing,
        loop: e.def.loop,
        ...(e.def.palette && e.def.palette !== 'default' ? { palette: e.def.palette } : {}),
        ...(e.def.vision && typeof e.def.vision === 'object' ? { vision: e.def.vision } : {}), // (a wider / narrower line of sight, edited in the data file: kept when the editor saves)
        ...(e.def.scripts && Object.keys(e.def.scripts).length ? { scripts: e.def.scripts } : {}), // (a script per difficulty, edited in the data file)
        script: e.def.script,
      })),
    };
  }

  async save() {
    if (LOCKED || this.busy || !this.room) return;
    let rooms = [...this.rooms.values()].filter(isDirty);
    const globals = this.dirtyMusic || this.dirtyContacts || this.dirtyAnims || this.dirtyMap;
    const everything = !rooms.length && !globals; // nothing edited: just (re)write the current room
    if (everything) rooms = [this.room];
    const saved = new Set();
    const kinds = new Set();
    let failure = null;
    if (CALL_LIB.dirty) { // the call library first: rooms refer to its codes
      try {
        const res = await fetch('/api/text/calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(callLibraryData()) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
        CALL_LIB.dirty = false;
        kinds.add('CALLS');
      } catch (err) {
        failure = err.message;
        downloadJson('calls.json', callLibraryData());
        // rooms that point at library calls stay unsaved (and dirty): the file does not have those codes yet
        rooms = rooms.filter((r) => !r.dirtyRm || !Object.keys((r.meta && r.meta.callRefs) || {}).length);
      }
    }
    for (const r of rooms) {
      const jobs = [];
      if (r.dirtyCol || everything) jobs.push(['collision', r.collision.toData(), 'dirtyCol']);
      if (r.dirtyEn || everything) jobs.push(['enemies', this.enemyPayload(r), 'dirtyEn']);
      if (r.dirtyIt || everything) jobs.push(['items', { items: r.itemDefs }, 'dirtyIt']);
      if (r.dirtyRm) jobs.push(['rooms', isTruckId(r.id) ? r.meta : { music: r.meta.music, name: r.meta.name, calls: r.meta.calls, callRefs: r.meta.callRefs, callFrom: r.meta.callFrom, section: r.meta.section, checkpoint: r.meta.checkpoint, autoAlert: r.meta.autoAlert, electric: r.meta.electric, freqSwitch: r.meta.freqSwitch, water: r.meta.water, gas: r.meta.gas, gasSpots: r.meta.gasSpots, backup: r.meta.backup, ...(isInteriorId(r.id) ? { design: r.meta.design } : {}) }, 'dirtyRm']);
      for (const [kind, payload, flag] of jobs) {
        try {
          const vsuf = r.vk && r.vk[kind === 'rooms' ? 'rooms' : kind] ? `_${r.vk[kind]}` : '';
          const res = await fetch(`/api/${kind}/${r.id}${vsuf}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const j = await res.json().catch(() => ({}));
          if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
          r[flag] = false;
          if (vsuf) this.variants.add(`${kind}:${r.id}:${vsuf.slice(1)}`);
          saved.add(r.id);
          kinds.add(kind === 'collision' ? 'COLLISION' : kind === 'enemies' ? 'GUARDS' : kind === 'rooms' ? 'ROOM DATA' : 'ITEMS');
        } catch (err) {
          failure = err.message;
          downloadJson(`${kind}_room_${r.id}.json`, { room: r.id, ...payload });
        }
      }
    }
    for (const [flag, kind, payload, label] of [
      ['dirtyMusic', 'music', this.musicData, 'MUSIC'],
      ['dirtyContacts', 'contacts', { ...this.contacts, later: this.contactsLater }, 'CALL NUMBERS'],
      ['dirtyAnims', 'animations', ANIM, 'ANIMATIONS'],
      ['dirtyMap', 'map', this.mapData, 'MAP'],
    ]) {
      if (!this[flag]) continue;
      try {
        const res = await fetch(`/api/${kind}/all`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
        this[flag] = false;
        kinds.add(label);
      } catch (err) {
        failure = err.message;
        downloadJson(`${kind}_all.json`, payload);
      }
    }
    if (failure) this.ui.say(`SAVE FAILED: ${failure}`.slice(0, 60), 'error', 4000, 'sys');
    else this.ui.say(`${[...kinds].join(' + ')} SAVED${saved.size ? ` - ROOM ${[...saved].join(', ')}` : ''}`.slice(0, 60), 'ok', 2500);
  }
}

installCoop(World, { build: Boolean(BUILD) && !DEMO }); // (the single-file full build has no relay; the demo has its own: src/p2p.js)
installArena(World);

function downloadJson(name, obj) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------------------
// Warp dialog (right-click in the collision editor)
// ---------------------------------------------------------------------------
function setupWarpDialog(world) {
  const box = document.getElementById('warp');
  const form = document.getElementById('warpForm');
  const fRoom = document.getElementById('warpRoom');
  const fX = document.getElementById('warpX');
  const fY = document.getElementById('warpY');
  const fEdge = document.getElementById('warpEdge');
  const note = document.getElementById('warpNote');
  const fNoBino = document.getElementById('warpNoBino');
  const fAlt = document.getElementById('warpAlt');
  const aRoom = document.getElementById('altRoom');
  const aX = document.getElementById('altX');
  const aY = document.getElementById('altY');
  const bAX = document.getElementById('altXNone');
  const bAY = document.getElementById('altYNone');
  const altNone = { x: true, y: false };
  const setAltNone = (axis, on) => {
    altNone[axis] = on;
    const f = axis === 'x' ? aX : aY;
    const bt = axis === 'x' ? bAX : bAY;
    f.disabled = on;
    f.placeholder = on ? 'NONE' : '';
    if (on) f.value = '';
    bt.style.background = on ? '#2f5fd0' : '';
    bt.style.borderColor = on ? '#6d93ff' : '';
  };
  const isTwo = () => ['bl', 'br', 'lr'].includes(fEdge.value);
  const altDefaults = () => { // a fresh second warp: corners drop you at Y 30 keeping X; left-right keeps both
    setAltNone('x', true);
    if (fEdge.value === 'lr') setAltNone('y', true);
    else { setAltNone('y', false); aY.value = 30; }
  };
  const syncAlt = () => {
    fAlt.style.display = isTwo() ? 'block' : 'none';
    document.getElementById('altLegend').textContent = fEdge.value === 'lr' ? 'Right warp (holding right at the right side of the tile)' : 'Bottom warp (holding down at the bottom of the tile)';
    document.getElementById('altNote').textContent = fEdge.value === 'lr' ? 'The fields above are the LEFT warp (holding left at the left side).' : 'The fields above are the ' + (fEdge.value === 'bl' ? 'LEFT' : 'RIGHT') + ' warp (holding that way at that side).';
  };
  fEdge.addEventListener('change', () => { syncAlt(); if (isTwo() && !aRoom.value.trim()) altDefaults(); });
  const bX = document.getElementById('warpXNone');
  const bY = document.getElementById('warpYNone');
  let tile = null;
  const none = { x: false, y: false }; // NONE: keep the player's own X / Y when warping

  // switch a coordinate between a number and NONE
  const setNone = (axis, on) => {
    none[axis] = on;
    const f = axis === 'x' ? fX : fY;
    const b = axis === 'x' ? bX : bY;
    f.disabled = on;
    f.required = !on;
    f.placeholder = on ? 'NONE' : '';
    if (on) f.value = '';
    b.style.background = on ? '#2f5fd0' : '';
    b.style.borderColor = on ? '#6d93ff' : '';
  };

  const close = () => {
    box.style.display = 'none';
    world.dialogOpen = false;
    canvas.focus();
  };

  // t = the tile; px = the mouse pixel in the room when you right-clicked (the default X/Y)
  world.openWarp = (t, px) => {
    tile = t;
    const existing = world.room.collision.warp(t.tx, t.ty);
    const here = world.room.id; // a new warp starts out pointing at the room you are in
    const [sx, sy] = world.startPos(existing ? existing.room : here);
    fRoom.value = existing ? existing.room : here;
    fX.value = existing && existing.x != null ? existing.x : px ? px.x : sx;
    fY.value = existing && existing.y != null ? existing.y : px ? px.y : sy;
    setNone('x', Boolean(existing && existing.x == null));
    setNone('y', Boolean(existing && existing.y == null));
    fEdge.value = existing && existing.edge ? existing.edge : 'any';
    fNoBino.checked = Boolean(existing && existing.nobino);
    aRoom.value = existing && existing.alt ? existing.alt.room : '';
    if (existing && existing.alt) {
      setAltNone('x', existing.alt.x == null);
      if (existing.alt.x != null) aX.value = existing.alt.x;
      setAltNone('y', existing.alt.y == null);
      if (existing.alt.y != null) aY.value = existing.alt.y;
    } else altDefaults();
    syncAlt();
    note.textContent = '';
    note.className = '';
    world.dialogOpen = true;
    world.input.clear();
    box.style.display = 'flex';
    fRoom.focus();
    fRoom.select();
  };

  // The room box takes a number, or a t / i / e in front of one (t5 = truck room, i5 = interior room, e1 = elevator room). No other letters.
  fRoom.addEventListener('input', () => {
    let v = fRoom.value.toLowerCase().replace(/[^tie\d]/g, '');
    const letter = /^[tie]/.test(v) ? v[0] : '';
    v = letter + v.slice(letter ? 1 : 0).replace(/\D/g, '');
    if (v !== fRoom.value) fRoom.value = v;
  });

  // COPY / PASTE: remember everything in the box (room, X, Y, NONE choices, touch edge) and put it back later
  const bCopy = document.getElementById('warpCopy');
  const bPaste = document.getElementById('warpPaste');
  let clip = null;
  try { clip = JSON.parse(localStorage.getItem('stealthgame.warpclip') || 'null'); } catch { clip = null; }
  const syncPaste = () => { bPaste.disabled = !clip; };
  syncPaste();
  bCopy.addEventListener('click', () => {
    clip = { room: fRoom.value, x: none.x ? null : fX.value, y: none.y ? null : fY.value, edge: fEdge.value, nobino: fNoBino.checked, alt: { room: aRoom.value, x: altNone.x ? null : aX.value, y: altNone.y ? null : aY.value } };
    try { localStorage.setItem('stealthgame.warpclip', JSON.stringify(clip)); } catch { /* storage blocked */ }
    syncPaste();
    note.className = 'warn';
    note.textContent = 'Copied.';
  });
  bPaste.addEventListener('click', () => {
    if (!clip) return;
    fRoom.value = clip.room;
    setNone('x', clip.x === null);
    if (clip.x !== null) fX.value = clip.x;
    setNone('y', clip.y === null);
    if (clip.y !== null) fY.value = clip.y;
    fEdge.value = clip.edge;
    fNoBino.checked = Boolean(clip.nobino);
    aRoom.value = clip.alt ? clip.alt.room : '';
    setAltNone('x', !clip.alt || clip.alt.x === null || clip.alt.x === '');
    if (!altNone.x) aX.value = clip.alt.x;
    setAltNone('y', !clip.alt || clip.alt.y === null || clip.alt.y === '');
    if (!altNone.y) aY.value = clip.alt.y;
    syncAlt();
    note.className = 'warn';
    note.textContent = 'Pasted. Press Save warp to keep it.';
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const room = parseRoomId(fRoom.value);
    const x = none.x ? null : Number(fX.value);
    const y = none.y ? null : Number(fY.value);
    if (room === null) {
      note.className = '';
      note.textContent = 'Room: a number, or t / i / e in front of a number (t5 = truck room, i5 = interior room, e1 = elevator room).';
      return;
    }
    if (![...(x === null ? [] : [x]), ...(y === null ? [] : [y])].every((n) => Number.isInteger(n) && n >= 0)) {
      note.className = '';
      note.textContent = 'Use whole numbers, 0 or higher.';
      return;
    }
    const dest = await world.getRoom(room);
    if ((x !== null && x >= dest.w) || (y !== null && y >= dest.h)) {
      note.className = '';
      note.textContent = `Room ${room} is only ${dest.w}x${dest.h}. Pick X/Y inside it.`;
      return;
    }
    const warp = { room, x, y };
    if (fEdge.value !== 'any') warp.edge = fEdge.value;
    if (fNoBino.checked) warp.nobino = true;
    if (isTwo()) {
      if (aRoom.value.trim()) {
        const ar = parseRoomId(aRoom.value);
        const ax = altNone.x ? null : Number(aX.value);
        const ay = altNone.y ? null : Number(aY.value);
        if (ar === null || ![ax, ay].every((n) => n === null || (Number.isInteger(n) && n >= 0))) {
          note.className = '';
          note.textContent = 'Second warp: a room (number, t5, i5) and whole-number X / Y, or NONE.';
          return;
        }
        const ad = await world.getRoom(ar);
        if ((ax !== null && ax >= ad.w) || (ay !== null && ay >= ad.h)) {
          note.className = '';
          note.textContent = `Room ${ar} is only ${ad.w}x${ad.h}. Pick the second warp X/Y inside it.`;
          return;
        }
        warp.alt = { room: ar, x: ax, y: ay };
      }
    }
    world.room.collision.setWarp(tile.tx, tile.ty, warp);
    world.room.dirtyCol = true;
    close();
    const where = `${x === null ? 'NONE' : x},${y === null ? 'NONE' : y}`;
    if (x !== null && y !== null && dest.collision.blocked(...world.player.box(x, y))) {
      world.ui.say(`WARNING: ROOM ${room} (${where}) IS SOLID`, 'error', 3500);
    } else {
      world.ui.say(`WARP SET > ROOM ${room} (${where})`, 'info', 1500);
    }
  });
  document.getElementById('warpClear').addEventListener('click', () => {
    world.room.collision.setWarp(tile.tx, tile.ty, null);
    world.room.dirtyCol = true;
    close();
  });
  // LEFT / RIGHT / TOP / BOTTOM shortcuts for the destination room (256x192: 10, 247, 30, 190)
  const EDGE = { left: 10, rightFromEnd: 9, top: 30, bottomFromEnd: 2 };
  const place = async (fn) => {
    const n = parseRoomId(fRoom.value);
    const dest = n !== null ? await world.getRoom(n) : null;
    fn(dest ? dest.w : GAME_W, dest ? dest.h : GAME_H);
  };
  const putX = (v) => { setNone('x', false); fX.value = v; };
  const putY = (v) => { setNone('y', false); fY.value = v; };
  document.getElementById('warpLeft').addEventListener('click', () => place(() => putX(EDGE.left)));
  document.getElementById('warpRight').addEventListener('click', () => place((w) => putX(w - EDGE.rightFromEnd)));
  document.getElementById('warpTop').addEventListener('click', () => place(() => putY(EDGE.top)));
  document.getElementById('warpBottom').addEventListener('click', () => place((w, h) => putY(h - EDGE.bottomFromEnd)));
  // TRUCK: where the guard walks in from / the truck spot (X 198, Y 108)
  const TRUCK_XY = { x: 198, y: 108 };
  document.getElementById('warpXTruck').addEventListener('click', () => putX(TRUCK_XY.x));
  document.getElementById('warpYTruck').addEventListener('click', () => putY(TRUCK_XY.y));
  const placeAlt = async (fn) => {
    const n = parseRoomId(aRoom.value);
    const dest = n !== null ? await world.getRoom(n) : null;
    fn(dest ? dest.w : GAME_W, dest ? dest.h : GAME_H);
  };
  const putAX = (v) => { setAltNone('x', false); aX.value = v; };
  const putAY = (v) => { setAltNone('y', false); aY.value = v; };
  document.getElementById('altLeft').addEventListener('click', () => placeAlt(() => putAX(EDGE.left)));
  document.getElementById('altRight').addEventListener('click', () => placeAlt((w) => putAX(w - EDGE.rightFromEnd)));
  document.getElementById('altTop').addEventListener('click', () => placeAlt(() => putAY(EDGE.top)));
  document.getElementById('altBottom').addEventListener('click', () => placeAlt((w, h) => putAY(h - EDGE.bottomFromEnd)));
  document.getElementById('altXTruck').addEventListener('click', () => putAX(TRUCK_XY.x));
  document.getElementById('altYTruck').addEventListener('click', () => putAY(TRUCK_XY.y));
  bAX.addEventListener('click', () => setAltNone('x', !altNone.x));
  bAY.addEventListener('click', () => setAltNone('y', !altNone.y));
  bX.addEventListener('click', () => setNone('x', !none.x));
  bY.addEventListener('click', () => setNone('y', !none.y));
  document.getElementById('warpCancel').addEventListener('click', close);
  box.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') close();
  });
  box.addEventListener('mousedown', (ev) => {
    if (ev.target === box) close();
  });
}

// ---------------------------------------------------------------------------
// Guard panel (shown beside the game while a guard is selected)
// ---------------------------------------------------------------------------
function setupGuardPanel(world) {
  const $ = (id) => document.getElementById(id);
  const panel = $('guardPanel');
  const fX = $('gX');
  const fY = $('gY');
  const fType = $('gType');
  const fFace = $('gFace');
  const fLoop = $('gLoop');
  const fPal = $('gPal');
  const fScript = $('gScript');
  const note = $('gNote');
  const info = $('gInfo');

  const say = (msg, ok = false) => {
    note.textContent = msg;
    note.className = ok ? 'ok' : '';
  };
  const showInfo = () => {
    const e = world.selected;
    if (!e) return;
    const sc = scriptInfo(e.def.script);
    const loop = sc.forever ? 'one step never ends' : `one loop = ${sc.random ? 'about ' : ''}${sc.ticks} ticks (${(sc.ticks / TICK_RATE).toFixed(1)}s)`;
    info.textContent = e.def.script.length ? `${e.def.script.length} steps, ${loop}` : 'No script: this guard stands still.';
  };

  world.syncPanel = () => {
    const e = world.selected;
    if (!e) return;
    fX.value = e.def.x;
    fY.value = e.def.y;
  };

  world.selectGuard = (e) => {
    world.selected = e || null;
    world.nudge = null;
    if (!e) {
      panel.hidden = true;
      return;
    }
    const i = world.room.enemies.indexOf(e);
    $('gTitle').textContent = `Guard ${i + 1} - room ${world.room.id}`;
    world.syncPanel();
    fType.innerHTML = '';
    for (const t of Object.keys(ENEMY_TYPES)) fType.add(new Option(t, t));
    fType.value = ENEMY_TYPES[e.def.type] ? e.def.type : 'guard';
    fFace.value = e.def.facing;
    fLoop.checked = e.def.loop;
    fPal.innerHTML = '';
    for (const n of world.sprites.guard.palette.names()) fPal.add(new Option(n, n));
    fPal.value = e.def.palette && world.sprites.guard.palette.palettes[e.def.palette] ? e.def.palette : 'default';
    fScript.value = scriptToText(e.def.script);
    fillSharedSelect($('gShared'));
    say('');
    showInfo();
    panel.hidden = false;
  };

  $('gSharedAdd').addEventListener('click', () => { // adds "text120 @code": the guard says the shared words; the time stays his own
    const code = $('gShared').value;
    if (!code) { say('Pick a shared text first (make one in the text editor, K).'); return; }
    fScript.value = `${fScript.value.replace(/\s+$/, '')}${fScript.value.trim() ? '\n' : ''}text120 @${code}`;
    say('Line added: change the time and put it where you want it, then Apply script.', true);
  });
  const applyScript = () => {
    const e = world.selected;
    if (!e) return;
    const { steps, errors } = parseScript(fScript.value);
    if (errors.length) {
      say(errors.join('\n'));
      return false;
    }
    e.def.script = steps;
    e.reset();
    world.room.dirtyEn = true;
    fScript.value = scriptToText(steps); // tidy up what was typed
    say(steps.length ? `Script applied (${steps.length} steps).` : 'Script cleared.', true);
    showInfo();
    return true;
  };

  const setPos = () => {
    const e = world.selected;
    const x = Number(fX.value);
    const y = Number(fY.value);
    if (e && Number.isFinite(x) && Number.isFinite(y) && fX.value !== '' && fY.value !== '') world.moveGuard(e, x, y);
  };
  fX.addEventListener('input', setPos);
  fY.addEventListener('input', setPos);
  fType.addEventListener('change', () => {
    const e = world.selected;
    if (!e || !ENEMY_TYPES[fType.value]) return;
    e.def.type = fType.value;
    e.type = ENEMY_TYPES[fType.value];
    e.reset();
    world.room.dirtyEn = true;
  });
  fFace.addEventListener('change', () => {
    const e = world.selected;
    if (!e) return;
    e.def.facing = fFace.value;
    e.reset();
    world.room.dirtyEn = true;
  });
  fPal.addEventListener('change', () => {
    const e = world.selected;
    if (!e) return;
    if (fPal.value === 'default') delete e.def.palette;
    else e.def.palette = fPal.value;
    world.room.dirtyEn = true;
  });
  fLoop.addEventListener('change', () => {
    const e = world.selected;
    if (!e) return;
    e.def.loop = fLoop.checked;
    e.reset();
    world.room.dirtyEn = true;
  });
  fScript.addEventListener('change', applyScript); // leaving the box applies it
  $('gApply').addEventListener('click', () => {
    applyScript();
  });
  $('gDelete').addEventListener('click', () => {
    if (world.selected) world.deleteGuard(world.selected);
    canvas.focus();
  });
  $('gClose').addEventListener('click', () => {
    world.selectGuard(null);
    canvas.focus();
  });
  panel.querySelectorAll('.nudge button').forEach((b) =>
    b.addEventListener('click', () => {
      const e = world.selected;
      if (e) world.moveGuard(e, e.def.x + Number(b.dataset.dx), e.def.y + Number(b.dataset.dy));
    })
  );
  panel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      world.selectGuard(null);
      canvas.focus();
    }
  });
}

// ---------------------------------------------------------------------------
// Item panel (shown beside the game in the item editor)
// ---------------------------------------------------------------------------
function setupItemPanel(world) {
  const $ = (id) => document.getElementById(id);
  const panel = $('itemPanel');
  const fType = $('iType');
  const fX = $('iX');
  const fY = $('iY');
  const fCount = $('iCount');
  const fFlipH = $('iFlipH');
  const fFlipV = $('iFlipV');
  world.itemFlip = { h: false, v: false };
  const fText = $('iText');
  const fCard = $('iCard');
  const fLook = $('iLook');
  fLook.innerHTML = DOOR_LOOKS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  const fPal = $('iPal');
  for (const n of Object.keys(PRISONER_PALETTES)) fPal.add(new Option(n, n));
  const fTrapPal = $('iTrapPal');
  const showCard = (id) => { $('iTrapRow').hidden = !isTrapId(id); $('iPalRow').hidden = !isPrisonerId(id); $('iCardRow').hidden = !isDoorId(id); $('iLookRow').hidden = !hasDoorLooks(id); $('iBridgeRow').hidden = !(id && (isBridgeId(id) || id === 'camera' || isWindId(id))); };
  const bFields = { bx: $('iBX'), by: $('iBY'), speed: $('iBSpeed'), wait: $('iBWait'), start: $('iBStart'), stall: $('iBStall'), stallTicks: $('iBStallT'), stallAt: $('iBStallAt'), to: $('iBTo') };
  const fillBridge = (it) => { for (const [k, f] of Object.entries(bFields)) f.value = it && it[k] !== undefined ? it[k] : ''; };
  for (const [k, f] of Object.entries(bFields)) {
    f.addEventListener('input', () => {
      const it = world.selectedItem;
      if (!it) return;
      const n = Number(f.value);
      const ok = f.value !== '' && Number.isFinite(n) && n >= 0 && (k === 'speed' ? n > 0 && n <= 20 : k === 'wait' ? Number.isInteger(n) && n <= 3600 : k === 'start' ? Number.isInteger(n) && n <= 100000 : k === 'stall' ? Number.isInteger(n) && n <= 100 : k === 'stallTicks' || k === 'stallAt' ? Number.isInteger(n) && n <= 3600 : k === 'to' ? Number.isInteger(n) && n <= 4000 : Number.isInteger(n));
      if (f.value === '') delete it[k]; else if (ok) it[k] = k === 'bx' || k === 'by' || k === 'to' ? Math.round(n) : n; else return;
      world.refreshItems();
    });
  }
  for (const [name, ids] of EDITOR_ITEM_GROUPS) {
    const g = document.createElement('optgroup');
    g.label = name;
    for (const id of ids) g.appendChild(new Option(PICKUPS[id].label, id));
    fType.appendChild(g);
  }
  fType.value = world.itemType;

  const show = () => { panel.hidden = world.editor !== 'items'; };
  world.syncItemPanel = () => {
    const it = world.selectedItem;
    if (!it) return;
    fX.value = it.x;
    fY.value = it.y;
  };
  world.selectItem = (it) => {
    world.selectedItem = it || null;
    world.nudge = null;
    show();
    if (!it) {
      $('iTitle').textContent = 'Item editor - click the floor to place';
      fCount.value = '';
      fCount.placeholder = 'default';
      fText.value = '';
      fFlipH.checked = world.itemFlip.h;
      fFlipV.checked = world.itemFlip.v;
      fType.value = world.itemType;
      showCard(null);
      return;
    }
    $('iTitle').textContent = `Item ${world.room.itemDefs.indexOf(it) + 1} - room ${world.room.id}`;
    fType.value = it.id;
    fCount.value = it.count ?? '';
    fCount.placeholder = `default ${PICKUPS[it.id].count ?? 1}`;
    fFlipH.checked = Boolean(it.flipH);
    fFlipV.checked = Boolean(it.flipV);
    fText.value = it.text || '';
    fillSharedSelect($('iShared'));
    fCard.value = it.card ? String(it.card) : '';
    fLook.value = it.look && DOOR_LOOKS.some((l) => l[0] === it.look) ? it.look : 'default';
    fPal.value = it.palette && PRISONER_PALETTES[it.palette] !== undefined ? it.palette : 'default';
    fTrapPal.value = it.trapPal || 'green';
    fillBridge(it);
    showCard(it.id);
    world.syncItemPanel();
  };
  world.showItemPanel = show;

  fTrapPal.addEventListener('change', () => {
    const it = world.selectedItem;
    if (!it || !isTrapId(it.id)) return;
    if (fTrapPal.value === 'green') delete it.trapPal; else it.trapPal = fTrapPal.value;
    world.refreshItems();
  });
  fType.addEventListener('change', () => {
    const it = world.selectedItem;
    if (it) {
      it.id = fType.value;
      delete it.count;
      if (!isDoorId(it.id)) delete it.card;
      if (!hasDoorLooks(it.id)) delete it.look;
      if (!isPrisonerId(it.id)) delete it.palette;
      if (!isTrapId(it.id)) delete it.trapPal;
      if (!isBridgeId(it.id) && it.id !== 'camera' && !isWindId(it.id)) for (const k of ['bx', 'by', 'speed', 'wait', 'start', 'stall', 'stallTicks', 'stallAt', 'to']) delete it[k];
      fillBridge(it);
      showCard(it.id);
      fCount.value = '';
      fCount.placeholder = `default ${PICKUPS[it.id].count ?? 1}`;
      world.refreshItems();
    } else {
      world.itemType = fType.value;
    }
    world.itemType = fType.value; // the next placed item is the same kind
    canvas.focus();
  });
  fPal.addEventListener('change', () => {
    const it = world.selectedItem;
    if (!it) return;
    if (fPal.value === 'default') delete it.palette; else it.palette = fPal.value;
    world.refreshItems();
    canvas.focus();
  });
  fLook.addEventListener('change', () => {
    const it = world.selectedItem;
    if (!it || !hasDoorLooks(it.id)) return;
    if (fLook.value === 'default') delete it.look; else it.look = fLook.value;
    world.refreshItems();
    canvas.focus();
  });
  fCard.addEventListener('change', () => {
    const it = world.selectedItem;
    if (!it) return;
    if (fCard.value) it.card = Number(fCard.value); else delete it.card;
    world.refreshItems();
    canvas.focus();
  });
  $('iSharedAdd').addEventListener('click', () => {
    const code = $('iShared').value;
    if (!world.selectedItem || !code) return;
    fText.value = `${fText.value.replace(/\s+$/, '')}${fText.value.trim() ? '\n' : ''}text120 @${code}`;
    fText.dispatchEvent(new Event('input'));
    canvas.focus();
  });
  fText.addEventListener('input', () => {
    const it = world.selectedItem;
    const note = $('iNote');
    if (!it) return;
    const { steps, errors } = parseScript(fText.value);
    const bad = errors.length ? errors[0] : steps.some((s) => s.op !== 'text' && s.op !== 'bosstext') ? 'only text windows are used here (text120 + 3 rows, or bigtext120 + 5 rows)' : '';
    note.textContent = bad;
    if (bad) return; // keeps the last good text until the new one is fine
    if (fText.value.trim()) it.text = fText.value.replace(/\s+$/, ''); else delete it.text;
    world.refreshItems();
  });
  for (const [f, key, k2] of [[fFlipH, 'flipH', 'h'], [fFlipV, 'flipV', 'v']]) {
    f.addEventListener('change', () => {
      const it = world.selectedItem;
      if (it) { if (f.checked) it[key] = true; else delete it[key]; world.refreshItems(); } else world.itemFlip[k2] = f.checked; // nothing selected: what the next placed item gets
      canvas.focus();
    });
  }
  fCount.addEventListener('input', () => {
    const it = world.selectedItem;
    if (!it) return;
    const n = Number(fCount.value);
    if (fCount.value === '') delete it.count;
    else if (Number.isInteger(n) && n >= 1) it.count = n;
    world.refreshItems();
  });
  const setPos = () => {
    const it = world.selectedItem;
    const x = Number(fX.value);
    const y = Number(fY.value);
    if (it && fX.value !== '' && fY.value !== '' && Number.isFinite(x) && Number.isFinite(y)) world.moveItem(it, x, y);
  };
  fX.addEventListener('input', setPos);
  fY.addEventListener('input', setPos);
  $('iDelete').addEventListener('click', () => {
    if (world.selectedItem) world.deleteItem(world.selectedItem);
    canvas.focus();
  });
  $('iClose').addEventListener('click', () => {
    world.selectItem(null);
    canvas.focus();
  });
  panel.querySelectorAll('.nudge button').forEach((b) =>
    b.addEventListener('click', () => {
      const it = world.selectedItem;
      if (it) world.moveItem(it, it.x + Number(b.dataset.dx), it.y + Number(b.dataset.dy));
    })
  );
  panel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      world.selectItem(null);
      canvas.focus();
    }
  });
}

// ---------------------------------------------------------------------------
// Editor mouse handling
// ---------------------------------------------------------------------------
function setupEditorMouse(world) {
  let painting = null; // value being painted (0/1) while the left button is held
  let lastTile = null;
  let drag = null; // guard editor: { guard, ox, oy }
  let idrag = null; // item editor: { item, ox, oy }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // the warp box opens on mouse-down, so the browser's menu used to land on the box: block it there too
  window.addEventListener('contextmenu', (e) => {
    if (world.editor || world.dialogOpen) e.preventDefault();
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!world.editor || world.dialogOpen || world.busy) return;
    if (world.editor === 'items') {
      const p = world.pixelAt(e);
      if (!p) return;
      const it = world.itemAt(p.x, p.y);
      if (e.button === 0) {
        if (it) {
          world.selectItem(it);
          idrag = { item: it, ox: p.x - it.x, oy: p.y - it.y };
        } else {
          world.addItem(p.x, p.y); // the clicked pixel is the floor spot
        }
      } else if (e.button === 2 && it) {
        world.selectItem(it);
      }
      return;
    }
    if (world.editor === 'guards') {
      const p = world.pixelAt(e);
      if (!p || world.preview) return;
      const g = world.guardAt(p.x, p.y);
      if (e.button === 0) {
        if (g) {
          world.selectGuard(g);
          drag = { guard: g, ox: p.x - g.def.x, oy: p.y - g.def.y };
        } else {
          world.addGuard(p.x, p.y); // the clicked pixel is where its feet stand
        }
      } else if (e.button === 2 && g) {
        world.selectGuard(g);
      }
      return;
    }
    const t = world.tileAt(e);
    if (!t) return;
    if (world.cellEditor) { // left: the brush (the same brush on a cell that already has it hands it back to the picture), right: back to the picture
      const brush = world.editor === 'electric' ? world.electricBrush : world.waterBrush;
      const o = world.room.collision[world.editor === 'electric' ? 'electric' : 'water'][(world.fine ? t.ty : t.ty * 2) * world.room.collision.cols * 2 + (world.fine ? t.tx : t.tx * 2)];
      painting = e.button === 2 ? 0 : o === brush ? 0 : brush;
      world.paintWater(t.tx, t.ty, painting);
      lastTile = t;
      return;
    }
    if (e.button === 0) {
      // paint with the current brush (T cycles solid / see-through); a tile that already has it is cleared
      painting = (world.fine ? world.room.collision.cellType(t.tx, t.ty) : world.room.collision.tileType(t.tx, t.ty)) === world.brush ? 0 : world.brush;
      if (world.fine) world.room.collision.setCell(t.tx, t.ty, painting); else world.room.collision.setSolid(t.tx, t.ty, painting);
      world.room.dirtyCol = true;
      lastTile = t;
    } else if (e.button === 2) {
      world.openWarp(world.fine ? { tx: Math.floor(t.tx / 2), ty: Math.floor(t.ty / 2) } : t, world.pixelAt(e));
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!world.editor || world.dialogOpen || !world.room) return;
    world.mouse = world.pixelAt(e);
    if (world.editor === 'items') {
      const p = world.pixelAt(e);
      if (idrag && p) world.moveItem(idrag.item, p.x - idrag.ox, p.y - idrag.oy);
      return;
    }
    if (world.editor === 'guards') {
      const p = world.pixelAt(e);
      world.hoverPx = p;
      if (drag && p) world.moveGuard(drag.guard, p.x - drag.ox, p.y - drag.oy);
      return;
    }
    const t = world.tileAt(e);
    world.hover = t;
    if (painting !== null && t) {
      // fill every tile between the previous mouse sample and this one
      const col = world.room.collision;
      const from = lastTile || t;
      const n = Math.max(Math.abs(t.tx - from.tx), Math.abs(t.ty - from.ty), 1);
      for (let i = 1; i <= n; i++) {
        const tx = Math.round(from.tx + ((t.tx - from.tx) * i) / n);
        const ty = Math.round(from.ty + ((t.ty - from.ty) * i) / n);
        if (world.cellEditor) { world.paintWater(tx, ty, painting); continue; }
        if (world.fine) {
          if (col.inBounds(tx >> 1, ty >> 1) && col.cellType(tx, ty) !== painting) { col.setCell(tx, ty, painting); world.room.dirtyCol = true; }
        } else if (col.inBounds(tx, ty) && col.tileType(tx, ty) !== painting) {
          col.setSolid(tx, ty, painting);
          world.room.dirtyCol = true;
        }
      }
    }
    lastTile = painting !== null ? t : null;
  });
  window.addEventListener('mouseup', () => {
    painting = null;
    lastTile = null;
    drag = null;
    idrag = null;
  });
}

// Options -> CO-OP: connect to a partner by IP and port (see README, "Co-op groundwork").
function setupCoopDialog(world) {
  const el = document.getElementById('coop');
  if (!el) return;
  const q = (id) => document.getElementById(id);
  const status = q('coopStatus');
  const refresh = () => {
    status.textContent = world.net ? `${world.coopLabel()}${world.net.id ? ` - YOU ARE PLAYER ${world.net.id}` : ''}` : 'NOT CONNECTED';
  };
  q('coopHost').value = localStorage.getItem('stealthgame.coop.host') || '';
  q('coopPort').value = localStorage.getItem('stealthgame.coop.port') || location.port || '8080';
  const close = () => {
    el.hidden = true;
    world.dialogOpen = false;
    canvas.focus();
  };
  q('coopHostBtn').onclick = () => {
    // hosting = connect to the relay of THIS game server (start-host.bat); the other player joins your IP
    world.coopConnect(location.hostname || 'localhost', q('coopPort').value || location.port || '8080');
    refresh();
  };
  q('coopJoinBtn').onclick = () => {
    const host = q('coopHost').value.trim();
    if (!host) { status.textContent = 'TYPE THE HOST IP FIRST'; return; }
    try {
      localStorage.setItem('stealthgame.coop.host', host);
      localStorage.setItem('stealthgame.coop.port', q('coopPort').value);
    } catch { /* storage blocked */ }
    world.coopConnect(host, q('coopPort').value || '8080');
    refresh();
  };
  q('coopOffBtn').onclick = () => { world.coopDisconnect(); if (world.p2pHost) { world.p2pHost.shutdown(); world.p2pHost = null; } refresh(); };
  q('coopModeRtc').onclick = () => world.switchCoopMode('rtc'); // WebRTC: straight between the players (src/p2p.js)
  q('coopCloseBtn').onclick = close;
  setInterval(refresh, 500);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// M: the NSF track list (names, loop start / end) and R: the room editor (music + transceiver call)
// ---------------------------------------------------------------------------
const TRACK_LABEL = (world, n) => {
  const t = (world.musicData.tracks || {})[n];
  return `${String(n).padStart(2, '0')}  ${(t && t.name) || `TRACK ${String(n).padStart(2, '0')}`}${t && t.end > 0 ? '  (loop)' : ''}`;
};

function setupMusicPanel(world) {
  const $ = (id) => document.getElementById(id);
  const box = $('music');
  if (!box) return;
  const list = $('musicList');
  const srcSel = $('musicSource');
  const fName = $('musicName');
  const fStart = $('musicStart');
  const fEnd = $('musicEnd');
  const note = $('musicNote');
  const timeEl = $('musicTime');
  const readOnly = Boolean(BUILD);
  let timer = 0;
  let src = 'nsf'; // which kind of music the list shows: nsf / kss / mp3
  const cur = () => list.value; // the key of the selected row: a track / song number, or an MP3 file name
  const idxOf = (key) => (src === 'mp3' ? world.music.mp3.findIndex((m) => m.name === key) : Number(key) - 1); // 0-based track within its kind
  // the data of one kind: NSF tracks (tracks), KSS songs (kss), MP3 files (mp3)
  const bag = () => (src === 'nsf' ? (world.musicData.tracks = world.musicData.tracks || {}) : (world.musicData[src] = world.musicData[src] || {}));
  const dataOf = (key) => (src === 'nsf' ? (world.musicData.tracks || {})[key] : (world.musicData[src] || {})[key]) || {};
  const labelOf = (key) => {
    const t = dataOf(key);
    const loop = t.end > 0 ? '  (loop)' : '';
    if (src === 'mp3') return `${t.name || key.replace(/\.[^.]*$/, '').replace(/_/g, ' ').slice(0, 48)}${loop}`;
    const n = String(key).padStart(2, '0');
    return `${n}  ${t.name || `${src === 'kss' ? 'SONG' : 'TRACK'} ${n}`}${loop}`;
  };
  const keys = () => (src === 'mp3' ? world.music.mp3.map((m) => m.name) : Array.from({ length: world.music.totalFor(src) }, (_, i) => String(i + 1)));
  const say = (t, ok) => { note.textContent = t; note.className = ok ? 'note ok' : 'note'; };

  const fill = () => {
    const keep = list.value;
    list.textContent = '';
    for (const k of keys()) {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = labelOf(k);
      list.appendChild(o);
    }
    if (keep && [...list.options].some((o) => o.value === keep)) list.value = keep; else if (list.options.length) list.selectedIndex = 0;
  };
  const load = () => {
    const t = list.value ? dataOf(cur()) : {};
    fName.value = t.name || '';
    fStart.value = formatClock(t.start || 0);
    fEnd.value = formatClock(t.end || 0);
    say(list.options.length ? '' : src === 'mp3' ? 'No MP3 files found in assets/music/mp3.' : src === 'kss' ? 'No KSS file loaded (assets/music/msx.kss).' : '');
  };
  // write the fields into the track's data
  const store = () => {
    const key = cur();
    if (!key || readOnly) return;
    const tracks = bag();
    const start = parseClock(fStart.value);
    const end = parseClock(fEnd.value);
    if (start === null || end === null) return say('Write times like 1:30 or 2:30.75 (minutes:seconds).');
    const t = { name: fName.value.trim().slice(0, 32), start, end };
    if (!t.name && !t.start && !t.end) delete tracks[key]; else tracks[key] = t;
    world.dirtyMusic = true;
    if (t.end > 0 && t.end <= t.start) say('The loop end has to come after the loop start.'); else say('Changed. Press Play to hear it, V to save.', true);
    const opt = list.options[list.selectedIndex];
    if (opt) opt.textContent = labelOf(key);
  };
  const setPaused = (v) => {
    world.music.userPaused = v;
    $('musicPause').textContent = v ? 'Resume' : 'Pause';
  };
  const play = () => {
    const key = cur();
    const i = key ? idxOf(key) : -1;
    if (i < 0) return;
    if (world.music.userPaused && world.music.playing && world.music.track === i && world.music.playSrc === src) { setPaused(false); return; } // paused on this track: carry on from that point
    setPaused(false);
    const t = dataOf(key);
    world.musicHold = true;
    world.music.play(i, t.start || 0, t.end > t.start ? t.end : 0, src); // the music player plays exactly the kind that is chosen
  };
  // Loop test: start 3 seconds before the loop end and listen to how it jumps back to the loop start.
  // No loop end set: NSF / KSS look for the song's own loop (the player's memory repeating), MP3 needs one set.
  const loopTest = async () => {
    const key = cur();
    const i = key ? idxOf(key) : -1;
    if (i < 0) return;
    const t = dataOf(key);
    let ls = t.start || 0, le = t.end > t.start ? t.end : 0;
    let found = false;
    if (!le) {
      if (src === 'mp3') return say('Set a loop end first (use = NOW while it plays), then press Loop test.');
      say('Looking for the song\'s own loop...');
      await new Promise((r) => setTimeout(r, 40));
      const f = world.music.findLoop(src, i);
      if (!f) return say('No natural loop found for this one (it may not loop, or it keeps a counter that never repeats). Set a loop start and end by hand.');
      ls = f.start; le = f.end; found = true;
      fStart.value = formatClock(ls);
      fEnd.value = formatClock(le);
      store();
    }
    setPaused(false);
    world.musicHold = true;
    const seek = Math.max(0, le - 3);
    say(`${found ? `Natural loop found: ${formatClock(ls)} to ${formatClock(le)}${readOnly ? '' : ' (filled in; Save music keeps it)'}. ` : ''}Playing from ${formatClock(seek)}: listen for the jump at ${formatClock(le)}.`, true);
    await new Promise((r) => setTimeout(r, 20));
    world.music.play(i, ls, le, src, seek);
  };
  // the death event is music (it replaces the room music), so it is auditioned on the long-music voice
  const audition = (ev, n) => { if (n > 0) { if (ev === 'death') world.music.playAux(n - 1); else world.music.playSfx(n - 1); } };
  // sound effect rows: one select + Test per game event
  const sfxBox = $('musicSfx');
  const fillSfx = () => {
    sfxBox.textContent = '';
    for (const [ev, label] of SFX_EVENTS) {
      const l = document.createElement('label');
      l.append(`${label} `);
      const span = document.createElement('span');
      const sel = document.createElement('select');
      const none = document.createElement('option');
      none.value = '0';
      none.textContent = 'none';
      sel.appendChild(none);
      for (let n = 1; n <= (world.music.total || 0); n++) {
        const o = document.createElement('option');
        o.value = String(n);
        o.textContent = TRACK_LABEL(world, n);
        sel.appendChild(o);
      }
      sel.value = String((world.musicData.sfx || {})[ev] ?? SFX_DEFAULTS[ev] ?? 0);
      sel.disabled = readOnly;
      sel.addEventListener('change', () => {
        const sfx = (world.musicData.sfx = world.musicData.sfx || {});
        if (Number(sel.value) > 0) sfx[ev] = Number(sel.value); else delete sfx[ev];
        world.dirtyMusic = true;
        audition(ev, Number(sel.value));
      });
      const test = document.createElement('button');
      test.type = 'button';
      test.textContent = 'Test';
      test.addEventListener('click', () => { if (Number(sel.value) > 0) audition(ev, Number(sel.value)); else { world.music.stopSfx(); world.music.stopAux(); } });
      span.append(sel, ' ', test);
      l.appendChild(span);
      sfxBox.appendChild(l);
    }
  };
  const tick = () => {
    const t = world.music.playing ? world.music.time : 0;
    timeEl.textContent = `${world.music.playing ? `${world.music.playSrc && world.music.playSrc !== 'game' ? world.music.playSrc.toUpperCase() + ' ' : ''}track ${String(world.music.track + 1).padStart(2, '0')}  ` : 'stopped  '}${formatClock(t)}`;
  };
  const close = () => {
    clearInterval(timer);
    box.style.display = 'none';
    world.dialogOpen = false;
    setPaused(false);
    // the room's own track is already playing (same track number): leave it running instead of starting it over
    const want = world.room && world.room.meta ? world.room.meta.music : null;
    const same = world.mode === 'play' && want > 0 && world.music.playing && world.music.track === want - 1 && world.music.playSrc === 'game';
    if (!same) world.music.stop();
    world.music.stopSfx();
    world.music.stopAux();
    world.musicHold = false;
    world.musicCur = same ? want : -2; // the room's own music comes back (or simply goes on)
    canvas.focus();
  };

  world.openMusic = () => {
    if (world.dialogOpen || world.busy || world.fade > 0) return;
    world.dialogOpen = true;
    world.input.clear();
    world.musicHold = true;
    world.music.unlock();
    fill();
    fillSfx();
    srcSel.value = src;
    if (src === 'nsf' && !list.value && list.options.length) list.selectedIndex = Math.max(0, (world.musicCur > 0 ? world.musicCur : 1) - 1);
    for (const f of [fName, fStart, fEnd, $('musicSetStart'), $('musicSetEnd'), $('musicClear'), $('musicSave')]) f.disabled = readOnly;
    load();
    tick();
    timer = setInterval(tick, 80);
    box.style.display = 'flex';
    list.focus();
  };

  srcSel.addEventListener('change', () => { src = srcSel.value; list.textContent = ''; fill(); load(); });
  $('musicLoopTest').addEventListener('click', loopTest);
  list.addEventListener('change', () => { load(); play(); });
  list.addEventListener('dblclick', play);
  for (const f of [fName, fStart, fEnd]) f.addEventListener('input', store);
  $('musicPlay').addEventListener('click', play);
  $('musicStop').addEventListener('click', () => { world.music.stop(); setPaused(false); });
  $('musicPause').addEventListener('click', () => setPaused(!world.music.userPaused));
  $('musicSetStart').addEventListener('click', () => { fStart.value = formatClock(world.music.time); store(); });
  $('musicSetEnd').addEventListener('click', () => { fEnd.value = formatClock(world.music.time); store(); });
  $('musicClear').addEventListener('click', () => { fStart.value = '0:00'; fEnd.value = '0:00'; store(); });
  $('musicSave').addEventListener('click', () => world.save());
  $('musicClose').addEventListener('click', close);
  $('musicForm').addEventListener('submit', (e) => e.preventDefault());
  box.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.preventDefault(); close(); } });
}

function setupMapPanel(world) {
  const $ = (id) => document.getElementById(id);
  const box = $('mapEd');
  if (!box) return;
  const selSec = $('meSec');
  const nameIn = $('meName');
  const area = $('meRooms');
  const note = $('mapEdNote');
  const say = (t, ok) => { note.textContent = t; note.className = ok ? 'note ok' : 'note'; };
  let cur = 1;
  const text = (rooms) => Object.keys(rooms || {}).sort((a, b) => a - b).map((r) => `${r}: ${rooms[r][0]}, ${rooms[r][1]}`).join('\n');
  // read the box: returns { rooms } or { error }
  const parse = () => {
    const rooms = {};
    const used = new Set();
    for (const [i, raw] of area.value.split('\n').entries()) {
      const line = raw.trim();
      if (!line) continue;
      const m = /^(\d+)\s*[:=]\s*(-?\d+)\s*[, ]\s*(-?\d+)$/.exec(line);
      if (!m) return { error: `Line ${i + 1}: write it like  10: 0, 0` };
      const pos = [Number(m[2]), Number(m[3])];
      if (pos.some((n) => Math.abs(n) > 99)) return { error: `Line ${i + 1}: places go from -99 to 99` };
      if (rooms[m[1]]) return { error: `Line ${i + 1}: room ${m[1]} is listed twice` };
      const key = pos.join(',');
      if (used.has(key)) return { error: `Line ${i + 1}: another room already has the place ${key}` };
      used.add(key);
      rooms[m[1]] = pos;
    }
    return { rooms };
  };
  const show = (sec) => {
    cur = sec;
    selSec.value = String(sec);
    const s = world.mapData.sections[sec] || {};
    nameIn.value = s.name || '';
    area.value = text(s.rooms);
  };
  // store what is in the box for the section on screen; false if it is not valid
  const keep = () => {
    const name = nameIn.value.trim();
    if (name.length > 14 || /[^A-Za-z0-9 .,'!?#*-]/.test(name)) { say("Name: up to 14 letters, numbers, spaces or . , ' ! ? # * -"); return false; }
    const r = parse();
    if (r.error) { say(r.error); return false; }
    if (!name && !Object.keys(r.rooms).length) delete world.mapData.sections[cur];
    else world.mapData.sections[cur] = { name, rooms: r.rooms };
    world.dirtyMap = true;
    return true;
  };
  const close = () => { box.style.display = 'none'; world.dialogOpen = false; canvas.focus(); };

  world.openMapEditor = () => {
    if (world.dialogOpen || world.busy || world.fade > 0 || world.mode !== 'play' || !world.room || world.xcvr.open || world.pmenu || world.saveMenu || world.textBox) return;
    selSec.textContent = '';
    for (let n = 1; n <= 14; n++) selSec.add(new Option(`${n}${world.mapData.sections[n] && world.mapData.sections[n].name ? ' - ' + world.mapData.sections[n].name : ''}`, String(n)));
    const here = world.sectionOf(typeof world.room.id === 'string' ? world.mapRoom : world.room.id);
    show(Number.isInteger(here) && here >= 1 && here <= 9 ? here : 1);
    say('');
    world.dialogOpen = true;
    world.input.clear();
    box.style.display = 'flex';
    nameIn.focus();
  };
  selSec.addEventListener('change', () => {
    const next = Number(selSec.value);
    if (!keep()) { selSec.value = String(cur); return; }
    for (const o of selSec.options) o.text = `${o.value}${world.mapData.sections[o.value] && world.mapData.sections[o.value].name ? ' - ' + world.mapData.sections[o.value].name : ''}`;
    show(next);
    say('');
  });
  $('meFill').addEventListener('click', () => {
    const rooms = {};
    for (const [id, pos] of world.mapPos) if (world.sectionOf(id) === cur) rooms[id] = pos;
    const have = parse();
    area.value = text({ ...(have.rooms || {}), ...rooms });
    say(`Filled with ${Object.keys(rooms).length} explored room(s) of this section.`, true);
  });
  $('mapEdCancel').addEventListener('click', close);
  box.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.preventDefault(); close(); } });
  $('mapEdForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!keep()) return;
    for (const id of [...world.mapPos.keys()]) world.applyLayout(id);
    say('Applied. Press V to write it to the data folder.', true);
  });
}

function setupTextPanel(world) {
  const $ = (id) => document.getElementById(id);
  const box = $('textEd');
  if (!box) return;
  const tOld = $('teOld');
  const tNew = $('teNew');
  const note = $('teNote');
  let all = [];
  let list = [];
  let idx = 0;
  const KINDS = [['', 'all'], ['guard', 'guards'], ['boss', 'boss'], ['transceiver', 'transceiver'], ['truck', 'truck rooms'], ['item', 'items'], ['shared', 'shared texts']];

  const say = (t, ok) => { note.textContent = t; note.className = ok ? 'note ok' : 'note'; };
  const cur = () => list[idx] || null;
  const fit = (el, mode) => { el.style.width = `calc(${mode === 'page' ? 25 : 20}ch + 24px)`; el.style.height = `${(mode === 'page' ? 6 : mode === 'bigwindow' ? 5 : 3) * 20 + 14}px`; };
  const counters = () => {
    const e = cur();
    if (!e) return;
    for (const [el, cnt, err] of [[tOld, 'teOldCnt', 'teOldErr'], [tNew, 'teNewCnt', 'teNewErr']]) {
      const t = el.value.replace(/\r/g, '');
      const bad = t.trim() ? checkText(t, e.mode) : '';
      $(err).textContent = bad ? `ERROR: ${bad}` : '';
      $(cnt).textContent = e.mode === 'page' ? '' : t.split('\n').map((r) => r.length).join(' / ') + ' letters per row (max 20)';
    }
  };
  // texts that could point at a shared text (guard / boss / item windows) with exactly the same wording as e
  const dupsOf = (e) => all.filter((x) => x !== e && x.pointAt && normText(x.get()) === normText(e.get()));
  const shareUi = (e) => {
    const info = $('teShareInfo');
    const row = $('teShareRow');
    const can = Boolean(e.pointAt);
    row.style.display = can ? '' : 'none';
    $('teShItems').style.display = can && e.kind === 'item' ? '' : 'none';
    const sel = $('teShSel');
    fillSharedSelect(sel);
    if (e.kind === 'shared') {
      info.textContent = e.users.length ? `Used by: ${e.users.join(', ')}.\nEditing this changes all of them (each keeps its own display time).` : 'Not used anywhere yet: point guards (X), items (C) or texts here with the Shared text drop-down.';
    } else if (can) {
      const d = dupsOf(e);
      info.textContent = d.length ? `The same wording is also in ${d.length} other place${d.length === 1 ? '' : 's'}: ${d.slice(0, 6).map((x) => x.label.replace(/ \(x .*?\)/, '').replace(/^ROOM /, 'room ')).join('; ')}${d.length > 6 ? '; ...' : ''}.\n"Make shared from this" can turn them into one text.` : '';
    } else info.textContent = '';
  };
  const show = () => {
    const e = cur();
    $('teNo').textContent = list.length ? `${idx + 1} / ${list.length}` : '0 / 0';
    $('tePrev').disabled = idx <= 0;
    $('teNext').disabled = idx >= list.length - 1;
    tOld.disabled = tNew.disabled = !e;
    if (!e) { $('teWhere').textContent = 'No text matches the filter.'; tOld.value = tNew.value = ''; return; }
    $('teWhere').textContent = e.label;
    shareUi(e);
    fit(tOld, e.mode); fit(tNew, e.mode);
    tOld.value = e.get();
    tNew.value = newTextFor(e.get());
    counters();
  };
  const refilter = (keep) => {
    const k = $('teType').value;
    const r = $('teRoom').value;
    const only = $('teMissing').checked;
    const dup = $('teDup').checked;
    list = all.filter((e) => (!k || e.kind === k) && (!r || String(e.room) === r) && (!only || !newTextFor(e.get()).trim()) && (!dup || (e.pointAt && dupsOf(e).length)));
    idx = keep && list.includes(keep) ? list.indexOf(keep) : Math.min(idx, Math.max(0, list.length - 1));
    show();
  };

  // writes the two boxes back; false (with a message) when they do not fit
  const apply = async () => {
    const e = cur();
    if (!e) return true;
    const o = tOld.value.replace(/\r/g, '').replace(/\s+$/g, '');
    const n = tNew.value.replace(/\r/g, '').replace(/\s+$/g, '');
    const eo = checkText(o, e.mode);
    const en = n ? checkText(n, e.mode) : '';
    if (!o.trim()) { say('The old text cannot be empty.'); return false; }
    if (eo || en) { say(`NOT SAVED - ${eo ? `old text: ${eo}` : `new text: ${en}`}`); return false; }
    const was = e.get();
    const changedOld = normText(was) !== normText(o) || was !== o;
    if (changedOld) {
      const shared = all.some((x) => x !== e && normText(x.get()) === normText(was));
      e.set(o);
      moveNewText(was, o, shared);
    }
    setNewText(o, n);
    let ok = true;
    try {
      const res = await fetch('/api/text/new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(textTableData()) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
    } catch (err) { ok = false; say(`NEW TEXT NOT SAVED: ${err.message}`); }
    if (changedOld) { if (e.save) { try { await e.save(); } catch (err) { ok = false; say(`NOT SAVED: ${err.message}`); } } else await world.save(); }
    if (ok) say(changedOld ? 'Saved (old text, rooms and new text).' : 'Saved.', true);
    return ok;
  };

  const go = async (d) => {
    const e = cur();
    if (e && !(await apply())) return;
    idx = Math.max(0, Math.min(list.length - 1, idx + d));
    show();
    say('');
  };

  const close = () => {
    box.style.display = 'none';
    world.dialogOpen = false;
    canvas.focus();
  };

  world.openTextEditor = async () => {
    if (world.dialogOpen || world.busy || world.fade > 0 || world.mode !== 'play' || !world.room || world.xcvr.open || world.pmenu || world.saveMenu || world.textBox) return;
    world.dialogOpen = true;
    world.input.clear();
    let ids = [world.room.id];
    try { ids = (await (await fetch('/api/roomlist')).json()).rooms.map((s) => (/^\d+$/.test(s) ? Number(s) : s)); } catch { /* current room only */ }
    for (const id of ids) { try { await world.getRoom(id); } catch { /* skip a broken room */ } }
    all = collectTexts(world);
    const types = $('teType');
    types.textContent = '';
    for (const [v, t] of KINDS) { const o = document.createElement('option'); o.value = v; o.textContent = t; types.appendChild(o); }
    $('teRoom').value = '';
    fillRoomFilter();
    $('teMissing').checked = false;
    $('teDup').checked = false;
    $('textEdTitle').textContent = `Text editor - ${all.length} texts`;
    list = all;
    idx = Math.max(0, all.findIndex((e) => String(e.room) === String(world.room.id)));
    say('');
    box.style.display = 'flex';
    show();
    tOld.focus();
  };

  for (const id of ['teType', 'teRoom', 'teMissing', 'teDup']) $(id).addEventListener('change', () => refilter(null));

  // ---- shared texts ----
  const fillRoomFilter = () => {
    const rooms = $('teRoom');
    const keep = rooms.value;
    rooms.textContent = '';
    const ro = document.createElement('option'); ro.value = ''; ro.textContent = 'all'; rooms.appendChild(ro);
    for (const id of [...new Set(all.map((e) => String(e.room)))]) { const o = document.createElement('option'); o.value = id; o.textContent = id; rooms.appendChild(o); }
    rooms.value = [...rooms.options].some((o) => o.value === keep) ? keep : '';
  };
  const rebuild = (goto) => { // the list again (after something was made / pointed) and show `goto`
    all = collectTexts(world);
    fillRoomFilter();
    $('textEdTitle').textContent = `Text editor - ${all.length} texts`;
    $('teType').value = ''; $('teRoom').value = ''; $('teMissing').checked = false; $('teDup').checked = false;
    list = all;
    const at = goto ? all.findIndex((x) => goto(x)) : -1;
    idx = at >= 0 ? at : Math.min(idx, Math.max(0, all.length - 1));
    show();
  };
  const saveShared = async () => {
    const res = await fetch('/api/text/shared', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sharedData()) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
    SHARED.dirty = false;
    await world.save(); // the rooms that were changed
  };
  $('teAddShared').addEventListener('click', async () => {
    if (!(await apply())) return;
    const label = (window.prompt('Name of the new shared text (e.g. RATION, PRISONER):', '') || '').trim();
    if (!label) return;
    const code = makeSharedCode(label);
    const first = label.toUpperCase().replace(/[^A-Z0-9 .,!?'-]/g, '').slice(0, 20).trim() || 'NEW TEXT';
    SHARED.texts[code] = { label: label.slice(0, 80), lines: [first, '', ''] };
    try { await saveShared(); say(`Shared text "${label}" made: write its words, then point guards / items at it.`, true); } catch (err) { say(`NOT SAVED: ${err.message}`); }
    rebuild((x) => x.code === code);
  });
  $('teAddCall').addEventListener('click', async () => {
    if (!(await apply())) return;
    const who = (window.prompt('Who tells it? B, S, D or J', 'B') || '').trim().toUpperCase();
    if (!who) return;
    if (!['B', 'S', 'D', 'J'].includes(who)) { say('Who must be B, S, D or J.'); return; }
    const label = (window.prompt('Name of the new library call:', '') || '').trim();
    if (!label) return;
    const code = makeCode(label, who);
    addCall(code, who, ['NEW CALL'], `${who}: ${label}`.slice(0, 80));
    try {
      const res = await fetch('/api/text/calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(callLibraryData()) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
      CALL_LIB.dirty = false;
      say(`Library call "${label}" made (no room uses it yet): write its pages.`, true);
    } catch (err) { say(`NOT SAVED: ${err.message}`); }
    rebuild((x) => x.kind === 'transceiver' && x.label.includes(`[${code}]`));
  });
  const pointed = async (targets, code, msg) => {
    for (const t of targets) t.pointAt(code);
    try { await saveShared(); say(msg, true); } catch (err) { say(`NOT SAVED: ${err.message}`); }
    rebuild((x) => x.code === code);
  };
  $('teShUse').addEventListener('click', async () => {
    const e = cur();
    const code = $('teShSel').value;
    if (!e || !e.pointAt) return;
    if (!code) { say('Pick a shared text first (or use "Make shared from this").'); return; }
    if (!(await apply())) return;
    await pointed([e], code, 'Pointed at the shared text (its display time stays as it was).');
  });
  $('teShMake').addEventListener('click', async () => {
    const e = cur();
    if (!e || !e.pointAt) return;
    if (!(await apply())) return;
    const label = (window.prompt('Name of the shared text:', e.get().split('\n')[0].trim().slice(0, 30)) || '').trim();
    if (!label) return;
    const code = makeSharedCode(label);
    SHARED.texts[code] = { label: label.slice(0, 80), lines: textToRows(e.get()) };
    const others = dupsOf(e);
    const targets = [e];
    if (others.length && window.confirm(`${others.length} other text${others.length === 1 ? ' has' : 's have'} exactly this wording. Point ${others.length === 1 ? 'it' : 'them'} at the shared text too?`)) targets.push(...others);
    await pointed(targets, code, `Shared text "${label}" made; ${targets.length} place${targets.length === 1 ? '' : 's'} point${targets.length === 1 ? 's' : ''} at it.`);
  });
  $('teShItems').addEventListener('click', async () => {
    const e = cur();
    const code = $('teShSel').value;
    if (!e || e.kind !== 'item') return;
    if (!code) { say('Pick a shared text first (or make one from this text).'); return; }
    if (!(await apply())) return;
    const same = [];
    for (const r of world.rooms.values()) for (const it of r.itemDefs || []) if (it.id === e.itemId) same.push({ r, it });
    const label = (PICKUPS[e.itemId] && PICKUPS[e.itemId].label) || e.itemId;
    const has = same.filter((x) => x.it.text && parseScript(x.it.text).steps.some((s) => s.op === 'text' || s.op === 'bosstext'));
    const none = same.filter((x) => !has.includes(x));
    const addToNone = none.length > 0 && window.confirm(`${none.length} ${label} item${none.length === 1 ? ' has' : 's have'} no text at all. Give ${none.length === 1 ? 'it' : 'them'} this text too (shown for the same time as this one)?`);
    for (const { r, it } of has) { // the first window of each points at the shared text (its own display time stays; a second window stays as it is)
      const steps = parseScript(it.text).steps;
      const s = steps.find((x) => (x.op === 'text' || x.op === 'bosstext') && x.lines);
      if (s) { s.ref = code; s.lines = sharedLines(code); it.text = scriptToText(steps); r.dirtyIt = true; }
    }
    if (addToNone) for (const { r, it } of none) { it.text = `text${e.timeText().replace(/^text/, '')} @${code}`; r.dirtyIt = true; }
    if (world.refreshItems) world.refreshItems();
    await pointed([], code, `${has.length + (addToNone ? none.length : 0)} ${label} item${has.length + (addToNone ? none.length : 0) === 1 ? '' : 's'} now show the shared text (each keeps its own display time).`);
  });
  tOld.addEventListener('input', counters);
  tNew.addEventListener('input', counters);
  $('tePrev').addEventListener('click', () => go(-1));
  $('teNext').addEventListener('click', () => go(1));
  $('teClose').addEventListener('click', close);
  box.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.preventDefault(); close(); } });
  $('textEdForm').addEventListener('submit', (e) => { e.preventDefault(); apply(); });
}

function setupRoomPanel(world) {
  const $ = (id) => document.getElementById(id);
  const box = $('roomEd');
  if (!box) return;
  const selMusic = $('reMusic');
  const whoRow = $('reWho');
  const pagesBox = $('rePages');
  const area = $('reText');
  const rows = $('reRows');
  const note = $('roomEdNote');
  const numsBox = $('reNums');
  let draft = null; // { music, name, calls: {B:[pages]..}, callFrom, who (tab), contacts }
  let page = 0;
  let numInputs = {};

  const say = (t, ok) => { note.textContent = t; note.className = ok ? 'note ok' : 'note'; };

  const rowsFor = (text) => wrapCall(text).length;
  const showRows = () => {
    const n = rowsFor(area.value);
    rows.textContent = `${n} / ${CALL_ROWS} rows (${CALL_COLS} letters wide)`;
    rows.className = n > CALL_ROWS ? 'note' : 'note ok';
  };

  const drawWho = () => {
    whoRow.textContent = '';
    for (const k of CALLERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = CALLER_NAMES[k] + (draft.calls[k] ? (draft.callFrom === k ? ' (CALL)' : ' *') : '');
      if (draft.who === k) b.className = 'on';
      b.addEventListener('click', () => { keepPage(); draft.who = k; page = 0; drawWho(); drawPages(); });
      whoRow.appendChild(b);
    }
  };

  // the library row: which library call the selected caller tells here (or his own text written for this room only)
  const libOptions = (who) => {
    const own = Object.entries(draft.newCalls).filter(([, c]) => c.who === who).map(([code, c]) => [code, c.label]);
    return [...libraryCodes(who).filter((c) => !draft.newCalls[c]).map((c) => [c, libraryCall(c).label]), ...own].sort((a, b) => a[1].localeCompare(b[1]));
  };
  const drawLib = () => {
    const sel = $('reLibSel');
    sel.textContent = '';
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
    add('', '(written in this room only)');
    for (const [code, label] of libOptions(draft.who)) add(code, label);
    sel.value = draft.refs[draft.who] || '';
    const code = draft.refs[draft.who];
    const metas = [...world.rooms.values()].filter((r) => r !== world.room).map((r) => r.meta);
    const n = code ? roomsUsing(code, metas) : 0;
    $('reLibNote').textContent = code ? (n ? `Also used in ${n} other room${n === 1 ? '' : 's'}: editing the text changes it there too.` : 'Used only here so far.') : 'Not in the library: the text is saved with this room.';
  };

  const keepPage = () => { const c = draft && draft.calls[draft.who]; if (c && !pagesBox.hidden) c[page] = area.value; };

  const drawPages = () => {
    drawLib();
    const c = draft.calls[draft.who];
    pagesBox.hidden = !c;
    $('reNoCall').hidden = Boolean(c);
    $('reNoCallText').textContent = `${draft.who} has no call in this room.`;
    if (!c) return;
    page = Math.min(page, c.length - 1);
    area.value = c[page];
    $('reIncoming').checked = draft.callFrom === draft.who;
    $('rePageNo').textContent = `${draft.who}  -  page ${page + 1} / ${c.length}`;
    $('rePrev').disabled = page === 0;
    $('reNext').disabled = page >= c.length - 1;
    $('reDel').disabled = c.length <= 1;
    showRows();
    area.focus();
  };

  const drawNums = () => {
    numsBox.textContent = '';
    numInputs = {};
    for (const k of CALLERS) {
      const l = document.createElement('label');
      l.append(`${CALLER_NAMES[k]} `);
      const i = document.createElement('input');
      i.type = 'number'; i.min = 0; i.max = 99; i.step = 1;
      i.value = draft.contacts[k];
      i.addEventListener('input', () => { draft.contacts[k] = Math.round(Number(i.value)); });
      l.appendChild(i);
      if (k !== 'J') { // B, S and D change to a later number after the frequency event
        l.append(' later ');
        const j = document.createElement('input');
        j.type = 'number'; j.min = 0; j.max = 99; j.step = 1;
        j.value = draft.later[k];
        j.addEventListener('input', () => { draft.later[k] = Math.round(Number(j.value)); });
        l.appendChild(j);
      }
      numsBox.appendChild(l);
      numInputs[k] = i;
    }
  };

  const fillMusic = () => {
    selMusic.textContent = '';
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; selMusic.appendChild(o); };
    add('keep', '(keep what is playing)');
    add('0', '(silence)');
    for (let n = 1; n <= (world.music.total || 0); n++) add(String(n), TRACK_LABEL(world, n));
    selMusic.value = draft.music === null ? 'keep' : String(draft.music);
  };

  const close = () => {
    box.style.display = 'none';
    world.dialogOpen = false;
    world.music.stop();
    world.musicHold = false;
    world.musicCur = -2;
    canvas.focus();
  };

  world.openRoomEditor = () => {
    if (world.dialogOpen || world.busy || world.fade > 0 || world.mode !== 'play' || !world.room || world.xcvr.open || world.pmenu || world.saveMenu || world.textBox) return;
    const m = world.room.meta;
    const eff = effectiveCalls(m); // what is told here: library calls and the room's own
    draft = { music: m.music, name: m.name || '', calls: Object.fromEntries(Object.entries(eff).map(([k, v]) => [k, v.slice()])), refs: Object.fromEntries(CALLERS.map((k) => [k, (m.callRefs && m.callRefs[k] && libraryCall(m.callRefs[k])) ? m.callRefs[k] : null])), newCalls: {}, callFrom: m.callFrom || null, who: m.callFrom || CALLERS.find((k) => eff[k]) || 'B', contacts: { ...world.contacts }, later: { ...world.contactsLater } };
    $('reName').value = draft.name;
    $('reSection').value = m.section;
    $('reCheckpoint').checked = Boolean(m.checkpoint);
    $('reAutoAlert').checked = Boolean(m.autoAlert);
    $('reGas').checked = Boolean(m.gas);
    for (const k of ['B', 'S', 'D']) $(`reFreq${k}`).checked = Boolean(m.freqSwitch && m.freqSwitch.includes(k));
    $('reElectric').checked = Boolean(m.electric);
    $('reWater').checked = Boolean(m.water);
    $('reBackup').checked = backupOn(world.room);
    const tr = isTruckId(world.room.id);
    $('reTruck').hidden = !tr;
    $('reInterior').hidden = !isInteriorId(world.room.id);
    if (isInteriorId(world.room.id)) $('reDesign').value = m.design;
    if (tr) {
      const t = normTruck(m.truck);
      $('reMoveOn').checked = t.move.on; $('reMoveTicks').value = t.move.ticks;
      $('reCapOn').checked = t.capture.on; $('reCapTicks').value = t.capture.ticks;
      $('reCapRoom').value = t.capture.room === null ? '' : t.capture.room; $('reCapX').value = t.capture.x; $('reCapY').value = t.capture.y;
    }
    page = 0;
    world.dialogOpen = true;
    world.input.clear();
    world.music.unlock();
    $('roomEdTitle').textContent = `Room ${world.room.id}${m.name ? ` - ${m.name}` : ''}`;
    fillMusic();
    drawWho();
    drawPages();
    drawNums();
    say('');
    box.style.display = 'flex';
    selMusic.focus();
  };

  selMusic.addEventListener('change', () => { draft.music = selMusic.value === 'keep' ? null : Number(selMusic.value); });
  $('reMusicTest').addEventListener('click', () => {
    const n = selMusic.value === 'keep' ? 0 : Number(selMusic.value);
    world.musicHold = true;
    if (n > 0) {
      const t = (world.musicData.tracks || {})[n] || {};
      world.music.play(n - 1, t.start || 0, t.end > t.start ? t.end : 0, 'nsf');
    } else world.music.stop();
  });
  area.addEventListener('input', showRows);
  $('rePrev').addEventListener('click', () => { keepPage(); page--; drawPages(); });
  $('reNext').addEventListener('click', () => { keepPage(); page++; drawPages(); });
  $('reAdd').addEventListener('click', () => { keepPage(); draft.calls[draft.who].splice(page + 1, 0, ''); page++; drawPages(); });
  $('reDel').addEventListener('click', () => { draft.calls[draft.who].splice(page, 1); page = Math.max(0, page - 1); drawPages(); });
  $('reAddCall').addEventListener('click', () => { draft.calls[draft.who] = ['']; page = 0; drawWho(); drawPages(); });
  $('reLibSel').addEventListener('change', () => {
    keepPage();
    const code = $('reLibSel').value;
    if (code) { // use a library call (its text replaces what was written here)
      const lib = draft.newCalls[code] || libraryCall(code);
      draft.refs[draft.who] = code;
      draft.calls[draft.who] = lib.pages.slice();
    } else draft.refs[draft.who] = null; // keep the text as this room's own copy
    page = 0; drawWho(); drawPages();
  });
  $('reLibAll').addEventListener('click', async () => { // one-time: every room's own calls join the library and all those rooms are saved in the new format
    if (!window.confirm('Convert the calls of ALL rooms to library calls and save them now?')) return;
    say('Loading all rooms...');
    let ids = [world.room.id];
    try { ids = (await (await fetch('/api/roomlist')).json()).rooms.map((s) => (/^\d+$/.test(s) ? Number(s) : s)); } catch { /* current room only */ }
    let n = 0;
    for (const id of ids) {
      try {
        const r = await world.getRoom(id); // loading moves the room's own calls into the library
        if (r.meta.callRefs && Object.keys(r.meta.callRefs).length) { r.dirtyRm = true; n++; }
      } catch { /* skip a broken room */ }
    }
    if (world.room.meta.callRefs && Object.keys(world.room.meta.callRefs).length) world.room.dirtyRm = true;
    CALL_LIB.dirty = true;
    await world.save();
    say(`Converted ${n} room${n === 1 ? '' : 's'} with calls; library has ${libraryCodes().length} calls.`);
  });
  $('reLibNew').addEventListener('click', () => {
    keepPage();
    const pages = draft.calls[draft.who];
    if (!pages || !pages.some((p) => p.trim())) { say('Write the call first, then save it to the library.'); return; }
    const label = (window.prompt('Name of this library call:', autoLabel(draft.who, pages).replace(/^[A-Z]: /, '')) || '').trim();
    if (!label) return;
    const taken = { ...CALL_LIB.calls, ...draft.newCalls };
    const code = makeCode(label, draft.who, taken);
    draft.newCalls[code] = { who: draft.who, label: label.slice(0, 80), pages: pages.slice() };
    draft.refs[draft.who] = code;
    drawPages();
    say(`Saved to the library as ${code}: other rooms can use it now.`, true);
  });
  $('reRemoveCall').addEventListener('click', () => { draft.refs[draft.who] = null; delete draft.calls[draft.who]; if (draft.callFrom === draft.who) draft.callFrom = null; page = 0; drawWho(); drawPages(); });
  $('reIncoming').addEventListener('change', () => { draft.callFrom = $('reIncoming').checked ? draft.who : (draft.callFrom === draft.who ? null : draft.callFrom); drawWho(); });
  $('roomEdCancel').addEventListener('click', close);
  box.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.preventDefault(); close(); } });
  $('roomEdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    keepPage();
    // checks
    for (const k of CALLERS) {
      const c = draft.calls[k];
      if (!c) continue;
      draft.calls[k] = c.map((p) => p.replace(/\s+$/g, ''));
      while (draft.calls[k].length > 1 && !draft.calls[k][draft.calls[k].length - 1]) draft.calls[k].pop();
      const bad = draft.calls[k].findIndex((p) => rowsFor(p) > CALL_ROWS);
      if (bad >= 0) { say(`${k}: page ${bad + 1} has more than ${CALL_ROWS} rows.`); draft.who = k; page = bad; drawWho(); drawPages(); return; }
      if (draft.calls[k].every((p) => !p.trim())) { say(`${k}'s call has no text yet (or remove it).`); draft.who = k; page = 0; drawWho(); drawPages(); return; }
    }
    draft.name = $('reName').value.trim().slice(0, 24);
    const nums = [...CALLERS.map((k) => draft.contacts[k]), ...Object.keys(draft.later).map((k) => draft.later[k])];
    if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 99)) { say('Each transceiver number is 0 to 99.'); return; }
    if (new Set(nums).size !== nums.length) { say('Every number (first and later) must be different.'); return; }
    let truck = null;
    if (isTruckId(world.room.id)) {
      const dest = $('reCapRoom').value.trim() ? parseRoomId($('reCapRoom').value) : null;
      if ($('reCapRoom').value.trim() && dest === null) { say('Warp room: a number, or t / i in front of a number.'); return; }
      const cx = Number($('reCapX').value);
      const cy = Number($('reCapY').value);
      if (![cx, cy, Number($('reMoveTicks').value), Number($('reCapTicks').value)].every(Number.isInteger) || cx < 0 || cy < 0) { say('Times, X and Y must be whole numbers.'); return; }
      if ($('reCapOn').checked && dest === null) { say('The capture event needs a room to warp to.'); return; }
      truck = normTruck({
        move: { on: $('reMoveOn').checked, ticks: Number($('reMoveTicks').value) },
        capture: { on: $('reCapOn').checked, ticks: Number($('reCapTicks').value), room: dest, x: cx, y: cy },
      });
    }
    let design = null;
    if (isInteriorId(world.room.id)) {
      design = Number($('reDesign').value);
      if (!Number.isInteger(design) || design < 1 || design > INTERIOR_DESIGNS) { say(`Interior design: a whole number from 1 to ${INTERIOR_DESIGNS}.`); return; }
    }
    const sec = Number($('reSection').value);
    if (!Number.isInteger(sec) || sec < 1 || sec > 14) { say('Section: a whole number from 1 to 14.'); return; }
    const m = world.room.meta;
    const oldCall = JSON.stringify([effectiveCalls(m), m.callFrom]);
    if (truck) m.truck = truck;
    if (design !== null && design !== m.design) { // another interior picture
      m.design = design;
      const img = await world.sharedPicture(world.room.id, design); // (the same picture the room gets when you walk in: ROOMS NEW gives the new look, ROOMS OLD the old one)
      if (img && !(await loadImage(`assets/maps/room_${world.room.id}.png`))) { world.room.bg = img; world.room.bgOrig = null; world.room.snowBright = null; }
    }
    if (m.section !== sec) { // moved to another section: it gets a place on that section's map
      m.section = sec;
      const rid = world.room.id;
      world.roomSection.set(rid, sec);
      if (world.mapPos.has(rid)) {
        world.mapPos.delete(rid);
        for (const k of [...world.mapLinks]) if (k.split('-').map(Number).includes(rid)) world.mapLinks.delete(k);
        if (typeof rid === 'number') world.mapVisit(null, world.room, null);
      }
    }
    m.music = draft.music;
    keepPage();
    const ownCalls = {};
    const refs = {};
    for (const k of CALLERS) {
      const pages = draft.calls[k];
      if (!pages) continue;
      const code = draft.refs[k];
      if (code) {
        if (draft.newCalls[code]) addCall(code, k, pages, draft.newCalls[code].label);
        else if (JSON.stringify(libraryCall(code).pages) !== JSON.stringify(pages)) setCallPages(code, pages); // edited: changes it in every room that uses it
        refs[k] = code;
      } else ownCalls[k] = pages;
    }
    m.calls = ownCalls;
    m.callRefs = refs;
    m.callFrom = draft.callFrom;
    m.name = draft.name;
    m.checkpoint = $('reCheckpoint').checked;
    m.autoAlert = $('reAutoAlert').checked;
    m.gas = $('reGas').checked;
    m.freqSwitch = ['B', 'S', 'D'].filter((k) => $(`reFreq${k}`).checked);
    m.electric = $('reElectric').checked;
    delete world.room.electricData; // (the electric tiles are worked out again)
    m.water = $('reWater').checked;
    delete world.room.waterData; // (the water tiles are worked out again)
    delete world.room.waterFix;
    delete world.room.gasSpots; // (the clouds are worked out again)
    m.backup = $('reBackup').checked;
    world.room.dirtyRm = true;
    if (JSON.stringify([effectiveCalls(m), m.callFrom]) !== oldCall) world.resetCall(); // edited call: it rings again
    if (CALLERS.some((k) => world.contacts[k] !== draft.contacts[k]) || Object.keys(draft.later).some((k) => world.contactsLater[k] !== draft.later[k])) { world.contacts = { ...draft.contacts }; world.contactsLater = { ...draft.later }; world.dirtyContacts = true; }
    close();
    world.ui.say('ROOM DATA CHANGED', 'info', 1200);
    world.save(); // written to data/rooms/ right away (V is no longer needed for room data)
  });
}

// The first key press / click can come while the game is still loading. The browser only lets sound start from such a gesture, so it is caught
// here, before anything loads, and the audio is unlocked as soon as the world exists (it used to be hooked up near the end of boot: a cursor
// move right at the start was silent).
let bootWorld = null, bootGesture = false;
for (const ev of ['pointerdown', 'mousedown', 'keydown', 'touchstart']) window.addEventListener(ev, () => { if (bootWorld) bootWorld.music.unlock(); else bootGesture = true; });

function drawBootScreen(text) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  try { drawTextCentered(ctx, text, canvas.width / 2, canvas.height / 2 - 4, '#9aa7c0'); } catch { /* font not ready: a black screen */ }
}

async function main() {
  const showFirstRun = firstRunNeeded(); // (before anything can save a setting: src/firstrun.js)
  canvas.focus();
  drawBootScreen('LOADING...');
  if (DEMO && !BUILD) { // the GitHub copy comes without its pictures and sounds: say where they go instead of failing on the first missing one
    let ok = false;
    try { ok = (await fetch('assets/ui/font_sheet.png', { method: 'HEAD' })).ok; } catch { /* no server / no file */ }
    if (!ok) {
      drawBootScreen('ASSETS NOT FOUND');
      try { ['PICK THE ASSETS ZIP WITH THE BUTTON', 'BELOW, OR PUT THE ASSETS FOLDER NEXT', 'TO INDEX.HTML AND RELOAD (SEE THE README).'].forEach((t, i) => drawTextCentered(ctx, t, canvas.width / 2, canvas.height / 2 + 12 + i * 11, '#7f8aa3')); } catch { /* no font */ }
      return;
    }
  }
  const paletteData = {};
  for (const key of Object.keys(CHARACTERS)) paletteData[key] = await fetchJson(`data/palettes/${key}.json`);
  setVersion(loadVersion()); // before the pictures load: ART OLD reads assets/old/
  loadDifficultyData(await fetchJson('data/difficulty/all.json'));
  setTextTable(await fetchJson('data/text/new.json'));
  setTruckText(await fetchJson('data/text/truck.json'));
  setCallLibrary(await fetchJson('data/text/calls.json'));
  setSharedTexts(await fetchJson('data/text/shared.json'));
  await loadMineArt();
  await loadMissileArt();
  await loadWaterArt();
  await loadCameraArt();
  const sprites = await loadSprites(paletteData);
  const world = new World(sprites);
  world.paletteData = paletteData;
  bootWorld = world;
  if (bootGesture) world.music.unlock(); // a key was already pressed while loading
  // rooms with a version of their own per difficulty
  const vfiles = [];
  if (BUILD) {
    for (const k of Object.keys(BUILD.data)) { const m = /^data\/(collision|enemies|items|rooms)\/(room_[tie]?\d+_(?:easy|normal|hard|extreme))\.json$/.exec(k); if (m) vfiles.push(`${m[1]}/${m[2]}.json`); }
    for (const k of Object.keys(BUILD.assets)) { const m = /^assets\/maps\/(room_[tie]?\d+_(?:easy|normal|hard|extreme))\.png$/.exec(k); if (m) vfiles.push(`maps/${m[1]}.png`); }
  } else if (DEMO) { // the demo on a plain web server (GitHub): the file lists come from data/files.json (made by tools/build-github.mjs)
    const fl = await fetchJson('data/files.json');
    if (fl && Array.isArray(fl.variants)) vfiles.push(...fl.variants);
  } else {
    const vj = await fetchJson('/api/variants');
    if (vj && Array.isArray(vj.files)) vfiles.push(...vj.files);
  }
  for (const f of vfiles) { const m = /^(collision|enemies|items|rooms|maps)\/room_([tie]?\d+)_(easy|normal|hard|extreme)\.(?:json|png)$/.exec(f); if (m) world.variants.add(`${m[1] === 'maps' ? 'map' : m[1]}:${m[2].replace(/^(\d+)$/, (x) => Number(x))}:${m[3]}`); }
  if (!DEMO) window.game = world; // handy for poking around in the browser console (not in the demo)
  setAudioWorld(world);

  // music: the NSF, the track names / loop points and the transceiver numbers
  try {
    let bytes;
    if (BUILD) {
      const uri = BUILD.assets['assets/music/sneak.nsf'];
      const bin = uri ? atob(uri.slice(uri.indexOf(',') + 1)) : '';
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } else {
      const res = await fetch('assets/music/sneak.nsf', { cache: 'no-store' });
      bytes = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    }
    if (bytes && bytes.length > 128) world.music.load(bytes);
  } catch { /* no music file: the game stays quiet */ }
  // the optional KSS (MSX music) file: assets/music/msx.kss, with data/music/kss.json for the song list / loops
  try {
    let kb = null;
    if (BUILD) {
      const uri = BUILD.assets['assets/music/msx.kss'];
      if (uri) kb = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    } else {
      const res = await fetch('assets/music/msx.kss', { cache: 'no-store' });
      if (res.ok) kb = new Uint8Array(await res.arrayBuffer());
    }
    if (kb && kb.length > 16 && kb[0] === 0x4b && kb[1] === 0x53) {
      const kd = await fetchJson('data/music/kss.json');
      world.music.loadKss(kb, { ...(kd || {}), tracks: { ...KSS_TRACKS, ...((kd && kd.tracks) || {}) } }, { gain: kd && kd.gain, hz: kd && kd.hz }); // (the built-in song list, config.js KSS_TRACKS, plus whatever data/music/kss.json adds)
      world.music.setSource(loadMusicSource());
    }
  } catch { /* no KSS file: the MUSIC option never shows */ }
  world.music.getMusicData = () => world.musicData;
  // the MP3 files (assets/music/mp3/*.mp3): only for the music player for now. Decoded in the background.
  (async () => {
    try {
      let files = [];
      if (BUILD) files = Object.keys(BUILD.assets).filter((k) => /^assets\/music\/mp3\/[^/]+\.mp3$/i.test(k)).map((k) => k.slice('assets/music/mp3/'.length)).sort();
      else if (DEMO) { const j = await fetchJson('data/files.json'); files = (j && j.mp3) || []; }
      else { const j = await fetchJson('/api/mp3list'); files = (j && j.files) || []; }
      for (const name of files) {
        let bytes;
        if (BUILD) { const uri = BUILD.assets[`assets/music/mp3/${name}`]; bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0)); }
        else { const res = await fetch(`assets/music/mp3/${encodeURIComponent(name)}`, { cache: 'no-store' }); if (!res.ok) continue; bytes = new Uint8Array(await res.arrayBuffer()); }
        try { world.music.mp3.push({ name, clip: await decodeAudio(bytes) }); } catch { /* not a file this browser can decode */ }
      }
    } catch { /* no MP3 files */ }
  })();
  if (new URLSearchParams(location.search).get('versus')) VERSUS.enabled = true; // ?versus=1 (testing the unfinished versus menus)
  { const q = new URLSearchParams(location.search).get('unlock'); if (q) for (const n of q.split(',')) world.unlock(n); } // ?unlock=kss (testing)
  world.musicData = (await fetchJson('data/music/all.json')) || { tracks: {} };
  if (!world.musicData.tracks) world.musicData.tracks = {};
  loadAnimData(await fetchJson('data/animations/all.json'));
  const md = await fetchJson('data/map/all.json');
  if (md && md.sections && typeof md.sections === 'object') world.mapData = { sections: md.sections };
  const cd = await fetchJson('data/contacts/all.json');
  // (an old file without "later" is from before the new numbers: it is ignored, the defaults are B .85/.13, S .79/.16, D .33/.91, J .48)
  if (cd && cd.later && typeof cd.later === 'object') {
    for (const k of CALLERS) if (Number.isInteger(cd[k])) world.contacts[k] = cd[k];
    for (const k of Object.keys(DEFAULT_LATER)) if (Number.isInteger(cd.later[k])) world.contactsLater[k] = cd.later[k];
  }
  // browsers only let sound start after a click or key press

  // right click = back out: one screen back in the menus (not on the title screen itself), and in a game it closes the W menu, the save menu, the transceiver or the arena pause
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 2 || world.editor || world.dialogOpen) return;
    if (world.mode === 'title') world.input.edge.add('PadBack'); // (the menus read it like the controller's back button)
    else if (world.mode === 'arena') { if (world.arena && world.arena.pause) world.input.edge.add('PadBack'); }
    else if (world.saveMenu || world.pmenu) world.input.edge.add('PadBack');
    else if (world.xcvr.open) world.toggleTransceiver();
  });

  // clicks on the side boxes (weapon, debug buttons)
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || world.editor || world.dialogOpen || world.xcvr.open || world.fade > 0 || world.paused || world.mode === 'arena') return;
    const rect = canvas.getBoundingClientRect();
    const s = rect.width / canvas.width;
    if (world.mode !== 'play') {
      menuPointer(world, (e.clientX - rect.left) / s, (e.clientY - rect.top) / s, true);
      return;
    }
    if (world.saveMenu) {
      saveMenuPointer(world, (e.clientX - rect.left) / s, (e.clientY - rect.top) / s, true);
      return;
    }
    if (world.pmenu) {
      pauseMenuPointer(world, (e.clientX - rect.left) / s, (e.clientY - rect.top) / s, true);
      return;
    }
    const cx = (e.clientX - rect.left) / s;
    const cy = (e.clientY - rect.top) / s;
    if (!LOCKED && world.room && !world.bino && cx >= SIDE_PAD && cx < SIDE_PAD + GAME_W && cy >= 0 && cy < GAME_H) {
      // debug version: click the player to pick him up, click again to drop him
      const gx = cx - SIDE_PAD + world.cam.x;
      const gy = cy + world.cam.y;
      const p = world.player;
      if (world.carry) { world.carry = false; e.preventDefault(); return; }
      if (!p.dead && Math.abs(gx - p.x) <= 10 && gy >= p.y - 26 && gy <= p.y + 4) { world.carry = true; world.carryScr = { x: cx, y: cy }; e.preventDefault(); return; }
    }
    if (handlePanelClick(world, cx, cy)) e.preventDefault();
  });
  canvas.addEventListener('mousemove', (e) => { // where the mouse is in the room (used to carry the player)
    const rect = canvas.getBoundingClientRect();
    const s = rect.width / canvas.width;
    world.carryScr = { x: (e.clientX - rect.left) / s, y: (e.clientY - rect.top) / s };
  });

  const input = world.input;
  input.setControls(world.controls); // key / button bindings (OPTIONS)
  if (window.__TOUCH) window.__touchInput = input; // (the GitHub demo on a phone: src/touch.js presses the game's own input)
  input.on(KEYS.transceiver, () => world.useItem());
  input.on(actionCode('menu'), () => world.togglePauseMenu());
  input.on(actionCode('weaponPrev'), () => world.cycleWeapon(-1));
  input.on(actionCode('weaponNext'), () => world.cycleWeapon(1));
  input.on(actionCode('itemPrev'), () => world.cycleItem(-1));
  input.on(actionCode('itemNext'), () => world.cycleItem(1));
  input.on(actionCode('useItem'), () => world.ability());
  input.on('F12', (e) => {
    if (DEMO) return;
    e.preventDefault();
    world.screenshot();
  });
  input.on('F9', (e) => { if (DEMO) return; // screenshot with the CRT / scanlines filter applied, at the size shown on screen
    e.preventDefault();
    world.screenshot(true);
  });
  if (!DEMO) input.on(KEYS.debug, () => { // (hit / hurt boxes and guard vision: not in the demo)
    world.debug = !world.debug;
  });
  input.on('Escape', () => world.toTitle());
  input.on('PadStart', () => world.togglePause());
  if (!LOCKED) {
    setupWarpDialog(world);
    setupGuardPanel(world);
    setupItemPanel(world);
    setupMusicPanel(world);
    setupRoomPanel(world);
    setupTextPanel(world);
    setupMapPanel(world);
    setupEditorMouse(world);
    setupAnimPanel(world);
    input.on(KEYS.animEditor, () => world.openAnimEditor && world.openAnimEditor());
    input.on(KEYS.music, () => world.openMusic && world.openMusic());
    input.on(KEYS.mapEditor, () => world.openMapEditor && world.openMapEditor());
    input.on(KEYS.roomEditor, () => world.openRoomEditor && world.openRoomEditor());
    input.on(KEYS.textEditor, () => world.openTextEditor && world.openTextEditor());
    input.on(KEYS.editor, () => world.toggleEditor('collision'));
    input.on(KEYS.guardEditor, () => world.toggleEditor('guards'));
    input.on(KEYS.itemEditor, () => world.toggleEditor('items'));
    input.on(KEYS.waterEditor, () => world.toggleEditor('water'));
    input.on(KEYS.electricEditor, () => world.toggleEditor('electric'));
    input.on(KEYS.preview, () => world.togglePreview());
    input.on(KEYS.grid8, () => { if ((world.editor === 'collision' || world.cellEditor) && !world.dialogOpen) { world.fine = !world.fine; world.hover = null; world.ui.say(world.fine ? '8X8 CELLS' : '16X16 TILES', 'info', 900); } });
    input.on(KEYS.brush, () => {
      if (world.editor === 'collision') world.brush = world.brush >= 3 ? 1 : world.brush + 1;
      else if (world.editor === 'water') world.waterBrush = world.waterBrush >= 3 ? 1 : world.waterBrush + 1;
      else if (world.editor === 'electric') world.electricBrush = world.electricBrush >= 2 ? 1 : world.electricBrush + 1;
    });
    input.on(KEYS.save, () => world.save());
    input.on(KEYS.prevRoom, () => world.switchEditorRoom(-1));
    input.on(KEYS.nextRoom, () => world.switchEditorRoom(1));
    input.on('KeyY', () => world.switchEditorRoom(0, true)); // editors: normal -> truck -> I rooms
    input.on('KeyU', () => world.makeVersion()); // editors: give this room a version of its own for the difficulty in play
  }

  canvas.addEventListener('wheel', (e) => { // the wheel scrolls the save file lists
    if (world.dialogOpen || world.editor) return;
    if (menuWheel(world, e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0)) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('mousemove', (e) => {
    if (world.mode === 'play' && world.pmenu && !world.dialogOpen) {
      const r = canvas.getBoundingClientRect();
      const k = r.width / canvas.width;
      pauseMenuPointer(world, (e.clientX - r.left) / k, (e.clientY - r.top) / k, false);
      return;
    }
    if (world.dialogOpen || world.mode === 'arena' || (world.mode === 'play' && !world.saveMenu)) return;
    const rect = canvas.getBoundingClientRect();
    const s = rect.width / canvas.width;
    (world.mode !== 'play' ? menuPointer : saveMenuPointer)(world, (e.clientX - rect.left) / s, (e.clientY - rect.top) / s, false);
  });
  setupCoopDialog(world);

  // tell the local server this page is open, so it can close its window when the game is closed
  if (!LOCKED && location.protocol.startsWith('http')) {
    const pageId = Math.random().toString(36).slice(2);
    let closing = false; // the page is going away: no more pings (a ping sent as the tab closes could reach the server AFTER the bye and keep its window open for minutes)
    let lost = false; // the server stopped (its window was closed?): nothing more can be loaded until it is started again
    const ping = (back) => { if (!closing) fetch(`/api/ping?id=${pageId}&h=${document.hidden ? 1 : 0}${back === true ? '&back=1' : ''}`, { cache: 'no-store' }).then(() => { lost = false; }).catch(() => { if (!lost) { lost = true; try { world.ui.say('GAME SERVER STOPPED - START IT AGAIN, THEN RELOAD', 'error', 6000, 'warn'); } catch { /* no ui yet */ } } }); };
    ping();
    setInterval(ping, 5000);
    document.addEventListener('visibilitychange', () => ping()); // (tells the server at once when the tab goes to / comes back from the background)
    window.addEventListener('pagehide', () => { closing = true; if (navigator.sendBeacon) navigator.sendBeacon(`/api/bye?id=${pageId}`); else fetch(`/api/bye?id=${pageId}`, { keepalive: true }).catch(() => {}); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) { closing = false; ping(true); } });
  }

  await world.refreshSaves();
  world.menu.index = 1; // START is the default (RESUME is greyed out just after opening the game)

  // the start room loads behind the title screen (START / CONTINUE take over from here)
  const [sx, sy] = world.startPos(START_ROOM);
  await world.enterRoom(START_ROOM, sx, sy, { fresh: true });

  // preload: the menu sounds are run once silently so the first cursor move is not the first time the sound chip code runs
  drawBootScreen('LOADING SOUNDS...');
  await new Promise((r) => setTimeout(r, 0)); // (let the screen show)
  try {
    const sd = (world.musicData && world.musicData.sfx) || {};
    world.music.warm(['menuMove', 'menuSelect'].map((k) => (sd[k] ?? SFX_DEFAULTS[k]) - 1).filter((n) => n >= 0));
  } catch { /* nothing to warm */ }
  world.music.unlock(); // the audio context is made now (it starts suspended until a key / click), so the first key press only has to resume it

  try { await loadTitleLogos(); } catch { /* the title just has no logo */ }
  if (showFirstRun) { try { await loadFirstRunArt(); } catch { /* no previews */ } world.menu = newFirstRunMenu(); } // the very first start: pick RECOMMENDED / NEW / CLASSIC

  // fixed-timestep loop: game logic at TICK_RATE, drawing every frame
  const step = 1000 / TICK_RATE;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(250, now - last);
    last = now;
    while (acc >= step) {
      input.poll(); // controller
      world.update();
      input.endTick();
      acc -= step;
    }
    world.animTicks = now * TICK_RATE / 1000; // (in ticks, whatever the screen's refresh rate)
    world.draw();
    world.crt.present();
    world.music.pump(6); // the sound is worked out here in small pieces (see NsfAudio.deliver), not all at once inside the audio callback
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();

// ---------------------------------------------------------------------------
// Animation editor (N): pick a character, an animation and a frame; nudge the sprite with the arrows and set how
// many ticks each frame lasts. Saves to data/animations/all.json (src/anims.js); the game uses it at once.
// ---------------------------------------------------------------------------
function setupAnimPanel(world) {
  const $ = (id) => document.getElementById(id);
  const box = $('animEd');
  if (!box) return;
  const canvas2 = $('aeCanvas');
  const g = canvas2.getContext('2d');
  const selChar = $('aeChar');
  const selAnim = $('aeAnim');
  const framesEl = $('aeFrames');
  const ticksEl = $('aeTicks');
  let catalog = [];
  let frame = 0;
  let playing = false;
  let playT = 0;
  let timer = 0;
  const AX = 48; // where the feet / item spot sit in the picture
  const AY = 72;

  const char = () => catalog.find((c) => c.id === selChar.value) || catalog[0];
  const anim = () => { const c = char(); return c.anims.find((a) => a.id === selAnim.value) || c.anims[0]; };
  const defaults = (a) => a.frames.map((f) => f.ticks);
  const ticks = (a) => (a.key ? ticksOf(a.key, defaults(a)) : defaults(a));
  const shownFrame = () => {
    const a = anim();
    if (!playing || a.frames.length < 2) return frame;
    const t = ticks(a);
    const total = t.reduce((x, y) => x + y, 0);
    let m = playT % total;
    for (let i = 0; i < t.length; i++) { if (m < t[i]) return i; m -= t[i]; }
    return 0;
  };

  const redraw = () => {
    const a = anim();
    const i = shownFrame();
    const f = a.frames[i];
    g.clearRect(0, 0, 96, 96);
    g.fillStyle = '#0a1018';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = 'rgba(255,255,255,.07)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k <= 96; k += 8) { g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, 96); g.moveTo(0, k + 0.5); g.lineTo(96, k + 0.5); }
    g.stroke();
    const [dx, dy] = offsetOf(f.key);
    g.save();
    g.globalAlpha = 0.28; // where the game would draw it without the nudge
    f.draw(g, AX, AY, 0, 0);
    g.restore();
    const ok = f.draw(g, AX, AY, dx, dy);
    g.fillStyle = '#ff4a4a'; // the feet / spot
    g.fillRect(AX - 3, AY, 7, 1);
    g.fillRect(AX, AY - 3, 1, 7);
    if (!ok) { g.fillStyle = '#ff8a8a'; g.font = '6px monospace'; g.fillText('no sprite', 30, 48); }
    $('aeVals').textContent = `${f.label}   X ${dx >= 0 ? '+' : ''}${dx}   Y ${dy >= 0 ? '+' : ''}${dy}`;
  };

  const fillFrames = () => {
    const a = anim();
    framesEl.textContent = '';
    a.frames.forEach((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(i + 1);
      b.title = f.label;
      b.className = i === frame ? 'on' : '';
      b.addEventListener('click', () => { frame = i; playing = false; $('aePlay').textContent = 'Play'; refreshAll(); });
      framesEl.appendChild(b);
    });
    const editable = Boolean(a.key);
    ticksEl.disabled = !editable;
    const t = ticks(a);
    ticksEl.value = editable ? String(t[frame]) : '';
    $('aeTicksNote').textContent = editable ? `default ${a.frames[frame].ticks}` : 'this frame has no timing of its own';
    $('aePlay').disabled = a.frames.length < 2;
  };
  const refreshAll = () => { fillFrames(); redraw(); };

  const fillAnims = () => {
    selAnim.textContent = '';
    for (const a of char().anims) selAnim.appendChild(new Option(a.label.toUpperCase(), a.id));
    frame = 0;
    playing = false;
    $('aePlay').textContent = 'Play';
    refreshAll();
  };

  const nudge = (ddx, ddy) => {
    const f = anim().frames[frame];
    const [dx, dy] = offsetOf(f.key);
    setOffset(f.key, Math.max(-64, Math.min(64, dx + ddx)), Math.max(-64, Math.min(64, dy + ddy)));
    world.dirtyAnims = true;
    redraw();
  };

  const note = (t, ok = false) => { const n = $('aeNote'); n.textContent = t; n.className = ok ? 'note ok' : 'note'; };

  world.openAnimEditor = () => {
    if (world.dialogOpen || world.busy || world.fade > 0) return;
    world.dialogOpen = true;
    world.input.clear();
    catalog = buildCatalog(world);
    const prev = selChar.value;
    selChar.textContent = '';
    for (const c of catalog) selChar.appendChild(new Option(c.label, c.id));
    if (prev && catalog.some((c) => c.id === prev)) selChar.value = prev;
    note('');
    fillAnims();
    box.style.display = 'flex';
    canvas2.focus();
    timer = setInterval(() => { if (playing) { playT++; redraw(); } }, 1000 / 60);
  };
  const close = () => {
    clearInterval(timer);
    playing = false;
    box.style.display = 'none';
    world.dialogOpen = false;
    canvas.focus();
  };

  selChar.addEventListener('change', fillAnims);
  selAnim.addEventListener('change', () => { frame = 0; playing = false; $('aePlay').textContent = 'Play'; refreshAll(); });
  box.querySelectorAll('#aeNudge [data-n]').forEach((b) => b.addEventListener('click', () => { const [x, y] = b.dataset.n.split(',').map(Number); nudge(x, y); }));
  $('aeZero').addEventListener('click', () => { const f = anim().frames[frame]; setOffset(f.key, 0, 0); world.dirtyAnims = true; redraw(); });
  $('aeResetFrame').addEventListener('click', () => {
    const a = anim();
    setOffset(a.frames[frame].key, ...defaultOffset(a.frames[frame].key));
    if (a.key) { const t = ticks(a); t[frame] = a.frames[frame].ticks; setTicks(a.key, t, defaults(a)); }
    world.dirtyAnims = true;
    refreshAll();
  });
  $('aeResetAnim').addEventListener('click', () => {
    const a = anim();
    for (const f of a.frames) setOffset(f.key, ...defaultOffset(f.key));
    if (a.key) setTicks(a.key, defaults(a), defaults(a));
    world.dirtyAnims = true;
    refreshAll();
  });
  ticksEl.addEventListener('input', () => {
    const a = anim();
    const v = Math.round(Number(ticksEl.value));
    if (!a.key || !(v >= 1 && v <= 3600)) return;
    const t = ticks(a);
    t[frame] = v;
    setTicks(a.key, t, defaults(a));
    world.dirtyAnims = true;
    redraw();
  });
  $('aePlay').addEventListener('click', () => { playing = !playing; playT = 0; $('aePlay').textContent = playing ? 'Stop' : 'Play'; redraw(); });
  $('aeSave').addEventListener('click', async () => {
    if (BUILD) return note('Saving is only in the editing version.');
    await world.save();
    note(world.dirtyAnims ? 'Save failed (see the top of the game).' : 'Saved.', !world.dirtyAnims);
  });
  $('aeClose').addEventListener('click', close);
  $('aeForm').addEventListener('submit', (e) => e.preventDefault());
  box.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { e.preventDefault(); close(); return; }
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (mv) { e.preventDefault(); nudge(mv[0], mv[1]); return; }
    if (e.code === 'Comma' || e.code === 'Period') {
      e.preventDefault();
      const n = anim().frames.length;
      frame = (frame + (e.code === 'Period' ? 1 : n - 1)) % n;
      playing = false;
      $('aePlay').textContent = 'Play';
      refreshAll();
    }
  });
}
