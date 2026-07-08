// Sample-program data + the loader that instantiates one into Dexie for onboarding.
import { db, createExercise, createProgram, createWorkout, setActiveProgram } from './db.js';
import { MODES } from './util.js';

// Each sample program is declared once here: its exercises (deduped by name+mode),
// then its workout days referencing those exercises by name.
const SAMPLES = {
  ppl: {
    name: '4-Day Push / Pull / Legs + Skill',
    description: "Weighted lifts with muscle-up & handstand progressions built in.",
    recommended: true,
    sessionsPerWeekGoal: 4,
    exercises: [
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Romanian Deadlift', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Muscle-up progression', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Tuck', 'Advanced tuck', 'Straddle', 'Full'] },
      { name: 'Handstand hold', mode: MODES.SKILL_HOLD, muscle: 'Shoulders', rungs: ['Wall-assisted', 'Freestanding attempt', 'Freestanding'] }
    ],
    workouts: [
      { name: 'Pull A', items: [
        { exercise: 'Weighted Pull-up', sets: 4, reps: 6, weight: 10 },
        { exercise: 'Barbell Row', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Muscle-up progression', sets: 4, targetReps: 5, targetRung: 'Tuck' }
      ]},
      { name: 'Push A', items: [
        { exercise: 'Bench Press', sets: 4, reps: 6, weight: 30 },
        { exercise: 'Overhead Press', sets: 4, reps: 8, weight: 20 },
        { exercise: 'Handstand hold', sets: 3, targetDuration: 20, targetRung: 'Wall-assisted' }
      ]},
      { name: 'Legs', items: [
        { exercise: 'Squat', sets: 4, reps: 6, weight: 40 },
        { exercise: 'Romanian Deadlift', sets: 4, reps: 8, weight: 30 }
      ]},
      { name: 'Skill & Accessories', items: [
        { exercise: 'Muscle-up progression', sets: 4, targetReps: 5, targetRung: 'Tuck' },
        { exercise: 'Handstand hold', sets: 3, targetDuration: 20, targetRung: 'Wall-assisted' }
      ]}
    ]
  },
  fullbody: {
    name: '3-Day Full Body',
    description: 'Simple, frequent, great to start.',
    recommended: false,
    sessionsPerWeekGoal: 3,
    exercises: [
      { name: 'Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Plank hold', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['30s hold', '60s hold', '90s hold'] }
    ],
    workouts: [
      { name: 'Full Body A', items: [
        { exercise: 'Squat', sets: 3, reps: 8, weight: 30 },
        { exercise: 'Bench Press', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Weighted Pull-up', sets: 3, reps: 6, weight: 5 }
      ]},
      { name: 'Full Body B', items: [
        { exercise: 'Overhead Press', sets: 3, reps: 8, weight: 15 },
        { exercise: 'Barbell Row', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Plank hold', sets: 3, targetDuration: 30, targetRung: '30s hold' }
      ]},
      { name: 'Full Body C', items: [
        { exercise: 'Squat', sets: 3, reps: 8, weight: 30 },
        { exercise: 'Bench Press', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Barbell Row', sets: 3, reps: 8, weight: 25 }
      ]}
    ]
  },
  bodypart: {
    name: '5-Day Body-part Split',
    description: 'Higher volume, one focus per day.',
    recommended: false,
    sessionsPerWeekGoal: 5,
    exercises: [
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Incline Dumbbell Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2 },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Leg Press', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Lateral Raise', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 1 },
      { name: 'Barbell Curl', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Triceps Pushdown', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 }
    ],
    workouts: [
      { name: 'Chest', items: [
        { exercise: 'Bench Press', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 12 }
      ]},
      { name: 'Back', items: [
        { exercise: 'Barbell Row', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Weighted Pull-up', sets: 3, reps: 6, weight: 5 }
      ]},
      { name: 'Legs', items: [
        { exercise: 'Squat', sets: 4, reps: 8, weight: 40 },
        { exercise: 'Leg Press', sets: 3, reps: 10, weight: 60 }
      ]},
      { name: 'Shoulders', items: [
        { exercise: 'Overhead Press', sets: 4, reps: 8, weight: 20 },
        { exercise: 'Lateral Raise', sets: 3, reps: 12, weight: 6 }
      ]},
      { name: 'Arms', items: [
        { exercise: 'Barbell Curl', sets: 3, reps: 10, weight: 15 },
        { exercise: 'Triceps Pushdown', sets: 3, reps: 10, weight: 15 }
      ]}
    ]
  }
};

export function getSampleList() {
  return Object.entries(SAMPLES).map(([key, s]) => ({
    key, name: s.name, description: s.description, recommended: s.recommended
  }));
}

export function getSample(key) {
  return SAMPLES[key];
}

// Creates the exercises, workouts and program for a sample, and activates it.
// Reuses an existing exercise if one with the same name+mode already exists in the library.
export async function loadSampleProgram(key) {
  const sample = SAMPLES[key];
  if (!sample) throw new Error(`Unknown sample: ${key}`);

  const existing = await db.exercises.toArray();
  const exerciseIdByName = {};

  for (const spec of sample.exercises) {
    const found = existing.find((e) => e.name === spec.name && e.mode === spec.mode);
    if (found) {
      exerciseIdByName[spec.name] = found.id;
      continue;
    }
    const data = { name: spec.name, mode: spec.mode, muscles: [spec.muscle] };
    if (spec.mode === MODES.WEIGHTED) data.increment = spec.increment;
    else data.rungs = spec.rungs;
    const created = await createExercise(data);
    exerciseIdByName[spec.name] = created.id;
  }

  const program = await createProgram({
    name: sample.name,
    startedAt: new Date().toISOString().slice(0, 10),
    sessionsPerWeekGoal: sample.sessionsPerWeekGoal
  });

  for (const w of sample.workouts) {
    const workout = await createWorkout({ programId: program.id, name: w.name });
    const items = w.items.map((it, i) => ({
      exerciseId: exerciseIdByName[it.exercise],
      order: i,
      sets: it.sets,
      ...(it.reps !== undefined ? { reps: it.reps, weight: it.weight } : {}),
      ...(it.targetReps !== undefined ? { targetRung: it.targetRung, targetReps: it.targetReps } : {}),
      ...(it.targetDuration !== undefined ? { targetRung: it.targetRung, targetDuration: it.targetDuration } : {})
    }));
    await db.workouts.update(workout.id, { exercises: items });
  }

  await setActiveProgram(program.id);
  return program;
}
