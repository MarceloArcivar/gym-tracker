// Sample-program data + the loader that instantiates one into Dexie for onboarding.
// Names shared with starter-exercises.js must stay identical there (name, mode, rungs): keep the two in step.
import { db, createExercise, createProgram, createWorkout, setActiveProgram } from './db.js';
import { MODES, todayString } from './util.js';

// Each sample program is declared once here: its exercises (deduped by name+mode),
// then its workout days referencing those exercises by name.
const PUSH_UP_RUNGS = ['Incline', 'Knee', 'Standard', 'Diamond', 'Archer', 'Pseudo-planche'];

const SAMPLES = {
  fullbody: {
    name: '3-Day Full Body',
    description: 'Simple and balanced — every major muscle, three times a week. Great place to start.',
    recommended: true,
    sessionsPerWeekGoal: 3,
    exercises: [
      { name: 'Back Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Romanian Deadlift', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Lat Pulldown', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Leg Press', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 5 },
      { name: 'Push-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Chest', rungs: PUSH_UP_RUNGS },
      { name: 'Pull-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Negatives', 'Band-assisted', 'Bodyweight'] },
      { name: 'Hanging Leg Raise', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Core', rungs: ['Knee raise', 'Bent-leg raise', 'Straight-leg raise', 'Toes-to-bar'] },
      { name: 'Plank', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Knees', 'Full', 'Long-lever'] }
    ],
    workouts: [
      { name: 'Full Body A', items: [
        { exercise: 'Back Squat', sets: 3, reps: 8, weight: 30 },
        { exercise: 'Bench Press', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Barbell Row', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Push-up', sets: 3, targetReps: 8, targetRung: 'Standard' },
        { exercise: 'Plank', sets: 3, targetDuration: 30, targetRung: 'Full' }
      ]},
      { name: 'Full Body B', items: [
        { exercise: 'Romanian Deadlift', sets: 3, reps: 8, weight: 30 },
        { exercise: 'Overhead Press', sets: 3, reps: 8, weight: 15 },
        { exercise: 'Lat Pulldown', sets: 3, reps: 10, weight: 30 },
        { exercise: 'Pull-up', sets: 3, targetReps: 5, targetRung: 'Band-assisted' },
        { exercise: 'Hanging Leg Raise', sets: 3, targetReps: 10, targetRung: 'Knee raise' }
      ]},
      { name: 'Full Body C', items: [
        { exercise: 'Leg Press', sets: 3, reps: 10, weight: 60 },
        { exercise: 'Overhead Press', sets: 3, reps: 8, weight: 15 },
        { exercise: 'Barbell Row', sets: 3, reps: 8, weight: 25 },
        { exercise: 'Push-up', sets: 3, targetReps: 8, targetRung: 'Standard' },
        { exercise: 'Plank', sets: 3, targetDuration: 30, targetRung: 'Full' }
      ]}
    ]
  },
  ppl: {
    name: '4-Day Push / Pull / Legs + Skill',
    description: 'Weighted lifts with muscle-up & handstand progressions built in.',
    sessionsPerWeekGoal: 4,
    exercises: [
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Lat Pulldown', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Face Pull', mode: MODES.WEIGHTED, muscle: 'Back', increment: 1.25 },
      { name: 'Barbell Curl', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Incline Dumbbell Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2 },
      { name: 'Lateral Raise', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 1 },
      { name: 'Triceps Pushdown', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Back Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Romanian Deadlift', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Leg Press', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 5 },
      { name: 'Leg Curl', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Calf Raise', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Hanging Leg Raise', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Core', rungs: ['Knee raise', 'Bent-leg raise', 'Straight-leg raise', 'Toes-to-bar'] },
      { name: 'Muscle-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Jumping', 'Band-assisted', 'Kipping', 'Strict'] },
      { name: 'Push-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Chest', rungs: PUSH_UP_RUNGS },
      { name: 'Handstand Hold', mode: MODES.SKILL_HOLD, muscle: 'Shoulders', rungs: ['Wall-assisted', 'Freestanding attempt', 'Freestanding'] },
      { name: 'L-sit Hold', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Tuck', 'One-leg', 'Full'] },
      { name: 'Plank', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Knees', 'Full', 'Long-lever'] }
    ],
    workouts: [
      { name: 'Pull A', items: [
        { exercise: 'Weighted Pull-up', sets: 4, reps: 6, weight: 10 },
        { exercise: 'Muscle-up', sets: 4, targetReps: 3, targetRung: 'Jumping' },
        { exercise: 'Barbell Row', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Lat Pulldown', sets: 3, reps: 10, weight: 30 },
        { exercise: 'Face Pull', sets: 3, reps: 15, weight: 10 },
        { exercise: 'Barbell Curl', sets: 3, reps: 10, weight: 15 }
      ]},
      { name: 'Push A', items: [
        { exercise: 'Handstand Hold', sets: 3, targetDuration: 20, targetRung: 'Wall-assisted' },
        { exercise: 'Bench Press', sets: 4, reps: 6, weight: 30 },
        { exercise: 'Overhead Press', sets: 4, reps: 8, weight: 20 },
        { exercise: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 12 },
        { exercise: 'Lateral Raise', sets: 3, reps: 12, weight: 6 },
        { exercise: 'Triceps Pushdown', sets: 3, reps: 10, weight: 15 }
      ]},
      { name: 'Legs', items: [
        { exercise: 'Back Squat', sets: 4, reps: 6, weight: 40 },
        { exercise: 'Romanian Deadlift', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Leg Press', sets: 3, reps: 10, weight: 60 },
        { exercise: 'Leg Curl', sets: 3, reps: 12, weight: 20 },
        { exercise: 'Calf Raise', sets: 4, reps: 15, weight: 20 },
        { exercise: 'Hanging Leg Raise', sets: 3, targetReps: 10, targetRung: 'Knee raise' }
      ]},
      { name: 'Skill & Accessories', items: [
        { exercise: 'Muscle-up', sets: 4, targetReps: 3, targetRung: 'Jumping' },
        { exercise: 'Handstand Hold', sets: 3, targetDuration: 20, targetRung: 'Wall-assisted' },
        { exercise: 'L-sit Hold', sets: 3, targetDuration: 15, targetRung: 'Tuck' },
        { exercise: 'Push-up', sets: 3, targetReps: 10, targetRung: 'Standard' },
        { exercise: 'Plank', sets: 3, targetDuration: 30, targetRung: 'Full' }
      ]}
    ]
  },
  bodypart: {
    name: '5-Day Body-part Split',
    description: 'Higher volume, one focus per day.',
    sessionsPerWeekGoal: 5,
    exercises: [
      { name: 'Bench Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Incline Dumbbell Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2 },
      { name: 'Machine Chest Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Cable Fly', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 1.25 },
      { name: 'Push-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Chest', rungs: PUSH_UP_RUNGS },
      { name: 'Barbell Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Lat Pulldown', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Seated Cable Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Face Pull', mode: MODES.WEIGHTED, muscle: 'Back', increment: 1.25 },
      { name: 'Back Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Romanian Deadlift', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Leg Press', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 5 },
      { name: 'Leg Curl', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Calf Raise', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Arnold Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2 },
      { name: 'Lateral Raise', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 1 },
      { name: 'Rear Delt Fly', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 1 },
      { name: 'Shrug', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Barbell Curl', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Triceps Pushdown', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Hammer Curl', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1 },
      { name: 'Overhead Triceps Extension', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1.25 },
      { name: 'Incline Dumbbell Curl', mode: MODES.WEIGHTED, muscle: 'Arms', increment: 1 }
    ],
    workouts: [
      { name: 'Chest', items: [
        { exercise: 'Bench Press', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 12 },
        { exercise: 'Machine Chest Press', sets: 3, reps: 10, weight: 30 },
        { exercise: 'Cable Fly', sets: 3, reps: 12, weight: 10 },
        { exercise: 'Push-up', sets: 3, targetReps: 12, targetRung: 'Standard' }
      ]},
      { name: 'Back', items: [
        { exercise: 'Barbell Row', sets: 4, reps: 8, weight: 30 },
        { exercise: 'Weighted Pull-up', sets: 3, reps: 6, weight: 5 },
        { exercise: 'Lat Pulldown', sets: 3, reps: 10, weight: 30 },
        { exercise: 'Seated Cable Row', sets: 3, reps: 10, weight: 30 },
        { exercise: 'Face Pull', sets: 3, reps: 15, weight: 10 }
      ]},
      { name: 'Legs', items: [
        { exercise: 'Back Squat', sets: 4, reps: 8, weight: 40 },
        { exercise: 'Romanian Deadlift', sets: 3, reps: 8, weight: 30 },
        { exercise: 'Leg Press', sets: 3, reps: 10, weight: 60 },
        { exercise: 'Leg Curl', sets: 3, reps: 12, weight: 20 },
        { exercise: 'Calf Raise', sets: 4, reps: 15, weight: 20 }
      ]},
      { name: 'Shoulders', items: [
        { exercise: 'Overhead Press', sets: 4, reps: 8, weight: 20 },
        { exercise: 'Arnold Press', sets: 3, reps: 10, weight: 10 },
        { exercise: 'Lateral Raise', sets: 3, reps: 12, weight: 6 },
        { exercise: 'Rear Delt Fly', sets: 3, reps: 12, weight: 5 },
        { exercise: 'Shrug', sets: 3, reps: 12, weight: 20 }
      ]},
      { name: 'Arms', items: [
        { exercise: 'Barbell Curl', sets: 3, reps: 10, weight: 15 },
        { exercise: 'Triceps Pushdown', sets: 3, reps: 10, weight: 15 },
        { exercise: 'Hammer Curl', sets: 3, reps: 10, weight: 8 },
        { exercise: 'Overhead Triceps Extension', sets: 3, reps: 10, weight: 10 },
        { exercise: 'Incline Dumbbell Curl', sets: 3, reps: 12, weight: 6 }
      ]}
    ]
  },
  myroutine: {
    name: '4-Day Pull / Push / Legs / Upper',
    description: 'Muscle-up & handstand skill work, weighted strength, and a lighter upper day.',
    advanced: true,
    sessionsPerWeekGoal: 4,
    exercises: [
      { name: 'Weighted Pull-up', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Chest-to-Bar Explosive Pull-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Pull-up', 'Chest-to-bar', 'Explosive chest-to-bar'] },
      { name: 'Band-Assisted Muscle-Up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Heavy band', 'Medium band', 'Light band', 'No band'] },
      { name: 'Slow Negative Muscle-Up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['3s negative', '5s negative', '8s negative'] },
      { name: 'Straight-Bar Dip', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Chest', rungs: ['Band-assisted', 'Bodyweight'] },
      { name: 'Seated Cable Row', mode: MODES.WEIGHTED, muscle: 'Back', increment: 2.5 },
      { name: 'Hanging Leg Raise', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Core', rungs: ['Knee raise', 'Bent-leg raise', 'Straight-leg raise', 'Toes-to-bar'] },
      { name: 'Handstand Hold', mode: MODES.SKILL_HOLD, muscle: 'Shoulders', rungs: ['Wall-assisted', 'Freestanding attempt', 'Freestanding'] },
      { name: 'Shoulder Taps', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Shoulders', rungs: ['Wall-supported', 'Freestanding'] },
      { name: 'Freestanding Handstand Attempt', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Shoulders', rungs: ['Kick-up', 'Freestanding'] },
      { name: 'Weighted Dip', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2.5 },
      { name: 'Overhead Press', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 2.5 },
      { name: 'Incline Dumbbell Press', mode: MODES.WEIGHTED, muscle: 'Chest', increment: 2 },
      { name: 'Hollow Hold', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Tuck', 'One-leg', 'Full'] },
      { name: 'Back Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Romanian Deadlift', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Bulgarian Split Squat', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Leg Curl', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Leg Extension', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Calf Raise', mode: MODES.WEIGHTED, muscle: 'Legs', increment: 2.5 },
      { name: 'Tuck/Straddle Planche Lean', mode: MODES.SKILL_HOLD, muscle: 'Chest', rungs: ['Tuck', 'Straddle'] },
      { name: 'L-sit Hold', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Tuck', 'One-leg', 'Full'] },
      { name: 'Wide-Grip Pull-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Back', rungs: ['Band-assisted', 'Bodyweight'] },
      { name: 'Face Pull', mode: MODES.WEIGHTED, muscle: 'Back', increment: 1.25 },
      { name: 'Push-up', mode: MODES.BODYWEIGHT_PROGRESSION, muscle: 'Chest', rungs: PUSH_UP_RUNGS },
      { name: 'Lateral Raise', mode: MODES.WEIGHTED, muscle: 'Shoulders', increment: 1 },
      { name: 'Plank with Shoulder Taps', mode: MODES.SKILL_HOLD, muscle: 'Core', rungs: ['Hold'] }
    ],
    workouts: [
      { name: 'Pull + Muscle-up', items: [
        { exercise: 'Chest-to-Bar Explosive Pull-up', sets: 4, targetReps: 3, targetRung: 'Explosive chest-to-bar' },
        { exercise: 'Band-Assisted Muscle-Up', sets: 4, targetReps: 3, targetRung: 'Medium band' },
        { exercise: 'Slow Negative Muscle-Up', sets: 3, targetReps: 1, targetRung: '5s negative' },
        { exercise: 'Straight-Bar Dip', sets: 3, targetReps: 5, targetRung: 'Bodyweight' },
        { exercise: 'Weighted Pull-up', sets: 4, reps: 5, weight: 0 },
        { exercise: 'Seated Cable Row', sets: 3, reps: 10, weight: 0 },
        { exercise: 'Hanging Leg Raise', sets: 4, targetReps: 8, targetRung: 'Straight-leg raise' }
      ]},
      { name: 'Push + Handstand', items: [
        { exercise: 'Handstand Hold', sets: 4, targetDuration: 40, targetRung: 'Wall-assisted' },
        { exercise: 'Shoulder Taps', sets: 3, targetReps: 10, targetRung: 'Wall-supported' },
        { exercise: 'Freestanding Handstand Attempt', sets: 1, targetReps: 9, targetRung: 'Kick-up' },
        { exercise: 'Weighted Dip', sets: 4, reps: 6, weight: 0 },
        { exercise: 'Overhead Press', sets: 4, reps: 5, weight: 0 },
        { exercise: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 0 },
        { exercise: 'Hollow Hold', sets: 3, targetDuration: 40, targetRung: 'Full' }
      ]},
      { name: 'Legs', items: [
        { exercise: 'Back Squat', sets: 5, reps: 5, weight: 0 },
        { exercise: 'Romanian Deadlift', sets: 4, reps: 8, weight: 0 },
        { exercise: 'Bulgarian Split Squat', sets: 3, reps: 10, weight: 0 },
        { exercise: 'Leg Curl', sets: 3, reps: 12, weight: 0 },
        { exercise: 'Leg Extension', sets: 3, reps: 12, weight: 0 },
        { exercise: 'Calf Raise', sets: 4, reps: 15, weight: 0 }
      ]},
      { name: 'Upper #2', items: [
        { exercise: 'Tuck/Straddle Planche Lean', sets: 3, targetDuration: 20, targetRung: 'Tuck' },
        { exercise: 'L-sit Hold', sets: 3, targetDuration: 20, targetRung: 'Full' },
        { exercise: 'Wide-Grip Pull-up', sets: 4, targetReps: 10, targetRung: 'Bodyweight' },
        { exercise: 'Face Pull', sets: 3, reps: 15, weight: 0 },
        { exercise: 'Push-up', sets: 4, targetReps: 12, targetRung: 'Standard' },
        { exercise: 'Lateral Raise', sets: 3, reps: 15, weight: 0 },
        { exercise: 'Plank with Shoulder Taps', sets: 3, targetDuration: 30, targetRung: 'Hold' }
      ]}
    ]
  }
};

export function getSampleList() {
  return Object.entries(SAMPLES).map(([key, s]) => {
    const counts = s.workouts.map((w) => w.items.length);
    const lo = Math.min(...counts);
    const hi = Math.max(...counts);
    return {
      key, name: s.name, description: s.description,
      recommended: !!s.recommended, advanced: !!s.advanced,
      meta: `${s.workouts.length} days · ${lo === hi ? lo : `${lo}–${hi}`} exercises a day`
    };
  });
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
    startedAt: todayString(),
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
