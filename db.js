// Dexie database instance + schema. See docs/data-model.md for the full spec.
import Dexie from './lib/dexie.mjs';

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
