import { windStep } from './wind.js?v=mx5f0jo2';
import { placeMine, MINE } from './mines.js?v=mx5f0jo2';
import { springWetDraw } from './spring.js?v=mx5f0jo2';
import { drawInWater } from './water.js?v=mx5f0jo2';
import { playerLook, lookOffsetKey } from './looks.js?v=mx5f0jo2';
import { placeExplosive, EXPLOSIVE } from './explosives.js?v=mx5f0jo2';
import { fireMissile, MISSILE } from './missile.js?v=mx5f0jo2';
import { fireGrenade, GRENADE } from './grenade.js?v=mx5f0jo2';
import { KEYS, PLAYER, CARDBOARD, CHARACTERS, HURT, RULES, GUN_TIP, BULLET_LIFT, PUNCH_WALL } from './config.js?v=mx5f0jo2';
import { DIR_VEC, rectsOverlap, bulletBox } from './util.js?v=mx5f0jo2';
import { drawSprite } from './assets.js?v=mx5f0jo2';
import { elevatorHeld } from './elevator.js?v=mx5f0jo2';
import { cardboardPic } from './cardboard.js?v=mx5f0jo2';
import { offsetOf, ticksOf, cycleIndex } from './anims.js?v=mx5f0jo2';

// draw a sprite at its place plus the nudge saved for it in the animation editor (N)
const drawAt = (ctx, spr, x, y, pal, key) => { const [dx, dy] = offsetOf(key); drawSprite(ctx, spr, x + dx, y + dy, pal); };

const P = PLAYER;

// Position (x, y) is the player's FEET (bottom-centre of the sprite).
export class Player {
  constructor() {
    this.head = 'default'; // 'default' | 'mullet' | 'balaclava' (src/looks.js)
    this.palette = 'default'; // swap on the fly: game.player.palette = 'name'
    this.reset();
    this.x = 0;
    this.y = 0;
  }

  reset() {
    this.hpMax = RULES.playerHp;
    this.hp = this.hpMax;
    this.dead = false;
    this.downed = false; // co-op: lying at the start of the game waiting for the partner
    this.deadT = 0;
    this.facing = 'down';
    this.armed = P.startArmed;
    this.anim = 0;
    this.walking = false;
    this.punchT = 0;
    this.punchCd = 0;
    this.punchHit = new Set();
    this.shotCd = 0;
    this.bufA = 0;
    this.bufS = 0;
    this.invuln = 0;
    this.flashT = 0;
    this.ammo = P.ammo;
    this.cb = false; // in the cardboard box
    this.doorHold = false; // in the box, held against a door that is pausing you: the box is drawn walking (and seen)
  }

  // ---- co-op: the bits the other computer needs to draw this player ----
  netState(roomId, inTrans = false) {
    const r = (n) => Math.round(n * 100) / 100;
    return { room: roomId, x: r(this.x), y: r(this.y), f: this.facing, w: this.walking ? 1 : 0, an: this.anim, ar: this.armed ? 1 : 0,
      hp: this.hp, hm: this.hpMax, d: this.dead ? 1 : 0, dt: this.deadT, pt: this.punchT, inv: this.invuln, im: this.invulnMax, pal: this.palette, hd: this.head, tr: inTrans ? 1 : 0, cb: this.cb ? 1 : 0 };
  }

  applyNet(s) {
    this.x = s.x; this.y = s.y; this.facing = s.f; this.walking = Boolean(s.w); this.anim = s.an; this.armed = Boolean(s.ar);
    this.hp = s.hp; this.hpMax = s.hm; this.dead = Boolean(s.d); this.deadT = s.dt; this.punchT = s.pt; this.invuln = s.inv; if (s.im) this.invulnMax = s.im;
    this.inTrans = Boolean(s.tr); // in a screen transition: not drawn, can't be hurt
    this.palette = s.pal || 'default';
    this.head = s.hd || 'default';
    this.cb = Boolean(s.cb);
  }

  // E key / the WEAPON button: fist <-> pistol
  toggleWeapon(world) {
    if (this.punchT > 0 || this.dead) return;
    if (!this.armed && world.weapons.every((w) => w === 'fist')) { world.ui.say('NO WEAPON', 'error', 900, 'warn'); return; } // you start with no gun
    this.armed = !this.armed;
    if (this.armed && !world.weapons.includes(world.flags.weapon)) world.flags.weapon = world.weapons.find((w) => w !== 'fist'); // draws the last weapon you chose (or the first one you own)
    world.ui.say(this.armed ? 'WEAPON READY' : 'WEAPON AWAY', 'info', 900, 'item');
  }

  setPos(x, y) {
    this.x = x;
    this.y = y;
  }

  box(x = this.x, y = this.y) {
    const { w, h } = P.hitbox;
    return [x - w / 2, y - h, x + w / 2, y];
  }

  hurtBox() {
    return [this.x - HURT.w / 2, this.y - HURT.h, this.x + HURT.w / 2, this.y];
  }

  // Move up to `speed` pixels, one pixel at a time, each axis separately so you
  // slide along walls.
  move(world, dx, dy) {
    const col = world.room.collision;
    const onLift = world.elev && world.elev.phase === 'move'; // riding the elevator: the shaft's walls do not stop you walking about on it (elevator.js keeps you on it)
    let remaining = P.speed;
    while (remaining > 0) {
      const step = Math.min(1, remaining);
      remaining -= step;
      if (dx) {
        const nx = this.x + dx * step;
        if (onLift || !col.blocked(...this.box(nx, this.y))) this.x = nx;
      }
      if (dy) {
        const ny = this.y + dy * step;
        if (!col.blocked(...this.box(this.x, ny))) this.y = ny;
      }
    }
  }

  update(world) {
    const input = world.input;

    this.cb = !this.dead && world.cardboardOn();
    if (world.cheat.hp) this.hp = this.hpMax; // Infinite Health keeps you at maximum
    if (this.invuln > 0) this.invuln--;
    if (this.flashT > 0) this.flashT--;
    if (input.pressed(KEYS.punch)) this.bufA = P.inputBuffer;
    if (input.pressed(KEYS.shoot)) this.bufS = P.inputBuffer;

    // while a missile is flying you stand still and steer it (src/missile.js): no walking, punching, shooting or holstering
    const steering = Boolean(world.missile);
    if (steering) { this.bufA = 0; this.bufS = 0; }

    // draw / holster weapon
    if (input.pressed(KEYS.equip) && !steering) this.toggleWeapon(world);

    // One direction at a time (no diagonals): the arrow held FIRST wins, and the
    // character faces the way it is moving. Releasing it hands over to the next
    // arrow still held. The facing stays after release.
    let held = input.heldDirs();
    const rawHeld = held.slice(); // (what is physically held: the door pause below empties `held`)
    let doorStop = false;
    if (world.doorLock) { // a door just opened: let go of the arrows and press again to walk on
      if (held.length) { held = []; doorStop = true; }
      else world.doorLock = false;
    }
    if (world.doorPause > 0) { world.doorPause--; if (held.length) doorStop = true; held = []; } // a door was just opened: a short pause (main.js DOOR_PAUSE_TICKS)
    held = elevatorHeld(world, held); // elevator rooms: side view
    if (steering) held = [];
    // in the cardboard box a door's pause does not stop the walking box (it would jump to the standing box and back): it keeps walking
    this.doorHold = Boolean(this.cb && doorStop && rawHeld.length && this.punchT === 0);
    if (this.doorHold) { this.facing = rawHeld[0]; this.anim++; }
    const wd = windStep(world, this); // WIND zone (src/wind.js): the blast carries you vertically, the controls do nothing (you keep facing the way you were)
    if (wd) held = [];
    const dir = held[0] || null;
    if (dir && this.punchT === 0) this.facing = dir; // a punch in progress keeps its direction
    let [dx, dy] = dir ? DIR_VEC[dir] : [0, 0];
    if (this.punchT > 0 && P.punch.lockMove !== false) { // the fighter stands still while the fist is out
      dx = 0;
      dy = 0;
    }
    if (wd) { dx = 0; dy = 0; this.bufA = 0; this.bufS = 0; }
    this.walking = dx !== 0 || dy !== 0;
    if (wd) {
      const ny = this.y + wd;
      if (!world.room.collision.blocked(...this.box(this.x, ny))) this.y = ny; else world.wind = null; // (a wall in the way ends the blast)
      this.anim = 0;
    } else if (this.walking) {
      this.move(world, dx, dy);
      this.anim++;
    } else if (!this.doorHold) {
      this.anim = 0;
    }

    // ---- punch (always available, armed or not) ----
    if (this.punchCd > 0) this.punchCd--;
    if (this.shotCd > 0) this.shotCd--;
    // Timeline (ticks since A was accepted): punchLag standing, then the punch sprite,
    // with the last punchEndWalk ticks showing the unarmed walk frame. Only the first
    // punchActive ticks of the punch sprite can hit.
    if (this.punchT > 0) {
      this.punchT--;
      this.checkPunchHit(world);
      if (this.punchT === 0) this.punchCd = P.punch.cooldown;
    } else if (this.cb) {
      this.bufA = 0; // in the box you cannot punch (a press is not remembered either)
    } else if (this.bufA > 0 && this.punchCd === 0) {
      this.punchT = this.punchTotal();
      world.sfx('punch');
      this.punchHit.clear();
      this.punchWall = false;
      this.bufA = 0;
      this.checkPunchHit(world); // (only matters if punchLag is 0)
    }

    // machine gun: the button HELD keeps it firing (a press is also remembered, as for every gun)
    if (this.armed && !steering && (world.flags.weapon || 'pistol') === 'machinegun' && input.down(KEYS.shoot) && this.shotCd === 0 && this.bufS === 0) this.bufS = 1;
    // ---- shoot (needs the weapon drawn) ----
    if (this.bufS > 0 && this.punchT === 0) {
      if (!this.armed) {
        world.ui.say(world.weapons.every((w) => w === 'fist') ? 'NO WEAPON' : 'NO WEAPON - PRESS E', 'error', 1200, 'warn');
        this.bufS = 0;
      } else if ((world.flags.weapon || 'pistol') === 'mine') { // the mine weapon lays a mine instead of firing
        if (this.shotCd === 0) {
          if (placeMine(world)) this.shotCd = MINE.cooldown;
          this.bufS = 0;
        }
      } else if ((world.flags.weapon || 'pistol') === 'explosive') { // the explosive weapon puts an explosive on the floor instead of firing
        if (this.shotCd === 0) {
          if (placeExplosive(world)) this.shotCd = EXPLOSIVE.cooldown;
          this.bufS = 0;
        }
      } else if ((world.flags.weapon || 'pistol') === 'grenade') { // the grenade launcher throws a grenade in an arch onto the crosshair (src/grenade.js)
        if (this.shotCd === 0) {
          if (fireGrenade(world)) this.shotCd = GRENADE.cooldown;
          this.bufS = 0;
        }
      } else if ((world.flags.weapon || 'pistol') === 'missile') { // the missile weapon fires a remote-controlled missile (src/missile.js)
        if (this.shotCd === 0) {
          if (fireMissile(world)) this.shotCd = MISSILE.cooldown;
          this.bufS = 0;
        }
      } else if ((world.flags.weapon || 'pistol') === 'machinegun') { // the machine gun: fires every P.machineGun.cooldown ticks for as long as the button is held
        if ((world.ammo.machinegun || 0) <= 0 && !world.cheat.ammo) {
          world.ui.say('NO AMMO', 'error', 1000, 'warn');
          this.bufS = 0;
        } else if (this.shotCd === 0) {
          this.shootMachineGun(world);
          this.bufS = 0;
        }
      } else if (this.ammo <= 0 && !world.cheat.ammo) {
        world.ui.say('NO AMMO', 'error', 1000, 'warn');
        this.bufS = 0;
      } else if (this.shotCd === 0) {
        if (this.handGunFull(world)) { /* 6 hand gun bullets are still in the air: the press waits (it is remembered for a few ticks) */ } else {
          this.shoot(world);
          this.bufS = 0;
        }
      }
    }
    if (this.bufA > 0) this.bufA--;
    if (this.bufS > 0) this.bufS--;
  }

  punchTotal() {
    return RULES.punchLag + RULES.punchTicks;
  }

  // ticks since the punch began (0 on the first tick)
  punchElapsed() {
    return this.punchTotal() - this.punchT;
  }

  checkPunchHit(world) {
    const el = this.punchElapsed();
    if (this.punchT > 0 && el >= RULES.punchLag && el < RULES.punchLag + RULES.punchActive) this.punchHits(world);
  }

  // the fist's hit box (in front of the player)
  punchRect() {
    const [vx, vy] = DIR_VEC[this.facing];
    const cx = this.x + vx * P.punch.reach;
    const cy = this.y - 8 + vy * P.punch.reach;
    const hs = P.punch.size / 2;
    return [cx - hs, cy - hs, cx + hs, cy + hs];
  }

  // true during the ticks in which the punch can hit
  punchActiveNow() {
    const el = this.punchElapsed();
    return this.punchT > 0 && el >= RULES.punchLag && el < RULES.punchLag + RULES.punchActive;
  }

  punchHits(world) {
    const rect = this.punchRect();
    for (const e of world.room.enemies) {
      if (e.dead || e.type.roller || e.type.shotgun || this.punchHit.has(e)) continue; // (nothing hurts a roller; punches go right through the shotgun boss)
      if (rectsOverlap(rect, e.hurtBox())) {
        this.punchHit.add(e);
        world.damageEnemy(e, P.punch.damage, 'punch');
      }
    }
    world.punchDoors(rect); // PUNCH doors open when the fist touches them
    // a fist into a wall (or anything solid, a closed door too) that is not a guard: the swing sound is cut and the thud plays
    // (only a wall in the direction you are punching counts: the fist box is trimmed to the width / height of your body)
    let [pl, pt, pr, pb] = rect;
    const [bl, bt, br, bb] = this.box();
    if (this.facing === 'left' || this.facing === 'right') { pt = Math.max(pt, bt); pb = Math.min(pb, bb); } else { pl = Math.max(pl, bl); pr = Math.min(pr, br); }
    if (!this.punchWall && this.punchHit.size === 0 && pl < pr && pt < pb && world.room.collision.blocked(pl, pt, pr, pb)) {
      this.punchWall = true;
      world.cancelSfx('punch'); // only the swing sound; a shot or anything else that is sounding goes on
      world.sfxTrack(PUNCH_WALL.track);
    }
  }

  // the hand gun only: how many of YOUR hand gun bullets are flying (P.pistolShot.maxInAir at most)
  handGunFull(world) {
    if ((world.flags.weapon || 'pistol') !== 'pistol') return false;
    let n = 0;
    for (const b of world.bullets) if (b.owner === 'player' && b.kind === 'bullet' && !b.remote && !b.visualOnly && b.life > 0) n++;
    return n >= P.pistolShot.maxInAir;
  }

  // the machine gun: one bullet of the sweep (see PLAYER.machineGun in config.js)
  shootMachineGun(world) {
    const M = P.machineGun;
    const s = M.sweep[(this.mgPhase || 0) % M.sweep.length];
    this.mgPhase = ((this.mgPhase || 0) + 1) % M.sweep.length;
    const [vx, vy, ex, ey] = M.shots[this.facing][s];
    this.shotCd = M.cooldown;
    this.flashT = 3;
    if (!world.cheat.ammo) world.ammo.machinegun = (world.ammo.machinegun || 0) - 1;
    world.sfx('shoot'); // cannot be silenced
    const [bdx, bdy] = offsetOf('prop/bullet');
    // the table gives where the dot is DRAWN after its first step; the bullet starts one step earlier
    const shot = {
      x: this.x + (ex - M.ref[0]) - vx + 1 - bdx,
      y: this.y + (ey - M.ref[1]) - vy + (BULLET_LIFT - P.drawOffsetY) + 1 - bdy,
      vx, vy,
      owner: 'player',
      lift: BULLET_LIFT - P.drawOffsetY,
      damage: P.shot.damage,
      kind: 'bullet',
      life: 120,
    };
    const mine = this.hurtBox();
    const sbox = bulletBox(shot);
    let target = null;
    let best = -Infinity;
    for (const e of world.room.enemies) {
      if (e.dead || e.type.roller) continue;
      const hb = e.hurtBox();
      if (!rectsOverlap(sbox, hb) && !rectsOverlap(mine, hb)) continue;
      const score = (e.x - this.x) * vx + (e.y - this.y) * vy;
      if (score > best) { best = score; target = e; }
    }
    if (target) world.damageEnemy(target, shot.damage, 'bullet');
    else { world.bullets.push(shot); world.onLocalShot(shot); }
    world.alertAllGuards(); // loud
  }

  shoot(world) {
    const [vx, vy] = DIR_VEC[this.facing];
    const hand = (world.flags.weapon || 'pistol') === 'pistol'; // the hand gun shoots faster than the rest (P.pistolShot)
    const speed = hand ? P.pistolShot.speed : P.shot.speed;
    this.shotCd = hand ? P.pistolShot.cooldown : P.shot.cooldown;
    this.flashT = 3;
    if (!world.cheat.ammo) this.ammo--;
    world.sfx(world.suppressed ? 'shootSilenced' : 'shoot');
    // spawn at the tip of the gun (the bullet is simulated BULLET_LIFT below where it is drawn)
    const [tx, ty] = GUN_TIP.player[this.facing];
    const shot = {
      x: this.x - 8 + tx + 0.5,
      y: this.y - 32 + ty + 0.5 + BULLET_LIFT,
      vx: vx * speed,
      vy: vy * speed,
      owner: 'player',
      lift: BULLET_LIFT - P.drawOffsetY, // the sprite is drawn lower, so the shot is drawn lower too
      damage: P.shot.damage,
      kind: (world.flags.weapon || 'pistol') === 'rocket' ? 'rocket' : 'bullet', // (what a prisoner it hits does to you: PRISONER_HURT)
      life: 120,
    };
    // Point blank: a guard already touching you (inside your space) or standing where the shot starts
    // is hit at once, because the bullet would otherwise start inside / behind him and miss.
    const mine = this.hurtBox();
    const sbox = bulletBox(shot);
    let target = null;
    let best = -Infinity;
    for (const e of world.room.enemies) {
      if (e.dead || e.type.roller) continue;
      const hb = e.hurtBox();
      if (!rectsOverlap(sbox, hb) && !rectsOverlap(mine, hb)) continue;
      const score = (e.x - this.x) * vx + (e.y - this.y) * vy; // prefer the one in front
      if (score > best) { best = score; target = e; }
    }
    if (target) world.damageEnemy(target, shot.damage, 'bullet');
    else {
      world.bullets.push(shot);
      world.onLocalShot(shot);
    }
    if (!world.suppressed) world.alertAllGuards(); // a loud shot is heard by every guard in the room
    else if (this.cb) { // a silenced shot from the box: only the guards who can see the box (they see the shot come out of it) go into their grace
      for (const e of world.room.enemies) {
        if (e.dead || e.type.dog || e.type.roller || e.sleeping || e.state === 'react' || e.state === 'chase') continue;
        if (world.canSee(e, this, e.visionProfile())) e.alert(world);
      }
    }
  }

  hurt(world, dmg, invulnTicks = RULES.invulnTicks, sound = 'hurt') { // invulnTicks: the electric floor gives only 16
    if (this.dead || this.invuln > 0) return;
    if (world.transition > 0 || world.busy) return; // nothing can hurt you during a screen transition
    // Infinite Health: you are still hit (invulnerability, flashing) but the hearts never drop
    if (!world.cheat.hp) this.hp -= dmg;
    this.invuln = invulnTicks;
    this.invulnMax = invulnTicks;
    world.sfx(sound); // (the electric floor plays its own sound instead of the normal hurt one)
    if (this.hp <= 0) {
      if (world.autoRation()) return; // a ration equipped: eat it instead of dying
      this.hp = 0;
      world.die();
    }
  }

  // palette in use right now: the hit flash while invulnerable, otherwise this.palette
  currentPalette(world) {
    // shocked by the electric floor (SHOCK EFFECT not OFF): the skin and hair brighter and the uniform flashing bright colours, as fast as the electricity changes colour
    // (you: while you stand on the squares; the other players in co-op: while their electric hit's short invulnerability lasts)
    const sm = world && world.fixes && world.fixes.shock;
    if (sm && sm !== 'off' && !this.dead && this.invuln > 0 && this.invulnMax > 0 && this.invulnMax < RULES.invulnTicks && (this !== world.player || world.shockUntil > world.tickN)) {
      const n = Math.floor(world.tickN / 2);
      return sm === 'colors' ? 'shk' + (n % 4) : 'shky' + (n % 2);
    }
    const F = P.hitFlash;
    if (!this.dead && this.invuln > 0 && F && F.palettes.length) {
      const t = (this.invulnMax >= this.invuln ? this.invulnMax : RULES.invulnTicks) - this.invuln;
      if (t < F.ticks) return F.palettes[Math.floor(t / F.every) % F.palettes.length];
    }
    return this.palette;
  }

  draw(ctx, world) {
    if (!this.dead && drawInWater(ctx, world, this, (c) => this.drawBody(c || ctx, world), this.y + P.drawOffsetY)) return; // shallow / deep water
    if (world.mapSkin === 'spring' && springWetDraw(ctx, world, this, (c) => this.drawBody(c, world))) return; // SPRING: a little damp, with drips off the edge of the body
    this.drawBody(ctx, world);
  }

  // where the cardboard box is drawn: [left, top, right, bottom] (centred on x; standing: its bottom on the feet, walking: lifted)
  boxRect() {
    const pic = cardboardPic(this.facing);
    if (!pic) return this.hurtBox();
    const set = this.armed ? 'armed' : 'unarmed';
    let lift = 0;
    let fwd = 0;
    if (this.walking || this.doorHold) {
      if (this.facing === 'left' || this.facing === 'right') fwd = (this.facing === 'left' ? -1 : 1) * CARDBOARD.forward;
      const idx = cycleIndex(this.anim, ticksOf(`player/${set}/${this.facing}/walk`, [P.walkFrameTicks, P.walkFrameTicks]));
      lift = CARDBOARD.lift - CARDBOARD.bob[idx === 0 ? 0 : 1];
    }
    const left = Math.round(this.x - pic.width / 2) + fwd;
    const bottom = Math.round(this.y + P.drawOffsetY) - lift;
    return [left, bottom - pic.height, left + pic.width, bottom];
  }

  drawBox(ctx, world, pal) {
    const sp = playerLook(world, this);
    const set = this.armed ? 'armed' : 'unarmed';
    if (this.walking || this.doorHold) { // the bottom of the walking player below the box (his own offset, he is not attached to the box)
      const base = `player/${set}/${this.facing}`;
      const frame = cycleIndex(this.anim, ticksOf(`${base}/walk`, [P.walkFrameTicks, P.walkFrameTicks])) === 0 ? 'walk1' : 'walk2';
      const [, oy] = offsetOf(lookOffsetKey(this.palette, `${base}/${frame}`));
      const feet = Math.round(this.y + P.drawOffsetY) + oy;
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.x - 24, feet - CARDBOARD.legs, 48, CARDBOARD.legs + 4);
      ctx.clip();
      drawAt(ctx, sp[set][this.facing][frame], this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `${base}/${frame}`));
      ctx.restore();
    }
    const [l, t] = this.boxRect();
    ctx.drawImage(cardboardPic(this.facing, this.walking || this.doorHold), l, t);
  }

  drawBody(ctx, world) {
    const sp = playerLook(world, this); // the outfit (camo = pictures of its own) + head + winter sleeves
    const pal = this.currentPalette(world);
    const [vx, vy] = DIR_VEC[this.facing];

    if (this.dead) {
      let t = this.deadT;
      for (const [dir, n] of P.death.spin) { // turning around: the unarmed standing sprites
        if (t < n) { drawAt(ctx, sp.unarmed[dir].stand, this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `player/unarmed/${dir}/stand`)); return; }
        t -= n;
      }
      const frame = t < P.death.ticks1 ? 'death1' : 'death2';
      if (sp.extra[frame]) {
        drawAt(ctx, sp.extra[frame], this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `player/death/${frame}`));
        return;
      }
    }

    if (this.cb && cardboardPic(this.facing)) { this.drawBox(ctx, world, pal); return; } // the box replaces you

    // punching: lag (normal stance) > punch sprite > unarmed walk frame on the last tick(s)
    const punchSpr = sp.extra[`punch_${this.facing}`];
    if (this.punchT > 0 && punchSpr) {
      const el = this.punchElapsed();
      if (el >= this.punchTotal() - RULES.punchEndWalk) {
        drawAt(ctx, sp.unarmed[this.facing].walk1, this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `player/punchend/${this.facing}`));
        return;
      }
      if (el >= RULES.punchLag) {
        drawAt(ctx, punchSpr, this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `player/punch/${this.facing}`));
        return;
      }
    }

    const set = this.armed ? 'armed' : 'unarmed';
    let frame = 'stand';
    const base = `player/${set}/${this.facing}`;
    if (this.walking) frame = cycleIndex(this.anim, ticksOf(`${base}/walk`, [P.walkFrameTicks, P.walkFrameTicks])) === 0 ? 'walk1' : 'walk2';
    drawAt(ctx, sp[set][this.facing][frame], this.x, this.y + P.drawOffsetY, pal, lookOffsetKey(this.palette, `${base}/${frame}`));

    // no punch sprite loaded: fall back to a drawn fist
    if (this.punchT > 0) {
      const elapsed = this.punchElapsed();
      if (elapsed >= RULES.punchLag && elapsed < RULES.punchLag + RULES.punchActive + 2) {
        const reach = P.punch.reach - 1;
        ctx.fillStyle = CHARACTERS.player.colors.skin;
        ctx.fillRect(Math.round(this.x + vx * reach - 2), Math.round(this.y + P.drawOffsetY - 9 + vy * reach - 2), 4, 4);
      }
    }
    // muzzle flash
    if (this.flashT > 0) {
      ctx.fillStyle = '#ffe36b';
      const [fx, fy] = GUN_TIP.player[this.facing];
      ctx.fillRect(Math.round(this.x - 8 + fx + vx * 2 - 1), Math.round(this.y + P.drawOffsetY - 32 + fy + vy * 2 - 1), 3, 3);
    }
  }
}

// ticks from the moment of death until the black screen starts (turning + death 1 + death 2)
export const deathLength = () => P.death.spin.reduce((a, [, n]) => a + n, 0) + P.death.ticks1 + P.death.ticks2;
