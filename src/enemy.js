import { TILE, ENEMY_TYPES, HURT, RULES, GUN_TIP, BULLET_LIFT, DIRS, resolveType } from './config.js?v=mx5g0ii5';
import { DIR_VEC, dirFromVec } from './util.js?v=mx5g0ii5';
import { drawSprite } from './assets.js?v=mx5g0ii5';
import { spriteSet } from './snow.js?v=mx5g0ii5';
import { drawSpringPoncho } from './spring.js?v=mx5g0ii5';
import { offsetOf, ticksOf, cycleIndex } from './anims.js?v=mx5g0ii5';
import { drawTextCentered } from './font.js?v=mx5g0ii5';
import { scriptSeek } from './script.js?v=mx5g0ii5';
import { scriptFor } from './difficulty.js?v=mx5g0ii5';
import { stepShotgun, shotgunReset, shotgunPicture } from './shotgun.js?v=mx5g0ii5';

// States:
//   patrol       walking waypoints / standing guard, normal vision cone
//   react        just noticed you ("!"), brief freeze
//   chase        running at you; shoots when it has a clear line of sight in range
//   investigate  heard a gunshot, walking to where it came from
//   search       looking around at the last known position, wide vision cone
//   return       walking back to its post
const ALERT_STATES = new Set(['react', 'chase', 'search', 'investigate']);
const LOOK_ORDER = ['left', 'up', 'right', 'down'];

const tileOf = (x, y) => [Math.floor(x / TILE), Math.floor((y - 3) / TILE)];
const tileCenter = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 + 3 });

// Enemy position (x, y) is the FEET, like the player.
const LOOK_AROUND = { each: 40, total: 120 }; // left 40 ticks, right 40, left 40

// walk-frame grid taken from the room 6 footage: at the start of a script pass the walk cycle is this far in (frames flip 9 ticks in, first frame = walk 2)
const WALK_GRID_SHIFT = 23;
// a sound the room's owner makes (the guards run on his game): the co-op partner in / watching the room hears it too (World.sfxShared)
// a copy of a picture with every colour but the black outline set to one colour (the boss's hit flash); cached
const flashCache = new WeakMap();
function flashed(img, colour) {
  let m = flashCache.get(img); if (!m) flashCache.set(img, m = {});
  if (m[colour]) return m[colour];
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  const r = parseInt(colour.slice(1, 3), 16), g = parseInt(colour.slice(3, 5), 16), b = parseInt(colour.slice(5, 7), 16);
  for (let i = 0; i < a.length; i += 4) if (a[i + 3] && (a[i] > 24 || a[i + 1] > 24 || a[i + 2] > 24)) { a[i] = r; a[i + 1] = g; a[i + 2] = b; }
  x.putImageData(d, 0, 0);
  return (m[colour] = c);
}

const shared = (w, name) => (w.sfxShared ? w.sfxShared(name) : w.sfx(name));

export class Enemy {
  constructor(def) {
    def.type = def.type || 'guard';
    def.facing = def.facing || 'down';
    if (def.loop === undefined) def.loop = true;
    if (!Array.isArray(def.script)) def.script = [];
    this.def = def;
    this.applyRules();
    this.patrolPts = Array.isArray(def.patrol) && def.patrol.length ? def.patrol.map(([x, y]) => ({ x, y })) : null;
    this.reset();
  }

  // the guard type and script he really has on this difficulty (config.js DIFFICULTIES[x].guards, src/difficulty.js)
  applyRules() {
    this.type = resolveType(this.def.type);
    this.script = scriptFor(this.def);
  }

  // the rooms he does NOT spawn for when you come from them (the `skipfrom` script line): [38, 'i3', ...]
  get skipFrom() {
    return (this.script || []).filter((st) => st.op === 'skipfrom').flatMap((st) => st.rooms || []);
  }

  // a guard whose script has a bosstext step is a boss: no punch stun, no alert phase, never counts as a kill, stays dead
  get isBoss() {
    return Boolean(this.type.shotgun) || Array.isArray(this.def.script) && this.def.script.some((st) => st.op === 'bosstext');
  }

  reset() {
    if (this.bossDead) return; // a beaten boss stays beaten
    this.applyRules();
    const d = this.def;
    this.x = d.x;
    this.y = d.y;
    this.facing = d.facing || 'down';
    this.hp = this.type.punchesToKill ?? RULES.punchesToKill;
    this.bulletHp = this.type.bulletsToKill ?? 1;
    this.dead = false;
    this.hiding = false;
    this.deathT = 0;
    this.bulletKilled = false; // shot dead: stays dead until you've been through killRespawnRooms other rooms
    this.awayRooms = []; // the rooms entered since that kill (every room change counts, repeats too)
    if (this.type.shotgun) shotgunReset(this);
    this.state = this.type.dog ? 'dogsleep' : 'patrol'; // dogs always start asleep (graceT = their wake-up countdown)
    this.soundT = 0;
    this.ret = null; // a dog running home (see beginDogReturn)
    this.atk = null; // a chasing guard's / dog's pass through the player (see runAtPlayer)
    this.sleepT = 0; // ticks asleep (drives the sleep01 / sleep02 alternation)
    this.lookAround = 0; // ticks left of the "look left, right, left" before walking back to the post
    this.nx = null; // co-op: where the latest snapshot says I am (netSmooth glides there)
    this.meter = 0; // 0..detectTicks, fills while you're in view
    this.timer = 0;
    this.lookT = 0;
    this.path = [];
    this.pathKey = '';
    this.stuckT = 0;
    this.target = null;
    this.lastSeen = null;
    this.unseenT = 0;
    this.anim = WALK_GRID_SHIFT; // walk cycle phase on set-up: first frame walk 2, flips 9 ticks in (as in the room 5 and 6 footage)
    this.moving = false;
    this.running = false;
    this.paletteOverride = null; // temporary palette (setPalette); null = the guard's own
    this.hitAt = -1e9; // world tick of the last hit (drives the raised hit sprite)
    this.stunT = 0; // ticks left frozen after a punch
    this.noWakeIcon = false; // a dog punched while waking up loses its "!" (the others keep theirs)
    this.graceT = 0; // ticks left in this guard's own "dealing with them" grace
    this.afterStun = null; // what happens when the stun ends: 'alert' (was unaware) | 'chase' (was in grace)
    this.shotCd = 0;
    this.patrolIdx = 0;
    this.waitT = 0;
    this.scriptI = 0;
    this.introI = 0; // the shotgun boss: how many of his script's text windows are done
    this.scriptT = 0;
    this.scriptDone = false;
    this.textStarted = false; // a text window from the current step is up
    this.scriptDur = null; // ticks the current step lasts (picked when it starts; random steps differ each time)
    this.phaseSet = false;
    this.cycleN = {}; // `face cycle <name>`: how many turns of each list this guard has taken
    this.needShared = true; // the next shared roll / cycle start of this set-up joins (or starts) the room's shared state, see sharedState()
    this.clockSynced = false; // a `clock` line in the script: set to the game clock once per set-up (see doScript)
  }

  // a dog's boxes depend on how it is lying / running: asleep, running up / down (tall) or running left / right (wide); always centred on its position
  dogDims(kind) {
    const T = this.type;
    const asleep = this.state === 'dogsleep' || this.state === 'dogwake' || this.state === 'dogsettle';
    const horiz = this.facing === 'left' || this.facing === 'right';
    return asleep ? T[kind] : T[kind + (horiz ? 'Side' : 'Vert')] || T[kind];
  }

  // can he NOT stand at (nx, ny)? solid tiles and closed doors, and (for him only) open doors too
  blockedAt(world, nx, ny) {
    const col = world.room.collision;
    const nb = this.box(nx, ny);
    return col.blocked(...nb) || col.guardBlocked(nb, this.box());
  }

  box(x = this.x, y = this.y) {
    const { w, h, lift = 0 } = this.type.dog ? this.dogDims('hitbox') : this.type.hitbox; // lift: the box sits this many px above the feet
    return [x - w / 2, y - h - lift, x + w / 2, y - lift];
  }

  hurtBox() {
    if (this.type.shotgun) {
      const { w, h } = shotgunPicture(this) > 0 ? this.type.rollHurt : this.type.hurt;
      return [this.x - w / 2, this.y - h, this.x + w / 2, this.y];
    }
    if (this.type.roller) {
      const { w, h } = this.type.hurt;
      return [this.x - w / 2, this.y - h, this.x + w / 2, this.y];
    }
    if (this.type.dog) {
      const { w, h } = this.dogDims('hurt');
      return [this.x - w / 2, this.y - h, this.x + w / 2, this.y];
    }
    return [this.x - HURT.w / 2, this.y - HURT.h, this.x + HURT.w / 2, this.y];
  }

  // palette name: a temporary override, else the one chosen in the guard editor
  get palette() {
    return this.paletteOverride || (this.def.palette && this.def.palette !== 'default' ? this.def.palette : this.type.palette || 'default');
  }

  setPalette(name) {
    this.paletteOverride = name || null;
  }

  // asleep (the script's "sleep" command): frozen in his pose, no vision cone, notices nothing
  get sleeping() {
    if (this.dead || this.state !== 'patrol' || this.stunT > 0 || this.scriptDone) return false;
    const s = this.script[this.scriptI];
    return Boolean(s && s.op === 'sleep');
  }

  get alerted() {
    return ALERT_STATES.has(this.state);
  }

  visionProfile() {
    if (this.alerted) return this.type.alertVision;
    // a single guard can have a wider (or narrower) line of sight: "vision": { "beam": 8, "nearBeam": 15 } in his data/enemies/room_N.json entry (numbers merged over the type's own)
    const v = this.def && this.def.vision;
    if (v && typeof v === 'object') return (this._visKey === v && this._visType === this.type) ? this._vis : (this._visKey = v, this._visType = this.type, this._vis = { ...this.type.vision, ...v });
    return this.type.vision;
  }

  // ------------------------------------------------------------------ update
  update(world) {
    const px = this.x;
    const py = this.y;
    this.step(world);
    this.zT = this.sleeping ? (this.zT || 0) + 1 : 0; // ticks asleep: drives the z's (a plain `sleep` with no time is a step that never ends, whose own timer stands still)
    this.nvx = this.x - px; // (the speed he was just seen walking at: a puppet carries on at it)
    this.nvy = this.y - py;
  }

  step(world) {
    this.nx = null; // (this game simulates him: no snapshot gliding)
    this.nSince = (this.nSince || 0) + 1;
    if (this.dead) {
      if (this.hiding) { // hide: out of sight for the step's time, then he is back right where he was (the script carries on)
        this.moving = false;
        const s = this.script[this.scriptI];
        if (this.scriptDur == null && s) this.scriptDur = s.rand ? s.rand[0] + Math.floor(Math.random() * (s.rand[1] - s.rand[0] + 1)) : s.ticks;
        if (this.scriptDur !== -1 && ++this.scriptT >= Math.max(1, this.scriptDur)) {
          this.hiding = false;
          this.dead = false;
          this.advanceStep();
          this.doScript(world); // (back in sight already facing the way the next command says)
        }
        return;
      }
      this.deathT--;
      return;
    }
    const T = this.type;
    const p = world.targetFor(this); // nearest living player in this room (co-op aware)
    if (this.shotCd > 0) this.shotCd--;
    this.moving = false;
    this.running = false;

    // Stunned by a punch: frozen in place, can't move or shoot (the shot timer is
    // held full so the first shot after the stun still waits a full cooldown).
    if (this.stunT > 0) {
      this.stunT--;
      this.shotCd = RULES.enemyShotCooldown;
      if (this.stunT === 0) this.recover(world);
      return;
    }

    if (T.shotgun) { if (this.shotgunIntro(world)) return; stepShotgun(this, world); return; } // the boss: see shotgun.js

    if (T.roller) { // only its script (it never sees, never chases, nothing hurts it); the touch that kills is in main.js (rollerKills)
      const was = !this.scriptDone && this.script[this.scriptI] && this.script[this.scriptI].op === 'walk';
      this.doScript(world);
      const now = !this.scriptDone && this.script[this.scriptI] && this.script[this.scriptI].op === 'walk';
      if (was && !now && !world.viewOnly && T.wallTrack > 0) world.sfxTrack(T.wallTrack); // it reached the wall
      this.anim++;
      return;
    }

    if (T.dog) { // guard dogs have their own simple behaviour (see stepDog)
      this.stepDog(world, p);
      this.anim++;
      return;
    }

    // Once the alert chase has begun a guard always knows where you are: no vision cone, he
    // only needs a clear line (no walls) to see / shoot you.
    const vis =
      (world.alert.chasing || this.isBoss) && this.state === 'chase'
        ? { ...this.type.alertVision, halfAngleDeg: 180, closeSense: 0, range: Math.max(this.type.alertVision.range, T.attackRange) }
        : this.visionProfile();
    const hidden = world.playerHidden(p); // (on a black screen between rooms: nobody sees him)
    const sees = !this.sleeping && !p.dead && !hidden && world.canSee(this, p, vis);
    const dist = Math.hypot(p.x - this.x, p.y - this.y);

    if (sees) {
      this.unseenT = 0;
      this.lastSeen = { x: p.x, y: p.y };
      // closer = notices faster
      this.meter = RULES.detectTicks;
    } else {
      this.unseenT++;
      this.meter = 0;
    }
    const noticed = sees || (this.isBoss && !this.sleeping && !p.dead && !hidden && !world.cheat.blind); // (a boss knows you are there the moment you come in)
    // the moment you are in his sight he notices you (grace starts at once)

    switch (this.state) {
      case 'patrol':
        this.doPatrol(world);
        if (noticed) this.alert(world);
        break;
      case 'react':
        // "dealing with them": this guard's own grace timer; when it runs out everyone chases
        if (this.lastSeen) this.faceToward(this.lastSeen.x, this.lastSeen.y);
        if (--this.graceT <= 0) world.beginChase();
        break;
      case 'chase':
        this.doChase(world, sees, dist);
        break;
      case 'investigate':
        if (noticed) this.alert(world);
        else if (this.walkTo(world, this.target.x, this.target.y, T.walkSpeed)) this.startSearch(T.searchTicks / 2);
        break;
      case 'search':
        this.doSearch();
        if (noticed) this.alert(world);
        break;
      case 'return':
        if (noticed) this.alert(world);
        else if (this.lookAround > 0) { // standing still, looking for the player who left
          const t = LOOK_AROUND.total - this.lookAround--;
          this.facing = Math.floor(t / LOOK_AROUND.each) % 2 === 0 ? 'left' : 'right';
        } else if (this.walkTo(world, this.def.x, this.def.y, T.walkSpeed)) {
          this.state = 'patrol';
          this.facing = this.def.facing || 'down';
          this.patrolIdx = 0;
          this.scriptI = 0;
          this.scriptT = 0;
          this.scriptDone = false;
          this.scriptDur = null;
          this.cycleN = {};
        }
        break;
    }
    this.anim++; // free-running: the walk cycle keeps counting while standing, so a new walk starts mid-cycle
  }

  // Guard dogs: asleep until the player comes within wakeRadius of any dog in the room; then every dog of the room wakes together
  // (sleep02 + "!" for wakeTicks) and chases the player. No alert phase, no alert count, no music change.
  stepDog(world, p) {
    const T = this.type;
    if (this.state === 'dogsleep' || this.state === 'dogsettle' || this.state === 'dogreturn') {
      if (this.state === 'dogsleep') this.sleepT++;
      // the player comes within the wake circle of a dog that is asleep, settling or still running home: the whole pack is up.
      // (never through binoculars, and never because of a player who is in another room, see viewOnly)
      const seen = !p.dead && !world.bino && !world.preview && !world.playerHidden(p) && !world.cheat.blind && !(world.viewOnly && p === world.player);
      if (seen && Math.hypot(p.x - this.x, p.y - this.y) <= T.wakeRadius) {
        let slept = false;
        for (const d of world.room.enemies) {
          if (!d.type.dog || d.dead) continue;
          if (d.state === 'dogsleep' || d.state === 'dogsettle') { d.state = 'dogwake'; d.graceT = d.type.wakeTicks; d.noWakeIcon = false; slept = true; }
          else if (d.state === 'dogreturn') { d.state = 'dogchase'; d.ret = null; d.atk = null; d.path = []; d.pathKey = ''; }
        }
        if (slept) shared(world, 'dogSense'); // once for the whole pack (first 1.167 s of track 5, SFX_LIMITS): the sound effect voice, the music goes on
      } else if (this.state === 'dogsettle') {
        if (--this.graceT <= 0) { this.state = 'dogsleep'; this.sleepT = 0; this.facing = this.def.facing || 'down'; this.graceT = 0; }
      } else if (this.state === 'dogreturn') this.dogReturn(world);
    } else if (this.state === 'dogwake') {
      if (--this.graceT <= 0) {
        this.graceT = 0;
        this.state = 'dogchase';
        this.soundT = Math.max(0, Math.round(1.167 * 60) - T.wakeTicks); // the first bark waits until the 'sense' sound has played out
        this.barked = false;
      }
    } else if (this.state === 'dogchase') {
      if (!p.dead && !(world.viewOnly && p === world.player)) { this.moving = true; this.runAtPlayer(world, p, T.runSpeed ?? RULES.enemyRunSpeed); }
      // One bark sound for the whole pack (the lead dog decides): once when the chase starts, then only while some chasing dog is within
      // barkRadius of the player, at most once per barkEvery ticks (the footage, Untitled_447, barks every ~12-24 ticks once a dog is on you;
      // ours is deliberately calmer).
      const dogs = world.room.enemies.filter((d) => d.type.dog && !d.dead && d.state === 'dogchase');
      if (dogs[0] === this) {
        const near = !p.dead && dogs.some((d) => Math.hypot(p.x - d.x, p.y - d.y) <= T.barkRadius);
        if (this.soundT <= 0 && (near || !this.barked)) {
          shared(world, 'dogChase');
          this.barked = true;
          this.soundT = T.barkEvery;
        }
        this.soundT--;
      }
    }
  }

  // Binoculars: the room is only being watched (nobody inside) and the dogs were up: they run back to where they slept (at their chase
  // speed), lie on sleep02 for 60 ticks, then sleep again. A spot inside solid tiles (room 3's jeeps) is reached by finding a path to the
  // nearest free floor first and only then clipping the last bit straight in.
  beginDogReturn() {
    this.state = 'dogreturn';
    this.ret = null;
    this.atk = null;
    this.ret = null;
    this.path = [];
    this.pathKey = '';
    this.graceT = 0;
  }

  dogHome(world) {
    const col = world.room.collision;
    const hx = this.def.x;
    const hy = this.def.y;
    const [htx, hty] = tileOf(hx, hy);
    if (!col.isSolid(htx, hty) && !col.blocked(...this.box(hx, hy))) return { x: hx, y: hy, clip: false, clipping: false };
    const cand = [];
    for (let ty = hty - 4; ty <= hty + 4; ty++) {
      for (let tx = htx - 4; tx <= htx + 4; tx++) {
        if (tx < 0 || ty < 0 || tx >= col.cols || ty >= col.rows || col.isSolid(tx, ty)) continue;
        const c = tileCenter(tx, ty);
        cand.push({ x: c.x, y: c.y, d: Math.hypot(c.x - hx, c.y - hy) });
      }
    }
    cand.sort((a, b) => a.d - b.d);
    for (const c of cand) if (this.findPath(world, c.x, c.y).length) return { x: c.x, y: c.y, clip: true, clipping: false };
    return { x: hx, y: hy, clip: true, clipping: true }; // nowhere to path to at all: clip straight home
  }

  dogReturn(world) {
    const speed = this.type.runSpeed ?? RULES.enemyRunSpeed;
    const hx = this.def.x;
    const hy = this.def.y;
    if (!this.ret) this.ret = this.dogHome(world);
    const r = this.ret;
    this.moving = true;
    if (!r.clipping) {
      if (this.walkTo(world, r.x, r.y, speed)) {
        if (r.clip || Math.hypot(hx - this.x, hy - this.y) > 2) r.clipping = true; // arrived at the free floor next to it (or the path failed): the last bit goes straight in
      }
    }
    if (r.clipping) {
      const dx = hx - this.x;
      const dy = hy - this.y;
      if (Math.abs(dx) > 0.01) {
        const st = Math.sign(dx) * Math.min(speed, Math.abs(dx));
        this.x += st;
        this.facing = st > 0 ? 'right' : 'left';
      } else if (Math.abs(dy) > 0.01) {
        const st = Math.sign(dy) * Math.min(speed, Math.abs(dy));
        this.y += st;
        this.facing = st > 0 ? 'down' : 'up';
      }
    }
    if (Math.hypot(hx - this.x, hy - this.y) <= 0.01 || (!r.clipping && Math.hypot(hx - this.x, hy - this.y) <= 0.5)) {
      this.x = hx;
      this.y = hy;
      this.moving = false;
      this.ret = null;
      this.path = [];
      this.state = 'dogsettle';
      this.graceT = 60; // sleep02 for 60 ticks
    }
  }

  // The chase of guards (alert phase) and dogs: they never stop on the player. They run at him (normal pathing); once they touch him they
  // keep running straight on through him (the way they were heading, or sideways when they came from above / below, towards the side with
  // the most free floor) until a wall stops them or `pass` px are run, then they path back for the next go. From the footage
  // (Untitled_440 / 444 / 445). How well they get back is the difficulty's RULES.chase:
  //   pass  px they run on past the player (easy: until a wall stops them)
  //   loop  the chance (0..1), per pass, of the footage's loop: they step sideways (up to `side` px, or a wall), run back along that row
  //         to the player's line and only then go at him; otherwise straight back at him
  runAtPlayer(world, p, speed) {
    const C = RULES.chase;
    const a = this.atk;
    if (a && (a.phase === 'pass' || a.phase === 'side')) {
      this.moving = true;
      this.facing = a.dir;
      const [vx, vy] = DIR_VEC[a.dir];
      const nx = this.x + vx * speed;
      const ny = this.y + vy * speed;
      if (a.left <= 0 || this.blockedAt(world, nx, ny)) this.endPass(world, p);
      else { this.x = nx; this.y = ny; a.left -= speed; }
      return;
    }
    if (a && a.phase === 'back') { // along the row to the player's line, then at him
      const horiz = a.axis === 'x';
      const off = horiz ? p.x - this.x : p.y - this.y;
      if (Math.abs(off) < 2 || --a.t <= 0) { this.atk = null; this.path = []; this.pathKey = ''; return; }
      this.moving = true;
      const d = horiz ? (off > 0 ? 'right' : 'left') : off > 0 ? 'down' : 'up';
      this.facing = d;
      const [vx, vy] = DIR_VEC[d];
      const step = Math.min(speed, Math.abs(off));
      const nx = this.x + vx * step;
      const ny = this.y + vy * step;
      if (this.blockedAt(world, nx, ny)) { this.atk = null; this.path = []; this.pathKey = ''; return; }
      this.x = nx;
      this.y = ny;
      return;
    }
    const gone = this.walkTo(world, p.x, p.y, speed);
    const onHim = Math.abs(p.x - this.x) <= 4 && Math.abs(p.y - this.y) <= 4; // right on top of him (lined up on both axes), not just brushing past: else he would run along beside you without ever lining up
    if (!gone && !onHim) return;
    // run on through him
    let dir = this.facing;
    if (dir === 'up' || dir === 'down') dir = this.moreRoom(world, ['right', 'left']); // came from above / below: carry on sideways, to the side with more room
    this.atk = { phase: 'pass', dir, left: C.pass };
    this.path = [];
    this.pathKey = '';
  }

  // of the given directions, the one with the longest free run from here (the first one on a tie)
  moreRoom(world, dirs) {
    let best = dirs[0];
    let bestN = -1;
    for (const d of dirs) {
      const [vx, vy] = DIR_VEC[d];
      let n = 0;
      while (n < 160 && !world.room.collision.blocked(...this.box(this.x + vx * (n + 4), this.y + vy * (n + 4)))) n += 4;
      if (n > bestN) { best = d; bestN = n; }
    }
    return best;
  }

  endPass(world, p) {
    const C = RULES.chase;
    const a = this.atk;
    this.atk = null;
    this.path = [];
    this.pathKey = '';
    if (a.phase === 'side') { // after the sideways step the next thing is the row back
      this.atk = { phase: 'back', axis: a.dir === 'left' || a.dir === 'right' ? 'y' : 'x', t: 400 };
      return;
    }
    if (!(Math.random() < C.loop)) return; // straight back at him (C.loop = the chance, per pass, of the loop instead)
    const horiz = a.dir === 'left' || a.dir === 'right';
    const side = this.moreRoom(world, horiz ? ['up', 'down'] : ['left', 'right']);
    this.atk = { phase: 'side', dir: side, left: C.side };
    this.atk.axis = horiz ? 'x' : 'y';
  }

  // Noticed the player. The first guard to notice starts the room's alert phase (a grace
  // period, then every guard chases); once the grace is over, noticing means chasing.
  alert(world) {
    if (this.type.dog || this.type.roller || this.type.shotgun) return; // dogs never raise the alarm (and neither does a roller)
    this.meter = RULES.detectTicks;
    this.path = [];
    this.afterStun = null;
    if (this.isBoss) { // bosses just go for you: no grace period, no alert phase, not counted as an alert
      this.state = 'chase';
      const tg = world.targetFor(this);
      this.lastSeen = { x: tg.x, y: tg.y };
      return;
    }
    if (!world.alert.active) world.startAlert();
    if (world.alert.chasing) {
      this.state = 'chase';
      const tg = world.targetFor(this);
      this.lastSeen = { x: tg.x, y: tg.y };
    } else {
      this.state = 'react';
      this.graceT = RULES.alertGraceTicks; // every guard has his own timer
      if (this.graceT <= 0) world.beginChase();
    }
  }

  // AUTO-ALERT: sees you without a vision cone (once, when you come in)
  autoNotice(world) {
    if (this.dead || this.type.dog || this.type.roller || this.isBoss || this.sleeping || this.hiding || this.stunT > 0 || this.state === 'react' || this.state === 'chase') return;
    const p = world.player;
    this.lastSeen = { x: p.x, y: p.y };
    this.unseenT = 0;
    this.alert(world);
  }

  // The punch stun just ended.
  recover(world) {
    const next = this.afterStun;
    this.afterStun = null;
    if (next === 'alert') this.alert(world); // was unaware: only now does he notice you
    else if (next === 'chase') world.beginChase(); // was in grace: alerts at once
  }

  startSearch(ticks) {
    this.atk = null;
    this.state = 'search';
    this.timer = ticks;
    this.lookT = 30;
    this.path = [];
  }

  // The room's shared dice rolls / cycle starts (`chance ... shared`, `face cycle`). Every set-up of the guards (entering the room, editors)
  // must get fresh ones: the first guard to need them after being reset starts a new set (when it was already in the old one), the other
  // guards of that set-up then join it.
  sharedState(world) {
    let sh = world.room.shared;
    if (this.needShared) {
      this.needShared = false;
      if (!sh || sh.members.has(this)) sh = world.room.shared = { rolls: {}, starts: {}, members: new Set() };
      sh.members.add(this);
    }
    return sh || (world.room.shared = { rolls: {}, starts: {}, members: new Set([this]) });
  }

  // Runs the guard's script (see src/script.js): face / animate / walk / wait.
  doScript(world, depth = 0) {
    const steps = this.script;
    if (this.scriptDone) return;
    const s = steps[this.scriptI];
    // clock: once per set-up, jump to the place of the loop the game clock says (all guards with this line agree); it takes no time
    if (s.op === 'clock') {
      if (!this.clockSynced) {
        this.clockSynced = true;
        const at = scriptSeek(steps, world.tickN);
        if (at) { this.scriptI = at.i; this.scriptT = at.t; this.scriptDur = null; this.anim = at.pos + WALK_GRID_SHIFT; }
        else this.advanceStep();
      } else { this.anim = WALK_GRID_SHIFT; this.advanceStep(); } // (start of a new pass: the footage's walk grid restarts)
      if (depth < steps.length && !this.scriptDone) this.doScript(world, depth + 1);
      return;
    }
    // hide: he is gone from the room (not drawn, not seen, cannot be hit) for the time, then reappears where he stands
    if (s.op === 'hide') {
      this.dead = true;
      this.deathT = 0;
      this.hiding = true;
      this.moving = false;
      this.scriptT = 0;
      this.scriptDur = null;
      return;
    }
    // despawn: he vanishes, exactly as if knocked out (back in a normal room he is there again; through a T / I / E room he stays gone)
    if (s.op === 'despawn') {
      this.dead = true;
      this.deathT = 0;
      this.moving = false;
      this.scriptDone = true;
      return;
    }
    // loopstart / walkphase / cycle list: markers that take no time
    if (s.op === 'loopstart' || s.op === 'walkphase' || s.op === 'cycledef' || s.op === 'skipfrom') {
      if (s.op === 'walkphase' && !this.phaseSet) { this.phaseSet = true; this.anim = s.value; }
      this.advanceStep();
      if (depth < steps.length * 2 && !this.scriptDone) this.doScript(world, depth + 1);
      return;
    }
    // chance: roll the dice; on a miss the next <count> commands are skipped (no time passes)
    if (s.op === 'chance') {
      let hit;
      if (s.shared) { // one roll for the whole room (the first guard to get here makes it, the others take the same result)
        const sh = this.sharedState(world);
        hit = sh.rolls[s.shared] ??= Math.random() * 100 < s.percent;
      } else hit = Math.random() * 100 < s.percent;
      this.advanceStep();
      if (!hit) for (let k = 0; k < s.count && !this.scriptDone; k++) this.advanceStep();
      if (depth < steps.length * 2 && !this.scriptDone) this.doScript(world, depth + 1);
      return;
    }
    // otherwise: the next <count> commands run only when the shared roll of that name missed
    if (s.op === 'otherwise') {
      const hit = Boolean(this.sharedState(world).rolls[s.name]);
      this.advanceStep();
      if (hit) for (let k = 0; k < s.count && !this.scriptDone; k++) this.advanceStep();
      if (depth < steps.length * 2 && !this.scriptDone) this.doScript(world, depth + 1);
      return;
    }
    // text / bosstext: the world freezes behind the text window; textFinished() carries on afterwards
    if (s.op === 'text' || s.op === 'bosstext') {
      if (world.viewOnly) { // seen only through binoculars: with nobody in his room the text is skipped (nobody to read it); if the partner is there he waits for his window
        if (world.net && world.net.online && world.remotes && [...world.remotes.values()].some((rm) => rm.room === world.room.id && !world.soloRoom(rm.room))) return; // (the partner is in there: wait)
        this.advanceStep();
        if (depth < steps.length && !this.scriptDone) this.doScript(world, depth + 1);
        return;
      }
      if (this.textStarted) return; // (the window is still up; shouldn't happen while the world is frozen)
      if (s.op === 'bosstext' && world.bossTextSeen(this)) { // already met this boss: skip it
        this.advanceStep();
        if (depth < steps.length && !this.scriptDone) this.doScript(world, depth + 1);
        return;
      }
      if (world.textBox) return; // another window is up: wait for it
      this.textStarted = true;
      if (s.op === 'bosstext') world.markBossText(this);
      world.startText(this, s);
      return;
    }
    if (this.scriptDur == null) {
      const r = s.rand;
      this.scriptDur = r ? r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1)) : s.ticks;
      this.scriptFace = s.dir === 'any' ? DIRS[Math.floor(Math.random() * DIRS.length)] : s.dir; // randomdir: picked when the step starts
      if (s.dir === 'room') this.scriptFace = (this.sharedState(world).roomDir ??= DIRS[Math.floor(Math.random() * DIRS.length)]); // roomdir: one pick per room visit, shared by all guards and steps
      if (s.dir === 'cycle') { // next direction of the named list; the start of the list is picked once per room visit for every guard
        const def = steps.find((st) => st.op === 'cycledef' && st.name === s.cycle);
        if (def) {
          const sh = this.sharedState(world);
          const start = (sh.starts[s.cycle] ??= Math.floor(Math.random() * def.dirs.length));
          const n = (this.cycleN[s.cycle] = (this.cycleN[s.cycle] || 0) + 1) - 1;
          this.scriptFace = def.dirs[(start + n) % def.dirs.length];
        } else this.scriptFace = this.facing;
      }
    }
    if (s.dir) this.facing = this.scriptFace || (s.dir === 'any' || s.dir === 'cycle' || s.dir === 'room' ? this.facing : s.dir); // (sleep keeps whatever pose he is in; a random / cycle direction this copy never picked, e.g. after a co-op hand-over, keeps the current one)
    if (s.op === 'animate') {
      this.moving = true; // walking animation, standing still
    } else if (s.op === 'walk') {
      this.moving = true;
      const [vx, vy] = DIR_VEC[s.dir];
      const nx = this.x + vx * s.speed;
      const ny = this.y + vy * s.speed;
      if (this.type.roller || !this.blockedAt(world, nx, ny)) { // (a roller rolls through everything)
        this.x = nx;
        this.y = ny;
      }
    }
    if (this.scriptDur === -1) return; // -1: stay on this command forever
    if (++this.scriptT >= Math.max(1, this.scriptDur)) this.advanceStep();
  }

  // on to the next command (the loop wraps, or stops at the end when "repeat" is off)
  advanceStep() {
    const steps = this.script;
    this.scriptT = 0;
    this.scriptDur = null;
    if (++this.scriptI >= steps.length) {
      if (this.def.loop) {
        const ls = steps.findIndex((st) => st.op === 'loopstart'); // the loop goes back to the line after `loopstart`, not the top
        this.scriptI = ls >= 0 ? ls + 1 : 0;
        if (this.scriptI >= steps.length) this.scriptI = 0;
      }
      else {
        this.scriptI = steps.length - 1;
        this.scriptDone = true;
      }
    }
  }

  // the text window this guard asked for has been dismissed
  // the shotgun boss only uses the text / bosstext lines of his script: the fight waits behind them (bosstext only the first time)
  shotgunIntro(world) {
    const list = (this.script || []).filter((st) => st.op === 'text' || st.op === 'bosstext');
    const p = world.targetFor(this);
    if (!p || p.dead) return false;
    while (this.introI < list.length) {
      if (this.textStarted) return true;
      const st = list[this.introI];
      if (world.viewOnly || (st.op === 'bosstext' && world.bossTextSeen(this))) { this.introI++; continue; }
      if (world.textBox) return true;
      this.textStarted = true;
      if (st.op === 'bosstext') world.markBossText(this);
      world.startText(this, st);
      return true;
    }
    return false;
  }

  textFinished(world) {
    this.textStarted = false;
    if (this.type.shotgun) { this.introI++; return; }
    this.advanceStep();
    const s = this.script[this.scriptI];
    // another window straight after: show it at once so the screen doesn't blink
    if (!this.scriptDone && s && (s.op === 'text' || s.op === 'bosstext')) this.doScript(world);
  }

  doPatrol(world) {
    const T = this.type;
    if (this.script.length) return this.doScript(world);
    if (!this.patrolPts) return;
    if (this.waitT > 0) {
      this.waitT--;
      return;
    }
    const pt = this.patrolPts[this.patrolIdx];
    if (this.walkTo(world, pt.x, pt.y, T.walkSpeed)) {
      this.patrolIdx = (this.patrolIdx + 1) % this.patrolPts.length;
      this.waitT = this.def.wait ?? 60;
    }
  }

  doChase(world, sees, dist) {
    const T = this.type;
    const p = world.targetFor(this);
    if (sees && dist <= T.attackRange) {
      // Guards fire along the 8 compass directions only: they shoot whenever the shot would
      // pass through you.
      const aim = this.aim(p);
      // He never stops for it: he keeps running at you (to touch you) while he shoots.
      if (aim.aligned && this.shotCd === 0) this.fire(world, aim);
    }
    // During an alert phase guards always know where you are and never give up.
    if (world.alert.active) {
      if (!this.isBoss) this.runAtPlayer(world, p, RULES.enemyRunSpeed);
      else this.walkTo(world, p.x, p.y, RULES.enemyRunSpeed);
      return;
    }
    const ls = this.lastSeen || { x: p.x, y: p.y };
    const arrived = this.walkTo(world, ls.x, ls.y, RULES.enemyRunSpeed);
    if ((arrived && !sees) || this.unseenT > T.loseTicks) this.startSearch(T.searchTicks);
  }

  doSearch() {
    if (--this.lookT <= 0) {
      this.lookT = 45;
      this.facing = LOOK_ORDER[(LOOK_ORDER.indexOf(this.facing) + 1) % 4];
    }
    if (--this.timer <= 0) this.beginReturn();
  }

  // lost the player: first look around (left, right, left, 40 ticks each, standing), then walk back to the post
  beginReturn() {
    this.state = 'return';
    this.path = [];
    this.lookAround = LOOK_AROUND.total;
  }

  // co-op puppet / binocular view. Snapshots arrive every few ticks; between them the guard keeps going at the speed he was
  // seen walking (so he is drawn where he really is now, not a few ticks behind), and every tick a sixth of the small error
  // to the newest snapshot is corrected: a walking guard never stops, slides back or jumps when the next update arrives.
  netSmooth() {
    this.nSince = (this.nSince || 0) + 1; // (ticks since the last snapshot came in)
    if (this.nx == null || this.dead) return;
    const vx = this.nvx || 0;
    const vy = this.nvy || 0;
    const age = Math.min(this.nSince, 12);
    const tx = this.nx + vx * age;
    const ty = this.ny + vy * age;
    this.x += vx + (tx - (this.x + vx)) / 6;
    this.y += vy + (ty - (this.y + vy)) / 6;
    this.anim++; // free-running: the walk cycle keeps counting while standing, so a new walk starts mid-cycle
  }

  // Aim at the player's body from the gun tip, snapped to the nearest of 8 directions.
  aim(p) {
    const cx = p.x;
    const cy = p.y - HURT.h / 2;
    const dx0 = cx - this.x;
    const dy0 = cy - (this.y - 14);
    const facing = Math.abs(dx0) >= Math.abs(dy0) ? (dx0 > 0 ? 'right' : 'left') : dy0 > 0 ? 'down' : 'up';
    const [tx, ty] = GUN_TIP.guard[facing];
    const x = this.x - 8 + tx + 0.5;
    const y = this.y - 32 + ty + 0.5 + BULLET_LIFT; // simulated height (drawn BULLET_LIFT higher)
    const dx = cx - x;
    const dy = cy - y;
    const k = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
    // unit steps of the 8 directions (right, down-right, down, ... up-right)
    const [vx, vy] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]][k];
    // lined up = the shot's path passes through the player's damage box
    const [l, t, r, b] = p.hurtBox();
    let aligned = false;
    for (let s = 0; s <= this.type.attackRange + 8 && !aligned; s += 1) {
      // (one step per pixel along the shot's axis)
      const px = x + vx * s;
      const py = y + vy * s;
      aligned = px > l + 1 && px < r - 1 && py > t + 1 && py < b - 1;
    }
    return { x, y, vx, vy, facing, aligned };
  }

  fire(world, aim) {
    const T = this.type;
    this.shotCd = RULES.enemyShotCooldown;
    // straight shots move bulletSpeed (2) px per tick; diagonals move 1 px on both axes
    const diag = aim.vx !== 0 && aim.vy !== 0;
    const sp = diag ? T.bulletSpeed / 2 : T.bulletSpeed;
    shared(world, 'guardShoot');
    world.bullets.push({
      x: aim.x,
      y: aim.y,
      vx: aim.vx * sp,
      vy: aim.vy * sp,
      owner: 'enemy',
      damage: RULES.enemyBulletDamage,
      life: 140,
    });
  }

  // Called by the world when a gunshot is heard.
  hear(x, y) {
    if (this.dead || this.type.dog || this.type.roller || this.type.shotgun) return;
    if (this.state === 'patrol' || this.state === 'return' || this.state === 'search' || this.state === 'investigate') {
      this.state = 'investigate';
      this.target = { x, y };
      this.path = [];
      this.pathKey = '';
    }
  }

  // kind: 'punch' (also stuns the guard) or 'bullet'
  takeDamage(world, dmg, kind = 'bullet') {
    if (this.dead) return;
    const unaware = this.state !== 'react' && this.state !== 'chase';
    if (this.type.shotgun && kind === 'punch') return; // (punches do nothing at all to the shotgun boss: no damage, no flash, no sound)
    this.hitAt = world.tickN;
    if (this.type.dog && this.state === 'dogwake') this.noWakeIcon = true; // punched or shot during the 60 tick wake-up: its "!" disappears, nothing else changes
    if (kind === 'bullet') {
      if (this.type.gunDamage && (dmg || 1) <= 1) dmg = this.type.gunDamage; // your gun does 2 to the shotgun boss; bigger numbers (blasts) are kept
      this.bulletHp -= dmg || 1; // (a type with bulletsToKill 2 survives the first one)
      if (this.bulletHp <= 0) this.hp = 0;
      else if (!this.isBoss) { shared(world, 'guardHit'); if (this.state !== 'chase' && this.state !== 'react') this.alert(world); return; }
      else { shared(world, this.type.shotgun ? 'bossHit' : 'guardHit'); return; }
    } else this.hp -= unaware ? dmg * RULES.unawareMultiplier : dmg;
    if (this.hp <= 0) {
      this.dead = true;
      this.deathT = 0; // gone at once
      shared(world, this.type.shotgun ? 'bossDie' : 'guardDie');
      if (this.isBoss) { // a boss stays dead, and does not count as a kill however he fell
        this.bossDead = true;
        world.markBossDead(this);
        return;
      }
      if (kind === 'bullet') {
        world.kills++;
        this.bulletKilled = true;
        this.awayRooms = [];
      }
      return;
    }
    if (this.isBoss) { // bosses cannot be stunned by punches
      shared(world, 'guardHit');
      return;
    }
    // A punch only stuns. An unaware guard raises the alarm once he recovers; one who was
    // already in his grace period alerts the moment he recovers; a chasing guard keeps chasing.
    this.stunT = RULES.stunTicks;
    shared(world, 'guardHit');
    const p = world.targetFor(this);
    this.lastSeen = { x: p.x, y: p.y };
    if (this.state === 'react') this.afterStun = 'chase';
    else if (this.state !== 'chase') this.afterStun = 'alert';
  }

  faceToward(x, y) {
    this.facing = dirFromVec(x - this.x, y - this.y);
  }

  // ---------------------------------------------------------------- movement
  // Walks toward (tx, ty) along a tile path. Returns true when it has arrived
  // (or when the spot can't be reached, so callers never get stuck waiting).
  walkTo(world, tx, ty, speed) {
    if (Math.hypot(tx - this.x, ty - this.y) <= Math.max(speed, 0.75)) {
      this.path = [];
      return true;
    }
    if (this.stuckT > 60) {
      this.stuckT = 0;
      this.path = [];
      return true;
    }
    // Re-plan only when the target moves to another tile (a moving target would otherwise make
    // the guard re-plan every tick); in between, just keep the last waypoint on the exact target.
    const [gtx, gty] = tileOf(tx, ty);
    const key = `${gtx},${gty}`;
    if (this.pathKey !== key || this.path.length === 0 || this.stuckT > 15) {
      this.pathKey = key;
      this.path = this.findPath(world, tx, ty);
      if (!this.path.length) return true; // unreachable
    } else {
      this.path[this.path.length - 1] = { x: tx, y: ty };
    }
    this.follow(world, speed);
    return false;
  }

  // 4-way BFS over the room's tile grid. Waypoints are tile centres, then the exact target.
  findPath(world, tx, ty) {
    const col = world.room.collision;
    const [sx, sy] = tileOf(this.x, this.y);
    const [gx, gy] = tileOf(tx, ty);
    if (col.isSolid(gx, gy)) return [];
    if (sx === gx && sy === gy) return [{ x: tx, y: ty }];

    const cols = col.cols;
    const prev = new Int32Array(cols * col.rows).fill(-2);
    const start = sy * cols + sx;
    const goal = gy * cols + gx;
    prev[start] = -1;
    const queue = [start];
    for (let qi = 0; qi < queue.length && prev[goal] === -2; qi++) {
      const cur = queue[qi];
      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ox;
        const ny = cy + oy;
        if (col.isSolid(nx, ny)) continue;
        const ni = ny * cols + nx;
        if (prev[ni] !== -2) continue;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    if (prev[goal] === -2) return [];

    const tiles = [];
    for (let i = goal; i !== -1; i = prev[i]) tiles.push(i);
    tiles.reverse(); // start ... goal
    const pts = tiles.map((i) => tileCenter(i % cols, Math.floor(i / cols)));
    pts[pts.length - 1] = { x: tx, y: ty };
    // Don't back up to the middle of the tile he is standing in when he can already head
    // straight for the next one (box fits within the tile's width).
    if (pts.length > 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const off = dx !== 0 ? Math.abs(this.y - pts[0].y) : Math.abs(this.x - pts[0].x);
      if (off <= 3) pts.shift();
    }
    return pts;
  }

  // Moves along ONE axis per tick (no diagonals): the shorter offset is lined up
  // first, then the longer leg. If that axis is blocked, it tries the other one.
  follow(world, speed) {
    const col = world.room.collision;
    this.running = speed > this.type.walkSpeed;
    const wp = this.path[0];
    const dx = wp.x - this.x;
    const dy = wp.y - this.y;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax <= 0.01 && ay <= 0.01) {
      this.path.shift();
      this.stuckT = 0;
      return;
    }
    let order;
    if (ax <= 0.01) order = ['y'];
    else if (ay <= 0.01) order = ['x'];
    else order = ax < ay ? ['x', 'y'] : ['y', 'x'];

    const inside = this.type.dog && col.blocked(...this.box()); // a dog that starts inside solid tiles (room 3: under the jeeps) may walk out through them
    for (const axis of order) {
      const d = axis === 'x' ? dx : dy;
      const step = Math.sign(d) * Math.min(speed, Math.abs(d));
      const nx = axis === 'x' ? this.x + step : this.x;
      const ny = axis === 'y' ? this.y + step : this.y;
      if (!inside && this.blockedAt(world, nx, ny)) continue;
      this.x = nx;
      this.y = ny;
      this.moving = true;
      this.stuckT = 0;
      this.facing = axis === 'x' ? (step > 0 ? 'right' : 'left') : step > 0 ? 'down' : 'up';
      if (Math.abs(wp.x - this.x) <= 0.01 && Math.abs(wp.y - this.y) <= 0.01) this.path.shift();
      return;
    }
    if (this.path.length > 1 && ax + ay <= 4) { this.path.shift(); return; } // blocked a few px short of a corner (a wide, side-on dog in a one-tile lane): cut it and carry on with the next leg
    this.stuckT++;
  }

  // -------------------------------------------------------------------- draw
  draw(ctx, world) {
    if (this.dead) return;
    if (this.type.dog) return this.drawDog(ctx, world);
    if (this.type.roller) return this.drawRoller(ctx, world);
    if (this.type.shotgun) return this.drawShotgun(ctx, world);
    // always armed; standing frame when still, two walk frames otherwise.
    // Getting hit shows the standing frame raised by hitLiftPx (position unchanged).
    const rate = this.running ? this.type.runAnimTicks : this.type.walkAnimTicks;
    const hit = world.tickN - this.hitAt < RULES.hitLiftTicks;
    let frame = 'stand';
    const base = `${this.type.sprite}/armed/${this.facing}`;
    if (this.moving && !hit) frame = cycleIndex(this.anim, ticksOf(`${base}/${this.running ? 'run' : 'walk'}`, [rate, rate])) === 0 ? 'walk1' : 'walk2';
    const spr = world.sprites[spriteSet(world, this)].armed[this.facing][frame];
    const lift = hit ? RULES.hitLiftPx : 0;
    const [ox, oy] = offsetOf(`${base}/${frame}`);
    if (this.dead) ctx.globalAlpha = 0.55;
    drawSprite(ctx, spr, this.x + ox, this.y - lift + oy, this.palette);
    if (world.mapSkin === 'spring') drawSpringPoncho(ctx, world, this, Math.round(this.x + ox - spr.width / 2), Math.round(this.y - lift + oy - spr.height), this.facing, { stand: 1, walk1: 2, walk2: 3 }[frame]); // SPRING: the rain poncho blown by the wind, the rifle and hands over it
    ctx.globalAlpha = 1;
    if (this.dead) return;
    // asleep: z's float up beside him: medium, large, medium, small, 9 ticks each, round and round (36 ticks), from the moment he falls asleep
    const zz = world.sprites.ui && world.sprites.ui.zzz;
    if (zz && this.sleeping && !hit) {
      const z = [zz.medium, zz.large, zz.medium, zz.small][Math.floor((this.zT || 0) / 9) % 4];
      ctx.drawImage(z.img, Math.round(this.x + z.dx), Math.round(this.y + z.dy));
    }

    const top = Math.round(this.y - spr.height);
    const icon = world.sprites.ui && world.sprites.ui.alert;
    if (this.state === 'react' && this.graceT > 0 && this.stunT <= 0 && icon) {
      // "dealing with them" marker: 4 px to the right of the sprite's right edge
      const [ax, ay] = offsetOf('prop/alert');
      ctx.drawImage(icon, Math.round(this.x + spr.width / 2 + 4) + ax, Math.round(this.y - spr.height) + ay);
    } else if (this.state === 'react' || this.state === 'chase') {
      // (no marker: the alert icon above is only shown during the grace period)
    } else if (this.meter > 1) {
      const frac = Math.min(1, this.meter / RULES.detectTicks);
      const w = 12;
      const x = Math.round(this.x - w / 2);
      ctx.fillStyle = '#000';
      ctx.fillRect(x - 1, top - 5, w + 2, 4);
      ctx.fillStyle = frac > 0.66 ? '#ff7a2f' : '#ffd23f';
      ctx.fillRect(x, top - 4, Math.max(1, Math.round(w * frac)), 2);
    } else if (this.state === 'search' || this.state === 'investigate') {
      drawTextCentered(ctx, '?', this.x, top - 7, '#ffd23f', '#000');
    }
  }

  // shotgun boss: 01 standing, 02-04 curled up while rolling; the picture's bottom centre on his position
  drawShotgun(ctx, world) {
    const S = world.sprites.shotgun;
    const fr = S && (RULES.name === 'easy' ? S.frames : S.alt);
    if (!fr) return;
    const n = shotgunPicture(this);
    const img = fr[n];
    if (!img) return;
    const [ox, oy] = offsetOf(`shotgun/0${n + 1}`);
    // hit: his colours flash (slowly: 8 ticks lit, 8 normal, twice); white, or red once he has 5 or less health left
    const since = world.tickN - this.hitAt;
    const lit = since >= 0 && since < 32 && (since >> 3) % 2 === 0;
    const pic = lit ? flashed(img, this.bulletHp <= 5 ? '#e40000' : '#ffffff') : img;
    ctx.drawImage(pic, Math.round(this.x - img.width / 2) + ox, Math.round(this.y - img.height) + oy + (n > 0 ? this.type.curlDrop : 0));
  }

  // the shotgun boss's volley: one bullet per T.pellets entry, `angle` degrees (0 = left, 90 = down, 180 = right) off by that entry
  volley(world, angle) {
    const T = this.type;
    this.shotCd = RULES.enemyShotCooldown;
    shared(world, 'guardShoot');
    const [mx, my] = T.muzzle[angle] || T.muzzle[0] || [0, 0]; // (a free angle uses the one gun point)
    for (const off of T.pellets) {
      const a = ((angle + off) * Math.PI) / 180;
      const vx = -Math.cos(a) * T.bulletSpeed, vy = Math.sin(a) * T.bulletSpeed;
      const x = this.x + mx - vx, y = this.y + my - vy; // (it moves once in the tick it is fired: it shows at the muzzle point first)
      world.bullets.push({ x, y, vx, vy, owner: 'enemy', damage: T.bulletDamage ?? RULES.enemyBulletDamage, life: 140, lift: 0, sg: true, sx: x, sy: y, pierce: Boolean(T.ignoresInvuln) });
    }
  }

  // roller: 01 and 02 alternate (8 ticks each), the log's bottom on its position, always (also standing still)
  drawRoller(ctx, world) {
    const fr = world.sprites.roller && world.sprites.roller.frames;
    if (!fr) return;
    const n = cycleIndex(this.anim, ticksOf('roller/anim', [this.type.animTicks, this.type.animTicks]));
    const img = fr[n];
    if (!img) return;
    const [ox, oy] = offsetOf(`roller/0${n + 1}`);
    ctx.drawImage(img, Math.round(this.x - img.width / 2) + ox, Math.round(this.y - img.height) + oy);
  }

  // guard dog: sleep01 / sleep02 asleep (no z's), sleep02 + "!" while waking, running pictures while chasing
  drawDog(ctx, world) {
    const S = world.sprites[spriteSet(world, this)];
    const hit = world.tickN - this.hitAt < RULES.hitLiftTicks;
    const lift = hit ? RULES.hitLiftPx : 0;
    const asleep = this.state === 'dogsleep' || this.state === 'dogwake' || this.state === 'dogsettle';
    let spr;
    let key;
    if (asleep) {
      key = this.state === 'dogwake' || this.state === 'dogsettle' ? 'sleep02' : Math.floor((this.sleepT + this.type.sleepPhase) / this.type.sleepAnimTicks) % 2 === 0 ? 'sleep01' : 'sleep02';
      spr = S.extra[key] || S.armed.down.stand;
      key = `dog/${key}`;
    } else {
      let frame = 'stand';
      const base = `dog/armed/${this.facing}`;
      if (this.moving && !hit) frame = cycleIndex(this.anim, ticksOf(`${base}/run`, [this.type.runAnimTicks, this.type.runAnimTicks])) === 0 ? 'walk1' : 'walk2';
      spr = S.armed[this.facing][frame];
      key = `${base}/${frame}`;
    }
    const [ox, oy] = offsetOf(key);
    drawSprite(ctx, spr, this.x + ox, this.y - lift + oy, this.palette);
    const icon = world.sprites.ui && world.sprites.ui.alert;
    if (this.state === 'dogwake' && icon && !this.noWakeIcon) {
      const [ax, ay] = offsetOf('prop/alert');
      ctx.drawImage(icon, Math.round(this.x + spr.width / 2 + 4) + ax, Math.round(this.y - spr.height) + ay);
    }
  }

  // Debug (V key): vision cone + state label.
  drawVision(ctx, world, label = true) {
    if (this.type.dog) { // dogs: the circle that wakes them
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.type.wakeRadius, 0, Math.PI * 2);
      ctx.fillStyle = this.state === 'dogsleep' ? 'rgba(255,225,70,0.15)' : 'rgba(255,60,60,0.2)';
      ctx.fill();
      if (label) drawTextCentered(ctx, this.state.replace('dog', '').toUpperCase(), this.x, this.y + 2, '#fff', '#000');
      return;
    }
    if (world.alert.chasing && this.state === 'chase') {
      // no cone: during the alert chase he knows where you are
      if (label) drawTextCentered(ctx, 'CHASE (NO CONE)', this.x, this.y + 2, '#fff', '#000');
      return;
    }
    if (this.sleeping) {
      if (label) drawTextCentered(ctx, 'SLEEP (NO CONE)', this.x, this.y + 2, '#fff', '#000');
      return;
    }
    const vis = this.visionProfile();
    const f = DIR_VEC[this.facing];
    const base = Math.atan2(f[1], f[0]);
    const half = (vis.halfAngleDeg * Math.PI) / 180;
    const col = world.room.collision;
    const ox = this.x;
    const oy = this.y - 3;
    if (vis.beam) { // the straight line: as far as the first wall
      const fl = Math.hypot(f[0], f[1]) || 1;
      const ux = f[0] / fl;
      const uy = f[1] / fl;
      let r = 0;
      while (r < vis.range) {
        const nr = Math.min(vis.range, r + 2);
        if (col.blocksSightPx(ox + ux * nr, oy + uy * nr)) break;
        r = nr;
      }
      // the line, wider (nearBeam) for its first nearLen px
      const nl = Math.min(vis.nearLen || 0, r);
      const nb = Math.max(vis.beam, vis.nearBeam || 0);
      const pt = (a, w) => [ox + ux * a - uy * w, oy + uy * a + ux * w];
      const poly = [pt(0, -nb), pt(nl, -nb), pt(nl, -vis.beam), pt(r, -vis.beam), pt(r, vis.beam), pt(nl, vis.beam), pt(nl, nb), pt(0, nb)];
      ctx.beginPath();
      poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = this.alerted ? 'rgba(255,60,60,0.22)' : 'rgba(255,225,70,0.20)';
      ctx.fill();
      if (label) drawTextCentered(ctx, `${this.state}`, this.x, this.y + 2, '#fff', '#000');
      return;
    }
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const a = base - half + (2 * half * i) / N;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      let r = 0;
      while (r < vis.range) {
        const nr = Math.min(vis.range, r + 2);
        if (col.blocksSightPx(ox + cx * nr, oy + cy * nr)) break;
        r = nr;
      }
      ctx.lineTo(ox + cx * r, oy + cy * r);
    }
    ctx.closePath();
    ctx.fillStyle = this.alerted ? 'rgba(255,60,60,0.22)' : 'rgba(255,225,70,0.20)';
    ctx.fill();
    if (label) drawTextCentered(ctx, `${this.state}`, this.x, this.y + 2, '#fff', '#000');
  }
}
