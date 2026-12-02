// ---------------------------------------------------------------------------
// The transceiver (Q, or controller button 2): a pause screen with the radio picture.
//  * Only opens when there is no alert. The game is frozen behind it; Q again (or Esc) closes it and
//    everything carries on exactly where it was.
//  * Four people can be called: B (Big Boss), S (Schneider), D (Diane) and J (Jennifer). Each has a number (the two digits after 120.,
//    set in the room editor, R). B, S and D have a LATER number too: a room event (room editor, "Switches frequency") changes them for good.
//  * Idle: the bottom window shows the four names as two sets of two (left: Big Boss over Schneider, right: Diane over Jennifer) with
//    Big Boss picked. LEFT / RIGHT change side, UP / DOWN change row, PUNCH or SHOOT calls the picked person on his number (shown at the
//    top, it changes with the pick). UP from the top row goes to the frequency itself: LEFT / RIGHT tune it (hold to keep
//    going) and PUNCH / SHOOT calls whatever number is shown. DOWN goes back to the names.
//  * A room can hold a call for each of B, S, D, J (room editor). One of them can be marked as the INCOMING call:
//    it rings when you walk in and the CALL light answers it. Calling any of the others yourself plays theirs.
//  * The text types out one letter every 2 ticks. At the end of a page PUNCH / SHOOT goes to the next page
//    (pressing it while the page is still typing shows all of it). After the last page it is back to
//    the idle transceiver. Calling the same person again repeats the same message.
//  * Not everybody is on the transceiver from the start (callerOn below): Jennifer is switched off completely for now (demo), Diane appears once the
//    prisoner in room i9 is rescued, Schneider once room 37 has been reached. Someone who is off has no button, cannot be picked, does not ring
//    and does not answer when his number is dialled (NO ANSWER).
// Text is drawn with the title font (src/fontsheet.js).
// ---------------------------------------------------------------------------
import { SIDE_PAD, KEYS, XCVR_AUDIO } from './config.js?v=mx5gra86';
import { drawFont, drawFontCentered } from './fontsheet.js?v=mx5gra86';
import { hudNew, hudPanel } from './hudstyle.js?v=mx5gra86';
import { scriptPage } from './versions.js?v=mx5gra86';
import { effectiveCalls } from './calls.js?v=mx5gra86';
import { CALLERS, CALL_COLS, CALL_ROWS, wrapCall } from '../tools/dataformat.js?v=mx5gra86';

export { CALLERS, CALL_COLS, CALL_ROWS, wrapCall };

export const DEFAULT_CONTACTS = { B: 85, S: 79, D: 33, J: 48 };
export const DEFAULT_LATER = { B: 13, S: 16, D: 91 }; // after the frequency event (J only ever uses .48)
export const CALLER_NAMES = { B: 'BIG BOSS', S: 'SCHNEIDER', D: 'DIANE', J: 'JENNIFER' };

// who is on the transceiver right now
export const CALLERS_OFF = ['J']; // switched off for good until the game gets to her (the demo has no Jennifer): remove 'J' here to bring her back
export const SCHNEIDER_ROOM = 37; // Schneider is there once this room has been reached
export const DIANE_PRISONER_ROOM = 'i9'; // Diane is there once the prisoner in this room has been rescued
export function callerOn(world, k) {
  if (CALLERS_OFF.includes(k)) return false;
  const f = (world && world.flags) || {};
  if (k === 'S') return Boolean(world && world.visited && world.visited.has(SCHNEIDER_ROOM));
  if (k === 'D') return (f.rescuedRooms || []).includes(DIANE_PRISONER_ROOM) || (f.taken || []).some((u) => String(u).startsWith(`${DIANE_PRISONER_ROOM}:`)); // (saves from before rescuedRooms: the prisoner's item id)
  return true;
}

const BOX = { x: 24, y: 128, pitch: 10 }; // inside the white rectangle (cols / rows: CALL_COLS x CALL_ROWS)
const REPEAT_FIRST = 18; // ticks before the tuning keys start repeating
const REPEAT_EVERY = 3;
const WHITE = '#fcfcfc';
const BLACK = '#000';
const NO_ANSWER = 'NO ANSWER';
// when YOU call someone who has a call in this room, the first page is what you say (SEND shows in the RECV window, higher up);
// the pages after it are theirs (RECV). Answering a ringing call, or an empty line (NO ANSWER, RECV), skips it.
export const SEND_TEXT = 'THIS IS SOLID SNAKE.\nRESPOND, PLEASE.';

export function newTransceiver() {
  return { open: false, mode: 'idle', focus: 'list', sel: 0, freq: 85, hold: 0, pages: [], page: 0, chars: 0, who: null };
}

// every call a room holds: { B:[pages], J:[pages] }; callFrom = the one that rings when you walk in (or null)
export const roomCalls = (world) => (world.room && world.room.meta ? effectiveCalls(world.room.meta) : {}); // library calls + the room's own

// the INCOMING call (the one that rings): { who, pages } or null
export function roomCall(world) {
  const m = world.room && world.room.meta;
  const calls = m ? effectiveCalls(m) : {};
  if (!m || !m.callFrom || !calls[m.callFrom] || !callerOn(world, m.callFrom)) return null; // (nobody rings who is not on the transceiver yet)
  return { who: m.callFrom, pages: calls[m.callFrom] };
}

// does this room have a call you could receive?
export function roomHasCall(world) {
  const c = roomCall(world);
  return Boolean(c && c.pages && c.pages.length);
}

// the CALL light in the right box: 'flash' while it rings, 'solid' once it has rung, null if there is none
// (or you have answered it). Walking into the room starts it over (world.callState, see main.js).
export function callLight(world) {
  const cs = world.callState;
  if (!cs || !roomHasCall(world) || cs.key !== callKey(world.room) || cs.answered) return null;
  if (cs.done) return 'solid'; // rung 5 times: stays lit
  return cs.lit ? 'on' : null; // flashing: lit exactly when a ring sounds
}

// is a call waiting to be answered in this room? (opening the transceiver answers it)
export function callPending(world) {
  const cs = world.callState;
  return Boolean(cs && roomHasCall(world) && cs.key === callKey(world.room) && !cs.answered);
}

// the number of a person NOW: his later number once the frequency event has happened (world.flags.freqLater lists who switched)
export const numberOf = (world, who) => {
  const later = world.flags && Array.isArray(world.flags.freqLater) && world.flags.freqLater.includes(who);
  if (later) { const l = world.contactsLater && world.contactsLater[who] !== undefined ? world.contactsLater[who] : DEFAULT_LATER[who]; if (l !== undefined) return l; }
  return world.contacts && world.contacts[who] !== undefined ? world.contacts[who] : DEFAULT_CONTACTS[who];
};
// the frequency event: these people use their later number from now on (kept in the save)
export function switchFrequencies(world, who) {
  const have = Array.isArray(world.flags.freqLater) ? world.flags.freqLater : [];
  const add = (who || []).filter((k) => DEFAULT_LATER[k] !== undefined && !have.includes(k));
  if (add.length) world.flags.freqLater = [...have, ...add];
  return add.length > 0;
}

// the key a room's call is remembered under once you have had it
export const callKey = (room) => String(room.id);

// start a call on this frequency; returns who answered (or null)
function dial(world, freq, answering = false) {
  const x = world.xcvr;
  const who = CALLERS.find((k) => callerOn(world, k) && numberOf(world, k) === freq) || null;
  const pagesFor = who ? roomCalls(world)[who] : null; // you can call anyone who has something to say in this room
  x.freq = freq;
  x.mode = 'call';
  x.page = 0;
  x.chars = 0;
  x.who = who;
  x.sent = 0; // pages at the start that are yours (SEND)
  if (who && pagesFor && pagesFor.length) {
    x.pages = pagesFor.map(scriptPage); // (SCRIPT: NEW swaps in the new wording, see versions.js)
    const inc = roomCall(world);
    if (inc && inc.who === who && world.callState && world.callState.key === callKey(world.room)) world.callState.answered = true; // the CALL light goes out (only for the caller who rang)
  } else x.pages = [NO_ANSWER];
  if (!answering) { x.pages.unshift(SEND_TEXT); x.sent = 1; } // your own words always go first (even to a wrong number: then NO ANSWER follows)
  return who;
}

export function openTransceiver(world, opts = {}) {
  const x = world.xcvr;
  const answering = callPending(world); // a call is waiting: it is answered as the transceiver comes up
  if (!answering) world.sfx('xcvrOpen');
  else world.music.stopSfx(); // (the ringing stops)
  Object.assign(x, { open: true, mode: 'idle', focus: 'list', sel: 0, hold: 0, pages: [], page: 0, chars: 0, who: null });
  x.freq = numberOf(world, CALLERS[0]);
  if (answering) {
    const call = roomCall(world);
    if (call) {
      x.sel = Math.max(0, CALLERS.indexOf(call.who));
      dial(world, numberOf(world, call.who), true);
    }
  }
}

export function closeTransceiver(world) {
  world.xcvr.open = false;
}

const confirmPressed = (inp) => inp.pressed('Enter') || inp.pressed(KEYS.punch) || inp.pressed(KEYS.shoot);

export function xcvrUpdate(world) {
  const x = world.xcvr;
  const inp = world.input;
  if (x.mode === 'call') {
    const lines = wrapCall(x.pages[x.page] || '');
    const total = lines.join('').length;
    if (x.chars < total) { // one letter every XCVR_AUDIO.ticksPerLetter ticks, each one plays the blip
      const prev = Math.floor(x.chars);
      x.chars = Math.min(total, x.chars + 1 / XCVR_AUDIO.ticksPerLetter);
      const now = Math.floor(x.chars);
      if (now > prev) {
        const ch = lines.join('')[now - 1];
        if (ch && ch !== ' ') world.blipTrack(XCVR_AUDIO.blipTrack);
      }
    }
    if (confirmPressed(inp)) {
      if (x.chars < total) x.chars = total; // show the rest of the page
      else if (x.page < x.pages.length - 1) { x.page++; x.chars = 0; world.sfx('page'); } else { // all pages read: back to the blank transceiver
        x.mode = 'idle';
        x.focus = 'list';
        x.pages = [];
        x.page = 0;
        x.chars = 0;
        x.freq = numberOf(world, CALLERS[x.sel]);
      }
    }
    return;
  }
  if (x.focus === 'list') {
    // two sets of two: sel 0 = B (left, top), 1 = S (left, bottom), 2 = D (right, top), 3 = J (right, bottom); somebody who is off has no button and is skipped
    const on = (i) => i >= 0 && i < CALLERS.length && callerOn(world, CALLERS[i]);
    if (!on(x.sel)) x.sel = 0;
    if (inp.pressed(KEYS.left) || inp.pressed(KEYS.right)) { // the other side: the same row if somebody is there, else the other row
      const o = (x.sel + 2) % 4;
      const alt = o ^ 1;
      if (on(o)) x.sel = o; else if (on(alt)) x.sel = alt;
    }
    if (inp.pressed(KEYS.down) && (x.sel & 1) === 0 && on(x.sel + 1)) x.sel += 1;
    if (inp.pressed(KEYS.up)) {
      if (x.sel & 1) x.sel -= 1;
      else { x.focus = 'tune'; x.hold = 0; x.freq = numberOf(world, CALLERS[x.sel]); return; }
    }
    x.freq = numberOf(world, CALLERS[x.sel]);
    if (confirmPressed(inp)) dial(world, x.freq); // picking him calls his number
    return;
  }
  // tuning: left lowers, right raises (hold to keep going)
  if (inp.pressed(KEYS.down)) { x.focus = 'list'; x.freq = numberOf(world, CALLERS[x.sel]); return; }
  const dir = (inp.down(KEYS.right) ? 1 : 0) - (inp.down(KEYS.left) ? 1 : 0);
  if (dir) {
    x.hold++;
    if (x.hold === 1 || (x.hold > REPEAT_FIRST && (x.hold - REPEAT_FIRST) % REPEAT_EVERY === 0)) x.freq = Math.max(0, Math.min(99, x.freq + dir));
  } else x.hold = 0;
  if (confirmPressed(inp)) dial(world, x.freq);
}

export function drawTransceiver(ctx, world) {
  const nu = hudNew() && world.sprites.ui && world.sprites.ui.transceiverNew; // HUD NEW: the upgraded picture and the new panel as the message box
  const img = nu || (world.sprites.ui && world.sprites.ui.transceiver);
  const x0 = SIDE_PAD;
  ctx.fillStyle = '#000';
  ctx.fillRect(x0, 0, 256, 192);
  if (img) ctx.drawImage(img, x0, 0);
  if (nu) hudPanel(ctx, x0 + 19, 123, 218, 68);
  const t = world.xcvr;
  // title: the picture's lettering is covered and rewritten with the game font
  ctx.fillRect(x0 + 76, 7, 108, 10);
  drawFontCentered(ctx, 'TRANSCEIVER', x0 + 129, 8, WHITE);
  // frequency 120.xx - the last two digits are the tuned part (they blink while you tune)
  ctx.fillStyle = nu ? '#040a0e' : '#000'; // (the display glass of the new picture)
  ctx.fillRect(x0 + 142, 32, 51, 18);
  const blink = t.mode === 'idle' && t.focus === 'tune' && Math.floor(performance.now() / 250) % 2 === 0;
  drawFont(ctx, '120.', x0 + 144, 40, WHITE);
  if (!blink) drawFont(ctx, String(t.freq).padStart(2, '0'), x0 + 144 + 32, 40, WHITE);
  // RECV while a call is on; SEND (just above the RECV window) while your own words show
  ctx.fillRect(x0 + 71, 64, 42, 16);
  ctx.fillStyle = '#000';
  const sending = t.mode === 'call' && t.page < (t.sent || 0);
  if (t.mode === 'call' && !sending) drawFont(ctx, 'RECV', x0 + 80, 72, WHITE);
  if (sending) drawFont(ctx, 'SEND', x0 + 80, 64, WHITE); // in the same window, higher up than RECV

  if (t.mode === 'call') {
    // the message box: the page types out a letter every 2 ticks
    const lines = wrapCall(t.pages[t.page] || '');
    let left = t.chars;
    lines.slice(0, CALL_ROWS).forEach((ln, i) => {
      const part = ln.slice(0, Math.max(0, left));
      left -= ln.length;
      if (part) drawFont(ctx, part, x0 + BOX.x, BOX.y + i * BOX.pitch, WHITE);
    });
    // a little arrow when the page is finished and there is more (or it is the end)
    if (t.chars >= lines.join('').length && Math.floor(performance.now() / 350) % 2 === 0) {
      const ret = world.sprites.ui && world.sprites.ui.ret; // the "return" icon (assets/sprites/ui/return.png)
      if (ret) ctx.drawImage(ret, x0 + 218, 180);
      else drawFont(ctx, t.page < t.pages.length - 1 ? '.' : '-', x0 + 218, 180, WHITE);
    }
    return;
  }
  // idle: the four names, two on the left (Big Boss over Schneider) and two on the right (Diane over Jennifer), the picked one lit.
  // (no numbers here: the frequency at the top shows the picked person's)
  const cw = 101;
  const left = x0 + 27;
  CALLERS.forEach((k, i) => {
    if (!callerOn(world, k)) return; // (no button at all)
    const cx = left + (i >> 1) * (cw + 4);
    const cy = 132 + (i & 1) * 23;
    const picked = i === t.sel;
    if (nu) { // HUD NEW: every name sits in its own panel; the picked one is lit green (grey while you tune instead)
      hudPanel(ctx, cx, cy, cw, 21, { tint: picked && t.focus === 'list' ? 'green' : picked ? 'blue' : 'grey', r: 1, bw: [1, 0, 1] });
      drawFontCentered(ctx, CALLER_NAMES[k], cx + cw / 2, cy + 6, WHITE);
      return;
    }
    if (picked) {
      ctx.fillStyle = t.focus === 'list' ? WHITE : '#7a7a7a';
      ctx.fillRect(cx, cy, cw, 21);
    }
    drawFontCentered(ctx, CALLER_NAMES[k], cx + cw / 2, cy + 7, picked ? BLACK : WHITE);
  });
}
