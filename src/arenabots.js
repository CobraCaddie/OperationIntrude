// ---------------------------------------------------------------------------
// ARENA BOTS. PURE. A bot is a CPU player that walks, punches and shoots like the person does: every tick it is asked what it presses
// ({ dir, punch, shoot, equip }), exactly like the keyboard, and its fighter obeys the same movement / combat rules (src/arenafighter.js).
// Nothing hurts by touching: only a punch or a bullet does.
//
// What a bot does (all of it tunable in BOT below):
//   * GEAR   no pistol: go and get one (with its ammo boxes); then ammo, mines and armour when it is hurt or they are close
//   * HUNT   knows ROUGHLY where the others are (it "hears" them every few seconds, not exactly) and walks there
//   * FIGHT  in the same room as an enemy: lines up on his row / column, turns, waits a moment, fires; with no ammo it closes in and punches
//   * human-like: a reaction delay when somebody comes into view, aim that is sometimes a little off, short stops to "think", the odd
//     sidestep, bursts instead of non-stop fire, and a mine now and then in a doorway - but it does not stand still and die.
// ---------------------------------------------------------------------------
import { ARENA } from './arena.js?v=mx86i6h2';

export const BOT = {
  replanTicks: 45, // how often the way is worked out again
  hearTicks: 170, // how often it learns roughly where the others are
  reactTicks: [14, 34], // from seeing an enemy to the first shot
  aimTolerance: [3, 8], // how far off the line (px) it still fires: picked again every 40 ticks
  burst: [2, 4], // shots in a burst, then a pause of pauseTicks
  pauseTicks: [18, 46],
  thinkChance: 0.0035, // per tick: stops for a moment (thinkTicks)
  thinkTicks: [8, 28],
  sidestepChance: 0.012, // per tick while an armed enemy has it lined up from far away
  punchRange: 13, // forward reach it tries to get to before punching
  gunRange: 190, // does not fire from farther than this
  wantAmmo: 60, // looks for ammo when it has less
  mineChance: 0.25, // when it walks through a door and has mines
};

// a small seeded random number generator, so a bot's game can be replayed in a test
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// the weapon a bot wants in hand: rocket launcher, machine gun, pistol, grenade launcher (that has something left in it), else the fists
export function pickWeapon(s) {
  if (s.rock > 0 && s.weapons.includes('rocket')) return 'rocket';
  if (s.ammo > 0 && s.weapons.includes('machinegun')) return 'machinegun';
  if (s.ammo > 0 && s.weapons.includes('pistol')) return 'pistol';
  if (s.gren > 0 && s.weapons.includes('grenade')) return 'grenade';
  return 'fist';
}
const GUN_PICKUPS = ['pistol', 'machinegun', 'grenade', 'rocket'];
const GRENADE_RANGE = [50, 92]; // a grenade lands about 70 px in front of the thrower: it only throws at somebody that far away

const between = (rnd, [a, b]) => a + rnd() * (b - a);
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

export class Bot {
  constructor(id, seed = id * 7919) {
    this.id = id;
    this.rnd = makeRng(seed);
    this.path = null; // [{ room, cx, cy, warp }]
    this.pi = 0;
    this.goal = null; // { kind, node?, item?, enemy? }
    this.replanAt = 0;
    this.holdUntil = 0; // thinking / hesitating
    this.sense = new Map(); // enemy id -> { room, x, y, at } what it believes
    this.seenAt = new Map(); // enemy id -> tick it first saw him this time
    this.tol = 5;
    this.tolAt = 0;
    this.burstLeft = 0;
    this.pauseUntil = 0;
    this.lastPos = null;
    this.stuck = 0;
    this.jiggle = 0;
    this.jigDir = null;
    this.sideT = 0;
    this.sideDir = null;
    this.backT = 0;
    this.mineState = 0; // 0 none, 1 equipping the mine, 2 laid, switching back
    this.mineT = 0;
    this.lastRoom = null;
    this.equipAt = 0;
    this.prevHp = ARENA.hp;
    this.huntUntil = 0; // while now < huntUntil the way to the nearest enemy is followed by the map
    this.tAxis = null; this.fAxis = null; this.fAxisUntil = 0; this.holdV = false; this.holdH = false; this.fixLat = false; this.wanderDir = null; this.wanderUntil = 0; // (the axis it is walking / lining up along, and its 'lined up' memory: they keep it from twitching)
    this.slide = null; // { dir, until }: the way it slid round a wall (kept for a while, so it does not twitch)
  }

  // what the bot presses this tick. `sim`: the ArenaSim.
  think(sim) {
    const id = this.id, f = sim.f(id), s = sim.st(id), now = sim.tick;
    this.tickNow = now;
    const press = { dir: null, punch: false, shoot: false, equip: false };
    if (!s.alive || s.out) return press;
    const lvl = sim.level;
    // got hurt: remember who is around
    const total = s.hp + s.armour;
    if (total < this.prevHp) this.holdUntil = 0; // (no standing still after a hit)
    this.prevHp = total;
    // the room changed
    if (this.lastRoom !== f.room) {
      const canMine = s.mines > 0 && sim.mines.filter((m) => m.owner === id).length < ARENA.mineLaidMax;
      const canBomb = s.expl > 0 && sim.explosives.filter((x) => x.owner === id).length < ARENA.explosivesLaidMax;
      if (this.lastRoom !== null && (canMine || canBomb) && this.rnd() < BOT.mineChance && this.mineState === 0) { this.mineState = 1; this.mineT = now; }
      this.lastRoom = f.room;
      this.replanAt = 0;
    }
    // the weapon it wants in hand
    const gun = pickWeapon(s);
    const hasPistol = gun !== 'fist'; // (a gun to shoot, whichever it is)
    const placeId = s.mines > 0 ? 'mine' : s.expl > 0 ? 'explosive' : null;
    const wantMine = this.mineState === 1 && placeId !== null;
    const want = wantMine ? placeId : gun;
    if (f.cur !== want && f.punchT === 0 && now - this.equipAt > 8) { press.equip = true; this.equipAt = now; return this.moveOut(press, null); }
    if (wantMine && f.cur === placeId) { // lay it here, then back to the gun
      if (now - this.mineT > 10) { press.shoot = true; this.mineState = 0; }
      return press;
    }
    if (wantMine && now - this.mineT > 60) this.mineState = 0; // (could not equip it)
    if (now < this.holdUntil) { this.turnToward(f, press, sim); return press; }
    if (this.rnd() < BOT.thinkChance) { this.holdUntil = now + between(this.rnd, BOT.thinkTicks); return press; }

    // enemies it can deal with right now: alive, same room, not in a black screen
    const foes = sim.ids.filter((o) => o !== id && sim.st(o).alive && !sim.st(o).out).map((o) => sim.f(o));
    const here = foes.filter((e) => e.room === f.room && !e.tr);
    for (const e of foes) { // it hears them every so often, and sees them at once in its own room
      const k = this.sense.get(e.id);
      if (e.room === f.room) this.sense.set(e.id, { room: e.room, x: e.x, y: e.y, at: now });
      else if (!k || now - k.at > BOT.hearTicks * (0.7 + this.rnd() * 0.6)) this.sense.set(e.id, { room: e.room, x: e.x + (this.rnd() - 0.5) * 60, y: e.y + (this.rnd() - 0.5) * 40, at: now });
    }
    for (const k of [...this.seenAt.keys()]) if (!here.some((e) => e.id === k)) this.seenAt.delete(k);
    for (const e of here) if (!this.seenAt.has(e.id)) this.seenAt.set(e.id, now);

    if (now - this.tolAt > 40) { this.tol = between(this.rnd, BOT.aimTolerance); this.tolAt = now; }

    if (here.length) {
      const target = here.reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) <= Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
      // no pistol yet and one to be had: it does not pick a fight at a distance, it gets the gun first (but defends itself up close)
      const gearUp = !hasPistol && sim.pickups.items.some((it) => GUN_PICKUPS.includes(it.id) && it.back === null);
      if (!gearUp || Math.hypot(target.x - f.x, target.y - f.y) < 34 || (target.punchT > 0 && Math.hypot(target.x - f.x, target.y - f.y) < 50)) {
        const r = this.fight(sim, f, s, target, press, now);
        if (r) return r;
      }
    }
    return this.travel(sim, f, s, press, now, foes);
  }

  // ---- fighting -----------------------------------------------------------------------------------------------
  fight(sim, f, s, e, press, now) {
    const dx = e.x - f.x, dy = e.y - f.y;
    const dist = Math.hypot(dx, dy);
    const seenFor = now - (this.seenAt.get(e.id) ?? now);
    const gun = pickWeapon(s);
    const armed = gun !== 'fist' && (gun !== 'grenade' || (dist >= GRENADE_RANGE[0] && dist <= GRENADE_RANGE[1]));
    if (now < this.huntUntil && dist > 22) return null; // (following the map to him: it is not changed every tick as the line to him opens and shuts by a pixel)
    const react = seenFor >= (this.reactFor || (this.reactFor = between(this.rnd, BOT.reactTicks)));
    if (!react) { this.turnToward(f, press, sim, e); return press; } // it has just seen him: a moment of surprise
    this.reactFor = 0;
    if (armed && dist < BOT.gunRange) {
      // line up: the axis with the smaller offset is the one to fix, then face along the other
      // lined up = within the aim tolerance; once lined up it stays so until he is a few pixels further off (no chasing his last pixel up and down)
      // and a wall that stops it from getting any closer to his row / column counts as lined up too
      const wallV = Math.abs(dx) <= 12 && this.stepBlocked(sim, f, dx > 0 ? 'right' : 'left'), wallH = Math.abs(dy) <= 12 && this.stepBlocked(sim, f, dy > 0 ? 'down' : 'up');
      const alignedV = Math.abs(dx) <= (this.holdV ? this.tol + 5 : this.tol) || wallV, alignedH = Math.abs(dy) <= (this.holdH ? this.tol + 5 : this.tol) || wallH;
      this.holdV = alignedV; this.holdH = alignedH;
      const clear = this.lineClear(sim, f, e);
      if ((alignedV || alignedH) && clear) {
        const dir = dx === 0 && dy === 0 ? f.facing : alignedH && (!alignedV || Math.abs(dx) > Math.abs(dy)) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        if (f.facing !== dir) { press.dir = dir; return press; } // turn (it also steps a pixel: that is a human's turn too)
        if (now >= this.pauseUntil && f.shotCd === 0) {
          press.shoot = true;
          if (this.burstLeft <= 0) this.burstLeft = Math.round(between(this.rnd, BOT.burst));
          if (--this.burstLeft <= 0) this.pauseUntil = now + between(this.rnd, BOT.pauseTicks);
        } else if (dist > 60 && this.rnd() < BOT.sidestepChance) { this.sideT = 12; this.sideDir = alignedH ? (this.rnd() < 0.5 ? 'up' : 'down') : (this.rnd() < 0.5 ? 'left' : 'right'); }
        if (this.sideT > 0) { this.sideT--; press.dir = this.sideDir; }
        return press;
      }
      // a wall between us (a doorway, a corner): walking at him would only rub against it, so follow the map to him instead
      if (!clear) return this.viaMap(now);
      // not lined up: move onto his row / column - the nearer one - without running straight at him when he has a gun
      if (!this.fAxis || now >= this.fAxisUntil) { this.fAxis = Math.abs(dy) <= Math.abs(dx) ? 'row' : 'col'; this.fAxisUntil = now + 24; } // (the axis is kept for a while: no flipping between the two every pixel)
      const toRow = this.fAxis === 'row';
      press.dir = toRow ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
      return this.avoidWalls(sim, f, press);
    }
    // fists: close in, line up, punch (with a wall in between: follow the map to him)
    if (dist > 22 && !this.lineClear(sim, f, e)) return this.viaMap(now);
    const lateral = Math.abs(dx) > Math.abs(dy) ? Math.abs(dy) : Math.abs(dx);
    const forward = Math.abs(dx) > Math.abs(dy) ? Math.abs(dx) : Math.abs(dy);
    if (dist > 30) this.backT = 0; // (the little step back after a punch only makes sense next to him)
    if (this.backT > 0) { this.backT--; press.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'up' : 'down'); return this.avoidWalls(sim, f, press); }
    if (lateral <= 6 && forward <= BOT.punchRange) {
      const dir = dx === 0 && dy === 0 ? f.facing : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); // (right on top of him: keeps facing the way it does)
      if (f.facing !== dir) { press.dir = dir; return press; }
      press.punch = true;
      if (this.rnd() < 0.3) this.backT = Math.round(8 + this.rnd() * 14); // hit and step back a little
      return press;
    }
    if (this.fixLat ? lateral > 2 : lateral > 6) { this.fixLat = true; press.dir = Math.abs(dx) > Math.abs(dy) ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left'); } // (once it starts to centre on him it finishes that, instead of switching at the edge of the limit)
    else { this.fixLat = false; press.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    return this.avoidWalls(sim, f, press);
  }

  // chase by the path map for a moment (fight() hands over to travel(); plan() then picks the hunt goal)
  viaMap(now) {
    if (now >= this.huntUntil) this.replanAt = 0; // (a fresh path the first time)
    this.huntUntil = now + 40;
    return null;
  }

  // no wall between us (a thin box walked along the line, in steps)
  lineClear(sim, f, e) {
    const col = sim.level.room(f.room).collision;
    const n = Math.ceil(Math.hypot(e.x - f.x, e.y - f.y) / 6);
    for (let i = 1; i < n; i++) {
      const x = f.x + ((e.x - f.x) * i) / n, y = f.y + ((e.y - f.y) * i) / n;
      if (col.blocked(x - 1, y - 5, x + 1, y - 3)) return false;
    }
    return true;
  }

  // would a step that way be refused by a wall?
  stepBlocked(sim, f, dir) {
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    return sim.level.room(f.room).collision.blocked(...f.box(f.x + v[0], f.y + v[1]));
  }

  // if the step it wants is blocked, slide the other way
  avoidWalls(sim, f, press) {
    if (!press.dir) return press;
    const col = sim.level.room(f.room).collision;
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[press.dir];
    if (!col.blocked(...f.box(f.x + v[0], f.y + v[1]))) return press;
    const alts = v[0] ? ['up', 'down'] : ['left', 'right'];
    if (this.slide && this.tickNow < this.slide.until && alts.includes(this.slide.dir)) { press.dir = this.slide.dir; return press; }
    for (const a of (this.rnd() < 0.5 ? alts : alts.reverse())) {
      const w = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a];
      if (!col.blocked(...f.box(f.x + w[0], f.y + w[1]))) { press.dir = a; this.slide = { dir: a, until: this.tickNow + 24 }; return press; }
    }
    return press;
  }

  turnToward(f, press, sim, e = null) {
    if (!e) return press;
    const dx = e.x - f.x, dy = e.y - f.y;
    const dir = dx === 0 && dy === 0 ? f.facing : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); // (right on top of him: keeps facing the way it does)
    if (f.facing !== dir) press.dir = dir; // (turning on the spot is a step the wall may refuse)
    return press;
  }
  moveOut(press) { return press; }

  // ---- getting about ----------------------------------------------------------------------------------------------
  travel(sim, f, s, press, now, foes) {
    if (!this.path || now >= this.replanAt || this.pi >= this.path.length || !this.goalValid(sim)) this.plan(sim, f, s, now, foes);
    // stuck? (the same place for a while although it wants to move)
    if (this.lastPos && Math.abs(this.lastPos[0] - f.x) < 0.5 && Math.abs(this.lastPos[1] - f.y) < 0.5 && f.room === this.lastPos[2]) this.stuck++; else this.stuck = 0;
    this.lastPos = [f.x, f.y, f.room];
    if (this.stuck > 40) { this.jiggle = 18; this.jigDir = ['up', 'down', 'left', 'right'][Math.floor(this.rnd() * 4)]; this.stuck = 0; this.replanAt = 0; }
    if (this.jiggle > 0) { this.jiggle--; press.dir = this.jigDir; return press; }
    if (!this.path || !this.path.length) {
      // nothing to do: wander. One direction is kept for a while (a new one every tick made it twitch on the spot); when a wall stops it,
      // it picks a way that is open and is not straight back where it came from
      if (!this.wanderDir || now >= this.wanderUntil || this.stepBlocked(sim, f, this.wanderDir)) {
        const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[this.wanderDir];
        const open = ['up', 'down', 'left', 'right'].filter((d) => !this.stepBlocked(sim, f, d));
        const pool = open.filter((d) => d !== back).length ? open.filter((d) => d !== back) : open;
        this.wanderDir = pool.length ? pool[Math.floor(this.rnd() * pool.length)] : 'up';
        this.wanderUntil = now + 24 + Math.floor(this.rnd() * 40);
      }
      press.dir = this.wanderDir;
      return press;
    }
    let st = this.path[this.pi];
    // a warp step: walk that way until the room changes (the plan is made again then)
    if (st.warp) { press.dir = st.warp; return press; }
    if (st.room !== f.room) { this.replanAt = 0; return press; }
    const [tx, ty] = sim.nav.spot(st.cx, st.cy);
    if (Math.abs(f.x - tx) <= 1 && Math.abs(f.y - ty) <= 1) { this.pi++; this.tAxis = null; st = this.path[this.pi]; if (!st) return press; if (st.warp) { press.dir = st.warp; return press; } }
    const [gx, gy] = sim.nav.spot(st.cx, st.cy);
    const dx = gx - f.x, dy = gy - f.y;
    // walk one axis to the end, then the other (an L, not a staircase of one pixel a tick as the two offsets swap places)
    const needX = Math.abs(dx) > 1, needY = Math.abs(dy) > 1;
    let horizontal;
    if (this.tAxis === 'h' && needX) horizontal = true;
    else if (this.tAxis === 'v' && needY) horizontal = false;
    else { horizontal = (Math.abs(dx) >= Math.abs(dy) && needX) || !needY; this.tAxis = horizontal ? 'h' : 'v'; }
    press.dir = horizontal ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (this.stepBlocked(sim, f, press.dir)) { // a wall is in the way on this axis: if it is only a pixel or two off the opening on the other one, step that way first
      const alt = horizontal ? (dy > 0 ? 'down' : dy < 0 ? 'up' : null) : (dx > 0 ? 'right' : dx < 0 ? 'left' : null);
      if (alt && !this.stepBlocked(sim, f, alt)) { press.dir = alt; this.tAxis = null; }
    }
    const a = this.avoidWalls(sim, f, press);
    // a pickup right here: step on it
    return a;
  }

  goalValid(sim) {
    const g = this.goal;
    if (!g) return false;
    if (g.kind === 'item') { const it = sim.pickups.items[g.item]; return Boolean(it) && it.back === null && sim.match.canCollect(this.id, it.id); }
    return true;
  }

  // choose what to go for and work out the way
  plan(sim, f, s, now, foes) {
    const nav = sim.nav;
    const res = nav.search(f.room, f.x, f.y);
    this.replanAt = now + BOT.replanTicks * (0.8 + this.rnd() * 0.5);
    const gun = pickWeapon(s);
    const hasPistol = gun !== 'fist';
    const total = s.hp + s.armour;
    let best = null, bestScore = -1e9;
    for (const it of sim.pickups.items) {
      if (it.back !== null) continue;
      if (!sim.match.canCollect(this.id, it.id)) continue;
      const node = nav.cellOf(it.room, it.x, it.y);
      if (node === null || res.dist[node] < 0) continue;
      const d = res.dist[node];
      let value = 0;
      if (it.id === 'pistol') value = !hasPistol ? 130 : s.ammo < BOT.wantAmmo ? 50 : 8;
      else if (it.id === 'machinegun') value = !hasPistol ? 135 : !s.weapons.includes('machinegun') ? 75 : s.ammo < BOT.wantAmmo ? 50 : 8;
      else if (it.id === 'rocket') value = !hasPistol ? 120 : !s.weapons.includes('rocket') ? 70 : 20;
      else if (it.id === 'grenade') value = !hasPistol ? 110 : !s.weapons.includes('grenade') ? 55 : 15;
      else if (it.id === 'ammo') value = !hasPistol ? 5 : (gun === 'rocket' ? s.rock < 2 : gun === 'grenade' ? s.gren < 3 : s.ammo < BOT.wantAmmo) ? 85 : s.ammo < 150 ? 30 : 6;
      else if (it.id === 'mine') value = s.mines < 5 ? 38 : 12;
      else if (it.id === 'explosive') value = s.expl < 3 ? 40 : 12;
      else if (it.id === 'armour') value = total <= 6 ? 105 : s.armour < 10 ? 45 : 0;
      const score = value - d * 0.55 + this.rnd() * 6;
      if (score > bestScore) { bestScore = score; best = { kind: 'item', item: it.i, node }; }
    }
    // hunting: the nearest enemy it believes in
    let hunt = null, hd = 1e9;
    for (const e of foes) {
      const k = this.sense.get(e.id);
      if (!k) continue;
      const node = nav.cellOf(k.room, k.x, k.y);
      if (node === null || res.dist[node] < 0) continue;
      if (res.dist[node] < hd) { hd = res.dist[node]; hunt = { kind: 'hunt', node, enemy: e.id }; }
    }
    const strong = hasPistol && (gun === 'rocket' || gun === 'grenade' || s.ammo >= 20);
    const huntValue = strong ? 70 - hd * 0.25 : hasPistol ? 25 - hd * 0.2 : 28 - hd * 0.2; // (no gun: gets one first unless there is none left)
    this.goal = best && (bestScore >= huntValue || !hunt) && !(hunt && now < this.huntUntil) ? best : hunt || best;
    this.path = this.goal ? nav.pathTo(res, this.goal.node) : null;
    this.pi = 0; this.tAxis = null;
    if (this.path && !this.path.length) this.path = null; // already there
    if (this.goal && this.goal.kind === 'hunt' && (!this.path || this.path.length <= 1)) { // it is where it thought he was and he is not: forget that, wander a while (not step back and forth onto the spot)
      this.sense.delete(this.goal.enemy);
      this.goal = { kind: 'wander' }; this.path = null; this.replanAt = now + 30;
      return;
    }
    if (!this.path && this.goal && this.goal.kind === 'item') { // standing at the item: step onto the exact spot
      const it = sim.pickups.items[this.goal.item];
      this.path = [{ room: it.room, cx: Math.floor(it.x / 8), cy: Math.floor((it.y - 1) / 8), warp: null }];
      this.pi = 0;
    }
  }
}
