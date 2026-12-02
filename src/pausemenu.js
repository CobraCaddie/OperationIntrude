// ---------------------------------------------------------------------------
// The W menu (or controller button 9): MODE SELECT -> WEAPON / EQUIP. / TRCVR, drawn with the game font.
// The game is frozen while it is open. Up/down/left/right move, Enter / button 1 selects, Esc / button 2 goes
// back (from MODE SELECT it closes the menu), W again closes it from anywhere.
// ---------------------------------------------------------------------------
import { hudNew, hudPanel } from './hudstyle.js?v=mx5f0jo2';
import { SIDE_PAD, GAME_W, GAME_H, KEYS, actionCode } from './config.js?v=mx5f0jo2';
import { PLAYER } from './config.js?v=mx5f0jo2';
import { drawFont, drawFontCentered, fontWidth } from './fontsheet.js?v=mx5f0jo2';
import { WEAPON_LIST, OPTION_LIST, EQUIP_LIST, drawIcon, itemSprite, menuSprite } from './inventory.js?v=mx5f0jo2';
import { MAP_COLORS, roomInfo, colorOf, blinkColor, partnerSpots, visibleRooms, visibleSections, sideInfo, branchDir } from './mapview.js?v=mx5f0jo2';
import { mapRoom, hereColor } from './panels.js?v=mx5f0jo2';

const X0 = SIDE_PAD; // left edge of the game area on the canvas
const WHITE = '#fcfcfc';
const DIM = '#4a4f5c';

// the place of a mode in the list (other code returns to it, e.g. OPTION)
export const modeIndex = (id) => MODES.findIndex((m) => m.id === id);

export function newPauseMenu() {
  return { screen: 'mode', index: 0, sel: null, rects: [] };
}

const MODES = [
  { id: 'weapon', label: 'WEAPON' },
  { id: 'equip', label: 'EQUIP.' },
  { id: 'trcvr', label: 'TRCVR' },
  { id: 'map', label: 'MAP' },
  { id: 'save', label: 'SAVE' },
  { id: 'option', label: 'OPTION' },
  { id: 'main', label: 'MAIN MENU' },
];

// ---- what is owned / selected ---------------------------------------------------------
const owns = (world, id) => world.weapons.includes(id) || world.items.includes(id);
const weaponOn = (world, id) => (id === 'silencer' ? world.suppressed : world.player.armed && (world.flags.weapon || 'pistol') === id);

// the cells of a select screen: { id, x, y, owned, ... } laid out like the pictures
function cells(world, screen) {
  const out = [];
  if (screen === 'weapon') {
    const rowOf = [0, 0];
    for (const w of WEAPON_LIST) {
      const r = rowOf[w.col]++;
      out.push({ id: w.id, label: w.label, x: 6 + w.col * 128, y: 26 + r * 32, w: 118, two: true, owned: owns(world, w.id) });
    }
    OPTION_LIST.forEach((o, i) => out.push({ id: o.id, label: o.label, x: 10, y: 169 + i * 18, w: 118, owned: owns(world, o.id), hidden: !owns(world, o.id) }));
  } else {
    EQUIP_LIST.forEach((e, i) => {
      const col = i < 8 ? 0 : 1;
      const r = i < 8 ? i : i - 8;
      // things you don't have are not drawn, but the cursor still stops on their place
      out.push({ id: e.id, label: e.label, x: 10 + col * 124, y: 28 + r * 18, w: 118, counted: e.counted, owned: owns(world, e.id), hidden: !owns(world, e.id) });
    });
  }
  return out;
}

// weapons: only what you own can be picked; the equipment list lets the cursor rest on every place
const focusable = (list, screen) => (screen === 'equip' ? list : list.filter((c) => c.owned));

function firstFocus(world, screen) {
  const list = focusable(cells(world, screen), screen);
  if (!list.length) return null;
  const cur = list.find((c) => c.owned && (screen === 'weapon' ? weaponOn(world, c.id) : world.flags.equipped === c.id));
  return (cur || list[0]).id;
}

// ---- opening / closing ---------------------------------------------------------------------
function go(world, screen) {
  const m = world.pmenu;
  m.screen = screen;
  m.index = 0;
  m.sel = screen === 'mode' || screen === 'map' ? null : firstFocus(world, screen);
  if (screen === 'map') {
    // opens on the section you are in; left / right scroll through the others you have been to
    const secs = visibleSections(world);
    const here = world.sectionOf(typeof world.room.id === 'string' ? world.mapRoom : world.room.id);
    m.mapSec = secs.includes(here) ? here : secs[0] ?? here;
  }
}

function choose(world, cell) {
  const p = world.player;
  if (cell.id === 'silencer') {
    world.flags.silencerOn = !world.flags.silencerOn;
  } else if (WEAPON_LIST.some((w) => w.id === cell.id)) {
    // every weapon can be equipped (they all fire like the hand gun for now); choosing the one in hand puts it away
    if (weaponOn(world, cell.id)) p.armed = false;
    else {
      world.flags.weapon = cell.id;
      p.armed = true;
    }
  } else if (cell.id === 'transmitter') {
    world.ui.say('PUNCH TO REMOVE IT', 'info', 900, 'warn'); // (it cannot be equipped: punching it in the menu removes it)
  } else if (EQUIP_LIST.some((e) => e.id === cell.id)) {
    world.flags.equipped = world.flags.equipped === cell.id ? null : cell.id;
  } else {
    world.ui.say('NOT USABLE YET', 'error', 900, 'warn');
  }
}

// into WEAPON / EQUIP. (and back out to MODE SELECT) goes through a 30 tick black screen
function activateMode(world, id) {
  if (id === 'trcvr') world.pauseToTransceiver();
  else if (id === 'save') world.openSaveMenu(); // the menu opens over this one and returns here
  else if (id === 'option') world.pauseToOptions();
  else if (id === 'main') world.pauseToTitle();
  else world.startFade(() => go(world, id));
}

function backToMode(world) {
  const from = world.pmenu.screen;
  world.startFade(() => {
    go(world, 'mode');
    world.pmenu.index = from === 'weapon' ? 0 : from === 'map' ? modeIndex('map') : 1;
  });
}

// punch on a ration in the equipment list eats it
function eat(world) {
  const m = world.pmenu;
  const r = world.eatRation();
  m.note = r === 'used' ? 'RATION USED' : r === 'none' ? 'NO RATIONS' : 'LIFE IS FULL';
  m.noteT = 90;
}

// ---- input -------------------------------------------------------------------------------------
function moveFocus(world, dx, dy) {
  const m = world.pmenu;
  const list = focusable(cells(world, m.screen), m.screen);
  const cur = list.find((c) => c.id === m.sel);
  if (!cur) { m.sel = list.length ? list[0].id : null; return; }
  let best = null;
  let bd = Infinity;
  for (const c of list) {
    if (c === cur) continue;
    const vx = c.x - cur.x;
    const vy = c.y - cur.y;
    if (dx && (Math.sign(vx) !== dx)) continue;
    if (dy && (Math.sign(vy) !== dy)) continue;
    // moving along an axis: stay close on the other one
    const d = dx ? Math.abs(vx) + Math.abs(vy) * 3 : Math.abs(vy) + Math.abs(vx) * 3;
    if (d < bd) { bd = d; best = c; }
  }
  if (best) m.sel = best.id;
}

export function pauseMenuUpdate(world) {
  const m = world.pmenu;
  const before = `${m.screen}|${m.index}|${m.sel}`;
  const open = pauseMenuTick(world);
  if (world.pmenu === m && before !== `${m.screen}|${m.index}|${m.sel}`) world.sfx('menuMove'); // the cursor moved
  return open;
}

function pauseMenuTick(world) {
  const m = world.pmenu;
  const inp = world.input;
  const confirm = inp.pressed('Enter') || inp.pressed('PadConfirm');
  const back = inp.pressed('Escape') || inp.pressed('PadBack');
  if (m.screen === 'mode') {
    if (inp.pressed(KEYS.down)) m.index = (m.index + 1) % MODES.length;
    if (inp.pressed(KEYS.up)) m.index = (m.index + MODES.length - 1) % MODES.length;
    if (confirm) activateMode(world, MODES[m.index].id);
    else if (back) world.closePauseMenu();
    return;
  }
  if (m.screen === 'map') {
    const secs = visibleSections(world);
    const at = Math.max(0, secs.indexOf(m.mapSec));
    if (secs.length > 1 && (inp.pressed(KEYS.left) || inp.pressed(KEYS.right))) {
      const d = inp.pressed(KEYS.right) ? 1 : -1;
      m.mapSec = secs[(at + d + secs.length) % secs.length];
      world.sfx('menuMove');
    }
    if (back) backToMode(world);
    return;
  }
  if (inp.pressed(KEYS.left)) moveFocus(world, -1, 0);
  if (inp.pressed(KEYS.right)) moveFocus(world, 1, 0);
  if (inp.pressed(KEYS.up)) moveFocus(world, 0, -1);
  if (inp.pressed(KEYS.down)) moveFocus(world, 0, 1);
  if (confirm) {
    const c = cells(world, m.screen).find((x) => x.id === m.sel);
    if (c && c.owned) choose(world, c);
  } else if (back) {
    backToMode(world);
  } else if (m.screen === 'equip' && m.sel === 'rations' && inp.pressed(KEYS.punch)) {
    eat(world);
  } else if (m.screen === 'equip' && m.sel === 'transmitter' && world.items.includes('transmitter') && inp.pressed(KEYS.punch)) {
    world.useTransmitter(); // punch (like the rations) on it in the menu: it is gone
    m.note = 'TRANSMITTER REMOVED';
    m.noteT = 90;
  }
  if (m.noteT > 0) m.noteT--;
}

export function pauseMenuPointer(world, cx, cy, click) {
  const m = world.pmenu;
  const gx = cx - X0;
  if (m.screen === 'mode') {
    MODES.forEach((it, i) => {
      const r = m.rects[i];
      if (r && gx >= r.x && gx < r.x + r.w && cy >= r.y && cy < r.y + r.h) {
        m.index = i;
        if (click) activateMode(world, it.id);
      }
    });
    return;
  }
  if (m.screen === 'map') return;
  for (const c of cells(world, m.screen)) {
    if (!c.owned && m.screen !== 'equip') continue;
    if (gx >= c.x - 8 && gx < c.x + c.w && cy >= c.y - 2 && cy < c.y + (c.two ? 26 : 14)) {
      m.sel = c.id;
      if (click && c.owned) choose(world, c);
    }
  }
}

// ---- drawing ----------------------------------------------------------------------------------------
// the cursor, as in the options menu (both HUDs): a box behind the item (the HUD NEW panel, or the dark blue fill)
function cursorBox(ctx, x, y, w, two) {
  const bx = x - 6, by = y - 3, bw = w + 8, bh = two ? 27 + 3 : 13;
  if (hudNew()) hudPanel(ctx, bx, by, bw, bh, { tint: 'grey', r: 1, bw: [1, 0, 1] });
  else { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(bx, by, bw, bh); }
}

function star(ctx, x, y) {
  drawFont(ctx, '*', x, y, WHITE);
}

export function drawPauseMenu(ctx, world) {
  const m = world.pmenu;
  if (m.screen === 'mode') {
    // a box in the corner of the frozen game, like the original MODE SELECT
    const bx = X0 + 8;
    const by = 8;
    const w = 8 * 11 + 20;
    const h = 8 + 14 + MODES.length * 12 + 6;
    if (hudNew()) hudPanel(ctx, bx, by, w, h); // HUD NEW: the blue panel
    else {
      ctx.fillStyle = '#000';
      ctx.fillRect(bx, by, w, h);
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
      ctx.strokeRect(bx + 2.5, by + 2.5, w - 5, h - 5);
    }
    drawFont(ctx, 'MODE SELECT', bx + 10, by + 6, WHITE);
    m.rects = [];
    MODES.forEach((it, i) => {
      const y = by + 22 + i * 12;
      m.rects.push({ x: bx - X0 + 8, y: y - 2, w: w - 16, h: 12 });
      if (i === m.index) star(ctx, bx + 8, y);
      drawFont(ctx, it.label, bx + 22, y, WHITE);
    });
    return;
  }
  if (m.screen === 'map') return drawFullMap(ctx, world);
  // WEAPON SELECT / EQUIPMENT SELECT: a full black screen
  if (hudNew()) hudPanel(ctx, X0, 0, GAME_W, GAME_H, { bw: [1, 1, 1] });
  else { ctx.fillStyle = '#000'; ctx.fillRect(X0, 0, GAME_W, GAME_H); }
  drawFontCentered(ctx, m.screen === 'weapon' ? 'WEAPON SELECT' : 'EQUIPMENT SELECT', X0 + GAME_W / 2, 8, WHITE);
  if (m.screen === 'weapon') drawFont(ctx, 'OPTION', X0 + 100, 155, WHITE);
  for (const c of cells(world, m.screen)) {
    const x = X0 + c.x;
    if (c.hidden) {
      if (m.sel === c.id && m.screen === 'equip') cursorBox(ctx, x, c.y, c.w, false); // empty place: only the cursor shows
      continue;
    }
    const col = c.owned ? WHITE : DIM;
    if (m.sel === c.id && (c.owned || m.screen === 'equip')) cursorBox(ctx, x, c.y, c.w, Boolean(c.two)); // (behind the picture and the name)
    const on = c.owned && (m.screen === 'weapon' ? weaponOn(world, c.id) : world.flags.equipped === c.id);
    if (on) star(ctx, x - 2, c.y + 1); // the white star marks what you have equipped (drawn over the cursor box)
    const wide = m.screen === 'weapon'; // weapon pictures are up to 32 px wide, so their names sit further right
    drawIcon(ctx, c.id, x + 8, c.y + (wide ? 4 : 0), !c.owned);
    if (wide && c.label.length > 9 && c.label.includes(' ')) {
      const [a, ...rest] = c.label.split(' ');
      drawFont(ctx, a, x + 44, c.y, col);
      drawFont(ctx, rest.join(' '), x + 44, c.y + 9, col);
    } else drawFont(ctx, c.label, x + (wide ? 44 : 26), c.y, col);
    if (m.screen === 'weapon' && c.id !== 'silencer') {
      const n = c.id === 'pistol' ? world.player.ammo : (world.ammo && world.ammo[c.id]) || 0;
      const txt = String(world.cheat.ammo && c.id === 'pistol' ? 'INF' : n);
      if (c.owned) drawFont(ctx, txt, x + c.w - fontWidth(txt), c.y + 18, col);
    } else if (c.counted && c.owned) {
      const n = String((world.flags.counts && world.flags.counts[c.id]) || 0);
      drawFont(ctx, n, x + c.w - fontWidth(n), c.y, col);
    }
  }
  if (m.screen === 'equip' && m.noteT > 0) drawFont(ctx, m.note, X0 + 10, 183, '#ffd23f'); // (last, and in the free row at the bottom: nothing covers it)
}

// ---- the full-screen map ---------------------------------------------------------------------------
// Same look as the select screens: a black screen with a double frame and the game font. Shows the rooms of
// ONE section that you (or your partner) have been in or looked into with binoculars; left / right scroll
// through the sections you have been to.
function drawFullMap(ctx, world) {
  const m = world.pmenu;
  if (hudNew()) hudPanel(ctx, X0, 0, GAME_W, GAME_H);
  else {
    ctx.fillStyle = '#000';
    ctx.fillRect(X0, 0, GAME_W, GAME_H);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1;
    ctx.strokeRect(X0 + 2.5, 2.5, GAME_W - 5, GAME_H - 5);
    ctx.strokeRect(X0 + 4.5, 4.5, GAME_W - 9, GAME_H - 9);
  }
  drawFontCentered(ctx, 'MAP', X0 + GAME_W / 2, 9, WHITE);
  const secs = visibleSections(world);
  const sec = m.mapSec;
  const title = world.sectionName(sec);
  drawFontCentered(ctx, title, X0 + GAME_W / 2, 21, '#ffd23f');
  if (secs.length > 1) {
    const tw = fontWidth(title);
    drawFont(ctx, '<', X0 + GAME_W / 2 - tw / 2 - 14, 21, WHITE);
    drawFont(ctx, '>', X0 + GAME_W / 2 + tw / 2 + 8, 21, WHITE);
    const of = `${Math.max(1, secs.indexOf(sec) + 1)} OF ${secs.length}`;
    drawFont(ctx, of, X0 + GAME_W - 12 - fontWidth(of), 21, DIM);
    // arrows next to the word MAP: LEFT / RIGHT scroll through the sections
    const mw = fontWidth('MAP');
    const bob = Math.floor(performance.now() / 350) % 2;
    const my = X0 + GAME_W / 2;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(my - mw / 2 - 8 - bob, 9 + 4); ctx.lineTo(my - mw / 2 - 2 - bob, 9 + 0.5); ctx.lineTo(my - mw / 2 - 2 - bob, 9 + 7.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(my + mw / 2 + 8 + bob, 9 + 4); ctx.lineTo(my + mw / 2 + 2 + bob, 9 + 0.5); ctx.lineTo(my + mw / 2 + 2 + bob, 9 + 7.5); ctx.closePath(); ctx.fill();
  }

  const rooms = visibleRooms(world, sec);
  const side = sideInfo(world);
  const nu = hudNew();
  const hereId = world.room && (typeof world.room.id === 'string' ? world.mapRoom : world.room.id);
  if (!rooms.length) {
    drawFontCentered(ctx, 'NOTHING EXPLORED', X0 + GAME_W / 2, 90, DIM);
  } else {
    // fit the explored part of this section into the area between the title and the legend
    const xs = rooms.map((r) => r.pos[0]);
    const ys = rooms.map((r) => r.pos[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const cols = Math.max(...xs) - minX + 1;
    const rowsN = Math.max(...ys) - minY + 1;
    const gap = 2;
    const AW = GAME_W - 24;
    const AH = side ? 122 : 128;
    let cw = Math.floor((AW + gap) / cols) - gap;
    let ch = Math.floor(((AH + gap) / rowsN) - gap);
    cw = Math.min(cw, Math.floor((ch * 4) / 3), 36);
    ch = Math.floor((cw * 3) / 4);
    cw = Math.max(cw, 4);
    ch = Math.max(ch, 3);
    const ox = X0 + Math.round((GAME_W - (cols * (cw + gap) - gap)) / 2);
    const oy = 32 + Math.round((AH - (rowsN * (ch + gap) - gap)) / 2);
    const at = (pos) => [ox + (pos[0] - minX) * (cw + gap), oy + (pos[1] - minY) * (ch + gap)];
    if (nu) { // HUD NEW: the map sits in a dark screen with a faint grid
      ctx.fillStyle = '#070b16'; ctx.fillRect(X0 + 8, 29, GAME_W - 16, AH + 4);
      ctx.fillStyle = '#3a4a78'; ctx.fillRect(X0 + 8, 29, GAME_W - 16, 1); ctx.fillRect(X0 + 8, 29 + AH + 3, GAME_W - 16, 1); ctx.fillRect(X0 + 8, 29, 1, AH + 4); ctx.fillRect(X0 + GAME_W - 9, 29, 1, AH + 4);
      ctx.fillStyle = '#141c33';
      for (let gx = X0 + 12; gx < X0 + GAME_W - 12; gx += 8) for (let gy = 34; gy < 29 + AH; gy += 8) ctx.fillRect(gx, gy, 1, 1);
    }
    // lines between rooms you walked between
    ctx.fillStyle = nu ? '#b8c4e0' : MAP_COLORS.link;
    for (const key of world.mapLinks) {
      const [a, b] = key.split('-').map(Number);
      const pa = world.mapPos.get(a);
      const pb = world.mapPos.get(b);
      if (!pa || !pb || world.sectionOf(a) !== sec || world.sectionOf(b) !== sec) continue;
      if (Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) !== 1) continue;
      const [ax, ay] = at(pa);
      const [bx, by] = at(pb);
      if (pa[0] !== pb[0]) ctx.fillRect(Math.min(ax, bx) + cw, ay + Math.floor(ch / 2), gap, nu ? 2 : 1);
      else ctx.fillRect(ax + Math.floor(cw / 2), Math.min(ay, by) + ch, nu ? 2 : 1, gap);
    }
    const blink = blinkColor();
    const dot = cw >= 14 ? 2 : 1;
    for (const { id, pos, seen } of rooms) {
      const [cx, cy] = at(pos);
      if (seen) {
        const info = roomInfo(world, id);
        const isHere = id === hereId;
        const col = colorOf(info.kind, isHere && !side);
        if (nu) mapRoom(ctx, cx, cy, cw, ch, col, isHere);
        else { ctx.fillStyle = col; ctx.fillRect(cx, cy, cw, ch); }
        if (!nu && side && isHere) { ctx.strokeStyle = '#fff'; ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1); }
        if (info.kind === 'item' && !(isHere && !side)) drawRoomItems(ctx, side && isHere ? info.own : info.items, cx, cy, cw, ch); // (in its side room the parent shows only its OWN items: the side room's are on the branch tile)
        ctx.fillStyle = blink;
        for (const [fx, fy] of (side && isHere ? [] : info.guards)) ctx.fillRect(cx + Math.floor(fx * (cw - dot + 1)), cy + Math.floor(fy * (ch - dot + 1)), dot, dot);
      } else {
        ctx.strokeStyle = MAP_COLORS.outline;
        ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
      }
    }
    if (side && hereId != null && world.mapPos.get(hereId) && world.sectionOf(hereId) === sec) { // the branch: the side room hangs off the room you came in from
      const dir = branchDir(world, hereId, sec); // null: every side has a room, the tile becomes a badge in the parent's bottom-right corner
      const [px, py] = at(world.mapPos.get(hereId));
      const hasIt = side.items.length > 0;
      const bw = Math.max(5, Math.floor(cw * (hasIt ? 0.8 : 0.55))), bh = Math.max(5, Math.floor(ch * (hasIt ? 0.7 : 0.55)));
      let bx = px + cw - bw - 1, by = py + ch - bh - 1;
      if (dir) {
        ctx.fillStyle = nu ? '#b8c4e0' : MAP_COLORS.link;
        if (dir[0]) { bx = px + (dir[0] > 0 ? cw + gap : -bw - gap); by = py + Math.floor((ch - bh) / 2); ctx.fillRect(Math.min(bx, px) + (dir[0] > 0 ? cw : bw), py + Math.floor(ch / 2), gap, 1); }
        else { bx = px + Math.floor((cw - bw) / 2); by = py + (dir[1] > 0 ? ch + gap : -bh - gap); ctx.fillRect(px + Math.floor(cw / 2), Math.min(by, py) + (dir[1] > 0 ? ch : bh), 1, gap); }
      }
      const on = Math.floor(performance.now() / 300) % 2 === 0;
      ctx.fillStyle = on ? '#ffd23f' : '#fff'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = side.color; ctx.fillRect(bx, by, bw, bh);
      if (hasIt && bw >= 16) { // the side room's items next to the letter, on a blue patch (the colour of an item room)
        ctx.fillStyle = MAP_COLORS.item; ctx.fillRect(bx + Math.floor(bw / 2), by, bw - Math.floor(bw / 2), bh);
        drawFontCentered(ctx, side.kind, bx + bw / 4, by + Math.floor((bh - 7) / 2), '#000');
        drawRoomItems(ctx, side.items, bx + Math.floor(bw / 2), by, bw - Math.floor(bw / 2), bh);
      } else drawFontCentered(ctx, side.kind, bx + bw / 2, by + Math.floor((bh - 7) / 2), '#000');
      ctx.fillStyle = blink;
      for (const [fx, fy] of side.guards) ctx.fillRect(bx + Math.floor(fx * (bw - 1)), by + Math.floor(fy * (bh - 1)), 2, 2);
    }
    for (const sp of partnerSpots(world)) {
      const pos = world.mapPos.get(sp.room);
      if (!pos || world.sectionOf(sp.room) !== sec || !world.visited.has(sp.room)) continue;
      const [cx, cy] = at(pos);
      const px = cx + Math.floor(sp.fx * (cw - dot + 1));
      const py = cy + Math.floor(sp.fy * (ch - dot + 1));
      ctx.fillStyle = '#000';
      ctx.fillRect(px - 1, py - 1, dot + 2, dot + 2);
      ctx.fillStyle = MAP_COLORS.partner;
      ctx.fillRect(px, py, dot, dot);
    }
  }
  if (side) drawFontCentered(ctx, `${side.kind === 'I' ? 'I ROOM' : 'TRUCK ROOM'} - THE FLASHING TILE`, X0 + GAME_W / 2, 156, side.color);
  // legend
  const key = (x, y, color, text) => {
    ctx.fillStyle = color;
    ctx.fillRect(X0 + x, y + 1, 7, 6);
    drawFont(ctx, text, X0 + x + 11, y, WHITE);
  };
  key(12, 166, MAP_COLORS.here, 'HERE');
  key(70, 166, MAP_COLORS.enemy, 'GUARD');
  key(140, 166, MAP_COLORS.item, 'ITEM');
  key(12, 177, MAP_COLORS.clear, 'CLEAR');
  key(70, 177, MAP_COLORS.partner, 'ALLY');
  ctx.fillStyle = blinkColor();
  ctx.fillRect(X0 + 140, 179, 3, 3);
  drawFont(ctx, 'GUARD NOW', X0 + 151, 177, WHITE);
}

// the pictures of the items a blue room holds (at most 4), shrunk to fit the square
function drawRoomItems(ctx, ids, x, y, w, h) {
  const imgs = ids.map((id) => menuSprite(id)).filter(Boolean);
  if (!imgs.length) return;
  const cols = imgs.length === 1 ? 1 : 2;
  const rows = Math.ceil(imgs.length / cols);
  const s = Math.floor(Math.min((w - 2) / cols, (h - 2) / rows, 16));
  if (s < 3) return;
  const ox = x + Math.floor((w - s * cols) / 2);
  const oy = y + Math.floor((h - s * rows) / 2);
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  imgs.forEach((img, i) => ctx.drawImage(img, ox + (i % cols) * s, oy + Math.floor(i / cols) * s, s, s));
  ctx.imageSmoothingEnabled = smooth;
}
