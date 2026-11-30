// ---------------------------------------------------------------------------
// SHARED TEXTS (text editor, K). A text window (guard / boss / item pick-up text) can POINT at a shared text instead of holding its own
// words: many guards, prisoners, rations ... then show the same wording, and editing it once changes it everywhere.
//   data/text/shared.json   { "shared": { "<code>": { "label": "RATION", "lines": ["row 1", "row 2", "row 3"] } } }
// A script step keeps everything else of its own (its time, its place in the guard's script, random times ...): it only says which
// words to show.  Guard script (JSON): { "op": "text", "ticks": 120, "ref": "<code>", "lines": [...] } (lines = a copy of the shared words);
// written in a script / item text box:   text120 @<code>
// The game (src/textbox.js) always shows the CURRENT shared words, so a step that points at a code that does not exist falls back to its own lines.
// ---------------------------------------------------------------------------
export const SHARED = { texts: {}, dirty: false };

const rows3 = (l) => { const r = (Array.isArray(l) ? l : []).slice(0, 3).map(String); while (r.length < 3) r.push(''); return r; };

export function setSharedTexts(data) {
  SHARED.texts = {};
  const src = data && data.shared && typeof data.shared === 'object' ? data.shared : {};
  for (const [code, t] of Object.entries(src)) {
    if (!t || typeof t !== 'object' || !/^[a-z0-9_-]{1,40}$/.test(code)) continue;
    SHARED.texts[code] = { label: String(t.label || code), lines: rows3(t.lines) };
  }
  SHARED.dirty = false;
}
export const sharedData = () => ({ shared: SHARED.texts });
export const sharedCodes = () => Object.keys(SHARED.texts).sort((a, b) => SHARED.texts[a].label.localeCompare(SHARED.texts[b].label));
export const sharedLines = (code) => (code && SHARED.texts[code] ? SHARED.texts[code].lines.slice() : null);

// a short unique code from a name: letters, digits, - and _ (lower case)
export function makeSharedCode(label) {
  const base = String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'text';
  let code = base;
  for (let n = 2; SHARED.texts[code]; n++) code = `${base}-${n}`;
  return code;
}
