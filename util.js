// Shared constants and small pure helpers used across screen modules.

export const MUSCLES = [
  'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body'
];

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
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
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

// A program item's target as plain text, e.g. "3 × 8 @ 30 kg", "3 × 8 @ Standard",
// "3 × 30s @ Full". Not escaped — callers escape for HTML.
export function targetText(item, mode) {
  if (mode === MODES.WEIGHTED) {
    return item.weight > 0 ? `${item.sets} × ${item.reps} @ ${formatKg(item.weight)} kg` : `${item.sets} × ${item.reps}`;
  }
  if (mode === MODES.SKILL_HOLD) return `${item.sets} × ${item.targetDuration}s @ ${item.targetRung}`;
  return `${item.sets} × ${item.targetReps} @ ${item.targetRung}`;
}

function rungPos(exercise, rung) {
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

export function bestSet(exercise, sets) {
  return sets.reduce((best, s) => (!best || compareSets(exercise, s, best) > 0 ? s : best), null);
}

// One number per set for trend lines (estimated 1RM for weighted; rung then reps/seconds for ladders).
export function setScore(exercise, set) {
  if (exercise.mode === MODES.WEIGHTED) {
    return set.weight > 0 ? set.weight * (1 + (set.reps || 0) / 30) : (set.reps || 0);
  }
  const unit = exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? 100 : 1000;
  return rungPos(exercise, set.rung) * unit + (exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? (set.reps || 0) : (set.duration || 0));
}

export function formatSet(exercise, set) {
  if (exercise.mode === MODES.WEIGHTED) return `${formatKg(set.weight)} kg × ${set.reps}`;
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return `${set.rung} × ${set.reps}`;
  return `${set.rung} · ${set.duration}s`;
}

// "60 kg × 8, 8, 7" · "Tuck × 5, 5, 4" · "Hold · 30s, 28s" — mixed levels list each set.
export function formatSetsSummary(exercise, sets) {
  if (!sets || sets.length === 0) return '';
  if (exercise.mode === MODES.WEIGHTED) {
    const same = sets.every((s) => s.weight === sets[0].weight);
    return same
      ? `${formatKg(sets[0].weight)} kg × ${sets.map((s) => s.reps).join(', ')}`
      : `${sets.map((s) => `${formatKg(s.weight)}×${s.reps}`).join(', ')} kg`;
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
