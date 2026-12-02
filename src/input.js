import { KEYS, PAD, ACTIONS, actionCode } from './config.js?v=mx5fgtzh';

// the controllers; a page where the browser forbids the gamepad feature (inside a frame whose permissions policy says no) just has none
function getPads() {
  try { return typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []; } catch { return []; }
}

const DIR_KEYS = {
  [KEYS.up]: 'up',
  [KEYS.down]: 'down',
  [KEYS.left]: 'left',
  [KEYS.right]: 'right',
};

// Keys whose default browser behaviour (scrolling etc.) we suppress.
const BLOCKED = new Set([KEYS.up, KEYS.down, KEYS.left, KEYS.right, 'Space']);

function isTyping(target) {
  const tag = target && target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export class Input {
  constructor() {
    this.held = new Set(); // keys currently down
    this.edge = new Set(); // keys pressed since the last game tick
    this.order = []; // held direction keys, oldest -> newest
    this.handlers = new Map();
    this.keymap = new Map(); // physical key -> action code
    this.padmap = new Map(); // controller button index -> action code
    this.capture = null; // { type: 'key' | 'pad', cb } while OPTIONS waits for a new binding
    this.padSuppress = new Set();

    window.addEventListener('keydown', (e) => this.onDown(e));
    window.addEventListener('keyup', (e) => this.onUp(e));
    window.addEventListener('blur', () => this.clear());
  }

  // Run fn once each time `code` is pressed (not on key-repeat).
  on(code, fn) {
    this.handlers.set(code, fn);
  }

  // apply the bindings (see src/controls.js)
  setControls(c) {
    this.keymap.clear();
    this.padmap.clear();
    for (const n of Object.keys(ACTIONS)) {
      if (c.keys[n]) this.keymap.set(c.keys[n], actionCode(n));
      if (c.pad[n] !== null && c.pad[n] !== undefined) this.padmap.set(c.pad[n], actionCode(n));
    }
    this.clear();
  }

  // OPTIONS: the next key / controller button pressed is handed to cb (null = cancelled with Esc)
  beginCapture(type, cb) {
    const pads = getPads();
    const down = new Set();
    for (const p of pads) if (p && p.connected) p.buttons.forEach((b, i) => b.pressed && down.add(i));
    this.padSuppress = down;
    this.capture = { type, cb };
  }

  endCapture(value) {
    const c = this.capture;
    this.capture = null;
    this.clear();
    if (c) c.cb(value);
  }

  onDown(e) {
    if (isTyping(e.target)) return;
    if (BLOCKED.has(e.code)) e.preventDefault();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.capture) {
      e.preventDefault();
      if (e.code === 'Escape') this.endCapture(null);
      else if (this.capture.type === 'key') this.endCapture(e.code);
      return;
    }
    this.press(this.keymap.get(e.code) || e.code, e);
  }

  // a key (or a controller button acting as one) goes down
  press(code, e = { preventDefault() {} }) {
    this.held.add(code);
    this.edge.add(code);
    const dir = DIR_KEYS[code];
    if (dir) {
      this.order = this.order.filter((d) => d !== dir);
      this.order.push(dir);
    }
    const fn = this.handlers.get(code);
    if (fn) fn(e);
  }

  onUp(e) {
    this.release(this.keymap.get(e.code) || e.code);
  }

  release(code) {
    this.held.delete(code);
    const dir = DIR_KEYS[code];
    if (dir) this.order = this.order.filter((d) => d !== dir);
  }

  // Controller: called once per game tick. Buttons turn into the same action presses the keyboard
  // makes. The D-pad / left stick = arrows; Start = pause; buttons 1 / 2 also act as menu confirm / back.
  poll() {
    const pads = getPads();
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    const pressedIdx = new Set();
    if (gp) gp.buttons.forEach((b, i) => b && b.pressed && pressedIdx.add(i));
    for (const i of [...this.padSuppress]) if (!pressedIdx.has(i)) this.padSuppress.delete(i); // wait for release
    if (this.capture) {
      if (this.capture.type === 'pad') {
        for (const i of pressedIdx) {
          if (this.padSuppress.has(i) || i === PAD.start || Object.values(PAD.dpad).includes(i)) continue;
          this.padSuppress = new Set(pressedIdx);
          this.endCapture(i);
          break;
        }
      }
      return;
    }
    const want = new Set();
    if (gp) {
      const ax = (i) => gp.axes[i] || 0;
      const b = (i) => pressedIdx.has(i) && !this.padSuppress.has(i);
      if (b(PAD.dpad.up) || ax(1) < -PAD.stick) want.add(KEYS.up);
      if (b(PAD.dpad.down) || ax(1) > PAD.stick) want.add(KEYS.down);
      if (b(PAD.dpad.left) || ax(0) < -PAD.stick) want.add(KEYS.left);
      if (b(PAD.dpad.right) || ax(0) > PAD.stick) want.add(KEYS.right);
      for (const [idx, code] of this.padmap) if (b(idx)) want.add(code);
      if (b(PAD.confirm)) want.add('PadConfirm');
      if (b(PAD.back)) want.add('PadBack');
      if (b(PAD.start)) want.add('PadStart'); // pauses the game (main.js)
    }
    this.padHeld = this.padHeld || new Set();
    for (const code of want) if (!this.padHeld.has(code)) this.press(code);
    for (const code of this.padHeld) if (!want.has(code)) this.release(code);
    this.padHeld = want;
  }

  down(code) {
    return this.held.has(code);
  }

  // True once per physical key press (until the next game tick is done).
  pressed(code) {
    return this.edge.has(code);
  }

  // Held directions, oldest first -> the LAST entry is the most recently pressed.
  heldDirs() {
    return this.order.slice();
  }

  endTick() {
    this.edge.clear();
  }

  clear() {
    this.held.clear();
    this.edge.clear();
    this.order = [];
  }
}
