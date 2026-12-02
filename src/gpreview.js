// OPTIONS > GAMEPLAY: the animated PREVIEW window beside the list.
// Everything here is only drawn: no game state is touched (nothing is collected, rescued, saved or shot). The pictures
// come from rooms we already have, drawn on their own; the people in them are separate Player objects.
import { Player } from './player.js?v=mx5g0ii5';
import { itemSprite, menuSprite, PICKUPS, prisonerImage, PRISONER_FRAME_TICKS, RANK_POINTS_PER_RANK } from './inventory.js?v=mx5g0ii5';
import { offsetOf } from './anims.js?v=mx5g0ii5';
import { hudNew, hudPanel, HUD_BTN } from './hudstyle.js?v=mx5g0ii5';
import { drawFont, drawFontCentered, fontWidth } from './fontsheet.js?v=mx5g0ii5';
import { drawTextCentered } from './font.js?v=mx5g0ii5';
import { fmtClock } from './scores.js?v=mx5g0ii5';
import { trapFloor, trapBricks } from './trapart.js?v=mx5g0ii5';
import { RULES } from './config.js?v=mx5g0ii5';
import { drawTextBox } from './textbox.js?v=mx5g0ii5';
import { TEXT, ROOM_TRANSITION_TICKS } from './config.js?v=mx5g0ii5';
import { rectsOverlap } from './util.js?v=mx5g0ii5';
import { parseScript } from './script.js?v=mx5g0ii5';
import { sharedLines } from './sharedtext.js?v=mx5g0ii5';
import { scriptLines } from './versions.js?v=mx5g0ii5';

const BAR = { info: '#233a6e', ok: '#1b7a30', error: '#a32020' };
const ROOM_IDS = [2, 7, 10, 14, 't3', 't6', 'i3'];
let pv = null, loading = false;

export function ensureGpPreview(world) {
  if ((pv && pv.world === world) || loading) return;
  loading = true;
  (async () => {
    try {
      const rooms = {};
      for (const id of ROOM_IDS) rooms[id] = await world.getRoom(id);
      pv = { world, rooms, player: new Player() };
    } catch { /* no preview */ }
    loading = false;
  })();
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// the message bar of the game (UI.draw) inside the preview; with the messages off nothing is drawn at all
function bar(ctx, r, text, kind, on) {
  if (!on) return;
  ctx.fillStyle = BAR[kind] || BAR.info; ctx.fillRect(r.x, r.y, r.w, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(r.x, r.y + 9, r.w, 1);
  drawTextCentered(ctx, text, r.x + r.w / 2, r.y + 2, '#fff', '#000');
}

function caption(ctx, r, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(r.x, r.y + r.h - 10, r.w, 10);
  drawTextCentered(ctx, text, r.x + r.w / 2, r.y + r.h - 8, '#c8d0e0', '#000');
}

// a room picture cropped into the preview; fn draws things in room coordinates
function scene(ctx, world, r, room, crop, fn) {
  if (!room || !room.bg || !world.sprites || !world.sprites.player) return;
  const pw = Object.create(world);
  pw.room = room;
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  ctx.translate(r.x - crop[0], r.y - crop[1]);
  ctx.drawImage(world.roomPic(room), 0, 0);
  if (fn) fn(pw);
  ctx.restore();
}

function person(ctx, pw, x, y, facing, walking, anim, armed = false) {
  const p = pv.player;
  p.x = x; p.y = y; p.facing = facing; p.walking = walking; p.armed = armed; p.dead = false;
  p.anim = anim;
  try { p.draw(ctx, pw); } catch { /* sprites still loading */ }
}

function item(ctx, id, x, y) {
  const img = itemSprite(id);
  if (!img) return;
  const [ix, iy] = offsetOf(`prop/item/${id}`);
  ctx.drawImage(img, Math.round(x - img.width / 2) + ix, Math.round(y) - img.height + 4 + iy);
}

const TICK = 1000 / 60; // one game tick in ms
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const paths = new Map();
// Walk a real Player through a real room, one tick at a time (speed and walls exactly as in the game), holding one direction.
// trigger(p, pw, tick) returns true on the first tick that counts (a pickup, a door touched, a warp reached).
function walkPath(key, pw, x, y, dir, ticks, trigger) {
  let c = paths.get(key);
  if (c) return c;
  const p = new Player();
  p.x = x; p.y = y; p.facing = dir; p.armed = false;
  const [dx, dy] = DIRV[dir];
  const pts = [], c2 = { pts, trig: -1 };
  for (let i = 0; i < ticks; i++) {
    pts.push({ x: p.x, y: p.y });
    if (c2.trig < 0 && trigger && trigger(p, pw, i)) { c2.trig = i; if (trigger.stop) break; }
    p.move(pw, dx, dy);
  }
  paths.set(key, c2);
  return c2;
}
const roomWorld = (world, room) => { const pw = Object.create(world); pw.room = room; return pw; };
const itemOf = (room, id) => (room.items || []).find((i) => i.id === id);
// the lines of an item's first text window, as the game reads them (shared texts too)
const textLines = (it) => {
  const st = parseScript(it.text || '').steps.find((x) => x.op === 'text' || x.op === 'bosstext');
  const l = scriptLines((sharedLines(st && st.ref) || (st && st.lines) || []).slice(0, TEXT.rows)).slice(0, TEXT.rows);
  while (l.length < TEXT.rows) l.push('');
  return l;
};

// ---- the scenes (t = ms into this scene) -------------------------------------------------------------------------
const SCENES = {
  script(ctx, world, r) {
    scene(ctx, world, r, pv.rooms[2], [64, 50]);
    const win = (text, y) => {
      const w = fontWidth(text) + 12, x = r.x + Math.round((r.w - w) / 2);
      if (hudNew()) hudPanel(ctx, x - 2, y - 2, w + 4, 22);
      else { ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, w + 4, 22); ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x, y, w, 18); ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 2, w - 4, 14); }
      drawFont(ctx, text, x + 6, y + 5, '#fcfcfc');
    };
    win('I FEEL ASLEEP!!', r.y + 8);
    win('I FELL ASLEEP!', r.y + 40);
    caption(ctx, r, 'EXAMPLE: ROOM 2 GUARD');
  },

  loops(ctx, world, r, t, on) {
    // room 7's left road: walk left to the edge. ON: the real warp (left edge -> x 247) with the real black screen, then the right road.
    // OFF: the warp does nothing and he walks on the spot against the edge.
    const room = pv.rooms[7], pw = roomWorld(world, room), Y = 92;
    const L = walkPath(on ? 'loopL1' : 'loopL0', pw, 62, Y, 'left', on ? 400 : 700, on ? Object.assign((p) => p.box()[0] <= 0, { stop: true }) : null);
    const R = walkPath('loopR', pw, 247, Y, 'left', 400, null);
    const tick = t / TICK, black = ROOM_TRANSITION_TICKS;
    let pts = L.pts, i = Math.floor(tick), crop = [0, 48], anim = i, dark = false;
    if (on && L.trig >= 0) {
      if (i > L.trig + black) { pts = R.pts; i -= L.trig + black; crop = [134, 48]; anim = i; }
      else if (i > L.trig) dark = true;
    }
    i = Math.min(i, pts.length - 1);
    scene(ctx, world, r, room, crop, (pw2) => { if (!dark) person(ctx, pw2, pts[i].x, pts[i].y, 'left', true, anim); });
    if (dark) { ctx.fillStyle = '#000'; ctx.fillRect(r.x, r.y, r.w, r.h); }
    if (on && L.trig >= 0 && t > (L.trig + black + 80) * TICK) { const f = clamp01((t - (L.trig + black + 80) * TICK) / 300); ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(r.x, r.y, r.w, r.h); } // (back to the start for the next round)
    caption(ctx, r, on ? 'THE EDGE WARPS ACROSS' : 'STUCK: THE EDGE DOES NOTHING');
  },

  clock(ctx, world, r, t) {
    const total = world.hudClock === 'total';
    const k = (t / 1000) % 8, playing = k < 4;
    const playS = 750 + (playing ? k : 4), totalS = 912 + k; // the play clock stops while a menu is open; the total clock does not
    drawFontCentered(ctx, playing ? 'PLAYING' : 'MENU OPEN', r.x + r.w / 2, r.y + 6, playing ? '#7fd99a' : '#ff9a4a');
    const bx = r.x + Math.round((r.w - 76) / 2), by = r.y + 20;
    if (hudNew()) hudPanel(ctx, bx, by, 76, 30, { tint: 'blue', r: 1, bw: [1, 1, 1] });
    else { ctx.strokeStyle = '#5a6278'; ctx.strokeRect(bx + 0.5, by + 0.5, 75, 29); }
    drawTextCentered(ctx, total ? 'TOTAL TIME' : 'PLAY TIME', bx + 38, by + 6, '#a8b4d8');
    drawTextCentered(ctx, fmtClock(total ? totalS : playS), bx + 38, by + 16, '#f8f8f8');
    const line = (label, secs, y, hot) => drawTextCentered(ctx, `${label} ${fmtClock(secs)}`, r.x + r.w / 2, y, hot ? '#ffd23f' : '#7f8aa3');
    line('PLAY TIME', playS, r.y + 56, !total);
    line('TOTAL TIME', totalS, r.y + 65, total);
    drawTextCentered(ctx, 'PLAY: ONLY WHEN PLAYING', r.x + r.w / 2, r.y + 73, '#9aa7c0');
    drawTextCentered(ctx, 'TOTAL: MENUS TOO', r.x + r.w / 2, r.y + 80, '#9aa7c0');
  },

  music(ctx, world, r, t, on, extra) {
    const y = r.y + 30 + Math.round(Math.sin(t / 260) * 5), x = r.x + Math.round(r.w / 2) - 18;
    const rows = ['....XXXXXXXX', '....XXXXXXXX', '....XX....XX', '....XX....XX', '....XX....XX', '....XX....XX', '..XXXX..XXXX', '.XXXXX.XXXXX', '.XXXXX.XXXXX', '..XXX...XXX.'];
    rows.forEach((row, j) => { for (let i = 0; i < 12; i++) if (row[i] === 'X') { ctx.fillStyle = '#3a2a00'; ctx.fillRect(x + i * 3 + 2, y + j * 3 + 2, 3, 3); } });
    rows.forEach((row, j) => { for (let i = 0; i < 12; i++) if (row[i] === 'X') { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + i * 3, y + j * 3, 3, 3); } });
    drawFontCentered(ctx, world.music.source === 'kss' ? 'KSS' : 'NSF', r.x + r.w / 2, r.y + 8, '#9aa7c0');
    drawFontCentered(ctx, extra ? (world.music.source === 'kss' ? 'TRACK 45 PLAYING' : 'TRACK 2 PLAYING') : 'SWITCH TO HEAR', r.x + r.w / 2, r.y + r.h - 14, extra ? '#7fd99a' : '#9aa7c0');
  },

  arrows(ctx, world, r, t, on) {
    scene(ctx, world, r, pv.rooms[10], [134, 30], () => {
      if (on && Math.floor(t / 1000) % 2 === 0) item(ctx, 'arrowdown', 231, 55); // (the game: 60 ticks on, 60 ticks off)
    });
    caption(ctx, r, on ? 'THE ARROW BLINKS' : 'THE ARROW IS HIDDEN');
  },

  pickup(ctx, world, r, t, on, n = 0) {
    const card = n % 2 === 0, id = card ? 'card1' : 'rations', room = pv.rooms[card ? 't3' : 't6'], pw = roomWorld(world, room);
    const it = itemOf(room, id);
    if (!it) return;
    const P = walkPath('pk' + id, pw, it.x, 112, 'up', 200, Object.assign((p, w) => rectsOverlap(p.hurtBox(), w.pickupBox(it)), { stop: true }));
    const start = 300, stopT = start + P.trig * TICK;
    const walking = t >= start && t < stopT;
    const i = t < start ? 0 : Math.max(0, Math.min(P.trig, Math.floor((t - start) / TICK))), got = t >= stopT;
    const lines = textLines(it);
    const shown = Math.floor((t - stopT) / TICK / TEXT.ticksPerLetter);
    scene(ctx, world, r, room, [44, 6], (pw2) => {
      if (!got) item(ctx, id, it.x, it.y);
      else { const tb = Object.create(pw2); tb.textBox = { lines, shown: Math.max(0, shown) }; drawTextBox(ctx, tb, 256); }
      person(ctx, pw2, P.pts[i].x, P.pts[i].y, 'up', walking, Math.floor((t - start) / TICK));
    });
    if (got && t < stopT + 1400) bar(ctx, r, `GOT ${PICKUPS[id].label}${it.count > 1 ? ` X${it.count}` : ''}`, 'info', on);
    caption(ctx, r, card ? 'PICKING UP A CARD' : 'PICKING UP RATIONS');
  },

  item(ctx, world, r, t, on) {
    const steps = [
      { w: 'pistol', e: null, say: 'WEAPON READY' },
      { w: null, e: null, say: 'WEAPON AWAY' },
      { w: null, e: 'binoculars', say: 'BINOCULARS' },
      { w: null, e: 'rations', say: 'RATION USED' },
    ];
    const s = steps[Math.floor(t / 1500) % steps.length], local = t % 1500;
    const box = (x, word, id) => {
      const bx = r.x + x, by = r.y + 24;
      if (hudNew()) hudPanel(ctx, bx, by, 52, 34, { tint: 'grey', r: 1, bw: HUD_BTN });
      else { ctx.strokeStyle = '#5a6278'; ctx.strokeRect(bx + 0.5, by + 0.5, 51, 33); }
      drawFontCentered(ctx, word, bx + 26, by + 3, '#f8f8f8');
      const img = id && menuSprite(id);
      if (img) ctx.drawImage(img, bx + Math.round((52 - img.width) / 2), by + 14);
      else if (!id && word === 'WPN') drawFontCentered(ctx, 'NONE', bx + 26, by + 18, '#9aa7c0');
    };
    box(6, 'WPN', s.w); box(64, 'ITEM', s.e);
    if (local < 1200) bar(ctx, r, s.say, 'info', on);
    caption(ctx, r, 'THE RIGHT BOX CHANGES');
  },

  warn(ctx, world, r, t, on, n = 0) {
    if (n % 2 === 0) { // a locked door: he walks up until the real collision stops him; the game warns the moment he touches it
      const room = pv.rooms[10], pw = roomWorld(world, room), door = itemOf(room, 'doorup');
      const P = walkPath('door', pw, 144, 96, 'up', 160, (p, w) => { const [l, t2, rr, b] = p.box(), d = w.doorRect(door); return l - 1 < d[2] && rr + 1 > d[0] && t2 - 1 < d[3] && b + 1 > d[1]; });
      const start = 300, i = Math.min(P.pts.length - 1, Math.floor(Math.max(0, t - start) / TICK));
      scene(ctx, world, r, room, [84, 0], (pw2) => person(ctx, pw2, P.pts[i].x, P.pts[i].y, 'up', t >= start, Math.floor(Math.max(0, t - start) / TICK)));
      const warnT = start + P.trig * TICK;
      if (P.trig >= 0 && t > warnT && t < warnT + 1200) bar(ctx, r, `NEEDS CARD ${door.card}`, 'error', on);
      caption(ctx, r, 'A DOOR THAT NEEDS A CARD');
    } else { // out of ammo
      scene(ctx, world, r, pv.rooms[7], [64, 40], (pw) => person(ctx, pw, 124, 110, 'right', false, 0, true));
      if (t > 900 && t < 1900) bar(ctx, r, 'NO AMMO', 'error', on);
      caption(ctx, r, 'SHOOTING WITH NO AMMO');
    }
  },

  rank(ctx, world, r, t, on) {
    const room = pv.rooms.i3, pw = roomWorld(world, room), it0 = itemOf(room, 'prisoner');
    if (!it0) return;
    const it = { ...it0, y: 84 }; // (this preview only: he is moved up so the window and the prisoner fit in the small preview)
    const P = walkPath('prisoner', pw, 200, 84, 'left', 200, Object.assign((p, w) => rectsOverlap(p.hurtBox(), w.pickupBox(it)), { stop: true }));
    const start = 300, stopT = start + P.trig * TICK, done = t >= stopT;
    const i = t < start ? 0 : Math.max(0, Math.min(P.trig, Math.floor((t - start) / TICK)));
    const f = done ? 3 : 1 + (Math.floor(t / TICK / PRISONER_FRAME_TICKS) % 2);
    const shown = Math.floor((t - stopT) / TICK / TEXT.ticksPerLetter);
    scene(ctx, world, r, room, [48, 6], (pw2) => {
      if (done) { const tb = Object.create(pw2); tb.textBox = { lines: textLines(it0), shown: Math.max(0, shown) }; drawTextBox(ctx, tb, 256); }
      const pim = prisonerImage(f, it.palette) || itemSprite('prisoner');
      const [px, py] = f === 1 ? offsetOf('prop/item/prisoner') : offsetOf(`prop/item/prisoner${f}`);
      if (pim) ctx.drawImage(pim, Math.round(it.x - pim.width / 2) + px, Math.round(it.y) - pim.height + 4 + py);
      person(ctx, pw2, P.pts[i].x, P.pts[i].y, 'left', t >= start && !done, Math.floor(Math.max(0, t - start) / TICK));
    });
    if (done && t < stopT + 2200) bar(ctx, r, `RESCUED 1/${RANK_POINTS_PER_RANK}`, 'info', on);
    caption(ctx, r, 'RESCUING A PRISONER');
  },

  traps(ctx, world, r, t0) {
    // room 14's floor trap, the whole thing: he steps on it (it darkens), a moment later the black square grows from the middle to fill it.
    // With TRAPS = BRICKS the erased square shows bricks, with HOLE it is black.
    const room = pv.rooms[14], pw = roomWorld(world, room), it = itemOf(room, 'trap');
    if (!it) return;
    const [bx0, by0, bx1, by1] = pw.itemBox(it);
    const P = walkPath('trap', pw, it.x, 150, 'up', 400, null);
    let trig = P.pts.findIndex((q) => { const [l, t2, rr, b] = [q.x - 5, q.y - 8, q.x + 5, q.y]; return l < bx1 && rr > bx0 && t2 < by1 && b > by0; });
    if (trig < 0) trig = 25;
    const steps = Math.ceil((64 - RULES.trapGrowSide * 2) / (RULES.trapGrowSide * 2));
    const growTicks = steps * RULES.trapGrowEvery, end = trig + RULES.trapArmTicks + growTicks + 100;
    const per = end * TICK, t = t0 % per, tk = Math.floor(t / TICK);
    const since = tk - trig;
    let s = 0, size = 0;
    if (since >= 0) { s = 1; if (since >= RULES.trapArmTicks) { s = 2; const g = since - RULES.trapArmTicks; size = Math.min(64, RULES.trapGrowSide * 2 + Math.floor(g / RULES.trapGrowEvery) * RULES.trapGrowSide * 2); } }
    const snow = world.mapSkin === 'snow', nu = world.version.rooms === 'new';
    scene(ctx, world, r, room, [104, 42], (pw2) => {
      const floor = trapFloor(it, snow, nu);
      if (floor) ctx.drawImage(floor, Math.round(bx0), Math.round(by0));
      if (s > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(Math.round(bx0), Math.round(by0), bx1 - bx0, by1 - by0);
        if (s === 2) {
          const bricks = world.fixes.traps === 'bricks' ? trapBricks(it, snow, nu) : null;
          if (bricks) {
            const sw = Math.min(bricks.width, size), sh = Math.min(bricks.height, size);
            ctx.drawImage(bricks, Math.round((bricks.width - sw) / 2), Math.round((bricks.height - sh) / 2), sw, sh, Math.round(it.x - sw / 2), Math.round(it.y - sh / 2), sw, sh);
          } else { ctx.fillStyle = '#000'; ctx.fillRect(Math.round(it.x - size / 2), Math.round(it.y - size / 2), size, size); }
        }
      }
      const i = Math.min(tk, P.pts.length - 1);
      person(ctx, pw2, P.pts[i].x, P.pts[i].y, 'up', true, tk);
    });
    caption(ctx, r, world.fixes.traps === 'bricks' ? 'BRICKS UNDER THE FLOOR' : 'A BLACK HOLE');
  },

  sys(ctx, world, r, t, on) {
    scene(ctx, world, r, pv.rooms[2], [64, 50]);
    const msgs = [['SAVED TO SLOT 1', 'info', 'SAVING A GAME'], ['DIFFICULTY: NORMAL - RESTARTED', 'info', 'CHANGING THE DIFFICULTY'], ['SCREENSHOT SHOT_1.PNG', 'info', 'TAKING A SCREENSHOT'], ['JOINED PLAYER 1', 'info', 'CO-OP']];
    const i = Math.floor(t / 1800) % msgs.length;
    bar(ctx, r, msgs[i][0], msgs[i][1], on);
    caption(ctx, r, msgs[i][2]);
  },
};

const ALL_ORDER = ['pickup', 'item', 'warn', 'rank', 'sys']; // (the ALL MSGS preview walks through these)
const LEN = { pickup: 2400, item: 6000, warn: 3600, rank: 3400, sys: 7200 }; // (pickup / rank: a short rest on the text window, then on to the next example)
const CAT = { pickup: 'pickup', item: 'item', warn: 'warn', rank: 'rank', sys: 'sys' };

export function drawGpPreview(ctx, world, id, r, musicPlaying) {
  if (!pv || pv.world !== world) return;
  const now = performance.now();
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  const opt = (k) => world.msgOpts[k] !== false;
  if (id === 'fix:traps') SCENES.traps(ctx, world, r, now);
  else if (id === 'ver:script') SCENES.script(ctx, world, r);
  else if (id === 'loops') SCENES.loops(ctx, world, r, now % 3600, world.roomLoops);
  else if (id === 'clock') SCENES.clock(ctx, world, r, now);
  else if (id === 'music') SCENES.music(ctx, world, r, now, true, musicPlaying);
  else if (id === 'arrows') SCENES.arrows(ctx, world, r, now, world.helperArrows);
  else if (id === 'msgall') {
    const total = ALL_ORDER.reduce((a, k) => a + LEN[k], 0);
    let m = now % total, k = ALL_ORDER[0];
    for (const key of ALL_ORDER) { k = key; if (m < LEN[key]) break; m -= LEN[key]; }
    const cycle = Math.floor(now / total);
    SCENES[k](ctx, world, r, m, opt(CAT[k]), cycle); // (pickup and warn have two examples each: they take turns on each trip round)
  } else if (id && id.startsWith('msg:')) {
    const k = id.slice(4), len = LEN[k];
    const cyc = Math.floor(now / len);
    if (k === 'pickup' || k === 'warn') SCENES[k](ctx, world, r, now % len, opt(k), cyc);
    else SCENES[k](ctx, world, r, now % len, opt(k));
  } else SCENES.sys(ctx, world, r, now, true);
  ctx.restore();
}
