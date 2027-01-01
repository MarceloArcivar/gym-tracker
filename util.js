// Shared constants and small pure helpers used across screen modules.

export const MUSCLES = [
  'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body'
];

export function isUntagged(ex) {
  return !MUSCLES.includes(ex?.muscles?.[0]);
}

export const MODES = {
  WEIGHTED: 'weighted',
  BODYWEIGHT_PROGRESSION: 'bodyweight-progression',
  SKILL_HOLD: 'skill-hold'
};

export const WEIGHT_INCREMENTS = [1, 1.25, 2, 2.5, 5];

export function newId() {
  return crypto.randomUUID();
}

export function now() {
  return Date.now();
}

export function todayString() {
  return dateString(new Date());
}

export function parseNumber(value) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML.replace(/"/g, '&quot;');
}

// Library search (Exercises tab, day-editor picker, Swap): matches the name or,
// for a ladder or skill-hold, one of its levels, capitals ignored. null = no
// match; { level: null } = the name matches; { level } = only that level does.
export function searchMatch(exercise, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q || exercise.name.toLowerCase().includes(q)) return { level: null };
  const level = (exercise.rungs || []).find((r) => r.toLowerCase().includes(q));
  return level ? { level } : null;
}

// Escapes a name for a large heading and keeps hyphenated words ("Pull-up")
// from breaking at the hyphen.
export function titleHtml(name) {
  return escapeHtml(name).replace(/(\S*-\S*)/g, '<span class="nobr">$1</span>');
}

export function plural(n, word, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}

export function modeLabel(mode) {
  if (mode === MODES.WEIGHTED) return 'Weighted';
  if (mode === MODES.BODYWEIGHT_PROGRESSION) return 'Bodyweight ladder';
  if (mode === MODES.SKILL_HOLD) return 'Skill-hold';
  return mode;
}

// "2026-12-20" → local Date (not UTC, so evenings don't shift a day).
export function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dateString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daysBetween(fromStr, toStr) {
  return Math.round((parseDate(toStr) - parseDate(fromStr)) / 86400000);
}

// "Today", "Yesterday", "Sun 20 Dec" (with the year only when it isn't this year).
export function humanDate(dateStr) {
  if (!dateStr) return '';
  const diff = daysBetween(dateStr, todayString());
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const d = parseDate(dateStr);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
    .replace(',', '');
}

export function formatKg(n) {
  return `${Math.round((Number(n) || 0) * 100) / 100}`;
}

// Splits a session's flat, order-sorted sets back into per-item blocks
// matching the item order and set counts of a targetsSnapshot.
export function buildChunks(items, sets) {
  let idx = 0;
  return items.map((item) => {
    const chunk = sets.slice(idx, idx + item.sets);
    idx += item.sets;
    return chunk;
  });
}

// The block the progression engine judges when an exercise is listed more
// than once in a day: most sets, ties go to the later one. -1 if not listed.
export function mainItemIndex(items, exerciseId) {
  let best = -1;
  (items || []).forEach((it, i) => {
    if (it.exerciseId === exerciseId && (best === -1 || it.sets >= items[best].sets)) best = i;
  });
  return best;
}

// Reps a set must reach to be "on target": the top of a range when there is one.
export function targetRepsFor(item, mode) {
  if (!item) return 0;
  const base = mode === MODES.WEIGHTED ? item.reps : item.targetReps;
  return item.repsMax ?? base ?? 0;
}

function repsText(item, base) {
  const r = item.repsMax ? `${base}–${item.repsMax}` : `${base}`;
  return item.perSide ? `${r}/${item.perSide}` : r;
}

function durationText(sec) {
  return sec >= 60 && sec % 60 === 0 ? `${sec / 60} min` : `${sec}s`;
}

function loadNotes(item) {
  return (item?.loadNote || '').split(',').map((n) => n.trim()).filter(Boolean);
}

// True when a session's plan (its targetsSnapshot) marks this exercise's weight as added ("+10 kg").
export function isAddedLoad(items, exerciseId) {
  return (items || []).some((it) => it.exerciseId === exerciseId && loadNotes(it).includes('added'));
}

// "+10 kg", "20 kg per hand", or a label like "Light" when the kg isn't known yet.
function loadText(item) {
  const notes = loadNotes(item);
  const added = notes.includes('added');
  const others = notes.filter((n) => n !== 'added').join(' ');
  if (item.weight > 0) return `${added ? '+' : ''}${formatKg(item.weight)} kg${others ? ` ${others}` : ''}`;
  return others;
}

// A program item's target as plain text, e.g. "3 × 8–10 @ 20 kg per hand",
// "4 × 5 @ +10 kg", "3 × 8/leg · Level: Bodyweight", "3 × 30s · Level: Full · check set".
// "@" is kept for weight only, so a level never reads like a load.
// Not escaped — callers escape for HTML.
export function targetText(item, mode) {
  let text;
  if (mode === MODES.WEIGHTED) {
    const load = loadText(item);
    text = `${item.sets} × ${repsText(item, item.reps)}${load ? ` @ ${load}` : ''}`;
  } else if (mode === MODES.SKILL_HOLD) {
    text = `${item.sets} × ${item.perSide ? `${durationText(item.targetDuration)}/${item.perSide}` : durationText(item.targetDuration)} · Level: ${item.targetRung}`;
  } else {
    text = `${item.sets} × ${repsText(item, item.targetReps)} · Level: ${item.targetRung}`;
  }
  return item.note ? `${text} · ${item.note}` : text;
}

export function startingTarget(exercise) {
  if (exercise.mode === MODES.WEIGHTED) return { reps: 8, weight: 0 };
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return { targetReps: 5, targetRung: exercise.rungs[0] };
  return { targetDuration: 20, targetRung: exercise.rungs[0] };
}

// "rest 2:30", "no rest timer", or '' when the item uses the default rest.
export function restText(item) {
  const r = item?.restSeconds;
  if (r == null) return '';
  if (r === 0) return 'no rest timer';
  return `rest ${formatClock(r)}`;
}

export function formatClock(sec) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export const DEFAULT_REST_MS = 120000;

export const DIAL_CIRCUMFERENCE = 414;

export function workoutTotals(sets, exerciseById) {
  const totals = { kg: 0, reps: 0, seconds: 0 };
  for (const s of sets) {
    const mode = exerciseById[s.exerciseId]?.mode;
    if (mode === MODES.WEIGHTED) {
      if (s.weight > 0) totals.kg += s.weight * (s.reps || 0);
      else totals.reps += s.reps || 0;
    } else if (mode === MODES.BODYWEIGHT_PROGRESSION) {
      totals.reps += s.reps || 0;
    } else if (mode === MODES.SKILL_HOLD) {
      totals.seconds += s.duration || 0;
    }
  }
  return totals;
}

export const QUALITIES = ['Clean', 'Wobbly', 'Wall touch'];

export function rungPos(exercise, rung) {
  return (exercise.rungs || []).indexOf(rung);
}

// Positive when set a is better than set b: heavier/higher rung first, then more reps/seconds.
export function compareSets(exercise, a, b) {
  if (exercise.mode === MODES.WEIGHTED) {
    return ((a.weight || 0) - (b.weight || 0)) || ((a.reps || 0) - (b.reps || 0));
  }
  const byRung = rungPos(exercise, a.rung) - rungPos(exercise, b.rung);
  if (byRung) return byRung;
  return exercise.mode === MODES.BODYWEIGHT_PROGRESSION
    ? (a.reps || 0) - (b.reps || 0)
    : (a.duration || 0) - (b.duration || 0);
}

// A logged set on a harder rung than the best set before it. Ladders and holds only;
// a rung missing from the ladder never counts.
export function isLevelUp(exercise, set, previousBest) {
  if (exercise.mode === MODES.WEIGHTED || !set || !previousBest) return false;
  const pos = rungPos(exercise, set.rung);
  return pos >= 0 && pos > rungPos(exercise, previousBest.rung);
}

// Positive when session A (one exercise's done sets) beats session B. Mirrors the
// engine's measure (sessionPerformance in progression-rules.js): keep the two in step.
// Weighted: kg × reps (total reps when both are all 0 kg). Ladder/hold: the
// hardest rung reached first, then total reps or seconds.
export function compareSessions(exercise, setsA, setsB) {
  const sum = (sets, fn) => sets.reduce((total, s) => total + fn(s), 0);
  const reps = (s) => s.reps || 0;
  if (exercise.mode === MODES.WEIGHTED) {
    const kgA = sum(setsA, (s) => (s.weight || 0) * reps(s));
    const kgB = sum(setsB, (s) => (s.weight || 0) * reps(s));
    if (kgA === 0 && kgB === 0) return sum(setsA, reps) - sum(setsB, reps);
    return kgA - kgB;
  }
  const level = (sets) => Math.max(-1, ...sets.map((s) => rungPos(exercise, s.rung)));
  const byLevel = level(setsA) - level(setsB);
  if (byLevel) return byLevel;
  const amount = exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? reps : (s) => s.duration || 0;
  return sum(setsA, amount) - sum(setsB, amount);
}

export function bestSet(exercise, sets) {
  return sets.reduce((best, s) => (!best || compareSets(exercise, s, best) > 0 ? s : best), null);
}

// Which sessions set a new best at the time, per exercise:
// { [sessionId]: [{ exerciseId, levelUp }] }. Used by Exercise History, Past workouts and Progress.
export function findPrs(exerciseById, sessions, doneSets) {
  const setsBySession = {};
  for (const s of doneSets) {
    if (!exerciseById[s.exerciseId]) continue;
    ((setsBySession[s.sessionId] ??= {})[s.exerciseId] ??= []).push(s);
  }
  const ordered = [...sessions].sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.modifiedAt - b.modifiedAt));
  const runningBest = {};
  const prs = {};
  for (const session of ordered) {
    for (const [exerciseId, sets] of Object.entries(setsBySession[session.id] ?? {})) {
      const exercise = exerciseById[exerciseId];
      const best = bestSet(exercise, sets);
      const previous = runningBest[exerciseId];
      if (previous && compareSets(exercise, best, previous) > 0) {
        (prs[session.id] ??= []).push({ exerciseId, levelUp: isLevelUp(exercise, best, previous) });
      }
      if (!previous || compareSets(exercise, best, previous) > 0) runningBest[exerciseId] = best;
    }
  }
  return prs;
}

// One number per set for trend lines (estimated 1RM for weighted; rung then reps/seconds for ladders).
export function setScore(exercise, set) {
  if (exercise.mode === MODES.WEIGHTED) {
    return set.weight > 0 ? set.weight * (1 + (set.reps || 0) / 30) : (set.reps || 0);
  }
  const unit = exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? 100 : 1000;
  return rungPos(exercise, set.rung) * unit + (exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? (set.reps || 0) : (set.duration || 0));
}

function plusFor(added, weight) {
  return added && weight > 0 ? '+' : '';
}

export function formatSet(exercise, set, { added } = {}) {
  if (exercise.mode === MODES.WEIGHTED) return `${plusFor(added, set.weight)}${formatKg(set.weight)} kg × ${set.reps}`;
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return `${set.rung} × ${set.reps}`;
  return `${set.rung} · ${set.duration}s`;
}

// "60 kg × 8, 8, 7" · "Tuck × 5, 5, 4" · "Hold · 30s, 28s" — mixed levels list each set.
export function formatSetsSummary(exercise, sets, { added } = {}) {
  if (!sets || sets.length === 0) return '';
  if (exercise.mode === MODES.WEIGHTED) {
    const same = sets.every((s) => s.weight === sets[0].weight);
    return same
      ? `${plusFor(added, sets[0].weight)}${formatKg(sets[0].weight)} kg × ${sets.map((s) => s.reps).join(', ')}`
      : `${sets.map((s) => `${plusFor(added, s.weight)}${formatKg(s.weight)}×${s.reps}`).join(', ')} kg`;
  }
  const same = sets.every((s) => s.rung === sets[0].rung);
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    return same
      ? `${sets[0].rung} × ${sets.map((s) => s.reps).join(', ')}`
      : sets.map((s) => `${s.rung} ×${s.reps}`).join(', ');
  }
  return same
    ? `${sets[0].rung} · ${sets.map((s) => `${s.duration}s`).join(', ')}`
    : sets.map((s) => `${s.rung} ${s.duration}s`).join(', ');
}
