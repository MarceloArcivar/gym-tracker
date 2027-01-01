# Data Model — Personal Gym Tracker

Describes the Dexie schema in `db.js` as it is today (database `gymTracker`, **version 1** — it has never been bumped) plus the embedded field shapes. Every table's records carry a stable `id` (UUID via `crypto.randomUUID()`) and `modifiedAt` (epoch ms) for future-sync-readiness — **no sync is built.**

> **Module note:** in the rebuild, `db.js` is an ES module that `export`s the `db` instance and the read/write helpers. Screens `import` what they need. No globals.

---

## Glossary (canonical terms — use these in code and docs)

| Term | Means |
|---|---|
| **Exercise** | One movement in the personal library (e.g. "Weighted Pull-up"). Has a fixed **mode**. |
| **Program** | A ~3-month container of Workouts. At most one `isActive` at a time. |
| **Workout** | A named **template** day within a Program (e.g. "Pull A"). Lists exercises with targets. Intent only — never actual performance. |
| **Session** | One dated, real occurrence of a Workout — created when "Start" is tapped. Snapshots the Workout's targets so later template edits don't rewrite history. |
| **Set** | One performed unit within a Session, in the Exercise's mode's shape. |
| **Rung** | One step on a laddered exercise's progression (e.g. "Straddle"). Applies to `bodyweight-progression` and `skill-hold` only. Stored by **name** (no number), in the exercise's `rungs`, a WorkoutItem's `targetRung` and a Set's `rung`; a name no longer in the ladder ranks below the easiest level. "Rung" is the code's word only: on screen it is always **level**. |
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
muscles       string[]           // one primary muscle from MUSCLES, or [] = untagged (an import with no muscle picked, or saved on "Pick muscle")
modifiedAt    number

// mode = 'weighted':
increment     number             // kg the engine suggests adding; one of WEIGHT_INCREMENTS [1, 1.25, 2, 2.5, 5]; 2.5 if missing

// mode = 'bodyweight-progression' | 'skill-hold':
rungs         string[]           // ordered easiest→hardest, e.g. ['Tuck','Advanced tuck','Straddle','Full']
```
Indexed on `id, name, mode`.
- `MUSCLES` (in `util.js`): Chest, Back, Shoulders, Arms, Legs, Core, Full body. The exercise form saves the picked muscle, or keeps `[]` when left on "Pick muscle". An exercise is untagged when `isUntagged()` in `util.js` is true (empty, missing, or not one of `MUSCLES`). Only the first entry is ever read.
- **Muscle suggestion:** Import from text suggests a muscle from the name (`suggestMuscle` in `plan-import.js`) for **new** exercises only; library matches keep theirs and are never re-tagged by import. Tagging later from the quick tagging sheet (Today card, Library check) writes only the exercise's `muscles` (and its `modifiedAt`), while Edit exercise saves the exercise form as before; either way only the exercise is written, never a session or set.
- **Deletion guard:** deleting is blocked if the exercise is used in any Workout or has any Sets (`getExerciseUsage`).
- **Mode lock:** the form won't change `mode` once the exercise has any Sets.
- **Mode change re-targets the days:** while the mode can still change, saving a new mode for an exercise that is planned in any Workout (of any program, inactive ones too) goes through `changeExerciseMode` in `db.js`, after a confirm sheet. In **one transaction** over `exercises`, `workouts` and `sets` it refuses (throws, writes nothing) if the exercise has any Set row, saves the exercise, and rewrites every WorkoutItem of that exercise in every Workout to the new mode's starting target (`startingTarget` in `util.js`, worked out from the exercise as saved, so a ladder's first level is the one just typed). See WorkoutItem below. An exercise in no Workout is saved with `updateExercise` as before.
- **Level rename and remove follow into the days:** rungs are stored by **name**, and WorkoutItems, session snapshots and Sets point at a level by that name. When a ladder or skill-hold is saved in its own mode and a level was renamed or removed (worked out in `exercises.js` from which name each form box opened with: kept / renamed / removed), the save goes through `changeExerciseLevels(id, changes, { renamed, moved })` in `db.js`. `renamed` maps an old level name to its new name; `moved` maps a removed level to its fallback (the nearest easier level that is kept or renamed, under its new name, else the easiest level of the new ladder). In **one transaction** over `exercises`, `workouts`, `sessions` and `sets` it refuses (throws, writes nothing) if the saved mode differs from the form's, saves the exercise, rewrites each matching `targetRung` in every Workout of every program (one lookup per entry through the two maps, so a swap can't chain; only changed Workouts are written, with one shared `modifiedAt`), and, **for renames only**, rewrites `targetRung` in matching `targetsSnapshot` entries and `rung` on this exercise's Sets, **without** bumping their `modifiedAt`. Removed levels are never rewritten in sessions or sets. Any failure rolls everything back. A save with no renamed or removed level (only added or reordered levels, or other fields) still uses `updateExercise`. The form refuses two levels with the same name (trimmed, capitals ignored) on every ladder or skill-hold save, so a ladder can't hold a duplicate name.
- **Leftover fields:** an exercise converted by Settings → Check my library (weighted → ladder) keeps its old `increment`. A mode change in Edit exercise does the same, as it always has: the old mode's exercise fields stay on the record (e.g. `increment` after weighted → ladder, `rungs` after ladder → weighted). Fields of the "other" mode can exist on a record; code must read by `mode`, not by which fields are present.
- **Name matching:** Import from text matches library exercises by name, ignoring case and punctuation, and the library's mode wins. Loading a sample reuses a library exercise only when name **and** mode match. Both rules are deliberate (decided 2026-12-28).
- **Starter list:** `starter-exercises.js` holds 76 common exercises (52 weighted, 24 bodyweight ladders and skill-holds), each with one muscle and an `increment` or `rungs`. When the app opens on a phone with **0 exercises and 0 programs**, all 76 are added in one transaction before the welcome screen shows (also after Erase all). It only adds ordinary Exercise records; it never changes or removes one. A starter name counts as already there when a library exercise has the same `normalizeName` (name only, mode ignored, like import). Names it shares with a sample in `seed.js` have the same name, mode and rungs, so loading a sample reuses them.

### LadderPreset (`db.ladderPresets`)
```
id  UUID · name  string · rungs  string[] · modifiedAt  number
```
Indexed on `id, name`. Copy-source only — loading a preset copies its `rungs` array; no live reference kept.

### Program (`db.programs`)
```
id                  UUID
name                string
startedAt           string (YYYY-MM-DD)
sessionsPerWeekGoal number        // the weekly goal in training days (shown as "days per week"; the stored name is kept)
isActive            boolean       // at most one true; not indexed (IndexedDB can't index booleans) — found by scan
version             number        // starts at 1; program revision is a backlog idea (nothing on screen)
previousVersionId   UUID | null
modifiedAt          number
```
Indexed on `id` only.
- Creating a program by hand or importing one makes it active; any other program becomes inactive but is **kept**. The Program tab's **Other programs** list can make an old program active again (`setActiveProgram` in `db.js`): it writes only `isActive` and `modifiedAt` on the programs that change, never a day, session or set. There is no way to delete a program.
- `version` is always 1; revision is a backlog idea.

### Workout (`db.workouts`)
```
id         UUID
programId  UUID          → Program.id
name       string        // "Pull A"
order      number
exercises  WorkoutItem[] // embedded, NOT a separate table
modifiedAt number
```
Indexed on `id, programId`. Days are listed by `order` (no reorder screen; exercises inside a day can be moved ↑/↓). Deleting a day keeps its sessions and sets.

**WorkoutItem** (embedded in `Workout.exercises[]`):
```
exerciseId  UUID → Exercise.id
order       number
sets        number

// weighted:                reps, weight         (kg; for "added" weight this is the added kg, e.g. 10 for "+10 kg")
// bodyweight-progression:  targetRung, targetReps
// skill-hold:              targetRung, targetDuration (seconds)
```
After a library conversion an item may also keep its old `reps`/`weight` next to the new `targetRung`/`targetReps`. Read by the exercise's mode.
`targetRung` follows the ladder: a renamed level gives it the new name, and a removed level moves it to the fallback level (`changeExerciseLevels`, see Exercise above). Every other field of the entry is kept exactly.

Optional WorkoutItem fields (added 2026-12-27 for plan import; also editable in the day editor). Missing/`null` on older items means today's behaviour. Not indexed → **no Dexie version bump**; sessions copy them via `targetsSnapshot`.
```
restSeconds  number | null   // this exercise's rest; null = default (2:00, a ±15 adjustment carries over); 0 = no rest timer
repsMax      number | null   // top of a rep range; reps / targetReps stays the bottom. On target = every set reaches repsMax
perSide      'side' | 'leg' | 'arm' | 'hand' | null   // label only: reps/holds are per side
loadNote     string | null   // label only: "added" (weight is added to bodyweight, shown "+10 kg"), "per hand", or an
                             //   unresolved word like "Light" when the kg is still to be filled in. The summary and
                             //   Exercise History read "added" from each session's targetsSnapshot (isAddedLoad)
note         string | null   // label only: "attempts", "check set", …
```
The same exercise may appear more than once in a day (e.g. a check set and work sets); the engine judges the entry with the most sets — see `progression-engine.md` §5b.

**Starting target** (`startingTarget` in `util.js`): weighted `reps: 8, weight: 0`; bodyweight-progression `targetReps: 5, targetRung: rungs[0]`; skill-hold `targetDuration: 20, targetRung: rungs[0]`. The day editor's Add exercise uses it with `sets: 3`.

**Mode change** (`changeExerciseMode` in `db.js`, see Exercise above): every entry of the exercise, in every day of every program, is rebuilt. It **keeps** `exerciseId`, `order`, `sets`, `restSeconds`, `note` and `perSide` (only those it had), **removes** the old mode's target fields (`reps`/`weight`, `targetRung`/`targetReps`, `targetRung`/`targetDuration`, and any leftovers from a library conversion), sets `repsMax` and `loadNote` to `null`, and adds the new mode's starting target. Each entry keeps its own `sets` and `order`, so a day that plans the exercise twice keeps both entries and the engine's main-block choice. Other entries of the day are copied untouched, and each changed Workout gets a new `modifiedAt`. **Sessions, their `targetsSnapshot` and Set rows are never touched**; nothing is deleted.

### Session (`db.sessions`)
```
id              UUID
workoutId       UUID           → Workout.id    // this is how a session's WORKOUT DAY is found (needed by the engine)
programId       UUID           → Program.id
date            string (YYYY-MM-DD)
targetsSnapshot WorkoutItem[]  // deep copy at Start; template edits after never affect it (only a level rename reaches it, below)
modifiedAt      number         // set at creation only
```
Indexed on `id, workoutId, date`.
- **No "finished" field.** A session is **open** while it has at least one set neither done nor skipped **and** its last activity (latest `modifiedAt` of the session or any of its sets) is under **12 h** ago (`isSessionOpen`, `STALE_SESSION_MS` in `db.js`). Otherwise it's treated as finished. Nothing is written when that happens.
- Tapping Start on a day resumes that day's open session, or creates a new one dated today.
- **Newest first:** when sessions are put newest first (Today's "Last workout", Past workouts, and the summary's "previous session of this day"), they are ordered by `date`, then, on the same date, by last activity (the same measure as the 12 h rule, over every set of the session, skipped ones too), latest first (`compareNewestFirst` in `progress.js`). PR marking (`findPrs`: date, then the session's own `modifiedAt`), "Last time" and pre-fill (`getPreviousExerciseSets`) and the engine keep their own order.
- **Counts as a workout** (Today's week strip, "Last workout", the Past workouts "Doesn't count" marker and the Progress tab's days-trained figure) when it has ≥ 3 done sets, or all of them if it planned fewer (`countsAsWorkout` and `MIN_SETS` in `progress.js`). A session that closed by itself still counts if it meets this rule. Progression and history use every set.
- **Deleting a session** is possible only when **none** of its sets is logged: Past workouts → **Delete this workout** calls `deleteEmptySession` in `db.js`, which in one transaction removes all its set rows (unlogged, skipped or cleared) and then the session, and refuses (throws, deletes nothing) if any set is `done`. Its Workout day is not touched. Apart from this, only "Erase all my data" and Restore from a backup (which replaces every session with the file's) remove sessions.
- The library conversion rewrites `targetsSnapshot` of affected sessions **without** touching `modifiedAt`, so old unfinished sessions don't come back to life.
- **Level rename:** renaming a level in Edit exercise (`changeExerciseLevels`) rewrites `targetRung` in this exercise's `targetsSnapshot` entries from the old name to the new one, also **without** touching `modifiedAt`. A removed level stays in the snapshot as it was.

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
// skill-hold:              rung, duration (sec), quality ('Clean'|'Wobbly'|'Wall touch'; 'Clean' by default)
```
Indexed on `id, sessionId, exerciseId`. **One Set shape covers all three modes.** It is also the column set of the CSV export.

**How set rows behave — important:**
- **All rows are created at Start:** one per planned set, in plan order, `order` 0…n-1 across the whole session, each **pre-filled** (never blank). Values come from the same set number the last time this exercise was done anywhere, never below the day's target weight/rung. With no history, they come from the target (or defaults: 8 reps, 5 reps, 20 s).
- **Rows are never added or removed during a workout.** The screens and the engine rebuild "which sets belong to which exercise" by **counting** rows in `order` against `targetsSnapshot` (`buildChunks` in `util.js`). Deleting a row shifts every later set into the wrong block. Set rows are removed in only three cases, always together with their whole session: "Erase all my data" in Settings (everything), Restore from a backup in Settings (`replaceAllData`: the whole database is replaced by the file's records), and `deleteEmptySession` (Past workouts → Delete this workout), only for a session with no logged set. Removing every row of a session can't shift anything.
- **Editing a past set** (the shared edit page in `set-editor.js`, used by Exercise History and Past workouts: Save changes, Mark skipped / not skipped) calls `updateSet(id, changes, { touch: false })`, so `modifiedAt` is **not** bumped, like Clear set: an old session isn't treated as open again. Live logging in the session screen still bumps `modifiedAt` (`updateSet` defaults to `touch: true`).
- **States:** not started (`done:false, skipped:false`), logged (`done:true`), skipped (`skipped:true`), cleared. Skipping **keeps** the pre-filled values; un-skipping restores the set as it was. "Finish workout" marks every not-yet-logged set skipped.
- **Cleared** (`skipped:true, done:false`, `weight`/`reps`/`rung`/`duration`/`quality` `null`, `comment ''`): written only by **Clear set** on the shared edit page (Exercise History or Past workouts; `clearSet` in `db.js`). The row stays in place, and `modifiedAt` is **not** bumped, so an old session isn't treated as open again. A set is recognised as cleared when it is skipped and `weight`, `reps`, `rung` and `duration` are all empty (`isClearedSet` in `set-editor.js`); an ordinary skipped set always keeps at least `reps` or `duration`. The edit page shows neither "Mark not skipped" nor "Clear set" for a cleared set; saving it with values logs it again.
- **Swap:** re-points the not-yet-logged rows of one exercise block to the new `exerciseId` and re-fills their values. The rows stay where they are.
- **Carry forward:** logging a set copies its values to the later not-yet-logged sets of the same block (weight+reps / rung+reps / rung for holds).
- **Library conversion** adds `rung` to sets that had none, keeps their `weight`/`reps`, and does **not** bump `modifiedAt`.
- **Level rename** (`changeExerciseLevels`): every Set of the exercise whose `rung` is a renamed level (logged, skipped or not yet logged; a cleared set's `null` is left alone) gets the new name, and `modifiedAt` is **not** bumped, so an old workout isn't revived and the order is kept. Nothing else changes. Sets on a **removed** level keep the removed name; it is no longer in the ladder, so it ranks below the easiest level (`rungPos` -1). The shared edit page (`set-editor.js`) keeps that name on Save changes unless another level is picked: it lists the set's level first as "{level} (removed)", chosen, with the bare name as the value (exact match, like `rungPos`; a cleared set's `null` gets no extra choice).

**The progression engine reads the sets, plus each session's `workoutId`, `date` and `targetsSnapshot`, plus the current Workout's target.** It groups by `(exerciseId, session's workoutId)` and evaluates per `progression-engine.md`. No progression state is stored anywhere — it's always recomputed.

### BodyMetric (`db.bodyMetrics`)
```
id  UUID · date  string (YYYY-MM-DD, unique via '&date') · weightKg
armsCm · chestCm · waistCm · bellyCm · legsCm  (each number|null) · modifiedAt number
```
One entry per calendar date; re-logging a date edits it. On screen the fields are labelled Upper arm, Chest, Waist, Belly, Thigh. The stored keys keep their original names (`armsCm`, `legsCm`, …).

---

## Files the app produces

- **CSV export** (Settings → Export data): `gym-tracker-sets-YYYY-MM-DD.csv` with columns `date, workout, exercise, mode, order, weight, reps, rung, duration, quality, done, skipped, comment`, and `gym-tracker-body-YYYY-MM-DD.csv` with `date, weightKg, armsCm, chestCm, waistCm, bellyCm, legsCm`.
- **JSON backup** (Settings → Download a full backup, and Settings → Check my library → 1. Download a backup; `downloadFullBackup` in `backup.js`): `gym-tracker-backup-YYYY-MM-DD.json` = `{ app: 'gym-tracker', schema: 1, savedAt: <epoch ms>, data: { programs, workouts, exercises, ladderPresets, sessions, sets, bodyMetrics } }` — every table, every field. The table list is `BACKUP_TABLES` in `backup.js`.
- **Restoring a JSON backup** (Settings or the welcome screen → Restore from a backup; shared page `restore.js`). The file is checked first (`readBackupFile` in `backup.js`), and refused, with nothing written, when: it is over 50 MB (`MAX_BACKUP_BYTES`); it isn't valid JSON; it isn't an object with `app: 'gym-tracker'`; `schema` isn't exactly `1`; `data` is missing or any of the 7 tables is missing or not a list; or any record isn't an object with a non-empty text `id`. Nothing deeper is checked (links between tables, fields by mode). Extra top-level fields and extra keys in `data` are ignored and never written. `savedAt` is optional; when it isn't a number the review shows "Unknown". The review's counts (`countBackupData`, the same for the file and for the phone via `countPhoneData`) are: programs, days (`workouts`), exercises, workouts (`sessions`, every one, empty ones too), logged sets (`done === true`), measurements (`bodyMetrics`), ladder presets, and the active program's name. `countPhoneData` also returns `onlyStarterList`: true when the phone's exercises are exactly the untouched 76 starter entries (`isUntouchedStarterLibrary` in `starter-exercises.js`) and the other six tables are empty; the review then needs no phone backup first. The write is `replaceAllData` in `db.js`: **one transaction** over all 7 tables that clears each table and `bulkPut`s the file's records **exactly as saved** (same `id`, same `modifiedAt`, nothing added or bumped), so a restored workout is open only if its saved last activity is under 12 h ago. Any failure (for example two body measurements with the same `date`) rolls everything back and the phone is left as it was. The app then reloads.

## Not stored anywhere

UI state, timers, whether the first-workout hint was seen, progression state, PRs, weekly counts and "session finished". The sound on/off choice is kept outside the database, in the browser's `localStorage` (the app's only `localStorage` value; not in backups, not reset by Erase all).

## Key constants

| Constant | Value | Where |
|---|---|---|
| `READY_STREAK` | 3 clean sessions | `progression-rules.js` |
| `PLATEAU_SESSIONS` | 5 sessions | `progression-rules.js` |
| `STALE_SESSION_MS` | 12 h | `db.js` |
| `MIN_SETS` | 3 done sets to count as a workout | `progress.js` |
| `DEFAULT_REST_MS` | 2:00 | `util.js` |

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
