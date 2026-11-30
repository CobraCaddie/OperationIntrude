// ---------------------------------------------------------------------------
// Finds the natural loop of an NSF / KSS song: the player's memory at the start of each 60 Hz tick is hashed,
// and the first time the same memory shows up again (after a while, and not just a player sitting idle) the
// song has come round to where it was before. Returns { start, end } in seconds, or null.
// Works for players that really repeat their state; one with a free-running counter will not be found.
// ---------------------------------------------------------------------------
function hashMem(eng) {
  let h = 2166136261;
  const mem = eng.ram;
  const ig = eng.loopIgnore || []; // memory that is only scratch (the stack of the KSS player)
  let i = 0;
  const run = (to) => { for (; i < to; i++) h = Math.imul(h ^ mem[i], 16777619); };
  for (const r of ig) { run(r[0]); i = r[1]; }
  run(mem.length);
  const sr = eng.sram;
  if (sr) for (let i = 0; i < sr.length; i++) h = Math.imul(h ^ sr[i], 16777619);
  return h >>> 0;
}

export function findLoop(eng, track, maxSec = 240, minSec = 4) {
  eng.start(track, 0, 0);
  const hz = 1e6 / eng.info.speed;
  const seen = new Map();
  let prev = -1, frames = 0, found = null;
  eng.onFrame = (e) => {
    if (found) return;
    const f = e.frame;
    const h = hashMem(e);
    if (h === prev) return; // idle player: nothing changes
    prev = h;
    const at = seen.get(h);
    if (at !== undefined && f - at >= minSec * hz) { found = { start: at / hz, end: f / hz }; e.abort = true; }
    else if (at === undefined) seen.set(h, f);
    frames = f;
  };
  eng.skip(maxSec);
  eng.onFrame = null;
  return found;
}
