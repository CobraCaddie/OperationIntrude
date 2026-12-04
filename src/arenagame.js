// ---------------------------------------------------------------------------
// ARENA in the game: wraps the pure simulation (src/arenasim.js) with the keyboard, the drawing, the sounds and the network.
// One ArenaGame exists from the moment a match starts (world.arena, world.mode === 'arena') until you leave it.
//
// Network (all messages are 'ar_*'; the relay passes them on, see src/net.js): every computer runs the bodies it owns (the person at
// the keyboard; on player 1's computer also the bots) and tells the others
//   ar_ps   a body: place, look, weapon          (every tick, per body)         ar_st   a body's numbers: health, armour, lives, ammo ...
//   ar_shot a bullet leaves (the others only draw it)    ar_mine / ar_mx  a mine is laid (owner shows it) / goes off (all see the blast)
//   ar_take a pickup was taken           ar_door a door opened           ar_hit  a punch / bullet / mine landed on YOUR body (the victim decides)
//   ar_kill who killed whom (the kill feed, and the killer's computer scores)      ar_leave  somebody quit
// ---------------------------------------------------------------------------
import { GAME_W, GAME_H, SIDE_PAD, KEYS, actionCode, PICKUP_TRACK, TICK_RATE } from './config.js?v=mx8b1p39';
import { ALL_ARENA_LEVELS as ARENA_LEVELS } from './arenalevels.js?v=mx8b1p39';
import { ArenaSim } from './arenasim.js?v=mx8b1p39';
import { Bot } from './arenabots.js?v=mx8b1p39';
import { Player } from './player.js?v=mx8b1p39';
import { loadImage, makePlaceholderBg } from './assets.js?v=mx8b1p39';
import { drawFont, drawFontCentered, fontWidth } from './fontsheet.js?v=mx8b1p39';
import { drawText } from './font.js?v=mx8b1p39';
import { itemSprite, menuSprite } from './inventory.js?v=mx8b1p39';
import { drawMines, drawBlasts } from './mines.js?v=mx8b1p39';
import { missileArt } from './missile.js?v=mx8b1p39';
import { grenadeArt } from './grenade.js?v=mx8b1p39';
import { offsetOf } from './anims.js?v=mx8b1p39';
import { drawPistol } from './panels.js?v=mx8b1p39';
import { ARENA, weaponTypeLabel } from './arena.js?v=mx8b1p39';

const DEATH_SOUND_SECONDS = 4; // the death sound is cut after this long
export const WIN_TRACK = 11; // NSF track played when YOU win a match (not a practice round)
const GOT = { pistol: 'A PISTOL', machinegun: 'A MACHINE GUN', grenade: 'A GRENADE LAUNCHER', rocket: 'A MISSILE LAUNCHER', mine: 'MINES', explosive: 'EXPLOSIVES', ammo: 'AMMO', armour: 'ARMOUR' };
const KILLED = { mine: 'MINED', explosive: 'BLEW UP', grenade: 'BLEW UP', rocket: 'BLEW UP', fists: 'PUNCHED' };

export const ARENA_CHARACTERS = [{ id: 'main', label: 'MAIN' }]; // (more characters come later)
export const ARENA_LEVEL_LIST = [{ id: 'building1', label: 'BUILDING 1' }, { id: 'jungle1', label: 'JUNGLE 1' }, { id: 'cells1', label: 'CELL BLOCK' }];
const PALETTES = ['default', 'p2', 'p3', 'p4'];
const COLORS = ['#3fe06a', '#ff9a2e', '#5a7aff', '#c0405a'];
const W = SIDE_PAD;
const COUNTDOWN = 230; // ticks (60 per second): 3 - 2 - 1, each about 1.3 s
const RESULTS_DELAY = 150; // after the last fall, before the table comes up
const FEED_TICKS = 300;

export class ArenaGame {
  // cfg: { level, ids (everybody), humans, bots, me, host, chars, weapons ('guns' | 'explosives' | 'random' | 'fists'), seed }
  constructor(world, cfg) {
    this.world = world;
    this.cfg = cfg;
    this.me = cfg.me;
    this.host = cfg.host;
    this.level = cfg.level;
    const data = ARENA_LEVELS[cfg.level] || ARENA_LEVELS.building1;
    this.levelData = data;
    const botObjs = {};
    if (cfg.host) for (const id of cfg.bots) botObjs[id] = new Bot(id);
    this.sim = new ArenaSim({ levelData: data, ids: cfg.ids, owned: [cfg.me, ...(cfg.host ? cfg.bots : [])], bots: botObjs, solo: cfg.ids.length === 1, weapons: cfg.weapons || 'guns', seed: cfg.seed || 1 });
    this.humans = cfg.humans;
    this.bots = cfg.bots;
    this.bg = new Map();
    this.anim = new Map(); // room -> strip of the animation frames (assets/maps/arena/<room>_anim.png)
    this.players = new Map(cfg.ids.map((id) => { const p = new Player(); p.palette = PALETTES[(id - 1) % 4]; return [id, p]; }));
    this.hl = new Map(); // remote bodies: ticks of hit flashing left
    this.state = 'loading'; // loading -> countdown -> play -> results
    this.cd = 0;
    this.t = 0;
    this.overT = 0;
    this.pause = null; // { index } while the pause overlay is up
    this.feed = []; // [{ text, until }]
    this.notice = null; // { text, until }
    this.sendT = 0;
    this.lastRoomMusic = null;
    this.musicWanted = null;
  }

  get net() { return this.world.net && this.world.net.online ? this.world.net : null; }
  ownerOf(id) { return this.bots.includes(id) ? 1 : id; }
  solo() { return this.cfg.ids.length === 1; }

  async load() {
    for (const [rid, r] of this.sim.level.rooms) {
      const data = this.levelData;
      // ROOMS NEW: the new-look pictures (tools/make-new-arena.py). ROOMS OLD: the original pictures.
      const nu = this.world.version.rooms === 'new';
      const img = (nu && (await loadImage(`assets/maps/new/arena/${rid}.png`))) || (await loadImage(`assets/maps/arena/${rid}.png`));
      this.bg.set(rid, img || makePlaceholderBg(rid, GAME_W, GAME_H, r.title));
      if ((data.anim || []).includes(rid)) { const a = (nu && (await loadImage(`assets/maps/new/arena/${rid}_anim.png`))) || (await loadImage(`assets/maps/arena/${rid}_anim.png`)); if (a) this.anim.set(rid, a); } // blinking lamps, the river
    }
    this.state = 'countdown';
    this.cd = COUNTDOWN;
  }

  // ---- messages ---------------------------------------------------------------------------------------------------
  send(t, body = {}) { const n = this.net; if (n) n.send(t, body); }
  say(text, ticks = 150) { this.notice = { text, until: this.t + ticks }; }
  log(text) { this.feed.push({ text, until: this.t + FEED_TICKS }); if (this.feed.length > 4) this.feed.shift(); }
  name(id) { return this.bots.includes(id) ? `BOT${id}` : `P${id}`; }

  onNet(m) {
    const sim = this.sim;
    switch (m.t) {
      case 'ar_ps': if (sim.f(m.pid)) { sim.setRemote(m.pid, m.s); this.hl.set(m.pid, m.s.hl || 0); } break;
      case 'ar_st': sim.applyStats(m.pid, m.s); break;
      case 'ar_ms': sim.remoteMissile(m.pid, m.b); break;
      case 'ar_shot': sim.addRemoteShot(m.pid, m.b); if (m.b.room === this.viewRoom()) this.world.sfx('shoot'); break;
      case 'ar_mine': sim.addRemoteMine(m.m); break;
      case 'ar_gr': sim.addRemoteGrenade(m.pid, m.g); if (m.g.room === this.viewRoom()) this.world.sfx('explosivePlace'); break;
      case 'ar_xp': sim.addRemoteExplosive(m.e); if (m.e.room === this.viewRoom()) this.world.sfx('explosivePlace'); break;
      case 'ar_bx': if (m.room === this.viewRoom()) this.world.sfx('explosiveBlast'); sim.remoteBlast(m.room, m.x, m.y, m.uid); break;
      case 'ar_mx': { const mine = sim.mines.find((x) => x.uid === m.uid); if (mine && mine.room === this.viewRoom()) this.world.sfx('mineBlast'); sim.removeMine(m.uid); break; }
      case 'ar_take': sim.remoteTake(m.i); break;
      case 'ar_door': { for (const r of sim.level.rooms.values()) for (const d of r.doors) if (d.uid === m.uid) d.open = true; break; }
      case 'ar_hit': if (m.to === this.me) sim.applyHit(m.victim, m.from, m.d, m.w); break;
      case 'ar_kill': this.log(`${m.killer ? this.name(m.killer) : 'NOBODY'} ${KILLED[m.w] || 'KILLED'} ${this.name(m.victim)}`); sim.creditKill(m.killer); break;
      case 'ar_leave': this.peerLeft(m.id); break;
    }
  }
  peerLeft(id) {
    if (this.sim.f(id) && !this.sim.isOwned(id)) { this.sim.forfeit(id); this.log(`${this.name(id)} LEFT`); }
    if (id === 1 && !this.host) for (const b of this.bots) this.sim.forfeit(b); // the bots ran on his computer
  }

  // ---- one tick ---------------------------------------------------------------------------------------------------
  viewRoom() {
    const sim = this.sim;
    if (!sim.st(this.me).out) return sim.f(this.me).room;
    const alive = sim.ids.find((id) => !sim.st(id).out && sim.f(id).room);
    return alive ? sim.f(alive).room : sim.f(this.me).room;
  }

  update() {
    const w = this.world, inp = w.input;
    this.t++;
    if (this.state === 'loading') return;
    if (this.state === 'results') {
      if (this.overT++ > 30 && (inp.pressed('Enter') || inp.pressed('PadConfirm') || inp.pressed('Escape') || inp.pressed(KEYS.punch))) w.arenaExit();
      return;
    }
    if (this.pause) { this.pauseUpdate(); if (this.solo()) return; } else if (inp.pressed('Escape') || inp.pressed('PadBack')) { this.pause = { index: 0 }; w.sfx('menuSelect'); if (this.solo()) return; }
    if (this.state === 'countdown') {
      if (--this.cd <= 0) this.state = 'play';
      this.sendBodies();
      this.music(); // (the countdown song)
      return;
    }
    const inputs = new Map();
    if (!this.pause) {
      const dirs = inp.heldDirs();
      inputs.set(this.me, { dir: dirs[0] || null, punch: inp.pressed(KEYS.punch), shoot: inp.pressed(KEYS.shoot), hold: inp.down(KEYS.shoot), equip: inp.pressed(actionCode('weaponPrev')) ? -1 : (inp.pressed(KEYS.equip) || inp.pressed(actionCode('weaponNext'))) ? 1 : 0 });
    }
    const events = this.sim.step(inputs);
    for (const e of events) this.handle(e);
    this.sendBodies();
    this.music();
    if (this.sim.match.over) { this.overDelay = (this.overDelay || 0) + 1; if (this.overDelay > RESULTS_DELAY) { this.state = 'results'; this.overT = 0; w.sfx('menuSelect'); } }
  }

  handle(e) {
    const w = this.world, sim = this.sim, view = this.viewRoom();
    switch (e.k) {
      case 'punch': if (sim.f(e.id).room === view) w.sfx('punch'); break;
      case 'shot': w.sfx('shoot'); this.send('ar_shot', { pid: e.id, b: e.b }); break;
      case 'msteer': this.send('ar_ms', { pid: e.id, b: e.b }); break; // (my missile: where it is and which way it flies)
      case 'mine': if (e.m.owner === this.me) w.sfx('minePlace'); this.send('ar_mine', { m: e.m }); break;
      case 'grenade': if (e.g.room === view) w.sfx('explosivePlace'); this.send('ar_gr', { pid: e.id, g: e.g }); break;
      case 'xplace': if (e.e.room === view) w.sfx('explosivePlace'); this.send('ar_xp', { e: e.e }); break;
      case 'bx': if (e.room === view) w.sfx('explosiveBlast'); this.send('ar_bx', { room: e.room, x: e.x, y: e.y, uid: e.uid }); break;
      case 'blast': w.sfx('mineBlast'); this.send('ar_mx', { uid: e.uid }); break;
      case 'door': w.sfx('doorOpen'); this.send('ar_door', { uid: e.uid }); break;
      case 'take':
        if (e.id === this.me) { w.sfxTrack(PICKUP_TRACK); this.say(`GOT ${GOT[e.what] || 'ARMOUR'}`, 100); }
        this.send('ar_take', { i: e.i });
        break;
      case 'hit': this.send('ar_hit', { to: this.ownerOf(e.victim), victim: e.victim, from: e.from, d: e.d, w: e.w }); break;
      case 'hurt': if (e.id === this.me) w.sfx('hurt'); break;
      case 'kill':
        this.log(`${e.killer ? this.name(e.killer) : 'NOBODY'} ${KILLED[e.w] || 'KILLED'} ${this.name(e.victim)}`);
        if (e.victim === this.me) { w.sfx('death'); this.deathCut = Math.round(DEATH_SOUND_SECONDS * TICK_RATE); } // (only the first seconds of the death music)
        this.send('ar_kill', { killer: e.killer, victim: e.victim, w: e.w });
        break;
      case 'empty': if (e.id === this.me) this.say(e.what === 'mine' ? 'NO MINES' : e.what === 'explosive' ? 'NO EXPLOSIVES' : e.what === 'grenade' ? 'NO GRENADES' : e.what === 'rocket' ? 'NO MISSILES' : 'NO AMMO', 60); break;
      case 'minesFull': if (e.id === this.me) this.say(e.what === 'explosive' ? 'ONE EXPLOSIVE AT A TIME' : `${ARENA.mineLaidMax} MINES ALREADY DOWN`, 80); break;
      default: break;
    }
  }

  // tell the others about every body I run (and the numbers that changed)
  sendBodies() {
    const n = this.net;
    if (!n) { this.sim.dirty.clear(); return; }
    const sim = this.sim;
    this.sendT++;
    for (const id of sim.owned) {
      const f = sim.f(id), s = sim.st(id);
      const hl = Math.max(0, s.hitUntil - sim.tick);
      n.send('ar_ps', { pid: id, s: { room: f.room, x: Math.round(f.x * 100) / 100, y: Math.round(f.y * 100) / 100, f: f.facing, w: f.walking ? 1 : 0, an: f.anim, pt: f.punchT, cur: f.cur, d: f.dead || !s.alive ? 1 : 0, dt: f.deadT, tr: f.tr ? 1 : 0, fl: f.flashT, hl } });
      if (sim.dirty.has(id) || this.sendT % 90 === 0) n.send('ar_st', { pid: id, s: sim.statsOf(id) });
    }
    sim.dirty.clear();
  }

  music() {
    if (this.deathCut > 0 && --this.deathCut === 0) this.world.cancelSfx('death');
    const room = this.sim.level.room(this.viewRoom());
    this.musicWanted = room && Number.isInteger(room.music) ? room.music : null;
    if (this.state === 'countdown' && this.world.music.kssReady) this.musicWanted = 'intro'; // the countdown has its own song (MSX song 42 from 1.5 s)
    if (this.sim.match.over) { // the match is over: the music stops (and stays off on the results screen) ... unless YOU won: the victory track plays
      this.musicWanted = !this.solo() && this.sim.match.winnerId === this.me ? WIN_TRACK : null;
      if (!this.musicOff) { this.musicOff = true; this.world.music.stop(); this.world.musicCur = -1; }
    }
  }

  // ---- pause ------------------------------------------------------------------------------------------------------
  pauseItems() { return ['RESUME', 'QUIT MATCH']; }
  pauseUpdate() {
    const inp = this.world.input, p = this.pause;
    if (inp.pressed(KEYS.down)) { p.index = (p.index + 1) % 2; this.world.sfx('menuMove'); }
    if (inp.pressed(KEYS.up)) { p.index = (p.index + 1) % 2; this.world.sfx('menuMove'); }
    if (inp.pressed('Escape') || inp.pressed('PadBack')) { this.pause = null; return; }
    if (inp.pressed('Enter') || inp.pressed('PadConfirm')) {
      this.world.sfx('menuSelect');
      if (p.index === 0) this.pause = null;
      else { this.send('ar_leave', {}); this.world.arenaExit(); }
    }
  }

  // ---- drawing ----------------------------------------------------------------------------------------------------
  draw(ctx) {
    const w = this.world, sim = this.sim;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (this.state === 'loading') { drawFontCentered(ctx, 'LOADING...', SIDE_PAD + GAME_W / 2, GAME_H / 2 - 4, '#fff'); return; }
    this.drawSides(ctx);
    ctx.save();
    ctx.translate(SIDE_PAD, 0);
    ctx.beginPath();
    ctx.rect(0, 0, GAME_W, GAME_H);
    ctx.clip();
    const rid = this.viewRoom();
    const room = sim.level.room(rid);
    if (sim.trans.get(this.me) > 0) { ctx.restore(); return; } // the black screen between rooms
    ctx.drawImage(this.bg.get(rid), 0, 0);
    const an = this.anim.get(rid);
    if (an) ctx.drawImage(an, (Math.floor(this.t / 10) % 4) * GAME_W, 0, GAME_W, GAME_H, 0, 0, GAME_W, GAME_H); // (4 frames, a new one every 10 ticks)
    for (const d of room.doors) { // a closed door is the map's own green door; an open one is black
      if (!d.open) continue;
      const img = itemSprite(d.id);
      const [ix, iy] = offsetOf(`prop/item/${d.id}`);
      if (img) ctx.drawImage(img, Math.round(d.x - img.width / 2) + ix, Math.round(d.y - img.height / 2) + iy);
    }
    for (const it of sim.pickups.inRoom(rid)) {
      const img = ARENA.weapons[it.id] ? menuSprite(it.id) : itemSprite(it.id);
      if (!img) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(it.x - 4, it.y - 8, 8, 8); continue; }
      const [ix, iy] = offsetOf(`prop/item/${it.id}`);
      ctx.drawImage(img, Math.round(it.x - img.width / 2) + ix, Math.round(it.y) - img.height + 4 + iy);
    }
    drawMines(ctx, { mines: sim.mines.filter((m) => m.room === rid && m.owner === this.me) }); // only your own mines show
    for (const e of sim.explosives) { // explosives are seen by everybody (and blink a little more as the fuse runs down)
      if (e.room !== rid) continue;
      const img = itemSprite('explosive');
      if (e.t > ARENA.explosiveFuse - 20 && ((e.t >> 2) & 1)) continue;
      if (img) ctx.drawImage(img, Math.round(e.x - img.width / 2), Math.round(e.y - img.height / 2)); else { ctx.fillStyle = '#ffd23f'; ctx.fillRect(e.x - 4, e.y - 4, 8, 8); }
    }
    // bodies, back to front
    const bodies = sim.bodiesIn(rid).map((f) => this.sync(f)).sort((a, b) => a.y - b.y);
    for (const p of bodies) p.draw(ctx, w);
    for (const b of sim.bullets) {
      if (b.room !== rid) continue;
      if (b.w === 'rocket') { this.drawRocket(ctx, b); continue; }
      const img = w.sprites.ui && w.sprites.ui.bullet;
      const [bdx, bdy] = offsetOf('prop/bullet');
      const bx = Math.round(b.x - 1) + bdx, by = Math.round(b.y - (b.lift ?? 17) - 1) + bdy;
      if (img) {
        const flipV = b.vx === 0 && b.vy > 0, flipH = b.vx > 0;
        ctx.save();
        ctx.translate(bx + (flipH ? 2 : 0), by + (flipV ? 2 : 0));
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      } else { ctx.fillStyle = '#fff3a0'; ctx.fillRect(bx, by, 2, 2); }
    }
    for (const g of sim.grenades) { // a grenade in the arch (over the bodies), as in the main game
      if (g.room !== rid || g.t >= g.len) continue;
      const k = Math.min(1, g.t / g.len);
      const gx = g.sx + (g.tx - g.sx) * k, gy = g.sy + (g.ty - g.sy) * k - (g.arch ?? 31.5) * 4 * k * (1 - k);
      const art = grenadeArt();
      if (art) ctx.drawImage(art, Math.round(gx - art.width / 2), Math.round(gy - art.height / 2)); else { ctx.fillStyle = '#4a7a2a'; ctx.fillRect(Math.round(gx) - 3, Math.round(gy) - 3, 6, 6); }
    }
    drawBlasts(ctx, { blasts: sim.blasts.filter((b) => b.room === rid) });
    // the kill feed and notices
    this.feed = this.feed.filter((f) => f.until > this.t);
    this.feed.forEach((f, i) => { drawText(ctx, f.text, 3, 3 + i * 7, '#ffffff'); });
    if (this.notice && this.notice.until > this.t) drawText(ctx, this.notice.text, Math.round(GAME_W / 2 - this.notice.text.length * 2), GAME_H - 12, '#ffd23f');
    if (sim.st(this.me).out && this.state === 'play') drawFontCentered(ctx, 'YOU ARE OUT', GAME_W / 2, 10, '#ff5a5a');
    else if (!sim.st(this.me).alive) drawFontCentered(ctx, 'DOWN...', GAME_W / 2, 10, '#ff8a6a');
    if (this.state === 'countdown') this.drawCountdown(ctx);
    if (this.pause) this.drawPause(ctx);
    if (this.state === 'results') this.drawResults(ctx);
    ctx.restore();
  }

  // a rocket in flight: a small grey body with a bright nose and a flame behind
  drawRocket(ctx, b) {
    const x = Math.round(b.x), y = Math.round(b.y - (b.lift ?? 17));
    const horiz = Math.abs(b.vx) >= Math.abs(b.vy), sx = Math.sign(b.vx) || 1, sy = Math.sign(b.vy) || 1;
    const img = missileArt(horiz ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up')); // the main game's missile pictures
    if (img) { ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y - (b.lift ?? 17) - img.height / 2)); return; }
    ctx.fillStyle = '#c8ccd8';
    if (horiz) { ctx.fillRect(x - 3, y - 1, 6, 2); ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x + 3 * sx - (sx > 0 ? 0 : 1), y - 1, 1, 2); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 4 * sx - (sx > 0 ? 1 : 0), y - 1 + ((this.t >> 1) & 1), 2, 1); }
    else { ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x - 1, y + 3 * sy - (sy > 0 ? 0 : 1), 2, 1); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 1 + ((this.t >> 1) & 1), y - 4 * sy - (sy > 0 ? 1 : 0), 1, 2); }
  }

  // copy a fighter onto its Player picture
  sync(f) {
    const p = this.players.get(f.id), sim = this.sim, s = sim.st(f.id);
    p.x = f.x; p.y = f.y; p.facing = f.facing; p.walking = f.walking; p.anim = f.anim; p.punchT = f.punchT; p.armed = f.cur !== 'fist'; p.flashT = f.flashT; p.dead = f.dead || !s.alive; p.deadT = f.deadT; p.invuln = 0;
    const hurt = sim.isOwned(f.id) ? Math.max(0, s.hitUntil - sim.tick) : this.hl.get(f.id) || 0;
    const base = PALETTES[(f.id - 1) % 4];
    p.palette = hurt > 0 && !p.dead && ((hurt >> 2) & 1) === 0 ? 'hurt' : base;
    return p;
  }

  drawCountdown(ctx) {
    const n = Math.ceil(this.cd / (COUNTDOWN / 3));
    ctx.save();
    ctx.translate(GAME_W / 2, GAME_H / 2 - 12);
    ctx.scale(3, 3);
    drawFontCentered(ctx, this.cd > COUNTDOWN * 0.98 ? 'READY' : String(Math.max(1, n)), 0, 0, '#ffd23f');
    ctx.restore();
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    drawFontCentered(ctx, 'ARENA', GAME_W / 2, 44, '#ffd23f');
    this.pauseItems().forEach((t, i) => {
      const y = 70 + i * 16, sel = i === this.pause.index;
      if (sel) { ctx.fillStyle = '#1b2a4a'; ctx.fillRect(GAME_W / 2 - fontWidth(t) / 2 - 12, y - 3, fontWidth(t) + 24, 14); drawFont(ctx, '*', GAME_W / 2 - fontWidth(t) / 2 - 10, y, '#ffd23f'); }
      drawFontCentered(ctx, t, GAME_W / 2, y, sel ? '#ffffff' : '#9aa7c0');
    });
    if (!this.solo()) drawFontCentered(ctx, 'THE MATCH GOES ON', GAME_W / 2, 118, '#7f8aa3');
  }

  drawResults(ctx) {
    const sim = this.sim, m = sim.match;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    const solo = this.solo();
    drawFontCentered(ctx, solo ? 'PRACTICE OVER' : m.winnerId === this.me ? 'YOU WIN' : m.winnerId ? `${this.name(m.winnerId)} WINS` : 'DRAW', GAME_W / 2, 12, m.winnerId === this.me ? '#ffd23f' : '#e6ebf5');
    drawFont(ctx, 'PLAYER  KILL DEATH', 22, 34, '#7f8aa3');
    m.standings().forEach((s, i) => {
      const y = 48 + i * 18;
      drawFont(ctx, `${i + 1}`, 8, y, '#ffd23f');
      drawFont(ctx, this.name(s.id), 22, y, COLORS[(s.id - 1) % 4]);
      drawFont(ctx, String(s.kills).padStart(4), 92, y, '#e6ebf5');
      drawFont(ctx, String(s.deaths).padStart(5), 140, y, '#e6ebf5');
      drawFont(ctx, s.out ? 'OUT' : 'WON', 200, y, s.out ? '#7f8aa3' : '#7fd99a');
    });
    if (Math.floor(performance.now() / 500) % 2 === 0) drawFontCentered(ctx, 'PRESS ENTER', GAME_W / 2, 150, '#9aa7c0');
  }

  // the two boxes beside the play area: you on the left, the weapon and everybody's score on the right
  drawSides(ctx) {
    const sim = this.sim, s = sim.st(this.me), f = sim.f(this.me);
    const frame = (x0) => { ctx.fillStyle = '#000'; ctx.fillRect(x0, 0, W, GAME_H); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, 0.5, W - 1, GAME_H - 1); };
    frame(0);
    const x = 3, GREY = '#9aa7c0', WHITE = '#fcfcfc';
    drawFont(ctx, 'LIFE', x, 2, GREY);
    const pitch = 3;
    for (let i = 0; i < ARENA.hp; i++) { ctx.fillStyle = '#442'; ctx.fillRect(x + i * pitch, 12, 2, 5); if (i < s.hp) { ctx.fillStyle = '#e04040'; ctx.fillRect(x + i * pitch, 12, 2, 5); } }
    drawFont(ctx, 'ARMR', x, 20, GREY);
    for (let i = 0; i < ARENA.armour.amount; i++) { ctx.fillStyle = '#123'; ctx.fillRect(x + i * pitch, 30, 2, 5); if (i < s.armour) { ctx.fillStyle = '#4aa8ff'; ctx.fillRect(x + i * pitch, 30, 2, 5); } }
    drawFont(ctx, 'LIVE', x, 38, GREY);
    for (let i = 0; i < ARENA.lives; i++) { ctx.fillStyle = i < s.lives ? COLORS[(this.me - 1) % 4] : '#333'; ctx.fillRect(x + i * 11, 48, 9, 9); }
    // what you carry: only the weapons you have show a number (red when it is empty)
    const rows = [['AMMO', s.ammo, s.weapons.includes('pistol') || s.weapons.includes('machinegun')], ['MINE', s.mines, s.weapons.includes('mine')], ['GREN', s.gren, s.weapons.includes('grenade')], ['MISL', s.rock, s.weapons.includes('rocket')], ['BOMB', s.expl, s.weapons.includes('explosive')]];
    rows.forEach(([label, n, has], i) => {
      const y = 58 + i * 16;
      drawFont(ctx, label, x, y, has ? GREY : '#4a5160');
      drawFont(ctx, has || n > 0 ? String(n) : '-', x, y + 8, !has && n === 0 ? '#4a5160' : n > 0 ? WHITE : '#ff5a5a');
    });
    drawFont(ctx, 'KILL', x, 138, GREY);
    drawFont(ctx, String(s.kills), x, 146, WHITE);
    drawFont(ctx, 'DEAD', x, 156, GREY);
    drawFont(ctx, String(s.deaths), x, 164, WHITE);
    const secs = Math.floor(sim.tick / TICK_RATE);
    drawText(ctx, 'TIME', Math.round(W / 2 - 8), 179, '#7f8aa3');
    drawText(ctx, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, Math.round(W / 2 - 10), 185, '#e6ebf5');

    const x0 = SIDE_PAD + GAME_W;
    frame(x0);
    const rx = x0 + 3;
    ctx.strokeStyle = '#8a93a8'; ctx.fillStyle = '#15151f';
    ctx.fillRect(rx, 3, W - 6, 30); ctx.strokeRect(rx + 0.5, 3.5, W - 7, 29);
    drawFontCentered(ctx, 'WPN', x0 + W / 2, 5, '#e6ebf5');
    if (f.cur !== 'fist') { const img = menuSprite(f.cur); if (img) ctx.drawImage(img, x0 + Math.round((W - img.width) / 2), 16); else if (f.cur === 'pistol') drawPistol(ctx, x0 + Math.round((W - 14) / 2), 19); else drawFontCentered(ctx, f.cur.toUpperCase().slice(0, 7), x0 + W / 2, 19, '#e6ebf5'); }
    else drawFontCentered(ctx, 'FIST', x0 + W / 2, 19, GREY);
    drawFont(ctx, 'SCORE', rx, 40, GREY);
    sim.ids.forEach((id, i) => {
      const y = 52 + i * 26, p = sim.st(id);
      drawFont(ctx, this.bots.includes(id) ? `B${id}` : `P${id}`, rx, y, p.out ? '#555b6b' : COLORS[(id - 1) % 4]);
      drawFont(ctx, String(p.kills), rx + 18, y, p.out ? '#555b6b' : WHITE);
      for (let k = 0; k < ARENA.lives; k++) { ctx.fillStyle = k < p.lives ? COLORS[(id - 1) % 4] : '#333'; ctx.fillRect(rx + k * 8, y + 10, 6, 6); }
      ctx.fillStyle = '#442'; ctx.fillRect(rx, y + 18, 30, 3);
      ctx.fillStyle = '#e04040'; ctx.fillRect(rx, y + 18, Math.round((30 * p.hp) / ARENA.hp), 3);
      if (p.armour > 0) { ctx.fillStyle = '#4aa8ff'; ctx.fillRect(rx, y + 21, Math.round((30 * p.armour) / ARENA.armour.amount), 2); }
    });
  }
}
