// The progression-engine.md §7 test scenarios as made-up, in-memory data for
// engine-test.html. Records are shaped like the real ones (docs/data-model.md).
// Add a scenario here whenever §7 grows.
import { MODES } from './util.js';

const BENCH = { id: 'bench', name: 'Bench press', mode: MODES.WEIGHTED, increment: 2.5 };
const DIPS = { id: 'dips', name: 'Dips', mode: MODES.WEIGHTED, increment: 2.5 };
const PULLUP = { id: 'wpullup', name: 'Weighted pull-up', mode: MODES.WEIGHTED, increment: 2.5 };
const PLANCHE = { id: 'planche', name: 'Planche', mode: MODES.SKILL_HOLD, rungs: ['Tuck', 'Advanced tuck', 'Straddle', 'Full'] };

const DATES = ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26', '2026-02-02', '2026-02-09', '2026-02-16'];
const S = (n) => DATES[n - 1];

function lifted(exercise, sets, reps, weight) {
  return { exerciseId: exercise.id, sets, reps, weight };
}

function held(exercise, sets, targetDuration, targetRung) {
  return { exerciseId: exercise.id, sets, targetRung, targetDuration };
}

function day(id, name, items) {
  return { id, name, exercises: items };
}

function lifts(exercise, weight, reps) {
  return reps.map((r) => ({ ex: exercise.id, weight, reps: r }));
}

function holds(exercise, rung, durations) {
  return durations.map((d) => ({ ex: exercise.id, rung, duration: d }));
}

function skip(spec) {
  return { ...spec, skip: true };
}

function notLogged(spec) {
  return { ...spec, open: true };
}

// Set order = the order given; modifiedAt = that date at 10:00 plus one minute per set.
function session(id, workout, date, setSpecs) {
  const base = new Date(`${date}T10:00:00`).getTime();
  const sets = setSpecs.map((spec, i) => ({
    id: `${id}-set${i + 1}`,
    sessionId: id,
    exerciseId: spec.ex,
    order: i,
    weight: spec.weight ?? null,
    reps: spec.reps ?? null,
    rung: spec.rung ?? null,
    duration: spec.duration ?? null,
    done: !spec.skip && !spec.open,
    skipped: !!spec.skip,
    modifiedAt: base + i * 60000
  }));
  return { session: { id, workoutId: workout.id, date, targetsSnapshot: structuredClone(workout.exercises) }, sets };
}

function world(exercises, workouts, sessionParts) {
  return {
    exercises,
    workouts,
    sessions: sessionParts.map((p) => p.session),
    sets: sessionParts.flatMap((p) => p.sets)
  };
}

const pushA = day('pushA', 'Push A', [lifted(BENCH, 3, 8, 60)]);

function benchWorld(sessionSpecs) {
  return world([BENCH], [pushA], sessionSpecs.map(([n, specs]) => session(`S${n}`, pushA, S(n), specs)));
}

const clean60 = () => lifts(BENCH, 60, [8, 8, 8]);

const skillDay = day('skill', 'Skill', [held(PLANCHE, 2, 10, 'Straddle')]);
const plancheSessions = (s3Second) => [
  session('S1', skillDay, S(1), holds(PLANCHE, 'Straddle', [10, 12])),
  session('S2', skillDay, S(2), holds(PLANCHE, 'Straddle', [10, 12])),
  session('S3', skillDay, S(3), [...holds(PLANCHE, 'Straddle', [10]), s3Second])
];

const pullA = day('pullA', 'Pull A', [lifted(PULLUP, 3, 5, 10)]);
const pullB = day('pullB', 'Pull B', [lifted(PULLUP, 3, 5, 10)]);
const pullWorld = world([PULLUP], [pullA, pullB], [
  session('A1', pullA, S(1), lifts(PULLUP, 10, [5, 5, 5])),
  session('B2', pullB, S(2), lifts(PULLUP, 10, [5, 5, 5])),
  session('A3', pullA, S(3), lifts(PULLUP, 10, [5, 5, 5])),
  session('B4', pullB, S(4), lifts(PULLUP, 10, [5, 5, 5])),
  session('A5', pullA, S(5), lifts(PULLUP, 10, [5, 5, 5]))
]);

// S3 mirrors performSwap in session.js: the same rows, the unlogged ones re-targeted to Dips.
const swapWorld = world([BENCH, DIPS], [pushA], [
  session('S1', pushA, S(1), clean60()),
  session('S2', pushA, S(2), clean60()),
  session('S3', pushA, S(3), [...lifts(BENCH, 60, [5]), ...lifts(DIPS, 20, [8, 8])]),
  session('S4', pushA, S(4), clean60())
]);

export const SCENARIOS = [
  {
    n: 1,
    name: 'Ready (weighted)',
    parts: [{
      world: benchWorld([[1, clean60()], [2, clean60()], [3, clean60()]]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'ready', level: 60, suggestionTo: 62.5 },
      expectText: 'Ready at 60 kg, suggests 62.5 kg'
    }]
  },
  {
    n: 2,
    name: 'Ready (skill), celebration fires once',
    parts: [
      {
        label: '(a) third session half done',
        world: world([PLANCHE], [skillDay], plancheSessions(notLogged({ ex: PLANCHE.id, rung: 'Straddle' }))),
        exerciseId: PLANCHE.id,
        workoutId: skillDay.id,
        expect: { state: 'holding', cleanStreak: 2 },
        expectText: 'Holding, 2 of 3'
      },
      {
        label: '(b) its second hold logged',
        world: world([PLANCHE], [skillDay], plancheSessions({ ex: PLANCHE.id, rung: 'Straddle', duration: 12 })),
        exerciseId: PLANCHE.id,
        workoutId: skillDay.id,
        expect: { state: 'ready', suggestionTo: 'Full' },
        celebrate: true,
        expectText: 'Ready, suggests Full, celebration fires'
      },
      {
        label: '(c) one more clean session',
        world: world([PLANCHE], [skillDay], [
          ...plancheSessions({ ex: PLANCHE.id, rung: 'Straddle', duration: 12 }),
          session('S4', skillDay, S(4), holds(PLANCHE, 'Straddle', [10, 12]))
        ]),
        exerciseId: PLANCHE.id,
        workoutId: skillDay.id,
        expect: { state: 'ready' },
        celebrate: false,
        expectText: 'Ready, no celebration'
      }
    ]
  },
  {
    n: 3,
    name: 'Holding',
    parts: [{
      world: benchWorld([[1, clean60()], [2, clean60()]]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'holding', level: 60, cleanStreak: 2 },
      expectText: 'Holding, 2 of 3 at 60 kg'
    }]
  },
  {
    n: 4,
    name: 'Plateau',
    parts: [{
      world: benchWorld([1, 2, 3, 4, 5].map((n) => [n, lifts(BENCH, 60, [8, 8, 6])])),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'plateau', level: 60 },
      expectText: 'Plateau at 60 kg'
    }]
  },
  {
    n: 5,
    name: 'Regression',
    parts: [{
      world: benchWorld([[1, clean60()], [2, clean60()], [3, lifts(BENCH, 60, [8, 7, 6])]]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'regression', level: 60 },
      expectText: 'Regression at 60 kg'
    }]
  },
  {
    n: 6,
    name: 'Skip ignored',
    parts: [{
      world: benchWorld([
        [1, clean60()],
        [2, [...lifts(BENCH, 60, [8, 8]), skip({ ex: BENCH.id, weight: 60, reps: 8 })]],
        [3, clean60()],
        [4, clean60()]
      ]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'ready', suggestionTo: 62.5 },
      expectText: 'Ready, suggests 62.5 kg'
    }]
  },
  {
    n: 7,
    name: 'Per-day separation',
    parts: [
      {
        label: 'Pull A',
        world: pullWorld,
        exerciseId: PULLUP.id,
        workoutId: pullA.id,
        expect: { state: 'ready', suggestionTo: 12.5 },
        expectText: 'Ready, suggests 12.5 kg'
      },
      {
        label: 'Pull B',
        world: pullWorld,
        exerciseId: PULLUP.id,
        workoutId: pullB.id,
        expect: { state: 'holding', cleanStreak: 2 },
        expectText: 'Holding, 2 of 3'
      }
    ]
  },
  {
    n: 8,
    name: 'Swap counts',
    parts: [
      {
        label: 'Bench press (swapped out in S3)',
        world: swapWorld,
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready', suggestionTo: 62.5 },
        expectText: 'Ready, suggests 62.5 kg'
      },
      {
        label: 'Dips (swapped in in S3)',
        world: swapWorld,
        exerciseId: DIPS.id,
        workoutId: pushA.id,
        expect: { state: 'holding', level: 20, cleanStreak: 1 },
        expectText: 'Holding, 1 of 3 at 20 kg'
      }
    ]
  }
];
