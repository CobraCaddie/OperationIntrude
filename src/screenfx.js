// ---------------------------------------------------------------------------
// Screen effects (OPTIONS -> GRAPHICS): LCD GRID, COMPOSITE BLUR and COLOR. They are applied by the shader in src/crt.js
// (after the UPSCALE filter, together with or without the CRT / scanlines filter). Saved together in one key.
// ---------------------------------------------------------------------------
const LS_FX = 'stealthgame.screenfx.v1';
export const FX_LISTS = {
  lcd: ['off', 'on'],
  comp: ['off', 'light', 'full'],
  tint: ['off', 'sepia', 'mono', 'amber', 'green', 'gameboy', 'cold'],
};
export const FX_LABEL = {
  off: 'OFF', on: 'ON', light: 'LIGHT', full: 'FULL',
  sepia: 'SEPIA', mono: 'MONOCHROME', amber: 'AMBER', green: 'GREEN', gameboy: 'GAME BOY', cold: 'COLD',
};
export const FX_DEFAULTS = { lcd: 'off', comp: 'off', tint: 'off' };
export function loadFx() {
  const o = { ...FX_DEFAULTS };
  try {
    const j = JSON.parse(localStorage.getItem(LS_FX) || '{}');
    for (const k of Object.keys(FX_LISTS)) if (FX_LISTS[k].includes(j[k])) o[k] = j[k];
  } catch { /* storage blocked or bad data */ }
  return o;
}
export function saveFx(o) { try { localStorage.setItem(LS_FX, JSON.stringify(o)); } catch { /* storage blocked */ } }
