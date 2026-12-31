// The starter list of 76 common exercises + the loaders that add it to the library:
// automatically on a brand-new phone, and on demand (only the missing names).
// Only ever adds exercises; never changes or removes one.
// Names that are also in a sample in seed.js must stay identical there (name, mode,
// rungs), or loading that sample creates a near-duplicate: keep the two in step.
// isUntouchedStarterLibrary says whether a library is exactly this list as added
// (restore then needs no phone backup first).
import { db, createExercise } from './db.js';
import { MODES } from './util.js';
import { normalizeName } from './plan-import.js';

const W = MODES.WEIGHTED;
const LADDER = MODES.BODYWEIGHT_PROGRESSION;
const HOLD = MODES.SKILL_HOLD;

const STARTER_EXERCISES = [
  { name: 'Bench Press', mode: W, muscle: 'Chest', increment: 2.5 },
  { name: 'Incline Bench Press', mode: W, muscle: 'Chest', increment: 2.5 },
  { name: 'Dumbbell Bench Press', mode: W, muscle: 'Chest', increment: 2 },
  { name: 'Incline Dumbbell Press', mode: W, muscle: 'Chest', increment: 2 },
  { name: 'Machine Chest Press', mode: W, muscle: 'Chest', increment: 2.5 },
  { name: 'Cable Fly', mode: W, muscle: 'Chest', increment: 1.25 },
  { name: 'Pec Deck', mode: W, muscle: 'Chest', increment: 2.5 },
  { name: 'Weighted Dip', mode: W, muscle: 'Chest', increment: 2.5 },
  { name: 'Barbell Row', mode: W, muscle: 'Back', increment: 2.5 },
  { name: 'Dumbbell Row', mode: W, muscle: 'Back', increment: 2 },
  { name: 'T-Bar Row', mode: W, muscle: 'Back', increment: 2.5 },
  { name: 'Seated Cable Row', mode: W, muscle: 'Back', increment: 2.5 },
  { name: 'Lat Pulldown', mode: W, muscle: 'Back', increment: 2.5 },
  { name: 'Straight-Arm Pulldown', mode: W, muscle: 'Back', increment: 1.25 },
  { name: 'Weighted Pull-up', mode: W, muscle: 'Back', increment: 2.5 },
  { name: 'Face Pull', mode: W, muscle: 'Back', increment: 1.25 },
  { name: 'Overhead Press', mode: W, muscle: 'Shoulders', increment: 2.5 },
  { name: 'Dumbbell Shoulder Press', mode: W, muscle: 'Shoulders', increment: 2 },
  { name: 'Machine Shoulder Press', mode: W, muscle: 'Shoulders', increment: 2.5 },
  { name: 'Arnold Press', mode: W, muscle: 'Shoulders', increment: 2 },
  { name: 'Lateral Raise', mode: W, muscle: 'Shoulders', increment: 1 },
  { name: 'Rear Delt Fly', mode: W, muscle: 'Shoulders', increment: 1 },
  { name: 'Upright Row', mode: W, muscle: 'Shoulders', increment: 1.25 },
  { name: 'Shrug', mode: W, muscle: 'Shoulders', increment: 2.5 },
  { name: 'Barbell Curl', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Dumbbell Curl', mode: W, muscle: 'Arms', increment: 1 },
  { name: 'Hammer Curl', mode: W, muscle: 'Arms', increment: 1 },
  { name: 'Incline Dumbbell Curl', mode: W, muscle: 'Arms', increment: 1 },
  { name: 'Preacher Curl', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Cable Curl', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Triceps Pushdown', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Overhead Triceps Extension', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Skull Crusher', mode: W, muscle: 'Arms', increment: 1.25 },
  { name: 'Close-Grip Bench Press', mode: W, muscle: 'Arms', increment: 2.5 },
  { name: 'Back Squat', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Front Squat', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Goblet Squat', mode: W, muscle: 'Legs', increment: 2 },
  { name: 'Hack Squat', mode: W, muscle: 'Legs', increment: 5 },
  { name: 'Leg Press', mode: W, muscle: 'Legs', increment: 5 },
  { name: 'Deadlift', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Romanian Deadlift', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Hip Thrust', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Bulgarian Split Squat', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Walking Lunge', mode: W, muscle: 'Legs', increment: 2 },
  { name: 'Leg Extension', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Leg Curl', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Hip Abduction', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Hip Adduction', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Calf Raise', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Seated Calf Raise', mode: W, muscle: 'Legs', increment: 2.5 },
  { name: 'Cable Crunch', mode: W, muscle: 'Core', increment: 2.5 },
  { name: 'Kettlebell Swing', mode: W, muscle: 'Full body', increment: 2 },

  { name: 'Push-up', mode: LADDER, muscle: 'Chest', rungs: ['Incline', 'Knee', 'Standard', 'Diamond', 'Archer', 'Pseudo-planche'] },
  { name: 'Dip', mode: LADDER, muscle: 'Chest', rungs: ['Bench dip', 'Band-assisted', 'Bodyweight', 'Ring dip'] },
  { name: 'Pull-up', mode: LADDER, muscle: 'Back', rungs: ['Negatives', 'Band-assisted', 'Bodyweight'] },
  { name: 'Chin-up', mode: LADDER, muscle: 'Back', rungs: ['Negatives', 'Band-assisted', 'Bodyweight'] },
  { name: 'Inverted Row', mode: LADDER, muscle: 'Back', rungs: ['High bar', 'Low bar', 'Feet elevated', 'Archer'] },
  { name: 'Muscle-up', mode: LADDER, muscle: 'Back', rungs: ['Jumping', 'Band-assisted', 'Kipping', 'Strict'] },
  { name: 'Handstand Push-up', mode: LADDER, muscle: 'Shoulders', rungs: ['Pike push-up', 'Elevated pike', 'Wall negative', 'Wall', 'Freestanding'] },
  { name: 'Pistol Squat', mode: LADDER, muscle: 'Legs', rungs: ['Bodyweight squat', 'Box pistol', 'Assisted pistol', 'Pistol'] },
  { name: 'Nordic Curl', mode: LADDER, muscle: 'Legs', rungs: ['Partial negatives', 'Full negatives', 'Full'] },
  { name: 'Hanging Leg Raise', mode: LADDER, muscle: 'Core', rungs: ['Knee raise', 'Bent-leg raise', 'Straight-leg raise', 'Toes-to-bar'] },
  { name: 'Ab Wheel Rollout', mode: LADDER, muscle: 'Core', rungs: ['Knees, partial', 'Knees, full', 'Standing'] },
  { name: 'Dragon Flag', mode: LADDER, muscle: 'Core', rungs: ['Negatives', 'Tuck', 'Full'] },
  { name: 'Plank', mode: HOLD, muscle: 'Core', rungs: ['Knees', 'Full', 'Long-lever'] },
  { name: 'Side Plank', mode: HOLD, muscle: 'Core', rungs: ['Knees', 'Full', 'Leg raised'] },
  { name: 'Hollow Hold', mode: HOLD, muscle: 'Core', rungs: ['Tuck', 'One-leg', 'Full'] },
  { name: 'L-sit Hold', mode: HOLD, muscle: 'Core', rungs: ['Tuck', 'One-leg', 'Full'] },
  { name: 'Arch Hold', mode: HOLD, muscle: 'Back', rungs: ['Arms by sides', 'Arms overhead'] },
  { name: 'Dead Hang', mode: HOLD, muscle: 'Back', rungs: ['Two-arm', 'Active hang', 'One-arm'] },
  { name: 'Front Lever', mode: HOLD, muscle: 'Back', rungs: ['Tuck', 'Advanced tuck', 'One-leg', 'Straddle', 'Full'] },
  { name: 'Back Lever', mode: HOLD, muscle: 'Back', rungs: ['Tuck', 'Advanced tuck', 'Straddle', 'Full'] },
  { name: 'Handstand Hold', mode: HOLD, muscle: 'Shoulders', rungs: ['Wall-assisted', 'Freestanding attempt', 'Freestanding'] },
  { name: 'Planche', mode: HOLD, muscle: 'Shoulders', rungs: ['Lean', 'Tuck', 'Advanced tuck', 'Straddle', 'Full'] },
  { name: 'Support Hold', mode: HOLD, muscle: 'Arms', rungs: ['Parallel bars', 'Rings', 'Rings turned out'] },
  { name: 'Wall Sit', mode: HOLD, muscle: 'Legs', rungs: ['Two-leg', 'Single-leg'] }
];

function missingFrom(library) {
  const have = new Set(library.map((e) => normalizeName(e.name)));
  return STARTER_EXERCISES.filter((s) => !have.has(normalizeName(s.name)));
}

function createStarter(spec) {
  const data = { name: spec.name, mode: spec.mode, muscles: [spec.muscle] };
  if (spec.mode === MODES.WEIGHTED) data.increment = spec.increment;
  else data.rungs = [...spec.rungs];
  return createExercise(data);
}

const sameList = (a, b) => Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);

// Must compare every field createStarter writes: a new field added there must be checked here too.
function matchesStarter(exercise, spec) {
  const valueKey = spec.mode === MODES.WEIGHTED ? 'increment' : 'rungs';
  const allowed = new Set(['id', 'modifiedAt', 'name', 'mode', 'muscles', valueKey]);
  if (!Object.keys(exercise).every((k) => allowed.has(k))) return false;
  if (exercise.name !== spec.name || exercise.mode !== spec.mode) return false;
  if (!sameList(exercise.muscles, [spec.muscle])) return false;
  if (spec.mode === MODES.WEIGHTED) return exercise.increment === spec.increment;
  return sameList(exercise.rungs, spec.rungs);
}

export function isUntouchedStarterLibrary(exercises) {
  if (exercises.length !== STARTER_EXERCISES.length) return false;
  const byName = new Map(STARTER_EXERCISES.map((s) => [s.name, s]));
  const used = new Set();
  for (const exercise of exercises) {
    const spec = byName.get(exercise.name);
    if (!spec || used.has(spec.name) || !matchesStarter(exercise, spec)) return false;
    used.add(spec.name);
  }
  return true;
}

export async function listMissingStarterExercises() {
  return missingFrom(await db.exercises.toArray());
}

export async function addMissingStarterExercises() {
  let added = 0;
  await db.transaction('rw', db.exercises, async () => {
    const missing = missingFrom(await db.exercises.toArray());
    for (const spec of missing) {
      await createStarter(spec);
      added += 1;
    }
  });
  return added;
}

export async function addStarterLibraryIfNewPhone() {
  let added = 0;
  await db.transaction('rw', db.exercises, db.programs, async () => {
    if (await db.exercises.count() > 0 || await db.programs.count() > 0) return;
    for (const spec of STARTER_EXERCISES) {
      await createStarter(spec);
      added += 1;
    }
  });
  return added;
}
