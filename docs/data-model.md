# Data Model — Personal Gym Tracker

Defines the Dexie schema (`db.js`) plus embedded field shapes. Every table's records carry a stable `id` (UUID via `crypto.randomUUID()`) and `modifiedAt` (epoch ms) for future-sync-readiness — **no sync is built.**

> **Module note:** in the rebuild, `db.js` is an ES module that `export`s the `db` instance and the read/write helpers. Screens `import` what they need. No globals.

---

## Glossary (canonical terms — use these in code and docs)

| Term | Means |
|---|---|
| **Exercise** | One movement in the personal library (e.g. "Weighted Pull-up"). Has a fixed **mode**. |
| **Program** | A ~3-month container of Workouts. Exactly one `isActive` at a time. |
| **Workout** | A named **template** day within a Program (e.g. "Pull A"). Lists exercises with targets. Intent only — never actual performance. |
| **Session** | One dated, real occurrence of a Workout — created when "Start" is tapped. Snapshots the Workout's targets so later template edits don't rewrite history. |
| **Set** | One performed unit within a Session, in the Exercise's mode's shape. |
| **Rung** | One step on a laddered exercise's progression (e.g. "Straddle"). Applies to `bodyweight-progression` and `skill-hold` only. |
| **Ladder preset** | A named, reusable ordered list of rungs, copyable into any laddered exercise. |
| **Qualifying session** | (Progression) a session that counts toward a streak — see `progression-engine.md`. |

"Routine" and "Split" are **not** data-model terms — informal words for a Program. Don't use them in code or schema.

---

## Entities

### Exercise (`db.exercises`)
```
id            UUID
name          string
mode          'weighted' | 'bodyweight-progression' | 'skill-hold'
muscles       string[]           // one primary muscle in practice; schema allows many
modifiedAt    number

// mode = 'weighted' only:
increment     number             // kg the engine suggests adding (e.g. 2.5)

// mode = 'bodyweight-progression' | 'skill-hold' only:
rungs         string[]           // ordered easiest→hardest, e.g. ['Tuck','Advanced tuck','Straddle','Full']
```
Indexed on `id, name, mode`. **Deletion guard:** deleting is blocked if the exercise is used in any Workout or has any logged Sets.

### LadderPreset (`db.ladderPresets`)
```
id  UUID · name  string · rungs  string[] · modifiedAt  number
```
Copy-source only — loading a preset copies its `rungs` array; no live reference kept.

### Program (`db.programs`)
```
id                  UUID
name                string
startedAt           string (YYYY-MM-DD)
sessionsPerWeekGoal number
isActive            boolean       // exactly one true; not indexed (IndexedDB can't index booleans) — found by scan
version             number        // starts at 1; revision UI is a deferred stub
previousVersionId   UUID | null
modifiedAt          number
```

### Workout (`db.workouts`)
```
id         UUID
programId  UUID          → Program.id
name       string        // "Pull A"
order      number
exercises  WorkoutItem[] // embedded, NOT a separate table
modifiedAt number
```

**WorkoutItem** (embedded in `Workout.exercises[]`):
```
exerciseId  UUID → Exercise.id
order       number
sets        number

// weighted:                reps, weight
// bodyweight-progression:  targetRung, targetReps
// skill-hold:              targetRung, targetDuration (seconds)
```

Optional WorkoutItem fields (added 2026-12-27 for plan import; also editable in the day editor). Missing/`null` on older items means today's behaviour. Not indexed → **no Dexie version bump**; sessions copy them via `targetsSnapshot`.
```
restSeconds  number | null   // this exercise's rest; null = default (2:00, ±15 carries over); 0 = no rest timer
repsMax      number | null   // top of a rep range; reps / targetReps stays the bottom. On target = every set reaches repsMax
perSide      'side' | 'leg' | 'arm' | 'hand' | null   // label only: reps/holds are per side
loadNote     string | null   // label only: "added" (weight is added to bodyweight, shown "+10 kg"), "per hand", or an
                             //   unresolved word like "Light" when the kg is still to be filled in
note         string | null   // label only: "attempts", "check set", …
```
The same exercise may appear more than once in a day (e.g. a check set and work sets); the engine judges the entry with the most sets — see `progression-engine.md` §5b.

### Session (`db.sessions`)
```
id              UUID
workoutId       UUID           → Workout.id    // this is how a session's WORKOUT DAY is found (needed by the engine)
programId       UUID           → Program.id
date            string (YYYY-MM-DD)
targetsSnapshot WorkoutItem[]  // deep copy at Start; template edits after never affect it
modifiedAt      number
```
Indexed on `id, workoutId, date`.

### Set (`db.sets`)
```
id          UUID
sessionId   UUID    → Session.id
exerciseId  UUID    → Exercise.id   // MAY differ from the workout's planned exercise if swapped mid-session
order       number
done        boolean
skipped     boolean
comment     string
modifiedAt  number

// weighted:                weight, reps
// bodyweight-progression:  rung, reps
// skill-hold:              rung, duration (sec), quality ('Clean'|'Wobbly'|'Wall touch')
```
Indexed on `id, sessionId, exerciseId`. **One Set shape covers all three modes** (blank fields where inapplicable) — this is also the export-friendly universal-column shape for the future CSV.

**This is the only table the progression engine reads.** It groups by `(exerciseId, session's workoutId)` and evaluates per `progression-engine.md`. No progression state is stored anywhere — it's always recomputed.

### BodyMetric (`db.bodyMetrics`)
```
id  UUID · date  string (YYYY-MM-DD, unique via '&date') · weightKg
armsCm · chestCm · waistCm · bellyCm · legsCm  (each number|null) · modifiedAt number
```
One entry per calendar date; re-logging a date edits it.

---

## Relationships

```
Program 1───* Workout 1───* WorkoutItem (embedded)
                  │  (Start spins up →)
                  ▼
              Session 1───* Set
                              │
Exercise 1────────────────────┘  (Set.exerciseId; also WorkoutItem.exerciseId)
   └── may copy a LadderPreset's rungs at creation (copy, not FK)

BodyMetric — standalone
```

**Key engine-relevant point:** `Set.exerciseId` is not guaranteed to match the Session's planned `WorkoutItem.exerciseId` — this is how a mid-session swap logs to the substitute exercise without a special table. The engine relies on `(Set.exerciseId, Session.workoutId)` grouping so swapped-in sets land on the right exercise + right day (see `progression-engine.md` §5).
