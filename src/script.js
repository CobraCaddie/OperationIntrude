import { sharedLines } from './sharedtext.js?v=mx86y55h';
import { parseRoomId } from './util.js?v=mx86y55h';
// ---------------------------------------------------------------------------
// Guard scripts: a looping list of simple commands, written as plain text in the
// guard editor (one command per line).
//
//   face <dir> <time>             stand still, looking <dir>
//   animate <dir> <time>          stand still but play the walking animation facing <dir>
//   walk <dir> <speed>p <time>    walk <dir> at <speed> pixels per tick  (the p is required)
//   wait <time>                   stand still, keep facing the same way
//   sleep [time]                  asleep: freezes in whatever pose he is in, has no vision cone and
//                                 cannot notice you (no time = asleep until something else wakes him)
//   text<time>                    shows a text window at the top of the screen; the NEXT THREE LINES
//     line 1                      are the message (20 letters per row, blank rows allowed), not commands.
//     line 2                      Letters appear one at a time; <time> counts from when the whole message
//     line 3                      is shown. Punch / fire shows it all, then clears it / goes to the next one.
//   bosstext<time>                same, but only the first time you meet this guard (a boss); entering the
//                                 room again does not replay it (plain text does replay)
//
//   clock                         (once, anywhere: usually the first line) the loop follows the game clock: every time the
//                                 guard is set up (entering the room) he starts at the place of the loop that the game's tick
//                                 counter says, not at its beginning, and every guard of the room with this line is in the same
//                                 place. Needs a loop without random times or forever steps (text steps are fine: the clock stops while a
//                                 window is up); otherwise it does nothing.
//
//   loopstart                     (once) everything above this line runs only the first time after the guard is set up (an
//                                 intro, e.g. the few ticks he has left of a walk when you come in); the loop then goes back
//                                 to the line below it instead of the top.
//   skipfrom <room> [<room> ...]  (anywhere, marker) the guard does NOT spawn when you come into this room FROM one of the listed rooms
//                                 (a room number, or t3 / i2 for a truck / interior room: the room you were in just before). Coming from any other
//                                 room he is there as normal. Use it so that a guard you would be spotted by at once does not appear at that door,
//                                 e.g.  skipfrom 38 i3 t2
//   walkphase <ticks>             (once, usually the first line) when the guard is set up his walking cycle is that many ticks in
//                                 (0-15 = the first frame, 16-31 = the second; 16 ticks each), so a walk that begins at once looks
//                                 like the part of a cycle you want.
//   chance <percent> [count]     a dice roll: with that chance the next <count> commands (default 1) run, otherwise they are
//                                 skipped and take no time. Rolled every time the guard gets to it.  chance 25 2
//
//   chance <percent> [count] shared [name]
//                                 the same dice roll, but ONE roll for every guard of the room: the first guard that gets to it rolls, the
//                                 others that get to a line with the same name (default "1") take the same result, so the guards stay in step.
//                                 The result is forgotten when the guards are set up again (entering the room).  chance 50 3 shared pause
//   otherwise [name] [count]      the opposite of a shared roll: the next <count> commands (default 1) run only when the shared roll with
//                                 that name did NOT hit (a roll nobody has made yet counts as a miss).  otherwise pause 1
//   cycle <name> <dir> <dir> ...  (once per name, anywhere above its use) a list of directions to look in, in order:  cycle looks down down up up
//   face cycle <name> <time>      looks the next direction of that list (also animate). Every guard counts its own turns, but the place in the
//                                 list where the FIRST turn starts is picked at random once per room visit and shared by the guards, so
//                                 guards that turn together look the same way, and a visit starts somewhere else in the list each time.
//
//   <dir>   up | down | left | right        (face / animate also take randomdir: a random one of the four, picked every time)
//   roomdir (instead of a direction, face / animate): ONE random direction per room visit, the same for every such step and for every guard of
//                                 the room; it is picked again each time the guards are set up (entering the room).  face roomdir 65
//   <time>  ticks (60 per second): 60   seconds: 1s / 2.5s
//           -1            stay on this command forever
//           random        a random number of ticks from 1 to 120, picked every time the step starts
//           random1-20    a random number of ticks between 1 and 20 (random1-20s = seconds)
//   <speed>p  pixels per tick with a p after it, so it can't be mistaken for the time:  0.5p 120
//   # starts a comment
//
// Example:
//   face down 60
//   animate left random30-90
//   walk up 0.5p 180
//   sleep
//
// Stored as [{ op, dir, speed, ticks, rand }, ...] in data/enemies/room_<n>.json.
// ticks: whole ticks, or -1 = forever. rand: [min, max] when the time is random (ticks = max then).
// ---------------------------------------------------------------------------

export const SCRIPT_DIRS = ['up', 'down', 'left', 'right'];
export const SCRIPT_OPS = ['face', 'animate', 'walk', 'wait', 'sleep', 'text', 'bosstext', 'clock', 'chance', 'loopstart', 'walkphase', 'despawn', 'hide', 'otherwise', 'cycledef', 'skipfrom'];
export const TEXT_COLS = 20; // letters per row of the text window
export const TEXT_ROWS = 3;
export const BIG_TEXT_ROWS = 5; // 'bigtext': a taller window of 5 rows with a blinking return arrow (see src/textbox.js)
export const MAX_SPEED = 4;
export const DEFAULT_RANDOM = [1, 120]; // plain "random"
const TPS = 60;

const OP_ALIASES = {
  face: 'face', turn: 'face', look: 'face',
  animate: 'animate', anim: 'animate', walkinplace: 'animate', march: 'animate',
  walk: 'walk', move: 'walk',
  wait: 'wait', stand: 'wait', pause: 'wait', idle: 'wait',
  sleep: 'sleep', sleeping: 'sleep',
  hide: 'hide', offscreen: 'hide', away: 'hide', gone: 'hide',
};
const FILLER = new Set(['to', 'for', 'px', 'per', 'tick', 'ticks', 'at', 'the', 'and', 'pixel', 'pixels', 'a', 'speed', 'animation', 'in', 'place']);
const SPEED_RE = /^(\d*\.?\d+)p(?:x)?$/;

// -> { ticks, rand? } or null
function parseTime(tok) {
  if (tok === '-1') return { ticks: -1 };
  let m = /^random(?:(\d+)-(\d+)(s)?)?$/.exec(tok);
  if (m) {
    const k = m[3] ? TPS : 1;
    const [a, b] = m[1] === undefined ? DEFAULT_RANDOM : [Number(m[1]) * k, Number(m[2]) * k];
    if (!(a >= 1 && b >= a)) return null;
    return { ticks: b, rand: [a, b] };
  }
  m = /^(\d+(?:\.\d+)?)s(?:ec(?:onds?)?)?$/.exec(tok);
  if (m) {
    const t = Math.round(Number(m[1]) * TPS);
    return t >= 1 ? { ticks: t } : null;
  }
  m = /^(\d+)t?$/.exec(tok);
  if (m) return Number(m[1]) >= 1 ? { ticks: Number(m[1]) } : null;
  return null;
}

const TIME_HELP = 'a time: ticks (60), seconds (2s), -1 (forever) or random / random1-20';

// text -> { steps, errors: ["line 3: ..."] }
export function parseScript(text) {
  const steps = [];
  const errors = [];
  const rawLines = String(text || '').split(/\r?\n/);
  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const line = raw
      .replace(/#.*/, '')
      .trim()
      .toLowerCase()
      .replace(/random\s*(\d+)\s*-\s*(\d+)/g, 'random$1-$2');
    if (!line) continue;
    const err = (msg) => errors.push(`line ${idx + 1}: ${msg}`);

    // text120 / text(120) / text 120 : the next three lines are the message
    const tm = /^(bosstext|bigtext|text)\s*\(?\s*([^\s)@]*)\s*\)?(?:\s*@([a-z0-9_-]+))?$/.exec(line);
    if (tm && tm[3] && tm[1] === 'bigtext') { err('bigtext cannot use a shared text yet: write its 5 rows under it'); continue; }
    if (tm && tm[3]) { // text120 @code: the words of a SHARED text (src/sharedtext.js); no rows follow
      const t = tm[2] ? parseTime(tm[2]) : null;
      if (!t) { err(`${tm[1]} needs a time right after it, e.g. ${tm[1]}120 @${tm[3]}`); continue; }
      const sl = sharedLines(tm[3]);
      if (!sl) { err(`there is no shared text called "${tm[3]}" (made in the text editor, K)`); continue; }
      steps.push({ op: tm[1], ...t, ref: tm[3], lines: sl });
      continue;
    }
    if (tm) {
      const t = tm[2] ? parseTime(tm[2]) : null;
      const big = tm[1] === 'bigtext'; // bigtext120: the next FIVE lines are the message (a taller window with a blinking return arrow)
      const nRows = big ? BIG_TEXT_ROWS : TEXT_ROWS;
      const rows = rawLines.slice(idx + 1, idx + 1 + nRows).map((r) => r.replace(/\s+$/, ''));
      while (rows.length < nRows) rows.push('');
      const first = idx + 2;
      idx += nRows; // those lines are text, not commands
      if (!t) { err(`${tm[1]} needs a time right after it, e.g. ${tm[1]}120 (ticks), ${tm[1]}2s, ${tm[1]}-1 or ${tm[1]}random10-60`); continue; }
      const tooLong = rows.findIndex((r) => r.length > TEXT_COLS);
      if (tooLong >= 0) { errors.push(`line ${first + tooLong}: a text row holds ${TEXT_COLS} letters (this one has ${rows[tooLong].length})`); continue; }
      steps.push({ op: big ? 'text' : tm[1], ...t, lines: rows, ...(big ? { big: true } : {}) });
      continue;
    }
    const words = line.split(/[\s,]+/).filter(Boolean);
    if (words[0] === 'clock' || words[0] === 'clockstart') {
      if (words.length > 1) { err('clock takes nothing after it'); continue; }
      if (!steps.some((s) => s.op === 'clock')) steps.push({ op: 'clock', ticks: 1 });
      continue;
    }
    if (words[0] === 'loopstart') {
      if (words.length > 1) { err('loopstart takes nothing after it'); continue; }
      if (!steps.some((s) => s.op === 'loopstart')) steps.push({ op: 'loopstart', ticks: 1 });
      continue;
    }
    if (words[0] === 'despawn') {
      if (words.length > 1) { err('despawn takes nothing after it'); continue; }
      steps.push({ op: 'despawn', ticks: 1 });
      continue;
    }
    if (words[0] === 'skipfrom') {
      const ids = words.slice(1).map((w) => parseRoomId(w));
      if (!ids.length || ids.some((v) => v === null)) { err('skipfrom needs room numbers, e.g. skipfrom 38 i3 t2'); continue; }
      steps.push({ op: 'skipfrom', rooms: ids, ticks: 1 });
      continue;
    }
    if (words[0] === 'walkphase') {
      if (words.length !== 2 || !/^\d+$/.test(words[1]) || Number(words[1]) > 9999) { err('walkphase needs one number of ticks, e.g. walkphase 4'); continue; }
      if (!steps.some((s) => s.op === 'walkphase')) steps.push({ op: 'walkphase', value: Number(words[1]), ticks: 1 });
      continue;
    }
    if (words[0] === 'chance' || words[0] === 'maybe') {
      let m = words.slice(1).filter((w) => !FILLER.has(w));
      let shared = null;
      const si = m.indexOf('shared');
      if (si >= 0) {
        const nm = m[si + 1];
        if (nm !== undefined && !/^[a-z][a-z0-9_]*$/.test(nm)) { err('a shared roll\'s name is a word, e.g. chance 50 3 shared pause'); continue; }
        shared = nm === undefined ? '1' : nm;
        m = m.slice(0, si);
      }
      const pc = /^(\d+(?:\.\d+)?)%?$/.exec(m[0] || '');
      const cn = m[1] === undefined ? [null, '1'] : /^(\d+)$/.exec(m[1]);
      if (m.length > 2 || !pc || !cn || Number(pc[1]) > 100 || Number(cn[1]) < 1) { err('chance needs a percent (0-100) and optionally how many commands it covers, e.g. chance 25 2'); continue; }
      steps.push({ op: 'chance', percent: Number(pc[1]), count: Number(cn[1]), ...(shared ? { shared } : {}), ticks: 1 });
      continue;
    }
    if (words[0] === 'otherwise' || words[0] === 'else') {
      const m = words.slice(1).filter((w) => !FILLER.has(w));
      let name = '1';
      let count = 1;
      for (const w of m) {
        if (/^\d+$/.test(w)) count = Number(w);
        else if (/^[a-z][a-z0-9_]*$/.test(w)) name = w;
        else { err('otherwise takes a roll name and how many commands it covers, e.g. otherwise pause 1'); count = 0; break; }
      }
      if (count < 1) { if (m.every((w) => /^\d+$/.test(w) || /^[a-z][a-z0-9_]*$/.test(w))) err('otherwise must cover at least 1 command'); continue; }
      steps.push({ op: 'otherwise', name, count, ticks: 1 });
      continue;
    }
    if (words[0] === 'cycle') {
      const name = words[1];
      const dirs = words.slice(2);
      if (!name || !/^[a-z][a-z0-9_]*$/.test(name) || SCRIPT_DIRS.includes(name) || !dirs.length || dirs.some((d) => !SCRIPT_DIRS.includes(d))) { err('cycle needs a name and directions, e.g. cycle looks down down up up'); continue; }
      if (steps.some((st) => st.op === 'cycledef' && st.name === name)) { err(`the cycle "${name}" is already listed`); continue; }
      steps.push({ op: 'cycledef', name, dirs, ticks: 1 });
      continue;
    }
    const op = OP_ALIASES[words[0]];
    if (!op) { err(`unknown command "${words[0]}" (use face, animate, walk, wait, sleep, clock, text or bosstext)`); continue; }

    let dir = null;
    let cycleName = null;
    const rest = [];
    let bad = false;
    let wordsAfter = words.slice(1);
    if ((op === 'face' || op === 'animate') && wordsAfter[0] === 'cycle') {
      cycleName = wordsAfter[1];
      if (!cycleName || !/^[a-z][a-z0-9_]*$/.test(cycleName) || SCRIPT_DIRS.includes(cycleName)) { err(`${op} cycle needs the name of a cycle list, e.g. ${op} cycle looks 66`); continue; }
      dir = 'cycle';
      wordsAfter = wordsAfter.slice(2);
    }
    for (const w of wordsAfter) {
      if (w === 'roomdir' || w === 'samedir') {
        if (op !== 'face' && op !== 'animate') { err('roomdir only works with face and animate'); bad = true; break; }
        if (!dir) dir = 'room';
        else { err('more than one direction'); bad = true; break; }
      } else if (w === 'randomdir' || w === 'anydir') {
        if (op !== 'face' && op !== 'animate') { err('randomdir only works with face and animate'); bad = true; break; }
        if (!dir) dir = 'any';
        else { err('more than one direction'); bad = true; break; }
      } else if (SCRIPT_DIRS.includes(w)) {
        if (!dir) dir = w;
        else { err('more than one direction'); bad = true; break; }
      } else if (!FILLER.has(w)) rest.push(w);
    }
    if (bad) continue;
    if (op === 'sleep') {
      if (dir) { err('sleep has no direction (he freezes in the pose he is in)'); continue; }
      if (rest.length > 1) { err('sleep takes at most one time'); continue; }
      const t = rest.length ? parseTime(rest[0]) : { ticks: -1 };
      if (!t) { err(`"${rest[0]}" is not ${TIME_HELP}`); continue; }
      steps.push({ op, ...t });
      continue;
    }
    if (op !== 'wait' && op !== 'hide' && !dir) { err(`"${op}" needs a direction (up, down, left or right)`); continue; }

    if (op === 'walk') {
      const speeds = rest.filter((w) => SPEED_RE.test(w));
      const times = rest.filter((w) => !SPEED_RE.test(w));
      if (!speeds.length && rest.length === 2) { err('the walk speed needs a p after it, e.g. walk up 0.5p 120'); continue; }
      if (speeds.length !== 1 || times.length !== 1) { err('walk needs a speed and a time, e.g. walk up 0.5p 180'); continue; }
      const speed = Number(SPEED_RE.exec(speeds[0])[1]);
      const t = parseTime(times[0]);
      if (!(speed > 0 && speed <= MAX_SPEED)) { err(`speed must be above 0 and at most ${MAX_SPEED}p`); continue; }
      if (!t) { err(`"${times[0]}" is not ${TIME_HELP}`); continue; }
      steps.push({ op, dir, speed, ...t });
    } else {
      if (rest.length !== 1) { err(`${op} needs one time, e.g. ${op}${op === 'wait' || op === 'hide' ? '' : ' down'} 60`); continue; }
      const t = parseTime(rest[0]);
      if (!t) { err(`"${rest[0]}" is not ${TIME_HELP}`); continue; }
      steps.push(op === 'wait' || op === 'hide' ? { op, ...t } : { op, dir, ...(cycleName ? { cycle: cycleName } : {}), ...t });
    }
  }
  return { steps, errors };
}

export function timeToText(s) {
  if (s.ticks === -1) return '-1';
  if (s.rand) return `random${s.rand[0]}-${s.rand[1]}`;
  return String(s.ticks);
}

export function scriptToText(steps) {
  return (steps || [])
    .map((s) => {
      if (s.op === 'walk') return `walk ${s.dir} ${s.speed}p ${timeToText(s)}`;
      if (s.op === 'clock') return 'clock';
      if (s.op === 'loopstart') return 'loopstart';
      if (s.op === 'despawn') return 'despawn';
      if (s.op === 'skipfrom') return `skipfrom ${s.rooms.join(' ')}`;
      if (s.op === 'walkphase') return `walkphase ${s.value}`;
      if (s.op === 'chance') return `chance ${s.percent} ${s.count}${s.shared ? ` shared ${s.shared}` : ''}`;
      if (s.op === 'otherwise') return `otherwise ${s.name} ${s.count}`;
      if (s.op === 'cycledef') return `cycle ${s.name} ${s.dirs.join(' ')}`;
      if (s.op === 'wait' || s.op === 'hide') return `${s.op} ${timeToText(s)}`;
      if (s.op === 'sleep') return s.ticks === -1 ? 'sleep' : `sleep ${timeToText(s)}`;
      if ((s.op === 'text' || s.op === 'bosstext') && s.ref) return `${s.op}${timeToText(s)} @${s.ref}`;
      if (s.op === 'text' || s.op === 'bosstext') { const rows = [...(s.lines || [])]; if (s.big) while (rows.length < BIG_TEXT_ROWS) rows.push(''); return [`${s.big ? 'bigtext' : s.op}${timeToText(s)}`, ...rows].join('\n'); }
      return `${s.op} ${s.dir === 'any' ? 'randomdir' : s.dir === 'room' ? 'roomdir' : s.dir === 'cycle' ? `cycle ${s.cycle}` : s.dir} ${timeToText(s)}`;
    })
    .join('\n');
}

// ticks one loop takes on average; random steps count their middle; `forever` = a step never ends
export function scriptInfo(steps) {
  let ticks = 0;
  let forever = false;
  let random = false;
  for (const s of steps || []) {
    if (s.op === 'clock' || s.op === 'loopstart' || s.op === 'walkphase' || s.op === 'despawn' || s.op === 'cycledef' || s.op === 'otherwise' || s.op === 'skipfrom') continue; // a marker, takes no time
    if (s.op === 'chance') { random = true; continue; } // a dice roll, takes no time itself
    if (s.dir === 'cycle') random = true; // (where in the list he starts is random)
    if (s.ticks === -1) forever = true;
    else if (s.rand) { random = true; ticks += (s.rand[0] + s.rand[1]) / 2; }
    else ticks += Math.max(1, s.ticks | 0);
  }
  return { ticks: Math.round(ticks), forever, random };
}

export const scriptTicks = (steps) => scriptInfo(steps).ticks;

// where the loop is `tick` ticks after its start: { i: step index, t: ticks already spent in it }, or null when the loop
// has random, forever or text steps (no fixed length)
export function scriptSeek(steps, tick) {
  const real = (steps || []).map((s, i) => [s, i]).filter(([s]) => s.op !== 'clock' && s.op !== 'walkphase' && s.op !== 'loopstart' && s.op !== 'despawn' && s.op !== 'cycledef' && s.op !== 'skipfrom');
  if ((steps || []).some((s) => s.op === 'loopstart') || !real.length || real.some(([s]) => s.rand || s.op === 'chance' || s.op === 'otherwise' || s.dir === 'cycle' || s.ticks === -1)) return null;
  // (a text window freezes the game clock, so text steps take no clock time here)
  const len = (s) => (s.op === 'text' || s.op === 'bosstext' ? 0 : Math.max(1, s.ticks | 0));
  const total = real.reduce((a, [s]) => a + len(s), 0);
  if (!total) return null;
  let m = ((Math.floor(tick) % total) + total) % total;
  const pos = m;
  for (const [s, i] of real) {
    const n = len(s);
    if (m < n) return { i, t: m, pos };
    m -= n;
  }
  return null;
}

// ticks to use when drawing the walk path in the editor (forever = ignored, random = the middle)
export const stepTicksForPath = (s) => (s.op === 'clock' || s.op === 'chance' || s.op === 'otherwise' || s.op === 'cycledef' || s.op === 'loopstart' || s.op === 'walkphase' || s.op === 'despawn' || s.op === 'skipfrom' || s.ticks === -1 ? 0 : s.rand ? (s.rand[0] + s.rand[1]) / 2 : s.ticks);
