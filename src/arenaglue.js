// ---------------------------------------------------------------------------
// ARENA glue: the methods added to World for the arena menus (options, the co-op READY screens), the start of a match and its end.
// The match itself is src/arenagame.js. Menu screens (src/menu.js): 'arenaopts' (player 1: READY, CHARACTER, LEVEL, WEAPONS, BOTS) and
// 'arenaguest' (the others: READY, CHARACTER). Messages (all 'ar_*', see src/arenagame.js for the ones during the match):
//   ar_lobby  player 1 -> everybody   what the lobby looks like: characters, who is ready, bots      ar_char / ar_ready  the others -> player 1
//   ar_start  player 1 -> everybody   START: the players, the bots, the characters and the level
// ---------------------------------------------------------------------------
import { ArenaGame, ARENA_CHARACTERS, ARENA_LEVEL_LIST } from './arenagame.js?v=mx86i6h2';
import { newMenu } from './menu.js?v=mx86i6h2';
import { ARENA, WEAPON_TYPES } from './arena.js?v=mx86i6h2';

const LOBBY_EVERY = 60; // ticks between the lobby repeats (changes go out at once)

export function installArena(World) {
  const P = World.prototype;

  // ---- who is on the arena screens -------------------------------------------------------------------------------
  P.arenaScreenOpen = function () { return this.mode === 'title' && Boolean(this.menu) && this.menu.screen === 'arenaopts'; };
  P.arenaChars = function () { return ARENA_CHARACTERS; };
  P.arenaMaxBots = function () { return Math.max(0, ARENA.maxPlayers - this.versusPlayerIds().length); }; // people and bots together: 4 at most

  // player 1 chose ARENA in the VERSUS menu
  P.arenaOpen = function () {
    const ids = this.versusPlayerIds();
    this.arenaLobby = { ids, chars: { [this.myId()]: 'main' }, ready: {}, bots: 0, level: 'building1', weapons: 'guns', t: 0, myChar: 'main' };
    const from = this.menu.from;
    this.menu = newMenu('arenaopts', 0);
    this.menu.from = from;
    this.coopAnnounce(); // everybody connected moves to the ready screen
    this.arenaSendLobby();
  };
  P.arenaSendLobby = function () {
    const L = this.arenaLobby;
    if (L && this.net && this.net.online && this.net.id === 1) this.net.send('ar_lobby', { chars: L.chars, ready: L.ready, bots: L.bots, level: L.level, weapons: L.weapons, ids: L.ids });
  };
  // player 1 leaves the options (BACK): the others go back to the main menu
  P.arenaClose = function () {
    this.arenaLobby = null;
    this.coopAnnounce();
    if (this.net && this.net.online && this.net.id === 1) this.net.send('ar_lobby', { closed: true });
  };

  // ---- the others: the ready screen -------------------------------------------------------------------------------
  // called when player 1 says whether he is on the arena screen, and every menu tick of a guest
  P.arenaGuestCheck = function () {
    if (!this.coopGuest() || this.mode !== 'title' || !this.menu) return;
    if (!this.hostArena) { this.arenaDismissed = false; if (this.menu.screen === 'arenaguest') { this.menu = newMenu('main', 0); this.menu.note = 'PLAYER 1 LEFT THE ARENA SCREEN'; } return; }
    if (this.arenaDismissed) return;
    if (['main', 'waiting', 'joinwarn'].includes(this.menu.screen) && !this.menu.from) {
      this.menu = newMenu('arenaguest', 0);
      this.arenaGuest = { myChar: (this.arenaGuest && this.arenaGuest.myChar) || 'main', ready: false, chars: {}, readyMap: {}, ids: [], bots: 0 };
      this.net.send('ar_char', { char: this.arenaGuest.myChar });
      this.net.send('ar_ready', { ready: false });
    }
  };
  P.arenaPeerLeft = function (id) {
    if (id === 1) { this.hostArena = false; this.arenaDismissed = false; }
    const L = this.arenaLobby;
    if (L) { delete L.chars[id]; delete L.ready[id]; for (const k of Object.keys(L.ready)) L.ready[k] = false; }
    if (this.arena) this.arena.peerLeft(id);
  };

  // ---- the option rows (menu.js calls these) ------------------------------------------------------------------------
  const cycle = (list, cur, d) => list[(Math.max(0, list.findIndex((x) => x.id === cur)) + d + list.length) % list.length].id;
  P.arenaCharLabel = function (id) { return (ARENA_CHARACTERS.find((c) => c.id === id) || ARENA_CHARACTERS[0]).label; };
  P.arenaMyChar = function () { return this.arenaLobby ? this.arenaLobby.myChar : (this.arenaGuest && this.arenaGuest.myChar) || 'main'; };
  P.arenaCycleChar = function (d = 1) {
    if (ARENA_CHARACTERS.length < 2) return;
    if (this.arenaLobby) { const L = this.arenaLobby; L.myChar = cycle(ARENA_CHARACTERS, L.myChar, d); L.chars[this.myId()] = L.myChar; this.arenaUnready(); this.arenaSendLobby(); }
    else if (this.arenaGuest) { const g = this.arenaGuest; g.myChar = cycle(ARENA_CHARACTERS, g.myChar, d); this.net.send('ar_char', { char: g.myChar }); }
  };
  P.arenaCycleLevel = function (d = 1) {
    const L = this.arenaLobby;
    if (!L || ARENA_LEVEL_LIST.length < 2) return;
    L.level = cycle(ARENA_LEVEL_LIST, L.level, d);
    this.arenaUnready(); this.arenaSendLobby();
  };
  P.arenaCycleWeapons = function (d = 1) { // GUNS -> EXPLOSIVES -> RANDOM -> FISTS ONLY (LEFT goes back)
    const L = this.arenaLobby;
    if (!L) return;
    L.weapons = cycle(WEAPON_TYPES, L.weapons, d);
    this.arenaUnready(); this.arenaSendLobby();
  };
  P.arenaCycleBots = function (d = 1) {
    const L = this.arenaLobby;
    if (!L) return;
    const max = this.arenaMaxBots();
    L.bots = (L.bots + d + max + 1) % (max + 1);
    this.arenaUnready(); this.arenaSendLobby();
  };
  P.arenaUnready = function () { const L = this.arenaLobby; if (L) { for (const k of Object.keys(L.ready)) L.ready[k] = false; } };
  P.arenaIsReady = function () {
    if (this.arenaLobby) return Boolean(this.arenaLobby.ready[this.myId()]);
    return Boolean(this.arenaGuest && this.arenaGuest.ready);
  };
  // READY: a toggle. Player 1 alone starts at once; with others the match starts when everybody is ready.
  P.arenaToggleReady = function () {
    if (this.arenaLobby) {
      const L = this.arenaLobby;
      L.ready[this.myId()] = !L.ready[this.myId()];
      this.arenaSendLobby();
    } else if (this.arenaGuest) {
      const g = this.arenaGuest;
      g.ready = !g.ready;
      g.readyAt = performance.now();
      this.net.send('ar_ready', { ready: g.ready });
    }
  };

  // each menu tick on 'arenaopts'
  P.arenaHostTick = function () {
    const L = this.arenaLobby;
    if (!L || this.matchStarting) return;
    const ids = this.versusPlayerIds();
    if (ids.join() !== L.ids.join()) { // somebody joined or left: everybody has to say READY again
      L.ids = ids;
      for (const k of Object.keys(L.chars)) if (!ids.includes(Number(k))) delete L.chars[k];
      L.chars[this.myId()] = L.myChar;
      this.arenaUnready();
      L.bots = Math.min(L.bots, this.arenaMaxBots());
      this.arenaSendLobby();
    }
    if (++L.t % LOBBY_EVERY === 0) this.arenaSendLobby();
    if (ids.every((id) => L.ready[id])) this.arenaStart();
  };
  P.arenaGuestTick = function () {
    const g = this.arenaGuest;
    if (!g || !this.net) return;
    g.t = (g.t || 0) + 1;
    if (g.t % 120 === 0) { this.net.send('ar_char', { char: g.myChar }); this.net.send('ar_ready', { ready: g.ready }); }
  };

  // ---- start and end -------------------------------------------------------------------------------------------------
  P.arenaStart = function () {
    const L = this.arenaLobby;
    if (!L || this.matchStarting) return;
    const humans = this.versusPlayerIds();
    const bots = [];
    for (let id = 1; id <= ARENA.maxPlayers && bots.length < Math.min(L.bots, ARENA.maxPlayers - humans.length); id++) if (!humans.includes(id)) bots.push(id);
    const ids = [...humans, ...bots].sort((a, b) => a - b);
    const chars = { ...L.chars };
    for (const b of bots) chars[b] = 'main';
    const cfg = { level: L.level, ids, humans, bots, chars, weapons: L.weapons || 'guns', seed: 1 + Math.floor(Math.random() * 2147483000) }; // (the seed: everybody lays out RANDOM weapons the same way)
    this.matchStarting = true;
    if (this.net && this.net.online) this.net.send('ar_start', { cfg });
    this.arenaBegin(cfg);
  };
  P.arenaBegin = async function (cfg) {
    this.matchStarting = true;
    this.menu.note = 'LOADING THE ARENA...';
    try {
      const game = new ArenaGame(this, { ...cfg, me: this.myId(), host: this.myId() === 1 });
      await game.load();
      this.arena = game;
      this.resumeOK = false;
      this.mode = 'arena';
      this.input.clear();
      this.musicCur = -1;
    } finally { this.matchStarting = false; }
  };
  P.arenaExit = function () {
    const guest = this.coopGuest();
    if (this.arena) this.arena.deathCut = 0;
    this.cancelSfx('death');
    this.music.stop(); // (the arena music must not play on in the menus)
    this.arena = null;
    this.arenaLobby = null;
    this.arenaGuest = null;
    this.arenaDismissed = true; // (a guest stays out of the ready screen until player 1 opens it again)
    this.mode = 'title';
    this.musicCur = -1;
    this.menu = guest ? newMenu('main', 0) : newMenu('versus', 0);
    this.input.clear();
    this.coopAnnounce();
  };

  // ---- messages -------------------------------------------------------------------------------------------------------
  P.arenaNet = function (m) {
    switch (m.t) {
      case 'ar_lobby': // (the others)
        if (m.closed) { this.arenaGuest = null; break; }
        if (this.arenaGuest) Object.assign(this.arenaGuest, { chars: m.chars || {}, readyMap: m.ready || {}, bots: m.bots || 0, ids: m.ids || [], level: m.level, weapons: m.weapons || 'guns' });
        if (this.arenaGuest && m.ready && m.ready[this.myId()] === false && this.arenaGuest.ready && performance.now() - (this.arenaGuest.readyAt || 0) > 1500) this.arenaGuest.ready = false; // (player 1 changed something: say READY again)
        break;
      case 'ar_char': if (this.arenaLobby && m.id !== 1) { this.arenaLobby.chars[m.id] = m.char; this.arenaSendLobby(); } break;
      case 'ar_ready': if (this.arenaLobby && m.id !== 1) { this.arenaLobby.ready[m.id] = Boolean(m.ready); this.arenaSendLobby(); } break;
      case 'ar_start': if (m.id === 1 && this.mode === 'title' && !this.arena && !this.matchStarting) this.arenaBegin(m.cfg); break;
      default: if (this.arena) this.arena.onNet(m);
    }
  };
}
