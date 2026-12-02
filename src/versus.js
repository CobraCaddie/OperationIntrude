// ---------------------------------------------------------------------------
// VERSUS FRAMEWORK (switched OFF: VERSUS.enabled = false). Pure logic, no DOM and no game objects, so it runs in node
// (tools/test-versus.mjs) and in the game. Nothing here changes the main game or co-op while it is off.
//
// Two modes (VERSUS_MODES):
//   teams  TEAM INFILTRATION: two teams, up to 4 players in all (1v1, 2v1, 2v2, 3v1 ...), each team in its OWN copy of the same
//          randomly built building (same seed). Blue = player 1 and partners, red = player 2 and partners. A team sees the
//          OPPOSITE colour: blue sees red guards, red walls and floors, and red the other way round. Goal: the big computer on
//          the 4th floor (key cards, items, random bosses on the way). Points for kills (bad), being spotted (bad), "no
//          trace" (bonus: no guard knocked out at all), time, and finishing. When one team finishes the other has a limited
//          time left. Anybody can forfeit (his team goes on with the rest). A team can spy on the other: at some points of
//          the game or with a found item (it follows the other team's leader).
//   clash  Everybody in the SAME building, no teams, each from a different (modified) entrance that leads to the same
//          starting area. Players race for the same goal and may stun / knock each other out for a while.
//
// The numbers below are PLACEHOLDERS to be tuned once the modes are playable. What is NOT built yet (hooks, see VERSUS_TODO):
// the building itself, team colours on rooms, the spy screen, the stun / punch on a player, the scoreboard screen.
// The match is run by player 1 (host): the others send events ('vsev') and get the whole state back ('vs').
// ---------------------------------------------------------------------------
import { rng, shuffle } from './randomizer.js?v=mx5fgtzh';

export const VERSUS = {
  enabled: true, // master switch (the VERSUS entry under CONTINUE). Only ARENA can be picked so far: TEAM INFILTRATION and CLASH show but are locked (src/menu.js)
  minPlayers: 1, // ONE player = a solo practice / trial run: no opponents, you are the only member of the blue team (or the only player in clash)
  maxPlayers: 4,
  floors: 4, // the computer is on the top floor
};

export const TEAM_IDS = ['blue', 'red'];
// colours: the player's palette (data/palettes/player.json, see EXTRA_PLAYER_PALETTES in src/palette.js: bright Double-Dare blue
// and red), the colour of the guards this team meets (the OTHER team's colour: guard.json palettes 'vsred' / 'vsblue', the same bright shades as the players' vsblue / vsred) and the colour
// the team's building is tinted in (also the opposite one; not applied yet)
export const TEAMS = {
  blue: { label: 'BLUE', palette: 'vsblue', guards: 'vsred', building: 'red', other: 'red' },
  red: { label: 'RED', palette: 'vsred', guards: 'vsblue', building: 'blue', other: 'blue' },
};
export const CLASH_PALETTES = ['default', 'p2', 'p3', 'p4']; // clash: everybody keeps his co-op colour (green, orange, dark blue, dark maroon)

export const VERSUS_MODES = {
  teams: { id: 'teams', label: 'TEAM INFILTRATION', teams: true, buildings: 'separate', spy: true, stun: false },
  clash: { id: 'clash', label: 'CLASH', teams: false, buildings: 'shared', spy: false, stun: true },
  // ARENA (rules in src/arena.js, the game in src/arenagame.js): deathmatch, free for all, players really hurt each other
  arena: { id: 'arena', label: 'ARENA', teams: 'optional', buildings: 'arena', spy: false, stun: false, logic: 'arena' },
};
export const VERSUS_ORDER = ['arena', 'teams', 'clash'];
export const VERSUS_PLAYABLE = ['arena']; // the others are shown greyed out: you can point at them but not pick them

// ---- the numbers (placeholders) -----------------------------------------------------------------
export const SCORE = {
  finish: 5000, // reaching the computer at all
  parSeconds: 900, // finishing under this earns the time bonus
  perSecondUnderPar: 3,
  noTrace: 1500, // bonus: nobody of the team knocked out (or killed) any guard
  perKill: 300, // taken away for every guard KILLED
  perSpotted: 150, // taken away every time a guard spots you
  perStunDealt: 50, // clash only: for every player you stunned
  clashPlace: [4000, 2500, 1500, 500], // clash only: bonus for the 1st, 2nd, 3rd, 4th to reach the computer
};
export const AFTER_FINISH_SECONDS = 180; // when one team finishes, the others have this long left (placeholder)
export const COUNTDOWN_SECONDS = 5;
export const STUN = { ms: 3000, immuneMs: 2000 }; // clash: how long a stunned player cannot move, and how long he is safe afterwards
export const SPY = { checkpoints: [2, 3, 4], item: 'spycam', seconds: 20 }; // teams: spy when the team reaches these floors, or with the item (for `seconds`)

// ---- teams ---------------------------------------------------------------------------------------
// the ways to split n players into blue / red (blue gets the first number), 1v1 up to 3v1
export function teamLayouts(n) {
  if (n === 1) return ['solo']; // practice: blue alone, no opponents
  const out = [];
  for (let blue = n - 1; blue >= 1; blue--) out.push(`${blue}v${n - blue}`);
  return out.sort((x, y) => Math.abs(2 * x.split('v')[0] - n) - Math.abs(2 * y.split('v')[0] - n) || y.localeCompare(x)); // the even split first
}
// player ids -> { id: 'blue' | 'red' }: blue = the lowest ids (player 1 first), red = the rest
export function assignTeams(ids, layout) {
  const sorted = ids.slice().sort((a, b) => a - b);
  if (sorted.length === 1) return { [sorted[0]]: 'blue' }; // solo practice
  const blue = Number(String(layout).split('v')[0]);
  if (!Number.isInteger(blue) || blue < 1 || blue >= sorted.length) throw new Error(`layout ${layout} does not fit ${sorted.length} players`);
  return Object.fromEntries(sorted.map((id, i) => [id, i < blue ? 'blue' : 'red']));
}

// ---- the building (a plan only: the rooms are built later) -------------------------------------------
// Everything is decided by the seed, so every computer (and both teams) get the same building. `bossPool`: boss ids to pick from.
export function makeBuildingPlan(seed, { floors = VERSUS.floors, bossPool = ['boss1', 'boss2', 'boss3', 'boss4', 'boss5'], entrances = 4 } = {}) {
  const rand = rng(seed);
  const bosses = shuffle(bossPool, rand).slice(0, Math.max(1, floors - 1)); // one boss per floor but the last
  const cards = []; // the card that opens the way up from floor f (cards 1.. are numbered like the game's)
  for (let f = 1; f < floors; f++) cards.push(f);
  return {
    seed, floors, goalFloor: floors, goal: 'computer',
    cards: shuffle(cards, rand).map((card, i) => ({ floor: i + 1, card })), // which card unlocks which floor
    bosses: bosses.map((boss, i) => ({ floor: i + 1, boss })),
    entrances: shuffle([...Array(entrances).keys()], rand), // clash: entrance variant number for the 1st, 2nd... player
  };
}

// ---- the match -----------------------------------------------------------------------------------
const blankStats = () => ({ kills: 0, knockouts: 0, spotted: 0, stunsDealt: 0, floor: 1, finishedAt: null, forfeitedAt: null, spyUsed: false });

export class VersusMatch {
  // ids: the connected player ids; teams: { id: team } (teams mode only)
  constructor({ mode, ids, seed = 1, teams = null, layout = null, now = 0 }) {
    if (!VERSUS_MODES[mode]) throw new Error(`unknown versus mode ${mode}`);
    if (ids.length < VERSUS.minPlayers || ids.length > VERSUS.maxPlayers) throw new Error(`${ids.length} players: versus needs ${VERSUS.minPlayers}-${VERSUS.maxPlayers}`);
    this.mode = mode;
    this.ids = ids.slice().sort((a, b) => a - b);
    this.seed = seed;
    this.solo = this.ids.length === 1; // practice / time and point trial: nobody to race, spy on or stun
    this.phase = 'lobby'; // lobby -> countdown -> running -> (overtime ->) results
    this.teams = null;
    this.layout = null;
    if (VERSUS_MODES[mode].teams) this.setTeams(teams || assignTeams(this.ids, layout || teamLayouts(this.ids.length)[0]));
    this.players = {};
    for (const id of this.ids) this.players[id] = blankStats();
    this.plan = makeBuildingPlan(seed);
    this.t0 = null; // match start (ms)
    this.endsAt = null; // overtime end (ms)
    this.finishOrder = []; // team names (teams) or player ids (clash) in the order they reached the computer
    this.stunned = {}; // clash: id -> { until, immune }
    this.spyUntil = {}; // teams: team -> until (ms) of the current spy view
    this.log = []; // [ms since start, text]: for the results screen
    this.created = now;
  }

  // ---- lobby
  setTeams(map) {
    const vals = Object.values(map);
    if (vals.length === 1 && vals[0] === 'blue') { this.teams = { ...map }; this.layout = 'solo'; return; }
    if (!vals.includes('blue') || !vals.includes('red')) throw new Error('both teams need a player');
    this.teams = { ...map };
    const b = vals.filter((v) => v === 'blue').length;
    this.layout = `${b}v${vals.length - b}`;
  }
  moveToTeam(id, team) { // lobby only; false when that would leave a team empty
    if (this.phase !== 'lobby' || !this.teams || this.solo || !TEAMS[team] || this.teams[id] === team) return false;
    const next = { ...this.teams, [id]: team };
    if (!Object.values(next).includes('blue') || !Object.values(next).includes('red')) return false;
    this.setTeams(next);
    return true;
  }
  teamOf(id) { return this.teams ? this.teams[id] : null; }
  members(team) { return this.ids.filter((id) => this.teams[id] === team); }
  activeMembers(team) { return this.members(team).filter((id) => this.isActive(id)); }
  isActive(id) { const p = this.players[id]; return Boolean(p) && p.forfeitedAt === null && p.finishedAt === null; }
  // the colours a player gets (palette of his body, guards he meets, building tint)
  colours(id) {
    if (!this.teams) return { palette: CLASH_PALETTES[Math.min(4, Math.max(1, id)) - 1], guards: null, building: null };
    const t = TEAMS[this.teams[id]];
    return { palette: t.palette, guards: t.guards, building: t.building };
  }
  // the entrance variant this player comes in by (clash)
  entranceFor(id) { return VERSUS_MODES[this.mode].buildings === 'shared' ? this.plan.entrances[this.ids.indexOf(id) % this.plan.entrances.length] : 0; }

  // ---- phases
  begin(now) { if (this.phase === 'lobby') { this.phase = 'countdown'; this.t0 = now + COUNTDOWN_SECONDS * 1000; } }
  elapsed(now) { return this.t0 === null ? 0 : Math.max(0, (now - this.t0) / 1000); }
  // call every tick / second with the current time (ms): countdown -> running, overtime ending
  tick(now) {
    if (this.phase === 'countdown' && now >= this.t0) this.phase = 'running';
    if (this.phase === 'overtime' && now >= this.endsAt) this.end(now);
    for (const t of Object.keys(this.spyUntil)) if (now >= this.spyUntil[t]) delete this.spyUntil[t];
    return this.phase;
  }
  timeLeft(now) { return this.phase === 'overtime' ? Math.max(0, (this.endsAt - now) / 1000) : null; }
  running() { return this.phase === 'running' || this.phase === 'overtime'; }

  // ---- events (the game reports these; only while running)
  add(now, id, text) { this.log.push([Math.round(this.elapsed(now)), `${id}:${text}`]); }
  recordKill(now, id) { if (this.running() && this.isActive(id)) { this.players[id].kills++; this.players[id].knockouts++; this.add(now, id, 'kill'); } }
  recordKnockout(now, id) { if (this.running() && this.isActive(id)) { this.players[id].knockouts++; this.add(now, id, 'knockout'); } }
  recordSpotted(now, id) { if (this.running() && this.isActive(id)) { this.players[id].spotted++; this.add(now, id, 'spotted'); } }
  reachFloor(now, id, floor) {
    if (!this.running() || !this.isActive(id)) return;
    const p = this.players[id];
    if (floor <= p.floor) return;
    p.floor = floor;
    if (this.teams && SPY.checkpoints.includes(floor)) this.add(now, id, `spy-point:${floor}`); // the other team may look now (see canSpy)
  }
  // a player (or his team) reached the computer
  finish(now, id) {
    if (!this.running() || !this.isActive(id)) return false;
    this.players[id].finishedAt = this.elapsed(now);
    const key = this.teams ? this.teams[id] : id;
    if (!this.finishOrder.includes(key)) this.finishOrder.push(key);
    this.add(now, id, 'finish');
    if (this.finishOrder.length === 1 && this.phase === 'running') { this.phase = 'overtime'; this.endsAt = now + AFTER_FINISH_SECONDS * 1000; }
    this.checkOver(now);
    return true;
  }
  forfeit(now, id) {
    if (!this.players[id] || this.players[id].forfeitedAt !== null) return false;
    this.players[id].forfeitedAt = this.elapsed(now);
    this.add(now, id, 'forfeit');
    if (this.running()) this.checkOver(now);
    return true;
  }
  // everybody who can still play has finished or forfeited -> results
  checkOver(now) {
    if (!this.running()) return;
    if (this.teams) {
      const open = TEAM_IDS.filter((t) => this.members(t).some((id) => this.players[id].forfeitedAt === null) && !this.finishOrder.includes(t));
      if (!open.length) this.end(now);
    } else if (!this.ids.some((id) => this.isActive(id))) this.end(now);
  }
  end(now) { if (this.phase !== 'results') { this.phase = 'results'; this.endAt = this.elapsed(now); } }

  // ---- clash: stunning other players
  isStunned(id, now) { const s = this.stunned[id]; return Boolean(s) && now < s.until; }
  isStunImmune(id, now) { const s = this.stunned[id]; return Boolean(s) && now < s.immune; }
  stun(now, attacker, target) {
    if (!VERSUS_MODES[this.mode].stun || !this.running() || attacker === target) return false;
    if (!this.isActive(attacker) || !this.isActive(target) || this.isStunned(target, now) || this.isStunImmune(target, now)) return false;
    this.stunned[target] = { until: now + STUN.ms, immune: now + STUN.ms + STUN.immuneMs };
    this.players[attacker].stunsDealt++;
    this.add(now, attacker, `stun:${target}`);
    return true;
  }

  // ---- teams: spying on the other team
  // who the viewer would watch: the leader (lowest id still playing) of the other team; null when nobody is left
  spyTarget(viewerId) {
    if (!this.teams) return null;
    const other = this.teams[viewerId] === 'blue' ? 'red' : 'blue';
    const list = this.activeMembers(other);
    return list.length ? list[0] : null;
  }
  // `reason`: 'item' (the spy item was used) or a floor number the team has reached ('checkpoint')
  canSpy(viewerId, reason) {
    if (!this.teams || !this.running() || !this.isActive(viewerId)) return false;
    if (reason === 'item') return true;
    return SPY.checkpoints.includes(reason) && this.members(this.teams[viewerId]).some((id) => this.players[id].floor >= reason);
  }
  startSpy(now, viewerId, reason) {
    if (!this.canSpy(viewerId, reason) || this.spyTarget(viewerId) === null) return null;
    this.spyUntil[this.teams[viewerId]] = now + SPY.seconds * 1000;
    this.players[viewerId].spyUsed = true;
    return this.spyTarget(viewerId);
  }

  // ---- scoring
  // a group = the stats of one team (added up) or of one player
  groupStats(ids) {
    const g = { kills: 0, knockouts: 0, spotted: 0, stunsDealt: 0, finishedAt: null };
    for (const id of ids) {
      const p = this.players[id];
      g.kills += p.kills; g.knockouts += p.knockouts; g.spotted += p.spotted; g.stunsDealt += p.stunsDealt;
      if (p.finishedAt !== null && (g.finishedAt === null || p.finishedAt < g.finishedAt)) g.finishedAt = p.finishedAt; // a team finishes when its first member does
    }
    return g;
  }
  scoreOf(ids, place = null) {
    const g = this.groupStats(ids);
    const finished = g.finishedAt !== null;
    const noTrace = finished && g.knockouts === 0 && g.kills === 0;
    const parts = {
      finish: finished ? SCORE.finish : 0,
      time: finished ? Math.max(0, Math.round((SCORE.parSeconds - g.finishedAt) * SCORE.perSecondUnderPar)) : 0,
      noTrace: noTrace ? SCORE.noTrace : 0,
      kills: g.kills ? -g.kills * SCORE.perKill : 0,
      spotted: g.spotted ? -g.spotted * SCORE.perSpotted : 0,
      stuns: g.stunsDealt * SCORE.perStunDealt,
      place: !this.teams && !this.solo && place !== null && finished ? SCORE.clashPlace[place] || 0 : 0, // (no placing bonus when there is nobody to beat)
    };
    const total = Math.max(0, Object.values(parts).reduce((a, b) => a + b, 0));
    return { ids, finished, noTrace, seconds: g.finishedAt, ...g, parts, total };
  }
  // the standings: teams (teams mode) or players (clash), best first
  results() {
    let rows;
    if (this.teams) rows = TEAM_IDS.filter((t) => this.members(t).length).map((t) => ({ team: t, ...this.scoreOf(this.members(t)) }));
    else rows = this.ids.map((id) => ({ id, ...this.scoreOf([id], this.finishOrder.indexOf(id) >= 0 ? this.finishOrder.indexOf(id) : null) }));
    return rows.sort((a, b) => b.total - a.total || (a.seconds ?? 1e9) - (b.seconds ?? 1e9));
  }

  // ---- over the network: the host's whole state (small) and the events the others send him
  toJSON() { return { ...this }; }
  static fromJSON(d) { const m = Object.create(VersusMatch.prototype); Object.assign(m, d); return m; }
  // an event from a player (m.id = sender); the host applies it, then sends everybody the new state
  apply(now, m) {
    const id = m.id;
    switch (m.k) {
      case 'kill': return this.recordKill(now, id);
      case 'knockout': return this.recordKnockout(now, id);
      case 'spotted': return this.recordSpotted(now, id);
      case 'floor': return this.reachFloor(now, id, m.floor);
      case 'finish': return this.finish(now, id);
      case 'forfeit': return this.forfeit(now, id);
      case 'stun': return this.stun(now, id, m.target);
      case 'spy': return this.startSpy(now, id, m.reason) !== null;
      default: return false;
    }
  }
}

// What is still to do to make the modes playable (nothing of this exists yet):
export const VERSUS_TODO = [
  'building: build the randomized 4-floor building from makeBuildingPlan (rooms, cards, items, bosses); one copy per team (teams) or one shared copy with several entrances (clash)',
  'colours: apply TEAMS[...].palette to the players, .guards to the guards and .building to walls / floors of the team\'s copy',
  'game events: call match.recordKill / recordKnockout / recordSpotted / reachFloor / finish from the game, and send them with world.versusSend("vsev", ...)',
  'start: lobby -> countdown -> everybody enters the building at the same moment (world.versusStart)',
  'timer + results screens, overtime countdown on screen, forfeit entry in the W menu',
  'spy: a screen that shows the other team leader\'s room (like the binoculars view) for SPY.seconds; the spy item',
  'clash: punching / stunning another player (STUN), entrances, shared room state in one building',
  'solo practice: remember the best time / score of each mode and show it on the results screen (a trial has nobody to compare with)',
  'online: nothing is sent yet but the lobby state (message type "vs")',
  'ARENA (third mode, rules done in src/arena.js): add it to VERSUS_ORDER and the menu, arena rooms (spawn points, weapon + ammo box items) in the editors, player vs player damage (fists, shots, mines; mines hidden from others), scoreboard in the black side rectangles, countdown / results, sending the match between players',
];
