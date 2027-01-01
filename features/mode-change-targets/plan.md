# Plan — mode-change-targets

Data model change: no schema change, no Dexie version bump, no migration. But this fix **writes program data**: when a mode change is confirmed, every WorkoutItem (a day's entry) for that exercise, in every day of every program (inactive ones too), is rewritten. Sets, rest, note and the per-side label are kept. The old mode's target fields (`reps`/`weight`, or `targetRung`/`targetReps`, or `targetRung`/`targetDuration`) are removed and replaced by the new mode's starting values. `repsMax` and `loadNote` are cleared (see Question 1). Each changed day gets a new `modifiedAt`. Sessions, their `targetsSnapshot` and set rows are never touched, and nothing is deleted.
App code files touched: 4 — `util.js`, `workouts.js`, `db.js`, `exercises.js`
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/backlog.md`, `CLAUDE.md` (decision entry). No `sw.js` change: no new file.
Mid-build check: none. The only risky write (Step 2) is also the last app step, so the owner's test of Step 2 covers it.
Screen changes: yes. There is a new confirm sheet in Edit exercise, shown only when the mode changes on an exercise that is in a day.

## What and why (plain language, 3–6 lines)
Edit exercise lets you change an exercise's mode (Weighted, Bodyweight ladder, Skill-hold) while it has no sets. The days that already plan that exercise keep its old kind of target, so their rows read things like "3 × undefined @ undefined". A workout started on such a day copies that broken target into its history for good.
The fix: when you save a new mode for an exercise that is in one or more days, a confirm sheet says which days will get a fresh target. On yes, the exercise and all those day entries are saved together in one go. Each entry keeps its sets, rest and note and gets the same starting target the day editor gives a freshly added exercise of that mode. Past workouts are never touched.

## What happens today (confirmed from the code)
`targetText` in `util.js` reads only the new mode's fields, and the entry still holds the old mode's fields:
- **Weighted → Bodyweight ladder:** the day row and day preview read "3 × undefined @ undefined" ("3 × undefined–10 @ undefined" with a rep range).
- **Weighted → Skill-hold:** "3 × undefineds @ undefined".
- **Ladder → Weighted / Skill-hold → Weighted:** "3 × undefined" (or "3 × undefined @ Light" when an imported label is present).
- **Ladder → Skill-hold:** "3 × undefineds @ Tuck" (the old rung survives).
- **Skill-hold → Ladder:** "3 × undefined @ Tuck".
- **Where it shows:** the day editor row (`itemRowHtml` in `workouts.js`) and Today's day preview sheet (`openDayPreview` in `home.js`).
- **Where it doesn't show:** Today's "Up next · rested longest" card and the workout screen's "Up next · {name}" line show no per-exercise target, so neither is affected.
- **New workout on that day:** the sets are still pre-filled with workable values, because `prefillForSlot` in `session.js` falls back to 8 reps / 0 kg, the first rung / 5 reps, or 20 s. But the workout screen's target line reads "Target 3 × undefined @ undefined", and the on-target check sees a target of 0 reps (`targetRepsFor`) or no rung. The broken entry is also copied permanently into that session's `targetsSnapshot`, so Past workouts keeps it.
- **Engine:** right after the change, the exercise has no set rows, so the engine says "No completed sessions yet" and nothing is visibly wrong. After a workout logged with the broken entry, `judgeProgression` would compare against a missing level or target (for example `currentItem.targetRung` undefined for a weighted→ladder change). Once the entries are correct, the engine needs no change.
- **The day editor itself:** opening the target form and tapping Save already writes a clean entry of the new mode. That is why the backlog says "until the target is edited again".

## Starting values reused (from `drawPicker` in `workouts.js`, the `targetDraft = ex.mode === MODES.WEIGHTED` branch)
- Weighted: `sets: 3, reps: 8, weight: 0`
- Bodyweight ladder: `sets: 3, targetReps: 5, targetRung: ex.rungs[0]`
- Skill-hold: `sets: 3, targetDuration: 20, targetRung: ex.rungs[0]`

Only the mode fields are reused in the rewrite. The entry's own `sets` is kept.

## Files to change
- `util.js` — new pure helper (e.g. `startingTarget(exercise)`) that returns the mode fields above for an exercise, using its `mode` and first rung. This makes the day editor and the mode change share one source of starting values. It sits next to `targetText`.
- `workouts.js` — `drawPicker` builds its `targetDraft` from `sets: 3` plus the new helper instead of its own inline values. Nothing changes in behaviour.
- `db.js` — new write helper (e.g. `changeExerciseMode(id, changes)`) next to `updateExercise`, running one transaction over `exercises`, `workouts` and `sets`:
  - It refuses (throws, writes nothing) if the exercise has any set row. This guard mirrors the form's lock, the way `deleteEmptySession` guards itself.
  - It updates the exercise with the form's data.
  - Inside the same transaction it reads every workout, in every program, whose `exercises` include this exercise, and rewrites each matching entry to: `exerciseId`, `order`, `sets`, `restSeconds`, `note`, `perSide` kept as they are, `repsMax: null`, `loadNote: null`, plus `startingTarget` of the updated exercise (its new mode and new rungs).
  - It writes those workouts with a fresh `modifiedAt`.
  - Any failure rolls the whole transaction back.
- `exercises.js` — `handleSave`:
  - When editing an existing exercise and `formMode` differs from `existing.mode`, it checks whether any day plans the exercise (`getExerciseUsage` → `usedInWorkouts`; reading `db.programs` for program names if the sheet needs them).
  - If no day plans it: it saves exactly as today (`updateExercise`).
  - If at least one day plans it: it opens a `confirmSheet`, and on confirm calls the new `db.js` helper and then `leaveForm()`.
  - On Cancel: it stays on the form with everything as typed, and nothing is saved.
  - On failure: it shows a `noticeSheet` saying nothing was changed (detail to the console), and the form stays open.
  - Saves without a mode change and new exercises keep today's path untouched.

## Steps

### Step 1 — One shared set of starting values
- Files: `util.js`, `workouts.js`
- What to do:
  - Add the pure helper to `util.js` (exported, no DOM, no Dexie) returning the per-mode starting fields listed under "Starting values reused".
  - In `workouts.js`, in `drawPicker`'s `data-pick` click handler, replace the inline three-way `targetDraft = ex.mode === MODES.WEIGHTED ? …` with `sets: 3` plus the helper's result. Import the helper from `util.js`.
  - If `MODES` is no longer used in `workouts.js` after the change, leave the import as it is: the target form still uses it.
  - No behaviour change.
- How the owner tests it (localhost, reload twice):
  1. Program tab → tap a day → Add exercise → pick a weighted exercise (e.g. Lateral Raise). The target form shows Sets 3, Reps 8, Weight 0. Tap Cancel.
  2. Add exercise → pick a bodyweight ladder (e.g. Push-up). Sets 3, Target rung = its first level, Reps 5. Cancel.
  3. Add exercise → pick a skill-hold (e.g. Handstand Hold). Sets 3, Target rung = its first level, Duration 20. Tap **Add to day**. The day row reads "3 × 20s @ {first level}".

### Step 2 — Changing the mode re-targets the days
- Files: `db.js`, `exercises.js`
- What to do:
  - Add the `db.js` helper described under Files to change. It goes under the `// ---------- Exercises ----------` heading, after `updateExercise`. Import the util helper into `db.js` alongside `MODES`.
  - In `exercises.js` `handleSave`, branch as described. The exercise used for the starting values is the existing record merged with the form's `data`, so a newly typed ladder's first level is the one used.
  - **The confirm sheet must convey (wording is the ux-designer's):**
    - which exercise, and that its mode changes from X to Y;
    - the days whose target will be reset, by day name. When a day isn't in the active program, or two listed days share a name, the program is shown too;
    - that each of those entries keeps its sets, rest and note and gets a fresh starting target for the new mode (e.g. 3 × 8 @ 0 kg / first level × 5 reps / first level × 20 s), to adjust afterwards in the day editor;
    - that past workouts are not changed.
    - It has a confirm button and Cancel. It is not styled as danger, because nothing is deleted.
  - **The failure notice must convey:** the exercise couldn't be saved, nothing was changed, try again.
- How the owner tests it: see Test data first.
  1. **Criterion 1–3:**
     - Exercises → Test Raise → Edit exercise → tap **Bodyweight ladder** → add two levels ("Easy", "Hard") → Save exercise. A sheet lists "Day A" (and "Day B" with its program name) and says the targets reset.
     - Tap **Cancel**. You're still on the form with Bodyweight ladder picked. Tap Back, open Program → Day A: the row still reads "3 × 10–12 @ 8 kg · rest 1:30" (nothing changed).
     - Repeat and confirm. Program → Day A: both Test Raise rows read "… × 5 @ Easy · rest 1:30", with each row's own set count (3 and 2), and the note "check set" still shows on the second.
     - Today → "Or pick another day" → Day A: the preview shows the same lines.
     - Start the workout: the Test Raise target line reads "Target 3 × 5 @ Easy". Finish it without logging, or leave it. Nowhere shows "undefined", "NaN" or an empty "@".
  2. **Inactive program:** Program → Other programs → Make active on Program 2 → open Day B. Test Raise shows "3 × 5 @ Easy", rest kept. Switch back to Program 1.
  3. **Skill-hold and back to Weighted:**
     - Use an exercise still without set rows (e.g. Test Hold, in Day A only). Edit → Weighted → Save → confirm. Day A row reads "3 × 8".
     - Edit → Skill-hold → keep or add levels → Save → confirm. The row reads "3 × 20s @ {first level}".
  4. **Criterion 4:** Edit an exercise that is in no day (e.g. a starter exercise you haven't added anywhere), change its mode, Save. There is no sheet and it saves straight away.
  5. **Criterion 5:** Edit Test Raise and change only its name or muscle, then Save. There is no sheet, and the day rows are unchanged.
  6. **Criterion 6:**
     - Open Exercises → Logged Lift (an exercise with a logged or even just started workout). The mode chips for the other modes are disabled with the lock note, as today.
     - Past workouts shows the earlier workouts exactly as before.

### Final step — Docs and backlog
- `docs/requirements.md`: the Exercises acceptance line that says the mode is locked. Add that a mode change on an exercise planned in days asks first, then gives those entries the new mode's starting target (sets, rest, note, per side kept; range and load label cleared), in every program.
- `docs/user-flows.md` Flow 9: in item 5 ("**Exercises tab:**" … "mode (locked once sets are logged)"), add the confirm sheet, Cancel and failure behaviour. In item 4 ("**Day editor**"), mention that the starting target of a freshly added exercise is also what a mode change gives.
- `docs/data-model.md`:
  - Exercise → "**Mode lock:**" bullet: add the re-target rule.
  - WorkoutItem section: add a note that a mode change rewrites the exercise's entries in every day (which fields are kept, removed and cleared), never sessions.
- `docs/architecture.md`: the `db.js` and `util.js` lines in the file list get the two new helpers.
- `docs/backlog.md`:
  - Remove "Changing an exercise's mode leaves its day targets in the old mode".
  - Add the out-of-scope items the owner accepts (Questions 5 and 6).
- `CLAUDE.md`: a decisions-log entry for this fix with the Gate 1 answers.
- Check `docs/design-spec.md` for any Edit exercise text about the mode and update it only if it describes this behaviour.

## Test data needed
On http://localhost:8000 (the starter list is there; no programs):
1. Welcome → Build my own → create "Program 1".
2. In Exercises, create the test exercises:
   - **New exercise** "Test Raise", Weighted, Shoulders.
   - **New exercise** "Test Hold", Skill-hold, two levels "Tuck", "Full".
3. Add Day A with its entries:
   - Program → Add a day "Day A".
   - Add Test Raise: 3 sets, 10 reps, top of range 12, 8 kg, rest 90.
   - Add Test Raise again: 2 sets (this is the second entry for the "check set" note; the day editor can't type a note, so that part of the test needs an imported plan). To test the note: Program → Import a new program from text with a line like "Test Raise 2x10 @ 8kg (check set)". Skip it if that's too fiddly; the kept-note rule is also covered by code review.
   - Add Test Hold.
4. Create "Program 2" (Program tab), add "Day B" with Test Raise 3 × 10 @ 8 kg, rest 60. Use Other programs → Make active so Program 1 is active again and Program 2 is inactive.
5. Create **Logged Lift**: New exercise "Logged Lift" (Weighted), add it to Day A, start Day A and log one set of Logged Lift, then Finish workout. Logged Lift is now locked. Test Raise and Test Hold must stay unlogged: skip or leave their sets, but note that starting Day A creates set rows for *every* exercise in it, which locks Test Raise and Test Hold too (see Question 3). So **run this workout only after tests 1–3**, or put Logged Lift in its own "Day C" and start that day instead (recommended).

## Docs the next agents should read
- `docs/data-model.md` (Exercise "Mode lock" and "Leftover fields"; WorkoutItem)
- `docs/user-flows.md` Flow 9 (items 4 and 5)
- `docs/requirements.md` (Exercises acceptance line)
- `docs/architecture.md` (file list, rules)
- ux-designer: `docs/design-spec.md` for sheet patterns

## Risks
- **Wrong rungs for the starting level:** the rewrite must use the rungs being saved, not the record's old ones (weighted records have none). Using the merged record avoids this.
- **Half-written change:** the exercise saved but some days not. One Dexie transaction over `exercises`, `workouts` and `sets` prevents it.
- **Entry order:** the same exercise may appear twice in a day. Every entry must be rewritten, each keeping its own `sets` and `order`, so `buildChunks` counting and the engine's main-block choice (most sets) stay as they were.
- **A day whose other entries reference a deleted exercise:** only entries with this `exerciseId` are rewritten. Others are copied untouched.
- **Lost starting-value parity:** Step 1 makes the day editor and the rewrite share one helper, so they can't drift.
- **Edge case left as is:** a session where this exercise's whole block was swapped out has no set rows for it, so the mode is unlocked while that session's snapshot still holds the old-mode entry. Swapping the exercise back into that same open session would show the old "undefined" target line in that session only. This is very unlikely, and sessions are never rewritten (see Question 3).

## Questions / blockers
1. **Which entry fields to keep or clear.** Keep `sets`, `restSeconds`, `note`, `perSide`, `order`. Remove the old mode's fields and write the new mode's starting values, exactly as criterion 2 says. Clear `repsMax`: a kept range like "8–10" on a fresh 5-rep ladder target would read "5–10" and make 10 the on-target reps. Clear `loadNote`: it describes a weight ("added", "per hand", "Light") that no longer exists. Reps are not carried between weighted and ladder, to keep one simple rule. — Recommendation: as listed. It matches the day editor's own save, which also builds the entry fresh and starts `repsMax` at null for a new entry. — Safe default: yes (the owner can re-type a range or rest in the day editor).
2. **All days of all programs, or only the active one.** — Recommendation: all programs, inactive included. Otherwise switching back to an older program (Other programs → Make active) would bring the "undefined" rows back. `getExerciseUsage` already scans every day. — Safe default: yes.
3. **Criterion 6: what "sensibly" means for an unfinished workout.** The lock counts **every set row** of the exercise (`getExerciseUsage` → `db.sets.where('exerciseId')…count()`), not just logged ones. Every Start creates rows for every planned set. So once any workout that includes the exercise has been started (even with nothing logged, skipped, or closed), the mode is locked. An unfinished workout holding unlogged rows for the exercise therefore **can't exist** while the mode is changeable. The only gap is the swapped-out case under Risks. — Recommendation: keep the lock as it is; never change sessions, snapshots or sets; the `db.js` helper also refuses if a set row appears; accept the swap-back edge case. — Safe default: yes.
4. **Cancel on the confirm sheet.** — Recommendation: stay on the Edit exercise form with the new mode and everything typed still there and nothing saved, so the owner can switch the mode back or go Back. — Safe default: yes.
5. **Renaming or removing a ladder level while the exercise is in a day** (the day's `targetRung` is no longer in the ladder). It is a related but different bug: rows show the old level's name (no "undefined"). The day editor's level picker then shows the first level, and a new workout pre-fills with that stale name. — Recommendation: out of scope; the builder adds a backlog Bug entry in the final step. — Safe default: yes.
6. **Code and docs disagree on the lock.**
   - `docs/data-model.md` says the form locks the mode once the exercise has "any Sets", which matches the code.
   - `docs/requirements.md` ("the **mode is locked** once the exercise has logged sets") and `docs/user-flows.md` Flow 9 item 5 ("locked once sets are logged") say *logged* sets.
   - The on-screen note ("Mode is locked because this exercise has N logged sets") counts skipped and unlogged rows as "logged".
   - Not decided here. — Recommendation: keep the code's rule, because any row carries the old mode's pre-filled values. Fixing the two docs and the note's wording would be a separate small backlog Housekeeping item, not part of this fix. — Safe default: yes (leaving it out changes nothing that works today).
