export const DIR_VEC = {
  down: [0, 1],
  up: [0, -1],
  left: [-1, 0],
  right: [1, 0],
};

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Which of the four facing directions best matches a vector.
export function dirFromVec(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function rectsOverlap(a, b) {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}

// a bullet's 2x2 hit box: centred on the bullet, raised 1 px
export const bulletBox = (b) => [b.x - 1, b.y - 2, b.x + 1, b.y];

// Room ids: a plain number (5) is a normal room; a t in front (t5) is a truck room and an i in front (i5) is an
// interior room. Truck / interior ids are strings ('t5', 'i5'). Anything else is not a room id.
export function parseRoomId(text) {
  const s = String(text).trim().toLowerCase();
  let m = /^(\d+)$/.exec(s);
  if (m) return Number(m[1]);
  m = /^([tieajk])(\d+)$/.exec(s);
  return m ? `${m[1]}${Number(m[2])}` : null;
}
export const isRoomId = (v) => Number.isInteger(v) ? v >= 0 : typeof v === 'string' && /^[tieajk]\d+$/.test(v);
export const isSpecialRoom = (id) => typeof id === 'string';

// ---- music times: "1:30", "2:30.75", "90.5" <-> seconds ----------------------------------------
// -> seconds, or null if the text isn't a time
export function parseClock(text) {
  const t = String(text).trim();
  if (!t) return 0;
  let m = /^(\d+):([0-5]?\d)(?:\.(\d{1,3}))?$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]) + (m[3] ? Number(`0.${m[3]}`) : 0);
  m = /^(\d+)(?:\.(\d{1,3}))?$/.exec(t); // plain seconds
  if (m) return Number(m[1]) + (m[2] ? Number(`0.${m[2]}`) : 0);
  return null;
}

// seconds -> "m:ss" plus up to 3 decimals (no useless zeros): 150.75 -> "2:30.75"
export function formatClock(sec) {
  const ms = Math.max(0, Math.round((Number(sec) || 0) * 1000));
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const frac = String(ms % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${m}:${String(s).padStart(2, '0')}${frac ? `.${frac}` : ''}`;
}
