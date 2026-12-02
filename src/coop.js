// ---------------------------------------------------------------------------
// Co-op glue (groundwork): methods added to World. See src/net.js for the protocol overview.
// Nothing here runs unless a Net connection exists; offline play uses the same code paths
// with "I am the only player", so single player behaves exactly as before.
// ---------------------------------------------------------------------------
import { Player } from './player.js?v=mx5fgtzh';
import { rectsOverlap } from './util.js?v=mx5fgtzh';
import { Net } from './net.js?v=mx5fgtzh';
import { PROTOCOL, RULES, PLAYER, TILE, XCVR_AUDIO, PUNCH_DOOR_TRACK, PLAYER_LOOKS, PLAYER_CHARACTERS } from './config.js?v=mx5fgtzh';
import { buildSave } from './save.js?v=mx5fgtzh';
import { roomSnapshot } from './netstate.js?v=mx5fgtzh';
import { START_ROOM } from './rooms.js?v=mx5fgtzh';
import { isTruckId } from './truck.js?v=mx5fgtzh';
import { isElevatorId } from './elevator.js?v=mx5fgtzh';
import { VERSUS, VersusMatch, VERSUS_MODES, teamLayouts, assignTeams } from './versus.js?v=mx5fgtzh';
import { spawnMissileBlast } from './missile.js?v=mx5fgtzh';
import { coopMineMessage, coopMineSync } from './mines.js?v=mx5fgtzh';
import { coopCameraSpot, coopBackupSpawn } from './backup.js?v=mx5fgtzh';
import { WEAPON_LIST, EQUIP_LIST, OPTION_LIST, PICKUPS, REGROWS, RANK_POINTS_PER_RANK, isCardId } from './inventory.js?v=mx5fgtzh';

const PS_EVERY = 1; // ticks between position updates (every tick: the partner is drawn from a small buffer, see netStepRemotes)
const PS_BUFFER = 3; // position updates kept waiting before the partner is shown (smooths network timing)
const STATE_EVERY = 6; // ticks between room snapshots (owner -> puppet)
const CHECK_EVERY = 120; // ticks between checksums

export function installCoop(World, { build }) {
  const P = World.prototype;

  P.coopAvailable = function () { return !build; };
  P.coopLabel = function () {
    if (!this.net) return 'OFF';
    const n = this.net;
    if (n.status === 'online') return n.peers.size ? `${n.peers.size + 1} PLAYERS ${n.rtt}MS` : 'WAITING FOR PLAYER';
    return n.status.toUpperCase();
  };
  P.myId = function () { return (this.net && this.net.id) || 1; };
  P.difficultyName = function () { return RULES.name; };
  // a sound made by the room's owner (who alone runs the guards and dogs): the partner in the same room, or looking into it with
  // binoculars, hears it too
  const SHARED_SFX = ['dogSense', 'dogChase', 'guardShoot', 'guardHit', 'guardDie', 'bossHit', 'bossDie'];
  P.sfxShared = function (name) {
    this.sfx(name);
    const n = this.net;
    if (!n || !n.online || !this.room || this.soloRoom(this.room.id) || !SHARED_SFX.includes(name)) return;
    const id = this.room.id;
    if (this.playersIn(id).length > 1 || (this.remoteViews && [...this.remoteViews.values()].includes(id))) n.send('esfx', { room: id, name });
  };
  P.roomSnap = function (room) { return roomSnapshot(room, this); };
  // a gap in somebody's messages (rare): ask for the room I am in, from its owner only
  P.requestRoomSync = function () {
    const here = this.room && this.room.id;
    if (here == null || !this.net || !this.net.online) return;
    const owner = this.roomOwner(here);
    if (owner !== this.myId()) this.net.send('syncroom', { room: here, to: owner });
  };
  P.shotSuppressed = function () { return this.suppressed; };

  P.coopConnect = function (host, port) {
    if (!this.net) this.net = new Net(this);
    this.net.connect(host, port);
  };
  P.coopConnectSocket = function (makeSocket, label) { // (the demo: src/p2p.js)
    if (!this.net) this.net = new Net(this);
    this.net.connectWith(makeSocket, label);
  };
  P.coopDisconnect = function () {
    if (this.net) this.net.disconnect();
  };
  const COOP_FALLBACK = []; // (every look can be picked now: the first free one is handed out when two players somehow wear the same look)
  const LOOK_IDS = PLAYER_LOOKS.map((l) => l.id);
  P.coopReset = function () { this.remotes.clear(); this.remoteHolds && this.remoteHolds.clear(); this.player.palette = this.palettePick; this.peerPals.clear(); };
  P.coopPeerLeft = function (id) { if (this.arenaPeerLeft) this.arenaPeerLeft(id); this.remotes.delete(id); this.remoteBox = null; if (this.remoteViews) this.remoteViews.delete(id); this.lastLooking = null; if (this.remoteHolds) this.remoteHolds.delete(id); this.refreshUnwatched(); if (id === 1) this.hostIn = false; this.peerPals.delete(id); if (!this.coopActive()) this.player.palette = this.palettePick; };
  // ---- versus (framework, see src/versus.js; off while VERSUS.enabled is false) ----------------------------------------
  // the VERSUS entry on the title screen: only for player 1, connected to somebody, not in a game
  P.versusAvailable = function () { return Boolean(VERSUS.enabled && this.mode === 'title' && (!this.coopActive() || this.myId() === 1)); }; // alone = a solo practice run; connected: only player 1 picks
  P.versusPlayerIds = function () { return [this.myId(), ...(this.net ? [...this.net.peers] : [])].sort((a, b) => a - b); };
  P.versusSend = function (k, body = {}) { if (this.net && this.net.online) this.net.send('vs', { k, ...body }); };
  // the lobby the menu is setting up: { mode, ids, layout, teams }
  P.versusNewLobby = function (mode) {
    const ids = this.versusPlayerIds();
    if (!VERSUS_MODES[mode].teams) return { mode, ids, layout: null, teams: null };
    const layout = teamLayouts(ids.length)[0];
    return { mode, ids, layout, teams: assignTeams(ids, layout) };
  };
  // START in the versus menu. Makes the match (validates the setup) and tells the others; the game itself is not built yet.
  P.versusStart = function (lobby) {
    try {
      this.versus = new VersusMatch({ mode: lobby.mode, ids: lobby.ids, teams: lobby.teams, seed: (Math.random() * 2 ** 31) >>> 0, now: performance.now() });
    } catch (err) { return err.message.toUpperCase(); }
    this.versusSend('state', { match: this.versus.toJSON() });
    return 'VERSUS IS NOT PLAYABLE YET';
  };
  P.coopActive = function () { return Boolean(this.net && this.net.online && this.net.peers.size); };

  // ---- dying in co-op ---------------------------------------------------------
  // Everybody wears the look he picked on SELECT YOUR CHARACTER; nobody can pick one that a connected player has (see takenLooks). Versus has its own team colours.
  // If two players still end up in the same look (both picked at the same moment), the one with the HIGHER player number gets the first free colour of p2 / p3 / p4.
  // a character with only ONE look (PLAYER 98, THE LAST BOSS) can be picked by several players at once; the looks of the default player stay one per player (they tell the players apart)
  const lookShared = (look) => { const c = PLAYER_CHARACTERS.find((x) => x.looks.includes(look)); return !!c && c.looks.length === 1; };
  P.takenLooks = function () { // the looks the connected players picked (they tell each other with a 'pal' message)
    const s = new Set();
    if (!this.net || !this.net.online) return s;
    for (const id of this.net.peers) { const pp = this.peerPals.get(id); if (pp && !lookShared(pp)) s.add(pp); }
    return s;
  };
  P.sendLook = function () { if (this.net && this.net.online) this.net.send('pal', { pal: this.palettePick }); };
  P.coopPalette = function () {
    if (!this.coopActive()) return;
    const vs = this.versus && VERSUS.enabled && this.versus.running() && this.versus.colours(this.myId()).palette;
    if (vs) { this.player.palette = vs; return; }
    const lower = new Set(); // looks of the players with a LOWER number: they keep theirs
    const all = new Set();
    for (const id of this.net.peers) { const pp = this.peerPals.get(id); if (!pp) continue; all.add(pp); if (id < this.myId()) lower.add(pp); }
    if (!lower.has(this.palettePick) || lookShared(this.palettePick)) { this.player.palette = this.palettePick; return; }
    if (!lower.has(this.player.palette) && this.player.palette !== this.palettePick) return; // (already on another colour)
    const mine = (PLAYER_CHARACTERS.find((c) => c.looks.includes(this.palettePick)) || PLAYER_CHARACTERS[0]).looks; // (a look of his own character first)
    this.player.palette = [...mine, ...LOOK_IDS, ...COOP_FALLBACK].find((p) => !all.has(p)) || this.palettePick;
  };
  P.coopPartnerAlive = function () {
    if (!this.coopActive()) return false;
    for (const r of this.remotes.values()) if (!r.p.dead) return true;
    return false;
  };
  // the death animation is over and the partner still lives: lie at the start of the game and wait
  P.coopGoDown = async function () {
    const p = this.player;
    p.downed = true;
    p.deadT = 1e6;
    const [x, y] = this.startPos(START_ROOM);
    await this.enterRoom(START_ROOM, x, y);
    this.endAlert();
    p.deadT = 1e6;
    this.ui.say('WAIT FOR YOUR PARTNER TO REACH YOU', 'info', 2500, 'sys');
  };
  // while downed: game over if the partner falls too; revived (full life) when the partner touches you
  P.coopDownedTick = function () {
    const p = this.player;
    if (this.busy) return;
    if (!this.coopActive() || !this.coopPartnerAlive()) { p.downed = false; this.gameOver(); return; }
    p.deadT = Math.max(p.deadT, 1e6);
    for (const r of this.remotes.values()) {
      if (r.p.dead || r.room !== (this.room && this.room.id) || this.soloRoom(r.room)) continue;
      if (!rectsOverlap(p.hurtBox(), r.p.hurtBox())) continue;
      p.dead = false;
      p.downed = false;
      p.deadT = 0;
      p.hp = p.hpMax;
      p.invuln = RULES.invulnTicks;
      this.ui.say('REVIVED', 'info', 1500, 'sys');
      this.sfx('pickup');
      return;
    }
  };
  // ---- joining player 1's game (player 2 only) --------------------------------------------------
  // Player 2 never starts a game of his own: JOIN PLAYER 1 waits until player 1 is in a game, asks for a copy of
  // it ('joinreq' -> 'joindata' = player 1's save) and starts from that, beside player 1.
  P.coopGuest = function () { return Boolean(this.net && this.net.online && this.net.id !== 1 && this.net.peers.has(1)); };
  // player 1 tells player 2 whether he is in a game (or on a menu)
  P.coopAnnounce = function () {
    if (this.net && this.net.online && this.net.id === 1) this.net.send('hstate', { in: this.mode === 'play', arena: this.arenaScreenOpen() }); // (arena: player 1 is on the arena options screen: everybody comes to the ready screen)
  };
  // I leave the game (to a menu): the partner stops seeing me; player 1 also tells player 2 the game is gone
  P.coopLeftGame = function () {
    if (!this.net || !this.net.online) return;
    if (this.net.id === 1) this.net.send('hstate', { in: false });
    else this.net.send('pleave', {});
  };
  P.coopWaitTick = function () {
    const now = performance.now();
    const j = this.joinState || (this.joinState = { pending: false, at: 0, polled: 0 });
    if (now - j.polled > 2000) { j.polled = now; this.net.send('hreq', {}); }
    if (j.pending && now - j.at > 4000) j.pending = false;
    if (this.hostIn && !j.pending && !j.busy) { j.pending = true; j.at = now; this.net.send('joinreq', {}); }
  };
  P.coopJoinReset = function () { this.joinState = { pending: false, at: 0, polled: 0 }; };
  // a free place close to player 1: not in a wall, not on / next to a warp tile, not at the edge of the room
  P.coopSpawnSpot = function (room, hx, hy, avoid = []) { // avoid: [x, y] of the players already in the room (nobody spawns on top of another player)
    const col = room.collision;
    const pl = this.player;
    const ok = (x, y) => {
      if (x < 12 || y < 12 || x > room.w - 12 || y > room.h - 12) return false;
      for (const [ax, ay] of avoid) if (Math.abs(x - ax) < 16 && Math.abs(y - ay) < 16) return false;
      const [l, t, r, b] = pl.box(x, y);
      if (col.blocked(l - 2, t - 2, r + 2, b + 2)) return false;
      for (let ty = Math.floor((t - 10) / TILE); ty <= Math.floor((b + 10) / TILE); ty++) {
        for (let tx = Math.floor((l - 10) / TILE); tx <= Math.floor((r + 10) / TILE); tx++) if (col.warp(tx, ty)) return false;
      }
      return true;
    };
    for (let r = 14; r <= 120; r += 4) {
      for (let a = 0; a < 24; a++) {
        const ang = ((a * 7) % 24) / 24 * Math.PI * 2; // spread the tries around instead of always the same side first
        const x = Math.round(hx + Math.cos(ang) * r);
        const y = Math.round(hy + Math.sin(ang) * r);
        if (ok(x, y)) return [x, y];
      }
    }
    return [hx, hy]; // enterRoom's freeSpot then moves it out of any solid
  };

  P.coopPeersChanged = function () {
    this.sendLook();
    if (this.net && this.net.online && this.net.id !== 1) this.net.send('hreq', {});
    else this.coopAnnounce();
    for (const id of [...this.remotes.keys()]) if (!this.net || !this.net.peers.has(id)) this.remotes.delete(id);
    if (this.mode === 'title' && this.menu && this.menu.screen === 'main' && this.coopGuest()) this.menu.index = 0; // JOIN PLAYER 1
    if (this.net && this.net.online && this.room && this.mode === 'play') this.net.send('renter', { room: this.room.id });
    this.lastLooking = ''; // (the binocular view is told again: the new player has to know it)
    if (this.net && this.net.online && this.letterReturn != null) this.net.send('hold', { room: this.letterReturn });
    this.sendInventory();
  };

  // Co-op: the W menu and the transceiver stop only YOUR game, so they are only allowed in a room with
  // no living guards (a partner walking in then can't meet guards frozen on your side).
  P.coopMenuBlocked = function () {
    if (!this.net || !this.net.online || !this.net.peers.size || !this.room) return false;
    if (this.room.enemies.every((e) => e.dead)) return false;
    this.ui.say('NOT WITH GUARDS ABOUT (CO-OP)', 'error', 1200, 'warn');
    return true;
  };

  // Every item and weapon is shared between the players; ammo, explosives/mines, rations and the transmitter are not.
  const sharable = (id) => {
    if (id === 'ammo' || id === 'rations' || id === 'fist' || id === 'transmitter' || id === 'bag') return false; // (the bag has its own message: bagCollected)
    if (EQUIP_LIST.some((e) => e.id === id && e.counted)) return false;
    if (isCardId(id) || WEAPON_LIST.some((w) => w.id === id) || OPTION_LIST.some((o) => o.id === id) || EQUIP_LIST.some((e) => e.id === id)) return true;
    return Boolean(PICKUPS[id] && !PICKUPS[id].decor); // every other item you can pick up is shared too
  };
  P.shareGain = function (id) {
    if (!this.net || !this.net.online || !sharable(id) || REGROWS.has(id)) return; // (picking up explosives/mines/ammo/rations is ammo-like: not shared)
    this.net.send('share', { ids: [id] });
  };
  P.sendInventory = function () {
    if (!this.net || !this.net.online) return;
    const ids = [...this.weapons, ...this.items, ...((this.flags.cards) || []).map((n) => `card${n}`)].filter(sharable);
    if (ids.length) this.net.send('share', { ids });
    if (this.net.id === 1) this.net.send('rankstate', { rank: this.rank, pts: this.rankPts || 0 }); // player 1's rank is the game's rank: a player who joins takes it
  };
  P.receiveShared = function (ids) {
    for (const id of ids) {
      if (!sharable(id)) continue;
      if (isCardId(id)) this.give(id, 1);
      else if (WEAPON_LIST.some((w) => w.id === id)) { if (!this.weapons.includes(id)) this.weapons.push(id); } else if (!this.items.includes(id)) { if (id === 'silencer') this.flags.silencerOn = true; this.items.push(id); }
    }
  };

  // A truck room with a Moving or Capture event is private: the event is yours alone, and the partner
  // (even inside the same truck) is neither seen nor touched nor counted as being there.
  P.soloRoom = function (roomId) {
    if (isElevatorId(roomId)) return true; // elevator rooms: every player has a room of his own
    if (!isTruckId(roomId)) return false;
    const r = this.rooms.get(roomId);
    const t = r && r.meta && r.meta.truck;
    return Boolean(t && ((t.move && t.move.on) || (t.capture && t.capture.on)));
  };

  // ---- shared map discovery ------------------------------------------------------------------
  // Rooms either player has been in (kind 'visited') or seen through binoculars ('viewed') show on both maps.
  P.shareSeen = function (id, kind) {
    if (this.noShare || !this.net || !this.net.online || typeof id !== 'number') return;
    this.net.send('seen', { rooms: [[id, kind === 'visited' ? 1 : 2, this.roomSection.get(id) || 1]] });
  };
  P.shareAllSeen = function () {
    if (!this.net || !this.net.online || !this.coopActive()) return;
    const rooms = [];
    for (const id of this.visited) rooms.push([id, 1, this.roomSection.get(id) || 1]);
    for (const id of this.viewed) if (!this.visited.has(id)) rooms.push([id, 2, this.roomSection.get(id) || 1]);
    if (rooms.length) this.net.send('seen', { rooms });
  };
  P.receiveSeen = function (list) {
    this.noShare = true; // what the partner told me must not bounce back
    try {
      for (const [id, k, sec] of list || []) {
        if (!Number.isInteger(id) || id < 0) continue;
        if (Number.isInteger(sec) && !this.roomSection.has(id)) this.roomSection.set(id, sec);
        const prev = (this.pendingSeen || (this.pendingSeen = new Map())).get(id) || 0;
        this.pendingSeen.set(id, Math.max(prev, k));
      }
      this.placePendingSeen();
    } finally {
      this.noShare = false;
    }
  };
  // put the rooms the partner has seen on my map as soon as I know where they go (a layout, or a warp that leads there)
  P.placePendingSeen = function () {
    if (!this.pendingSeen || !this.pendingSeen.size) return;
    this.noShare = true;
    try {
      for (const [id, k] of [...this.pendingSeen]) {
        this.ensureRoomLoaded(id);
        this.viewRoom(id);
        if (!this.mapPos.has(id)) continue; // not placeable yet
        if (k === 1) this.visited.add(id);
        this.pendingSeen.delete(id);
      }
    } finally {
      this.noShare = false;
    }
  };

  // players (local + partner) currently standing in `roomId`: [{ id, p }]
  P.playersIn = function (roomId) {
    const out = [];
    if (this.room && this.room.id === roomId) out.push({ id: this.myId(), p: this.player });
    if (this.net && this.net.online && !this.soloRoom(roomId)) for (const [id, r] of this.remotes) if (r.room === roomId) out.push({ id, p: r.p });
    return out;
  };

  // Who answers when somebody walks into (or starts looking into) a room: ONE player, so several copies of the room never
  // arrive at once. The lowest id among those standing in it; with nobody in it, the lowest id among those looking into it
  // with binoculars. `skip` = the player who is asking.
  P.stateKeeper = function (roomId, skip) {
    const me = this.myId();
    const inside = [];
    if (this.room && this.room.id === roomId && skip !== me) inside.push(me);
    for (const [id, r] of this.remotes) if (r.room === roomId && id !== skip) inside.push(id);
    if (inside.length) return Math.min(...inside);
    const viewers = [];
    if (this.bino && this.bino.room && this.bino.room.id === roomId && skip !== me) viewers.push(me);
    if (this.remoteViews) for (const [id, v] of this.remoteViews) if (v === roomId && id !== skip) viewers.push(id);
    return viewers.length ? Math.min(...viewers) : null;
  };
  // rooms the other players stepped out of into a T / I / E room (their stunned guards stay down meanwhile)
  P.isHeldByRemote = function (id) { return Boolean(this.remoteHolds && [...this.remoteHolds.values()].includes(id)); };

  // The room's owner runs the guards and bullets: the lowest player id among those in it.
  P.roomOwner = function (roomId) {
    // while a boss/guard text window is up, whoever started it stays the owner (so a partner with a lower id walking in doesn't take the room over mid-text)
    if (this.textBox && this.textBox.share && this.room && this.room.id === roomId) return this.myId();
    const rb = this.remoteBox;
    if (rb && rb.room === roomId && performance.now() - rb.at < 1500 && this.remotes.has(rb.id)) return rb.id;
    const ids = this.playersIn(roomId).map((x) => x.id);
    return ids.length ? Math.min(...ids) : this.myId();
  };
  P.isPuppetRoom = function (room) {
    return Boolean(this.net && this.net.online && room && this.roomOwner(room.id) !== this.myId());
  };

  // Nearest living player to a guard (guards only exist in the room the owner is simulating).
  // a player on a black screen between rooms cannot be seen by anybody
  P.playerHidden = function (p) {
    return (p === this.player ? this.transition > 0 || this.busy : Boolean(p.inTrans)) || Boolean(p.cb && !p.walking && !p.doorHold && !p.dead); // (standing still inside the cardboard box: nobody sees you)
  };

  P.targetFor = function (e) {
    let best = this.player;
    let bd = this.player.dead || this.playerHidden(this.player) ? Infinity : Math.hypot(this.player.x - e.x, this.player.y - e.y);
    if (this.room && this.net && this.net.online) {
      for (const { p } of this.playersIn(this.room.id)) {
        if (p === this.player || p.dead || this.playerHidden(p)) continue;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < bd) { best = p; bd = d; }
      }
    }
    return best;
  };

  P.hurtTarget = function (p, dmg, pierce) {
    if (p === this.player) return p.hurt(this, dmg);
    if (p.inTrans) return; // the partner is in a screen transition: invincible
    for (const [id, r] of this.remotes) if (r.p === p) this.net.send('hit', { to: id, dmg, pi: pierce ? 1 : 0 });
  };

  // A punch / bullet landing on a guard. In a room somebody else owns, the owner is told.
  P.damageEnemy = function (e, dmg, kind) {
    if (this.isPuppetRoom(this.room)) {
      this.net.send('dmg', { room: this.room.id, i: this.room.enemies.indexOf(e), dmg, kind });
      return;
    }
    e.takeDamage(this, dmg, kind);
  };

  // Every shot I fire: when the guards belong to the partner, tell them (they run the hit).
  P.onLocalShot = function (shot) {
    if (this.isPuppetRoom(this.room)) {
      shot.visualOnly = true; // my copy just draws; the owner's copy does the damage
      this.net.send('shot', { room: this.room.id, b: { x: shot.x, y: shot.y, vx: shot.vx, vy: shot.vy, d: shot.damage, lf: shot.lift }, loud: !this.shotSuppressed() });
    }
  };

  P.sendLeave = function (room) {
    if (!this.net || !this.net.online) return;
    room.ver = (room.ver || 0) + 1;
    const leaveSnap = this.roomSnap(room);
    for (const s of leaveSnap.enemies) delete s.bh; // (nobody is left in the room: a boss that is still alive starts again with full health, like in the single player game)
    this.net.send('rleave', { room: room.id, ver: room.ver, snap: leaveSnap });
  };
  P.announceEnter = function (room) {
    if (!this.net || !this.net.online) return;
    // the partner is looking into this room with binoculars: HE has the true state (his guards kept walking while I was away).
    // My guards stand still and I send nothing until his answer arrives (a second at most), so my stale copy never shows on his screen.
    if (this.remoteViews && [...this.remoteViews.values()].includes(room.id)) this.syncWait = { room: room.id, until: performance.now() + 1000, at: performance.now() };
    this.syncUntil = performance.now() + 2500; // the partner's answer to my 'renter' may overwrite this room
    const c = this.net.cache.get(room.id);
    // a room somebody stepped out of into a T / I / E room keeps its stunned guards down: for the partner walking in, and for me coming back (with what he stunned meanwhile)
    const held = this.isHeldByRemote(room.id) || this.keptReturn === room.id;
    if (c && (c.ver > (room.ver || 0) || held)) {
      if (this.playersIn(room.id).length > 1) this.net.applyRoom(room, c.snap, c.ver); // the partner is here: the room carries on as it is
      else if (held) this.applyKilled(room, c.snap, true);
      else this.applyKilled(room, c.snap); // nobody is here: only guards shot dead stay dead, the rest start fresh (as when playing alone)
    }
    this.net.send('renter', { room: room.id });
  };
  // from a snapshot of a room nobody is in: only the guards that were shot dead (they stay dead for a while)
  P.applyKilled = function (room, snap, stunnedToo = false) {
    if (!snap || !Array.isArray(snap.enemies) || snap.enemies.length !== room.enemies.length) return;
    snap.enemies.forEach((s, i) => {
      if (!s.bk && !(stunnedToo && s.d)) return; // (stunnedToo: a held room, see announceEnter: the stunned ones stay down as well)
      const e = room.enemies[i];
      e.dead = true;
      e.deathT = 0;
      if (s.bk) {
        e.bulletKilled = true;
        e.awayRooms = [...(s.aw || [])];
      }
    });
  };

  // The partner is drawn from the last few position updates, one per tick, so he moves smoothly.
  P.netStepRemotes = function () {
    for (const r of this.remotes.values()) {
      if (!r.q || !r.q.length) continue;
      while (r.q.length > PS_BUFFER + 2) r.q.shift(); // far behind: catch up
      if (r.started && r.q.length < 2) continue; // wait for a little more data
      const ps = r.q.shift();
      r.p.applyNet(ps);
      r.room = ps.room;
      r.started = true;
    }
  };

  // ---- per tick ------------------------------------------------------------
  // true while I wait for the viewing partner's copy of the room I just walked into
  P.syncWaiting = function () {
    const w = this.syncWait;
    if (!w) return false;
    if (!this.room || this.room.id !== w.room || performance.now() > w.until) { this.syncWait = null; return false; }
    return true;
  };

  P.netTick = function () {
    const n = this.net;
    if (!n || !n.online || !this.room) return;
    this.netT = (this.netT || 0) + 1;
    this.coopUsed = true; // (online with somebody: the run counts as a co-op run in the best scores)
    this.coopPalette();
    this.netStepRemotes();
    if (this.netT % 600 === 1) this.shareAllSeen(); // (also covers a partner who joined later)
    if (this.netT % 90 === 0) this.placePendingSeen();
    // tell the partner which room I am looking into with binoculars (he then keeps sending me that room's state even when he is alone in it)
    const looking = this.bino && this.bino.room && this.bino.room !== this.room ? this.bino.room.id : null;
    if (looking !== (this.lastLooking ?? null)) { this.lastLooking = looking; n.send('bview', { room: looking }); }
    if (this.netT % PS_EVERY === 0) n.send('ps', { ps: this.player.netState(this.room.id, this.transition > 0 || this.busy) });
    // the text window I am showing (boss text ...) is mirrored to the partner while he is in the room, so he can walk in half way through it
    const tb = this.textBox;
    if (tb && tb.share) {
      const sig = `${tb.shown}|${tb.stage}`;
      if (sig !== this.lastBoxSig || this.netT % 20 === 0) {
        this.lastBoxSig = sig;
        n.send('tbox', { room: this.room.id, lines: tb.lines, shown: tb.shown, stage: tb.stage });
      }
    } else if (this.lastBoxSig) { this.lastBoxSig = null; n.send('tbox', { room: null }); }
    const watched = this.remoteViews && [...this.remoteViews.values()].includes(this.room.id);
    if (!this.isPuppetRoom(this.room) && !this.syncWaiting() && (this.playersIn(this.room.id).length > 1 || watched)) {
      if (this.netT % STATE_EVERY === 0) n.sendRoomState(this.room);
      if (this.netT % CHECK_EVERY === 0) { n.sendRoomState(this.room); n.sendChecksum(this.room); }
    }
  };

  // The owner's view of the partner: guards hit them, bullets hit them.
  P.coopContact = function (box) {
    for (const { id, p } of this.playersIn(this.room.id)) {
      if (p === this.player || p.dead || p.invuln > 0 || p.inTrans) continue;
      if (rectsOverlap(box, p.hurtBox())) return { id, p };
    }
    return null;
  };

  // ---- incoming ------------------------------------------------------------
  P.onNetMessage = function (m) {
    if (typeof m.t === 'string' && m.t.startsWith('ar_')) return this.arenaNet(m); // the ARENA (src/arenaglue.js)
    const n = this.net;
    const here = this.room && this.room.id;
    switch (m.t) {
      case 'hello':
        if (m.proto !== PROTOCOL) n.log('different game versions');
        if (m.diff !== this.difficultyName()) n.log(`partner is on ${m.diff}`);
        break;
      case 'ps': {
        let r = this.remotes.get(m.id);
        if (!r) { r = { p: new Player(), room: null }; this.remotes.set(m.id, r); }
        if (!r.q) r.q = [];
        if (!r.started || r.room !== m.ps.room) { // first update, or he changed room: show it at once
          r.q.length = 0;
          r.p.applyNet(m.ps);
          r.room = m.ps.room;
          r.started = true;
        } else r.q.push(m.ps);
        break;
      }
      case 'camspot': coopCameraSpot(this, m); break; // a camera saw the partner
      case 'bkspawn': coopBackupSpawn(this, m); break; // the room's owner sent a backup guard
      case 'mplace': case 'mboom': case 'xplace': case 'mclear': case 'msync': // the partner's mines and explosives (src/mines.js)
        coopMineMessage(this, m.t, m, here);
        break;
      case 'renter': {
        if (m.room === here) coopMineSync(this, m.id, here); // (what I have put down in this room: he sees it too)
        const r = this.remotes.get(m.id) || { p: new Player(), room: null };
        r.room = m.room;
        this.remotes.set(m.id, r);
        // somebody walked into the room I am in: give them the room as it is now
        // (with several players only ONE answers: see stateKeeper)
        if (this.stateKeeper(m.room, m.id) !== this.myId()) break;
        if (m.room === here && !this.busy) n.send('sync', { room: here, ver: this.room.ver = (this.room.ver || 0) + 1, snap: this.roomSnap(this.room), here: true });
        // ... or the room I am only looking into with binoculars (he comes back to guards walking back to their posts): he gets it as it is
        else if (this.bino && this.bino.room && m.room === this.bino.room.id) this.bino.room.graceUntil = performance.now() + 4000, n.send('sync', { room: m.room, ver: this.bino.room.ver = (this.bino.room.ver || 0) + 1, snap: this.roomSnap(this.bino.room), here: true });
        break;
      }
      case 'rleave': {
        const r = this.remotes.get(m.id);
        if (r && r.room === m.room) r.room = null;
        this.cacheRoom(m.room, m.ver, m.snap);
        this.refreshUnwatched(); // the partner left that room: if nobody is in it, its punched guards are back
        break;
      }
      case 'rstate':
      case 'sync':
        // A 'sync' is a reply to somebody's request: it replaces my copy of the room only when the sender is in
        // the room himself (here), and - when the room is mine - only just after I walked in. Stale copies are cached.
        if (m.room === here && !this.soloRoom(here) && (m.t === 'rstate' ? this.isPuppetRoom(this.room) : (this.isPuppetRoom(this.room) || (m.here && performance.now() < (this.syncUntil || 0))))) {
          const w = m.t === 'sync' ? this.syncWait : null;
          this.syncWait = null; // his answer is here
          if (!n.applyRoom(this.room, m.snap, m.ver)) n.send('syncroom', { room: here });
          else if (w && !this.isPuppetRoom(this.room)) { // his copy is about half a round trip old, and his guards kept walking meanwhile: catch up that far so we match
            const ticks = Math.min(40, Math.round((performance.now() - w.at) / 2 / (1000 / 60)));
            for (let i = 0; i < ticks; i++) for (const e of this.room.enemies) e.update(this);
          }
        } else {
          // looking at that room through binoculars while the partner is in it: show it as the owner has it
          const seen = this.bino && m.room === this.bino.room.id && m.room !== here && (m.t === 'rstate' || m.here) && this.playersIn(m.room).length;
          if (seen) { n.applyRoom(this.bino.room, m.snap, m.ver); this.bino.room.graceUntil = 0; }
          this.cacheRoom(m.room, m.ver, m.snap);
        }
        break;
      case 'chk':
        if (m.room === here && this.isPuppetRoom(this.room) && !n.checkChecksum(this.room, m)) {
          const now = performance.now();
          if (now - (this.lastRoomAsk || 0) > 4000) { // (asking again is pointless until the answer has had time to arrive)
            this.lastRoomAsk = now;
            n.log('out of step - resyncing');
            n.send('syncroom', { room: here, to: m.id }); // only the room's owner (the one whose checksum it was) answers
          }
        }
        break;
      case 'syncroom':
        if (m.room === here && !this.isPuppetRoom(this.room)) n.send('sync', { room: here, ver: this.room.ver = (this.room.ver || 0) + 1, snap: this.roomSnap(this.room), here: true, to: m.id });
        break;
      case 'syncreq':
        // (only to the one who asked; and a room I only watch as a puppet is not mine to vouch for: the owner's copy is the true one)
        for (const r of this.rooms.values()) {
          if (r.id === here && this.isPuppetRoom(r)) continue;
          n.send('sync', { room: r.id, ver: r.ver || 0, snap: this.roomSnap(r), here: r.id === here, to: m.id });
        }
        n.send('renter', { room: here, to: m.id });
        break;
      case 'shot':
        if (m.room === here && !this.isPuppetRoom(this.room)) {
          this.bullets.push({ x: m.b.x, y: m.b.y, vx: m.b.vx, vy: m.b.vy, owner: 'player', remote: true, damage: m.b.d, life: 120, ...(m.b.lf != null ? { lift: m.b.lf } : {}) });
          if (m.loud) this.alertAllGuards();
        }
        break;
      case 'dmg':
        if (m.room === here && !this.isPuppetRoom(this.room)) {
          const e = this.room.enemies[m.i];
          if (e) e.takeDamage(this, m.dmg, m.kind);
        }
        break;
      case 'msl': // the partner's missile in flight: I only draw it (he does the steering and the hits)
        (this.remoteMissiles = this.remoteMissiles || new Map()).set(m.id, { room: m.room, x: m.x, y: m.y, dir: m.dir, at: performance.now() });
        if (m.n === 1 && m.room === here) this.sfx('missileFire');
        break;
      case 'mslend': // ... and where it exploded
        if (this.remoteMissiles) this.remoteMissiles.delete(m.id);
        if (m.room === here) { spawnMissileBlast(this, m.x, m.y); this.sfx('missileBlast'); }
        break;
      case 'bang': // the partner's explosion in a room I run: its guards hear it
        if (m.room === here && !this.isPuppetRoom(this.room)) this.alertAllGuards();
        break;
      case 'take': // the partner picked something up in a room I own: it is gone for everyone
        if (m.room === here) this.room.items = (this.room.items || []).filter((i) => i.uid !== m.uid);
        else { const r = this.rooms.get(m.room); if (r) r.items = (r.items || []).filter((i) => i.uid !== m.uid); }
        break;
      case 'share':
        this.receiveShared(m.ids || []);
        break;
      case 'pal': // a player's picked look (so the SELECT YOUR CHARACTER screen skips it)
        if (typeof m.pal === 'string') this.peerPals.set(m.id, m.pal);
        break;
      case 'bag': // the partner collected the bag: my capture stops working and I get my things back (not the transmitter)
        this.bagCollected(false);
        break;
      case 'rescue': { // the partner rescued a prisoner: the same point for me, and he is gone. A prisoner can only be rescued once: if I rescued this one too (same moment), my own point is all there is
        if ((this.flags.taken || []).includes(m.uid)) break;
        (this.flags.taken = this.flags.taken || []).push(m.uid);
        (this.flags.rescuedRooms = this.flags.rescuedRooms || []).push(m.room);
        const rm = m.room === here ? this.room : this.rooms.get(m.room);
        if (rm) rm.items = (rm.items || []).filter((i) => i.uid !== m.uid);
        const up = this.addRankPoint();
        this.ui.say(up ? `RANK ${this.rank}` : `RANK POINT ${this.rankPts}/${RANK_POINTS_PER_RANK}`, 'info', 2200, 'rank');
        break;
      }
      case 'rankstate': // player 1 tells his rank: players who joined him have exactly the same rank and points
        if (this.net.id !== 1) { this.rankPts = m.pts; this.setRank(m.rank); }
        break;
      case 'punchsfx': // the partner punched a punch door open: I hear its sound too while I am in that room
        if (m.room === here) this.sfxTrack(PUNCH_DOOR_TRACK);
        break;
      case 'dooropen': { // the partner opened a door in a room I own
        const r = m.room === here ? this.room : this.rooms.get(m.room);
        const it = r && (r.items || []).find((i) => i.uid === m.uid);
        if (it) it.open = true;
        break;
      }
      case 'grespawn': { // the partner's game respawned a shot-dead guard (it had enough room changes and nobody was there)
        const r = this.rooms.get(m.room);
        const e = r && r.enemies[m.i];
        if (e && e.bulletKilled) { e.reset(); r.ver = (r.ver || 0) + 1; }
        n.cache.delete(m.room);
        break;
      }
      case 'tbox': { // the partner's text window: shown here too while I am in that room
        if (m.room == null) { this.remoteBox = null; break; }
        const old = this.remoteBox && this.remoteBox.box;
        const box = { lines: m.lines, all: m.lines.join(''), shown: m.shown, stage: m.stage };
        if (old && m.shown > old.shown && box.all[m.shown - 1] && box.all[m.shown - 1] !== ' ') this.blipTrack(XCVR_AUDIO.blipTrack);
        this.remoteBox = { id: m.id, room: m.room, box, at: performance.now() };
        break;
      }
      case 'tpress': { // the partner pressed a button while looking at MY text window: it counts as my press (clears it for both of us)
        if (this.textBox && this.textBox.share && this.room && this.room.id === m.room) {
          const rp = (this.remotePress = this.remotePress || { act: false, dpad: false });
          rp.act = rp.act || Boolean(m.act);
          rp.dpad = rp.dpad || Boolean(m.dpad);
        }
        break;
      }
      case 'hold': // a partner stepped from a normal room into a T / I / E room (or left them): that room's stunned guards stay down meanwhile
        if (!this.remoteHolds) this.remoteHolds = new Map();
        if (m.room == null) this.remoteHolds.delete(m.id); else this.remoteHolds.set(m.id, m.room);
        this.refreshUnwatched();
        break;
      case 'bossdead': { // the partner's game beat a boss
        const list = (this.flags.bossDead = this.flags.bossDead || []);
        if (!list.includes(m.key)) list.push(m.key);
        const [rid, i] = m.key.split(':');
        for (const r of this.rooms.values()) if (String(r.id) === rid) this.applyBossDead(r);
        break;
      }
      case 'bossseen': // the partner met a boss: it is not shown again to me (once per run)
        if (!(this.flags.bossSeen || []).includes(m.key)) (this.flags.bossSeen = this.flags.bossSeen || []).push(m.key);
        break;
      case 'bview': // the partner looks into a room with binoculars
        (this.remoteViews || (this.remoteViews = new Map())).set(m.id, m.room);
        this.refreshUnwatched(); // the room he stopped looking at may be empty now
        if (m.room === here && !this.busy && this.stateKeeper(here, m.id) === this.myId()) n.send('sync', { room: here, ver: this.room.ver = (this.room.ver || 0) + 1, snap: this.roomSnap(this.room), here: true });
        break;
      case 'esfx': { // the owner's guards / dogs make a sound in a room I am in or watching with binoculars (I am a puppet there)
        if (!SHARED_SFX.includes(m.name)) break;
        const r = this.room && m.room === this.room.id ? this.room : this.bino && this.bino.room && m.room === this.bino.room.id ? this.bino.room : null;
        if (r && this.isPuppetRoom(r)) this.sfx(m.name);
        break;
      }
      case 'vs': // versus (framework): the host's lobby / match state; events to the host
        if (m.k === 'state' && m.id === 1) this.versus = VersusMatch.fromJSON(m.match);
        else if (this.versus && n.id === 1 && m.k !== 'state') { if (this.versus.apply(performance.now(), { ...m, id: m.id })) this.versusSend('state', { match: this.versus.toJSON() }); }
        break;
      case 'hstate':
        this.hostIn = Boolean(m.in);
        this.hostArena = Boolean(m.arena);
        this.arenaGuestCheck();
        break;
      case 'hreq':
        this.coopAnnounce();
        break;
      case 'pleave':
        this.remotes.delete(m.id);
        break;
      case 'joinreq':
        // (not in the middle of a room change: the save would still say the room he is leaving)
        if (n.id === 1 && this.mode === 'play' && this.room && !this.player.dead && !this.busy && this.transition <= 0 && this.fade <= 0) {
          n.send('joindata', { save: buildSave(this), at: { room: this.room.id, x: Math.round(this.player.x), y: Math.round(this.player.y) }, others: [...this.remotes.values()].filter((r) => r.room === this.room.id).map((r) => [Math.round(r.p.x), Math.round(r.p.y)]) }); // (`at`: where player 1 stands right now)
        }
        else this.coopAnnounce();
        break;
      case 'joindata':
        if (this.mode === 'title' && this.menu && this.menu.screen === 'waiting' && m.save && this.joinState && !this.joinState.busy) {
          const j = this.joinState;
          j.busy = true;
          if (m.at && m.save && m.save.room) { m.save.room.id = m.at.room; m.save.room.x = m.at.x; m.save.room.y = m.at.y; } // always beside player 1, wherever the save file says he was
          this.applySave(m.save, 0, { join: true, avoid: Array.isArray(m.others) ? m.others : [] })
            .then(() => this.ui.say('JOINED PLAYER 1', 'info', 1800, 'sys'))
            .finally(() => { j.busy = false; j.pending = false; });
        }
        break;
      case 'seen':
        this.receiveSeen(m.rooms);
        break;
      case 'trapkill': // a floor trap's black reached me
        if (m.to === n.id && !this.player.dead && !this.cheat.hp) { this.player.hp = 0; this.die(); }
        break;
      case 'hit':
        if (m.to === n.id && !this.player.dead) { if (m.pi) this.player.invuln = 0; this.player.hurt(this, m.dmg); }
        break;
    }
  };

  P.cacheRoom = function (id, ver, snap) {
    const c = this.net.cache.get(id);
    if (!c || ver >= c.ver) this.net.cache.set(id, { ver, snap });
  };
}

// The partner's text window, if I am in the room he is showing it in (the game stands still while it is up).
export function mirroredBox(world) {
  const rb = world.remoteBox;
  const here = world.bino && world.bino.room ? world.bino.room : world.room; // (looking into a room with binoculars counts as being in it)
  if (!rb || !here || rb.room !== here.id || performance.now() - rb.at > 1500) return null;
  return rb.box;
}
