// ---------------------------------------------------------------------------
// What can be carried: weapons (WEAPON SELECT screen) and equipment (EQUIP. screen).
// Cards are not listed: they will be picked up and used automatically.
// The icons are simple placeholders (drawn in code) until real art exists.
// Give yourself things while testing from the browser console:  game.give('silencer')  game.give('rations', 5)
// ---------------------------------------------------------------------------
import { drawFont } from './fontsheet.js?v=mx5gra86';

export const WEAPON_LIST = [
  { id: 'pistol', label: 'HAND GUN', col: 0 },
  { id: 'machinegun', label: 'MACHINE GUN', col: 1 },
  { id: 'mine', label: 'MINE', col: 0 },
  { id: 'grenade', label: 'GRENADE L.', col: 1 },
  { id: 'explosive', label: 'EXPLOSIVE', col: 0 },
  { id: 'rocket', label: 'ROCKET L.', col: 1 },
  { id: 'missile', label: 'MISSILE', col: 0 },
];
export const OPTION_LIST = [{ id: 'silencer', label: 'SILENCER' }]; // weapon options (shown once collected)

export const EQUIP_LIST = [
  { id: 'gasmask', label: 'GAS MASK' },
  { id: 'binoculars', label: 'BINOCULARS' },
  { id: 'cardboard', label: 'CARDBOARD' },
  { id: 'bbsuit', label: 'B.B. SUIT' },
  { id: 'uniform', label: 'UNIFORM' },
  { id: 'goggles', label: 'GOGGLES' },
  { id: 'glove', label: 'GLOVE' },
  { id: 'detector', label: 'DETECTOR' },
  { id: 'armour', label: 'ARMOUR' },
  { id: 'antenna', label: 'ANTENNA' },
  { id: 'antidote', label: 'ANTIDOTE' },
  { id: 'light', label: 'LIGHT' },
  { id: 'compass', label: 'COMPASS' },
  { id: 'oxygen', label: 'OXYGEN' },
  { id: 'cigarettes', label: 'CIGARETTES' },
  { id: 'rations', label: 'RATIONS', counted: true },
  { id: 'transmitter', label: 'TRANSMITTER' }, // not a floor pick-up. Carrying it = auto-alert in every room (main.js autoAlert); using it (punch on it in the equipment menu) removes it
];

// Everything that can lie on the floor (art: assets/sprites/items/<id>.png, 16x16 - the same picture is
// used in the menus). count = how much one pickup gives. Cards are automatic (they never show in the
// menus) and the bag is for getting your things back later (no behaviour yet).
export const PICKUPS = {
  rations: { label: 'RATIONS', count: 1 },
  ammo: { label: 'AMMO', count: 20 },
  explosive: { label: 'EXPLOSIVES', count: 2 },
  card1: { label: 'CARD 1', sprite: 'card' }, card2: { label: 'CARD 2', sprite: 'card' }, card3: { label: 'CARD 3', sprite: 'card' },
  card4: { label: 'CARD 4', sprite: 'card' }, card5: { label: 'CARD 5', sprite: 'card' }, card6: { label: 'CARD 6', sprite: 'card' },
  card7: { label: 'CARD 7', sprite: 'card' }, card8: { label: 'CARD 8', sprite: 'card' },
  binoculars: { label: 'BINOCULARS' }, gasmask: { label: 'GAS MASK' }, cardboard: { label: 'CARDBOARD' },
  bbsuit: { label: 'B.B. SUIT' }, oxygen: { label: 'OXYGEN' }, silencer: { label: 'SILENCER' }, cigarettes: { label: 'CIGARETTES' },
  uniform: { label: 'UNIFORM' }, goggles: { label: 'GOGGLES' }, glove: { label: 'GLOVE' }, detector: { label: 'DETECTOR' },
  armour: { label: 'ARMOUR' }, antenna: { label: 'ANTENNA' }, bag: { label: 'BAG' }, antidote: { label: 'ANTIDOTE' },
  light: { label: 'LIGHT' }, compass: { label: 'COMPASS' },
  arrow: { label: 'ARROW', decor: true }, // a blinking marker: can be placed, cannot be collected
  arrowdown: { label: 'ARROW DOWN', decor: true },
  // doors: black pictures centred on the spot; invisible while closed (the map's own door shows), black when open
  doorup: { label: 'DOOR UP', decor: true, door: true }, doordown: { label: 'DOOR DOWN', decor: true, door: true },
  doorleft: { label: 'DOOR LEFT', decor: true, door: true }, doorright: { label: 'DOOR RIGHT', decor: true, door: true },
  // PUNCH doors: the same pictures and rules, but they only open when you PUNCH them (touching does nothing)
  punchdoorup: { label: 'PUNCH DOOR UP', decor: true, door: true, punchDoor: true, sprite: 'doorup' }, punchdoordown: { label: 'PUNCH DOOR DOWN', decor: true, door: true, punchDoor: true, sprite: 'doordown' },
  punchdoorleft: { label: 'PUNCH DOOR LEFT', decor: true, door: true, punchDoor: true, sprite: 'doorleft' }, punchdoorright: { label: 'PUNCH DOOR RIGHT', decor: true, door: true, punchDoor: true, sprite: 'doorright' },
  // floor trap: 64x64, centred on x, y. Stepping on it darkens it, then a black square grows from the middle and kills.
  trap: { label: 'FLOOR TRAP', decor: true, trap: true },
  // bridge: lies over the deadly tiles (the pits) so you can cross them; it can sway between two spots (see README); art: items/bridge.png
  bridge: { label: 'BRIDGE', decor: true, bridge: true },
  // security camera: sees you like a guard's cone and raises the alert (src/backup.js). COUNT = facing: 1 up, 2 right, 3 down, 4 left (empty = down). art: items/camera.png (a plain placeholder is drawn until it exists)
  camera: { label: 'CAMERA', decor: true, camera: true },
  // LASERS (src/backup.js): an infrared beam you only SEE with the GOGGLES equipped; touching it (seen or not) raises the alert like a camera. LASER H / LASER V: x, y = the top-left corner
  // of the first 16 px piece, COUNT = how many 16 px pieces long (empty = 4). Art: items/laserh.png (16x4) and laserv.png (4x16); ART OLD + LASER FIX ON uses laserh_fix.png / laserv_fix.png.
  wind: { label: 'WIND', decor: true, wind: true }, // WIND zone (src/wind.js): a box (X, Y to END X, END Y) that carries you up / down to STOP AT unless the B.B. SUIT is equipped
  laserh: { label: 'LASER H', count: 4, decor: true, laser: true }, laserv: { label: 'LASER V', count: 4, decor: true, laser: true },
  // electric panel (src/electric.js): 8x16, GREEN (0,148,0) is the see-through colour. An explosion that touches it switches the room's electric floor off for good
  panel: { label: 'PANEL', decor: true, panel: true },
  // prisoner: stands on 01.png / 02.png (swapping every 32 ticks). Touch him and he turns to 03.png, you get 1 rank point (5 = rank up, max rank 4);
  // leave the room and he is gone. Art: assets/sprites/prisoner/01.png 02.png 03.png (16x32, pink background). The clothes colour is chosen in the item editor (PRISONER_PALETTES).
  prisoner: { label: 'PRISONER', prisoner: true },
};
export const isPrisonerId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].prisoner);
export const RANK_POINTS_PER_RANK = 5; // rescued prisoners needed for the next rank
export const MAX_RANK = 4;
export const PRISONER_FRAME_TICKS = 32;
// The three clothes colours of the prisoner pictures (dark / mid / light) are swapped for another set; everything else stays. 'default' = the pictures as drawn.
// 'brown' is color.png. The others are dark colours too. To add one: a new line here (it shows in the item editor's Palette list).
export const PRISONER_CLOTHES = [[72, 64, 80], [96, 88, 128], [160, 136, 184]];
export const PRISONER_PALETTES = {
  default: null,
  brown: ['#482000', '#703800', '#987858'], // from color.png
  green: ['#082810', '#185c24', '#58985c'],
  navy: ['#080c30', '#142070', '#5060b0'],
  maroon: ['#200000', '#5c0c14', '#b06068'],
  charcoal: ['#181818', '#383838', '#808080'],
  teal: ['#002828', '#0c5058', '#58a0a0'],
  black: ['#000000', '#101018', '#484858'],
  ashen: ['#383838', '#606060', '#a8a8a8'], // charcoal, a little lighter; the hair and the rope go very light grey (PRISONER_HAIR_PALETTES)
};
// Some palettes also swap the HAIR and ROPE browns of the pictures (5 shades, dark -> light). Only the palettes listed here do; the others leave them as drawn.
export const PRISONER_HAIR = [[72, 48, 32], [96, 72, 48], [104, 72, 32], [144, 104, 48], [168, 136, 72]];
export const PRISONER_HAIR_PALETTES = { ashen: ['#b0b0b0', '#c4c4c4', '#d0d0d0', '#e4e4e4', '#f0f0f0'] };
// The OLD art (assets/old/sprites/prisoner/) has ONE clothes colour (grey 116,116,116) instead of three; the old palettes use one colour each,
// about the middle colour of the new palette of the same name (the black one is lighter: the old outlines are pure black). 'default' = the grey.
export const PRISONER_CLOTHES_OLD = [116, 116, 116];
export const PRISONER_PALETTES_OLD = { default: null, brown: '#703800', green: '#185c24', navy: '#142070', maroon: '#5c0c14', charcoal: '#383838', teal: '#0c5058', black: '#484858', ashen: '#606060' };
let prisonerOld = false;
const prisonerBase = {}; // 1..3 -> keyed pictures (set by assets.js)
const prisonerCache = {};
export const setPrisonerBase = (map, old = false) => { prisonerOld = old; for (const k of Object.keys(prisonerBase)) delete prisonerBase[k]; for (const k of Object.keys(prisonerCache)) delete prisonerCache[k]; Object.assign(prisonerBase, map); };
export function prisonerImage(frame, palette) {
  const base = prisonerBase[frame];
  if (!base) return null;
  const pal = prisonerOld ? (PRISONER_PALETTES_OLD[palette] ? [PRISONER_PALETTES_OLD[palette]] : null) : PRISONER_PALETTES[palette];
  if (!pal) return base;
  const key = `${frame}:${palette}`;
  if (prisonerCache[key]) return prisonerCache[key];
  const c = document.createElement('canvas');
  c.width = base.width; c.height = base.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(base, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  const to = pal.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const hair = !prisonerOld && PRISONER_HAIR_PALETTES[palette] ? PRISONER_HAIR_PALETTES[palette].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))) : null;
  for (let i = 0; i < d.length; i += 4) {
    if (hair && d[i + 3]) { const hk = PRISONER_HAIR.findIndex((q) => q[0] === d[i] && q[1] === d[i + 1] && q[2] === d[i + 2]); if (hk >= 0) { d[i] = hair[hk][0]; d[i + 1] = hair[hk][1]; d[i + 2] = hair[hk][2]; continue; } }
    const k = (prisonerOld ? [PRISONER_CLOTHES_OLD] : PRISONER_CLOTHES).findIndex((q) => q[0] === d[i] && q[1] === d[i + 1] && q[2] === d[i + 2]);
    if (k >= 0 && d[i + 3]) { d[i] = to[k][0]; d[i + 1] = to[k][1]; d[i + 2] = to[k][2]; }
  }
  g.putImageData(data, 0, 0);
  return (prisonerCache[key] = c);
}
export const isDoorId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].door);
// looks a PUNCH DOOR LEFT can have (item editor 'Look' list, item field `look`; the first is the default): more will be added
export const DOOR_LOOKS = [['default', 'the normal picture'], ['blocks', '8 black boxes (invisible when open)']];
export const hasDoorLooks = (id) => id === 'punchdoorleft';
export const isPunchDoorId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].punchDoor);
export const isTrapId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].trap);
export const isWindId = (id) => id === 'wind';
export const isLaserId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].laser);
export const isBridgeId = (id) => Boolean(PICKUPS[id] && PICKUPS[id].bridge);
export const isCentredId = (id) => isDoorId(id) || isTrapId(id) || isBridgeId(id); // pictures anchored on their centre, not their feet
export const ITEM_SPRITE_IDS = [...Object.keys(PICKUPS).filter((id) => !PICKUPS[id].sprite), 'card', 'transmitter', 'laserh_fix', 'laserv_fix']; // (the transmitter cannot lie on the floor: its picture is only assets/sprites/menu/transmitter.png)
// weapons can lie on the floor too (the pickup gives the weapon plus `count` rounds); 'explosive' is already above
const WEAPON_PICKUP_COUNT = { pistol: 15, machinegun: 30, mine: 3, grenade: 5, rocket: 3, missile: 3 };
for (const w of WEAPON_LIST) if (!PICKUPS[w.id]) PICKUPS[w.id] = { label: w.label, count: WEAPON_PICKUP_COUNT[w.id] ?? 1 };
// the ones that grow back when you leave the room and come back (everything else is gone for good)
export const REGROWS = new Set(['ammo', 'explosive', 'mine', 'missile', 'rations']);
export const isCardId = (id) => /^card[1-8]$/.test(id);
// every id the item editor can place: items, cards, weapons
export const EDITOR_ITEM_GROUPS = [
  ['Items', Object.keys(PICKUPS).filter((id) => !isCardId(id) && !WEAPON_LIST.some((w) => w.id === id && id !== 'explosive'))],
  ['Weapons', WEAPON_LIST.map((w) => w.id).filter((id) => id !== 'explosive')],
  ['Cards', Object.keys(PICKUPS).filter(isCardId)],
];
// weapon pictures (assets/sprites/weapons/<id>.png, 16 tall, 16 to 32 wide) for WEAPON SELECT
export const WEAPON_SPRITE_IDS = ['pistol', 'machinegun', 'mine', 'grenade', 'rocket', 'missile'];

// what you carry when a new game starts (the cigarettes do nothing for most of the game: equipped, they add time to the final countdown)
export const START_ITEMS = ['cigarettes'];

const sprites = {}; // id -> 16x16 image (set by assets.js)
const menuSprites = {}; // id -> the picture shown in the menus and the right-hand boxes (assets/sprites/menu/<id>.png); falls back to the pick-up picture
export const setMenuSprites = (map) => { for (const k of Object.keys(menuSprites)) delete menuSprites[k]; Object.assign(menuSprites, map); };
export const menuSprite = (id) => menuSprites[id] || itemSprite(id);
export const setItemSprites = (map) => Object.assign(sprites, map);
export const itemSprite = (id) => sprites[id] || (PICKUPS[id] && PICKUPS[id].sprite && sprites[PICKUPS[id].sprite]) || null;

// 16x8 placeholder pictures ('#' light, '+' dark); anything not listed gets a framed letter
const PIX = {
  pistol: ['................', '..############..', '..############..', '..+++##+++++....', '..+##...........', '..+##...........', '..+##...........', '................'],
  machinegun: ['................', '.....##.........', '#############+..', '############+++#', '..+#+..#+.......', '..+#+...#+......', '..+#+...........', '................'],
  mine: ['................', '.....######.....', '...##########...', '..############..', '..############..', '...##########...', '.....######.....', '................'],
  explosive: ['................', '..##########....', '..#++++++++#....', '..#+########+#..', '..#++++++++#....', '..##########....', '................', '................'],
  grenade: ['................', '#########+......', '###########+++..', '#########+..+#..', '....+##+....+#..', '....+##+........', '................', '................'],
  rocket: ['................', '..##########+...', '#############+++', '..##########+...', '....+##+........', '....+##+........', '................', '................'],
  missile: ['................', '..............#.', '............##..', '..........##....', '........##......', '..+###+#........', '.+##+...........', '................'],
  silencer: ['................', '................', '..##############', '..##############', '..##############', '................', '................', '................'],
};

// y = the top of the text line the icon sits beside (the 16x16 pictures are centred on it)
export function drawIcon(ctx, id, x, y, dim = false) {
  const img = menuSprite(id);
  if (img) {
    ctx.save();
    if (dim) ctx.globalAlpha = 0.28;
    ctx.drawImage(img, Math.round(x), Math.round(y) - 4);
    ctx.restore();
    return;
  }
  const rows = PIX[id];
  if (rows) {
    rows.forEach((row, j) => {
      for (let i = 0; i < 16; i++) {
        const c = row[i];
        if (c === '.') continue;
        ctx.fillStyle = dim ? (c === '#' ? '#3a3f4c' : '#262a33') : c === '#' ? '#d8dbe4' : '#8a90a0';
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    });
    return;
  }
  // equipment placeholder: a framed box with the first letter of its name
  ctx.strokeStyle = dim ? '#3a3f4c' : '#9aa0ae';
  ctx.strokeRect(x + 2.5, y + 0.5, 11, 8);
  ctx.fillStyle = dim ? '#3a3f4c' : '#d8dbe4';
  const letter = (EQUIP_LIST.find((e) => e.id === id) || { label: '?' }).label[0];
  drawFont(ctx, letter, x + 4, y, dim ? '#3a3f4c' : '#d8dbe4');
}
