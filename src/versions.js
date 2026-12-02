// ---------------------------------------------------------------------------
// The SCRIPT and ART switches (OPTIONS). world.version = { script: 'old' | 'new', art: 'new' | 'old' } (saved in the browser).
//
// SCRIPT new: every text the game shows (guard text windows, truck text, item text, transceiver calls) is looked up in
//   data/text/new.json  { "texts": { "<the old text>": "<the new text>" } }
//   Rows are separated by \n. An empty / missing entry keeps the old text. The key is the old text exactly as written in
//   the game (upper / lower case does not matter, rows joined by \n, empty rows at the end left out).
//   `node tools/list-texts.mjs` lists every text in your data and adds the missing keys to that file for you to fill in.
//   Guard / truck / item text windows hold 3 rows of 20 letters (longer rows are cut), transceiver pages wrap by themselves.
//
// ART old: every picture under assets/sprites/ is looked up in assets/old/sprites/ first (same file name, same folder
//   layout); a picture that has no old version keeps the new one. Changing the switch reloads the pictures (see
//   World.reloadArt in main.js).
// ---------------------------------------------------------------------------
import { TEXT } from './config.js?v=mx5g0ii5';

export const VERSION = { script: 'old', art: 'new', rooms: 'new', hud: 'new' };
export function setVersion(v) {
  if (v && (v.script === 'old' || v.script === 'new')) VERSION.script = v.script;
  if (v && (v.art === 'old' || v.art === 'new')) VERSION.art = v.art;
  if (v && (v.rooms === 'old' || v.rooms === 'new')) VERSION.rooms = v.rooms;
  if (v && (v.hud === 'old' || v.hud === 'new')) VERSION.hud = v.hud;
}

export const normText = (s) => String(s).replace(/\r/g, '').split('\n').map((r) => r.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '').toUpperCase();
const norm = normText;
let table = new Map(); // normalised old text -> { key: the old text as written in the file, value: the new text }

export function setTextTable(obj) {
  table = new Map();
  const t = obj && typeof obj === 'object' && obj.texts && typeof obj.texts === 'object' ? obj.texts : {};
  for (const [k, v] of Object.entries(t)) if (typeof v === 'string' && v.trim()) table.set(norm(k), { key: k, value: v });
}
export const textTableSize = () => table.size;

// ---- the text editor (K) ----
export const newTextFor = (oldText) => { const h = table.get(norm(oldText)); return h ? h.value : ''; };
export function setNewText(oldText, value) {
  const k = norm(oldText);
  if (!String(value).trim()) table.delete(k);
  else table.set(k, { key: String(oldText).replace(/\s+$/, ''), value: String(value).replace(/\s+$/, '') });
}
// the old text was edited: its new text follows it (copied when another place still has the old wording)
export function moveNewText(oldText, changedTo, keepOld) {
  const h = table.get(norm(oldText));
  if (!h || norm(oldText) === norm(changedTo)) return;
  if (!keepOld) table.delete(norm(oldText));
  if (!table.has(norm(changedTo))) table.set(norm(changedTo), { key: String(changedTo).replace(/\s+$/, ''), value: h.value });
}
export const textTableData = () => ({ texts: Object.fromEntries([...table.values()].map((h) => [h.key, h.value])) });

// a window's rows (array) -> the rows to show
export function scriptLines(lines) {
  if (VERSION.script !== 'new' || !Array.isArray(lines)) return lines;
  const h = table.get(norm(lines.join('\n')));
  if (!h) return lines;
  const n = Math.max(TEXT.rows, lines.length); // (a 'bigtext' window keeps its 5 rows)
  const rows = h.value.split('\n').map((r) => r.slice(0, TEXT.cols)).slice(0, n);
  while (rows.length < n) rows.push('');
  return rows;
}

// a transceiver page (string) -> the page to show
export function scriptPage(page) {
  if (VERSION.script !== 'new' || typeof page !== 'string') return page;
  const h = table.get(norm(page));
  return h ? h.value : page;
}
