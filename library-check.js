// Read-only check of the user's library against the proposed calisthenics conversion.
// Nothing in this file writes to the database.
import { db } from './db.js';
import { MODES } from './util.js';

const PUSH_UP_RUNGS = ['Incline', 'Knee', 'Standard', 'Diamond', 'Archer', 'Pseudo-planche'];

export const CONVERSION_PLAN = [
  { name: 'Chest-to-Bar Explosive Pull-up', rungs: ['Pull-up', 'Chest-to-bar', 'Explosive chest-to-bar'], targetRung: 'Explosive chest-to-bar' },
  { name: 'Band-Assisted Muscle-Up', rungs: ['Heavy band', 'Medium band', 'Light band', 'No band'], targetRung: 'Medium band' },
  { name: 'Slow Negative Muscle-Up', rungs: ['3s negative', '5s negative', '8s negative'], targetRung: '5s negative' },
  { name: 'Straight-Bar Dip', rungs: ['Band-assisted', 'Bodyweight'], targetRung: 'Bodyweight' },
  { name: 'Hanging Leg Raise', rungs: ['Knee raise', 'Bent-leg raise', 'Straight-leg raise', 'Toes-to-bar'], targetRung: 'Straight-leg raise' },
  { name: 'Shoulder Taps', rungs: ['Wall-supported', 'Freestanding'], targetRung: 'Wall-supported' },
  { name: 'Freestanding Handstand Attempt', rungs: ['Kick-up', 'Freestanding'], targetRung: 'Kick-up' },
  { name: 'Wide-Grip Pull-up', rungs: ['Band-assisted', 'Bodyweight'], targetRung: 'Bodyweight' },
  { name: 'Push-up', rungs: PUSH_UP_RUNGS, targetRung: 'Standard' },
  { name: 'Ring Rows', rungs: ['Bent-knee', 'Straight-leg', 'Feet elevated'], targetRung: 'Straight-leg' }
];

const key = (name) => name.trim().toLowerCase();

export async function checkLibrary() {
  const [exercises, workouts, sets] = await Promise.all([
    db.exercises.toArray(), db.workouts.toArray(), db.sets.toArray()
  ]);
  const plan = new Map(CONVERSION_PLAN.map((p) => [key(p.name), p]));

  const usage = (exId) => {
    const days = workouts.filter((w) => (w.exercises || []).some((i) => i.exerciseId === exId));
    const items = days.flatMap((w) => w.exercises.filter((i) => i.exerciseId === exId).map((i) => ({ day: w.name, item: i })));
    const logged = sets.filter((s) => s.exerciseId === exId && s.done);
    return { days: days.map((w) => w.name), items, logged };
  };

  const toConvert = [];
  const alreadyDone = [];
  const maybe = [];
  for (const ex of exercises) {
    const p = plan.get(key(ex.name));
    const u = usage(ex.id);
    if (p) {
      if (ex.mode !== MODES.WEIGHTED) { alreadyDone.push({ ex, mode: ex.mode }); continue; }
      toConvert.push({
        ex, plan: p, days: u.days,
        targets: u.items.map(({ day, item }) => ({ day, from: `${item.sets} × ${item.reps ?? '?'} @ ${item.weight ?? 0} kg`, to: `${item.sets} × ${item.reps ?? '?'} @ ${p.targetRung}` })),
        loggedCount: u.logged.length,
        weightedCount: u.logged.filter((s) => Number(s.weight) > 0).length
      });
    } else if (ex.mode === MODES.WEIGHTED && !/weighted/i.test(ex.name)) {
      const allZeroTargets = u.items.length > 0 && u.items.every(({ item }) => !Number(item.weight));
      const allZeroSets = u.logged.every((s) => !Number(s.weight));
      if (allZeroTargets && allZeroSets) maybe.push({ ex, days: u.days, loggedCount: u.logged.length });
    }
  }
  const found = new Set(exercises.map((e) => key(e.name)));
  const missing = CONVERSION_PLAN.filter((p) => !found.has(key(p.name))).map((p) => p.name);
  return { toConvert, alreadyDone, maybe, missing, total: exercises.length };
}
