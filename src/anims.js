// ---------------------------------------------------------------------------
// Animation data (the N editor, saved in data/animations/all.json).
//   offsets: { "<sprite key>": [dx, dy] }   nudges a sprite from where the game would draw it
//   ticks:   { "<animation key>": [t, ...] } how many ticks each frame of a cycle is shown
// Sprite keys:   player/<armed|unarmed>/<dir>/<stand|walk1|walk2>, player/punch/<dir>, player/punchend/<dir>,
//                player/death/<death1|death2>, guard/armed/<dir>/<stand|walk1|walk2>,
//                prop/bullet, prop/alert, prop/item/<id>
// Timing keys:   player/<set>/<dir>/walk, player/death, guard/armed/<dir>/walk, guard/armed/<dir>/run
// The game reads these through offsetOf() / cycleTicks(); the editor (setupAnimPanel in main.js) edits them.
// ---------------------------------------------------------------------------
import { PLAYER, DIRS, ENEMY_TYPES, BULLET_LIFT } from './config.js?v=mx86y55h';
import { gasFrame, GAS_TICKS } from './gas.js?v=mx86y55h';
import { ITEM_SPRITE_IDS, WEAPON_SPRITE_IDS, itemSprite, prisonerImage, PRISONER_FRAME_TICKS } from './inventory.js?v=mx86y55h';

import { ANIM_DEFAULTS } from './anim-defaults.js?v=mx86y55h';

export const ANIM = { offsets: { ...ANIM_DEFAULTS.offsets }, ticks: { ...ANIM_DEFAULTS.ticks } };
const ZERO = [0, 0];
const DEATH_DEFAULT = { ticks1: PLAYER.death.ticks1, ticks2: PLAYER.death.ticks2 };
const SPIN_DEFAULT = PLAYER.death.spin.map(([, n]) => n);

export function loadAnimData(d) {
  // the built-in values first, then whatever the saved file says on top
  ANIM.offsets = { ...ANIM_DEFAULTS.offsets, ...((d && d.offsets) || {}) };
  ANIM.ticks = { ...ANIM_DEFAULTS.ticks, ...((d && d.ticks) || {}) };
  applyDeathTicks();
}

export const offsetOf = (key) => ANIM.offsets[key] || ZERO;

export const defaultOffset = (key) => ANIM_DEFAULTS.offsets[key] || ZERO;

// (a 0,0 nudge is kept when the built-in values say otherwise, so it survives a reload)
export function setOffset(key, dx, dy) {
  if (!dx && !dy && !ANIM_DEFAULTS.offsets[key]) delete ANIM.offsets[key];
  else ANIM.offsets[key] = [dx, dy];
}

// the ticks of each frame of a cycle (the saved ones where they exist, the defaults otherwise)
export function ticksOf(key, defaults) {
  const t = ANIM.ticks[key];
  return defaults.map((d, i) => (t && Number.isInteger(t[i]) && t[i] >= 1 ? t[i] : d));
}

export function setTicks(key, values, defaults) {
  const builtIn = ANIM_DEFAULTS.ticks[key];
  if (!builtIn && values.every((v, i) => v === defaults[i])) delete ANIM.ticks[key];
  else ANIM.ticks[key] = values.slice();
  if (key === 'player/death' || key === 'player/deathspin') applyDeathTicks();
}

// which frame of a cycle is showing `t` ticks in
export function cycleIndex(t, ticks) {
  const total = ticks.reduce((a, b) => a + b, 0);
  let m = Math.floor(t) % total;
  for (let i = 0; i < ticks.length; i++) {
    if (m < ticks[i]) return i;
    m -= ticks[i];
  }
  return 0;
}

export function applyDeathTicks() {
  const [a, b] = ticksOf('player/death', [DEATH_DEFAULT.ticks1, DEATH_DEFAULT.ticks2]);
  PLAYER.death.ticks1 = a;
  PLAYER.death.ticks2 = b;
  const spin = ticksOf('player/deathspin', SPIN_DEFAULT);
  PLAYER.death.spin.forEach((s, i) => { s[1] = spin[i]; });
}

// ---- what the editor lists ------------------------------------------------------------------------------
// { id, label, anims: [{ id, label, key (timing key or null), frames: [{ key, label, ticks (default) | null,
//   draw(ctx, ax, ay, dx, dy, palette) }] }] }
const DIR_LABEL = { down: 'DOWN', up: 'UP', left: 'LEFT', right: 'RIGHT' };

const spriteFrame = (get, key, label, ticks, place) => ({
  key,
  label,
  ticks,
  draw(ctx, ax, ay, dx, dy, pal = 'default') {
    const s = get();
    if (!s) return false;
    const c = s.canvas ? s.canvas(pal) : s;
    const [px, py] = place(s, ax, ay);
    ctx.drawImage(c, Math.round(px) + dx, Math.round(py) + dy);
    return true;
  },
});
const feet = (extraY = 0) => (s, ax, ay) => [ax - s.width / 2, ay - s.height + extraY];

export function buildCatalog(world) {
  const S = world.sprites;
  const out = [];

  const addPlayer = (id, label, pre, root) => {
  const player = { id, label, anims: [] };
  for (const set of ['unarmed', 'armed']) {
    for (const dir of DIRS) {
      const base = `${pre}/${set}/${dir}`;
      const sp = (f) => () => root()[set][dir][f];
      const put = feet(PLAYER.drawOffsetY);
      player.anims.push({ id: `${set}_stand_${dir}`, label: `${set} stand ${DIR_LABEL[dir]}`, key: null,
        frames: [spriteFrame(sp('stand'), `${base}/stand`, 'stand', null, put)] });
      player.anims.push({ id: `${set}_walk_${dir}`, label: `${set} walk ${DIR_LABEL[dir]}`, key: `player/${set}/${dir}/walk`, loop: true,
        frames: [spriteFrame(sp('walk1'), `${base}/walk1`, 'walk 1', PLAYER.walkFrameTicks, put), spriteFrame(sp('walk2'), `${base}/walk2`, 'walk 2', PLAYER.walkFrameTicks, put)] });
    }
  }
  for (const dir of DIRS) {
    player.anims.push({ id: `punch_${dir}`, label: `punch ${DIR_LABEL[dir]} (timing: difficulty)`, key: null,
      frames: [
        spriteFrame(() => root().extra[`punch_${dir}`], `${pre}/punch/${dir}`, 'fist out', null, feet(PLAYER.drawOffsetY)),
        spriteFrame(() => root().unarmed[dir].walk1, `${pre}/punchend/${dir}`, 'last tick', null, feet(PLAYER.drawOffsetY)),
      ] });
  }
  player.anims.push({ id: 'deathspin', label: 'death: turning around', key: 'player/deathspin',
    frames: PLAYER.death.spin.map(([dir], i) => spriteFrame(() => root().unarmed[dir].stand, `${pre}/unarmed/${dir}/stand`, `turn ${DIR_LABEL[dir]}`, SPIN_DEFAULT[i], feet(PLAYER.drawOffsetY))) });
  player.anims.push({ id: 'death', label: 'death 1 and 2', key: 'player/death',
    frames: [
      spriteFrame(() => root().extra.death1, `${pre}/death/death1`, 'death 1', DEATH_DEFAULT.ticks1, feet(PLAYER.drawOffsetY)),
      spriteFrame(() => root().extra.death2, `${pre}/death/death2`, 'death 2', DEATH_DEFAULT.ticks2, feet(PLAYER.drawOffsetY)),
    ] });
  out.push(player);
  };
  addPlayer('player', 'PLAYER', 'player', () => S.player);
  addPlayer('boss', 'THE LAST BOSS (timing = the player\'s)', 'boss', () => (S.player.variants && S.player.variants.boss) || S.player);

  const T = ENEMY_TYPES.guard;
  const guard = { id: 'guard', label: 'GUARD', anims: [] };
  for (const dir of DIRS) {
    const base = `guard/armed/${dir}`;
    const sp = (f) => () => S.guard.armed[dir][f];
    guard.anims.push({ id: `stand_${dir}`, label: `stand ${DIR_LABEL[dir]}`, key: null, frames: [spriteFrame(sp('stand'), `${base}/stand`, 'stand', null, feet())] });
    guard.anims.push({ id: `walk_${dir}`, label: `walk ${DIR_LABEL[dir]}`, key: `${base}/walk`, loop: true,
      frames: [spriteFrame(sp('walk1'), `${base}/walk1`, 'walk 1', T.walkAnimTicks, feet()), spriteFrame(sp('walk2'), `${base}/walk2`, 'walk 2', T.walkAnimTicks, feet())] });
    guard.anims.push({ id: `run_${dir}`, label: `run ${DIR_LABEL[dir]}`, key: `${base}/run`, loop: true,
      frames: [spriteFrame(sp('walk1'), `${base}/walk1`, 'run 1', T.runAnimTicks, feet()), spriteFrame(sp('walk2'), `${base}/walk2`, 'run 2', T.runAnimTicks, feet())] });
  }
  out.push(guard);

  const roller = { id: 'roller', label: 'ROLLER', anims: [{ id: 'roll', label: 'roller (01 and 02 alternate)', key: 'roller/anim', loop: true,
    frames: [1, 2].map((n) => spriteFrame(() => S.roller && S.roller.frames[n - 1], `roller/0${n}`, `roller 0${n}`, ENEMY_TYPES.roller.animTicks, (s, ax, ay) => [ax - s.width / 2, ay - s.height])) }] };
  out.push(roller);

  const props = { id: 'props', label: 'BULLETS / ITEMS', anims: [] };
  props.anims.push({ id: 'bullet', label: 'bullet', key: null,
    frames: [spriteFrame(() => S.ui && S.ui.bullet, 'prop/bullet', 'bullet', null, (s, ax, ay) => [ax - 1, ay - BULLET_LIFT - 1])] });
  props.anims.push({ id: 'alert', label: 'alert icon (beside the guard)', key: null,
    frames: [spriteFrame(() => S.ui && S.ui.alert, 'prop/alert', 'alert icon', null, (s, ax, ay) => [ax + 8 + 4, ay - 32])] });
  for (const id of [...ITEM_SPRITE_IDS, ...WEAPON_SPRITE_IDS.filter((w) => !ITEM_SPRITE_IDS.includes(w))]) {
    if (id === 'prisoner') { // three pictures, each with its own offset (01 keeps the old key prop/item/prisoner)
      const put = (s, ax, ay) => [ax - s.width / 2, ay - s.height + 4];
      props.anims.push({ id: 'item_prisoner', label: 'floor item: prisoner (01, 02, rescued 03)', key: null, loop: true,
        frames: [1, 2, 3].map((n) => spriteFrame(() => prisonerImage(n, 'default'), n === 1 ? 'prop/item/prisoner' : `prop/item/prisoner${n}`, n === 3 ? 'rescued 03' : `stand 0${n}`, n === 3 ? null : PRISONER_FRAME_TICKS, put)) });
      continue;
    }
    props.anims.push({ id: `item_${id}`, label: `floor item: ${id}`, key: null,
      frames: [spriteFrame(() => itemSprite(id), `prop/item/${id}`, id, null, (s, ax, ay) => [ax - s.width / 2, ay - s.height + 4])] });
  }
  props.anims.push({ id: 'gas', label: 'gas cloud (gone, small 01, big 02: each cloud cycles)', key: 'prop/gas', loop: true,
    frames: [0, 1, 2].map((n) => spriteFrame(() => (n ? gasFrame(n) : null), `prop/gas${n}`, n ? `gas 0${n}` : 'gone', GAS_TICKS, (s, ax, ay) => [ax - s.width / 2, ay - s.height])) });
  out.push(props);
  return out;
}
