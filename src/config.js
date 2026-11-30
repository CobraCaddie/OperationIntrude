// ---------------------------------------------------------------------------
// Central settings. Most things you'll want to tweak live in this file.
// ---------------------------------------------------------------------------

// Native resolution of the play area (the classic 256x192 screen).
export const GAME_W = 256;
export const GAME_H = 192;

// Width of the extra boxes on the LEFT and RIGHT of the play area.
//   0  -> canvas is exactly 256x192
//   43 -> canvas becomes 342x192 (16:9 widescreen) and the original 256x192 screen stays centred
// Game coordinates (positions, warps, collision) never include this padding, so
// changing it later doesn't affect any saved data. Draw into the boxes from
// drawSideBoxes() in src/main.js.
export const SIDE_PAD = 43; // 256 + 2*43 = 342 x 192: 16:9 widescreen

// true  = scale by whole numbers only (perfectly crisp pixels, may letterbox)
// false = scale to fill the window (aspect ratio is always preserved)
export const INTEGER_SCALE = true;

export const TILE = 16; // collision grid size in pixels
export const TICK_RATE = 60; // game logic updates per second
// the characters you can pick on the SELECT YOUR CHARACTER screen (palette names, see src/palette.js; the camo ones are sprite sets: assets/sprites/player_<name>)
// the CHARACTERS you can pick on the SELECT YOUR CHARACTER screen (LEFT / RIGHT); each has its own looks (UP / DOWN). A look is a palette name of the player's pictures, or (sprites: true) a set of
// pictures of its own (CHARACTERS.player.variants). PLAYER 98 and THE LAST BOSS are characters of their own (their abilities are not in yet): one look each for now.
// THE DEMO (window.__DEMO, set by the demo pages: tools/build-demo.mjs): PLAYER 98 and THE LAST BOSS (and all his outfits) cannot be picked, loaded or shared at all,
// and the editors / debug tools are off (src/main.js DEMO). Anything not in this list is exactly as in the full game.
export const DEMO = typeof window !== 'undefined' && Boolean(window.__DEMO);
const DEMO_LOCKED_LOOKS = new Set(['p98', 'boss', 'bossrev', 'bosstan', 'bossblue', 'bosscamo', 'bosswoodland', 'bosstiger', 'bossdesert']);
const DEMO_LOCKED_CHARACTERS = new Set(['p98', 'boss']);
const ALL_PLAYER_LOOKS = [
  { id: 'default', label: 'DEFAULT' }, { id: 'p2', label: 'ORANGE' }, { id: 'p3', label: 'BLUE' }, { id: 'p4', label: 'MAROON' },
  { id: 'camo', label: 'GREY CAMO', sprites: true }, { id: 'woodland', label: 'WOODLAND CAMO', sprites: true },
  { id: 'tiger', label: 'TIGER CAMO', sprites: true }, { id: 'desert', label: 'DESERT CAMO', sprites: true },
  { id: 'p98', label: 'PLAYER 98', sprites: true }, // the player's pictures with a dark vest, long sleeves, gloves, elbow and knee pads (src/looks.js withP98, built when the sprites load)
  { id: 'boss', label: 'THE LAST BOSS', sprites: true }, // assets/sprites/boss
  // THE LAST BOSS's outfits (sprite sets assets/sprites/boss_<name>; the four camo ones use the same palettes as the player's camo: src/palette.js)
  { id: 'bossrev', label: 'REVERSED', sprites: true }, { id: 'bosstan', label: 'TAN', sprites: true }, { id: 'bossblue', label: 'BLUE', sprites: true },
  { id: 'bosscamo', label: 'GREY CAMO', sprites: true }, { id: 'bosswoodland', label: 'WOODLAND CAMO', sprites: true },
  { id: 'bosstiger', label: 'TIGER CAMO', sprites: true }, { id: 'bossdesert', label: 'DESERT CAMO', sprites: true },
];
export const PLAYER_LOOKS = ALL_PLAYER_LOOKS.filter((l) => !(DEMO && DEMO_LOCKED_LOOKS.has(l.id)));
const ALL_PLAYER_CHARACTERS = [
  { id: 'player', label: 'DEFAULT PLAYER', looks: ['default', 'p2', 'p3', 'p4', 'camo', 'woodland', 'tiger', 'desert'] },
  { id: 'p98', label: 'PLAYER 98', looks: ['p98'] },
  { id: 'boss', label: 'THE LAST BOSS', looks: ['boss', 'bossrev', 'bosstan', 'bossblue', 'bosscamo', 'bosswoodland', 'bosstiger', 'bossdesert'] },
];
export const PLAYER_CHARACTERS = ALL_PLAYER_CHARACTERS.filter((c) => !(DEMO && DEMO_LOCKED_CHARACTERS.has(c.id)));
export const PROTOCOL = 2; // co-op message format version (both players must match)
export const ROOM_TRANSITION_TICKS = 30; // black screen between rooms: no enemies, no movement, no damage

// Alert music (track number as in the M list, from 1): plays while a guard's grace period runs and during the
// chase; the room music is paused meanwhile. If the guard is dealt with before the chase starts the room music
// comes straight back; when a chase ends this track fades out over fadeSec while the room music fades in.
export const OPTIONS_MUSIC = { track: 12 }; // plays on the options screens (title and in-game OPTION, also KEYBOARD / CONTROLLER)
export const PUNCH_WALL = { track: 24 }; // sound effect when a punch hits a wall or anything solid (replaces the swing sound)
export const PAUSE_MUSIC = { track: 53 }; // plays while the game is paused (the room's music and the alert music stand still)
export const ALERT_MUSIC = { track: 5, fadeSec: 1.2, wakeTrack: 4, cameraTrack: 6 }; // cameraTrack: plays instead of track when a CAMERA spotted you (from the moment it does); wakeTrack: plays from its start when a punched guard (the music was silent) wakes and the chase begins

// NSF tracks (numbered like the M list, starting at 1) the transceiver uses
export const XCVR_AUDIO = {
  idleTrack: 3, // plays on the transceiver page while you are not in a call (the room music is silent meanwhile)
  ringTrack: 48, // an incoming call: this track plays `rings` times, one after the other
  rings: 5,
  ringEvery: 30, // ticks from one ring to the next
  blipTrack: 49, // plays when a letter of a call message is printed (the room music is silent during a message)
  ticksPerLetter: 2, // a message prints one letter every 2 ticks (1 = one per tick)
};

export const KEYS = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  punch: 'Act:punch', // (the real keys are in ACTIONS below and can be changed in OPTIONS)
  shoot: 'Act:shoot',
  equip: 'KeyE', // draw / holster the weapon
  editor: 'KeyZ', // toggle collision editor
  guardEditor: 'KeyX', // toggle guard editor
  itemEditor: 'KeyC', // toggle item editor
  preview: 'KeyP', // guard editor: run the guards' scripts
  save: 'KeyV', // save everything edited (collision, guards, items, room data, music, call numbers)
  animEditor: 'KeyN', // animation editor: sprite placement + frame timing
  music: 'KeyM', // the NSF track list: names + loop points
  mapEditor: 'KeyL', // map editor: section names + fixed room places
  textEditor: 'KeyK', // text editor: every text of the game, old and new wording
  roomEditor: 'KeyR', // room editor: music track + transceiver call of the room
  transceiver: 'Act:transceiver', // open / close the transceiver (not during an alert)
  waterEditor: 'KeyJ', // toggle the water editor (shallow / deep / no water per 8x8 cell)
  electricEditor: 'KeyH', // toggle the electric editor (electric / not electric per 8x8 cell)
  grid8: 'KeyG', // collision editor: paint 8x8 cells instead of 16x16 tiles
  brush: 'KeyT', // collision editor: cycle solid / see-through brush
  debug: 'KeyB', // show enemy vision cones + hitboxes
  prevRoom: 'BracketLeft', // editor: previous room
  nextRoom: 'BracketRight', // editor: next room
};

// ---- sprites ---------------------------------------------------------------
// Files are looked up by name:  <folder>/<set>/<direction>_<frame>.png
//   set        unarmed | armed
//   direction  down | up | left | right
//   frame      stand | walk1 | walk2
// Anything missing falls back to a generated placeholder, so the game always
// runs. See assets/sprites/README.md.
export const DIRS = ['down', 'up', 'left', 'right'];
export const FRAMES = ['stand', 'walk1', 'walk2'];

// Player sprite files (original names): see assets/sprites/README.md
//   armed/    g<dir> = standing with gun, gw<dir>1 / gw<dir>2 = walking with gun
//   unarmed/  Sdown Sside Sup (standing), Wdown Wup (walk frame 1), Wside01 Wside02
//   punch/    p<dir>
//   death/    death1, death2
// Missing files are mirrored automatically: left = flipped right, and for
// up/down the 2nd walk frame = flipped 1st walk frame.
const UNARMED = {
  'down_stand': 'Sdown', 'up_stand': 'Sup', 'right_stand': 'Sside',
  'down_walk1': 'Wdown', 'up_walk1': 'Wup', 'right_walk1': 'Wside01', 'right_walk2': 'Wside02',
};
const playerFile = (set, dir, frame) => {
  if (set === 'armed') {
    return frame === 'stand' ? `armed/g${dir}.png` : `armed/gw${dir}${frame === 'walk1' ? 1 : 2}.png`;
  }
  const n = UNARMED[`${dir}_${frame}`];
  return n ? `unarmed/${n}.png` : null;
};

// THE LAST BOSS files: unarmed pdown01 stand, 02 / 03 walking, 04 punching (up and right the same; the unarmed left ones are the right ones mirrored, punch left = pright05);
// armed down01 / up01 / left01 / right01 stand, 02 / 03 walking; death01 / death02
const bossFile = (set, dir, frame) => { const n = { stand: 1, walk1: 2, walk2: 3 }[frame]; return set === 'armed' ? `${dir}0${n}.png` : dir === 'left' ? null : `p${dir}0${n}.png`; };

const bossExtras = { punch_down: 'pdown04.png', punch_up: 'pup04.png', punch_right: 'pright04.png', punch_left: 'pright05.png', death1: 'death01.png', death2: 'death02.png' };

export const CHARACTERS = {
  player: {
    folder: 'assets/sprites/player',
    sets: ['armed', 'unarmed'],
    files: playerFile,
    // looks that are a different set of PICTURES (chosen with the palette name): palette name -> folder (the same file names as above)
    variants: {
      camo: 'assets/sprites/player_camo', woodland: 'assets/sprites/player_woodland', tiger: 'assets/sprites/player_tiger', desert: 'assets/sprites/player_desert',
      // THE LAST BOSS: pictures of his own with his own file names (unarmed left = the right ones mirrored)
      boss: { folder: 'assets/sprites/boss', files: bossFile, extras: bossExtras },
      // his outfits: the same file names in their own folders
      bossrev: { folder: 'assets/sprites/boss_rev', files: bossFile, extras: bossExtras }, bosstan: { folder: 'assets/sprites/boss_tan', files: bossFile, extras: bossExtras },
      bossblue: { folder: 'assets/sprites/boss_blue', files: bossFile, extras: bossExtras }, bosscamo: { folder: 'assets/sprites/boss_camo', files: bossFile, extras: bossExtras },
      bosswoodland: { folder: 'assets/sprites/boss_woodland', files: bossFile, extras: bossExtras }, bosstiger: { folder: 'assets/sprites/boss_tiger', files: bossFile, extras: bossExtras },
      bossdesert: { folder: 'assets/sprites/boss_desert', files: bossFile, extras: bossExtras },
      // PLAYER 98: made from the player's own pictures when the sprites load (src/looks.js buildP98)
      p98: { build: 'p98' },
    },
    extras: {
      punch_down: 'punch/pdown.png',
      punch_up: 'punch/pup.png',
      punch_left: 'punch/pleft.png',
      punch_right: 'punch/pright.png',
      death1: 'death/death1.png',
      death2: 'death/death2.png',
    },
    colors: { body: '#3f6fb5', accent: '#2a4a80', skin: '#f0c090', hair: '#4a2f1b' },
  },
  guard: {
    // Guards always carry a gun and never punch, so they only have one set.
    // <dir>_1 = standing, <dir>_2 / <dir>_3 = the two walking/running frames.
    folder: 'assets/sprites/enemies/guard',
    sets: ['armed'],
    files: (set, dir, frame) => `${dir}_${{ stand: 1, walk1: 2, walk2: 3 }[frame]}.png`,
    colors: { body: '#b04040', accent: '#702626', skin: '#e8b88a', hair: '#252525' },
  },
  // SNOW skin art (src/snow.js, tools/make-snow-enemies.py): the same pictures with a snow outfit, used only in rooms 1-10 while MAP SKIN is SNOW
  guard_snow: {
    snow: true,
    folder: 'assets/sprites/enemies/guard_snow',
    sets: ['armed'],
    files: (set, dir, frame) => `${dir}_${{ stand: 1, walk1: 2, walk2: 3 }[frame]}.png`,
    colors: { body: '#d8e4f0', accent: '#8090a8', skin: '#e8f0f8', hair: '#252525' },
  },
  // FALL skin art (tools/make-fall-guards.py): the normal guard with long sleeves, used only in rooms 1-10 / 63-76 while MAP SKIN is FALL
  guard_fall: {
    snow: true,
    folder: 'assets/sprites/enemies/guard_fall',
    sets: ['armed'],
    files: (set, dir, frame) => `${dir}_${{ stand: 1, walk1: 2, walk2: 3 }[frame]}.png`,
    colors: { body: '#b04040', accent: '#702626', skin: '#e8b88a', hair: '#252525' },
  },
  // SPRING skin art (tools/make-spring-guards.py): the guard with dark green trousers; the rain poncho is drawn over him by src/spring.js (guard_spring/pon_*, top_*)
  guard_spring: {
    snow: true,
    folder: 'assets/sprites/enemies/guard_spring',
    sets: ['armed'],
    files: (set, dir, frame) => `${dir}_${{ stand: 1, walk1: 2, walk2: 3 }[frame]}.png`,
    colors: { body: '#b04040', accent: '#702626', skin: '#e8b88a', hair: '#252525' },
  },
  // the indoor winter guard (tools/make-winter-guards.py): the normal guard with the pants in the colour of the shirt
  guard_winter: {
    snow: true,
    folder: 'assets/sprites/enemies/guard_winter',
    sets: ['armed'],
    files: (set, dir, frame) => `${dir}_${{ stand: 1, walk1: 2, walk2: 3 }[frame]}.png`,
    colors: { body: '#b04040', accent: '#702626', skin: '#e8b88a', hair: '#252525' },
  },
  dog_snow_scarf: {
    snow: true,
    folder: 'assets/sprites/enemies/dog_snow_scarf',
    sets: ['armed'],
    files: (set, dir, frame) => {
      if (dir === 'left') return null;
      const n = frame === 'walk2' ? 2 : 1;
      return dir === 'right' ? `side0${n}.png` : `${dir}0${n}.png`;
    },
    extras: { sleep01: 'sleep01.png', sleep02: 'sleep02.png' },
    colors: { body: '#8a5a2b', accent: '#5a3a1b', skin: '#c89a60', hair: '#2a1a0a' },
  },
  dog: {
    // Guard dogs: running pictures up01 / up02, down01 / down02, side01 / side02 (side = running right; running left is the mirror),
    // and sleep01 / sleep02 (extras). The standing frame is the first running picture.
    folder: 'assets/sprites/enemies/dog',
    sets: ['armed'],
    files: (set, dir, frame) => {
      if (dir === 'left') return null; // mirrored from the right-hand pictures
      const n = frame === 'walk2' ? 2 : 1;
      return dir === 'right' ? `side0${n}.png` : `${dir}0${n}.png`;
    },
    extras: { sleep01: 'sleep01.png', sleep02: 'sleep02.png' },
    colors: { body: '#8a5a2b', accent: '#5a3a1b', skin: '#c89a60', hair: '#2a1a0a' },
  },
};

// Pink background removal for sprites (not used for map backgrounds).
// The corner pixel's colour is used as the key; this is how far (per channel)
// a pixel can be from it and still count as background.
export const KEY_TOLERANCE = 28;

// ---- gameplay --------------------------------------------------------------
// Positions are the character's FEET (bottom-centre of the sprite).
// DOORS: how close and how deliberate you must be to open one. You open a closed door by PUSHING against it: you touch its face (within `gap` px),
// you are walking and facing it, and you overlap it by at least `inset` px along the face (so brushing past its corner, or walking along it, does nothing).
// A door picture is 32 x 32; your walking box is 10 wide. Raise `inset` (up to about 8) to make it pickier, 0 and push false = the old behaviour.
// shooting a PRISONER hurts YOU (the usual hit and flashing), by the weapon: bullet (pistol, machine gun) 1, missile 2, rocket 3.
// Mines, explosives and grenades do nothing to prisoners.
export const PRISONER_HURT = { bullet: 1, missile: 2, rocket: 3 };
export const DOOR_TOUCH = { gap: 1, inset: 4, push: true };

// THE CARDBOARD BOX (src/cardboard.js): walking in it, the box is lifted `lift` px (about his midsection) and moves by bob[0] / bob[1]
// px on his two walk frames; only the bottom `legs` px of the walking player are drawn below it
export const CARDBOARD = { lift: 12, bob: [0, -1], legs: 16, forward: 4 }; // forward: walking left / right the box is also shifted this many px the way he walks

export const PLAYER = {
  speed: 1, // pixels per tick (60 ticks/second) - adjust freely
  hitbox: { w: 10, h: 6 }, // walking/collision box at the feet
  walkFrameTicks: 16, // ticks each walk frame is shown
  startArmed: false, // true = begin with the gun drawn
  // After being hit the player flashes through these palettes (data/palettes/player.json)
  // instead of blinking out: each shown for `every` ticks, for up to `ticks` ticks
  // (never longer than the invulnerability itself).
  hitFlash: { palettes: ['hurt', 'default'], every: 4, ticks: 100 },
  // Death: the unarmed standing sprites turn (right, left, down, up), then death1, death2, then a black screen,
  // then the game over screen. All in ticks (the animation editor can change them).
  death: {
    spin: [['right', 32], ['left', 32], ['down', 32], ['up', 34]],
    ticks1: 64,
    ticks2: 66,
    blackTicks: 30,
  },
  // Punch timing (lag, length, active frames...) is per difficulty: see DIFFICULTIES.
  punch: { reach: 9, size: 10, damage: 1, cooldown: 6 },
  // the HAND GUN (measured from the fastest-firing clip): one shot every 3 ticks, the bullet flies 3 px a tick (so they are 9 px apart), and no more than 6 of your hand gun bullets can be in the air: the 7th goes out when the first one is gone
  pistolShot: { cooldown: 3, speed: 3, maxInAir: 6 },
  // the MACHINE GUN (measured from the clip): one shot every 8 ticks while the fire button is held. The shots sweep through 5 angles and back in a loop of 8
  // (s = +2 +1 0 -1 -2 -1 0 +1, s turns the shot clockwise away from the way you face: +2 = 45 degrees one way, -2 = 45 degrees the other way). The loop only moves when a
  // shot is fired, so letting go and pressing again, or turning, carries on with the next shot. Straight-ish shots fly 3 px a tick, the 45 degree ones 2 px in each axis.
  // table: [vx, vy, x, y] = the first drawn dot (top left corner) of the shot, in the clip's screen coordinates; `ref` is where the player's feet were in the clip.
  machineGun: {
    cooldown: 8,
    sweep: [2, 1, 0, -1, -2, -1, 0, 1],
    ref: [125, 118], // (the footage sprite box: feet x = left+7, feet y = bottom+5, the same as the hand gun clip)
    shots: {
      right: { 2: [2, 2, 134, 102], 1: [3, 1, 135, 101], 0: [3, 0, 135, 100], '-1': [3, -1, 135, 99], '-2': [2, -2, 134, 98] },
      left: { 2: [-2, -2, 112, 98], 1: [-3, -1, 111, 99], 0: [-3, 0, 111, 100], '-1': [-3, 1, 111, 101], '-2': [-2, 2, 112, 102] },
      up: { 2: [2, -2, 129, 88], 1: [1, -3, 124, 87], 0: [0, -3, 121, 84], '-1': [-1, -3, 117, 84], '-2': [-2, -2, 113, 88] },
      down: { 2: [-2, 2, 119, 116], 1: [-1, 3, 120, 117], 0: [0, 3, 121, 117], '-1': [1, 3, 122, 117], '-2': [2, 2, 125, 118] },
    },
  },
  shot: { cooldown: 18, speed: 2, damage: 1 }, // (every other gun that fires bullets: the rocket launcher...) speed: pixels per tick straight; diagonal shots (guards) move 1 px in each axis
  suppressed: false, // false: every shot you fire puts every guard in the room into his grace period
  ammo: 0, // hand gun ammo at the start of a run: you start WITHOUT the hand gun now (a pickup gives it, with its own rounds)
  drawOffsetY: 3, // the player sprites are drawn this many pixels lower than the feet position
  inputBuffer: 6, // ticks a punch/shoot press is remembered during cooldown
};

// Most you can carry of each thing, by rank (1-4 stars). Keys are weapon ids ('explosive' = plastic,
// 'missile' = remote) plus 'rations'. Ranks above the last column use the last column.
export const CARRY_MAX = {
  pistol:     [50, 100, 200, 250],
  machinegun: [50, 100, 200, 250],
  mine:       [5, 10, 15, 20],
  explosive:  [5, 10, 15, 20],
  missile:    [5, 10, 15, 20],
  grenade:    [15, 30, 60, 60],
  rocket:     [5, 10, 20, 30],
  rations:    [3, 6, 9, 12],
};
// What ONE ammo box gives for each weapon you carry (a share of the box's own number, `count`, 20 by default; each weapon has its own ammo and its own maximum above).
// Mines and explosives are not in here: they are only picked up as themselves.
export const AMMO_BOX_SHARE = { pistol: 1, machinegun: 1, grenade: 0.25, rocket: 0.1, missile: 0.05 }; // box of 20: 20 hand gun, 20 machine gun, 5 grenades, 2 rockets, 1 missile
export const carryMax = (id, rank) => {
  const row = CARRY_MAX[id];
  return row ? row[Math.min(Math.max(1, rank | 0), row.length) - 1] : Infinity;
};

// Damage box (bullets / punches) drawn around the feet position.
export const HURT = { w: 12, h: 16, contactTrim: 4 }; // contactTrim: the guard's body (for touching damage) ends this many px above his feet, so you must walk further up into him from below
// Bullets fly along the ground plane (so a guard level with you can hit you) but are drawn
// this many pixels higher, where the gun is held.
export const BULLET_LIFT = 20;

// Estimated gun-tip pixel in each standing sprite (x, y inside the 16x32 image, y down),
// per facing. Bullets spawn here. Tweak if a tip looks off.
export const GUN_TIP = {
  player: { down: [8, 15], up: [10, 4], left: [0, 10], right: [15, 10] },
  guard: { down: [9, 15], up: [12, 10], left: [0, 9], right: [15, 8] },
};

export const ENEMY_TYPES = {
  guard: {
    sprite: 'guard',
    hitbox: { w: 10, h: 6, lift: 2 }, // the walking box sits 2 px above the feet (like the footage: a guard's feet can touch the top edge of the furniture below)
    walkSpeed: 0.5, // patrolling (chase speed: enemyRunSpeed in DIFFICULTIES)
    // Walking (patrol) animates slower than running (chasing). Placeholder values.
    walkAnimTicks: 16, // ticks per walk frame while patrolling
    runAnimTicks: 8, // ticks per walk frame while chasing
    // ---- line of sight ----
    // Normal vision: a cone in the direction the guard faces, blocked by solid tiles.
    // A straight line forward only: beam = half the width of the line in pixels; range reaches almost to the screen edge.
    // nearBeam / nearLen: the line is wider (half width nearBeam) for its first nearLen px in front of the guard.
    vision: { range: 230, halfAngleDeg: 35, closeSense: 0, beam: 5, nearBeam: 12, nearLen: 16 },
    // Once a guard is alerted (chasing / searching) the cone widens.
    alertVision: { range: 100, halfAngleDeg: 70, closeSense: 0 },
    reactTicks: 20, // pause on the "!" before they act
    loseTicks: 150, // ticks without seeing you before they stop chasing
    searchTicks: 200, // how long they look around at your last known spot
    attackRange: 100,
    bulletSpeed: 2, // pixels per tick straight; diagonals move 1 px on both axes
    aimJitter: 0.06, // radians of random aim error
    punchesToKill: null, // punches to knock him out; null = the difficulty's punchesToKill
    bulletsToKill: 1, // bullets to kill him
    palette: null, // the palette he is drawn with unless the guard editor picked one (data/palettes/guard.json); null = 'default'
  },
  // Guard dogs: always start asleep. When the player walks inside wakeRadius of ANY dog of the room, every dog of the room shows
  // sleep02 and the "!" for wakeTicks, then they all chase (no alert phase, no alert count, no music change).
  dog: {
    dog: true,
    sprite: 'dog',
    hitbox: { w: 12, h: 6, lift: 0 },
    hurt: { w: 14, h: 12 }, // asleep: the box that hurts the player on touch
    // awake, by the way it runs (all centred on its position): up / down is tall and narrow, left / right is low and wide
    hitboxVert: { w: 12, h: 6, lift: 0 },
    hitboxSide: { w: 20, h: 6, lift: 0 },
    hurtVert: { w: 14, h: 20 },
    hurtSide: { w: 28, h: 12 },
    walkSpeed: 0.5,
    walkAnimTicks: 16,
    runAnimTicks: 4, // ticks per running picture while chasing (footage)
    runSpeed: null, // chase speed in px per tick; null = the difficulty's enemyRunSpeed (the footage's 0.9 px per tick is the normal one)
    wakeRadius: 48, // px around each dog (its feet to the player's feet)
    sleepAnimTicks: 64, // asleep: sleep01 and sleep02 alternate, this many ticks each (footage)
    sleepPhase: 62, // the room starts with sleep01 for 2 ticks, then sleep02 for 64, and so on (footage)
    wakeTicks: 60, // sleep02 + "!" for this long before the chase starts
    barkRadius: 40, // px: the 'dogChase' bark repeats only while a chasing dog is this close to the player (plus once when the chase starts)
    barkEvery: 45, // ticks between barks while close (the footage barks every ~12-24; calmer on purpose)
    vision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    alertVision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    reactTicks: 0, loseTicks: 150, searchTicks: 200, attackRange: 0, bulletSpeed: 0, aimJitter: 0,
    punchesToKill: null,
    bulletsToKill: 1,
    palette: null,
  },
  // ROLLER: a log (16x144) that rolls where its script says (guard script: walk left / right 0.5p ...), through everything (no collision).
  // It stays put with no script. Touching it kills you at once. It cannot be punched, shot, blown up or alerted. Pictures: assets/sprites/enemies/roller/01.png, 02.png (alternating)
  roller: {
    roller: true,
    sprite: 'roller',
    hitbox: { w: 16, h: 144, lift: 0 },
    hurt: { w: 16, h: 144 }, // the box that kills you
    walkSpeed: 0.5,
    animTicks: 8, // ticks per picture (footage)
    wallTrack: 44, // NSF track (from 1) played when it reaches the end of a roll (a walk step followed by anything else, e.g. the wait at the wall); 0 = silent
    vision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    alertVision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    reactTicks: 0, loseTicks: 150, searchTicks: 200, attackRange: 0, bulletSpeed: 0, aimJitter: 0,
    punchesToKill: null,
    bulletsToKill: 1,
    palette: null,
  },
  // SHOTGUN: the first boss (room 118; files are called 'shotgun'). Pictures: assets/sprites/enemies/shotgun/01.png (standing), 02-04 (rolling).
  // He stands and fires `shots` aimed volleys at you (in 7 directions in front of him, see fireAngles), then rolls toward you, then fires again.
  // Everything you may want to change is here; per-difficulty values go in DIFFICULTIES[x].guards.stats.shotgun (e.g. { shotsBeforeRoll: 3 }).
  shotgun: {
    shotgun: true,
    sprite: 'shotgun',
    hitbox: { w: 12, h: 8, lift: 0 }, // walking box (the feet)
    hurt: { w: 14, h: 30 }, // where bullets and blasts hit him
    rollHurt: { w: 14, h: 14 }, // curled up, he is smaller
    hp: 20,
    gunDamage: 2, // what one of YOUR bullets does to him (the gun's own damage is 1 for guards)
    blastDamage: 5, // mines, explosives, missiles and grenades
    walkSpeed: 0, bulletSpeed: 2, aimJitter: 0, attackRange: 0, // (his bullets: easy 2 px per tick; the other difficulties set their own)
    shotsBeforeRoll: 4, // volleys before each roll (easy 4; the other difficulties 3)
    shotInterval: 32, // ticks between volleys
    firstShotDelay: 16, // ticks standing after a roll (or when the fight starts) before the first volley
    fireAngles: [0, 30, 60, 90, 120, 150, 180], // degrees: 0 = straight to the left, 90 = straight in front (down), 180 = straight to the right
    pellets: [0], // each volley: one bullet per entry, this many degrees off the aim (his bullet pictures spread out by themselves, see bulletFrom)
    // where a bullet starts, from his middle (x) and his feet (y), by firing angle (from the first picture of the bullet in your footage)
    // (the first ticks of a bullet are hidden under him in the footage, so these are worked back from where it first shows, along its path;
    // the bullet is drawn over him from its first tick)
    muzzle: { 0: [-1, -6], 30: [-1, -6], 60: [-1, -6], 90: [-1, -6], 120: [-1, -6], 150: [-1, -6], 180: [-1, -6] },
    bulletFrom: [0, 15, 87], // px a bullet has travelled when it changes to picture bullet2 / bullet3 (bullet1 first; bullet4 is not used yet)
    bulletSize: [6, 7, 16], // its hit box (square, px) in each of those three stages
    bulletDamage: null, // damage of one of his bullets to you (null = the normal enemy bullet damage; extreme: 2)
    ignoresInvuln: true, // his bullets hurt you even during your invincibility
    rollSpeed: 2, // px per tick
    rollDistance: 32, // px: always one step of the grid (his middle can stand at 80, 112, 144, 176 and 208)
    rollMin: 80, rollMax: 208, // his middle never goes past these (at the end he rolls the other way)
    rollFrames: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 0], // the picture each tick of a roll (0 = standing 01, 1 = 02, 2 = 03, 3 = 04): easy
    curlDrop: 7, // px lower the curled pictures are drawn than the standing one (from the footage)
    rollPause: 0, // ticks between the last volley and the roll
    vision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    alertVision: { range: 0, halfAngleDeg: 0, closeSense: 0 },
    reactTicks: 0, loseTicks: 150, searchTicks: 200,
    punchesToKill: null,
    bulletsToKill: 20, // his health in damage points (easy 20, normal 25, hard 30, extreme 35)
    palette: null,
  },
};
// The shotgun boss's colours off easy (easy uses the pictures as drawn). New art: assets/sprites/enemies/shotgun/alt01-04.png (the brown pants).
// Old art: this colour swap over the whole picture, until you give me its own pictures.
export const SHOTGUN_PALETTE = {
  oldArt: { map: { '#fcd8a8': '#242448', '#747474': '#916d48' } },
};
export const BOSS_TRACK = 8; // NSF track played in a boss room while the boss lives

// The guard type a guard really is on the difficulty in play (DIFFICULTIES[x].guards.swap), with that difficulty's
// stats merged over it (guards.stats). Cached per difficulty. `raw` = the type as stored (the guard editor shows these).
export const ENEMY_RT = { editing: false }; // main.js: true while a room editor is open (no swapping then)
let typeCache = new Map();
export const clearTypeCache = () => { typeCache = new Map(); };
function mergeInto(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') mergeInto(a[k], v);
    else a[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  }
  return a;
}
export function resolveType(id) {
  const g = ENEMY_RT.editing ? null : RULES.guards;
  const swapped = (g && g.swap && g.swap[id]) || id;
  const base = ENEMY_TYPES[swapped] || ENEMY_TYPES.guard;
  const stats = g && g.stats && g.stats[swapped];
  if (!stats) return base;
  const key = `${RULES.name}:${swapped}`;
  let t = typeCache.get(key);
  if (!t) typeCache.set(key, (t = mergeInto(JSON.parse(JSON.stringify(base)), stats)));
  return t;
}

// ---------------------------------------------------------------------------
// Difficulty modes. Every number below can be changed per mode.
// RULES always holds the numbers of the mode in play (default: DEFAULT_DIFFICULTY);
// the game reads them from RULES, never from DIFFICULTIES directly.
//   in-game: D cycles easy > normal > hard > extreme (and restarts the game)
//   Normal holds the values you specified; easy/hard/extreme are first guesses to tune.
// All times are in ticks (60 per second).
// Each mode may also carry   guards: { swap, stats, script }   to change the guards on that difficulty (type swap, stats,
// script patterns): see src/difficulty.js. Empty / missing = the guards are the same on every difficulty.
// ---------------------------------------------------------------------------
// Floor trap sounds (NSF tracks played as sound effects): armTrack plays while the trap is darkened
// (until the black starts), then it is muted and growTrack plays until the black has filled the trap.
export const TRAP_AUDIO = { armTrack: 45, growTrack: 22 };
export const PUNCH_DOOR_TRACK = 25; // NSF track played (as well as the door-open sound) when a PUNCH door is punched open
export const PICKUP_TRACK = 47; // NSF track played as the sound when you pick an item up

export const DEFAULT_DIFFICULTY = 'normal';

// The shotgun boss on normal, hard and extreme (measured from your footage of normal-and-up; see src/shotgun.js, stepSmart):
// free aim, no fire without a clear line, one longer roll step toward you, and bullets that grow to a 4th picture.
const SHOTGUN_SMART = {
  smart: true,
  startX: 181.9, // he starts on the 4th spot of his grid here: 51, 94.7, 138.4, 181.9, 225.6 (the box is under that one)
  standMin: 79, standMax: 98, // ticks he stands before each roll
  firstShot: [4, 22], // ticks into the stand before the first volley, then one every shotInterval; a third only fits when it starts early
  shotsBeforeRoll: 3,
  rollStep: 43.65, rollMin: 19.1, rollMax: 225.6, rollCentre: 10, rollSpeed: 2, // px (a shorter step at the ends of the room)
  rollFrames: [1, 1, 1, 2, 2, 2, 3, 3, 3, 2, 2, 2, 1, 1, 1, 2, 2, 2, 3, 3, 3, 2, 2, 2, 1, 1, 1, 2, 2, 2], // curled the whole way
  bulletSpeed: 2, // px per tick (the footage: about 1.9)
  bulletFrom: [0, 21, 51, 78], // px flown when it changes to bullet2 / bullet3 / bullet4
  bulletSize: [6, 7, 16, 26], // hit box (square, px) at each of those four stages: the last one is the big one
};

export const DIFFICULTIES = {
  easy: {
    label: 'EASY',
    // ---- player ----
    playerHp: 8, // starting max health (every hit takes 1)
    hpPerRank: 6, // max health gained with each rank (star)
    invulnTicks: 140, // invulnerable this long after being hit
    contactDamage: 1, // touching a guard (stunned or not)
    // ---- punch ----
    punchLag: 3, // ticks after pressing A before the punch sprite shows
    punchTicks: 17, // length of the punch animation after the lag
    punchEndWalk: 1, // the last N of those ticks show the unarmed walk frame
    punchActive: 2, // only the first N punch ticks can hit
    // ---- guards ----
    punchesToKill: 2,
    stunTicks: 360, // frozen in place (no moving, no shooting) after each punch
    hitLiftPx: 8, // the hit sprite rises this many pixels (position unchanged)...
    hitLiftTicks: 15, // ...for this many ticks
    unawareMultiplier: 1, // damage multiplier against a guard that hasn't noticed you
    enemyShotCooldown: 110, // minimum ticks between a guard's shots (no rapid fire)
    enemyBulletDamage: 1,
    enemyRunSpeed: 0.75, // chase speed in pixels per tick
    chase: { pass: 120, loop: 1, side: 40 }, // guards (alert chase) and dogs run on through you this many px (until a wall), step sideways up to `side` px, run back along that row to your line and only then at you (the footage's loop)
    detectTicks: 36, // time in view before a guard notices you (closer = faster)
    alertGraceTicks: 90, // after a guard first spots you: ticks to deal with them before every guard in the room chases you
    killRespawnRooms: 5, // a guard you shot dead returns after you have changed rooms this many times (any rooms, the same one twice counts twice)
    trapArmTicks: 60, // floor trap: ticks between stepping on it and the black starting to grow
    trapGrowEvery: 6, // floor trap: the black square grows every N ticks...
    trapGrowSide: 2, // ...by this many pixels on EACH side (the square gets 2x this wider) until it fills the 64x64
  },
  normal: {
    guards: { stats: { shotgun: { ...SHOTGUN_SMART, bulletsToKill: 25 } } }, // shotgun boss: volleys before a roll, health (your bullets do 2 each), and on extreme his bullets do 2
    label: 'NORMAL',
    playerHp: 6, // starting max health (every hit takes 1)
    hpPerRank: 4, // max health gained with each rank (star)
    invulnTicks: 100,
    contactDamage: 1,
    punchLag: 3,
    punchTicks: 17,
    punchEndWalk: 1,
    punchActive: 2,
    punchesToKill: 3,
    stunTicks: 254,
    hitLiftPx: 8,
    hitLiftTicks: 15,
    unawareMultiplier: 1,
    enemyShotCooldown: 75,
    enemyBulletDamage: 1,
    enemyRunSpeed: 0.9,
    chase: { pass: 48, loop: 0.5, side: 28 }, // guards (alert chase) and dogs run on through you this many px, then come back
    detectTicks: 24,
    alertGraceTicks: 60,
    killRespawnRooms: 5,
    trapArmTicks: 40, // floor trap: ticks between stepping on it and the black starting to grow
    trapGrowEvery: 4, // floor trap: the black square grows every N ticks...
    trapGrowSide: 2, // ...by this many pixels on EACH side (the square gets 2x this wider) until it fills the 64x64
  },
  hard: {
    guards: { stats: { shotgun: { ...SHOTGUN_SMART, bulletsToKill: 30, bulletSpeed: 3, bulletFrom: [0, 15, 87], bulletSize: [6, 7, 16] } } }, // shotgun boss: volleys before a roll, health (your bullets do 2 each), and on extreme his bullets do 2
    label: 'HARD',
    playerHp: 4, // starting max health (every hit takes 1)
    hpPerRank: 3, // max health gained with each rank (star)
    invulnTicks: 80,
    contactDamage: 1,
    punchLag: 3,
    punchTicks: 17,
    punchEndWalk: 1,
    punchActive: 2,
    punchesToKill: 4,
    stunTicks: 180,
    hitLiftPx: 8,
    hitLiftTicks: 15,
    unawareMultiplier: 1,
    enemyShotCooldown: 55,
    enemyBulletDamage: 1,
    enemyRunSpeed: 1.0,
    chase: { pass: 40, loop: 0 }, // guards (alert chase) and dogs run on through you this many px, then come back
    detectTicks: 16,
    alertGraceTicks: 40,
    killRespawnRooms: 5,
    trapArmTicks: 30, // floor trap: ticks between stepping on it and the black starting to grow
    trapGrowEvery: 3, // floor trap: the black square grows every N ticks...
    trapGrowSide: 2, // ...by this many pixels on EACH side (the square gets 2x this wider) until it fills the 64x64
  },
  extreme: {
    guards: { stats: { shotgun: { ...SHOTGUN_SMART, bulletsToKill: 35, bulletDamage: 2, bulletSpeed: 3 } } }, // shotgun boss: volleys before a roll, health (your bullets do 2 each), and on extreme his bullets do 2
    label: 'EXTREME',
    playerHp: 3, // starting max health (every hit takes 1)
    hpPerRank: 2, // max health gained with each rank (star)
    invulnTicks: 50,
    contactDamage: 1,
    punchLag: 3,
    punchTicks: 17,
    punchEndWalk: 1,
    punchActive: 2,
    punchesToKill: 5,
    stunTicks: 100,
    hitLiftPx: 8,
    hitLiftTicks: 15,
    unawareMultiplier: 1,
    enemyShotCooldown: 40,
    enemyBulletDamage: 1,
    enemyRunSpeed: 1.2,
    chase: { pass: 24, loop: 0 }, // guards (alert chase) and dogs run on through you this many px, then come back
    detectTicks: 8,
    alertGraceTicks: 20,
    killRespawnRooms: 5,
    trapArmTicks: 20, // floor trap: ticks between stepping on it and the black starting to grow
    trapGrowEvery: 2, // floor trap: the black square grows every N ticks...
    trapGrowSide: 2, // ...by this many pixels on EACH side (the square gets 2x this wider) until it fills the 64x64
  },
};

export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'extreme'];

export const RULES = {};
export function setDifficulty(name) {
  const d = DIFFICULTIES[name] || DIFFICULTIES[DEFAULT_DIFFICULTY];
  for (const k of Object.keys(RULES)) delete RULES[k];
  Object.assign(RULES, d);
  clearTypeCache();
  RULES.name = DIFFICULTIES[name] ? name : DEFAULT_DIFFICULTY;
  return RULES.name;
}
setDifficulty(DEFAULT_DIFFICULTY);

// ---------------------------------------------------------------------------
// Configurable controls (OPTIONS -> KEYBOARD / CONTROLLER). Every action has a default keyboard key and
// a default controller button (standard layout, button N = index N-1). Changes are stored in the browser.
// The game itself only ever looks at the action codes (KEYS.punch = 'Act:punch' ...).
// ---------------------------------------------------------------------------
export const ACTIONS = {
  punch: { label: 'PUNCH', key: 'KeyA', pad: 2 }, // button 3
  shoot: { label: 'WEAPON', key: 'KeyS', pad: 0 }, // button 1
  useItem: { label: 'ABILITY', key: 'KeyD', pad: 1 }, // button 2 (saved binding key 'useItem')
  transceiver: { label: 'USE ITEM', key: 'KeyQ', pad: 3 }, // button 4 (saved binding key 'transceiver'): binoculars / rations / else the transceiver
  itemPrev: { label: 'ITEM LEFT', key: 'Comma', pad: 4 }, // button 5
  itemNext: { label: 'ITEM RIGHT', key: 'Period', pad: 5 }, // button 6
  weaponPrev: { label: 'WEAPON LEFT', key: 'Digit1', pad: 6 }, // button 7
  weaponNext: { label: 'WEAPON RIGHT', key: 'Digit2', pad: 7 }, // button 8
  menu: { label: 'OPEN MENU', key: 'KeyW', pad: 8 }, // button 9
};
export const actionCode = (name) => `Act:${name}`;
// keys that belong to the editors / menus and cannot be given to an action
export const RESERVED_KEYS = new Set([
  'Escape', 'Enter', 'F12', 'F9', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyB', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyP', 'KeyT', 'KeyE', 'BracketLeft', 'BracketRight', 'KeyL', 'KeyK', 'KeyU', 'KeyY', 'KeyJ', 'KeyH',
]);

// Controller (Gamepad API): D-pad / left stick walk, Start = Esc. Menus always use button 1 = confirm, button 2 = back.
export const PAD = {
  start: 9,
  dpad: { up: 12, down: 13, left: 14, right: 15 },
  stick: 0.5, // left stick dead zone
  confirm: 0,
  back: 1,
};

// The text window a guard script opens (text120 ...): 20 letters x 3 rows at the top of the screen.
export const TEXT = {
  ticksPerLetter: XCVR_AUDIO.ticksPerLetter, // letters appear one at a time at the same pace as the transceiver text
  cols: 20,
  rows: 3,
  rowPitch: 9, // 8 px letters + 1 px
  y: 11, // top of the window (the footage: white border rows 11-12 and 43-44)
  x: 51, // left edge of the window (the footage: white border columns 51-220)
  overGuards: false, // false: the guards and you walk in front of the window (as in the footage); true: the window is drawn on top of everybody
};

// RANDOMIZER MODE (framework only - see README "Randomizer"). Off until the game data is complete.
export const RANDOMIZER = {
  enabled: false,
  options: {
    shuffleSections: false, // permute which section sits behind which entrance
    shuffleItems: true, // move collectable items between item places
    shuffleDoors: true, // move locked doors' card numbers around
    shuffleBosses: false, // swap bosses between arenas
    shuffleBossWeapons: true, // which weapon kills which boss
  },
};

// Rooms whose self-looping warps ALWAYS work, whatever OPTIONS -> ROOM LOOPING says (the desert: without the COMPASS you loop forever).
// Room ids (numbers, or ids like 't2' as strings). Empty until the desert is built.
export const LOOP_ALWAYS_ROOMS = [];

// THE DESERT (rooms 74 and 75): without the COMPASS equipped the way on does not work, it puts you back where you were, whatever
// OPTIONS -> ROOM LOOPING says: going north out of 75 lands you at the bottom of 75 again, going south out of 74 at the top of 74 again.
// (x stays as it was; y is the usual bottom / top landing spot of a warp.)
export const DESERT_LOOPS = [
  { from: 75, to: 74, landY: 190 },
  { from: 74, to: 75, landY: 30 },
];

// ---- MSX (KSS) music: which MSX song replaces which game track when OPTIONS > MUSIC is KSS ----------------------------
// Keys are NSF track numbers (from 1, as in the M list); msx(n) = MSX song number n (from 1); seek = seconds into the song to start at.
// Tracks that are not listed (the sound effects, intro, password, "game start" ...) always stay NSF. data/music/kss.json
// ({ "tracks": { "<NSF track>": { "song": <0-based MSX song>, "seek": <seconds> } } }) can add to / change this list.
const msx = (n, seek = 0) => ({ song: n - 1, ...(seek ? { seek } : {}) });
export const KSS_TRACKS = {
  2: msx(45), 7: msx(45), // jungle, building
  3: msx(80), // receiver
  5: msx(51), // alert
  4: msx(51, 1.2), // alert wake-up: the same song, starting 1.2 s in
  13: msx(69), // death
  6: msx(48), // alert 2
  8: msx(63), // boss
  9: msx(57), // super computer
  10: msx(60), // big boss
  11: msx(66), // ending
  53: msx(78), // pause
};
