// WIND zones (item WIND, placed in the item editor): without the B.B. SUIT equipped, stepping into the zone takes the controls away and a blast carries you straight up or
// down (vertical only) at walking speed until you reach the zone's STOP AT height; you stand (no walking steps) and keep facing the way you were. With the suit equipped nothing happens.
//   item fields: X, Y = the zone's top-left corner, END X / END Y = its bottom-right corner (the editor draws the box), STOP AT = the feet height (Y) where the blast lets go,
//   SPEED = pixels per tick (empty = 1).  It works from either side: above the stop height you are carried down to it, below it you are carried up to it.
//   A blast always ends at the stop height; you must leave the zone (or have been carried out of it) before it can catch you again.
export const isWindItem = (it) => it && it.id === 'wind';
export const bbSuitOn = (world) => world.flags.equipped === 'bbsuit' && world.items.includes('bbsuit');
export const windRect = (it) => [it.x, it.y, it.bx ?? it.x + 16, it.by ?? it.y + 16];
const inside = (r, x, y) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];

// returns the vertical step (-1 / +1 times the speed) the blast makes this tick, or 0 when none is blowing. Called by the player's update before the controls are read.
export function windStep(world, p) {
  const items = (world.room.items || []).filter(isWindItem);
  if (!items.length || p.dead || world.editor) { world.wind = null; return 0; }
  if (bbSuitOn(world)) { world.wind = null; if (world.windRest) world.windRest.clear(); return 0; } // (with the suit on nothing blows, and taking it off inside the zone blows you at once)
  let w = world.wind;
  if (!w) {
    const it = items.find((q) => q.to !== undefined && inside(windRect(q), p.x, p.y) && Math.round(p.y) !== Math.round(q.to) && !(world.windRest && world.windRest.has(q)));
    if (!it) { // (a blast that ended inside its zone does not start again until you have been out of it)
      if (world.windRest) for (const q of [...world.windRest]) if (!inside(windRect(q), p.x, p.y)) world.windRest.delete(q);
      return 0;
    }
    w = world.wind = { it };
  }
  const to = w.it.to, d = to - p.y;
  if (Math.abs(d) < 0.5) { (world.windRest ??= new Set()).add(w.it); world.wind = null; return 0; }
  const sp = Math.min(Math.abs(d), w.it.speed || 1);
  return Math.sign(d) * sp;
}
