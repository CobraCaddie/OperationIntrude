// ---------------------------------------------------------------------------
// The script text window (guard script commands `text<time>` and `bosstext<time>`).
//  * 20 letters x 3 rows, centred at the top of the screen, drawn with the 8x8 game font.
//  * Letters appear one at a time. The step's time only starts counting once everything is shown.
//  * (Guard text and item pickup text: once all of it is shown, pressing a D-pad direction also advances / clears it.)
//  * Punch or fire while it prints shows the rest at once; pressing either again clears the window
//    (or goes straight to the next window if the script has another text right after).
//  * Everything (player, guards, bullets, alert timers) stands still while a window is up.
// ---------------------------------------------------------------------------
import { KEYS, TEXT, XCVR_AUDIO } from './config.js?v=mx5f0jo2';
import { drawFont } from './fontsheet.js?v=mx5f0jo2';
import { scriptLines } from './versions.js?v=mx5f0jo2';
import { sharedLines } from './sharedtext.js?v=mx5f0jo2';
import { BIG_TEXT_ROWS } from './script.js?v=mx5f0jo2';
import { hudNew, hudPanel } from './hudstyle.js?v=mx5f0jo2';

const BORDER = 2;
const W = 170; // white border box (the picture you sent, divided by 3)
const H0 = 34;

const RETURN_ARROW_TICKS = 16; // the return arrow is on for 16 ticks, off for 16 ticks
// the return arrow (7x7): a line down the right side that runs back left to an arrowhead
const RETURN_ARROW = (() => {
  const rows = ['......#', '......#', '..#...#', '.##...#', '#######', '.##....', '..#....'];
  const out = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') out.push([x, y]); }));
  return out;
})();

const RETURN_ARROW_SET = new Set(RETURN_ARROW.map(([x, y]) => `${x},${y}`));

export function startText(world, owner, step) {
  const rows = step.big ? BIG_TEXT_ROWS : TEXT.rows; // 'bigtext' = 5 rows
  const lines = scriptLines((sharedLines(step.ref) || step.lines || []).slice(0, rows)).slice(0, rows); // (SCRIPT: NEW swaps in the new wording, see versions.js)
  while (lines.length < rows) lines.push('');
  const r = step.rand;
  const wait = r ? r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1)) : step.ticks;
  const all = lines.join('');
  world.textBox = { share: Boolean(owner && owner.def), dpadClear: Boolean(owner && (owner.def || owner.dpadClear)), owner, lines, all, shown: 0, tick: 0, stage: all.length ? 'print' : 'wait', wait, waited: 0 };
  skipSpaces(world.textBox);
}

// spaces take no time to "type"
function skipSpaces(box) {
  while (box.shown < box.all.length && box.all[box.shown] === ' ') box.shown++;
}

export function textUpdate(world) {
  const box = world.textBox;
  const inp = world.input;
  const rp = world.remotePress; // the partner's presses while he looks at this window (src/coop.js)
  world.remotePress = null;
  const press = inp.pressed(KEYS.punch) || inp.pressed(KEYS.shoot) || Boolean(rp && rp.act);
  // guard (script) text only: once everything is shown, a D-pad press also advances / clears it
  const dpad = box.dpadClear && (inp.pressed(KEYS.up) || inp.pressed(KEYS.down) || inp.pressed(KEYS.left) || inp.pressed(KEYS.right) || Boolean(rp && rp.dpad));
  if (box.stage === 'print') {
    if (press) {
      box.shown = box.all.length;
    } else if (++box.tick >= TEXT.ticksPerLetter) {
      box.tick = 0;
      box.shown++;
      const ch = box.all[box.shown - 1];
      if (ch && ch !== ' ') world.blipTrack(XCVR_AUDIO.blipTrack); // every printed letter plays the same blip as the transceiver
      skipSpaces(box);
    }
    if (box.shown >= box.all.length) {
      box.shown = box.all.length;
      box.stage = 'wait';
      box.waited = 0;
      box.blink = 0;
    }
    return;
  }
  box.blink = (box.blink || 0) + 1; // the return arrow's own clock (the game's tick count stands still behind a text window); it starts at 0 = shown
  // everything is shown: wait the step's time (-1 = until a button is pressed), or a press ends it
  if (press || dpad || (box.wait !== -1 && ++box.waited >= Math.max(1, box.wait))) {
    world.textBox = null;
    box.owner.textFinished(world);
  }
}

export function drawTextBox(ctx, world, gameW) {
  const box = world.textBox || (world.mirroredBox && world.mirroredBox());
  if (!box) return;
  const x0 = TEXT.x ?? Math.round((gameW - W) / 2);
  const y0 = TEXT.y;
  const H = H0 + Math.max(0, box.lines.length - TEXT.rows) * TEXT.rowPitch; // a 5-row window is taller (it grows downwards)
  const big = box.lines.length > TEXT.rows;
  if (hudNew()) hudPanel(ctx, x0 - 2, y0 - 2, W + 4, H + 4); // HUD NEW: the blue panel
  else {
    ctx.fillStyle = '#000';
    ctx.fillRect(x0 - 2, y0 - 2, W + 4, H + 4);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(x0, y0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(x0 + BORDER, y0 + BORDER, W - BORDER * 2, H - BORDER * 2);
  }
  let n = box.shown;
  box.lines.forEach((line, i) => {
    const part = line.slice(0, Math.max(0, n));
    n -= line.length;
    drawFont(ctx, part, x0 + BORDER + 3, y0 + BORDER + 3 + i * TEXT.rowPitch, '#fcfcfc');
  });
  // a 5-row window: once everything is printed, a blinking return arrow in the bottom right corner (waiting for a button)
  if (big && box.shown >= box.all.length && Math.floor((box.blink !== undefined ? box.blink : Math.floor(performance.now() / (1000 / 60))) / RETURN_ARROW_TICKS) % 2 === 0) {
    const ax = x0 + W - BORDER - 11, ay = y0 + H - BORDER - 10;
    if (hudNew()) { // HUD NEW: drawn like the shaded font: the body colour, a darker shade on the right / bottom edge, and a black 1 px drop shadow
      const has = (x, y) => RETURN_ARROW_SET.has(`${x},${y}`);
      ctx.fillStyle = '#080800';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (!has(x, y) && (has(x - 1, y - 1) || has(x - 1, y) || has(x, y - 1))) ctx.fillRect(ax + x, ay + y, 1, 1);
      for (const [dx, dy] of RETURN_ARROW) { ctx.fillStyle = !has(dx + 1, dy) || !has(dx, dy + 1) ? '#ababab' : '#fcfcfc'; ctx.fillRect(ax + dx, ay + dy, 1, 1); } // (#ababab = the body colour x 168/248, as in src/fontsheet.js)
    } else {
      ctx.fillStyle = '#fcfcfc';
      for (const [dx, dy] of RETURN_ARROW) ctx.fillRect(ax + dx, ay + dy, 1, 1);
    }
  }
}
