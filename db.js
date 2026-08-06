// Dexie database instance + schema. See docs/data-model.md for the full spec.
import Dexie from './lib/dexie.mjs';
import { newId, now } from './util.js';

export const db = new Dexie('gymTracker');

db.version(1).stores({
  exercises: 'id, name, mode',
  ladderPresets: 'id, name',
  programs: 'id',
  workouts: 'id, programId',
  sessions: 'id, workoutId, date',
  sets: 'id, sessionId, exerciseId',
  bodyMetrics: 'id, &date'
});

// ---------- Programs ----------

// isActive isn't indexed (Dexie can't index booleans) — scan for it.
export async function getActiveProgram() {
  const programs = await db.programs.toArray();
  return programs.find((p) => p.isActive);
}

export async function createProgram({ name, startedAt, sessionsPerWeekGoal }) {
  const existing = await db.programs.toArray();
  const program = {
    id: newId(),
    name,
    startedAt,
    sessionsPerWeekGoal,
    isActive: existing.length === 0,
    version: 1,
    previousVersionId: null,
    modifiedAt: now()
  };
  await db.programs.put(program);
  return program;
}

export async function setActiveProgram(programId) {
  const all = await db.programs.toArray();
  await db.transaction('rw', db.programs, async () => {
    for (const p of all) {
      const shouldBeActive = p.id === programId;
      if (p.isActive !== shouldBeActive) {
        await db.programs.update(p.id, { isActive: shouldBeActive, modifiedAt: now() });
      }
    }
  });
}

// ---------- Workouts ----------

export async function getWorkoutsForProgram(programId) {
  const workouts = await db.workouts.where('programId').equals(programId).toArray();
  return workouts.sort((a, b) => a.order - b.order);
}

export async function createWorkout({ programId, name }) {
  const existing = await getWorkoutsForProgram(programId);
  const workout = {
    id: newId(),
    programId,
    name,
    order: existing.length,
    exercises: [],
    modifiedAt: now()
  };
  await db.workouts.put(workout);
  return workout;
}

export async function updateWorkout(id, changes) {
  await db.workouts.update(id, { ...changes, modifiedAt: now() });
}

export async function deleteWorkout(id) {
  await db.workouts.delete(id);
}

// ---------- Exercises ----------

export async function createExercise(data) {
  const exercise = { id: newId(), modifiedAt: now(), ...data };
  await db.exercises.put(exercise);
  return exercise;
}

export async function updateExercise(id, changes) {
  await db.exercises.update(id, { ...changes, modifiedAt: now() });
}

// Deletion is blocked if the exercise is used in any Workout or has logged Sets.
export async function getExerciseUsage(exerciseId) {
  const allWorkouts = await db.workouts.toArray();
  const usedInWorkouts = allWorkouts.filter((w) =>
    w.exercises.some((item) => item.exerciseId === exerciseId)
  );
  const setCount = await db.sets.where('exerciseId').equals(exerciseId).count();
  return { usedInWorkouts, setCount };
}

export async function deleteExercise(id) {
  const { usedInWorkouts, setCount } = await getExerciseUsage(id);
  if (usedInWorkouts.length > 0 || setCount > 0) {
    throw new Error('Exercise is in use and cannot be deleted.');
  }
  await db.exercises.delete(id);
}

// ---------- Ladder presets ----------

export async function createLadderPreset({ name, rungs }) {
  const preset = { id: newId(), name, rungs, modifiedAt: now() };
  await db.ladderPresets.put(preset);
  return preset;
}

// ---------- Sessions ----------

export async function createSession({ workoutId, programId, date, targetsSnapshot }) {
  const session = { id: newId(), workoutId, programId, date, targetsSnapshot, modifiedAt: now() };
  await db.sessions.put(session);
  return session;
}

export async function getLastSessionForWorkout(workoutId) {
  const sessions = await db.sessions.where('workoutId').equals(workoutId).toArray();
  sessions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return sessions[0] ?? null;
}

// Finds any session in this program with a set that's neither done nor
// skipped — i.e. a workout the owner started but didn't finish. Today uses
// this to offer "Resume" instead of guessing which day to suggest.
export async function getInProgressSession(programId) {
  const workouts = await getWorkoutsForProgram(programId);
  const workoutIds = new Set(workouts.map((w) => w.id));
  const allSessions = await db.sessions.toArray();
  const relevant = allSessions.filter((s) => workoutIds.has(s.workoutId));
  relevant.sort((a, b) => b.modifiedAt - a.modifiedAt);

  for (const session of relevant) {
    const sets = await db.sets.where('sessionId').equals(session.id).toArray();
    if (sets.some((s) => !s.done && !s.skipped)) {
      const workout = workouts.find((w) => w.id === session.workoutId);
      return { session, workout };
    }
  }
  return null;
}

// The most recently logged Set for this exact exercise, anywhere — used to
// pre-fill a fresh set so the owner never faces a blank field.
export async function getLastLoggedSet(exerciseId) {
  const sets = await db.sets.where('exerciseId').equals(exerciseId)
    .filter((s) => s.done).toArray();
  sets.sort((a, b) => b.modifiedAt - a.modifiedAt);
  return sets[0] ?? null;
}

// ---------- Sets ----------

export async function getSetsForSession(sessionId) {
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
  return sets.sort((a, b) => a.order - b.order);
}

export async function createSets(sets) {
  await db.sets.bulkPut(sets);
}

export async function updateSet(id, changes) {
  await db.sets.update(id, { ...changes, modifiedAt: now() });
}

export async function deleteSet(id) {
  await db.sets.delete(id);
}

// ---------- Body metrics ----------

export async function getBodyMetrics() {
  const all = await db.bodyMetrics.toArray();
  return all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export async function getBodyMetricByDate(date) {
  return (await db.bodyMetrics.where('date').equals(date).toArray())[0] ?? null;
}

// One entry per calendar date — logging again on a date that already has an
// entry edits it in place instead of creating a duplicate.
export async function upsertBodyMetric({ date, weightKg, armsCm, chestCm, waistCm, bellyCm, legsCm }) {
  const existing = await getBodyMetricByDate(date);
  const record = {
    id: existing?.id ?? newId(),
    date,
    weightKg: weightKg ?? null,
    armsCm: armsCm ?? null,
    chestCm: chestCm ?? null,
    waistCm: waistCm ?? null,
    bellyCm: bellyCm ?? null,
    legsCm: legsCm ?? null,
    modifiedAt: now()
  };
  await db.bodyMetrics.put(record);
  return record;
}

export async function deleteBodyMetric(id) {
  await db.bodyMetrics.delete(id);
}

// ---------- Erase everything ----------

// Wipes every table. Used only behind an explicit, typed confirmation in the
// UI — see body.js. Irreversible; there is no soft-delete anywhere in this app.
export async function eraseAllData() {
  await db.transaction('rw', db.programs, db.workouts, db.exercises, db.ladderPresets, db.sessions, db.sets, db.bodyMetrics, async () => {
    await Promise.all([
      db.programs.clear(),
      db.workouts.clear(),
      db.exercises.clear(),
      db.ladderPresets.clear(),
      db.sessions.clear(),
      db.sets.clear(),
      db.bodyMetrics.clear()
    ]);
  });
}
