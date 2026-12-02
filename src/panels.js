// ---------------------------------------------------------------------------
// The two info boxes beside the play area (SIDE_PAD wide each).
//   left : health, rank, ammo, kills, alerts, debug buttons (infinite health / ammo, difficulty)
//   right: weapon button, items, cards, guard alert indicator, map of visited rooms
// Everything is drawn in canvas pixels; buttons register themselves in world.buttons each
// frame and are clicked through handlePanelClick (mouse).
// ---------------------------------------------------------------------------
import { GAME_W, GAME_H, SIDE_PAD, RULES, TICK_RATE } from './config.js?v=mx5fgtzh';
import { fmtClock } from './scores.js?v=mx5fgtzh';
import { drawText, drawTextCentered } from './font.js?v=mx5fgtzh';
import { clamp } from './util.js?v=mx5fgtzh';
import { drawIcon, itemSprite, menuSprite } from './inventory.js?v=mx5fgtzh';
import { drawFont, drawFontCentered } from './fontsheet.js?v=mx5fgtzh';
import { callLight } from './transceiver.js?v=mx5fgtzh';
import { hudNew, hudPanel, HUD_SIDE, HUD_BTN } from './hudstyle.js?v=mx5fgtzh';
import { MAP_COLORS, roomInfo, colorOf, blinkColor, partnerSpots, visibleRooms, sideInfo, branchDir } from './mapview.js?v=mx5fgtzh';

const W = SIDE_PAD;
const LINE = '#ffffff';

export const MAP_CELL = { w: 7, h: 5, pitchX: 9, pitchY: 7, cols: 4, rows: 5 }; // (the bottom of the box is kept free for the CALL flasher)

const STAR = ['00100', '01110', '11111', '01110', '01010'];

function frame(ctx, x0) {
  if (hudNew()) { hudPanel(ctx, x0, 0, W, GAME_H, { bw: HUD_SIDE }); return; }
  ctx.fillStyle = '#000';
  ctx.fillRect(x0, 0, W, GAME_H);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, 0.5, W - 1, GAME_H - 1);
}

function label(ctx, text, x, y, color = '#9aa7c0') {
  drawFont(ctx, text, x, y, color);
}

function button(ctx, world, x, y, w, h, lines, { active = false, onClick } = {}) {
  if (hudNew()) { // HUD NEW: a small panel (green when it is on)
    hudPanel(ctx, x, y, w, h, { tint: active ? 'green' : 'grey', r: 1, bw: HUD_BTN });
    let ty2 = y + Math.round((h - lines.length * 8) / 2);
    for (const l of lines) { drawFontCentered(ctx, l, x + w / 2, ty2, active ? '#b8ffc8' : '#f8f8f8'); ty2 += 8; }
    if (onClick) world.buttons.push({ x, y, w, h, onClick });
    return;
  }
  ctx.fillStyle = active ? '#12361c' : '#15151f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = active ? '#4cff7a' : '#8a93a8';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const total = lines.length * 8;
  let ty = y + Math.round((h - total) / 2);
  for (const l of lines) {
    drawFontCentered(ctx, l, x + w / 2, ty, active ? '#b8ffc8' : '#e6ebf5');
    ty += 8;
  }
  if (onClick) world.buttons.push({ x, y, w, h, onClick });
}

function star(ctx, x, y, color) {
  ctx.fillStyle = color;
  STAR.forEach((row, j) => [...row].forEach((c, i) => c === '1' && ctx.fillRect(x + i, y + j, 1, 1)));
}

function drawFist(ctx, x, y) {
  ctx.fillStyle = '#f8c088';
  ctx.fillRect(x + 2, y + 1, 9, 6);
  ctx.fillRect(x + 11, y + 2, 2, 4);
  ctx.fillStyle = '#c86838';
  for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 2, y + 1, 1, 3); // knuckle lines
  ctx.fillRect(x + 1, y + 3, 1, 3);
}

export function drawPistol(ctx, x, y) {
  ctx.fillStyle = '#9aa0ae';
  ctx.fillRect(x + 1, y + 1, 12, 3); // slide
  ctx.fillStyle = '#6a7080';
  ctx.fillRect(x + 1, y + 4, 8, 1);
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(x + 2, y + 4, 3, 5); // grip
  ctx.fillStyle = '#20232c';
  ctx.fillRect(x + 6, y + 4, 2, 1); // trigger guard
  ctx.fillStyle = '#d8dbe4';
  ctx.fillRect(x + 12, y + 1, 1, 1);
}

// All the text in the side boxes uses the 8x8 game font (a letter is 8 px wide, so a box holds 4 letters
// a line; the words below are shortened to fit).
const WHITE = '#fcfcfc';
const GREY = '#9aa7c0';
const DIFF_SHORT = { easy: 'EASY', normal: 'NORM', hard: 'HARD', extreme: 'XTRM' };

// ------------------------------------------------------------------ left box
function drawLeft(ctx, world) {
  frame(ctx, 0);
  const p = world.player;
  const x = 3;
  const nu = hudNew();
  if (nu) { ctx.save(); ctx.translate(0, 1); } // (the new border is 3 px thick: the stats sit one pixel lower)
  label(ctx, 'LIFE', x, 2);
  const n = Math.max(1, p.hpMax);
  const pitch = Math.max(1, Math.min(5, Math.floor((W - 6) / n))); // a unit is 5 px wide at most; with lots of health it shrinks to 1 px
  const uw = pitch >= 3 ? pitch - 1 : pitch; // (a 1 px gap between units only while they are wide enough)
  for (let i = 0; i < n; i++) {
    const hx = x + i * pitch;
    ctx.fillStyle = '#442';
    ctx.fillRect(hx, 12, uw, 5);
    const part = Math.round(uw * clamp(p.hp - i, 0, 1));
    if (part > 0) {
      ctx.fillStyle = world.cheat.hp ? '#ffd23f' : '#e04040';
      ctx.fillRect(hx, 12, part, 5);
    }
  }

  label(ctx, 'RANK', x, 20);
  for (let i = 0; i < Math.max(1, world.rank); i++) star(ctx, x + i * 7, 30, '#ffd23f');

  label(ctx, 'AMMO', x, 37);
  const wpn = world.flags.weapon || 'pistol';
  const ammoN = wpn === 'mine' ? (world.ammo.mine || 0) : wpn === 'explosive' ? (world.ammo.explosive || 0) : wpn === 'missile' ? (world.ammo.missile || 0) : wpn === 'grenade' ? (world.ammo.grenade || 0) : wpn === 'machinegun' ? (world.ammo.machinegun || 0) : p.ammo;
  const ammo = world.cheat.ammo ? 'INF' : String(ammoN);
  drawFont(ctx, ammo, x, 45, !world.cheat.ammo && ammoN <= 0 ? '#ff5a5a' : WHITE);

  label(ctx, 'KILL', x, 55);
  drawFont(ctx, String(world.kills), x, 63, WHITE);
  label(ctx, 'ALRT', x, 73);
  drawFont(ctx, String(world.alertCount), x, 81, world.hudAlert() ? '#ff6a4a' : WHITE);

  if (nu) ctx.restore();
  const bw = W - 6;
  button(ctx, world, 3, 91, bw, 12, ['SAVE'], { onClick: () => world.openSaveMenu() });
  // debug buttons: one line of 4 letters each, 11 px tall every 12 px (room for 7 of them below SAVE; one place is still free)
  const dbg = [
    ['LIFE', { active: world.cheat.hp, onClick: () => (world.cheat.hp = !world.cheat.hp) }], // infinite life
    ['AMMO', { active: world.cheat.ammo, onClick: () => (world.cheat.ammo = !world.cheat.ammo) }], // infinite ammo
    [DIFF_SHORT[RULES.name] || RULES.name.toUpperCase().slice(0, 4), { onClick: () => world.cycleDifficulty() }], // the difficulty (click = next one)
    ['MENU', { onClick: () => !world.busy && world.toTitle() }], // back to the title screen
    ['REDO', { onClick: () => world.restartRoom() }], // restart the room
    ['BLND', { active: world.cheat.blind, onClick: () => (world.cheat.blind = !world.cheat.blind) }], // guards are blind: no vision cone, no alert by touch (shots / attacks still alert them)
  ];
  dbg.forEach(([text, opts], i) => button(ctx, world, 3, 105 + i * 12, bw, 11, [text], opts));

  // the clock, in the small system font, in the free place at the bottom (OPTIONS -> HUD TIME: play time or total time)
  const total = world.hudClock === 'total';
  const cy = nu ? 177 : 179;
  drawTextCentered(ctx, total ? 'TOTAL TIME' : 'PLAY TIME', W / 2, cy, nu ? '#a8b4d8' : '#7f8aa3');
  drawTextCentered(ctx, fmtClock((total ? world.totalTicks : world.runTicks) / TICK_RATE), W / 2, cy + 6, nu ? '#f8f8f8' : '#e6ebf5');
}

// ----------------------------------------------------------------- right box
// Each box has its word inside it at the top; the picture sits under the word.
function box(ctx, x, y, w, h, word) {
  if (hudNew()) { hudPanel(ctx, x, y, w, h, { tint: 'grey', r: 1, bw: HUD_BTN }); if (word) drawFont(ctx, word, x + 3, y + 3, '#f8f8f8'); return; }
  ctx.strokeStyle = '#5a6278';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (word) drawFont(ctx, word, x + 3, y + 2, GREY);
}

function drawRight(ctx, world) {
  const x0 = SIDE_PAD + GAME_W;
  frame(ctx, x0);
  const x = x0 + 3;
  const bw = W - 6;
  const p = world.player;

  // weapon button (click = draw / holster, same as E)
  button(ctx, world, x, 3, bw, 30, [], { onClick: () => p.toggleWeapon(world) });
  drawFontCentered(ctx, 'WPN', x0 + W / 2, 5, '#e6ebf5');
  // the equipped weapon's picture at its own size (they are at most 32 px wide); NONE when unarmed
  const wimg = p.armed ? menuSprite(world.flags.weapon || 'pistol') : null;
  if (wimg) ctx.drawImage(wimg, x0 + Math.round((W - wimg.width) / 2), 16);
  else if (p.armed) drawPistol(ctx, x0 + Math.round((W - 14) / 2), 19);
  else drawFontCentered(ctx, 'NONE', x0 + W / 2, 19, GREY);

  box(ctx, x, 36, bw, 30, 'ITEM');
  const eq = world.flags && world.flags.equipped;
  if (eq) {
    const img = menuSprite(eq);
    if (img) ctx.drawImage(img, x + Math.round((bw - 16) / 2), 47);
    else drawIcon(ctx, eq, x + Math.round((bw - 16) / 2), 51);
  }

  // cards: the word, the card picture at full size, then the numbers of the cards you hold (1-8)
  box(ctx, x, 69, bw, 47, 'CARD');
  const cardImg = menuSprite('card');
  if (cardImg) ctx.drawImage(cardImg, x + Math.round((bw - 16) / 2), 80);
  const cards = (world.flags && world.flags.cards) || [];
  // each card has its own place (1-4 on the top row, 5-8 below); cards you don't have leave a blank
  cards.forEach((n) => drawFont(ctx, String(n), x + 3 + ((n - 1) % 4) * 8, 98 + Math.floor((n - 1) / 4) * 8, '#ffd23f'));

  // are the guards alerted?
  const on = world.hudAlert(); // (not during a guard's grace period)
  const flash = on && Math.floor(performance.now() / 250) % 2 === 0;
  ctx.fillStyle = on ? (flash ? '#ff3b3b' : '#8a1f1f') : '#1f6b35';
  ctx.fillRect(x, 119, bw, 10);
  drawFontCentered(ctx, on ? 'ALRT' : 'SAFE', x0 + W / 2, 120, '#fff');

  const mapSec = world.room ? world.sectionOf(typeof world.room.id === 'string' ? world.mapRoom : world.room.id) : 1;
  box(ctx, x, 132, bw, 47, 'MAP');
  if (mapSec > 1) if (mapSec < 10) drawFont(ctx, String(mapSec), x + bw - 10, 134, '#ffd23f'); else drawFont(ctx, String(mapSec), x + bw - 18, 141, '#ffd23f'); // (two digits do not fit beside the word: under it, on the right) // which section's map this is
  drawMap(ctx, world, x, 132);

  // CALL: flashes while the phone rings, stays lit after the 5th ring, gone once you answer (open the transceiver)
  const light = callLight(world);
  if (light) drawFontCentered(ctx, 'CALL', x0 + W / 2, 182, '#ff3b3b');
}

// HUD NEW: a room on the map is a small lit tile: a dark outline, a light top edge, the colour, a darker bottom edge
export const MAP_HERE = { lo: 64, hi: 168, periodMs: 1500 }; // the outline of the room you are in (HUD NEW map): it fades between two greys (smooth cosine, one cycle per periodMs)
export function hereColor() { const v = Math.round(MAP_HERE.lo + (MAP_HERE.hi - MAP_HERE.lo) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (performance.now() % MAP_HERE.periodMs) / MAP_HERE.periodMs))); return `rgb(${v},${v},${v})`; }
const mapRgb = new Map(); // colour string -> [r, g, b] (worked out once: reading a pixel back from a canvas every frame for every map room stalled the game, and so the sound)
function rgbOf(color) {
  let c = mapRgb.get(color);
  if (!c) {
    const t = document.createElement('canvas'); t.width = t.height = 1;
    const g = t.getContext('2d', { willReadFrequently: true }); g.fillStyle = color; g.fillRect(0, 0, 1, 1);
    c = [...g.getImageData(0, 0, 1, 1).data];
    mapRgb.set(color, c);
  }
  return c;
}
export function mapRoom(ctx, x, y, w, h, color, here) {
  const [r, gg, b] = rgbOf(color);
  const mix = (k) => `rgb(${Math.round(Math.min(255, k > 1 ? r + (255 - r) * (k - 1) : r * k))},${Math.round(Math.min(255, k > 1 ? gg + (255 - gg) * (k - 1) : gg * k))},${Math.round(Math.min(255, k > 1 ? b + (255 - b) * (k - 1) : b * k))})`;
  ctx.fillStyle = '#080800'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = mix(0.62); ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = mix(1.45); ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2);
  ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, w - 3, h - 3);
  if (here) { ctx.fillStyle = hereColor(); ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); }
}

// the grid of rooms inside the MAP box (the box and its word are drawn by drawRight); my = top of the box
function drawMap(ctx, world, mx, my) {
  const { w, h, pitchX, pitchY, cols, rows } = MAP_CELL;
  my += 10;
  // truck / interior rooms never move you on the map: the marker stays on the last normal room
  const hereId = world.room && (typeof world.room.id === 'string' ? world.mapRoom : world.room.id);
  const cur = hereId != null && world.mapPos.get(hereId);
  if (!cur) return;
  const sec = world.sectionOf(hereId); // only the rooms of this section
  const ox = cur[0] - Math.floor((cols - 1) / 2);
  const oy = cur[1] - Math.floor((rows - 1) / 2);
  const cell = (gx, gy) => [mx + 2 + (gx - ox) * pitchX, my + 2 + (gy - oy) * pitchY];
  const inWin = (gx, gy) => gx >= ox && gx < ox + cols && gy >= oy && gy < oy + rows;

  const nu = hudNew();
  // connections between visited rooms
  ctx.fillStyle = nu ? '#b8c4e0' : '#7a8399';
  for (const key of world.mapLinks) {
    const [a, b] = key.split('-').map(Number);
    const pa = world.mapPos.get(a);
    const pb = world.mapPos.get(b);
    if (!pa || !pb || world.sectionOf(a) !== sec || world.sectionOf(b) !== sec || !inWin(...pa) || !inWin(...pb)) continue;
    if (Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) !== 1) continue;
    const [ax, ay] = cell(...pa);
    const [bx, by] = cell(...pb);
    if (pa[0] !== pb[0]) { ctx.fillRect(Math.min(ax, bx) + w, ay + 2, pitchX - w, 1); if (nu) { ctx.fillStyle = '#080800'; ctx.fillRect(Math.min(ax, bx) + w, ay + 3, pitchX - w, 1); ctx.fillStyle = '#b8c4e0'; } }
    else { ctx.fillRect(ax + 3, Math.min(ay, by) + h, 1, pitchY - h); if (nu) { ctx.fillStyle = '#080800'; ctx.fillRect(ax + 4, Math.min(ay, by) + h, 1, pitchY - h); ctx.fillStyle = '#b8c4e0'; } }
  }
  const blink = blinkColor();
  const side = sideInfo(world); // in a truck / interior room: the parent keeps its own colour, a branch tile is you
  for (const { id, pos, seen } of visibleRooms(world, sec)) {
    if (!inWin(...pos)) continue;
    const [cx, cy] = cell(...pos);
    if (seen) {
      const info = roomInfo(world, id);
      const col = colorOf(info.kind, id === hereId && !side); // yellow here, maroon guards, blue item, green nothing
      if (nu) mapRoom(ctx, cx, cy, w, h, col, id === hereId);
      else { ctx.fillStyle = col; ctx.fillRect(cx, cy, w, h); if (side && id === hereId) { ctx.fillStyle = '#fff'; ctx.fillRect(cx, cy, w, 1); ctx.fillRect(cx, cy + h - 1, w, 1); ctx.fillRect(cx, cy, 1, h); ctx.fillRect(cx + w - 1, cy, 1, h); } }
      ctx.fillStyle = blink; // a living guard: his place, blinking
      if (!(side && id === hereId)) for (const [fx, fy] of info.guards) ctx.fillRect(cx + Math.floor(fx * w), cy + Math.floor(fy * h), 1, 1);
    } else {
      ctx.strokeStyle = MAP_COLORS.outline; // seen through binoculars only
      ctx.strokeRect(cx + 0.5, cy + 0.5, w - 1, h - 1);
    }
  }
  if (side) { // the branch: a small tile hanging off the room you came in from, in its own colour (cyan I, orange T), flashing yellow
    const dir = branchDir(world, hereId, sec); // null: all four sides have a room, so the tile sits as a badge inside the parent's corner
    const [px, py] = cell(...cur);
    const bw = dir ? 5 : 4, bh = 3;
    let bx = px + w - bw, by = py + h - bh - 1;
    if (dir) {
      const lk = nu ? '#b8c4e0' : '#7a8399';
      ctx.fillStyle = lk;
      if (dir[0]) { bx = px + (dir[0] > 0 ? w + 1 : -bw - 1); by = py + Math.floor((h - bh) / 2); ctx.fillRect(dir[0] > 0 ? px + w : px - 1, py + Math.floor(h / 2), 1, 1); }
      else { bx = px + Math.floor((w - bw) / 2); by = py + (dir[1] > 0 ? h + 1 : -bh - 1); ctx.fillRect(px + Math.floor(w / 2), dir[1] > 0 ? py + h : py - 1, 1, 1); }
    }
    const on = Math.floor(performance.now() / 300) % 2 === 0;
    ctx.fillStyle = on ? '#ffd23f' : '#fff'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = side.color; ctx.fillRect(bx, by, bw, bh);
    if (side.items.length) { ctx.fillStyle = MAP_COLORS.item; ctx.fillRect(bx + Math.floor(bw / 2) - 0, by + 1, bw > 4 ? 2 : 1, 1); } // an item in the side room: a blue pixel pair in its middle
    ctx.fillStyle = blink;
    for (const [fx, fy] of side.guards) ctx.fillRect(bx + Math.floor(fx * bw), by + Math.floor(fy * bh), 1, 1);
  }
  ctx.fillStyle = MAP_COLORS.partner; // the co-op partner
  for (const sp of partnerSpots(world)) {
    const pos = world.mapPos.get(sp.room);
    if (!pos || world.sectionOf(sp.room) !== sec || !inWin(...pos) || !world.visited.has(sp.room)) continue;
    const [cx, cy] = cell(...pos);
    ctx.fillRect(cx + Math.floor(sp.fx * w), cy + Math.floor(sp.fy * h), 1, 1);
  }
}

export function drawPanels(ctx, world) {
  world.buttons = [];
  if (!SIDE_PAD) return;
  drawLeft(ctx, world);
  drawRight(ctx, world);
}

// canvas pixel -> button
export function handlePanelClick(world, cx, cy) {
  for (const b of world.buttons || []) {
    if (cx >= b.x && cx < b.x + b.w && cy >= b.y && cy < b.y + b.h) {
      b.onClick();
      return true;
    }
  }
  return false;
}
