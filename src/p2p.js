// ---------------------------------------------------------------------------
// CO-OP WITHOUT A SERVER (the demo): players connect straight to each other (WebRTC data channels). Nothing to install, no server.
// It is the same relay protocol as the dev server (server.js, ws://host:port/coop), just run INSIDE the host's page:
//   * the HOST page is the relay: it hands out ids (host = 1, guests 2-4), announces joins / leaves and passes every message on
//     (to everybody, or only to the player named in `to`);
//   * a GUEST page talks to the host through one data channel that looks like a WebSocket to src/net.js.
// Connecting needs two short codes swapped by hand (chat, message ...): the host makes a code for each friend, the friend sends a reply
// code back. (Over the internet a public STUN server is used to find the way; on one network none is needed.)
// ---------------------------------------------------------------------------
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const CHUNK = 15000; // one data channel message stays well below the smallest limit browsers have
const MAX_PLAYERS = 4;
const MAX_MSG = 2000000; // the biggest message (characters) the relay accepts from a friend: a room sync is far smaller
const MAX_PARTS = 200;   // and the most pieces one message may come in
const RELAY_ONLY = new Set(['welcome', 'full', 'peer_join', 'peer_leave']); // only the relay itself may say these

// ---- the codes: JSON -> deflate -> base64url ----
async function pipe(bytes, stream) {
  const w = stream.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
const b64u = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function encodeCode(obj) { return b64u(await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('deflate-raw'))); }
export async function decodeCode(text) {
  const t = String(text).replace(/\s+/g, '');
  return JSON.parse(new TextDecoder().decode(await pipe(unb64u(t), new DecompressionStream('deflate-raw'))));
}

function gathered(pc, ms = 4000) { // wait until every way to reach this computer is known (or a few seconds), so one code carries them all
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const done = () => { pc.removeEventListener('icegatheringstatechange', on); clearTimeout(t); res(); };
    const on = () => { if (pc.iceGatheringState === 'complete') done(); };
    const t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', on);
  });
}

// ---- a data channel that looks like a WebSocket (and splits / joins big messages) ----
const LINK = { rx: 0, tx: 0, rtt: null, lastRx: 0, rawIn: 0, err: '', sock: null, opens: 0, calls: 0, heal: 0, openAt: 0 }; // what this page's links did: messages in / out, and the round trip of the link's own test ping (below)
function chunked(channel, onText, onAlive) {
  let parts = null, size = 0;
  // the link's own test ping (not the game's): every second each side sends \u0002p<time>, the other answers \u0002q<time>. It shows whether the channel itself works in BOTH directions, whatever the game does.
  const timer = setInterval(() => { if (channel.readyState === 'open') { try { channel.send('\u0002p' + Date.now()); } catch { /* full */ } } else if (channel.readyState === 'closed') clearInterval(timer); }, 1000);
  channel.onmessage = (e) => {
    const d = e.data;
    if (typeof d !== 'string') return;
    LINK.rx++; LINK.lastRx = Date.now();
    if (onAlive) onAlive(); // (anything arriving proves the channel is open)
    if (d.charCodeAt(0) === 2) { // the link's test ping
      LINK.rawIn++;
      if (d[1] === 'p') { try { channel.send('\u0002q' + d.slice(2)); } catch { /* full */ } } else if (d[1] === 'q') LINK.rtt = Math.max(0, Date.now() - Number(d.slice(2)));
      return;
    }
    if (d.length > MAX_MSG) return;
    if (d.charCodeAt(0) !== 1) return onText(d); // a whole message
    const m = /^\u0001(\d+)\/(\d+):/.exec(d); // a piece: \u0001 i/n : data
    if (!m) return;
    const i = Number(m[1]), n = Number(m[2]);
    if (n > MAX_PARTS || i >= n) { parts = null; return; }
    if (i === 0) { parts = []; size = 0; }
    if (!parts) return;
    size += d.length;
    if (size > MAX_MSG) { parts = null; return; } // (too big: dropped)
    parts.push(d.slice(m[0].length));
    if (i === n - 1) { const all = parts.join(''); parts = null; onText(all); }
  };
  return (text) => {
    if (channel.readyState !== 'open') return;
    LINK.tx++;
    if (text.length <= CHUNK) return channel.send(text);
    const n = Math.ceil(text.length / CHUNK);
    for (let i = 0; i < n; i++) channel.send(`\u0001${i}/${n}:${text.slice(i * CHUNK, (i + 1) * CHUNK)}`);
  };
}

class FakeSocket { // what src/net.js uses of a WebSocket
  constructor() { this._rs = 0; this.live = null; this._onopen = null; this.onmessage = null; this.onclose = null; this.onerror = null; this.sendText = () => {}; this.closer = () => {}; }
  get readyState() { return this._rs === 3 ? 3 : this.live ? this.live() : this._rs; } // (a joined link follows the real channel: it can never be stuck "connecting" while the channel is open)
  set readyState(v) { this._rs = v; }
  get onopen() { return this._onopen; }
  set onopen(f) { this._onopen = f; if (f && this.readyState === 1) queueMicrotask(() => { if (this._onopen === f) this._fireOpen(); }); } // (the channel was already open when the game attached: say so now, like a real socket that is open)
  _fireOpen() { if (this._fired) return; this._fired = true; LINK.opens++; try { if (this._onopen) this._onopen(); } catch (e) { LINK.err = String((e && e.message) || e).slice(0, 60); console.error(e); } }
  send(t) { LINK.calls++; this.sendText(t); }
  close() { if (this._rs === 3) return; this._rs = 3; try { this.closer(); } catch { /* gone */ } }
  _open() { this._rs = 1; this._fireOpen(); }
  _text(t) { if (this.onmessage) this.onmessage({ data: t }); }
  _closed() { if (this._rs === 3 && !this.onclose) return; const was = this._rs; this._rs = 3; if (was !== 3 && this.onclose) this.onclose(); }
}

// ---- the relay that lives in the host's page (the same rules as server.js) ----
export class P2pHost {
  constructor() { this.clients = new Map(); this.offers = new Set(); this.joinedAt = new Map(); this.onChange = () => {}; }
  freeId() { return [1, 2, 3, 4].find((n) => !this.clients.has(n)); }
  count() { return this.clients.size; }
  send(id, text) { const c = this.clients.get(id); if (c) { try { c.send(text); } catch { /* gone */ } } }
  join(id, c) {
    this.clients.set(id, c); this.joinedAt.set(id, Date.now());
    const others = () => [...this.clients.keys()].filter((n) => n !== id);
    this.send(id, JSON.stringify({ t: 'welcome', id, peers: others() }));
    for (const o of others()) this.send(o, JSON.stringify({ t: 'peer_join', id }));
    this.onChange();
  }
  drop(id, c) {
    if (this.clients.get(id) !== c) return;
    this.clients.delete(id);
    for (const o of this.clients.keys()) this.send(o, JSON.stringify({ t: 'peer_leave', id }));
    this.onChange();
  }
  route(from, text) {
    // a friend's message is checked before it goes on: only the shapes the game itself sends (net.js: {"t":"...","id":N,...}),
    // never the relay's own words (welcome / peer_join ...), and always with the friend's OWN id (nobody can pose as another player)
    const h = /^\{"t":"([a-z_]+)","id":(\d+)/.exec(text.slice(0, 80));
    if (!h || RELAY_ONLY.has(h[1]) || text.length > MAX_MSG) return;
    if (h[1] === 'hello' && h[2] === '0' && from !== 1 && Date.now() - (this.joinedAt.get(from) || 0) > 1500) { const others = [...this.clients.keys()].filter((n) => n !== from); this.send(from, JSON.stringify({ t: 'welcome', id: from, peers: others })); } // (a friend that still says id 0 long after joining never got its welcome: say it again)
    if (Number(h[2]) !== from) text = text.slice(0, h[0].length - h[2].length) + from + text.slice(h[0].length);
    let to = null;
    const mt = /^\{"t":"([a-z]+)","id":\d+,"to":(\d+)[,}]/.exec(text.slice(0, 80));
    if (mt && mt[1] !== 'hit' && mt[1] !== 'trapkill') to = Number(mt[2]);
    else if (!mt && text.length < 600) { try { const j = JSON.parse(text); if (Number.isInteger(j.to) && j.t !== 'hit' && j.t !== 'trapkill') to = j.to; } catch { /* pass it on */ } }
    for (const o of this.clients.keys()) if (o !== from && (to === null || to === o)) this.send(o, text);
  }
  // the host's own game talks to the relay through this (player 1)
  localSocket() {
    const ws = new FakeSocket();
    const me = { send: (t) => queueMicrotask(() => ws._text(t)) };
    LINK.sock = ws;
    ws.sendText = (t) => this.route(1, t);
    ws.closer = () => { this.drop(1, me); for (const c of [...this.clients.values()]) { try { c.close && c.close(); } catch { /* gone */ } } this.clients.clear(); queueMicrotask(() => ws._closed()); };
    queueMicrotask(() => { this.join(1, me); ws._open(); });
    return ws;
  }
  // a friend: makes the code for him; accept(replyCode) finishes it. Resolves { code, accept }
  async invite() {
    const id = this.freeId();
    if (!id || this.offers.size + this.clients.size >= MAX_PLAYERS) throw new Error('THE GAME IS FULL');
    const pc = new RTCPeerConnection({ iceServers: ICE });
    linkPc = pc;
    const ch = pc.createDataChannel('coop');
    const token = {}; this.offers.add(token);
    const me = { send: null, close: () => { try { pc.close(); } catch { /* gone */ } } };
    let joined = 0;
    const text = chunked(ch, (t) => this.route(joined, t));
    me.send = text;
    ch.onopen = () => { keepAwake(); this.offers.delete(token); joined = this.freeId() || 0; if (!joined) { me.close(); return; } this.join(joined, me); };
    const gone = () => { this.offers.delete(token); if (joined) this.drop(joined, me); joined = 0; };
    ch.onclose = gone;
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') gone(); };
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    const code = await encodeCode({ k: 'o', sdp: pc.localDescription.sdp });
    return { code, accept: async (replyCode) => { const r = await decodeCode(replyCode); if (r.k !== 'a') throw new Error('THAT IS NOT A REPLY CODE'); await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); }, cancel: () => { this.offers.delete(token); me.close(); } };
  }
  shutdown() { for (const c of [...this.clients.values()]) { try { c.close && c.close(); } catch { /* gone */ } } this.clients.clear(); }
}

// ---- what the link is doing (shown in the dialog when something is wrong) and keeping a phone awake ----
let linkPc = null; // the most recent connection made on this page
async function linkInfo(world) {
  const pc = linkPc; if (!pc) return '';
  let path = '';
  try {
    const st = await pc.getStats(); const byId = new Map(); st.forEach((r) => byId.set(r.id, r));
    st.forEach((r) => { if (r.type === 'candidate-pair' && (r.nominated || r.selected) && r.state === 'succeeded') { const l = byId.get(r.localCandidateId), m = byId.get(r.remoteCandidateId); path = ` ${(l && l.candidateType) || '?'}/${(m && m.candidateType) || '?'}`; } });
  } catch { /* no stats */ }
  const ago = LINK.lastRx ? `${Math.round((Date.now() - LINK.lastRx) / 1000)}S AGO` : 'NEVER';
  return `LINK ${pc.connectionState}${path} P2P 72F SOCK ${LINK.sock ? LINK.sock.readyState : '-'} OPENED ${LINK.opens} NET ${world && world.net ? world.net.status + (world.net.ws ? (LINK.sock && world.net.ws !== LINK.sock ? ' OTHER-SOCKET' : '') : ' NO-SOCKET') : '-'} CALLS ${LINK.calls} HEAL ${LINK.heal} TEST-PING ${LINK.rtt === null ? 'NONE' : LINK.rtt + 'MS'} IN ${LINK.rx} OUT ${LINK.tx} LAST ${ago}${LINK.err ? ' ERROR ' + LINK.err : ''}`.toUpperCase();
}
let wake = null;
async function keepAwake() { // a phone that goes to sleep stops answering: ask it to stay on while connected
  try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { /* refused */ }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && linkPc && linkPc.connectionState === 'connected') keepAwake(); });

// ---- the friend's side: the host's code in, a reply code out, and a socket for src/net.js ----
export async function joinHost(hostCode) {
  const o = await decodeCode(hostCode);
  if (o.k !== 'o') throw new Error('THAT IS NOT A HOST CODE');
  const pc = new RTCPeerConnection({ iceServers: ICE });
  linkPc = pc;
  const ws = new FakeSocket();
  pc.ondatachannel = (e) => {
    const ch = e.channel;
    let opened = false;
    const opening = () => { if (opened) return; opened = true; LINK.openAt = Date.now(); keepAwake(); ws._open(); };
    ws.live = () => (ch.readyState === 'open' ? 1 : 0);
    LINK.sock = ws;
    ws.sendText = chunked(ch, (t) => ws._text(t), opening);
    const poll = setInterval(() => { if (opened || ws._rs === 3) clearInterval(poll); else if (ch.readyState === 'open') { clearInterval(poll); opening(); } }, 300);
    ws.closer = () => { try { ch.close(); pc.close(); } catch { /* gone */ } };
    // some browsers hand over the channel already OPEN and never fire "open" for it: then the game's side of the socket must be told now, or it receives but never sends (no hello, no pings: the host sees "stalled")
    ch.onopen = opening;
    if (ch.readyState === 'open') opening();
    ch.onclose = () => ws._closed();
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') ws._closed(); };
  await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { code: await encodeCode({ k: 'a', sdp: pc.localDescription.sdp }), socket: ws };
}

// ---------------------------------------------------------------------------
// The dialog (made here, so every page that has the demo gets it): HOST / JOIN, the codes, the status.
// ---------------------------------------------------------------------------
const CSS = `
#p2p{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);z-index:50;font:13px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#dfe8ff}
#p2p[hidden]{display:none}
#p2p .box{background:#151b26;border:1px solid #4a5a82;padding:16px 18px;width:440px;max-width:94vw;max-height:94vh;overflow:auto}
#p2p h2{margin:0 0 8px;font-size:14px;color:#ffd08a}
#p2p p{margin:6px 0;color:#b8c3d9}
#p2p textarea{width:100%;height:64px;background:#0b0e13;color:#fff;border:1px solid #3a4558;padding:4px 6px;font:11px ui-monospace,Menlo,Consolas,monospace;resize:vertical;box-sizing:border-box}
#p2p .row{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
#p2p button{flex:1;padding:6px 8px;font:inherit;color:#fff;background:#2b3550;border:1px solid #4a5a82;cursor:pointer;min-width:90px}
#p2p button:disabled{opacity:.45;cursor:default}
#p2pStatus{margin-top:10px;color:#8fe3a0;min-height:18px}
#p2p .step{margin-top:10px;color:#ffd08a}
#p2p .err{color:#ff9a8a}
`;

// the joining page: the link is open but the game never started on it (it never sent anything, or still has no player number): start it by hand
function healJoiner(world) {
  const n = world.net, sk = LINK.sock;
  if (!n || !sk || sk.readyState !== 1 || !LINK.openAt || Date.now() - LINK.openAt < 3000 ) return;
  if (n.ws && n.ws !== sk) return;
  if (LINK.calls > 0 && n.id) return;
  if (Date.now() - (LINK.healAt || 0) < 3000) return;
  LINK.healAt = Date.now(); LINK.heal++;
  if (n.ws !== sk) { n.ws = sk; sk.onmessage = (e) => n.onMessage(e.data); sk.onclose = () => n.onClosed(); }
  sk._fired = false; sk._fireOpen(); // (the game's own start: hello + pings)
}

export function openP2pDialog(world, opts = {}) { // opts.onSwitch: the full game offers a way back to its WebSocket (server) dialog
  let el = document.getElementById('p2p');
  if (!el) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'p2p'; el.hidden = true;
    el.innerHTML = `<div class="box"><h2>CO-OP</h2><div id="p2pBody"></div><div id="p2pStatus"></div><div class="row"><button type="button" id="p2pOff">Disconnect</button><button type="button" id="p2pClose">Close</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('#p2pClose').onclick = () => { el.hidden = true; world.dialogOpen = false; const c = document.getElementById('game'); if (c) c.focus(); };
    el.querySelector('#p2pOff').onclick = () => { world.coopDisconnect(); if (world.p2pHost) { world.p2pHost.shutdown(); world.p2pHost = null; } show('menu'); };
    setInterval(async () => {
      const s = el.querySelector('#p2pStatus'); if (el.hidden || !s || s.dataset.err) return;
      try { healJoiner(world); } catch (e) { LINK.err = String((e && e.message) || e).slice(0, 60); }
      let t = world.net ? `${world.coopLabel()}${world.net.id ? ` - YOU ARE PLAYER ${world.net.id}` : ''}` : 'NOT CONNECTED';
      if (world.net) { const li = await linkInfo(world); if (li) t += `  [${li}]`; } // (what the link itself reports: helps when a connection misbehaves)
      s.textContent = t;
    }, 500);
  }
  el.hidden = false; world.dialogOpen = true;
  const body = el.querySelector('#p2pBody'), status = el.querySelector('#p2pStatus');
  const err = (e) => { status.dataset.err = '1'; status.className = 'err'; status.textContent = String((e && e.message) || e).toUpperCase().slice(0, 80); setTimeout(() => { delete status.dataset.err; status.className = ''; }, 4000); };
  const copy = (ta) => { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch { document.execCommand && document.execCommand('copy'); } };
  function show(what) {
    if (what === 'menu') {
      const on = Boolean(world.net && world.net.id);
      body.innerHTML = `<p>No server needed: you connect straight to your friend by swapping two short codes (in a chat, a message ...).</p>
        <p class="err" style="color:#ffd08a">A code contains your IP address: only share it with people you trust, and not in a public place.</p>
        <div class="row"><button type="button" id="p2pHost">I'M HOSTING</button><button type="button" id="p2pJoin">I'M JOINING</button></div>${opts.onSwitch ? '<div class="row"><button type="button" id="p2pSwitch">SWITCH TO ' + opts.switchLabel + '</button></div>' : ''}${on ? '<p>You are connected. Close this window to play.</p>' : ''}`;
      body.querySelector('#p2pHost').onclick = () => show('host');
      body.querySelector('#p2pJoin').onclick = () => show('join');
      if (opts.onSwitch) body.querySelector('#p2pSwitch').onclick = () => opts.onSwitch();
    } else if (what === 'host') {
      body.innerHTML = `<div class="step">1. Send this code to your friend</div><textarea id="p2pOut" readonly placeholder="making the code..."></textarea>
        <div class="row"><button type="button" id="p2pCopy" disabled>COPY CODE</button></div>
        <div class="step">2. Paste the reply code your friend sends back</div><textarea id="p2pIn" placeholder="reply code"></textarea>
        <div class="row"><button type="button" id="p2pGo" disabled>CONNECT</button><button type="button" id="p2pMore" disabled>INVITE ANOTHER PLAYER</button></div>`;
      startHosting();
    } else if (what === 'join') {
      body.innerHTML = `<div class="step">1. Paste the code your host sent you</div><textarea id="p2pIn" placeholder="host code"></textarea>
        <div class="row"><button type="button" id="p2pGo">MAKE REPLY CODE</button></div>
        <div class="step">2. Send this reply code back to the host</div><textarea id="p2pOut" readonly placeholder="(appears here)"></textarea>
        <div class="row"><button type="button" id="p2pCopy" disabled>COPY CODE</button></div>`;
      const go = body.querySelector('#p2pGo'), out = body.querySelector('#p2pOut'), cp = body.querySelector('#p2pCopy');
      cp.onclick = () => copy(out);
      go.onclick = async () => {
        go.disabled = true;
        try {
          const { code, socket } = await joinHost(body.querySelector('#p2pIn').value);
          out.value = code; cp.disabled = false;
          world.coopConnectSocket(() => socket, 'p2p');
          status.textContent = 'WAITING FOR THE HOST TO CONNECT...';
        } catch (e) { err(e); go.disabled = false; }
      };
    }
  }
  let pending = null;
  async function startHosting() {
    const out = body.querySelector('#p2pOut'), cp = body.querySelector('#p2pCopy'), go = body.querySelector('#p2pGo'), more = body.querySelector('#p2pMore'), inn = body.querySelector('#p2pIn');
    if (!world.p2pHost) {
      world.p2pHost = new P2pHost();
      world.coopConnectSocket(() => world.p2pHost.localSocket(), 'p2p');
    }
    const host = world.p2pHost;
    const invite = async () => {
      out.value = ''; inn.value = ''; cp.disabled = true; go.disabled = true; more.disabled = true;
      try {
        if (pending) pending.cancel();
        pending = await host.invite();
        out.value = pending.code; cp.disabled = false; go.disabled = false;
      } catch (e) { err(e); }
    };
    cp.onclick = () => copy(out);
    go.onclick = async () => { go.disabled = true; try { await pending.accept(inn.value); status.textContent = 'CONNECTING...'; more.disabled = false; } catch (e) { err(e); go.disabled = false; } };
    more.onclick = () => { pending = null; invite(); };
    host.onChange = () => { if (host.count() > 1) more.disabled = false; };
    invite();
  }
  show('menu');
}
