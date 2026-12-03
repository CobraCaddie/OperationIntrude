// ---------------------------------------------------------------------------
// Every text of the game, for the text editor (K): the rooms in memory are searched each time the editor opens, so anything
// you add (transceiver pages, item text, truck text, guard / boss text) shows up by itself.
//   entry = { room, kind, label, mode: 'window' | 'page', get(), set(text) }
//   get() -> the old text as one string (rows joined by \n), set(text) writes it back into the room (and marks it for saving)
// Text windows (guards, bosses, items, trucks) hold 3 rows of 20 letters; a transceiver page wraps by itself, 6 rows of 25.
// ---------------------------------------------------------------------------
import { TEXT } from './config.js?v=mx86y55h';
import { parseScript, scriptToText } from './script.js?v=mx86y55h';
import { PICKUPS } from './inventory.js?v=mx86y55h';
import { fontHas } from './fontsheet.js?v=mx86y55h';
import { CALLERS, CALL_COLS, CALL_ROWS, wrapCall } from '../tools/dataformat.js?v=mx86y55h';
import { TRUCK_TEXT, truckTextData } from './truck.js?v=mx86y55h';
import { CALL_LIB, callLibraryData, libraryCodes, roomsUsing } from './calls.js?v=mx86y55h';
import { SHARED, sharedData, sharedCodes, sharedLines } from './sharedtext.js?v=mx86y55h';
import { timeToText, BIG_TEXT_ROWS } from './script.js?v=mx86y55h';

const roomKey = (id) => { const s = String(id); return [/^\d/.test(s) ? 0 : 1, s.replace(/\d+/g, ''), Number(s.replace(/\D+/g, ''))]; };
export const compareRooms = (a, b) => { const x = roomKey(a), y = roomKey(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2] - y[2]; };

// n = the rows of the window: 3, or 5 for a 'bigtext' window (it must keep all 5, else the script behind it breaks)
const rowsOf = (lines, n = TEXT.rows) => { const r = (lines || []).slice(0, n); while (r.length < n) r.push(''); return r; };
export const windowText = (lines, n = TEXT.rows) => rowsOf(lines, n).join('\n');
export const textToRows = (text, n = TEXT.rows) => { const r = String(text).split('\n'); while (r.length < n) r.push(''); return r; };

// -> '' when the text fits the box type, else what is wrong
export function checkText(text, mode) {
  const t = String(text);
  const bad = [...new Set([...t].filter((ch) => ch !== '\n' && !fontHas(ch)))];
  if (bad.length) return `the game font has no ${bad.map((c) => `"${c}"`).join(' ')}: it would be drawn blank`;
  if (mode === 'page') {
    const n = wrapCall(t).length;
    if (n > CALL_ROWS) return `${n} rows after wrapping: a transceiver page holds ${CALL_ROWS} rows of ${CALL_COLS} letters`;
    if (t.length > 400) return 'a page is at most 400 letters';
    return '';
  }
  const rows = t.split('\n');
  const max = mode === 'bigwindow' ? BIG_TEXT_ROWS : TEXT.rows;
  if (rows.length > max) return `${rows.length} rows: a ${mode === 'bigwindow' ? 'big ' : ''}text window holds ${max} rows`;
  const long = rows.findIndex((r) => r.length > TEXT.cols);
  if (long >= 0) return `row ${long + 1} has ${rows[long].length} letters: a window row holds ${TEXT.cols}`;
  return '';
}

// every place that points at a shared text: [{ label, room }] (guard / boss steps of the rooms in memory and item texts)
export function sharedUsers(world, code) {
  const out = [];
  for (const id of [...world.rooms.keys()].sort(compareRooms)) {
    const r = world.rooms.get(id);
    r.enemies.forEach((e, gi) => {
      for (const [tag, steps] of [['', e.def.script], ...Object.entries(e.def.scripts || {}).map(([d, s]) => [` (${d.toUpperCase()})`, s])]) {
        (steps || []).forEach((s) => { if ((s.op === 'text' || s.op === 'bosstext') && s.ref === code) out.push({ room: id, label: `ROOM ${id} GUARD ${gi + 1}${tag}` }); });
      }
    });
    for (const it of r.itemDefs || []) {
      if (it.text && parseScript(it.text).steps.some((s) => s.ref === code)) out.push({ room: id, label: `ROOM ${id} ${(PICKUPS[it.id] && PICKUPS[it.id].label) || it.id}` });
    }
  }
  return out;
}

// after the words of a shared text changed: the copies kept in the guard scripts follow (and the rooms are marked for saving)
export function syncSharedCopies(world, code) {
  const lines = sharedLines(code);
  if (!lines) return;
  for (const r of world.rooms.values()) {
    r.enemies.forEach((e) => {
      let hit = false;
      for (const steps of [e.def.script, ...Object.values(e.def.scripts || {})]) for (const s of steps || []) if ((s.op === 'text' || s.op === 'bosstext') && s.ref === code) { s.lines = lines.slice(); hit = true; }
      if (hit) { r.dirtyEn = true; e.applyRules(); }
    });
  }
}

export function collectTexts(world) {
  const out = [];
  // the shared texts: written once, pointed at by guards, bosses and items (src/sharedtext.js)
  for (const code of sharedCodes()) {
    const t = SHARED.texts[code];
    const users = sharedUsers(world, code);
    out.push({
      room: 'SHARED', kind: 'shared', mode: 'window', code,
      label: `SHARED TEXT - ${t.label} [${code}] - USED BY ${users.length} PLACE${users.length === 1 ? '' : 'S'}`,
      users: users.map((u) => u.label),
      get: () => windowText(t.lines),
      set: (text) => { t.lines = textToRows(text); SHARED.dirty = true; syncSharedCopies(world, code); },
      save: async () => {
        const res = await fetch('/api/text/shared', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sharedData()) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
        SHARED.dirty = false;
        await world.save(); // the rooms whose guard scripts keep a copy of the words
      },
    });
  }
  // the ONE text of every truck room (a truck room only uses it when it has the MOVING / CAPTURE event on)
  for (const [k, name] of [['move', 'MOVING TEXT'], ['capture1', 'CAPTURE TEXT 1 (WHEN THE GUARD APPEARS)'], ['capture2', 'CAPTURE TEXT 2 (AFTER HE WALKS UP)']]) {
    out.push({
      room: 'TRUCK', kind: 'truck', mode: 'window', label: `ALL TRUCK ROOMS - ${name}`,
      get: () => windowText(TRUCK_TEXT[k]),
      set: (text) => { TRUCK_TEXT[k] = textToRows(text); },
      save: async () => {
        const res = await fetch('/api/text/truck', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(truckTextData()) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
      },
    });
  }
  // the call library: every call once, however many rooms use it
  const metas = [...world.rooms.values()].map((r) => r.meta);
  for (const code of libraryCodes()) {
    const c = CALL_LIB.calls[code];
    const used = roomsUsing(code, metas);
    c.pages.forEach((p, pi) => out.push({
      room: 'CALLS', kind: 'transceiver', mode: 'page',
      label: `CALL LIBRARY - ${c.who}: ${c.label.replace(/^[A-Z]: /, '')} [${code}]${used ? ` - USED IN ${used} ROOM${used === 1 ? '' : 'S'}` : ''} - PAGE ${pi + 1} / ${c.pages.length}`,
      get: () => c.pages[pi],
      set: (text) => { c.pages[pi] = text; CALL_LIB.dirty = true; },
      save: async () => {
        const res = await fetch('/api/text/calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(callLibraryData()) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
        CALL_LIB.dirty = false;
      },
    }));
  }
  const ids = [...world.rooms.keys()].sort(compareRooms);
  for (const id of ids) {
    const r = world.rooms.get(id);
    const diff = r.vk && Object.values(r.vk).find(Boolean);
    const rl = `ROOM ${id}${diff ? ` (${String(diff).toUpperCase()} VERSION)` : ''}`;
    // guards: text / bosstext steps of the script (and of the scripts of other difficulties)
    r.enemies.forEach((e, gi) => {
      const lists = [['', e.def.script], ...Object.entries(e.def.scripts || {}).map(([d, s]) => [` (${d.toUpperCase()} SCRIPT)`, s])];
      for (const [tag, steps] of lists) {
        let n = 0;
        steps.forEach((s) => {
          if ((s.op !== 'text' && s.op !== 'bosstext') || !s.lines) return;
          n++;
          if (s.ref && SHARED.texts[s.ref]) return; // listed once, under SHARED TEXT
          const boss = s.op === 'bosstext';
          out.push({
            room: id, kind: boss ? 'boss' : 'guard', mode: s.big ? 'bigwindow' : 'window',
            label: `${rl} - ${boss ? 'BOSS TEXT' : 'GUARD'} ${gi + 1}${tag} (x ${Math.round(e.def.x)}, y ${Math.round(e.def.y)}) - TEXT ${n}`,
            get: () => windowText(s.lines, s.big ? BIG_TEXT_ROWS : TEXT.rows),
            set: (text) => { s.lines = textToRows(text, s.big ? BIG_TEXT_ROWS : TEXT.rows); r.dirtyEn = true; e.applyRules(); },
            timeText: () => timeToText(s),
            pointAt: (code) => { s.ref = code; s.lines = sharedLines(code); r.dirtyEn = true; e.applyRules(); },
          });
        });
      }
    });
    // transceiver calls
    for (const who of CALLERS) {
      const pages = r.meta.calls && r.meta.calls[who];
      if (!pages || (r.meta.callRefs && r.meta.callRefs[who])) continue; // a call of the library is listed once, under CALL LIBRARY
      pages.forEach((p, pi) => out.push({
        room: id, kind: 'transceiver', mode: 'page',
        label: `${rl} - TRANSCEIVER ${who}${r.meta.callFrom === who ? ' (INCOMING)' : ''} - PAGE ${pi + 1} / ${pages.length}`,
        get: () => pages[pi],
        set: (text) => { pages[pi] = text; r.dirtyRm = true; },
      }));
    }
    // text attached to items (shown when you pick them up)
    (r.itemDefs || []).forEach((it) => {
      if (!it.text) return;
      const steps = parseScript(it.text).steps;
      const wins = steps.filter((s) => (s.op === 'text' || s.op === 'bosstext') && s.lines);
      wins.forEach((s, wi) => { if (s.ref && SHARED.texts[s.ref]) return; out.push({
        room: id, kind: 'item', mode: s.big ? 'bigwindow' : 'window', itemId: it.id,
        label: `${rl} - ITEM ${(PICKUPS[it.id] && PICKUPS[it.id].label) || it.id} (x ${Math.round(it.x)}, y ${Math.round(it.y)}) - COLLECT TEXT${wins.length > 1 ? ` ${wi + 1} / ${wins.length}` : ''}`,
        get: () => windowText(s.lines, s.big ? BIG_TEXT_ROWS : TEXT.rows),
        set: (text) => { s.lines = textToRows(text, s.big ? BIG_TEXT_ROWS : TEXT.rows); it.text = scriptToText(steps); r.dirtyIt = true; },
        timeText: () => timeToText(s),
        pointAt: (code) => { s.ref = code; s.lines = sharedLines(code); it.text = scriptToText(steps); r.dirtyIt = true; },
      }); });
    });
  }
  return out;
}
