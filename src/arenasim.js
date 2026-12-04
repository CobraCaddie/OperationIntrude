// ---------------------------------------------------------------------------
// ARENA simulation. PURE (no DOM): runs in node (tools/test-arena-sim.mjs) and in the game (src/arenagame.js draws it and sends it over the net).
//
// Every computer runs ITS OWN fighters (`owned`: the person at this keyboard, and - on player 1's computer - the bots) and is shown the
// others as they are told ('ps' positions). Who works out a hit? The VICTIM's computer: the attacker's side sees a punch / bullet land on
// a body it can see and sends 'hit'; the owner of the victim lets the match (src/arena.js) decide (armour first, safe time, death ...).
// So `step()` returns EVENTS ({ k, ... }) that the game sends or plays; nothing here knows about the network.
//
//   events:  punch | shot | mine | blast | grenade | xplace | bx | door | take | back | hurt | kill | respawn | pickup(sfx) | hit (aimed at a body that is not mine)
// ---------------------------------------------------------------------------
import { ArenaMatch, ArenaPickups, ARENA, pickRespawn, startSpawns, weaponPlan } from './arena.js?v=mx8b1p39';
import { Fighter, stepBullet, ROCKET } from './arenafighter.js?v=mx8b1p39';
import { ArenaLevel, Nav } from './arenanav.js?v=mx8b1p39';
import { rectsOverlap } from './util.js?v=mx8b1p39';

export const TRANSITION_TICKS = 0; // ARENA: room changes are instant for every person and bot (no black screen). Set a number of ticks here to bring the black screen back (the main game uses 30)
export const DEATH_START = 130; // a dead body starts at the fall pictures (the turning round is skipped: the respawn comes after 150 ticks)
const MINE_SIZE = 8;
const BLAST_TICKS = 22;
const PICKUP_W = 16;

export class ArenaSim {
  // opts: { levelData, ids: [...], owned: [ids simulated here], bots: { id: Bot }, solo, nav? }
  constructor({ levelData, ids, owned, bots = {}, solo = ids.length === 1, nav = null, weapons = 'guns', seed = 1 }) {
    this.level = new ArenaLevel(levelData);
    this.nav = nav || new Nav(this.level);
    this.ids = ids.slice().sort((a, b) => a - b);
    this.owned = new Set(owned);
    this.bots = bots; // id -> Bot (owned)
    this.tick = 0;
    this.weapons = weapons; // the WEAPONS option: guns | explosives | random | fists
    const plan = weaponPlan(this.level.pickups, weapons, seed, (a) => this.besideSpot(a));
    this.plan = plan;
    this.match = new ArenaMatch({ ids: this.ids, solo, relevant: new Set(plan.map((p) => p.id)) });
    this.pickups = new ArenaPickups(plan);
    this.mines = [];
    this.explosives = []; // { uid, owner, room, x, y, t, visual? } placed, waiting for the fuse
    this.grenades = []; // { owner, room, sx, sy, tx, ty, t, len, arch, dir, visual? } in the air
    this.exSeq = 0;
    this.mineSeq = 0;
    this.bullets = [];
    this.blasts = [];
    this.trans = new Map(); // owned person -> ticks of black screen left
    this.lock = new Map(); // id -> true while standing on the warp he just came through
    this.events = [];
    this.dirty = new Set(); // owned ids whose numbers (health, ammo ...) changed: the game tells the others
    this.fighters = new Map();
    const spawns = this.level.spawns;
    const st = startSpawns(spawns, this.ids);
    for (const id of this.ids) {
      const s = spawns[st[id]];
      this.fighters.set(id, new Fighter(id, s.room, s.x, s.y));
    }
    for (const id of this.ids) this.dirty.add(id);
  }

  // a free spot beside a pickup (the machine gun / rocket launcher lie beside the armour): { x, y } or null
  besideSpot(a) {
    const room = this.level.room(a.room);
    if (!room) return null;
    for (const [dx, dy] of [[24, 0], [-24, 0], [0, 24], [0, -24], [32, 0], [-32, 0], [0, 32], [0, -32]]) {
      const [x, y] = this.level.freeSpot(room, a.x + dx, a.y + dy);
      if (Math.hypot(x - a.x, y - a.y) >= 16 && !this.level.pickups.some((p) => p.room === a.room && Math.hypot(p.x - x, p.y - y) < 14)) return { x, y };
    }
    return null;
  }

  f(id) { return this.fighters.get(id); }
  st(id) { return this.match.players[id]; }
  isOwned(id) { return this.owned.has(id); }
  emit(e) { this.events.push(e); }
  take() { const e = this.events; this.events = []; return e; }

  // ---- one tick -------------------------------------------------------------------------------------------
  // inputs: Map id -> { dir, punch, shoot, equip } for the owned PEOPLE; the bots think for themselves
  step(inputs = new Map()) {
    this.tick++;
    const now = this.tick;
    for (const i of this.pickups.tick(now)) this.emit({ k: 'back', i });
    this.blasts = this.blasts.filter((b) => ++b.t < b.len);
    for (const id of this.ids) {
      if (!this.isOwned(id)) continue;
      const f = this.f(id), s = this.st(id);
      if (s.out) { f.dead = true; continue; }
      if (!s.alive) { // dead: the fall pictures, then the respawn
        f.dead = true;
        f.deadT++;
        if (this.match.respawnDue(id, now)) this.respawn(id);
        continue;
      }
      f.tr = this.trans.get(id) > 0;
      if (f.tr) { this.trans.set(id, this.trans.get(id) - 1); continue; } // black screen: nothing moves, nobody can hurt you
      let input = this.bots[id] ? this.bots[id].think(this) : inputs.get(id) || {};
      const mis = this.activeMissile(id); // a missile in the air: you stand still and steer it with the arrows (it flies one way at a time; with no arrow it keeps its way)
      if (mis) {
        if (input.dir === 'up' || input.dir === 'down' || input.dir === 'left' || input.dir === 'right') {
          const [mx, my] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[input.dir];
          if (mis.vx !== mx * ROCKET.speed || mis.vy !== my * ROCKET.speed) { mis.vx = mx * ROCKET.speed; mis.vy = my * ROCKET.speed; mis.sent = 0; }
        }
        input = {};
      }
      const have = {};
      for (const w of s.weapons) have[w] = true;
      const ev = f.step(f.room ? this.level.room(f.room).collision : null, input, have, { ammo: s.ammo, mines: s.mines, gren: s.gren, rock: s.rock, expl: s.expl });
      if (ev.punchStart) this.emit({ k: 'punch', id });
      if (ev.shot) this.fire(id, ev.shot);
      if (ev.mine) this.layMine(id, ev.mine);
      if (ev.grenade) this.throwGrenade(id, ev.grenade);
      if (ev.explosive) this.placeExplosive(id, ev.explosive);
      if (ev.empty) this.emit({ k: 'empty', id, what: ev.empty });
      this.after(id);
    }
    this.updateBullets();
    this.updateBlasters();
    for (const b of this.bullets) if (b.w === 'rocket' && !b.visual && b.life > 0 && !b.went && (b.sent = (b.sent || 0) + 1) % 2 === 1) this.emit({ k: 'msteer', id: b.owner, b: { room: b.room, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, vx: b.vx, vy: b.vy, lift: b.lift, w: 'rocket' } }); // (the others draw it where it is)
    return this.take();
  }

  // everything that follows a body's move: doors, warps, pickups, mines, a punch landing
  after(id) {
    const f = this.f(id), room = this.level.room(f.room);
    for (const d of this.level.touchDoors(room, f.x, f.y)) this.emit({ k: 'door', uid: d.uid });
    const w = this.level.touchedWarp(room, f.x, f.y);
    if (!w) this.lock.set(id, false);
    else if (!this.lock.get(id)) {
      this.lock.set(id, true);
      const a = this.level.arrival(w, f.x, f.y);
      this.moveTo(id, a.room, a.x, a.y);
      if (TRANSITION_TICKS > 0) this.trans.set(id, TRANSITION_TICKS); // (ARENA: 0 = instant, for everybody)
      this.emit({ k: 'room', id, room: a.room });
      return;
    }
    this.collectNear(id);
    this.mineCheck(id);
    if (f.punchActiveNow()) this.punchHits(id);
  }

  moveTo(id, room, x, y) {
    const f = this.f(id);
    f.room = room; f.x = x; f.y = y;
  }

  // ---- pickups --------------------------------------------------------------------------------------------
  pickupBox(it) { return [it.x - PICKUP_W / 2, it.y + 4 - 16, it.x + PICKUP_W / 2, it.y + 4 + 8]; }
  collectNear(id) {
    const f = this.f(id);
    const box = f.hurtBox();
    for (const it of this.pickups.inRoom(f.room)) {
      if (!rectsOverlap(box, this.pickupBox(it))) continue;
      if (!this.match.canCollect(id, it.id)) continue; // (full: it stays on the floor)
      if (!this.pickups.take(it.i, this.tick)) continue;
      this.match.collect(id, it.id);
      this.dirty.add(id);
      this.emit({ k: 'take', i: it.i, id, what: it.id });
    }
  }
  remoteTake(i) { this.pickups.take(i, this.tick); }

  // ---- shooting and mines -------------------------------------------------------------------------------
  fire(id, shot) {
    this.match.useAmmo(id, shot.w === 'rocket' ? 'rock' : 'ammo');
    this.dirty.add(id);
    this.bullets.push(shot);
    this.emit({ k: 'shot', id, b: { room: shot.room, x: shot.x, y: shot.y, vx: shot.vx, vy: shot.vy, lift: shot.lift, w: shot.w } });
  }
  addRemoteShot(id, b) { this.bullets.push({ ...b, owner: id, life: b.w === 'rocket' ? 8 : 120, visual: true }); }
  // somebody else's missile: where it is now (it is only drawn: his computer decides what it hits)
  remoteMissile(id, b) {
    const m = this.bullets.find((x) => x.visual && x.w === 'rocket' && x.owner === id);
    if (m) Object.assign(m, b, { life: 8 }); else this.addRemoteShot(id, b);
  }
  // the missile this body is steering (or null)
  activeMissile(id) { return this.bullets.find((b) => b.w === 'rocket' && !b.visual && b.owner === id && b.life > 0 && !b.went) || null; }

  // ---- grenades, explosives and blasts -----------------------------------------------------------------------
  throwGrenade(id, g) {
    if (this.grenades.some((x) => x.owner === id && !x.visual)) return; // one in the air at a time
    if (!this.match.useAmmo(id, 'gren')) return;
    const room = this.level.room(g.room);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    g.tx = clamp(g.tx, 0, room.w); g.ty = clamp(g.ty, 0, room.h);
    this.grenades.push(g);
    this.dirty.add(id);
    this.emit({ k: 'grenade', id, g: { room: g.room, sx: g.sx, sy: g.sy, tx: g.tx, ty: g.ty, len: g.len, arch: g.arch, dir: g.dir } });
  }
  addRemoteGrenade(id, g) { this.grenades.push({ ...g, owner: id, t: 0, visual: true }); }
  placeExplosive(id, at) {
    if (this.explosives.filter((x) => x.owner === id && !x.visual).length >= ARENA.explosivesLaidMax) { this.emit({ k: 'minesFull', id, what: 'explosive' }); return; }
    if (!this.match.useAmmo(id, 'expl')) return;
    const f = this.f(id);
    const e = { uid: `x${id}.${++this.exSeq}`, owner: id, room: f.room, x: at.x, y: at.y, t: 0 };
    this.explosives.push(e);
    this.dirty.add(id);
    this.emit({ k: 'xplace', e: { uid: e.uid, owner: id, room: e.room, x: e.x, y: e.y } });
  }
  addRemoteExplosive(e) { if (!this.explosives.some((x) => x.uid === e.uid)) this.explosives.push({ ...e, t: 0, visual: true }); }
  // the thrown grenades and the fuses (only the owner's computer makes them go off: the others just draw them until the 'bx' message comes)
  updateBlasters() {
    for (const g of this.grenades) {
      if (g.t < g.len) g.t++;
      if (g.t >= g.len && !g.done) { g.done = true; if (!g.visual) this.explode(g.owner, g.room, g.tx, g.ty, 'grenade'); }
    }
    this.grenades = this.grenades.filter((g) => !g.done);
    for (const e of this.explosives) {
      e.t++;
      if (e.visual) { if (e.t > ARENA.explosiveFuse * 3) e.done = true; continue; } // (a copy that never got its 'bx' goes away by itself)
      if (e.t >= ARENA.explosiveFuse) { e.done = true; this.explode(e.owner, e.room, e.x, e.y, 'explosive', e.uid); }
    }
    this.explosives = this.explosives.filter((e) => !e.done);
  }
  // a blast at (x, y): the picture, the sound (the 'bx' event), and everybody (but the owner) whose body it touches is hurt
  explode(owner, room, x, y, weapon, uid = null) {
    this.blasts.push({ room, x, y, t: 0, len: BLAST_TICKS });
    this.emit({ k: 'bx', room, x, y, uid });
    const h = ARENA.blastSize / 2, box = [x - h, y - h, x + h, y + h];
    for (const vid of this.ids) {
      if (vid === owner) continue;
      const v = this.f(vid);
      if (!v || v.room !== room || v.dead || v.tr || this.st(vid).out || !this.st(vid).alive) continue;
      if (rectsOverlap(box, v.hurtBox())) this.hitBody(owner, vid, ARENA.damage[weapon], weapon);
    }
  }
  // somebody else's blast: the picture and (the 'bx' event) the sound; its explosive goes away
  remoteBlast(room, x, y, uid) {
    this.blasts.push({ room, x, y, t: 0, len: BLAST_TICKS });
    if (uid) this.explosives = this.explosives.filter((e) => e.uid !== uid);
  }

  layMine(id, at) {
    const laid = this.mines.filter((m) => m.owner === id).length;
    if (laid >= ARENA.mineLaidMax) { this.emit({ k: 'minesFull', id }); return; }
    if (!this.match.useMine(id)) return;
    const f = this.f(id);
    const m = { uid: `${id}.${++this.mineSeq}`, owner: id, room: f.room, x: at.x, y: at.y };
    this.mines.push(m);
    this.dirty.add(id);
    this.emit({ k: 'mine', m });
  }
  addRemoteMine(m) { if (!this.mines.some((x) => x.uid === m.uid)) this.mines.push({ ...m }); }
  removeMine(uid, blast = true) {
    const m = this.mines.find((x) => x.uid === uid);
    if (!m) return;
    this.mines = this.mines.filter((x) => x !== m);
    if (blast) this.blasts.push({ room: m.room, x: m.x, y: m.y, t: 0, len: BLAST_TICKS });
  }
  mineCheck(id) {
    const f = this.f(id);
    if (!this.match.canBeHit(id, this.tick)) return;
    const [l, t, r, b] = f.box();
    for (const m of this.mines) {
      if (m.room !== f.room || m.owner === id) continue;
      const h = MINE_SIZE / 2;
      if (!(l < m.x + h && r > m.x - h && t < m.y + h && b > m.y - h)) continue;
      this.removeMine(m.uid);
      this.emit({ k: 'blast', uid: m.uid });
      this.hitBody(m.owner, id, ARENA.damage.mine, 'mine');
      return;
    }
  }

  // ---- hits -------------------------------------------------------------------------------------------------
  punchHits(id) {
    const f = this.f(id);
    const rect = f.punchRect();
    for (const vid of this.ids) {
      if (vid === id || f.punchHit.has(vid)) continue;
      const v = this.f(vid);
      if (!v || v.room !== f.room || v.dead || v.tr || this.st(vid).out || !this.st(vid).alive) continue;
      if (rectsOverlap(rect, v.hurtBox())) { f.punchHit.add(vid); this.hitBody(id, vid, ARENA.damage.fists, 'fists'); }
    }
  }
  updateBullets() {
    for (const b of this.bullets) {
      const room = this.level.room(b.room);
      if (!room) { b.life = 0; continue; }
      if (b.w === 'rocket' && !b.visual && !this.st(b.owner).alive) { b.life = 0; b.went = true; continue; } // (its owner went down: it is gone)
      b.age = (b.age || 0) + 1;
      stepBullet(b, room.w, room.h, (box) => {
        if (b.visual) return false;
        if (b.w === 'rocket' && b.age > 4 && room.collision.blocked(b.x - 2, b.y - 3, b.x + 2, b.y)) { b.boom = true; return true; } // (a missile blows up on a wall; bullets fly through) // somebody else's bullet: his computer works out what it hits
        for (const vid of this.ids) {
          if (vid === b.owner) continue;
          const v = this.f(vid);
          if (!v || v.room !== b.room || v.dead || v.tr || this.st(vid).out || !this.st(vid).alive) continue;
          if (rectsOverlap(box, v.hurtBox())) {
            if (b.w === 'rocket') { b.boom = true; return true; } // (a rocket goes off on the body: the blast hurts it, and everybody next to him)
            this.hitBody(b.owner, vid, b.w === 'mg' ? ARENA.damage.mg : ARENA.damage.bullet, 'bullet');
            return true;
          }
        }
        return false;
      });
      if (b.w === 'rocket' && !b.visual && b.life <= 0 && !b.went) { b.went = true; this.explode(b.owner, b.room, Math.max(0, Math.min(room.w, b.x)), Math.max(0, Math.min(room.h, b.y)), 'rocket'); } // (it ran out: it goes off where it is)
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }
  // a hit on `victim`: mine to work out, or somebody else's (an event for the game to send)
  hitBody(attacker, victim, dmg, weapon) {
    if (this.isOwned(victim)) this.applyHit(victim, attacker, dmg, weapon);
    else this.emit({ k: 'hit', victim, from: attacker, d: dmg, w: weapon });
  }
  applyHit(victim, attacker, dmg, weapon) {
    if (!this.isOwned(victim)) return false;
    if (this.trans.get(victim) > 0) return false;
    const r = this.match.hit(victim, dmg, attacker, weapon, this.tick);
    if (!r.hit) return false;
    this.dirty.add(victim);
    this.emit({ k: 'hurt', id: victim });
    if (r.died) {
      const f = this.f(victim);
      f.dead = true; f.deadT = DEATH_START; f.punchT = 0; f.cur = 'fist'; f.walking = false;
      this.emit({ k: 'kill', killer: attacker ?? null, victim, w: weapon });
      if (attacker !== null && attacker !== undefined && this.isOwned(attacker) && attacker !== victim) this.dirty.add(attacker); // (the match already scored him: he lives on this computer too)
    }
    return true;
  }
  // somebody else's computer says `killer` (one of mine) scored
  creditKill(killer) { if (this.isOwned(killer) && this.st(killer)) { this.st(killer).kills++; this.dirty.add(killer); } }

  // ---- respawn --------------------------------------------------------------------------------------------------
  respawn(id) {
    const others = this.ids.filter((o) => o !== id && this.st(o).alive && !this.st(o).out).map((o) => { const g = this.f(o); return { room: g.room, x: g.x, y: g.y }; });
    const spawns = this.level.spawns;
    const k = pickRespawn(spawns, others);
    const s = spawns[k];
    const f = this.f(id);
    this.match.respawn(id, this.tick);
    f.reset();
    this.moveTo(id, s.room, s.x, s.y);
    const [x, y] = this.level.freeSpot(this.level.room(s.room), s.x, s.y);
    f.x = x; f.y = y;
    this.lock.set(id, true);
    this.dirty.add(id);
    this.emit({ k: 'respawn', id });
  }

  // ---- what the others tell us ---------------------------------------------------------------------------------
  // a body of another computer: position, look and the numbers
  setRemote(id, s) {
    const f = this.f(id);
    if (!f || this.isOwned(id)) return;
    f.room = s.room; f.x = s.x; f.y = s.y; f.facing = s.f; f.walking = Boolean(s.w); f.anim = s.an; f.punchT = s.pt; f.cur = s.cur; f.dead = Boolean(s.d); f.deadT = s.dt; f.tr = Boolean(s.tr); f.flashT = s.fl || 0;
  }
  applyStats(id, s) {
    if (this.isOwned(id)) return;
    const p = this.st(id);
    if (!p) return;
    const wasOut = p.out;
    p.hp = s.hp; p.armour = s.ar; p.lives = s.lv; p.alive = Boolean(s.al); p.out = Boolean(s.out); p.kills = s.k; p.deaths = s.dth; p.ammo = s.am; p.mines = s.mi; p.gren = s.gr || 0; p.rock = s.ro || 0; p.expl = s.ex || 0; p.weapons = s.w; if (s.oa !== undefined) p.outAt = s.oa;
    if (p.out && !wasOut && !this.match.outOrder.includes(id)) this.match.outOrder.push(id);
    this.match.checkOver(this.tick);
  }
  statsOf(id) { // the numbers of one of mine, small, for the others
    const p = this.st(id);
    return { hp: p.hp, ar: p.armour, lv: p.lives, al: p.alive ? 1 : 0, out: p.out ? 1 : 0, k: p.kills, dth: p.deaths, am: p.ammo, mi: p.mines, gr: p.gren, ro: p.rock, ex: p.expl, w: p.weapons, oa: p.outAt };
  }
  // one of the others left the game
  forfeit(id) { if (!this.isOwned(id)) { this.match.forfeit(id, this.tick); this.f(id).dead = true; } }

  // all bodies of this room (for drawing)
  bodiesIn(room) { return this.ids.map((id) => this.f(id)).filter((f) => f.room === room && !f.tr && !this.st(f.id).out); }
}
