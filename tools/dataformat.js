// Shared by server.js and tools/import-bundle.mjs: validation + readable JSON
// formatting for data/collision/room_<n>.json and data/enemies/room_<n>.json.
import { INTERIOR_DESIGNS } from '../src/rooms.js?v=mx86i6h2'; // the interior picture count lives in one place

const DIRS = ['up', 'down', 'left', 'right'];
const OPS = ['face', 'animate', 'walk', 'wait', 'sleep', 'text', 'bosstext', 'clock', 'chance', 'loopstart', 'walkphase', 'despawn', 'hide', 'otherwise', 'cycledef', 'skipfrom'];

// room ids: 5 stays a number, t5 / i5 are written as strings
const rid = (v) => (/^\d+$/.test(String(v)) ? String(Number(v)) : JSON.stringify(String(v)));

export function validateCollision(c) {
  if (!c || typeof c !== 'object') return 'payload is not an object';
  const { cols, rows, solid, warps } = c;
  if (!Number.isInteger(cols) || !Number.isInteger(rows)) return 'cols/rows must be integers';
  if (cols < 1 || rows < 1 || cols > 1024 || rows > 1024) return 'cols/rows out of range';
  if (!Array.isArray(solid) || solid.length !== rows) return 'solid must have one string per row';
  for (const row of solid) {
    if (typeof row !== 'string' || row.length !== cols || /[^0123]/.test(row)) {
      return 'every solid row must be a string of 0/1/2 with length = cols';
    }
  }
  if (c.fine !== undefined) {
    if (!c.fine || typeof c.fine !== 'object' || Array.isArray(c.fine)) return 'fine must be an object';
    for (const [k, v] of Object.entries(c.fine)) {
      const m = /^(\d+),(\d+)$/.exec(k);
      if (!m || Number(m[1]) >= cols || Number(m[2]) >= rows) return 'fine key must be "tx,ty" inside the room';
      if (typeof v !== 'string' || !/^[0-3]{4}$/.test(v)) return 'fine value must be 4 digits (0-3): top-left, top-right, bottom-left, bottom-right';
    }
  }
  for (const [key, ok] of [['water', /[^0123]/], ['electric', /[^012]/]]) {
    if (c[key] === undefined) continue;
    const cell = Array.isArray(c[key]) && c[key].length === rows * 2, tile = Array.isArray(c[key]) && c[key].length === rows;
    if (!cell && !tile) return `${key} must have one string per 8x8 cell row (2 x rows)`;
    for (const row of c[key]) if (typeof row !== 'string' || row.length !== (cell ? cols * 2 : cols) || ok.test(row)) return `every ${key} row must be a string of digits with length = 2 x cols (water 0-3, electric 0-2)`;
  }
  if (!Array.isArray(warps)) return 'warps must be an array';
  for (const w of warps) {
    for (const k of ['tx', 'ty']) {
      if (!w || !Number.isInteger(w[k])) return `warp field "${k}" must be an integer`;
    }
    if (!(Number.isInteger(w.room) && w.room >= 0) && !(typeof w.room === 'string' && /^[tie]\d+$/.test(w.room))) return 'warp room must be a number, or t / i / e in front of a number (t5, i3, e1)';
    for (const k of ['x', 'y']) { // null = NONE: keep the player's own coordinate when warping
      if (!(Number.isInteger(w[k]) || w[k] === null)) return `warp field "${k}" must be an integer or null (none)`;
    }
    if (w.tx < 0 || w.tx >= cols || w.ty < 0 || w.ty >= rows) return 'warp tile out of range';
    if (w.nobino !== undefined && typeof w.nobino !== 'boolean') return 'warp nobino must be true or false';
    if (w.edge !== undefined && !['top', 'left', 'right', 'bottom', 'bl', 'br', 'lr'].includes(w.edge)) return 'warp edge must be top, left, right, bottom, bl, br or lr';
    if (w.alt !== undefined) {
      if (w.edge !== 'bl' && w.edge !== 'br' && w.edge !== 'lr') return 'only a corner (bl / br) or left-right (lr) warp has an alt warp';
      const a = w.alt;
      if (!a || !(Number.isInteger(a.room) && a.room >= 0) && !(typeof a.room === 'string' && /^[tie]\d+$/.test(a.room))) return 'alt warp room must be a number, or t / i / e in front of a number';
      for (const k of ['x', 'y']) if (!(Number.isInteger(a[k]) || a[k] === null)) return `alt warp field "${k}" must be an integer or null (none)`;
    }
  }
  return null;
}

// Hand-formatted JSON so the files stay readable (one row of tiles per line).
export function formatCollision(id, c) {
  const rows = c.solid.map((r) => `    "${r}"`).join(',\n');
  const warps = c.warps
    .slice()
    .sort((a, b) => a.ty - b.ty || a.tx - b.tx)
    .map((w) => `    { "tx": ${w.tx}, "ty": ${w.ty}, "room": ${rid(w.room)}, "x": ${w.x ?? null}, "y": ${w.y ?? null}${w.edge ? `, "edge": "${w.edge}"` : ''}${w.nobino ? ', "nobino": true' : ''}${w.alt ? `, "alt": { "room": ${rid(w.alt.room)}, "x": ${w.alt.x ?? null}, "y": ${w.alt.y ?? null} }` : ''} }`)
    .join(',\n');
  return (
    `{\n  "room": ${rid(id)},\n  "cols": ${c.cols},\n  "rows": ${c.rows},\n` +
    `  "solid": [\n${rows}\n  ],\n` +
    (c.fine && Object.keys(c.fine).length ? `  "fine": {\n${Object.keys(c.fine).sort((a, b) => { const [ax, ay] = a.split(',').map(Number); const [bx, by] = b.split(',').map(Number); return ay - by || ax - bx; }).map((k) => `    "${k}": "${c.fine[k]}"`).join(',\n')}\n  },\n` : '') +
    (c.water && c.water.some((r) => /[123]/.test(r)) ? `  "water": [\n${c.water.map((r) => `    "${r}"`).join(',\n')}\n  ],\n` : '') +
    (c.electric && c.electric.some((r) => /[12]/.test(r)) ? `  "electric": [\n${c.electric.map((r) => `    "${r}"`).join(',\n')}\n  ],\n` : '') +
    `  "warps": [${warps ? `\n${warps}\n  ` : ''}]\n}\n`
  );
}


function validateSteps(script, n) {
  if (!Array.isArray(script) || script.length > 500) return `${n}: script must be a list`;
    for (const [j, s] of script.entries()) {
      const m = `${n} step ${j + 1}`;
      if (!s || !OPS.includes(s.op)) return `${m}: bad op`;
      if (!Number.isInteger(s.ticks) || (s.ticks < 1 && s.ticks !== -1) || s.ticks > 1000000) return `${m}: bad ticks`;
      if (s.rand !== undefined) {
        if (!Array.isArray(s.rand) || s.rand.length !== 2 || !s.rand.every(Number.isInteger) || s.rand[0] < 1 || s.rand[1] < s.rand[0] || s.rand[1] !== s.ticks) return `${m}: bad random range`;
      }
      if (s.op === 'text' || s.op === 'bosstext') {
        if (s.ref !== undefined && !(typeof s.ref === 'string' && /^[a-z0-9_-]{1,40}$/.test(s.ref))) return `${m}: bad shared text code`;
        if (!Array.isArray(s.lines) || s.lines.length !== 3 || s.lines.some((l) => typeof l !== 'string' || l.length > 20)) return `${m}: text needs 3 rows of at most 20 letters`;
      } else if (s.op === 'chance') {
        if (!(Number.isFinite(s.percent) && s.percent >= 0 && s.percent <= 100) || !Number.isInteger(s.count) || s.count < 1) return `${m}: bad chance`;
        if (s.shared !== undefined && !(typeof s.shared === 'string' && /^[a-z0-9_]{1,20}$/.test(s.shared))) return `${m}: bad shared name`;
      } else if (s.op === 'otherwise') {
        if (!(typeof s.name === 'string' && /^[a-z0-9_]{1,20}$/.test(s.name)) || !Number.isInteger(s.count) || s.count < 1) return `${m}: bad otherwise`;
      } else if (s.op === 'skipfrom') {
        if (!Array.isArray(s.rooms) || !s.rooms.length || s.rooms.length > 40 || s.rooms.some((r) => !(Number.isInteger(r) || (typeof r === 'string' && /^[a-z][0-9]{1,3}$/.test(r))))) return `${m}: bad room list`;
      } else if (s.op === 'cycledef') {
        if (!(typeof s.name === 'string' && /^[a-z0-9_]{1,20}$/.test(s.name)) || !Array.isArray(s.dirs) || !s.dirs.length || s.dirs.length > 64 || s.dirs.some((d) => !DIRS.includes(d))) return `${m}: bad cycle`;
      } else if ((s.op === 'face' || s.op === 'animate') && s.dir === 'cycle') {
        if (!(typeof s.cycle === 'string' && /^[a-z0-9_]{1,20}$/.test(s.cycle))) return `${m}: bad cycle name`;
      } else if (s.op !== 'wait' && s.op !== 'hide' && s.op !== 'sleep' && s.op !== 'clock' && s.op !== 'loopstart' && s.op !== 'walkphase' && s.op !== 'despawn' && !DIRS.includes(s.dir) && !((s.op === 'face' || s.op === 'animate') && (s.dir === 'any' || s.dir === 'room'))) return `${m}: bad dir`;
      if (s.op === 'walk' && !(Number.isFinite(s.speed) && s.speed > 0 && s.speed <= 4)) return `${m}: bad speed`;
    }
  return null;
}

export function validateEnemies(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.enemies)) return 'enemies must be an array';
  if (c.enemies.length > 200) return 'too many enemies';
  for (const [i, e] of c.enemies.entries()) {
    const n = `enemy ${i + 1}`;
    if (!e || typeof e !== 'object') return `${n}: not an object`;
    if (typeof e.type !== 'string' || !/^[a-z0-9_]{1,24}$/.test(e.type)) return `${n}: bad type`;
    if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || e.x < 0 || e.y < 0) return `${n}: x/y must be numbers >= 0`;
    if (!DIRS.includes(e.facing)) return `${n}: bad facing`;
    if (typeof e.loop !== 'boolean') return `${n}: loop must be true/false`;
    if (e.palette !== undefined && !/^[A-Za-z0-9_-]{1,24}$/.test(e.palette)) return `${n}: bad palette name`;
    if (e.vision !== undefined) { // a wider / narrower line of sight of this guard: { beam, nearBeam } (see enemy.js visionProfile)
      if (!e.vision || typeof e.vision !== 'object' || Array.isArray(e.vision)) return `${n}: vision must be an object`;
      for (const [k, v] of Object.entries(e.vision)) if (!['beam', 'nearBeam', 'nearLen', 'range'].includes(k) || !(Number.isFinite(v) && v >= 0 && v <= 999)) return `${n}: bad vision ${k}`;
    }
    const bad = validateSteps(e.script, n);
    if (bad) return bad;
    if (e.scripts !== undefined) { // a script of its own per difficulty (replaces `script` there): { hard: [steps], extreme: [steps] }
      if (!e.scripts || typeof e.scripts !== 'object' || Array.isArray(e.scripts)) return `${n}: scripts must be an object keyed by difficulty`;
      for (const [d, st] of Object.entries(e.scripts)) {
        if (!/^[a-z0-9_]{1,24}$/.test(d)) return `${n}: scripts.${d}: bad difficulty name`;
        const b2 = validateSteps(st, `${n} (${d})`);
        if (b2) return b2;
      }
    }
  }
  return null;
}

export function validateItems(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.items)) return 'items must be an array';
  if (c.items.length > 500) return 'too many items';
  for (const [i, it] of c.items.entries()) {
    const n = `item ${i + 1}`;
    if (!it || typeof it !== 'object') return `${n}: not an object`;
    if (typeof it.id !== 'string' || !/^[a-z0-9_]{1,24}$/.test(it.id)) return `${n}: bad id`;
    if (!Number.isFinite(it.x) || !Number.isFinite(it.y) || it.x < 0 || it.y < 0) return `${n}: x/y must be numbers >= 0`;
    if (it.count !== undefined && (!Number.isInteger(it.count) || it.count < 1 || it.count > 9999)) return `${n}: bad count`;
    for (const k of ['flipH', 'flipV']) if (it[k] !== undefined && typeof it[k] !== 'boolean') return `${n}: ${k} must be true or false`;
    if (it.trapPal !== undefined && !['green', 'green2', 'grey'].includes(it.trapPal)) return `${n}: trapPal must be green, green2 or grey`;
    for (const k of ['palette', 'look']) if (it[k] !== undefined && !(typeof it[k] === 'string' && /^[a-z0-9_]{1,24}$/.test(it[k]))) return `${n}: ${k} must be a short lowercase word`;
    if (it.card !== undefined && !(Number.isInteger(it.card) && it.card >= 1 && it.card <= 8)) return `${n}: card must be 1 to 8`;
    for (const k of ['bx', 'by']) if (it[k] !== undefined && !(Number.isFinite(it[k]) && it[k] >= 0)) return `${n}: ${k} must be a number >= 0`;
    if (it.speed !== undefined && !(Number.isFinite(it.speed) && it.speed > 0 && it.speed <= 20)) return `${n}: speed must be above 0 and at most 20`;
    if (it.start !== undefined && !(Number.isInteger(it.start) && it.start >= 0 && it.start <= 100000)) return `${n}: start must be 0 to 100000`;
    if (it.wait !== undefined && !(Number.isInteger(it.wait) && it.wait >= 0 && it.wait <= 3600)) return `${n}: wait must be 0 to 3600`;
    if (it.text !== undefined && (typeof it.text !== 'string' || it.text.length > 1500)) return `${n}: text must be a string of up to 1500 characters`;
  }
  return null;
}

export function formatItems(id, c) {
  const rows = c.items.map((it) => `    { "id": ${JSON.stringify(it.id)}, "x": ${it.x}, "y": ${it.y}${it.count !== undefined ? `, "count": ${it.count}` : ''}${it.card ? `, "card": ${it.card}` : ''}${it.palette ? `, "palette": ${JSON.stringify(it.palette)}` : ''}${it.look ? `, "look": ${JSON.stringify(it.look)}` : ''}${it.trapPal && it.trapPal !== 'green' ? `, "trapPal": ${JSON.stringify(it.trapPal)}` : ''}${it.flipH ? ', "flipH": true' : ''}${it.flipV ? ', "flipV": true' : ''}${['bx', 'by', 'speed', 'wait', 'start'].map((k) => (it[k] !== undefined ? `, "${k}": ${it[k]}` : '')).join('')}${it.text ? `, "text": ${JSON.stringify(it.text)}` : ''} }`);
  return `{\n  "room": ${rid(id)},\n  "items": [${rows.length ? `\n${rows.join(',\n')}\n  ` : ''}]\n}\n`;
}

function formatSteps(script, pad) {
  return script
    .map((s) => {
      const f = [`"op": ${JSON.stringify(s.op)}`];
      if (!['wait', 'hide', 'sleep', 'text', 'bosstext', 'clock', 'chance', 'loopstart', 'walkphase', 'despawn', 'otherwise', 'cycledef', 'skipfrom'].includes(s.op)) f.push(`"dir": ${JSON.stringify(s.dir)}`);
      if (s.dir === 'cycle') f.push(`"cycle": ${JSON.stringify(s.cycle)}`);
      if (s.op === 'otherwise') f.push(`"name": ${JSON.stringify(s.name)}`, `"count": ${s.count}`);
      if (s.op === 'cycledef') f.push(`"name": ${JSON.stringify(s.name)}`, `"dirs": ${JSON.stringify(s.dirs)}`);
      if (s.op === 'walk') f.push(`"speed": ${s.speed}`);
      if (s.op === 'skipfrom') f.push(`"rooms": ${JSON.stringify(s.rooms)}`);
      if (s.op === 'walkphase') f.push(`"value": ${s.value}`);
      if (s.op === 'chance') f.push(`"percent": ${s.percent}`, `"count": ${s.count}`);
      if (s.op === 'chance' && s.shared) f.push(`"shared": ${JSON.stringify(s.shared)}`);
      f.push(`"ticks": ${s.ticks}`);
      if (s.rand) f.push(`"rand": [${s.rand[0]}, ${s.rand[1]}]`);
      if (s.ref) f.push(`"ref": ${JSON.stringify(s.ref)}`);
      if (s.lines) f.push(`"lines": ${JSON.stringify(s.lines)}`);
      return `${pad}{ ${f.join(', ')} }`;
    })
    .join(',\n');
}

export function formatEnemies(id, c) {
  const guards = c.enemies.map((e) => {
    const steps = formatSteps(e.script, '        ');
    const alt = e.scripts && Object.keys(e.scripts).length
      ? `,\n      "scripts": {\n${Object.entries(e.scripts).map(([d, st]) => `        ${JSON.stringify(d)}: [${st.length ? `\n${formatSteps(st, '          ')}\n        ` : ''}]`).join(',\n')}\n      }`
      : '';
    return (
      `    {\n      "type": ${JSON.stringify(e.type)}, "x": ${e.x}, "y": ${e.y}, "facing": ${JSON.stringify(e.facing)}, "loop": ${e.loop},${e.palette && e.palette !== 'default' ? ` "palette": ${JSON.stringify(e.palette)},` : ''}${e.vision ? ` "vision": ${JSON.stringify(e.vision)},` : ''}\n` +
      `      "script": [${steps ? `\n${steps}\n      ` : ''}]${alt}\n    }`
    );
  });
  return `{\n  "room": ${rid(id)},\n  "enemies": [${guards.length ? `\n${guards.join(',\n')}\n  ` : ''}]\n}\n`;
}

// data/palettes/<character>.json: { character, palettes: { name: [null, "#rrggbb", ...] } }
// Slot 0 is the transparent slot; every palette has the same number of slots.
export function validatePalettes(c) {
  if (!c || typeof c !== 'object' || !c.palettes || typeof c.palettes !== 'object') return 'palettes must be an object';
  const names = Object.keys(c.palettes);
  if (!names.includes('default')) return 'a "default" palette is required';
  if (names.length > 60) return 'too many palettes';
  const def = c.palettes.default;
  if (!Array.isArray(def) || def.length < 2 || def.length > 64) return 'default palette must have 2 to 64 slots';
  for (const name of names) {
    if (!/^[A-Za-z0-9_-]{1,24}$/.test(name)) return `bad palette name "${name}"`;
    const arr = c.palettes[name];
    if (!Array.isArray(arr) || arr.length !== def.length) return `palette "${name}" needs exactly ${def.length} slots`;
    if (arr[0] !== null) return `palette "${name}": slot 0 must be null (transparent)`;
    for (let i = 1; i < arr.length; i++) {
      if (typeof arr[i] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(arr[i])) return `palette "${name}" slot ${i}: use #rrggbb`;
    }
  }
  return null;
}

export function formatPalettes(name, c) {
  const rows = Object.keys(c.palettes)
    .sort((a, b) => (a === 'default' ? -1 : b === 'default' ? 1 : a.localeCompare(b)))
    .map((n) => `    ${JSON.stringify(n)}: [${c.palettes[n].map((v) => JSON.stringify(v)).join(', ')}]`);
  return `{\n  "character": ${JSON.stringify(name)},\n  "palettes": {\n${rows.join(',\n')}\n  }\n}\n`;
}

// ---- save slot (data/save/slot1.json) ----------------------------------------
export function validateSave(d) {
  if (!d || typeof d !== 'object') return 'save is not an object';
  if (d.version !== 1) return 'unknown save version';
  if (typeof d.difficulty !== 'string') return 'difficulty missing';
  if (!d.room || !(Number.isInteger(d.room.id) || /^[tie]\d+$/.test(String(d.room.id))) || !Number.isFinite(d.room.x) || !Number.isFinite(d.room.y)) return 'room position missing';
  if (!d.player || !Number.isFinite(d.player.hp) || !Number.isFinite(d.player.ammo)) return 'player data missing';
  if (!Array.isArray(d.weapons) || !Array.isArray(d.items)) return 'weapons/items must be arrays';
  if (!d.progress || typeof d.progress !== 'object') return 'progress missing';
  return null;
}

// the BEST SCORES table (src/scores.js): { savedAt, main: { easy: [...], ... }, versus: { teams: [...], clash: [...] } }
export function validateScores(d) {
  if (!d || typeof d !== 'object') return 'scores is not an object';
  if (!d.main || typeof d.main !== 'object' || Array.isArray(d.main)) return 'main must be an object';
  if (!d.versus || typeof d.versus !== 'object' || Array.isArray(d.versus)) return 'versus must be an object';
  for (const part of [d.main, d.versus]) for (const v of Object.values(part)) if (!Array.isArray(v) || v.length > 50) return 'every page must be a short list';
  return null;
}
export function formatScores(_id, d) {
  return JSON.stringify(d, null, 1) + '\n';
}

export function formatSave(_id, d) {
  return JSON.stringify(d, null, 1) + '\n';
}

// ---- room data (music + transceiver call) ----------------------------------------------------------
// data/rooms/room_<id>.json: { room, music: null | 0 | track number, call: null | { who: "B"|"S"|"D"|"J", pages: [text, ...] } }
//   music null = keep whatever is playing, 0 = silence, 1.. = NSF track number
export const CALLERS = ['B', 'S', 'D', 'J'];
export const CALL_COLS = 25; // letters per row of the transceiver text box
export const CALL_ROWS = 6; // rows per page

// how many rows a page takes once it is word-wrapped (same rule as the transceiver)
export function wrapCall(text, cols = CALL_COLS) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(/ +/).filter(Boolean)) {
      let word = w;
      while (word.length > cols) { // a word longer than a row is cut
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, cols));
        word = word.slice(cols);
      }
      if (line && (line + ' ' + word).length > cols) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

export function validateRoomMeta(c) {
  if (!c || typeof c !== 'object') return 'payload is not an object';
  if (!(c.music === null || c.music === undefined || (Number.isInteger(c.music) && c.music >= 0 && c.music <= 255))) return 'music must be null, 0 (silence) or a track number';
  if (c.name !== undefined && c.name !== null && (typeof c.name !== 'string' || c.name.length > 24)) return 'name must be text of up to 24 letters';
  const checkPages = (pages, label) => {
    if (!Array.isArray(pages) || pages.length < 1 || pages.length > 40) return `${label}: a call needs 1 to 40 pages`;
    for (const [i, p] of pages.entries()) {
      if (typeof p !== 'string' || p.length > 400) return `${label} page ${i + 1}: too long`;
      if (wrapCall(p).length > CALL_ROWS) return `${label} page ${i + 1}: more than ${CALL_ROWS} rows of ${CALL_COLS} letters`;
    }
    return null;
  };
  if (c.call !== null && c.call !== undefined) { // old single-call form, still accepted
    if (typeof c.call !== 'object' || !CALLERS.includes(c.call.who)) return 'call.who must be B, S, D or J';
    const e = checkPages(c.call.pages, 'call');
    if (e) return e;
  }
  if (c.calls !== undefined && c.calls !== null) {
    if (typeof c.calls !== 'object' || Array.isArray(c.calls)) return 'calls must be an object keyed by B, S, D, J';
    for (const k of Object.keys(c.calls)) {
      if (!CALLERS.includes(k)) return `calls.${k}: caller must be B, S, D or J`;
      const e = checkPages(c.calls[k], `calls.${k}`);
      if (e) return e;
    }
  }
  if (c.callRefs !== undefined && c.callRefs !== null) { // calls of the call library (data/text/calls.json): { B: 'code' }
    if (typeof c.callRefs !== 'object' || Array.isArray(c.callRefs)) return 'callRefs must be an object keyed by B, S, D, J';
    for (const [k, v] of Object.entries(c.callRefs)) {
      if (!CALLERS.includes(k)) return `callRefs.${k}: caller must be B, S, D or J`;
      if (typeof v !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(v)) return `callRefs.${k}: a call code is letters, digits, - and _ (up to 40)`;
    }
  }
  if (c.checkpoint !== undefined && typeof c.checkpoint !== 'boolean') return 'checkpoint must be true or false';
  if (c.autoAlert !== undefined && typeof c.autoAlert !== 'boolean') return 'autoAlert must be true or false';
  if (c.backup !== undefined && typeof c.backup !== 'boolean') return 'backup must be true or false';
  if (c.gas !== undefined && typeof c.gas !== 'boolean') return 'gas must be true or false';
  if (c.freqSwitch !== undefined && !(Array.isArray(c.freqSwitch) && c.freqSwitch.every((k) => ['B', 'S', 'D'].includes(k)))) return 'freqSwitch must be a list of B, S and / or D';
  if (c.electric !== undefined && typeof c.electric !== 'boolean') return 'electric must be true or false';
  if (c.water !== undefined && typeof c.water !== 'boolean') return 'water must be true or false';
  if (c.gasSpots !== undefined && !(Array.isArray(c.gasSpots) && c.gasSpots.length <= 200 && c.gasSpots.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => Number.isInteger(v) && v >= 0 && v <= 4096)))) return 'gasSpots must be a list of [x, y] whole numbers';
  if (c.callFrom !== undefined && c.callFrom !== null) {
    if (!CALLERS.includes(c.callFrom)) return 'callFrom must be B, S, D, J or null';
    if (!(c.calls && c.calls[c.callFrom]) && !(c.callRefs && c.callRefs[c.callFrom])) return 'callFrom needs a call written for that caller';
  }
  if (c.section !== undefined && !(Number.isInteger(c.section) && c.section >= 1 && c.section <= 14)) return 'section must be a whole number from 1 to 14';
  if (c.design !== undefined && !(Number.isInteger(c.design) && c.design >= 1 && c.design <= INTERIOR_DESIGNS)) return `design must be a whole number from 1 to ${INTERIOR_DESIGNS}`;
  if (c.truck !== undefined && c.truck !== null) {
    const t = c.truck;
    if (typeof t !== 'object') return 'truck must be an object';
    for (const k of ['move', 'capture']) {
      const e = t[k];
      if (!e || typeof e !== 'object') return `truck.${k} is missing`;
      if (typeof e.on !== 'boolean') return `truck.${k}.on must be true or false`;
      if (!Array.isArray(e.lines) || e.lines.length !== 3 || e.lines.some((s) => typeof s !== 'string' || s.length > 20)) return `truck.${k}.lines: 3 rows of up to 20 letters`;
      if (!Number.isInteger(e.ticks) || e.ticks < -1 || e.ticks > 100000) return `truck.${k}.ticks must be -1 or a number of ticks`;
    }
    const c2 = t.capture;
    if (!(c2.room === null || (Number.isInteger(c2.room) && c2.room >= 0) || (typeof c2.room === 'string' && /^[tie]\d+$/.test(c2.room)))) return 'truck.capture.room is not a room id';
    if (!Number.isInteger(c2.x) || !Number.isInteger(c2.y) || c2.x < 0 || c2.y < 0) return 'truck.capture x / y must be whole numbers';
  }
  return null;
}

// the calls of a room: { B:[pages], J:[pages] } (old files with one "call" are converted by normCalls)
export function normCalls(c) {
  const calls = {};
  if (c.calls && typeof c.calls === 'object') for (const k of CALLERS) if (Array.isArray(c.calls[k]) && c.calls[k].length) calls[k] = c.calls[k].map(String);
  const callRefs = {};
  if (c.callRefs && typeof c.callRefs === 'object') for (const k of CALLERS) if (typeof c.callRefs[k] === 'string' && c.callRefs[k]) callRefs[k] = c.callRefs[k];
  let callFrom = c.callFrom && (calls[c.callFrom] || callRefs[c.callFrom]) ? c.callFrom : null;
  if (c.call && CALLERS.includes(c.call.who) && Array.isArray(c.call.pages) && c.call.pages.length && !Object.keys(calls).length) {
    calls[c.call.who] = c.call.pages.map(String);
    callFrom = c.call.who; // the old single call always rang
  }
  return { calls, callRefs, callFrom };
}

export function formatRoomMeta(id, c) {
  const { calls, callRefs, callFrom } = normCalls(c);
  const refKeys = CALLERS.filter((k) => callRefs[k]);
  const keys = CALLERS.filter((k) => calls[k] && !callRefs[k]); // a call that is in the library is not written into the room file again
  const refsText = refKeys.length ? `,\n  "callRefs": {\n${refKeys.map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(callRefs[k])}`).join(',\n')}\n  }` : '';
  const callsText = keys.length
    ? `{\n${keys.map((k) => `    ${JSON.stringify(k)}: [\n${calls[k].map((p) => `      ${JSON.stringify(p)}`).join(',\n')}\n    ]`).join(',\n')}\n  }`
    : '{}';
  const truck = c.truck ? `,\n  "truck": ${JSON.stringify(c.truck)}` : '';
  const section = c.section && c.section !== 1 ? `,\n  "section": ${c.section}` : '';
  const name = c.name ? `,\n  "name": ${JSON.stringify(c.name)}` : '';
  const design = c.design && c.design !== 1 ? `,\n  "design": ${c.design}` : '';
  const autoAlert = c.autoAlert ? ',\n  "autoAlert": true' : '';
  const backup = typeof c.backup === 'boolean' ? `,\n  "backup": ${c.backup}` : '';
  const gas = c.gas ? ',\n  "gas": true' : '';
  const electric = c.electric ? ',\n  "electric": true' : '';
  const freqSwitch = Array.isArray(c.freqSwitch) && c.freqSwitch.length ? `,\n  "freqSwitch": ${JSON.stringify(c.freqSwitch)}` : '';
  const water = c.water ? ',\n  "water": true' : '';
  const gasSpots = c.gas && Array.isArray(c.gasSpots) && c.gasSpots.length ? `,\n  "gasSpots": ${JSON.stringify(c.gasSpots)}` : '';
  const checkpoint = c.checkpoint ? ',\n  "checkpoint": true' : '';
  return `{\n  "room": ${rid(id)},\n  "music": ${c.music === undefined ? 'null' : JSON.stringify(c.music)}${name},\n  "calls": ${callsText},\n  "callFrom": ${JSON.stringify(callFrom)}${refsText}${section}${checkpoint}${autoAlert}${electric}${freqSwitch}${water}${gas}${gasSpots}${backup}${design}${truck}\n}\n`;
}

// data/music/all.json: { tracks: { "1": { name, start, end } } }  (seconds; end 0 = no loop jump)
export function validateMusic(c) {
  if (!c || typeof c !== 'object' || !c.tracks || typeof c.tracks !== 'object') return 'tracks must be an object';
  if (c.sfx !== undefined) {
    if (!c.sfx || typeof c.sfx !== 'object') return 'sfx must be an object';
    for (const [k, v] of Object.entries(c.sfx)) if (!/^[A-Za-z]{1,24}$/.test(k) || !Number.isInteger(v) || v < 1 || v > 255) return `sfx "${k}": the track must be a number from 1 to 255`;
  }
  for (const [k, t] of Object.entries(c.tracks)) {
    if (!/^\d{1,3}$/.test(k)) return `bad track number "${k}"`;
    if (!t || typeof t !== 'object') return `track ${k}: not an object`;
    if (t.name !== undefined && (typeof t.name !== 'string' || t.name.length > 32)) return `track ${k}: name is up to 32 letters`;
    for (const f of ['start', 'end']) if (t[f] !== undefined && !(Number.isFinite(t[f]) && t[f] >= 0 && t[f] <= 7200)) return `track ${k}: ${f} must be seconds from 0 to 7200`;
    if (t.end > 0 && t.start !== undefined && t.end <= t.start) return `track ${k}: the loop end must come after the loop start`;
  }
  // the KSS songs ("kss": { "<song 1..>": ... }) and the MP3 files ("mp3": { "<file name>": ... }) have their own names / loop points
  for (const [grp, keyOk] of [['kss', (k) => /^\d{1,3}$/.test(k)], ['mp3', (k) => /^[^"\\/<>:|?*\x00-\x1f]{1,120}$/.test(k)]]) {
    if (c[grp] === undefined) continue;
    if (!c[grp] || typeof c[grp] !== 'object') return `${grp} must be an object`;
    for (const [k, t] of Object.entries(c[grp])) {
      if (!keyOk(k)) return `${grp}: bad key "${k}"`;
      if (!t || typeof t !== 'object') return `${grp} ${k}: not an object`;
      if (t.name !== undefined && (typeof t.name !== 'string' || t.name.length > 32)) return `${grp} ${k}: name is up to 32 letters`;
      for (const f of ['start', 'end']) if (t[f] !== undefined && !(Number.isFinite(t[f]) && t[f] >= 0 && t[f] <= 7200)) return `${grp} ${k}: ${f} must be seconds from 0 to 7200`;
      if (t.end > 0 && t.start !== undefined && t.end <= t.start) return `${grp} ${k}: the loop end must come after the loop start`;
    }
  }
  return null;
}

export function formatMusic(id, c) {
  const rows = Object.keys(c.tracks).sort((a, b) => Number(a) - Number(b)).map((k) => {
    const t = c.tracks[k];
    const f = [];
    if (t.name) f.push(`"name": ${JSON.stringify(t.name)}`);
    f.push(`"start": ${t.start || 0}`, `"end": ${t.end || 0}`);
    return `    ${JSON.stringify(k)}: { ${f.join(', ')} }`;
  });
  const sfx = Object.keys(c.sfx || {}).sort().map((k) => `    ${JSON.stringify(k)}: ${c.sfx[k]}`);
  const grp = (name) => {
    const g = c[name] || {};
    const ks = Object.keys(g).sort((a, b) => (name === 'kss' ? Number(a) - Number(b) : a.localeCompare(b)));
    if (!ks.length) return '';
    const r = ks.map((k) => {
      const t = g[k];
      const f = [];
      if (t.name) f.push(`"name": ${JSON.stringify(t.name)}`);
      f.push(`"start": ${t.start || 0}`, `"end": ${t.end || 0}`);
      return `    ${JSON.stringify(k)}: { ${f.join(', ')} }`;
    });
    return `,\n  "${name}": {\n${r.join(',\n')}\n  }`;
  };
  return `{\n  "tracks": {${rows.length ? `\n${rows.join(',\n')}\n  ` : ''}},\n  "sfx": {${sfx.length ? `\n${sfx.join(',\n')}\n  ` : ''}}${grp('kss')}${grp('mp3')}\n}\n`;
}

// data/contacts/all.json: the transceiver number (the two digits after 120.) of B, S, D and J
export function validateContacts(c) {
  if (!c || typeof c !== 'object') return 'payload is not an object';
  const seen = new Set();
  for (const k of CALLERS) {
    if (!Number.isInteger(c[k]) || c[k] < 0 || c[k] > 99) return `${k}: the number must be 0 to 99`;
    if (seen.has(c[k])) return 'every person needs a different number';
    seen.add(c[k]);
  }
  if (c.later !== undefined) { // the numbers after the frequency event (J never changes)
    if (!c.later || typeof c.later !== 'object' || Array.isArray(c.later)) return 'later must be an object';
    for (const [k, v] of Object.entries(c.later)) {
      if (!CALLERS.includes(k) || k === 'J') return `later.${k}: only B, S and D have a later number`;
      if (!Number.isInteger(v) || v < 0 || v > 99) return `later.${k}: the number must be 0 to 99`;
      if (seen.has(v)) return 'every number (first and later) must be different';
      seen.add(v);
    }
  }
  return null;
}

export function formatContacts(id, c) {
  const later = c.later && Object.keys(c.later).length ? `, "later": { ${Object.keys(c.later).map((k) => `"${k}": ${c.later[k]}`).join(', ')} }` : '';
  return `{ ${CALLERS.map((k) => `"${k}": ${c[k]}`).join(', ')}${later} }\n`;
}

// data/animations/all.json: { offsets: { "<sprite key>": [dx, dy] }, ticks: { "<animation key>": [ticks per frame, ...] } }
// (the animation editor, N). Keys look like player/unarmed/down/walk1, prop/bullet, player/unarmed/down/walk.
const ANIM_KEY = /^[a-z0-9_]+(\/[a-z0-9_]+){0,5}$/;
export function validateAnimations(c) {
  if (!c || typeof c !== 'object') return 'payload is not an object';
  for (const [k, v] of Object.entries(c.offsets || {})) {
    if (!ANIM_KEY.test(k)) return `bad offset key "${k}"`;
    if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => Number.isInteger(n) && Math.abs(n) <= 64)) return `offset "${k}": two whole numbers from -64 to 64`;
  }
  for (const [k, v] of Object.entries(c.ticks || {})) {
    if (!ANIM_KEY.test(k)) return `bad timing key "${k}"`;
    if (!Array.isArray(v) || v.length < 1 || v.length > 8 || !v.every((n) => Number.isInteger(n) && n >= 1 && n <= 3600)) return `timing "${k}": whole ticks from 1 to 3600`;
  }
  return null;
}

export function formatAnimations(id, c) {
  const rows = (o) => Object.keys(o || {}).sort().map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`);
  const block = (o) => { const r = rows(o); return r.length ? `\n${r.join(',\n')}\n  ` : ''; };
  return `{\n  "offsets": {${block(c.offsets)}},\n  "ticks": {${block(c.ticks)}}\n}\n`;
}

// data/map/all.json: the map layout known beforehand + the name of every section (the L map editor)
//   { "sections": { "1": { "name": "JUNGLE", "rooms": { "1": [0, 0], "2": [1, 0] } } } }
// A room listed here always sits on that cell of its section's map; rooms not listed are placed as you walk (old behaviour).
export function validateMap(c) {
  if (!c || typeof c !== 'object' || !c.sections || typeof c.sections !== 'object') return 'payload needs a "sections" object';
  for (const [sec, s] of Object.entries(c.sections)) {
    if (!/^([1-9]|1[0-4])$/.test(sec)) return `section "${sec}": a number from 1 to 14`;
    if (!s || typeof s !== 'object') return `section ${sec}: not an object`;
    if (s.name !== undefined && (typeof s.name !== 'string' || s.name.length > 14 || /[^A-Za-z0-9 .,'!?#*-]/.test(s.name))) return `section ${sec}: name up to 14 letters, numbers, spaces or . , ' ! ? # * -`;
    const used = new Set();
    for (const [id, pos] of Object.entries(s.rooms || {})) {
      if (!/^\d+$/.test(id)) return `section ${sec}: room "${id}" must be a normal room number`;
      if (!Array.isArray(pos) || pos.length !== 2 || !pos.every((n) => Number.isInteger(n) && Math.abs(n) <= 99)) return `section ${sec}, room ${id}: the place is two whole numbers from -99 to 99`;
      const key = pos.join(',');
      if (used.has(key)) return `section ${sec}: two rooms share the place ${key}`;
      used.add(key);
    }
  }
  return null;
}

export function formatMap(id, c) {
  const secs = Object.keys(c.sections).sort((a, b) => Number(a) - Number(b)).map((k) => {
    const s = c.sections[k];
    const rooms = Object.keys(s.rooms || {}).sort((a, b) => Number(a) - Number(b)).map((r) => `${JSON.stringify(r)}: ${JSON.stringify(s.rooms[r])}`);
    return `    ${JSON.stringify(k)}: {\n      "name": ${JSON.stringify(s.name || '')},\n      "rooms": {${rooms.length ? `\n        ${rooms.join(',\n        ')}\n      ` : ''}}\n    }`;
  });
  return `{\n  "sections": {${secs.length ? `\n${secs.join(',\n')}\n  ` : ''}}\n}\n`;
}

// data/text/new.json: { "texts": { "<old text>": "<new text>" } } (SCRIPT: NEW, see src/versions.js; written by the text editor, K)
export function validateText(c) {
  if (c && typeof c === 'object' && c.truck !== undefined) { // data/text/truck.json: the one text of all truck rooms
    const t = c.truck;
    if (!t || typeof t !== 'object') return 'truck must be an object';
    for (const k of ['move', 'capture1', 'capture2']) if (!Array.isArray(t[k]) || t[k].length !== 3 || t[k].some((s) => typeof s !== 'string' || s.length > 20)) return `truck.${k}: 3 rows of up to 20 letters`;
    return null;
  }
  if (c && typeof c === 'object' && c.shared !== undefined) { // data/text/shared.json: the shared texts (src/sharedtext.js)
    if (!c.shared || typeof c.shared !== 'object' || Array.isArray(c.shared)) return 'shared must be an object';
    const e = Object.entries(c.shared);
    if (e.length > 3000) return 'too many shared texts';
    for (const [code, v] of e) {
      if (!/^[a-z0-9_-]{1,40}$/.test(code)) return `shared text ${code}: a code is lower-case letters, digits, - and _ (up to 40)`;
      if (!v || typeof v !== 'object' || typeof v.label !== 'string' || v.label.length > 80) return `shared text ${code}: label is text of up to 80 letters`;
      if (!Array.isArray(v.lines) || v.lines.length !== 3 || v.lines.some((l) => typeof l !== 'string' || l.length > 20)) return `shared text ${code}: 3 rows of at most 20 letters`;
    }
    return null;
  }
  if (c && typeof c === 'object' && c.calls !== undefined) { // data/text/calls.json: the call library (src/calls.js)
    if (!c.calls || typeof c.calls !== 'object' || Array.isArray(c.calls)) return 'calls must be an object';
    const e = Object.entries(c.calls);
    if (e.length > 2000) return 'too many calls';
    for (const [code, v] of e) {
      if (!/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(code)) return `call ${code}: a code is letters, digits, - and _ (up to 40)`;
      if (!v || typeof v !== 'object' || !CALLERS.includes(v.who)) return `call ${code}: who must be B, S, D or J`;
      if (typeof v.label !== 'string' || v.label.length > 80) return `call ${code}: label is text of up to 80 letters`;
      const pe = Array.isArray(v.pages) && v.pages.length && v.pages.length <= 40 && v.pages.every((p) => typeof p === 'string' && p.length <= 400) ? null : 'pages must be 1 - 40 texts of up to 400 letters';
      if (pe) return `call ${code}: ${pe}`;
      if (v.level !== undefined && !['full', 'basic'].includes(v.level)) return `call ${code}: level must be full or basic`;
    }
    return null;
  }
  if (!c || typeof c !== 'object' || !c.texts || typeof c.texts !== 'object' || Array.isArray(c.texts)) return 'texts must be an object';
  const n = Object.entries(c.texts);
  if (n.length > 5000) return 'too many texts';
  for (const [k, v] of n) if (typeof v !== 'string' || v.length > 1000 || k.length > 1000) return 'a text is too long';
  return null;
}
export function formatText(_id, c) {
  if (c.truck) return JSON.stringify({ truck: c.truck }, null, 2) + '\n';
  if (c.shared) return `{\n  "shared": {\n${Object.entries(c.shared).map(([k, v]) => `    ${JSON.stringify(k)}: { "label": ${JSON.stringify(v.label)}, "lines": ${JSON.stringify(v.lines)} }`).join(',\n')}\n  }\n}\n`;
  if (c.calls) return `{\n  "calls": {\n${Object.entries(c.calls).map(([k, v]) => `    ${JSON.stringify(k)}: { "who": ${JSON.stringify(v.who)}, "label": ${JSON.stringify(v.label)}${v.level ? `, "level": ${JSON.stringify(v.level)}` : ''}, "pages": [\n${v.pages.map((p) => `      ${JSON.stringify(p)}`).join(',\n')}\n    ] }`).join(',\n')}\n  }\n}\n`;
  return JSON.stringify({ texts: c.texts }, null, 2) + '\n';
}
