// Turns a plain-text training plan (the "Notes" format) into days and
// exercise items. Pure: text in, data out — no database, no DOM.
//
//   MONDAY – Muscle-up + Pull
//   Weighted pull-up | 4x5 | +10 kg | 150s
//
// Anything it isn't sure of is returned with status 'question' (needs a
// decision on the review screen) or 'unreadable' (couldn't be read at all).
// planToText writes a program back in the same format; keep the two in step
// (checked by the round trip on plan-import-test.html).
import { MODES, MUSCLES, startingTarget } from './util.js';

export const DEFAULT_RUNG = 'Bodyweight';

export const FORMAT_EXAMPLE = `MONDAY – Pull
Weighted pull-up | 4x5 | +10 kg | 150s
EZ-bar curl | 3x8-10 | 20 kg | 75s
Band-assisted muscle-up | 2x2 | Medium band | 150s
Tuck front lever hold | 4x8s | BW | 80s

THURSDAY – Legs
Back squat | 4x5 | 50 kg | 2 min
Bulgarian split squat | 2x8/leg | 16 kg per hand | 90s
Single-leg calf raise | 3x15/leg | BW | -`;

const WEEKDAY = /^(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(day|nesday|sday|urday|rsday)?\b\.?/i;
const DAY_N = /^day\s*\d+\b/i;
const PER_SIDE = ['side', 'leg', 'arm', 'hand'];

// Case- and punctuation-insensitive key: "Weighted Pull-up" = "weighted pullup".
export function normalizeName(name) {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanLine(raw) {
  return raw
    .replace(/[×✕✖]/g, 'x')
    .replace(/[–—−]/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function dayName(header) {
  let rest = header;
  const wd = rest.match(WEEKDAY) || rest.match(DAY_N);
  if (wd) rest = rest.slice(wd[0].length);
  rest = rest.replace(/^[\s\-:·.,/]+/, '').trim();
  if (rest) return rest;
  return capitalize(header.replace(/[\s\-:·.,]+$/, '').toLowerCase());
}

// "Planche lean (check set)" → { name: 'Planche lean', note: 'check set' }
function splitNote(rawName) {
  const notes = [];
  const name = rawName.replace(/\(([^)]*)\)/g, (_, n) => { if (n.trim()) notes.push(n.trim()); return ' '; })
    .replace(/\s+/g, ' ').trim();
  return { name, note: notes.length ? notes.join(', ') : null };
}

function durationSeconds(text) {
  let m = text.match(/^(\d+(?:[.,]\d+)?)\s*(s|sec|secs|second|seconds)$/i);
  if (m) return Math.round(Number(m[1].replace(',', '.')));
  m = text.match(/^(\d+(?:[.,]\d+)?)\s*(m|min|mins|minute|minutes)$/i);
  if (m) return Math.round(Number(m[1].replace(',', '.')) * 60);
  m = text.match(/^(\d+):(\d{2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return null;
}

// One "per-set" target: "5", "8-10", "40s", "5 min", "8/side", "10 attempts".
function parseTarget(text) {
  const t = text.trim();
  const duration = durationSeconds(t);
  if (duration !== null && duration > 0) return { duration };

  const m = t.match(/^(\d+)(?:\s*-\s*(\d+))?\s*(?:(?:\/|per\s+|each\s+)\s*(side|leg|arm|hand)s?)?\s*(attempts?|reps?)?$/i);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : null;
  if (lo <= 0 || (hi !== null && hi < lo)) return null;
  return {
    reps: lo,
    repsMax: hi !== null && hi > lo ? hi : null,
    perSide: m[3] ? m[3].toLowerCase() : null,
    note: m[4] && /^attempt/i.test(m[4]) ? 'attempts' : null
  };
}

// "4x5" → { sets: 4, target }. "3x8s + 10" → combo of two targets (second inherits the sets).
function parseScheme(text) {
  const parts = text.split('+').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0 || parts.length > 2) return null;
  const pieces = [];
  let lastSets = null;
  for (const p of parts) {
    const m = p.match(/^(?:(\d+)\s*x\s*)?(.+)$/i);
    const sets = m[1] ? Number(m[1]) : lastSets;
    if (!sets || sets <= 0) return null;
    const target = parseTarget(m[2]);
    if (!target) return null;
    pieces.push({ sets, ...target });
    lastSets = sets;
  }
  return pieces;
}

// Load column → kind: 'weight' | 'bw' | 'band' | 'unknown' | 'none'
function parseLoad(text) {
  const t = (text || '').trim();
  if (!t || t === '-') return { kind: 'none', text: t };
  const lower = t.toLowerCase();
  if (/^(bw|body ?weight)$/.test(lower)) return { kind: 'bw', text: t };
  const level = t.match(/^(?:bw|body ?weight)\s*[-:·]\s*(.+)$/i);
  if (level) return { kind: 'bw', text: t, rung: level[1].trim() };
  if (/band/.test(lower)) return { kind: 'band', text: t, rung: capitalize(t) };
  const m = t.match(/^(\+)?\s*(\d+(?:[.,]\d+)?)\s*(kg|kgs|kilo|kilos)?\b\s*(.*)$/i);
  if (m && !/^(lb|lbs|pound)/i.test(m[4])) {
    const extra = m[4].replace(/^[,·-]\s*/, '').trim().toLowerCase();
    const notes = [];
    if (m[1]) notes.push('added');
    if (extra) notes.push(extra);
    return { kind: 'weight', text: t, weight: Number(m[2].replace(',', '.')), loadNote: notes.length ? notes.join(', ') : null };
  }
  return { kind: 'unknown', text: t };
}

function parseRest(text) {
  const t = (text || '').trim();
  if (!t) return { ok: true, restSeconds: null };
  if (/^(-+|none|no rest|0)$/i.test(t)) return { ok: true, restSeconds: 0 };
  if (/^\d+$/.test(t)) return { ok: true, restSeconds: Number(t) };
  const d = durationSeconds(t);
  if (d !== null) return { ok: true, restSeconds: d };
  return { ok: false, restSeconds: null };
}

// Mode rule (in this order): a duration → skill-hold; a kg number → weighted;
// BW or band → bodyweight-progression; anything else → weighted, weight unknown.
function buildItem(name, note, piece, load, rest) {
  const notes = [note, piece.note].filter(Boolean);
  const item = {
    name,
    note: notes.length ? notes.join(', ') : null,
    sets: piece.sets,
    restSeconds: rest.restSeconds,
    perSide: piece.perSide ?? null,
    repsMax: piece.repsMax ?? null,
    loadNote: null,
    loadText: load.text || null,
    questions: []
  };

  if (piece.duration) {
    item.mode = MODES.SKILL_HOLD;
    item.targetDuration = piece.duration;
    item.targetRung = load.rung || DEFAULT_RUNG;
    if (load.kind === 'weight' || load.kind === 'unknown') item.loadNote = load.text;
  } else if (load.kind === 'weight') {
    item.mode = MODES.WEIGHTED;
    item.reps = piece.reps;
    item.weight = load.weight;
    item.loadNote = load.loadNote;
  } else if (load.kind === 'bw' || load.kind === 'band') {
    item.mode = MODES.BODYWEIGHT_PROGRESSION;
    item.targetReps = piece.reps;
    item.targetRung = load.rung || DEFAULT_RUNG;
  } else {
    item.mode = MODES.WEIGHTED;
    item.reps = piece.reps;
    item.weight = null;
    item.loadNote = load.kind === 'unknown' ? load.text : null;
    item.questions.push({
      kind: 'weight',
      text: load.kind === 'unknown'
        ? `${name}: what weight is "${load.text}"?`
        : `${name}: what weight? (no load was written)`
    });
  }
  if (!rest.ok) item.questions.push({ kind: 'rest', text: `${name}: couldn't read the rest time — use the default?` });
  return item;
}

export function parsePlan(text) {
  const days = [];
  const lines = (text || '').split(/\r?\n/);
  let current = null;

  lines.forEach((raw, i) => {
    const line = cleanLine(raw);
    if (!line) return;

    if (!line.includes('|')) {
      current = { name: dayName(line), header: line, entries: [] };
      days.push(current);
      return;
    }

    if (!current) {
      current = { name: `Day ${days.length + 1}`, header: null, entries: [] };
      days.push(current);
    }

    const entry = { lineNo: i + 1, line: raw.trim() };
    const fields = line.split('|').map((f) => f.trim());
    const { name, note } = splitNote(fields[0] || '');
    const pieces = fields[1] ? parseScheme(fields[1]) : null;

    if (!name || !pieces || fields.length > 4) {
      entry.status = 'unreadable';
      entry.reason = !name ? 'No exercise name' : fields.length > 4 ? 'More than 4 parts' : `Couldn't read "${fields[1] || ''}" as sets × target`;
      current.entries.push(entry);
      return;
    }

    const load = parseLoad(fields[2]);
    const rest = parseRest(fields[3]);

    if (pieces.length === 2) {
      const names = name.split(/\s+\+\s+|\s+and\s+|\s*&\s*/i).map((n) => capitalize(n.trim())).filter(Boolean);
      const partNames = names.length === 2 ? names : [`${name} (part 1)`, `${name} (part 2)`];
      entry.status = 'question';
      entry.kind = 'combo';
      entry.name = name;
      entry.parts = pieces.map((p, k) => buildItem(partNames[k], note, p, load, rest));
      entry.question = { kind: 'split', text: `Split "${name}" into 2 exercises?` };
      current.entries.push(entry);
      return;
    }

    const item = buildItem(name, note, pieces[0], load, rest);
    Object.assign(entry, { kind: 'item', item, status: item.questions.length ? 'question' : 'ok' });
    current.entries.push(entry);
  });

  return { days };
}

// ========== Writing a program as text (the reverse of parsePlan) ==========

function oneLine(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

// Brackets would become a note, | would split the line, and × would read as
// the letter x (changing the name's key), so they are written as spaces.
function textName(name) {
  return oneLine(String(name ?? '').replace(/[()|×✕✖]/g, ' '));
}

function textNote(note) {
  return oneLine(String(note ?? '').replace(/[()|]/g, ' '));
}

function wholeCount(n, fallback) {
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function textSeconds(sec) {
  return sec >= 60 && sec % 60 === 0 ? `${sec / 60} min` : `${sec}s`;
}

function textTarget(item, mode, start) {
  const sets = wholeCount(item.sets, 3);
  if (mode === MODES.SKILL_HOLD) return `${sets}x${textSeconds(wholeCount(item.targetDuration, start.targetDuration))}`;
  const weighted = mode === MODES.WEIGHTED;
  const base = wholeCount(weighted ? item.reps : item.targetReps, weighted ? start.reps : start.targetReps);
  const range = Number.isInteger(item.repsMax) && item.repsMax > base ? `-${item.repsMax}` : '';
  const side = PER_SIDE.includes(item.perSide) ? `/${item.perSide}` : '';
  return `${sets}x${base}${range}${side}`;
}

function textLoad(item, mode, start) {
  if (mode !== MODES.WEIGHTED) {
    const rung = oneLine(String(item.targetRung ?? start.targetRung ?? '').replace(/\|/g, '/'));
    return !rung || rung === DEFAULT_RUNG ? 'BW' : `BW – ${rung}`;
  }
  const weight = Number.isFinite(item.weight) ? item.weight : 0;
  const notes = (item.loadNote || '').split(',').map((n) => oneLine(n.replace(/\|/g, ' '))).filter(Boolean);
  const added = notes.includes('added');
  const others = notes.filter((n) => n !== 'added').join(', ');
  // A label alone makes the importer ask for the weight, so "still to fill in"
  // survives; only when the label wouldn't read back as a label does it get "0 kg".
  if (weight === 0 && !added && others && parseLoad(others).kind === 'unknown') return others;
  return `${added ? '+' : ''}${weight} kg${others ? ` ${others}` : ''}`;
}

function textRest(restSeconds) {
  if (restSeconds == null || !Number.isFinite(restSeconds) || restSeconds < 0) return null;
  if (restSeconds === 0) return '-';
  return textSeconds(Math.round(restSeconds));
}

// days: a program's workouts in order; exerciseById: { [id]: exercise }.
// Empty days are left out; an item whose exercise is missing is left out too.
export function planToText(days, exerciseById) {
  const blocks = [];
  let exerciseCount = 0;
  for (const day of days || []) {
    const lines = [];
    for (const item of day.exercises || []) {
      const exercise = exerciseById[item.exerciseId];
      if (!exercise) {
        console.error('Copy plan as text: no library exercise for item', item.exerciseId, 'in day', day.name);
        continue;
      }
      const start = startingTarget({ ...exercise, rungs: exercise.rungs || [] });
      const note = textNote(item.note);
      const parts = [
        `${textName(exercise.name)}${note ? ` (${note})` : ''}`,
        textTarget(item, exercise.mode, start),
        textLoad(item, exercise.mode, start)
      ];
      const rest = textRest(item.restSeconds);
      if (rest) parts.push(rest);
      lines.push(parts.join(' | '));
    }
    if (!lines.length) continue;
    const name = oneLine(String(day.name ?? '').replace(/\|/g, '/'));
    const n = blocks.length + 1;
    blocks.push([name ? `Day ${n} – ${name}` : `Day ${n}`, ...lines].join('\n'));
    exerciseCount += lines.length;
  }
  return { text: blocks.join('\n\n'), dayCount: blocks.length, exerciseCount };
}

// Checked in order, first match wins: specific phrases and skills come before
// generic words, so "Chest-to-wall handstand" is Shoulders and "Back squat" is Legs.
const MUSCLE_RULES = [
  ['Full body', ['burpee', 'thruster', 'clean', 'snatch', 'swing', 'turkish get up', 'farmer carry', 'farmer walk']],
  ['Back', ['muscle up', 'front lever', 'back lever']],
  ['Shoulders', ['handstand', 'kick up', 'pike', 'planche']],
  ['Core', ['l sit', 'v sit', 'hollow', 'plank', 'dragon flag', 'ab wheel', 'rollout', 'crunch', 'sit up', 'leg raise', 'knee raise', 'toes to bar', 'dead bug', 'pallof', 'russian twist', 'wood chop']],
  ['Legs', ['leg press', 'leg curl', 'leg extension', 'nordic', 'calf', 'squat', 'lunge', 'pistol', 'step up', 'hip thrust', 'glute bridge', 'deadlift', 'rdl', 'good morning', 'pull through', 'box jump']],
  ['Back', ['back extension', 'hyperextension']],
  ['Shoulders', ['overhead press', 'ohp', 'military press', 'shoulder press', 'push press', 'arnold', 'lateral raise', 'side raise', 'front raise', 'rear delt', 'reverse fly', 'face pull', 'upright row', 'shrug']],
  ['Arms', ['curl', 'tricep', 'triceps', 'skull crusher', 'pushdown', 'push down', 'kickback', 'hammer', 'wrist']],
  ['Back', ['pull up', 'pullup', 'chin up', 'chinup', 'pulldown', 'pull down', 'lat', 'row']],
  ['Chest', ['bench', 'push up', 'pushup', 'press up', 'dip', 'fly', 'flye', 'pec', 'chest press', 'incline', 'decline', 'floor press']],
  ['Chest', ['chest']],
  ['Back', ['back']],
  ['Shoulders', ['shoulder']],
  ['Arms', ['arm', 'bicep', 'forearm']],
  ['Legs', ['leg', 'glute', 'hamstring', 'quad']],
  ['Core', ['ab', 'abs', 'core', 'oblique']]
].map(([muscle, keywords]) => ({ muscle, keywords: keywords.map((k) => k.split(' ')) }));

// Whole words only; the last word may take a plural "s" or "es".
function hasPhrase(words, phrase) {
  const last = phrase.length - 1;
  for (let i = 0; i + last < words.length; i++) {
    let same = true;
    for (let j = 0; j < last && same; j++) same = words[i + j] === phrase[j];
    if (!same) continue;
    const w = words[i + last];
    if (w === phrase[last] || w === `${phrase[last]}s` || w === `${phrase[last]}es`) return true;
  }
  return false;
}

// "Back squat" → 'Legs'. null when the name doesn't say (e.g. "DB press", "Pullover").
export function suggestMuscle(name) {
  const words = (name || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const rule = MUSCLE_RULES.find((r) => r.keywords.some((k) => hasPhrase(words, k)));
  return rule && MUSCLES.includes(rule.muscle) ? rule.muscle : null;
}

// Counts for a quick sanity check (and the test page).
export function summarizePlan(parsed) {
  const counts = { ok: 0, question: 0, unreadable: 0 };
  for (const d of parsed.days) for (const e of d.entries) counts[e.status]++;
  return counts;
}
