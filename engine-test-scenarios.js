// The progression-engine.md §7 test scenarios as made-up, in-memory data for
// engine-test.html. Records are shaped like the real ones (docs/data-model.md).
// Add a scenario here whenever §7 grows.
import { MODES } from './util.js';

const BENCH = { id: 'bench', name: 'Bench press', mode: MODES.WEIGHTED, increment: 2.5 };
const DIPS = { id: 'dips', name: 'Dips', mode: MODES.WEIGHTED, increment: 2.5 };
const PULLUP = { id: 'wpullup', name: 'Weighted pull-up', mode: MODES.WEIGHTED, increment: 2.5 };
const INCLINE = { id: 'incline', name: 'Incline DB press', mode: MODES.WEIGHTED, increment: 2.5 };
const PLANCHE = { id: 'planche', name: 'Planche', mode: MODES.SKILL_HOLD, rungs: ['Tuck', 'Advanced tuck', 'Straddle', 'Full'] };
const LEAN = { id: 'planchelean', name: 'Planche lean', mode: MODES.SKILL_HOLD, rungs: ['Lean', 'Deep lean'] };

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

// The day as it was at each session: a session's snapshot is a copy of the template then.
const pushAAt = (weight) => day('pushA', 'Push A', [lifted(BENCH, 3, 8, weight)]);
const pushA625 = pushAAt(62.5);
const clean625 = () => lifts(BENCH, 62.5, [8, 8, 8]);
const refireSessions = (extra) => [
  session('S1', pushA, S(1), clean60()),
  session('S2', pushA, S(2), clean60()),
  session('S3', pushA, S(3), clean60()),
  ...extra
];
const refireWorld = (template, extra = []) => world([BENCH], [template], refireSessions(extra));
const refireS4S5 = () => [session('S4', pushA625, S(4), clean625()), session('S5', pushA625, S(5), clean625())];

const inclineDay = day('pushA', 'Push A', [{ ...lifted(INCLINE, 3, 8, 20), repsMax: 10 }]);
function inclineWorld(repSpecs) {
  return world([INCLINE], [inclineDay], repSpecs.map((reps, i) => session(`S${i + 1}`, inclineDay, S(i + 1), lifts(INCLINE, 20, reps))));
}

const leanDay = day('skill', 'Skill', [held(LEAN, 1, 10, 'Lean'), lifted(BENCH, 1, 8, 60), held(LEAN, 2, 20, 'Lean')]);
const leanSession = (n, check, main) => session(`S${n}`, leanDay, S(n), [check, ...lifts(BENCH, 60, [8]), ...holds(LEAN, 'Lean', main)]);
const leanWorld = world([LEAN, BENCH], [leanDay], [
  leanSession(1, { ex: LEAN.id, rung: 'Lean', duration: 5 }, [20, 22]),
  leanSession(2, skip({ ex: LEAN.id, rung: 'Lean' }), [20, 20]),
  leanSession(3, { ex: LEAN.id, rung: 'Lean', duration: 12 }, [21, 20])
]);

const planche20Day = day('skill', 'Skill', [held(PLANCHE, 2, 20, 'Straddle')]);
const harderRungWorld = (s3Holds) => world([PLANCHE], [planche20Day], [
  session('S1', planche20Day, S(1), holds(PLANCHE, 'Straddle', [20, 20])),
  session('S2', planche20Day, S(2), holds(PLANCHE, 'Full', [20, 20])),
  session('S3', planche20Day, S(3), s3Holds)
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
  },
  {
    n: 9,
    name: 'Re-fire guard',
    parts: [
      {
        label: '(a) three clean sessions at 60 kg',
        world: refireWorld(pushA),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready', suggestionTo: 62.5 },
        expectText: 'Ready, suggests 62.5 kg'
      },
      {
        label: '(b) level-up accepted, plan now 62.5 kg',
        world: refireWorld(pushA625),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'holding', level: 62.5, cleanStreak: 0 },
        celebrate: false,
        expectText: 'Holding, 0 of 3 at 62.5 kg, no celebration'
      },
      {
        label: '(c) two clean sessions at 62.5 kg',
        world: refireWorld(pushA625, refireS4S5()),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'holding', cleanStreak: 2 },
        expectText: 'Holding, 2 of 3'
      },
      {
        label: '(d) third session half done',
        world: refireWorld(pushA625, [
          ...refireS4S5(),
          session('S6', pushA625, S(6), [...lifts(BENCH, 62.5, [8, 8]), notLogged({ ex: BENCH.id, weight: 62.5, reps: 8 })])
        ]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'holding', cleanStreak: 2 },
        expectText: 'Holding, 2 of 3'
      },
      {
        label: '(e) its third set logged',
        world: refireWorld(pushA625, [...refireS4S5(), session('S6', pushA625, S(6), clean625())]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready', suggestionTo: 65 },
        celebrate: true,
        expectText: 'Ready, suggests 65 kg, celebration fires'
      },
      {
        label: '(f) one more clean session',
        world: refireWorld(pushA625, [
          ...refireS4S5(),
          session('S6', pushA625, S(6), clean625()),
          session('S7', pushA625, S(7), clean625())
        ]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready' },
        celebrate: false,
        expectText: 'Ready, no celebration'
      }
    ]
  },
  {
    n: 10,
    name: 'Edit re-feeds',
    parts: [
      {
        label: '(a) S2 missed (8, 8, 6)',
        world: benchWorld([[1, clean60()], [2, lifts(BENCH, 60, [8, 8, 6])], [3, clean60()]]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'holding', cleanStreak: 1 },
        expectText: 'Holding, 1 of 3'
      },
      {
        // Same set times as (a): the set editor doesn't change modifiedAt.
        label: '(b) S2 third set edited to 8 reps',
        world: benchWorld([[1, clean60()], [2, clean60()], [3, clean60()]]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready', suggestionTo: 62.5 },
        expectText: 'Ready, suggests 62.5 kg'
      }
    ]
  },
  {
    n: 11,
    name: "Beating target isn't a dip",
    parts: [
      {
        label: '(a) 9,8,8 then 8,8,8 twice',
        world: benchWorld([[1, lifts(BENCH, 60, [9, 8, 8])], [2, clean60()], [3, clean60()]]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'ready' },
        expectText: 'Ready'
      },
      {
        label: '(b) 9,8,8 then 8,8,8',
        world: benchWorld([[1, lifts(BENCH, 60, [9, 8, 8])], [2, clean60()]]),
        exerciseId: BENCH.id,
        workoutId: pushA.id,
        expect: { state: 'holding', cleanStreak: 2 },
        expectText: 'Holding, 2 of 3 (not Regression)'
      }
    ]
  },
  {
    n: 12,
    name: 'Rep range',
    parts: [
      {
        label: '(a) 10,10,10 three times',
        world: inclineWorld([[10, 10, 10], [10, 10, 10], [10, 10, 10]]),
        exerciseId: INCLINE.id,
        workoutId: inclineDay.id,
        expect: { state: 'ready', suggestionTo: 22.5 },
        expectText: 'Ready, suggests 22.5 kg'
      },
      {
        label: '(b) 10,10,10 then 10,9,10',
        world: inclineWorld([[10, 10, 10], [10, 9, 10]]),
        exerciseId: INCLINE.id,
        workoutId: inclineDay.id,
        expect: { state: 'regression' },
        expectText: 'Regression'
      },
      {
        label: '(c) 10,9,10 as the first session',
        world: inclineWorld([[10, 9, 10]]),
        exerciseId: INCLINE.id,
        workoutId: inclineDay.id,
        expect: { state: 'holding', cleanStreak: 0 },
        expectText: 'Holding, 0 of 3'
      }
    ]
  },
  {
    n: 13,
    name: 'Twice in a day',
    parts: [{
      world: leanWorld,
      exerciseId: LEAN.id,
      workoutId: leanDay.id,
      expect: { state: 'ready', suggestionTo: 'Deep lean' },
      expectText: 'Ready, suggests Deep lean'
    }]
  },
  {
    n: 14,
    name: 'Heavier counts',
    parts: [{
      world: benchWorld([[1, clean60()], [2, lifts(BENCH, 62.5, [8, 8, 8])], [3, clean60()]]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'ready', level: 60, suggestionTo: 62.5 },
      expectText: 'Ready at 60 kg, suggests 62.5 kg'
    }]
  },
  {
    n: 15,
    name: 'One lighter set misses',
    parts: [{
      world: benchWorld([[1, clean60()], [2, clean60()], [3, [...lifts(BENCH, 60, [8, 8]), ...lifts(BENCH, 50, [8])]]]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'regression' },
      expectText: 'Regression'
    }]
  },
  {
    n: 16,
    name: 'Harder rung counts',
    parts: [
      {
        label: '(a) Straddle, Full, Straddle',
        world: harderRungWorld(holds(PLANCHE, 'Straddle', [20, 21])),
        exerciseId: PLANCHE.id,
        workoutId: planche20Day.id,
        expect: { state: 'ready', suggestionTo: 'Full' },
        expectText: 'Ready, suggests Full'
      },
      {
        label: '(b) one Tuck hold in S3',
        world: harderRungWorld([...holds(PLANCHE, 'Tuck', [20]), ...holds(PLANCHE, 'Straddle', [20])]),
        exerciseId: PLANCHE.id,
        workoutId: planche20Day.id,
        expect: { state: 'holding', cleanStreak: 0 },
        expectText: 'Holding, 0 of 3'
      }
    ]
  },
  {
    n: 17,
    name: 'Old level closes the window',
    parts: [{
      world: world([BENCH], [pushA], [
        session('S1', pushAAt(57.5), S(1), lifts(BENCH, 57.5, [8, 8, 8])),
        session('S2', pushAAt(57.5), S(2), lifts(BENCH, 57.5, [8, 8, 8])),
        session('S3', pushA, S(3), clean60()),
        session('S4', pushA, S(4), clean60())
      ]),
      exerciseId: BENCH.id,
      workoutId: pushA.id,
      expect: { state: 'holding', level: 60, cleanStreak: 2 },
      expectText: 'Holding, 2 of 3 at 60 kg'
    }]
  }
];
