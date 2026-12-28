// Progression engine — exact ruleset per docs/progression-engine.md.
// Computed lazily from db.sets every time it's called. Nothing about
// progression state is ever stored.
import { db, updateWorkout } from './db.js';
import { MODES, buildChunks, mainItemIndex, targetRepsFor } from './util.js';

// Thresholds — see progression-engine.md §2 (changed from 5/6 on 2026-12-21).
export const READY_STREAK = 3;
export const PLATEAU_SESSIONS = 5;

function rungIndex(exercise, rungName) {
  return (exercise.rungs || []).indexOf(rungName);
}

function sessionPerformance(sets, exercise) {
  if (exercise.mode === MODES.WEIGHTED) return sets.reduce((sum, s) => sum + (s.weight || 0) * (s.reps || 0), 0);
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return sets.reduce((sum, s) => sum + (s.reps || 0), 0);
  return sets.reduce((sum, s) => sum + (s.duration || 0), 0);
}

// Heavier weight or a harder rung than the level counts as at the level (§1).
// A rung missing from the ladder can't be ranked, so only an exact match counts.
function atOrAboveLevel(set, exercise, level) {
  if (exercise.mode === MODES.WEIGHTED) return (set.weight || 0) >= (level || 0);
  const levelIdx = rungIndex(exercise, level);
  if (levelIdx === -1) return set.rung === level;
  return rungIndex(exercise, set.rung) >= levelIdx;
}

function sessionHitsTarget(sets, exercise, level, targetReps, targetDuration) {
  return sets.every((s) => atOrAboveLevel(s, exercise, level) && (exercise.mode === MODES.SKILL_HOLD
    ? (s.duration || 0) >= targetDuration
    : (s.reps || 0) >= targetReps));
}

function levelOf(sets, exercise) {
  if (exercise.mode === MODES.WEIGHTED) return sets[0]?.weight;
  return sets[0]?.rung;
}

function levelDisplay(exercise, level) {
  return exercise.mode === MODES.WEIGHTED ? `${Math.round(level * 100) / 100} kg` : level;
}

// Returns the current progression state for one exercise, as evaluated on
// one specific workout day (the same exercise can be Ready on one day and
// Holding on another — see progression-engine.md §3).
export async function getProgressionState(exerciseId, workoutId) {
  const exercise = await db.exercises.get(exerciseId);
  const workout = await db.workouts.get(workoutId);
  const currentIdx = mainItemIndex(workout?.exercises, exerciseId);
  const currentItem = currentIdx === -1 ? null : workout.exercises[currentIdx];

  const allSets = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const sessionIds = [...new Set(allSets.map((s) => s.sessionId))];
  const sessions = await db.sessions.bulkGet(sessionIds);
  const sessionById = Object.fromEntries(sessions.filter(Boolean).map((s) => [s.id, s]));

  const relevantSets = allSets.filter((s) => sessionById[s.sessionId]?.workoutId === workoutId);

  const bySession = {};
  for (const s of relevantSets) {
    (bySession[s.sessionId] ??= []).push(s);
  }

  let sessionGroups = await Promise.all(Object.entries(bySession).map(async ([sessionId, ownSets]) => {
    const session = sessionById[sessionId];
    let sets = ownSets;
    let countOk = true;
    // Planned on this day: judge only the main block (§5b). If some of its
    // slots got swapped away mid-session, fewer Set rows remain under this
    // exerciseId than were planned — a partial session for this exercise,
    // ignored like a skip (§5).
    const mainIdx = mainItemIndex(session.targetsSnapshot, exerciseId);
    if (mainIdx !== -1) {
      const sessionSets = (await db.sets.where('sessionId').equals(sessionId).toArray()).sort((a, b) => a.order - b.order);
      const chunk = buildChunks(session.targetsSnapshot, sessionSets)[mainIdx] || [];
      sets = chunk.filter((s) => s.exerciseId === exerciseId);
      countOk = sets.length > 0 && sets.length === session.targetsSnapshot[mainIdx].sets;
    }
    return {
      sessionId,
      date: session.date,
      sets,
      anySkipped: sets.some((s) => s.skipped),
      allResolved: countOk && sets.every((s) => s.done || s.skipped)
    };
  }));

  // Only fully-resolved sessions (no set still mid-workout) are eligible at all.
  sessionGroups = sessionGroups.filter((g) => g.allResolved);
  // Most recent first.
  sessionGroups.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const aMax = Math.max(...a.sets.map((s) => s.modifiedAt));
    const bMax = Math.max(...b.sets.map((s) => s.modifiedAt));
    return bMax - aMax;
  });

  // Skipped-set rule: a session with any skip for this exercise doesn't
  // count and doesn't reset — it's simply removed from the sequence.
  const series = sessionGroups.filter((g) => !g.anySkipped).map((g) => g.sets);

  const plannedLevel = currentItem
    ? (exercise.mode === MODES.WEIGHTED ? currentItem.weight : currentItem.targetRung)
    : undefined;
  if (series.length === 0) return { state: 'holding', level: plannedLevel, cleanStreak: 0, needed: READY_STREAK };

  // "Current level" — the live template's target if this exercise is still
  // planned on this day, else a self-baseline from the most recent session
  // (covers a swapped-in exercise with no target of its own).
  const level = currentItem
    ? (exercise.mode === MODES.WEIGHTED ? currentItem.weight : currentItem.targetRung)
    : levelOf(series[0], exercise);

  // The comparison window: the contiguous run of most-recent sessions that
  // reached this level with at least one set. A session entirely below it
  // belongs to an earlier, lighter level and closes the window.
  const windowSessions = [];
  for (const sets of series) {
    if (sets.some((s) => atOrAboveLevel(s, exercise, level))) windowSessions.push(sets);
    else break;
  }

  if (windowSessions.length === 0) return { state: 'holding', level, cleanStreak: 0, needed: READY_STREAK };

  const baselineSets = windowSessions[windowSessions.length - 1];
  const targetReps = currentItem
    ? targetRepsFor(currentItem, exercise.mode)
    : baselineSets.reduce((m, s) => Math.min(m, s.reps || 0), Infinity);
  const targetDuration = currentItem
    ? currentItem.targetDuration
    : baselineSets.reduce((m, s) => Math.min(m, s.duration || 0), Infinity);

  const hits = windowSessions.map((sets) => sessionHitsTarget(sets, exercise, level, targetReps, targetDuration));
  const perf = windowSessions.map((sets) => sessionPerformance(sets, exercise));

  let cleanStreak = 0;
  while (cleanStreak < hits.length && hits[cleanStreak]) cleanStreak++;

  // 1. Regression — last 2 sessions at this level, performance dropped AND
  // the latest missed target (beating target once, then just hitting it, isn't a dip).
  if (windowSessions.length >= 2 && perf[0] < perf[1] && !hits[0]) {
    return {
      state: 'regression',
      level,
      justification: 'Performance dipped — last session was below the one before and missed target.'
    };
  }

  // 2. Ready to progress — last READY_STREAK sessions at this level all hit target.
  if (cleanStreak >= READY_STREAK) {
    const suggestion = buildSuggestion(exercise, level);
    return {
      state: 'ready',
      level,
      sessionsCount: cleanStreak,
      justification: `${cleanStreak} clean sessions in a row at ${levelDisplay(exercise, level)}, every set on target.`,
      suggestion
    };
  }

  // 3. Plateau — PLATEAU_SESSIONS+ sessions at this level without a clean streak.
  if (windowSessions.length >= PLATEAU_SESSIONS) {
    return {
      state: 'plateau',
      level,
      justification: `${windowSessions.length} sessions at ${levelDisplay(exercise, level)} without hitting target. Consider a deload, a variation, or an easier rung.`
    };
  }

  // 4. Holding — the default, silent state.
  return { state: 'holding', level, cleanStreak, needed: READY_STREAK };
}

function buildSuggestion(exercise, level) {
  if (exercise.mode === MODES.WEIGHTED) {
    const next = level + (exercise.increment || 2.5);
    return { kind: 'weight', from: level, to: next };
  }
  const idx = rungIndex(exercise, level);
  const next = exercise.rungs[idx + 1];
  if (!next) return { kind: 'rung', from: level, to: null }; // already at the top rung
  return { kind: 'rung', from: level, to: next };
}

// Applies a suggested progression: bumps the WorkoutItem's weight (weighted)
// or advances it to the next rung (laddered) in the given workout's template.
// Only the main block moves (§5b); a check set or warm-up block stays as written.
export async function applyProgression(exerciseId, workoutId, suggestion) {
  const workout = await db.workouts.get(workoutId);
  const mainIdx = mainItemIndex(workout.exercises, exerciseId);
  const nextExercises = workout.exercises.map((item, i) => {
    if (i !== mainIdx) return item;
    if (suggestion.kind === 'weight') return { ...item, weight: suggestion.to };
    return { ...item, targetRung: suggestion.to };
  });
  await updateWorkout(workoutId, { exercises: nextExercises });
}
