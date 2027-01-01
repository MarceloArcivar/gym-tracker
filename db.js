// Dexie database instance + schema. See docs/data-model.md for the full spec.
import Dexie from './lib/dexie.mjs';
import { newId, now, todayString, MODES, startingTarget } from './util.js';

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

// Saves an imported plan in one go: any new exercises, a new program (made
// active; the old one is kept, just inactive) and its days. Existing
// exercises are referenced, never changed.
//   newExercises: [{ key, name, mode, muscle, rungs }]
//   days: [{ name, items: [{ exerciseId | exerciseKey, fields }] }]
export async function createProgramFromPlan({ name, sessionsPerWeekGoal, newExercises, days }) {
  const t = now();
  let program;
  await db.transaction('rw', db.exercises, db.programs, db.workouts, async () => {
    const idByKey = {};
    for (const ex of newExercises) {
      const record = { id: newId(), name: ex.name, mode: ex.mode, muscles: ex.muscle ? [ex.muscle] : [], modifiedAt: t };
      if (ex.mode === MODES.WEIGHTED) record.increment = 2.5;
      else record.rungs = ex.rungs;
      await db.exercises.put(record);
      idByKey[ex.key] = record.id;
    }

    for (const p of await db.programs.toArray()) {
      if (p.isActive) await db.programs.update(p.id, { isActive: false, modifiedAt: t });
    }
    program = {
      id: newId(), name, startedAt: todayString(), sessionsPerWeekGoal,
      isActive: true, version: 1, previousVersionId: null, modifiedAt: t
    };
    await db.programs.put(program);

    for (const [order, day] of days.entries()) {
      await db.workouts.put({
        id: newId(),
        programId: program.id,
        name: day.name,
        order,
        exercises: day.items.map((it, i) => ({ exerciseId: it.exerciseId ?? idByKey[it.exerciseKey], order: i, ...it.fields })),
        modifiedAt: t
      });
    }
  });
  return program;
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

const KEPT_ITEM_FIELDS = ['exerciseId', 'order', 'sets', 'restSeconds', 'note', 'perSide'];

// Refuses while the exercise has any set row, like the form's mode lock. Its
// entries in every day of every program get the new mode's starting target;
// sessions, their targetsSnapshot and sets are never touched.
export async function changeExerciseMode(id, changes) {
  await db.transaction('rw', db.exercises, db.workouts, db.sets, async () => {
    if (await db.sets.where('exerciseId').equals(id).count() > 0) {
      throw new Error('Exercise has set rows; mode not changed.');
    }
    const existing = await db.exercises.get(id);
    if (!existing) throw new Error('Exercise not found; mode not changed.');
    const t = now();
    await db.exercises.update(id, { ...changes, modifiedAt: t });
    const start = startingTarget({ ...existing, ...changes });
    for (const w of await db.workouts.toArray()) {
      if (!w.exercises.some((item) => item.exerciseId === id)) continue;
      const exercises = w.exercises.map((item) => {
        if (item.exerciseId !== id) return item;
        const kept = {};
        for (const key of KEPT_ITEM_FIELDS) if (key in item) kept[key] = item[key];
        return { ...kept, repsMax: null, loadNote: null, ...start };
      });
      await db.workouts.update(w.id, { exercises, modifiedAt: t });
    }
  });
}

// A same-mode ladder or hold edit. renamed and moved are Maps (old level name →
// new name / fallback level). Each entry's targetRung goes through them in one
// lookup, so a swap (A → B, B → A) can't chain. Refuses a mode change.
// Renames (never moves) also reach past sessions and sets.
export async function changeExerciseLevels(id, changes, { renamed, moved }) {
  await db.transaction('rw', db.exercises, db.workouts, db.sessions, db.sets, async () => {
    const existing = await db.exercises.get(id);
    if (!existing) throw new Error('Exercise not found; levels not changed.');
    if (changes.mode !== existing.mode) throw new Error('Mode differs; levels not changed.');
    const t = now();
    await db.exercises.update(id, { ...changes, modifiedAt: t });
    for (const w of await db.workouts.toArray()) {
      let changed = false;
      const exercises = w.exercises.map((item) => {
        if (item.exerciseId !== id) return item;
        const next = renamed.has(item.targetRung) ? renamed.get(item.targetRung) : moved.get(item.targetRung);
        if (next === undefined || next === item.targetRung) return item;
        changed = true;
        return { ...item, targetRung: next };
      });
      if (changed) await db.workouts.update(w.id, { exercises, modifiedAt: t });
    }
    if (renamed.size === 0) return;
    // modifiedAt left alone on sessions and sets: it drives the 12 h "session
    // still open" rule and same-day ordering, and bumping it would revive old workouts.
    for (const s of await db.sessions.toArray()) {
      let changed = false;
      const targetsSnapshot = (s.targetsSnapshot || []).map((item) => {
        if (item.exerciseId !== id || !renamed.has(item.targetRung)) return item;
        const next = renamed.get(item.targetRung);
        if (next === item.targetRung) return item;
        changed = true;
        return { ...item, targetRung: next };
      });
      if (changed) await db.sessions.update(s.id, { targetsSnapshot });
    }
    for (const set of await db.sets.where('exerciseId').equals(id).toArray()) {
      if (!renamed.has(set.rung)) continue;
      const next = renamed.get(set.rung);
      if (next !== set.rung) await db.sets.update(set.id, { rung: next });
    }
  });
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

// Latest session of this day with at least one logged set — a session that
// was started and finished with nothing logged doesn't count as "done".
// `sessions` in db.sessions.toArray() order; the sort is stable, so same-date ties keep it.
export function lastSessionForWorkout(workoutId, sessions, setsBySession) {
  const own = sessions.filter((s) => s.workoutId === workoutId);
  own.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return own.find((s) => (setsBySession[s.id] ?? []).some((x) => x.done)) ?? null;
}

// A session is "open" (resumable) while it has unresolved sets AND was
// touched in the last 12 hours. Older ones are treated as finished when read —
// nothing is written to them.
export const STALE_SESSION_MS = 12 * 60 * 60 * 1000;

export function lastActivityAt(session, sets) {
  return Math.max(session.modifiedAt || 0, ...sets.map((s) => s.modifiedAt || 0));
}

export function isSessionOpen(session, sets, at = now()) {
  return sets.some((s) => !s.done && !s.skipped) && at - lastActivityAt(session, sets) < STALE_SESSION_MS;
}

// The first open session (in the order given) of one of these days. Today uses
// it to offer "Resume" instead of guessing which day to suggest.
export function findOpenSession(workouts, sessions, setsBySession) {
  const workoutIds = new Set(workouts.map((w) => w.id));
  for (const session of sessions) {
    if (!workoutIds.has(session.workoutId)) continue;
    if (isSessionOpen(session, setsBySession[session.id] ?? [])) {
      const workout = workouts.find((w) => w.id === session.workoutId);
      return { session, workout };
    }
  }
  return null;
}

export function groupSetsBySession(sets) {
  const bySession = {};
  for (const s of sets) (bySession[s.sessionId] ??= []).push(s);
  return bySession;
}

export async function getInProgressSession(programId) {
  const workouts = await getWorkoutsForProgram(programId);
  const workoutIds = new Set(workouts.map((w) => w.id));
  const allSessions = await db.sessions.toArray();
  const relevant = allSessions.filter((s) => workoutIds.has(s.workoutId));
  const sets = await db.sets.where('sessionId').anyOf(relevant.map((s) => s.id)).toArray();
  return findOpenSession(workouts, relevant, groupSetsBySession(sets));
}

// "Finish workout": every set not yet logged becomes skipped (never deleted).
export async function finishSession(sessionId) {
  const t = now();
  await db.transaction('rw', db.sets, async () => {
    const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
    for (const s of sets) {
      if (!s.done && !s.skipped) await db.sets.update(s.id, { skipped: true, modifiedAt: t });
    }
  });
}

// The logged sets of the most recent earlier session that included this
// exercise, ordered by set position. Sorted by session date (not by edit
// time), so correcting an old set never makes it look like "last time".
export async function getPreviousExerciseSets(exerciseId, excludeSessionId = null) {
  const all = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const bySession = {};
  for (const s of all) {
    if (!s.done || s.sessionId === excludeSessionId) continue;
    (bySession[s.sessionId] ??= []).push(s);
  }
  const sessions = (await db.sessions.bulkGet(Object.keys(bySession))).filter(Boolean);
  if (sessions.length === 0) return null;
  sessions.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return lastActivityAt(b, bySession[b.id]) - lastActivityAt(a, bySession[a.id]);
  });
  const session = sessions[0];
  return { session, sets: bySession[session.id].sort((a, b) => a.order - b.order) };
}

// ---------- Sets ----------

export async function getSetsForSession(sessionId) {
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
  return sets.sort((a, b) => a.order - b.order);
}

export async function hasAnyLoggedSet() {
  const first = await db.sets.filter((s) => s.done === true).first();
  return Boolean(first);
}

export async function createSets(sets) {
  await db.sets.bulkPut(sets);
}

export async function updateSet(id, changes, { touch = true } = {}) {
  await db.sets.update(id, touch ? { ...changes, modifiedAt: now() } : changes);
}

export async function updateSets(ids, changes) {
  if (ids.length === 0) return;
  const modifiedAt = now();
  await db.transaction('rw', db.sets, async () => {
    for (const id of ids) await db.sets.update(id, { ...changes, modifiedAt });
  });
}

// modifiedAt is deliberately left alone so clearing an old set can't revive that session for 12 h.
export async function clearSet(id) {
  await db.sets.update(id, {
    weight: null, reps: null, rung: null, duration: null, quality: null,
    comment: '', done: false, skipped: true
  });
}

// The only delete of set rows besides eraseAllData and replaceAllData. Safe because
// no set is logged and the whole session goes with them, so no counting inside a
// session can shift.
export async function deleteEmptySession(sessionId) {
  await db.transaction('rw', db.sessions, db.sets, async () => {
    const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
    if (sets.some((s) => s.done)) throw new Error('Session has logged sets; not deleted.');
    await db.sets.bulkDelete(sets.map((s) => s.id));
    await db.sessions.delete(sessionId);
  });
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
// UI — see settings.js. Irreversible; there is no soft-delete anywhere in this app.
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

// Restore: replaces every table with a backup's records, written exactly as
// saved. One transaction, so any failure rolls back and leaves the device as it
// was. That only holds with no try/catch and no non-Dexie await in here.
export async function replaceAllData(data) {
  const tables = ['programs', 'workouts', 'exercises', 'ladderPresets', 'sessions', 'sets', 'bodyMetrics'];
  await db.transaction('rw', db.programs, db.workouts, db.exercises, db.ladderPresets, db.sessions, db.sets, db.bodyMetrics, async () => {
    for (const t of tables) {
      await db[t].clear();
      await db[t].bulkPut(data[t]);
    }
  });
}
