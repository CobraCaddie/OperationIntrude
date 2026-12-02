// ---------------------------------------------------------------------------
// Per-difficulty guard rules (see DIFFICULTIES[x].guards in config.js and README "Difficulty and guards").
//   guards: {
//     swap:   { guard: 'redguard' },                // every guard of this type becomes that type on this difficulty
//     stats:  { redguard: { walkSpeed: 0.6 } },     // numbers merged over a type's own (deep: vision: { range: 260 })
//     script: { remove: ['sleep'], removeText: ['SLEEPY', 'ASLEEP'],
//               timeScale: { wait: 0.5, face: 0.5 }, walkSpeedScale: 1.25 },   // changes to every guard script
//   }
// A single guard can also carry its own scripts per difficulty: def.scripts = { hard: [steps], extreme: [steps] }
// (data/enemies/room_N.json); that one wins over the general `script` rules.
// data/difficulty/all.json holds all of this as data (merged over config.js when the game starts):
//   { "types": { "redguard": { "base": "guard", "palette": "red", "punchesToKill": 5, "bulletsToKill": 2 } },
//     "difficulty": { "hard": { "enemyRunSpeed": 1.1, "guards": { "swap": { "guard": "redguard" } } } } }
// ---------------------------------------------------------------------------
import { RULES, DIFFICULTIES, ENEMY_TYPES, setDifficulty, clearTypeCache } from './config.js?v=mx5gra86';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (isObj(v) && isObj(a[k])) merge(a[k], v);
    else a[k] = isObj(v) ? merge({}, v) : Array.isArray(v) ? v.slice() : v;
  }
  return a;
}

// data/difficulty/all.json
export function loadDifficultyData(d) {
  if (!isObj(d)) return;
  if (isObj(d.types)) {
    for (const [id, t] of Object.entries(d.types)) {
      if (!isObj(t)) continue;
      const base = ENEMY_TYPES[t.base] || ENEMY_TYPES[id] || ENEMY_TYPES.guard;
      const { base: _b, ...own } = t;
      ENEMY_TYPES[id] = merge(JSON.parse(JSON.stringify(base)), own);
    }
  }
  if (isObj(d.difficulty)) for (const [name, over] of Object.entries(d.difficulty)) if (DIFFICULTIES[name] && isObj(over)) merge(DIFFICULTIES[name], over);
  clearTypeCache();
  setDifficulty(RULES.name); // RULES is a copy: take the new numbers
}

// the steps a guard really runs on this difficulty
export function scriptFor(def) {
  const own = def.scripts && Array.isArray(def.scripts[RULES.name]) ? def.scripts[RULES.name] : null;
  if (own) return own;
  const rule = RULES.guards && RULES.guards.script;
  if (!rule || !Array.isArray(def.script)) return def.script;
  const remove = new Set(rule.remove || []);
  const words = (rule.removeText || []).map((w) => String(w).toUpperCase());
  const ts = rule.timeScale || {};
  const wss = Number(rule.walkSpeedScale) > 0 ? Number(rule.walkSpeedScale) : 1;
  const scale = (n, k) => (n === -1 ? n : Math.max(1, Math.round(n * k)));
  const out = [];
  for (const s of def.script) {
    if (remove.has(s.op)) continue;
    if ((s.op === 'text' || s.op === 'bosstext') && words.length) {
      const txt = (s.lines || []).join(' ').toUpperCase();
      if (words.some((w) => txt.includes(w))) continue;
    }
    let c = s;
    const k = ts[s.op];
    if ((Number.isFinite(k) && k > 0 && k !== 1) || (s.op === 'walk' && wss !== 1)) {
      c = { ...s };
      if (Number.isFinite(k) && k > 0 && k !== 1) {
        c.ticks = scale(s.ticks, k);
        if (s.rand) c.rand = [scale(s.rand[0], k), scale(s.rand[1], k)];
      }
      if (s.op === 'walk' && wss !== 1) { // faster steps over the same distance
        c.speed = s.speed * wss;
        c.ticks = scale(c.ticks, 1 / wss);
        if (c.rand) c.rand = [scale(c.rand[0], 1 / wss), scale(c.rand[1], 1 / wss)];
      }
    }
    out.push(c);
  }
  return out;
}
