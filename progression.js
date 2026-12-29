// Progression engine — the rules live in progression-rules.js; this file loads
// an exercise's data from Dexie for them and applies a level-up.
// Computed lazily from db.sets every time it's called. Nothing about
// progression state is ever stored.
import { db, updateWorkout } from './db.js';
import { mainItemIndex } from './util.js';
import { judgeProgression } from './progression-rules.js';

// Returns the current progression state for one exercise, as evaluated on
// one specific workout day (the same exercise can be Ready on one day and
// Holding on another — see progression-engine.md §3).
export async function getProgressionState(exerciseId, workoutId) {
  const exercise = await db.exercises.get(exerciseId);
  const workout = await db.workouts.get(workoutId);
  const exerciseSets = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const sessionIds = [...new Set(exerciseSets.map((s) => s.sessionId))];
  const sessions = await db.sessions.bulkGet(sessionIds);
  const dayIds = sessions.filter((s) => s && s.workoutId === workoutId).map((s) => s.id);
  const daySets = dayIds.length ? await db.sets.where('sessionId').anyOf(dayIds).toArray() : [];
  const otherSets = daySets.filter((s) => s.exerciseId !== exerciseId);
  return judgeProgression({ exercise, workout, sessions, sets: [...exerciseSets, ...otherSets] }, exerciseId, workoutId);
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
