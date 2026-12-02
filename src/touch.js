// ---------------------------------------------------------------------------
// TOUCH CONTROLS (the GitHub demo only: index.html loads this file on a phone / tablet, or with ?touch=1; it is never imported by the game itself, so the
// full game and the single-file demo do not have it).
//   - the screen is used sideways: the game is scaled to the screen with room left and right of it for the controls (so nothing covers the game's own
//     buttons: SAVE, MENU ...). Held upright, a "turn your phone" screen is shown.
//   - a virtual controller: a D-pad on the left, 4 face buttons on the right, shoulder buttons and START / MENU at the top corners. They press the very same
//     things a real controller does (src/input.js press / release), so every menu and every setting works.
//   - menus can still be tapped: a tap on the game itself is the mouse click the game already understands. The controls are separate elements beside it.
// ---------------------------------------------------------------------------
import { KEYS, GAME_W, GAME_H, SIDE_PAD } from './config.js?v=mx5gra86';

const CW = GAME_W + SIDE_PAD * 2; // 342
const CH = GAME_H; // 192

const canvas = document.getElementById('game');
const root = document.createElement('div');
root.id = 'tc';

const css = document.createElement('style');
css.textContent = `
html,body{position:fixed;inset:0;overflow:hidden;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
canvas{touch-action:none}
#tc{position:fixed;inset:0;z-index:20;pointer-events:none;font-family:system-ui,sans-serif;touch-action:none}
#tc *{box-sizing:border-box;touch-action:none;-webkit-user-select:none;user-select:none}
#tc .c{position:absolute;pointer-events:auto;display:flex;align-items:center;justify-content:center;color:#e8eefc;border:2px solid rgba(255,255,255,.55);background:rgba(28,36,60,.5);font-weight:700;text-align:center;line-height:1;transition:background .05s}
#tc .c.on{background:rgba(255,210,63,.75);color:#111;border-color:#fff}
#tc .b{border-radius:50%}
#tc .p{border-radius:999px}
#tc small{display:block;font-size:.5em;font-weight:600;opacity:.8;margin-top:.2em;letter-spacing:.03em}
#tc .pad{position:absolute;pointer-events:auto;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(28,36,60,.4)}
#tc .pad i{position:absolute;color:rgba(255,255,255,.7);font-style:normal;font-weight:700}
#tc .pad .nub{position:absolute;border-radius:50%;background:rgba(255,255,255,.28);border:2px solid rgba(255,255,255,.6);pointer-events:none}
#tc.hide .c:not(.keep),#tc.hide .pad{display:none}
#tc .keep{opacity:.6}
#tr{position:fixed;inset:0;z-index:30;background:#05070d;color:#dfe7fb;display:none;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,sans-serif;text-align:center;gap:18px;padding:24px}
#tr .ph{width:56px;height:96px;border:4px solid #dfe7fb;border-radius:10px;animation:tcrot 2.4s ease-in-out infinite}
@keyframes tcrot{0%,20%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
`;
document.head.append(css);

// a phone should not zoom or scroll the page
{
  let m = document.querySelector('meta[name=viewport]');
  if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.append(m); }
  m.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
}

// ---- the press / release of the game's own input -------------------------------------------------------------------------
let input = null;
const waitInput = () => { input = window.__touchInput || null; if (!input) setTimeout(waitInput, 100); };
waitInput();
const down = new Map(); // key id -> codes pressed
let warned = false;
function notReady() { // the page has the controls but not the game's matching main file (an old copy kept by the browser): say so instead of doing nothing
  if (warned) return; warned = true;
  const w = document.createElement('div');
  w.style.cssText = 'position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:40;max-width:80vw;background:#7a1f1f;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:10px 14px;border-radius:8px;text-align:center;pointer-events:none';
  w.textContent = 'The controls are not connected to the game yet. If this stays, reload the page (or clear this site\'s data): an old copy of the game is cached.';
  document.body.append(w); setTimeout(() => { w.remove(); warned = false; }, 6000);
}
function pressKey(id, codes) { if (down.has(id)) return; if (!input) { notReady(); return; } down.set(id, codes); for (const c of codes) input.press(c); }
function releaseKey(id) { const codes = down.get(id); if (!codes) return; down.delete(id); if (input) for (const c of codes) input.release(c); }
function releaseAll() { for (const id of [...down.keys()]) releaseKey(id); }

// ---- the buttons ---------------------------------------------------------------------------------------------------------
// face buttons: the same numbers as a controller (A = button 1: weapon + OK in menus, B = button 2: ability + BACK in menus, X = punch, Y = use item)
const FACE = [
  { id: 'A', label: 'A', sub: 'WEAPON', codes: ['Act:shoot', 'PadConfirm'], at: [0, 1] },
  { id: 'B', label: 'B', sub: 'ABILITY', codes: ['Act:useItem', 'PadBack'], at: [1, 0] },
  { id: 'X', label: 'X', sub: 'PUNCH', codes: ['Act:punch'], at: [-1, 0] },
  { id: 'Y', label: 'Y', sub: 'ITEM', codes: ['Act:transceiver'], at: [0, -1] },
];
const mk = (cls, text, parent = root) => { const e = document.createElement('div'); e.className = cls; if (text) e.innerHTML = text; parent.append(e); return e; };

const els = { face: {}, sh: {}, top: {} };
for (const f of FACE) { const e = mk('c b', `<div>${f.label}<small>${f.sub}</small></div>`); e.dataset.k = f.id; els.face[f.id] = e; }
const SHOULD = [
  { id: 'iprev', text: 'ITEM &#9664;', codes: ['Act:itemPrev'], side: 'l', row: 0, col: 0 },
  { id: 'inext', text: 'ITEM &#9654;', codes: ['Act:itemNext'], side: 'l', row: 0, col: 1 },
  { id: 'wprev', text: '&#9664; WPN', codes: ['Act:weaponPrev'], side: 'r', row: 0, col: 0 },
  { id: 'wnext', text: 'WPN &#9654;', codes: ['Act:weaponNext'], side: 'r', row: 0, col: 1 },
  { id: 'start', text: 'START', codes: ['PadStart'], side: 'l', row: 1, col: 0, wide: true },
  { id: 'menu', text: 'MENU', codes: ['Act:menu'], side: 'r', row: 1, col: 0, wide: true },
];
for (const s of SHOULD) { const e = mk('c p', s.text); e.dataset.k = s.id; els.sh[s.id] = e; }

// the D-pad: one round area, the finger decides the direction (and can slide)
const pad = mk('pad');
['&#9650;', '&#9660;', '&#9664;', '&#9654;'].forEach((t, i) => { const e = document.createElement('i'); e.innerHTML = t; e.dataset.d = ['up', 'down', 'left', 'right'][i]; pad.append(e); });
const nub = mk('nub', '', pad);
const DIRS = { up: KEYS.up, down: KEYS.down, left: KEYS.left, right: KEYS.right };

// small buttons at the top centre: fullscreen and hide / show the controls
const fsBtn = mk('c p keep', '&#9974;');
const hideBtn = mk('c p keep', 'HIDE');
const canFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
if (!canFs) fsBtn.style.display = 'none';
document.body.append(root);

// ---- pointers ------------------------------------------------------------------------------------------------------------
const holds = new Map(); // pointerId -> button id the finger is on
function targetAt(x, y) { const e = document.elementFromPoint(x, y); const b = e && e.closest && e.closest('#tc .c'); return b && b.dataset.k ? b : null; }
function setOn(el, on) { if (el) el.classList.toggle('on', on); }
function btnCodes(k) { const f = FACE.find((q) => q.id === k) || SHOULD.find((q) => q.id === k); return f ? f.codes : null; }

function bindButton(el) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    holds.set(e.pointerId, el.dataset.k); pressKey(el.dataset.k, btnCodes(el.dataset.k)); setOn(el, true);
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch { /* none */ } }
  });
  el.addEventListener('pointermove', (e) => { // a thumb rolling from one face button to the next
    const cur = holds.get(e.pointerId); if (cur === undefined) return;
    const t = targetAt(e.clientX, e.clientY), k = t ? t.dataset.k : null;
    if (k === cur || !(FACE.some((q) => q.id === cur) && (!k || FACE.some((q) => q.id === k)))) return;
    releaseKey(cur); setOn(els.face[cur], false);
    if (k) { holds.set(e.pointerId, k); pressKey(k, btnCodes(k)); setOn(els.face[k], true); } else holds.delete(e.pointerId);
  });
  const up = (e) => { const cur = holds.get(e.pointerId); if (cur === undefined) return; holds.delete(e.pointerId); releaseKey(cur); setOn(els.face[cur] || els.sh[cur], false); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
for (const e of [...Object.values(els.face), ...Object.values(els.sh)]) bindButton(e);

// D-pad
let padPtr = null;
const padOn = new Set();
function padUpdate(e) {
  const r = pad.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const R = r.width / 2, dead = R * 0.22, len = Math.hypot(dx, dy);
  const want = new Set();
  if (len > dead) {
    const a = Math.atan2(dy, dx); // 8 ways: each direction owns a 45 degree wedge, a diagonal presses two
    const dxn = Math.cos(a), dyn = Math.sin(a), T = 0.38;
    if (dyn < -T) want.add('up'); if (dyn > T) want.add('down'); if (dxn < -T) want.add('left'); if (dxn > T) want.add('right');
  }
  for (const d of padOn) if (!want.has(d)) { releaseKey('pad' + d); padOn.delete(d); }
  for (const d of want) if (!padOn.has(d)) { pressKey('pad' + d, [DIRS[d]]); padOn.add(d); }
  const k = Math.min(len, R * 0.6) / (len || 1), n = R * 0.62;
  nub.style.width = nub.style.height = `${n}px`;
  nub.style.left = `${R + dx * k - n / 2}px`; nub.style.top = `${R + dy * k - n / 2}px`;
}
function padEnd() { padPtr = null; for (const d of [...padOn]) { releaseKey('pad' + d); padOn.delete(d); } padLayoutNub(); }
function padLayoutNub() { const R = pad.clientWidth / 2, n = R * 0.62; nub.style.width = nub.style.height = `${n}px`; nub.style.left = `${R - n / 2}px`; nub.style.top = `${R - n / 2}px`; }
pad.addEventListener('pointerdown', (e) => { e.preventDefault(); if (padPtr !== null) return; padPtr = e.pointerId; pad.setPointerCapture(e.pointerId); padUpdate(e); if (navigator.vibrate) { try { navigator.vibrate(8); } catch { /* none */ } } });
pad.addEventListener('pointermove', (e) => { if (e.pointerId === padPtr) padUpdate(e); });
pad.addEventListener('pointerup', (e) => { if (e.pointerId === padPtr) padEnd(); });
pad.addEventListener('pointercancel', (e) => { if (e.pointerId === padPtr) padEnd(); });
pad.addEventListener('contextmenu', (e) => e.preventDefault());

// fullscreen (+ sideways lock where the browser allows it) and hide / show
fsBtn.addEventListener('pointerdown', async (e) => {
  e.preventDefault();
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      await (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement);
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch { /* refused */ }
});
let hidden = false;
hideBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); hidden = !hidden; releaseAll(); padEnd(); root.classList.toggle('hide', hidden); hideBtn.textContent = hidden ? 'SHOW' : 'HIDE'; layout(); });

// ---- the turn-your-phone screen --------------------------------------------------------------------------------------------
const turn = document.createElement('div'); turn.id = 'tr';
turn.innerHTML = '<div class="ph"></div><div style="font-size:20px;font-weight:700">Turn your phone sideways</div><div style="font-size:14px;opacity:.75">The game is played in landscape</div>';
document.body.append(turn);

// ---- layout: scale the game, give the controls the room beside it ------------------------------------------------------
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
document.body.append(probe);
const px = (el, o) => { const s = el.style; for (const k of Object.keys(o)) s[k] = typeof o[k] === 'number' ? `${Math.round(o[k])}px` : o[k]; };

function layout() {
  const W = window.innerWidth, H = window.innerHeight, dpr = window.devicePixelRatio || 1;
  const portrait = H > W;
  turn.style.display = portrait ? 'flex' : 'none';
  root.style.display = portrait ? 'none' : '';
  if (portrait) { releaseAll(); padEnd(); return; }
  const cs = getComputedStyle(probe), sl = parseFloat(cs.paddingLeft) || 0, sr = parseFloat(cs.paddingRight) || 0, sb = parseFloat(cs.paddingBottom) || 0, st = parseFloat(cs.paddingTop) || 0;
  const aw = W - sl - sr, ah = H - sb - st;
  // the game: as large as fits, but leaving about a third of the screen height at each side for the controls (never below 70 % of the full size)
  const full = Math.min(aw / CW, ah / CH);
  const wantG = hidden ? 0 : 0.34 * H;
  const sA = Math.max((aw - 2 * wantG) / CW, full * 0.7); // A: the game fills the height, the controls beside it
  const bandH = hidden ? 0 : 0.37 * H;
  const sB = Math.min(full, (ah - bandH - 0.02 * H) / CH); // B (tablets, 4:3): the game on top, the controls in a band under it
  const modeB = !hidden && sB > sA * 1.02 && sA < full * 0.8;
  let s = Math.min(full, modeB ? sB : sA);
  const sd = Math.floor(s * dpr);
  if (sd >= 1 && sd / (s * dpr) >= 0.86) s = sd / dpr; // whole device pixels per game pixel where that costs little: crisp
  const cw = CW * s, chh = CH * s, u = H;
  const cx0 = sl + (aw - cw) / 2, cy0 = modeB ? st + 0.01 * H : st + (ah - chh) / 2;
  canvas.style.width = `${cw}px`; canvas.style.height = `${chh}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${cx0}px`; canvas.style.top = `${cy0}px`;
  const gL = cx0, gR = W - cx0 - cw; // the room left and right of the game (plus the notch)
  const room = modeB ? 0.5 * u : Math.max(gL - sl, gR - sr);
  const D = modeB ? Math.min(0.34 * u, Math.max(bandH - 0.04 * u, 0.2 * u)) : Math.max(0.3 * u, Math.min(0.46 * u, room - 0.02 * u)); // (side mode: fits the room beside the game, else overlaps its edge a little)
  const m = Math.max(0.04 * u, sb + 0.02 * u);
  const dl = modeB ? sl + 0.03 * u : Math.max(sl + 0.01 * u, (gL - D) / 2);
  px(pad, { width: D, height: D, left: dl, bottom: m });
  const R = D / 2;
  pad.querySelectorAll('i').forEach((i) => {
    const d = i.dataset.d, fs = D * 0.16;
    i.style.fontSize = `${fs}px`;
    px(i, d === 'up' ? { left: R - fs / 2, top: D * 0.05 } : d === 'down' ? { left: R - fs / 2, bottom: D * 0.05 } : d === 'left' ? { left: D * 0.06, top: R - fs / 2 } : { right: D * 0.06, top: R - fs / 2 });
  });
  padLayoutNub();
  const b = D * 0.34, gap = D * 0.3; // face buttons: a diamond around the centre (the mirror of the D-pad)
  const centreX = W - dl - R, centreY = H - m - R;
  for (const f of FACE) {
    const e = els.face[f.id];
    px(e, { width: b, height: b, left: centreX + f.at[0] * gap - b / 2, top: centreY + f.at[1] * gap - b / 2 });
    e.style.fontSize = `${b * 0.34}px`;
  }
  // shoulder pills + START / MENU: top corners beside the game (A), or in a row in the middle of the band under it (B)
  const ph = Math.min(0.11 * u, 44), pw = modeB ? Math.min(0.2 * u, (W - 2 * (dl + D) - 0.08 * u) / 4 - 4) : Math.max(0.13 * u, Math.min(0.2 * u, (room - 0.04 * u) / 2));
  const topY = Math.max(st + 0.03 * u, 6);
  for (const sbtn of SHOULD) {
    const e = els.sh[sbtn.id], left = sbtn.side === 'l', wide = sbtn.wide;
    let x, y, w = wide ? pw * 2 + 6 : pw;
    if (modeB) {
      const rowW = pw * 4 + 18, x0 = (W - rowW) / 2, bottom = H - m - ph * 2 - 10;
      if (wide) { w = pw * 2 + 6; x = left ? x0 : x0 + pw * 2 + 12; y = bottom + ph + 10; } else { x = x0 + (left ? 0 : pw * 2 + 12) + sbtn.col * (pw + 6); y = bottom; }
    } else {
      const x0 = left ? Math.max(sl + 0.01 * u, 4) : W - Math.max(sr + 0.01 * u, 4) - (pw * 2 + 6);
      x = wide ? x0 : x0 + sbtn.col * (pw + 6); y = topY + sbtn.row * (ph + 8);
    }
    px(e, { width: w, height: ph, left: x, top: y });
    e.style.fontSize = `${ph * 0.34}px`;
  }
  const sm = Math.min(0.09 * u, 36), ty = modeB ? H - m - ph * 2 - 10 - sm - 8 : Math.max(st + 2, 2);
  px(fsBtn, { width: sm * 1.3, height: sm, left: W / 2 - sm * 1.3 - 4, top: ty }); fsBtn.style.fontSize = `${sm * 0.5}px`;
  px(hideBtn, { width: sm * 1.9, height: sm, left: W / 2 + 4, top: ty }); hideBtn.style.fontSize = `${sm * 0.34}px`;
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);
document.addEventListener('fullscreenchange', () => setTimeout(layout, 120));
window.addEventListener('blur', () => { releaseAll(); padEnd(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); padEnd(); } });
layout();
setTimeout(layout, 400); // (after the game's own first sizing)
