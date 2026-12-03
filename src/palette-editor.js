// Palette editor page (palettes.html): edit / create palettes per character.
import { CHARACTERS, DIRS, FRAMES } from './config.js?v=mx86y55h';
import { loadSprites } from './assets.js?v=mx86y55h';
import { parseHex } from './palette.js?v=mx86y55h';

const $ = (id) => document.getElementById(id);
const PREVIEW_SCALE = 4;

async function fetchJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const paletteData = {};
for (const key of Object.keys(CHARACTERS).filter((k) => !CHARACTERS[k].snow)) paletteData[key] = await fetchJson(`data/palettes/${key}.json`);
const sprites = await loadSprites(paletteData);

const state = { char: Object.keys(CHARACTERS).filter((k) => !CHARACTERS[k].snow)[0], pal: 'default', hover: null, dirty: new Set() };
const setOf = () => sprites[state.char].palette;

function say(msg, kind = '') {
  const el = $('status');
  el.textContent = msg;
  el.className = kind;
}

// every distinct sprite of the current character, for the previews and pixel counts
function framesOf(char) {
  const def = CHARACTERS[char];
  const out = [];
  const seen = new Set();
  const add = (label, spr) => {
    if (spr && !seen.has(spr)) {
      seen.add(spr);
      out.push({ label, spr });
    }
  };
  for (const set of def.sets) for (const dir of DIRS) for (const f of FRAMES) add(`${set} ${dir} ${f}`, sprites[char][set][dir][f]);
  for (const [name, spr] of Object.entries(sprites[char].extra)) add(name, spr);
  return out;
}

function paintPreview() {
  const set = setOf();
  const rgb = set.rgb(state.pal);
  const root = $('preview');
  const frames = framesOf(state.char);
  if (root.children.length !== frames.length || root.dataset.char !== state.char) {
    root.innerHTML = '';
    root.dataset.char = state.char;
    for (const { label, spr } of frames) {
      const fig = document.createElement('figure');
      const c = document.createElement('canvas');
      c.width = spr.width * PREVIEW_SCALE;
      c.height = spr.height * PREVIEW_SCALE;
      const cap = document.createElement('figcaption');
      cap.textContent = label;
      fig.append(c, cap);
      root.append(fig);
    }
  }
  frames.forEach(({ spr }, i) => {
    const c = root.children[i].querySelector('canvas');
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    for (let y = 0; y < spr.height; y++) {
      for (let x = 0; x < spr.width; x++) {
        const slot = spr.idx ? spr.idx[y * spr.width + x] : 0;
        const col = rgb[slot];
        if (!col) continue;
        const dim = state.hover !== null && slot !== state.hover;
        g.fillStyle = dim ? `rgba(${col[0]},${col[1]},${col[2]},.18)` : `rgb(${col[0]},${col[1]},${col[2]})`;
        g.fillRect(x * PREVIEW_SCALE, y * PREVIEW_SCALE, PREVIEW_SCALE, PREVIEW_SCALE);
      }
    }
  });
}

function buildSlots() {
  const set = setOf();
  const root = $('slots');
  root.innerHTML = '';
  const counts = new Array(set.size()).fill(0);
  for (const { spr } of framesOf(state.char)) spr.histogram?.(set.size()).forEach((n, i) => (counts[i] += n));

  const row0 = document.createElement('div');
  row0.className = 'slot';
  row0.innerHTML = '<span class="n">0</span><span class="t"></span><span>transparent</span><span class="count"></span><span></span>';
  root.append(row0);

  for (let i = 1; i < set.size(); i++) {
    const row = document.createElement('div');
    row.className = 'slot';
    const hex = set.hex(state.pal, i);
    row.innerHTML = `<span class="n">${i}</span>
      <input type="color" value="${hex}" aria-label="slot ${i} colour">
      <input type="text" value="${hex}" size="8" maxlength="7" spellcheck="false" aria-label="slot ${i} hex">
      <span class="count">${counts[i]} px</span>
      <button type="button" title="back to the default palette's colour">reset</button>`;
    const [picker, text] = row.querySelectorAll('input');
    const apply = (value) => {
      if (!parseHex(value)) return false;
      const v = value.startsWith('#') ? value : `#${value}`;
      set.setColor(state.pal, i, v);
      picker.value = v.toLowerCase();
      text.value = v.toLowerCase();
      state.dirty.add(state.char);
      paintPreview();
      return true;
    };
    picker.addEventListener('input', () => apply(picker.value));
    text.addEventListener('change', () => {
      if (!apply(text.value)) text.value = set.hex(state.pal, i);
    });
    row.querySelector('button').addEventListener('click', () => apply(set.palettes.default[i]));
    row.addEventListener('mouseenter', () => {
      state.hover = i;
      paintPreview();
    });
    row.addEventListener('mouseleave', () => {
      state.hover = null;
      paintPreview();
    });
    root.append(row);
  }
  $('defWarn').hidden = state.pal !== 'default';
}

function fillSelects() {
  const chars = $('char');
  if (!chars.options.length) for (const key of Object.keys(CHARACTERS).filter((k) => !CHARACTERS[k].snow)) chars.add(new Option(key, key));
  chars.value = state.char;
  const pals = $('pal');
  pals.innerHTML = '';
  for (const n of setOf().names()) pals.add(new Option(n, n));
  if (!setOf().palettes[state.pal]) state.pal = 'default';
  pals.value = state.pal;
}

function refresh() {
  fillSelects();
  buildSlots();
  paintPreview();
}

$('char').addEventListener('change', () => {
  state.char = $('char').value;
  state.pal = 'default';
  refresh();
});
$('pal').addEventListener('change', () => {
  state.pal = $('pal').value;
  buildSlots();
  paintPreview();
});
$('create').addEventListener('click', () => {
  const name = $('newName').value.trim();
  if (!/^[A-Za-z0-9_-]{1,24}$/.test(name)) return say('Palette names use letters, digits, _ and - (up to 24).', 'bad');
  if (setOf().palettes[name]) return say(`"${name}" already exists.`, 'bad');
  setOf().add(name, state.pal);
  state.pal = name;
  state.dirty.add(state.char);
  $('newName').value = '';
  refresh();
  say(`Created "${name}" from the previous palette. Change its colours, then Save.`, 'ok');
});
$('del').addEventListener('click', () => {
  if (state.pal === 'default') return say('The default palette cannot be deleted.', 'bad');
  if (!confirm(`Delete palette "${state.pal}"?`)) return;
  setOf().remove(state.pal);
  state.pal = 'default';
  state.dirty.add(state.char);
  refresh();
});
$('save').addEventListener('click', async () => {
  const payload = setOf().toJSON();
  try {
    const res = await fetch(`/api/palettes/${state.char}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) throw new Error(j.error || `HTTP ${res.status}`);
    state.dirty.delete(state.char);
    setOf().added.length = 0;
    say(`Saved ${j.file}. Reload the game to use it.`, 'ok');
  } catch (err) {
    say(`Could not save: ${err.message}. Is the game server running?`, 'bad');
  }
});
window.addEventListener('beforeunload', (e) => {
  if (state.dirty.size) e.preventDefault();
});

refresh();
if (!paletteData[state.char]) say(`No data/palettes/${state.char}.json yet: showing the colours found in the sprites. Save to create it.`);
