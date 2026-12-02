// ---------------------------------------------------------------------------
// ARENA fighter movement + combat timing. PURE (no DOM), shared by the person at the keyboard, the people on the other computers' copies
// and the bots, so all of them walk, punch and shoot by the same rules (they are the main game's: Player in src/player.js).
//   fighter.step(col, input) -> events   (input: { dir, punch, shoot, equip } - what was pressed THIS tick)
// A fighter is the logical body; src/arenagame.js copies it onto a Player to draw it.
// ---------------------------------------------------------------------------
import { PLAYER, GUN_TIP, BULLET_LIFT, HURT } from './config.js?v=mx5f0jo2';
import { DIR_VEC } from './util.js?v=mx5f0jo2';

export const PUNCH = { lag: 3, ticks: 17, active: 2, endWalk: 1, reach: PLAYER.punch.reach, size: PLAYER.punch.size, cooldown: PLAYER.punch.cooldown };
export const SHOT = { cooldown: PLAYER.shot.cooldown, speed: PLAYER.shot.speed, life: 120 };
export const MINE_COOLDOWN = 18;
export const BUFFER = PLAYER.inputBuffer;

const DIRS = ['up', 'down', 'left', 'right'];

export class Fighter {
  constructor(id, room = null, x = 0, y = 0) {
    this.id = id;
    this.room = room;
    this.x = x;
    this.y = y;
    this.reset();
  }

  reset() {
    this.facing = 'down';
    this.walking = false;
    this.anim = 0;
    this.punchT = 0;
    this.punchCd = 0;
    this.shotCd = 0;
    this.bufA = 0;
    this.bufS = 0;
    this.cur = 'fist'; // fist | pistol | mine: what the shoot button does
    this.punchHit = new Set();
    this.flashT = 0;
    this.dead = false;
    this.deadT = 0;
  }

  box(x = this.x, y = this.y) { return [x - PLAYER.hitbox.w / 2, y - PLAYER.hitbox.h, x + PLAYER.hitbox.w / 2, y]; }
  hurtBox() { return [this.x - HURT.w / 2, this.y - HURT.h, this.x + HURT.w / 2, this.y]; }
  punchTotal() { return PUNCH.lag + PUNCH.ticks; }
  punchElapsed() { return this.punchTotal() - this.punchT; }
  punchActiveNow() { const el = this.punchElapsed(); return this.punchT > 0 && el >= PUNCH.lag && el < PUNCH.lag + PUNCH.active; }
  punchRect() {
    const [vx, vy] = DIR_VEC[this.facing];
    const cx = this.x + vx * PUNCH.reach;
    const cy = this.y - 8 + vy * PUNCH.reach;
    const hs = PUNCH.size / 2;
    return [cx - hs, cy - hs, cx + hs, cy + hs];
  }

  // walk up to `speed` px, one pixel at a time, each axis on its own (slide along walls)
  move(col, dx, dy) {
    let remaining = PLAYER.speed;
    while (remaining > 0) {
      const step = Math.min(1, remaining);
      remaining -= step;
      if (dx) { const nx = this.x + dx * step; if (!col.blocked(...this.box(nx, this.y))) this.x = nx; }
      if (dy) { const ny = this.y + dy * step; if (!col.blocked(...this.box(this.x, ny))) this.y = ny; }
    }
  }

  // one tick. `have`: which weapons can be drawn { pistol, mine } (the match says); `ammo` / `mines` what is left.
  // returns { punchStart, shot: {...}|null, mine: {x,y}|null, empty: 'pistol'|'mine'|null }
  step(col, input, have = {}, ammo = 0, mines = 0) {
    const ev = { punchStart: false, shot: null, mine: null, empty: null };
    if (this.dead) return ev;
    if (this.flashT > 0) this.flashT--;
    if (input.punch) this.bufA = BUFFER;
    if (input.shoot) this.bufS = BUFFER;
    if (input.equip) this.cycleWeapon(have, input.equip === -1 ? -1 : 1);
    if (this.cur === 'pistol' && !have.pistol) this.cur = 'fist';
    if (this.cur === 'mine' && !have.mine) this.cur = 'fist';

    const dir = input.dir && DIRS.includes(input.dir) ? input.dir : null;
    if (dir && this.punchT === 0) this.facing = dir;
    let [dx, dy] = dir ? DIR_VEC[dir] : [0, 0];
    if (this.punchT > 0) { dx = 0; dy = 0; } // standing still while the fist is out
    this.walking = dx !== 0 || dy !== 0;
    if (this.walking) { this.move(col, dx, dy); this.anim++; } else this.anim = 0;

    if (this.punchCd > 0) this.punchCd--;
    if (this.shotCd > 0) this.shotCd--;
    if (this.punchT > 0) {
      this.punchT--;
      if (this.punchT === 0) this.punchCd = PUNCH.cooldown;
    } else if (this.bufA > 0 && this.punchCd === 0) {
      this.punchT = this.punchTotal();
      this.punchHit.clear();
      this.bufA = 0;
      ev.punchStart = true;
    }
    if (this.bufS > 0 && this.punchT === 0) {
      if (this.cur === 'fist') this.bufS = 0; // (fists: the shoot button does nothing)
      else if (this.cur === 'mine') {
        if (this.shotCd === 0) {
          if (mines > 0) { ev.mine = { x: Math.round(this.x), y: Math.round(this.y) }; this.shotCd = MINE_COOLDOWN; } else ev.empty = 'mine';
          this.bufS = 0;
        }
      } else if (ammo <= 0) { ev.empty = 'pistol'; this.bufS = 0; }
      else if (this.shotCd === 0) { ev.shot = this.makeShot(); this.shotCd = SHOT.cooldown; this.flashT = 3; this.bufS = 0; }
    }
    if (this.bufA > 0) this.bufA--;
    if (this.bufS > 0) this.bufS--;
    return ev;
  }

  // E / WEAPON RIGHT (button 8): fist -> pistol -> mine -> fist (only what you have); WEAPON LEFT (button 7): the other way
  cycleWeapon(have, d = 1) {
    if (this.punchT > 0) return;
    const order = ['fist', ...(have.pistol ? ['pistol'] : []), ...(have.mine ? ['mine'] : [])];
    this.cur = order[(Math.max(0, order.indexOf(this.cur)) + d + order.length) % order.length];
  }

  makeShot() {
    const [vx, vy] = DIR_VEC[this.facing];
    const [tx, ty] = GUN_TIP.player[this.facing];
    return {
      room: this.room, owner: this.id,
      x: this.x - 8 + tx + 0.5, y: this.y - 32 + ty + 0.5 + BULLET_LIFT,
      vx: vx * SHOT.speed, vy: vy * SHOT.speed,
      lift: BULLET_LIFT - PLAYER.drawOffsetY, life: SHOT.life,
    };
  }
}

// move a bullet one tick (sub-steps so it cannot skip a body). `hit(box)` is asked at every step and may end the bullet by returning true.
export function stepBullet(b, roomW, roomH, hit) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy)));
  for (let i = 0; i < steps && b.life > 0; i++) {
    b.x += b.vx / steps;
    b.y += b.vy / steps;
    if (b.x < 0 || b.y < 0 || b.x > roomW || b.y > roomH + 40) { b.life = 0; break; } // (bullets pass through walls)
    if (hit && hit([b.x - 1, b.y - 2, b.x + 1, b.y])) { b.life = 0; break; }
  }
  b.life--;
  return b.life > 0;
}
