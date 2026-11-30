// HINT PLACEMENT FRAMEWORK (pure logic, not wired into the game yet)
// ------------------------------------------------------------------------------------------------
// Section data (from the user's map): the ORIGINAL game says which section each room is in and what a section is:
//   layout = { sections: { "3": { building: "Building 1", floor: 1, name: "Building 1 F1" } },
//              rooms:    { "12": { section: "3", name: "Armory" } } }
// The randomizer may rotate sections and relabel them. The original data stays the truth; a RELABEL layer sits on top:
//   relabel = { "3": { building: "Building 1", floor: 3 }, "5": { building: "Building 1", floor: 1 } }
// i.e. the room that was on the original 3rd floor can be announced as "floor 1 of Building 1".
// A hint call is placed in exactly ONE room, only a few hints per run, never two hints in the same room.
// ------------------------------------------------------------------------------------------------

export const ordinal = (n) => `${n}${[, 'ST', 'ND', 'RD'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'TH'}`;

// label of a section as announced in the run (relabel wins over the original data)
export function sectionLabel(layout, relabel, sec) {
  const base = (layout.sections || {})[sec] || {};
  return { ...base, ...((relabel || {})[sec] || {}) };
}

// where a room is, as announced: { room: name|null, section: name|null, floor, building }
export function roomInfo(layout, relabel, roomId) {
  const r = (layout.rooms || {})[roomId] || {};
  const s = r.section !== undefined ? sectionLabel(layout, relabel, r.section) : {};
  return { room: r.name || null, section: s.name || null, floor: s.floor ?? null, building: s.building || null };
}

// text for each token kind at a hint level; returns null when the level cannot say it (token then reads "?")
// full: every token. basic: only floor / building / section (never the exact room, so nothing is drawn on the map).
export function describe(kind, info, level) {
  kind = kind.toLowerCase();
  if (level === 'off') return null;
  if (kind === 'room' || kind === 'location') return level === 'full' ? info.room : null;
  if (kind === 'floor') return info.floor == null ? null : `FLOOR ${info.floor}`;
  if (kind === 'building') return info.building ? info.building.toUpperCase() : null;
  if (kind === 'section') return info.section ? info.section.toUpperCase() : null;
  return null;
}

// Pick which hints get placed. hints: [{ id, room }] where room = candidate room ids for that hint (the rooms inside
// the sections the player may reach between the item and the property room). Returns [{ id, room }] with one room each.
// max = hints per run ("only a few"); rand = () => [0,1). Rooms already holding a call can be passed in `taken`.
export function placeHints(hints, { max = 3, rand = Math.random, taken = [] } = {}) {
  const used = new Set(taken.map(String));
  const order = hints.map((h) => h).sort(() => rand() - 0.5);
  const out = [];
  for (const h of order) {
    if (out.length >= max) break;
    const free = (h.rooms || []).filter((r) => !used.has(String(r)));
    if (!free.length) continue;
    const room = free[Math.floor(rand() * free.length)];
    used.add(String(room));
    out.push({ id: h.id, room });
  }
  return out;
}

// whole run setting: how many hints at a difficulty level (extreme = none)
export const HINTS_PER_RUN = { easy: 4, normal: 3, hard: 2, extreme: 0 };
