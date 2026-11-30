// ---------------------------------------------------------------------------
// THE CALL LIBRARY. Pure logic (no DOM): checks: node tools/test-calls.mjs. Saved in data/text/calls.json.
//
// A transceiver call is written ONCE in the library: code -> { who: 'B', label, pages: [...], level?, about? }.
// A room then only says WHICH call each person tells there (room data `callRefs`: { B: 'code' }) and, as before, whether one of them
// rings by itself (`callFrom`; "automatic" is a property of the room, so the same call can ring in one room and be call-only in
// another). Many rooms can use the same code; editing the call changes it everywhere. A room may still hold a call of its own
// written inside the room (`calls`), the old way; the library wins when a caller has both.
//
// Hints (for the randomizer): a call page may hold TOKENS like  [gas mask location]  that the randomizer fills in when the
// call is placed: "THE GAS MASK IS IN [gas mask location]." The room the token names is then drawn on the map. `level` ('full' or
// 'basic') says how helpful a hint is, so a difficulty can switch levels off (see hintAllowed). Nothing here places hints yet.
// ---------------------------------------------------------------------------
export const CALLER_IDS = ['B', 'S', 'D', 'J'];

export const CALL_LIB = { calls: {}, dirty: false };

export function setCallLibrary(data) {
  CALL_LIB.calls = {};
  const src = data && data.calls && typeof data.calls === 'object' ? data.calls : {};
  for (const [code, c] of Object.entries(src)) {
    if (!c || !CALLER_IDS.includes(c.who) || !Array.isArray(c.pages)) continue;
    CALL_LIB.calls[code] = { who: c.who, label: String(c.label || code), pages: c.pages.map(String), ...(c.level ? { level: c.level } : {}), ...(c.about ? { about: c.about } : {}) };
  }
  CALL_LIB.dirty = false;
}
export const callLibraryData = () => ({ calls: CALL_LIB.calls });
export const libraryCall = (code) => CALL_LIB.calls[code] || null;
export const libraryCodes = (who = null) => Object.keys(CALL_LIB.calls).filter((c) => !who || CALL_LIB.calls[c].who === who).sort();

// a short code from a label: letters, digits and dashes, unique in the library
export function makeCode(label, who = 'B', taken = CALL_LIB.calls) {
  const base = String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || `${who.toLowerCase()}-call`;
  let code = base;
  for (let n = 2; taken[code]; n++) code = `${base}-${n}`;
  return code;
}
// the label of an unnamed call: its first words (the first page, without the "BIG BOSS HERE." greeting rows)
const GREETING = /^(BIG BOSS|SOLID SNAKE|GREY FOX|[A-Z ]{3,14}) (HERE|SPEAKING)[.,]?\s*/;
export function bodyOf(pages) { // the first page without the "BIG BOSS HERE." greeting
  const first = String((pages && pages[0]) || '').replace(/\n/g, ' ').trim();
  return first.replace(GREETING, '').trim() || first;
}
export function autoLabel(who, pages) { return `${who}: ${bodyOf(pages).slice(0, 40).trim() || '(empty)'}`; }

export function addCall(code, who, pages, label) {
  CALL_LIB.calls[code] = { who, label: label || autoLabel(who, pages), pages: pages.map(String) };
  CALL_LIB.dirty = true;
  return code;
}
export function setCallPages(code, pages) { if (CALL_LIB.calls[code]) { CALL_LIB.calls[code].pages = pages.map(String); CALL_LIB.dirty = true; } }
export function removeCall(code) { delete CALL_LIB.calls[code]; CALL_LIB.dirty = true; }

// ---- rooms --------------------------------------------------------------------------------------------
// meta = a room's data { calls: {B:[pages]}, callRefs: {B:'code'}, callFrom }. Everything the game says in that room:
export function effectiveCalls(meta) {
  const out = {};
  if (!meta) return out;
  for (const k of CALLER_IDS) {
    const ref = meta.callRefs && meta.callRefs[k];
    const lib = ref ? CALL_LIB.calls[ref] : null;
    if (lib && lib.pages.length) out[k] = lib.pages;
    else if (meta.calls && meta.calls[k] && meta.calls[k].length) out[k] = meta.calls[k];
  }
  return out;
}
export const roomsUsing = (code, metas) => metas.filter((m) => m && m.callRefs && Object.values(m.callRefs).includes(code)).length;

// Old rooms hold their calls inline. This moves every inline call into the library (the same words for the same person become ONE
// call, so repeats are merged) and gives the room a reference instead. Deterministic: the same data always gives the same codes,
// so doing it in memory at every start is safe; the files only change when you save. metas: [{ id, meta }]. Returns the number of
// calls moved.
export function migrateInlineCalls(metas) {
  const byContent = new Map(Object.entries(CALL_LIB.calls).map(([code, c]) => [`${c.who}\u0000${JSON.stringify(c.pages)}`, code]));
  let moved = 0;
  for (const { meta } of metas) {
    if (!meta || !meta.calls) continue;
    for (const k of CALLER_IDS) {
      const pages = meta.calls[k];
      if (!pages || !pages.length || (meta.callRefs && meta.callRefs[k])) continue;
      const key = `${k}\u0000${JSON.stringify(pages)}`;
      let code = byContent.get(key);
      if (!code) {
        code = makeCode(bodyOf(pages).split(/\s+/).slice(0, 4).join(' '), k);
        addCall(code, k, pages);
        byContent.set(key, code);
      }
      meta.callRefs = { ...(meta.callRefs || {}), [k]: code };
      delete meta.calls[k];
      moved++;
    }
  }
  return moved;
}

// ---- hint tokens (for the randomizer) ----------------------------------------------------------------------
// [gas mask location] -> { thing: 'gas mask', what: 'location' }. `what` is one of: location (the room's name or number, drawn on the map),
// floor, building, card (a card key's number)... the randomizer's resolver decides what it can say.
export const TOKEN_RE = /\[([^\[\]]+?)\s+(location|floor|building|section|room)\]/gi;
export function tokensIn(text) {
  const out = [];
  String(text).replace(TOKEN_RE, (all, thing, what) => { out.push({ token: all, thing: thing.trim().toLowerCase(), what: what.toLowerCase() }); return all; });
  return out;
}
// resolve(thing, what) -> { text, room? } (room: the room to draw on the map) or null (unknown: the token is left as it is).
// Returns { text, marks: [room ids] }.
export function fillTemplate(text, resolve) {
  const marks = [];
  const filled = String(text).replace(TOKEN_RE, (all, thing, what) => {
    const r = resolve(thing.trim().toLowerCase(), what.toLowerCase());
    if (!r) return all;
    if (r.room !== undefined && r.room !== null && !marks.includes(r.room)) marks.push(r.room);
    return String(r.text).toUpperCase();
  });
  return { text: filled, marks };
}
// how helpful a hint may be on a difficulty setting: 'full' = all hints, 'basic' = only basic ones, 'off' = none
export function hintAllowed(level, setting = 'full') {
  if (setting === 'off') return false;
  if (setting === 'basic') return (level || 'full') === 'basic';
  return true;
}
