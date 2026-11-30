// LASER ELECTRICITY (ART NEW only): a mild crackle on the lasers (the goggles must be equipped, like the laser itself): soft glow, bright packets running up and down the beam, short
// flickering zigzags along it and tiny arcs jumping off the sides. Built from the same pieces as the SHOCK EFFECT (src/shock.js): white core, coloured middle, soft glow.
// Colours: LASER = the beam's own amber / red; SHOCK = the shock effect's colours (yellow, blue, red, violet, each element flashing in its own time).
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const PALS = {
  laser: { core: '#fff6ea', mid: '#ffa458', glow: 'rgba(230,60,52,' },
  yellow: { core: '#fcfcfc', mid: '#f8d800', glow: 'rgba(248,184,0,' },
  blue: { core: '#fcfcfc', mid: '#38b8f8', glow: 'rgba(60,120,252,' },
  red: { core: '#fcfcfc', mid: '#fc3820', glow: 'rgba(216,24,0,' },
  violet: { core: '#fcfcfc', mid: '#d060fc', glow: 'rgba(168,64,240,' },
};
const CYCLE = ['yellow', 'blue', 'red', 'violet'];
const pick = (mode, t, i) => (mode === 'colors' ? PALS[CYCLE[(((Math.floor(t / (1 + (i % 2))) * (i % 3 === 2 ? -1 : 1) + i) % 4) + 4) % 4]] : mode === 'yellow' ? PALS.yellow : PALS.laser);

// the helpers put a pixel at (s, c): s along the beam, c across it (0-3 = the beam, -1 / 4 = just outside)
function mk(ctx, x0, y0, v) {
  return (s, c, col, a = 1) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(Math.round(v ? x0 + c : x0 + s), Math.round(v ? y0 + s : y0 + c), 1, 1); };
}

// BEFORE the beam picture: the soft glow along both sides
export function laserGlow(ctx, t, x0, y0, x1, y1, v) {
  const L = Math.round(v ? y1 - y0 : x1 - x0), px = mk(ctx, x0, y0, v), g = PALS.laser.glow, breathe = 0.5 + 0.5 * Math.sin(t / 22);
  ctx.save();
  for (let s = 0; s < L; s++) {
    const w = 0.7 + 0.3 * Math.sin(s * 0.9 - t / 5);
    px(s, -1, g + '1)', (0.2 + 0.07 * breathe) * w); px(s, 4, g + '1)', (0.2 + 0.07 * breathe) * w);
    px(s, -2, g + '1)', 0.07 * w); px(s, 5, g + '1)', 0.07 * w);
  }
  ctx.restore();
}

// AFTER the beam picture: the electricity itself
export function laserSparks(ctx, t, x0, y0, x1, y1, v, mode = 'laser') {
  const L = Math.round(v ? y1 - y0 : x1 - x0), px = mk(ctx, x0, y0, v), f = Math.floor(t / 2);
  ctx.save();
  // packets of light running up and down the beam (two directions, two speeds), each with a short fading tail
  const nP = Math.max(1, Math.round(L / 56));
  for (let d = 0; d < 2; d++) for (let k = 0; k < nP; k++) {
    const dir = d ? -1 : 1, sp = d ? 0.7 : 1.1, id = d * 10 + k, pal = pick(mode, t, id);
    const s = Math.floor((((t * sp * dir + (k * L) / nP + d * 23) % L) + L) % L);
    for (let q = 0; q < 6; q++) { // q = 0 head ... 5 end of the tail
      const ss = s - dir * q; if (ss < 0 || ss >= L) continue;
      if (q < 2) { px(ss, 1, pal.core); px(ss, 2, pal.core); px(ss, 0, pal.mid, 0.8); px(ss, 3, pal.mid, 0.8); } else { px(ss, 1, pal.mid, 0.75 - q * 0.11); px(ss, 2, pal.mid, 0.75 - q * 0.11); }
    }
    px(s + dir * 1, -1, pal.mid, 0.45); px(s + dir * 1, 4, pal.mid, 0.45); // (a little light spills out at the head)
  }
  // short flickering zigzags along the beam
  const slots = Math.max(1, Math.floor(L / 14));
  for (let k = 0; k < slots; k++) {
    const cyc = Math.floor((f + k * 5) / 14), on = (f + k * 5) % 14 < 2 && hash(k, cyc) < 0.4;
    if (!on) continue;
    const pal = pick(mode, t, 20 + k), s0 = Math.floor(k * 14 + hash(k, cyc + 7) * 6);
    let c = hash(k, cyc + 3) < 0.5 ? 0 : 3;
    for (let i = 0; i < 9; i++) { const s = s0 + i; if (s >= L) break; if (i % 2 === 0 && i) c = c === 0 ? 3 : 0; px(s, c, pal.core); px(s, c === 0 ? -1 : 4, pal.mid, 0.6); }
  }
  // tiny arcs jumping off the sides
  const arcs = Math.max(1, Math.floor(L / 18));
  for (let k = 0; k < arcs; k++) {
    const cyc = Math.floor((f + k * 3) / 11), on = (f + k * 3) % 11 < 2 && hash(k + 40, cyc) < 0.45;
    if (!on) continue;
    const pal = pick(mode, t, 40 + k), s0 = Math.floor(hash(k + 41, cyc) * L), side = hash(k + 42, cyc) < 0.5 ? -1 : 1, len = 2 + Math.floor(hash(k + 43, cyc) * 3);
    let s = s0, c = side < 0 ? 0 : 3;
    for (let i = 0; i < len; i++) {
      c += side; s += hash(k + 44, cyc * 9 + i) < 0.5 ? 1 : -1; if (s < 0 || s >= L) break;
      px(s, c, i === len - 1 ? pal.core : pal.mid, 0.95);
    }
  }
  ctx.restore();
}
