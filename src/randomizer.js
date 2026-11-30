// RANDOMIZER FRAMEWORK
// ------------------------------------------------------------------------------------------------
// Pure logic (no DOM, no game objects) so it runs in node (tools/test-randomizer.mjs) and in the game.
// The game is described by a LOGIC MODEL (data/randomizer/logic.json):
//   {
//     "start": "A",                                   region you begin in
//     "goal":  "END",                                 region that finishes the game
//     "edges": [ { "from":"A","to":"B","needs":[] },  walking from a region to another; "needs" are requirements
//                { "from":"B","to":"C","door":"d1" }, a locked door: needs the card that door has been given
//                { "from":"C","to":"END","boss":"b1" } a boss: needs the weapon that kills it
//     ],
//     "doors":  { "d1": { "card": 1 } },              original card of each locked door (cards are numbered)
//     "bosses": { "b1": { "weapon": "rocket" } },     original weapon that kills each boss
//     "locations": { "L1": { "region":"A", "item":"card1" }, ... }   item places and what is there now
//   }
// CALLS (transceiver calls that can swap places):
//     "calls": { "c1": { "kind":"unlock", "pages":["USE THE BACK DOOR"] },          a call that is NEEDED (tells you how to open something)
//                "c2": { "kind":"hint",   "about":"rocket", "pages":["{ITEM} IS IN ROOM {ROOM}"] } }   a call that says where an item is
//     "locations": { "S1": { "region":"A", "kind":"call", "room":3, "caller":"B" }, ... }   a place where a call is heard
// Calls travel as the tokens "call:<id>" and go into the locations of kind "call" only (items never go there, tokens
// never go anywhere else). An edge that needs "call:c1" can only be passed once the call c1 has been heard; hints need
// nothing but are resolved afterwards (resolveHints) so they always point at where the item really ended up.
// Requirements are item ids: cards are "card<N>", weapons are their weapon ids.
// An edge is passable when the player holds every item in needs, plus (for a door) the card that the door
// currently needs, plus (for a boss) the weapon currently needed. Items are picked up by visiting regions.
// ------------------------------------------------------------------------------------------------

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// what an edge needs right now, given an assignment { doors:{id:card}, bosses:{id:weapon}, items:{loc:item} }
export function edgeNeeds(edge, asg) {
  const n = [...(edge.needs || [])];
  if (edge.door) n.push(`card${asg.doors[edge.door]}`);
  if (edge.boss) n.push(asg.bosses[edge.boss]);
  return n;
}

// Sphere simulation: keep walking and picking up until nothing new opens.
// Returns { regions:Set, items:Set, reachedGoal:bool }.
export function reachable(model, asg, startItems = []) {
  const regions = new Set([model.start]);
  const items = new Set(startItems);
  const taken = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of model.edges) {
      if (regions.has(e.from) && !regions.has(e.to) && edgeNeeds(e, asg).every((i) => items.has(i))) {
        regions.add(e.to);
        grew = true;
      }
      if (e.twoWay && regions.has(e.to) && !regions.has(e.from) && edgeNeeds(e, asg).every((i) => items.has(i))) {
        regions.add(e.from);
        grew = true;
      }
    }
    for (const [loc, l] of Object.entries(model.locations)) {
      if (!taken.has(loc) && regions.has(l.region)) {
        taken.add(loc);
        const it = asg.items[loc];
        if (it) items.add(it);
        grew = true;
      }
    }
  }
  return { regions, items, reachedGoal: regions.has(model.goal) };
}

export const isBeatable = (model, asg) => reachable(model, asg).reachedGoal;

// the assignment of the normal game (what the model says is there now)
export function originalAssignment(model) {
  return {
    doors: Object.fromEntries(Object.entries(model.doors || {}).map(([k, v]) => [k, v.card])),
    bosses: Object.fromEntries(Object.entries(model.bosses || {}).map(([k, v]) => [k, v.weapon])),
    items: Object.fromEntries(Object.entries(model.locations || {}).map(([k, v]) => [k, v.item])),
  };
}

// Item shuffle by "assumed fill": place the items one at a time into locations that are reachable WITHOUT
// the items still to be placed, so nothing can ever sit behind itself.
export function assumedFill(model, asg, rand) {
  const locs = Object.keys(model.locations);
  const pool = shuffle(Object.values(asg.items).filter(Boolean), rand);
  const out = { ...asg, items: {} };
  let free = locs.slice();
  while (pool.length) {
    const it = pool.pop();
    // everything still in the pool (and nothing already placed) is assumed in hand
    const held = pool.slice();
    const open = reachable(model, { ...out, items: {} }, held); // regions reachable if all remaining items were owned
    const isCall = it.startsWith('call:');
    const spots = free.filter((l) => open.regions.has(model.locations[l].region) && (model.locations[l].kind === 'call') === isCall); // calls only in call places
    if (!spots.length) return null; // dead end: caller retries with another seed
    const loc = spots[Math.floor(rand() * spots.length)];
    out.items[loc] = it;
    free = free.filter((l) => l !== loc);
  }
  return out;
}

// Hint calls say where their item ended up. Returns { callId: { item, location, room, text:[pages] } } for the layout.
export function resolveHints(model, asg) {
  const where = {};
  for (const [loc, it] of Object.entries(asg.items)) where[it] = loc;
  const out = {};
  for (const [id, c] of Object.entries(model.calls || {})) {
    if (c.kind !== 'hint') continue;
    const loc = where[c.about];
    const room = loc && model.locations[loc].room !== undefined ? model.locations[loc].room : null;
    const fill = (t) => t.replace(/\{ITEM\}/g, String(c.about).toUpperCase()).replace(/\{ROOM\}/g, room === null ? '?' : String(room));
    out[id] = { item: c.about, location: loc || null, room, pages: (c.pages || []).map(fill) };
  }
  return out;
}

// What to write into the room files: for every call place, the caller and pages of the call that landed there.
// [{ slot, room, caller, call, pages }] - the game turns these into meta.calls[caller] of that room (see tools/dataformat.js).
export function callPlacements(model, asg) {
  const hints = resolveHints(model, asg);
  const out = [];
  for (const [slot, l] of Object.entries(model.locations)) {
    if (l.kind !== 'call') continue;
    const tok = asg.items[slot];
    if (!tok) continue;
    const id = tok.slice('call:'.length);
    const c = (model.calls || {})[id];
    if (!c) continue;
    out.push({ slot, room: l.room, caller: l.caller, call: id, pages: c.kind === 'hint' ? hints[id].pages : c.pages.slice() });
  }
  return out;
}

// Doors and bosses: shuffle which card / weapon they need, items placed afterwards by assumedFill.
// Every try is checked with isBeatable; the number of tries is limited so a bad model fails loudly.
export function generate(model, options = {}, seed = 1, tries = 200) {
  const rand = rng(seed);
  const opt = { shuffleItems: true, shuffleDoors: true, shuffleBossWeapons: true, ...options };
  for (let t = 0; t < tries; t++) {
    const base = originalAssignment(model);
    if (opt.shuffleDoors) {
      const ids = Object.keys(base.doors);
      const cards = shuffle(ids.map((i) => base.doors[i]), rand);
      ids.forEach((d, i) => { base.doors[d] = cards[i]; });
    }
    if (opt.shuffleBossWeapons) {
      const ids = Object.keys(base.bosses);
      const ws = shuffle(ids.map((i) => base.bosses[i]), rand);
      ids.forEach((b, i) => { base.bosses[b] = ws[i]; });
    }
    const asg = opt.shuffleItems ? assumedFill(model, base, rand) : base;
    if (asg && isBeatable(model, asg)) return { seed, assignment: asg, tries: t + 1 };
  }
  throw new Error(`randomizer: no beatable layout found in ${tries} tries (check the logic model)`);
}

// ---- STUBS: filled in when the game data is complete -------------------------------------------------
// Section shuffle: would permute which section each entrance leads to. Needs the list of section entrances /
// exits (room + warp) and must keep the logic model's edges in step, then be re-checked with isBeatable.
export function shuffleSections(/* model, rand */) {
  throw new Error('randomizer: section shuffle is not built yet');
}

// Writes an assignment into the live game: rewrites itemDefs ids by uid, door cards (it.card), boss weapon rules.
// Needs: stable uids for every item/door, a map from logic location ids to (room, uid), and boss data.
export function applyAssignment(/* world, model, assignment */) {
  throw new Error('randomizer: applyAssignment is not built yet');
}
