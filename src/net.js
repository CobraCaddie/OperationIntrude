// ---------------------------------------------------------------------------
// Co-op networking (up to 4 players). NOT finished or tested end to end.
//
// How it connects: one player runs the game from start-host.bat (the dev server also hosts a
// tiny relay on the same port, nothing online). Both players' pages open a WebSocket to
// ws://<host ip>:<port>/coop; the relay hands out the lowest free id (host = 1, guests 2-4) and passes every
// message to all the other players (or only to the one named in 'to'). The game itself runs on BOTH computers:
//
//  * Each player simulates the room they are in. If several are in the same room, the player with
//    the LOWEST id owns it: only the owner runs guard AI and bullets and sends 'rstate'
//    snapshots; the other copy shows them as puppets. A non-owner's shots / punches are sent
//    to the owner ('shot', 'dmg'), and a guard hit on a player is sent to that player ('hit').
//  * When someone leaves a room they send 'rleave' with the room's snapshot; the other side
//    keeps it, and whoever walks in later gets that state (guards already dead stay dead).
//  * Desync safeguards: every message carries a sequence number; the room owner sends a
//    checksum every ~2 s ('chk') and a mismatch triggers a full resend ('sync'); pings detect a
//    stalled link; after a dropped connection the page reconnects and both sides exchange
//    full state ('syncreq').
//  * Music is NOT synced (it is local only).
// ---------------------------------------------------------------------------
import { PROTOCOL } from './config.js?v=mx5fgtzh';
import { roomSnapshot, applyRoomSnapshot, snapshotHash } from './netstate.js?v=mx5fgtzh';

const PING_EVERY = 1000;
const STALL_AFTER = 5000;

export class Net {
  constructor(world) {
    this.world = world;
    this.ws = null;
    this.id = 0; // my id once the relay welcomes me (1 or 2)
    this.peers = new Set();
    this.status = 'offline'; // offline | connecting | online | stalled
    this.seqOut = 0;
    this.seqIn = new Map(); // peer id -> last sequence number seen
    this.url = null;
    this.rtt = 0;
    this.lastHeard = 0;
    this.pingTimer = null;
    this.retry = 0;
    this.wantOnline = false;
    this.factory = null;
    this.notes = []; // human readable log lines (latest last)
    this.cache = new Map(); // room id -> { ver, snap } last known state from the other player
    this.resyncing = 0; // rooms waiting for a full state
  }

  log(msg) {
    this.notes.push(msg);
    if (this.notes.length > 8) this.notes.shift();
    const now = performance.now();
    this.shown = this.shown || new Map();
    if (now - (this.shown.get(msg) || -1e9) < 8000) return; // the same message is only put on the screen once every 8 s
    this.shown.set(msg, now);
    this.world.ui.say(`CO-OP: ${msg}`.toUpperCase().slice(0, 60), 'info', 1800, 'sys');
  }

  get online() {
    return this.status === 'online' && this.peers.size > 0;
  }

  // ---- connection ---------------------------------------------------------
  connect(host, port) {
    this.disconnect(false);
    this.factory = null;
    this.url = `ws://${host}:${port}/coop`;
    this.wantOnline = true;
    this.open();
  }

  // the demo's co-op without a server (src/p2p.js): makeSocket() gives an object that works like a WebSocket (and cannot be re-opened)
  connectWith(makeSocket, label = 'p2p') {
    this.disconnect(false);
    this.factory = makeSocket;
    this.url = label;
    this.wantOnline = true;
    this.open();
  }

  open() {
    this.status = 'connecting';
    let ws;
    try {
      ws = this.factory ? this.factory() : new WebSocket(this.url);
    } catch (err) {
      this.log('bad address');
      this.status = 'offline';
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.lastHeard = performance.now();
      this.send('hello', { proto: PROTOCOL, diff: this.world.difficultyName() });
      this.startPing();
    };
    ws.onmessage = (e) => this.onMessage(e.data);
    ws.onclose = () => this.onClosed();
    ws.onerror = () => {};
  }

  disconnect(announce = true) {
    this.wantOnline = false;
    clearInterval(this.pingTimer);
    if (this.ws) {
      this.ws.onclose = null;
      try {
        this.ws.close();
      } catch { /* already closed */ }
    }
    this.ws = null;
    this.peers.clear();
    this.id = 0;
    this.status = 'offline';
    this.world.coopReset();
    if (announce) this.log('disconnected');
  }

  onClosed() {
    clearInterval(this.pingTimer);
    this.ws = null;
    this.peers.clear();
    this.world.coopPeersChanged();
    if (!this.wantOnline) return this.disconnect(false);
    if (this.factory) { this.log('connection lost'); return this.disconnect(false); } // (a direct link cannot be opened again by itself: new codes are needed)
    // dropped: keep playing alone and try again with a growing delay
    this.status = 'connecting';
    this.retry = Math.min(this.retry + 1, 6);
    this.log('connection lost - retrying');
    setTimeout(() => this.wantOnline && !this.ws && this.open(), 500 * 2 ** this.retry);
  }

  startPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== 1) return;
      this.send('ping', { ts: performance.now() });
      if (this.status === 'online' && this.peers.size && performance.now() - this.lastHeard > STALL_AFTER) {
        this.status = 'stalled';
        this.log('partner not responding');
      }
    }, PING_EVERY);
  }

  // ---- messages ---------------------------------------------------------------
  // Messages for everybody share one sequence number (s), so every player sees an unbroken run from each sender.
  // A message for ONE player (to) is not part of that run (the others never see it, which looked like lost data and
  // started endless resyncs with 3 or 4 players), and `to` goes first so the relay can read it without parsing the message.
  send(t, body = {}) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const { to, ...rest } = body;
    const targeted = Number.isInteger(to);
    this.ws.send(JSON.stringify({ t, id: this.id, ...(targeted ? { to } : { s: ++this.seqOut }), ...rest }));
  }

  onMessage(raw) {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return; // garbage: ignore
    }
    this.lastHeard = performance.now();
    if (this.status === 'stalled') this.status = 'online';
    const w = this.world;
    // Ordered delivery check for EVERY message from the partner (pings, pongs and hellos too: they use up
    // sequence numbers, so skipping them looked like lost data and kept triggering full resyncs that
    // overwrote rooms with stale copies).
    if (m.id && m.id !== this.id && Number.isInteger(m.s) && m.t !== 'welcome' && m.t !== 'full' && m.t !== 'peer_join' && m.t !== 'peer_leave') {
      const last = this.seqIn.get(m.id);
      if (last !== undefined && m.s > last + 1) {
        const now = performance.now();
        if (now - (this.lastGapSync || 0) > 5000) { // (a real gap is rare on a reliable link: ask for the room I am in, at most every 5 s)
          this.lastGapSync = now;
          this.log('missed data - resyncing');
          w.requestRoomSync && w.requestRoomSync();
        }
      }
      if (last === undefined || m.s > last) this.seqIn.set(m.id, m.s);
    }
    switch (m.t) {
      case 'welcome':
        this.id = m.id;
        this.status = 'online';
        for (const p of m.peers || []) this.peers.add(p);
        this.log(`connected as player ${this.id}`);
        w.coopPeersChanged();
        if (this.peers.size) this.requestFullSync();
        return;
      case 'full':
        this.log('game is full');
        return this.disconnect(false);
      case 'peer_join':
        this.peers.add(m.id);
        this.seqIn.delete(m.id);
        this.log('player joined');
        w.coopPeersChanged();
        this.send('hello', { proto: PROTOCOL, diff: w.difficultyName() });
        return;
      case 'peer_leave':
        this.peers.delete(m.id);
        w.coopPeerLeft(m.id);
        this.log('player left');
        return;
      case 'ping':
        return this.send('pong', { ts: m.ts, to: m.id }); // (only the player who pinged gets the answer)
      case 'pong':
        if (m.to !== undefined && m.to !== this.id) return;
        this.rtt = Math.max(0, Math.round(performance.now() - m.ts));
        return;
    }
    w.onNetMessage(m);
  }

  requestFullSync() {
    this.send('syncreq', { rooms: 'all' });
  }

  // ---- helpers the world uses --------------------------------------------------
  sendRoomState(room) {
    room.ver = (room.ver || 0) + 1;
    this.send('rstate', { room: room.id, ver: room.ver, snap: roomSnapshot(room, this.world) });
  }

  sendChecksum(room) {
    this.send('chk', { room: room.id, ver: room.ver || 0, hash: snapshotHash(roomSnapshot(room, this.world)) });
  }

  // Compare the owner's checksum with ours. Returns true when they match.
  checkChecksum(room, m) {
    const snap = roomSnapshot(room, this.world);
    // a puppet's guard glides towards the position of the last snapshot (nx / ny): that is the position to compare
    snap.enemies.forEach((s, i) => { const e = room.enemies[i]; if (e && e.nx != null) { s.x = e.nx; s.y = e.ny; } });
    return snapshotHash(snap) === m.hash;
  }

  applyRoom(room, snap, ver) {
    if (!applyRoomSnapshot(room, snap, this.world)) {
      this.log('room data differs on your computers');
      return false;
    }
    room.ver = Math.max(room.ver || 0, ver || 0);
    return true;
  }
}
