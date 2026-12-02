// ---------------------------------------------------------------------------
// BEST SCORES: the table on the title screen (BEST SCORES, LEFT / RIGHT scrolls between the pages).
//   pages:  one for each difficulty of the MAIN GAME (easy, normal, hard, extreme), then TEAM INFILTRATION and CLASH (versus).
//   main game entry: time, kills, alerts, rank (a code name), difficulty, character, and whether co-op was used at any time.
//   versus entry: the whole result of the match: you AND your opponents (score, kills, alerts, time), solo practice runs too.
// Pure logic (no DOM) so it runs in node (tools/test-scores.mjs). Saved locally: in the browser's localStorage AND, when the dev
// server runs (node server.js), in data/scores/scores.json (the two are merged when the game starts, so nothing is lost).
// The numbers (points, rank names and limits) are PLACEHOLDERS to tune once the main game can be finished. Nothing calls
// world.finishRun() yet: there is no ending in the game, so the main game table stays empty until then.
// ---------------------------------------------------------------------------
import { DIFFICULTY_ORDER, DIFFICULTIES } from './config.js?v=mx5ek3io';

export const KEEP = 10; // entries kept on every page
const LS_SCORES = 'stealthgame.scores.v1';

// points for a finished main-game run (placeholders)
export const RUN_SCORE = {
  finish: 5000,
  parSeconds: 7200, // finishing faster than this earns time points
  perSecondUnderPar: 0.5,
  noTrace: 2000, // bonus: not one kill and not one alert
  perKill: 200,
  perAlert: 100,
  difficulty: { easy: 0.8, normal: 1, hard: 1.2, extreme: 1.5 }, // multiplies the total
};
// the code names, best first: [minimum points, name]
export const RANKS = [[9000, 'GHOST'], [7500, 'VIPER'], [6000, 'FALCON'], [4500, 'PANTHER'], [3000, 'WOLF'], [1500, 'HOUND'], [500, 'MOLE'], [0, 'MOUSE']];
// the characters you can play as (only one so far); the label is what the table shows
export const CHARACTERS = { default: 'AGENT' };

export const rankFor = (points) => (RANKS.find(([min]) => points >= min) || RANKS[RANKS.length - 1])[1];
export function runPoints({ seconds, kills, alerts, difficulty }) {
  const noTrace = kills === 0 && alerts === 0;
  const base = RUN_SCORE.finish + Math.max(0, RUN_SCORE.parSeconds - seconds) * RUN_SCORE.perSecondUnderPar + (noTrace ? RUN_SCORE.noTrace : 0) - kills * RUN_SCORE.perKill - alerts * RUN_SCORE.perAlert;
  return Math.max(0, Math.round(base * (RUN_SCORE.difficulty[difficulty] ?? 1)));
}

// times read like 1:23:45, 12:03, 0:45 (the menu font has ":" now)
export function fmtTime(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '--';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`;
}

// the save file boxes: always h:mm:ss (0:00:00); anything past 9:59:59 just shows 9:59:59 (the real count keeps going)
export function fmtClock(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '--';
  const s = Math.min(Math.max(0, Math.floor(sec)), 9 * 3600 + 59 * 60 + 59);
  const two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

export function makeRunRecord({ seconds, kills, alerts, difficulty, character = 'default', coop = false, now = Date.now() }) {
  const points = runPoints({ seconds, kills, alerts, difficulty });
  return { at: now, seconds: Math.round(seconds), kills, alerts, difficulty, character, coop: Boolean(coop), points, rank: rankFor(points) };
}

// a versus match -> one table entry: every player / team with score, kills, alerts and time, and which row is "you"
export function versusEntry(match, myId, now = Date.now()) {
  const rows = match.results().map((r) => ({
    label: r.team ? r.team.toUpperCase() : `P${r.id}`, team: r.team || null, id: r.id ?? null,
    score: r.total, kills: r.kills, alerts: r.spotted, seconds: r.seconds, finished: r.finished, noTrace: r.noTrace,
    mine: r.team ? match.teamOf(myId) === r.team : r.id === myId,
  }));
  const place = rows.findIndex((r) => r.mine);
  return { at: now, mode: match.mode, solo: Boolean(match.solo), layout: match.layout || null, rows, place: place < 0 ? null : place + 1, score: place < 0 ? 0 : rows[place].score };
}

// ---- the table ---------------------------------------------------------------------------------------------
export const PAGES = [
  ...DIFFICULTY_ORDER.map((id) => ({ id, kind: 'main', label: (DIFFICULTIES[id] && DIFFICULTIES[id].label) || id.toUpperCase() })),
  { id: 'teams', kind: 'versus', label: 'TEAM INFILTRATION' },
  { id: 'clash', kind: 'versus', label: 'CLASH' },
];

export class ScoreBook {
  constructor(data = null, storage = null, mirror = false) {
    this.storage = storage;
    this.mirror = mirror; // also write data/scores/scores.json through the dev server
    this.savedAt = 0;
    this.main = {};
    this.versus = { teams: [], clash: [] };
    for (const id of DIFFICULTY_ORDER) this.main[id] = [];
    if (data && typeof data === 'object') {
      this.savedAt = Number(data.savedAt) || 0;
      for (const [k, v] of Object.entries(data.main || {})) if (Array.isArray(v)) this.main[k] = v.slice(0, KEEP);
      for (const k of Object.keys(this.versus)) if (Array.isArray((data.versus || {})[k])) this.versus[k] = data.versus[k].slice(0, KEEP);
    }
  }
  static load(storage = typeof localStorage !== 'undefined' ? localStorage : null, mirror = false) {
    let data = null;
    try { data = JSON.parse(storage && storage.getItem(LS_SCORES)); } catch { /* none saved */ }
    return new ScoreBook(data, storage, mirror);
  }
  toJSON() { return { savedAt: this.savedAt, main: this.main, versus: this.versus }; }
  save() {
    this.savedAt = Date.now();
    const text = JSON.stringify(this.toJSON());
    try { if (this.storage) this.storage.setItem(LS_SCORES, text); } catch { /* storage blocked */ }
    if (this.mirror && typeof fetch === 'function') this.writeFile(text);
  }
  // one write to the file at a time (two at once would fight over the same temporary file); the newest text goes last
  writeFile(text) {
    if (this.sending) { this.queued = text; return; }
    this.sending = true;
    fetch('/api/scores/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text })
      .catch(() => {}) // no server: the browser copy is all there is
      .finally(() => { this.sending = false; if (this.queued) { const t = this.queued; this.queued = null; this.writeFile(t); } });
  }
  // put the entries of another copy (the file on disk) into this table; nothing is lost. Returns true when something was new.
  merge(data) {
    if (!data || typeof data !== 'object') return false;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let added = false;
    const fold = (mine, theirs, cmp) => {
      for (const e of theirs || []) if (e && typeof e === 'object' && !mine.some((x) => same(x, e))) { mine.push(e); added = true; }
      mine.sort(cmp);
      if (mine.length > KEEP) mine.length = KEEP;
    };
    for (const [k, v] of Object.entries(data.main || {})) if (Array.isArray(v)) fold(this.main[k] || (this.main[k] = []), v, (a, b) => b.points - a.points || a.seconds - b.seconds || a.at - b.at);
    for (const [k, v] of Object.entries(data.versus || {})) if (Array.isArray(v)) fold(this.versus[k] || (this.versus[k] = []), v, (a, b) => b.score - a.score || a.at - b.at);
    return added;
  }
  // read data/scores/scores.json (dev server) and merge it in, then write the merged table to both places (a missing file is created)
  async loadFile() {
    try {
      const res = await fetch('data/scores/scores.json', { cache: 'no-store' });
      if (res.ok) this.merge(await res.json());
      this.save();
    } catch { /* no server: the browser copy stays as it is */ }
  }
  // the entries of a page, best first
  list(page) { return (page.kind === 'main' ? this.main[page.id] : this.versus[page.id]) || []; }

  // returns the place (1 = best) the run got, or 0 when it did not make the table
  addMain(rec) {
    const list = this.main[rec.difficulty] || (this.main[rec.difficulty] = []);
    list.push(rec);
    list.sort((a, b) => b.points - a.points || a.seconds - b.seconds || a.at - b.at);
    const place = list.indexOf(rec) + 1;
    if (list.length > KEEP) list.length = KEEP;
    this.save();
    return place <= KEEP ? place : 0;
  }
  addVersus(entry) {
    const list = this.versus[entry.mode] || (this.versus[entry.mode] = []);
    list.push(entry);
    list.sort((a, b) => b.score - a.score || a.at - b.at);
    const place = list.indexOf(entry) + 1;
    if (list.length > KEEP) list.length = KEEP;
    this.save();
    return place <= KEEP ? place : 0;
  }
  clear() { for (const k of Object.keys(this.main)) this.main[k] = []; for (const k of Object.keys(this.versus)) this.versus[k] = []; this.save(); }
}

// ---- the lines the table shows (the menu font: letters, digits and . ? ! , ' - # * % only) ---------------------------
const pad = (s, n) => String(s).slice(0, n).padEnd(n);
export const charLabel = (id) => (CHARACTERS[id] || CHARACTERS.default || String(id)).slice(0, 5);
// main game: `1 GHOST   1:23:45 K12 A03 AGENT CO-OP` (HEADER below must line up with it)
export const MAIN_HEADER = '#'.padEnd(2) + 'RANK'.padEnd(8) + 'TIME'.padEnd(9) + 'KIL ALR WHO   CO-OP';
export function mainLine(rec, i) {
  return `${pad(i + 1, 2)}${pad(rec.rank, 8)}${pad(fmtTime(rec.seconds), 9)}K${pad(rec.kills, 3)}A${pad(rec.alerts, 3)}${pad(charLabel(rec.character), 6)}${rec.coop ? 'CO-OP' : ''}`.trimEnd();
}
// versus: two lines, you and the best opponent: `1 YOU  5400 K0 A2 12M03S WIN`
export function versusLines(e, i) {
  const me = e.rows.find((r) => r.mine) || e.rows[0];
  const opp = e.rows.filter((r) => r !== me).sort((a, b) => b.score - a.score)[0] || null;
  const row = (r, name) => `${pad(name, 5)}${pad(r.score, 6)}K${pad(r.kills, 2)} A${pad(r.alerts, 2)} ${r.finished ? fmtTime(r.seconds) : 'DNF'}`;
  const win = e.solo ? 'PRACTICE' : e.place === 1 ? 'WIN' : 'LOSS';
  return [`${pad(i + 1, 2)}${row(me, 'YOU')} ${win}`, opp ? `  ${row(opp, 'THEM')}` : ''];
}
