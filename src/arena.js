// ---------------------------------------------------------------------------
// ARENA - the third versus mode (GoldenEye style deathmatch). PURE LOGIC (no DOM, no game objects), like src/versus.js; checks:
// node tools/test-arena.mjs. The game side (rooms, bots, drawing, network) is src/arenagame.js, the bots src/arenabots.js and the
// level src/arenalevel.js (made by tools/make-arena.mjs).
//
// The rules (as decided):
//  * 1 - 4 players (people and bots together), each on his OWN screen (like co-op). Free for all.
//  * everybody starts with his FISTS only (no pistol). Weapons lie on the floor of the arena; every pistol has two AMMO BOXES next
//    to it and the mines come in sets of 5. Weapons, boxes and mines come back after a delay, the body ARMOUR after a long one.
//  * players hurt each other ONLY in this mode. A punch or a bullet does 2 damage, a mine 5. Nothing stuns: a hit works like being
//    hurt by an enemy in the main game (short invulnerability, flashing).
//  * 10 health and 3 lives. Dying costs a life and every weapon you carry. Out of lives = out of the match; the last one left wins.
//  * body ARMOUR gives 10 extra health that is a pool of its own: it is used up first, then the real health goes down again.
//  * you respawn at the spawn point farthest from the other players, safe for a moment.
//  * MINES are invisible to the other players (only the one who laid it sees it); your own mine never hurts you.
// All numbers are in ARENA below (the first ones are the rules above, the rest are placeholders).
// ---------------------------------------------------------------------------
export const ARENA = {
  minPlayers: 1, // ONE player (and no bots) = a practice round: the match ends when you run out of lives
  maxPlayers: 4, // people and bots together
  hp: 10, // starting (and maximum) health
  lives: 3, // the third death puts you out
  damage: { fists: 2, bullet: 2, mine: 5 },
  armour: { amount: 10, respawnSeconds: 150 }, // body armour: extra health in a pool of its own, comes back after a long time
  hitInvulnTicks: 36, // invulnerable this long after a hit (the main game: 80 - 140 ticks)
  spawnSafeTicks: 120, // safe after (re)spawning
  respawnTicks: 150, // from dying (the fall animation) until you are back
  pickupRespawnSeconds: 30, // pistols, ammo boxes and mines
  startWeapons: ['fist'], // nobody starts with a gun
  pistolAmmo: 15, // what picking up the pistol itself gives
  ammoBox: 100, // one box of ammo
  ammoMax: 250,
  mineBox: 5, // one set of mines
  mineMax: 20,
  mineLaidMax: 3, // mines of yours lying in the arena at once
  mineVisible: 'owner', // who sees a laid mine: only the one who laid it
  friendlyFire: false,
  ownMineHurts: false,
};

// ---- spawning ----------------------------------------------------------------------------------------
// spawns: [{ x, y, room? }]; others: positions of the other living players. The spawn whose NEAREST other player is farthest away wins
// (ties: the lowest index), so nobody respawns next to somebody. Players in another room count as far away (1000 px per room). With nobody
// else around: the first spawn. `room` is optional: when given, a player in a different room is further away than anybody in the same one.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) + (a.room !== undefined && b.room !== undefined && a.room !== b.room ? 1000 : 0);
export function pickRespawn(spawns, others) {
  if (!spawns.length) return null;
  if (!others.length) return 0;
  let best = 0;
  let bestD = -1;
  spawns.forEach((s, i) => {
    const d = Math.min(...others.map((o) => dist(s, o)));
    if (d > bestD) { bestD = d; best = i; }
  });
  return best;
}
// the starting spawn of every player: spread out one after the other (each takes the spawn farthest from those already placed)
export function startSpawns(spawns, ids) {
  const placed = [];
  const out = {};
  const free = spawns.map((s, i) => i);
  for (const id of ids) {
    const left = free.map((i) => spawns[i]);
    const k = pickRespawn(left, placed);
    const idx = free.splice(k, 1)[0];
    out[id] = idx;
    placed.push(spawns[idx]);
  }
  return out;
}

// ---- pickups --------------------------------------------------------------------------------------------
// plan: [{ id: 'pistol' | 'ammo' | 'mine' | 'armour', room, x, y, group? }] (the level's list). Every pickup is taken on its own and comes
// back after its own delay (pistols / ammo / mines `pickupRespawnSeconds`, armour `armour.respawnSeconds`). Time is in TICKS (60 a second).
export const pickupDelayTicks = (id, tickRate = 60) => (id === 'armour' ? ARENA.armour.respawnSeconds : ARENA.pickupRespawnSeconds) * tickRate;
export class ArenaPickups {
  constructor(plan, { tickRate = 60 } = {}) {
    this.tickRate = tickRate;
    this.items = plan.map((p, i) => ({ ...p, i, back: null }));
  }
  available(i) { return Boolean(this.items[i]) && this.items[i].back === null; }
  take(i, now) { // false when it is not there
    const it = this.items[i];
    if (!it || it.back !== null) return false;
    it.back = now + pickupDelayTicks(it.id, this.tickRate);
    return true;
  }
  tick(now) { // the indexes of the pickups that came back
    const back = [];
    for (const it of this.items) if (it.back !== null && now >= it.back) { it.back = null; back.push(it.i); }
    return back;
  }
  inRoom(room) { return this.items.filter((it) => it.room === room && it.back === null); }
  // sent to the other players: for each pickup the tick it comes back (null = it is there)
  snapshot() { return this.items.map((it) => it.back); }
  restore(snap) { snap.forEach((b, i) => { if (this.items[i]) this.items[i].back = b; }); }
}

// ---- mines -----------------------------------------------------------------------------------------------
// who can SEE a laid mine: only its owner (ARENA.mineVisible)
export function mineVisibleTo(mine, viewerId) { return viewerId === mine.owner; }
// can `hitter` hurt `victim`? (never yourself, except with an own mine when ARENA.ownMineHurts)
export function canHurt(hitterId, victimId, { teams = null, byOwnMine = false } = {}) {
  if (hitterId === victimId) return byOwnMine ? ARENA.ownMineHurts : false;
  if (teams && !ARENA.friendlyFire && teams[hitterId] && teams[hitterId] === teams[victimId]) return false;
  return true;
}

// ---- the match -----------------------------------------------------------------------------------------
const blank = () => ({ hp: ARENA.hp, armour: 0, lives: ARENA.lives, alive: true, out: false, kills: 0, deaths: 0, weapons: [...ARENA.startWeapons], ammo: 0, mines: 0, hitUntil: 0, safeUntil: 0, respawnAt: null, outAt: null, last: null });

export class ArenaMatch {
  // ids: every player, people and bots (1 - 4)
  constructor({ ids, solo = ids.length === 1 }) {
    if (ids.length < ARENA.minPlayers || ids.length > ARENA.maxPlayers) throw new Error(`${ids.length} players: the arena needs ${ARENA.minPlayers}-${ARENA.maxPlayers}`);
    this.ids = ids.slice().sort((a, b) => a - b);
    this.solo = solo; // practice: nobody to beat
    this.players = Object.fromEntries(this.ids.map((id) => [id, blank()]));
    this.over = false;
    this.winnerId = null;
    this.log = []; // [tick, killer, victim, weapon]
    this.outOrder = []; // ids in the order they ran out of lives
  }
  p(id) { return this.players[id]; }
  isAlive(id) { const p = this.players[id]; return Boolean(p) && p.alive && !p.out; }
  isOut(id) { const p = this.players[id]; return !p || p.out; }
  isSafe(id, now) { const p = this.players[id]; return !p || now < p.safeUntil || now < p.hitUntil; }
  total(id) { const p = this.players[id]; return p.hp + p.armour; } // health + armour

  // can this hit land? (alive, not in the safe time after a spawn or a hit, the match is on)
  canBeHit(victim, now) { return !this.over && this.isAlive(victim) && !this.isSafe(victim, now); }

  // A hit. Armour goes first, what is left goes to the health. Returns { hit, armourLost, hpLost, died } (hit false = it did not count).
  hit(victim, dmg, attacker, weapon, now) {
    const none = { hit: false, armourLost: 0, hpLost: 0, died: false };
    const v = this.players[victim];
    if (!v || !this.canBeHit(victim, now)) return none;
    if (attacker !== null && attacker !== undefined && !canHurt(attacker, victim, { byOwnMine: weapon === 'mine' })) return none;
    let left = dmg;
    const armourLost = Math.min(v.armour, left);
    v.armour -= armourLost;
    left -= armourLost;
    const hpLost = Math.min(v.hp, left);
    v.hp -= hpLost;
    v.hitUntil = now + ARENA.hitInvulnTicks;
    const out = { hit: true, armourLost, hpLost, died: false };
    if (v.hp <= 0) { this.die(victim, attacker, weapon, now); out.died = true; }
    return out;
  }
  // a death: a life and everything you carry is gone. The killer (if there is one and it is not you) scores.
  die(victim, killer, weapon, now) {
    const v = this.players[victim];
    if (!v || !v.alive) return false;
    v.alive = false;
    v.hp = 0;
    v.armour = 0;
    v.deaths++;
    v.lives = Math.max(0, v.lives - 1);
    v.weapons = [...ARENA.startWeapons];
    v.ammo = 0;
    v.mines = 0;
    v.last = { killer: killer ?? null, weapon };
    if (killer !== null && killer !== undefined && killer !== victim && this.players[killer]) this.players[killer].kills++;
    this.log.push([now, killer ?? null, victim, weapon]);
    if (v.lives <= 0) { v.out = true; v.outAt = now; v.respawnAt = null; this.outOrder.push(victim); } else v.respawnAt = now + ARENA.respawnTicks;
    this.checkOver(now);
    return true;
  }
  respawnDue(id, now) { const p = this.players[id]; return Boolean(p) && !p.alive && !p.out && p.respawnAt !== null && now >= p.respawnAt; }
  respawn(id, now) {
    const p = this.players[id];
    if (!p || p.out) return false;
    p.alive = true;
    p.hp = ARENA.hp;
    p.armour = 0;
    p.respawnAt = null;
    p.safeUntil = now + ARENA.spawnSafeTicks;
    p.hitUntil = 0;
    return true;
  }
  // somebody left the match (his computer went away): he is out
  forfeit(id, now) { const p = this.players[id]; if (!p || p.out) return; p.alive = false; p.out = true; p.lives = 0; p.outAt = now; this.outOrder.push(id); this.checkOver(now); }

  // ---- what you carry
  has(id, weapon) { return this.players[id].weapons.includes(weapon); }
  // would picking this up change anything? (a full box / armour you already wear stays on the floor)
  canCollect(id, kind) {
    const p = this.players[id];
    if (!p || !p.alive || p.out) return false;
    if (kind === 'pistol') return !p.weapons.includes('pistol') || p.ammo < ARENA.ammoMax;
    if (kind === 'ammo') return p.ammo < ARENA.ammoMax;
    if (kind === 'mine') return p.mines < ARENA.mineMax;
    if (kind === 'armour') return p.armour < ARENA.armour.amount;
    return false;
  }
  collect(id, kind) {
    if (!this.canCollect(id, kind)) return false;
    const p = this.players[id];
    if (kind === 'pistol') { if (!p.weapons.includes('pistol')) p.weapons.push('pistol'); p.ammo = Math.min(ARENA.ammoMax, p.ammo + ARENA.pistolAmmo); }
    else if (kind === 'ammo') p.ammo = Math.min(ARENA.ammoMax, p.ammo + ARENA.ammoBox);
    else if (kind === 'mine') { if (!p.weapons.includes('mine')) p.weapons.push('mine'); p.mines = Math.min(ARENA.mineMax, p.mines + ARENA.mineBox); }
    else if (kind === 'armour') p.armour = ARENA.armour.amount;
    return true;
  }
  useAmmo(id) { const p = this.players[id]; if (!p || p.ammo <= 0) return false; p.ammo--; return true; }
  useMine(id) { const p = this.players[id]; if (!p || p.mines <= 0) return false; p.mines--; return true; }

  // ---- the end
  living() { return this.ids.filter((id) => !this.players[id].out); }
  checkOver(now) {
    if (this.over) return;
    const alive = this.living();
    if (this.solo) { if (!alive.length) { this.over = true; this.winnerId = null; this.endedAt = now; } return; }
    if (alive.length <= 1) { this.over = true; this.winnerId = alive.length === 1 ? alive[0] : this.outOrder[this.outOrder.length - 1] ?? null; this.endedAt = now; }
  }
  // best first: the winner, then by how late they ran out of lives (still in = first), then kills
  standings() {
    return this.ids.map((id) => ({ id, ...this.players[id] })).sort((a, b) => (Number(!b.out) - Number(!a.out)) || ((b.outAt ?? 1e12) - (a.outAt ?? 1e12)) || b.kills - a.kills || a.id - b.id);
  }
  // sent to the other players
  toJSON() { return { ids: this.ids, solo: this.solo, players: this.players, over: this.over, winnerId: this.winnerId, log: this.log, outOrder: this.outOrder }; }
}
