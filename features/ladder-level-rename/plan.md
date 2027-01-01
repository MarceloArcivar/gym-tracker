# Plan — ladder-level-rename

Data model change: no schema change, no Dexie version bump, no migration. But this fix **writes existing data**. (1) Always: program days. Every WorkoutItem whose `targetRung` is a renamed level gets the new name, and every one whose `targetRung` is a removed level gets the fallback level (Question 2). This covers every day of every program. Each changed Workout gets a new `modifiedAt`. (2) **Only if the owner picks option A at Gate 1 (Question 4): past workout data.** `set.rung` on this exercise's set rows, and `targetRung` in each session's `targetsSnapshot` entries for this exercise, are rewritten from the old name to the new one, **for renames only**. Set and session `modifiedAt` are **not** bumped (same as the library conversion). Nothing is deleted. No reps, seconds, weights, dates or other fields change. Removed levels are never rewritten in sessions or sets.
App code files touched: 2 — `exercises.js`, `db.js`
Other files touched: `docs/requirements.md`, `docs/user-flows.md` (Flow 9), `docs/data-model.md`, `docs/architecture.md`, `docs/progression-engine.md` (only if option A: one sentence that a renamed level keeps its history), `docs/backlog.md`, `CLAUDE.md` (decision entry). No `sw.js` change, because there is no new file.
Mid-build check: after Step 3, but only if option A is chosen. That step rewrites set rows and session snapshots, which are the engine's inputs. The owner confirms on localhost that Exercise History, Past workouts, Progress and the engine state are the same as before the rename, with the new name, and that `engine-test.html` still shows 17 / 17. With option B, Step 3 is dropped and there is no mid-build check.
Screen changes: yes. Edit exercise gets a new confirm sheet when a removed level is a day's target. Its note "Editing this won't change any past logged sets." must change if option A is chosen.

## What and why (plain language, 3–6 lines)
A ladder's levels are stored by their **name**, not by a number. The day's target says "Straddle", and each logged set says "Straddle". So when you rename "Straddle" to "Straddle hold" in Edit exercise, the day still points at "Straddle", a level that no longer exists. The same happens when you remove a level.
The fix: when you save, the form works out which boxes were renamed and which levels were removed. Days that targeted a renamed level get the new name. Days that targeted a removed level move to the nearest easier level, after a sheet tells you which days move and where. Whether past workouts also take the new name is your decision (Question 4).

## How the form tells a rename from a remove + add
Today `formRungs` in `exercises.js` is a plain list of names, edited in place. The app can't tell whether "Straddle → Straddle hold" was typed over or was a delete plus a new box.
**Recommended:** each box remembers the name it started with.
- `formRungs` becomes a list of `{ name, from }`. `from` is the level's saved name when the form opened (`openForm`). It is `null` for a box added with Add rung or loaded from a preset.
- Typing changes only `name`. The × button removes the whole box.
- On Save the rule, worked out by name against the saved ladder (`existing.rungs`), is:
  - **Kept:** an old name that is still in the new list (in any box) is kept. So swapping two names by typing is just a reorder, with no renames.
  - **Renamed:** otherwise, if a box whose `from` is that old name still has a non-blank name, the old name was renamed to that box's name.
  - **Removed:** otherwise the old name was removed. Clearing a box to blank counts as removing it.
- Loading a preset replaces every box with `from: null`. So a saved level is kept only if the preset has the same name, and every other level counts as removed. That is honest, because the preset really does replace the ladder.
- Nothing is stored. `from` lives only in the module-scoped form state and resets on every `openForm`.

## What a level name that no longer exists does today (checked in the code)
`rungPos` in `util.js` and `rungIndex` in `progression-rules.js` both return **-1** for a name that isn't in the exercise's current `rungs`. So an old name sits **below the easiest level**.
- **Engine (`judgeProgression`):** `atOrAboveLevel` gives -1 ≥ (index of the day's level), which is false. Every past session logged on the old name is "entirely below the level". That **closes the comparison window**, so the engine says Holding with 0 clean sessions. After a rename that the day follows, the clean streak at that level starts again from 0 and any plateau or regression goes quiet. A Ready "Move to …" on Exercise History disappears until 3 new clean sessions are logged. (If a day's target itself is a missing name, `atOrAboveLevel` falls back to an exact name match. That is today's bug, and this fix ends it for days.)
- **PRs and level-ups (`compareSets`, `findPrs`, `isLevelUp`, the summary's PR list in `session.js`):** old-name sets rank lowest. The first workout after the rename on any real level is marked a **PR**, and `isLevelUp` (pos ≥ 0 and higher than -1) is true, so it gets a false gold **Level-up** pill. This shows on the workout summary, in Exercise History and in Past workouts, and Progress counts it as a level-up in its period figures.
- **"Better than last time" (`compareSessions`):** the new session beats the old one on level, so the summary lists it as improved.
- **Exercise History:** rows print `set.rung` as stored, so the old name shows. The trend line (`setScore`) plots old sessions at -1 × 100 or -1 × 1000, far below the rest, so the line drops off a cliff at the rename.
- **Edit set page (`set-editor.js`):** the level dropdown has no option for the old name, so the browser shows the first level. **Save changes then silently rewrites that set to the first level** (the easiest), even if only the reps were corrected.
- **Live workout / open workout:** the target line reads the snapshot's old name. `hitsTarget` compares against a target at -1, so any level passes and only reps count. Pre-filled rows keep the old name and no level chip is lit. Log set then saves the old name unless a chip is tapped.
- **Start workout pre-fill (`prefillForSlot`):** an old name from last time is already caught (pos -1 falls back to the day's target). No problem there.
- **CSV export:** writes the stored name.

## Files to change
- `exercises.js`:
  - the form state keeps each box's original name (above);
  - `handleSave` works out renames and removals for a same-mode ladder or hold edit;
  - it opens a `confirmSheet` only when a removed level is a day's target;
  - it calls the new `db.js` helper;
  - the preset "Save" button and the ladder fields read `name`;
  - under option A, the form note about past sets changes (ux-designer's wording).
- `db.js`:
  - new helper next to `changeExerciseMode`, e.g. `changeExerciseLevels(id, changes, { renamed, moved })`. Here `renamed` is old → new for renames, and `moved` is old → fallback for removed levels.
  - It runs in one transaction: it saves the exercise, then rewrites matching `targetRung` in every Workout of every program (using both maps), with a new `modifiedAt` per changed Workout.
  - Step 3, option A only: it also rewrites session snapshots and set rows, using `renamed` only.
  - It refuses (throws, writes nothing) if the saved exercise's mode differs from the form's. This fix never runs together with a mode change.

## Steps

### Step 1 — Each level box remembers its starting name
- Files: `exercises.js`
- What to do:
  - Change `formRungs` to a list of `{ name, from }`:
    - In `openForm`, when editing: `from` = the saved name. For a new exercise the list is empty.
    - Add rung pushes `{ name: '', from: null }`.
    - The preset `change` handler maps the preset's rungs to `{ name, from: null }`.
    - The box input handler sets `.name`.
    - The × button splices the box.
  - Update `ladderFieldsHtml`/`rungRowHtml` (value from `.name`), the "Save this ladder as a preset" handler, and `handleSave`'s `data.rungs` (`formRungs.map((r) => r.name.trim()).filter(Boolean)`).
  - `formRungs.length > 0` keeps working.
  - No behaviour change: Save still calls `updateExercise` as today.
- How the owner tests it (localhost, reload twice):
  1. Exercises → Test Ladder → Edit exercise. The three levels show as before.
  2. Tap Add rung, type "Extra", tap × on "Extra". It's gone. Type in a box, then tap Add rung: what you typed is still there.
  3. Save this ladder as a preset named "Test preset". Then pick it under Or load a preset: the same levels load.
  4. Tap Cancel, then make a New exercise (Skill-hold) with two levels and save it. It lists with "Level1 → Level2".

### Step 2 — Days follow a renamed or removed level
- Files: `exercises.js`, `db.js`
- What to do:
  - `db.js`: add the helper under `// ---------- Exercises ----------`, after `changeExerciseMode`, with its own transaction over `exercises` and `workouts`.
    - For each Workout containing the exercise, map each of its entries: if `targetRung` is in `renamed` use the new name, else if it's in `moved` use the fallback.
    - Every other field of the entry is kept exactly (sets, reps/seconds, rest, note, rep range, per side, load note, leftovers).
    - Write only Workouts where something changed, with one shared `modifiedAt`.
    - Match names in one pass through the maps, not one replacement after another, so a swap like A → B and B → A can't chain.
  - `exercises.js` `handleSave`:
    - The existing mode-change branch stays first and unchanged. `changeExerciseMode` already resets every entry to the first level.
    - For an existing ladder or hold whose mode is unchanged, work out `renamed` and the removed names.
    - If both are empty (only added or reordered levels, or name/muscle changes), save with `updateExercise` as today, with no sheet (criterion 3).
    - Otherwise read `getExerciseUsage` (+ `db.programs` for names, as `saveModeChange` does). Find the entries whose `targetRung` is a removed name.
    - For each removed name, the fallback is **the nearest easier level that remains**:
      - walk down the saved ladder from the removed level's position;
      - the first old level that is kept or renamed wins (use its new name);
      - if there is none, use the easiest level of the new ladder (`data.rungs[0]`).
    - If no entry targets a removed name, call the helper with no sheet (a rename alone needs no sheet, see Question 3).
    - If some do, open a `confirmSheet`, then call the helper. Reuse `modeChangeConfirm`'s day ordering, the "({program})" label and `dayListText`. Factor the ordering into a small shared function in `exercises.js` if that helps. No new file.
    - Cancel keeps the form as typed (no redraw, like `saveModeChange`).
    - Any failure shows the existing `SAVE_FAILED` notice and keeps the form.
  - **The confirm sheet must convey (wording is the ux-designer's):**
    - which exercise;
    - which removed level is targeted by which days (day names, with the program for a day outside the active program; the same list cap as the mode-change sheet);
    - which level each of those days will target instead;
    - that sets, reps or seconds, rest and notes stay;
    - what happens to past workouts (this depends on Question 4);
    - a confirm button and Cancel. It is not danger-styled, because no workout data is deleted.
    - When several removed levels are targeted, each gets its own "moves to" line.
- How the owner tests it: see Test data first.
  1. **Rename (criterion 1):**
     - Test Ladder → Edit → change "Medium" to "Mid" → Save. No sheet.
     - Program → Day A: the row reads "3 × 5 @ Mid".
     - Tap the row: the Target rung picker shows "Mid".
     - Today → Or pick another day → Day A: the preview says "Mid".
     - Other programs → Make active on Program 2 → Day B's Test Ladder (targeted "Hard") is unchanged. Switch back.
  2. **Rename in an inactive program:** rename "Hard" to "Top". Program 2's Day B now reads "@ Top".
  3. **Remove (criterion 2):**
     - Test Hold → Edit → × on "Straddle" → Save. A sheet names Day A and says it moves to "Tuck".
     - Cancel: the form still shows Tuck and Full. Back → Day A still says "Straddle".
     - Repeat and confirm: Day A reads "… @ Tuck", with sets, seconds and rest unchanged.
  4. **Remove the easiest:**
     - Edit Test Hold, add "Straddle" back, set Day A's target to Tuck in the day editor.
     - Then remove "Tuck". The sheet says Day A moves to the easiest remaining level ("Straddle").
  5. **No sheet (criterion 3):**
     - Remove a level no day targets, add a level, or swap two names by typing. Each saves straight away.
     - Day rows are unchanged, except that a swap keeps each day on its named level.
  6. **New workout:** start Day A. The target line and the level chips show the new names. Leave without logging, or finish it.

### Step 3 — Past workouts take the new name (only if option A is chosen at Gate 1)
- Files: `db.js`
- What to do:
  - Widen the helper's transaction to `exercises`, `workouts`, `sessions`, `sets`.
  - For `renamed` only, in the same transaction:
    - for each session whose `targetsSnapshot` has an entry of this exercise with a renamed `targetRung`, rewrite those entries with `db.sessions.update(id, { targetsSnapshot })`. No `modifiedAt` change;
    - for each set of this exercise (`db.sets.where('exerciseId').equals(id)`) whose `rung` is a renamed name, rewrite `db.sets.update(s.id, { rung: newName })`. **No `modifiedAt`** (same as `convertLibrary` in `library-check.js`), so an old unfinished workout isn't revived and same-day order is kept.
    - This covers logged, skipped, cleared (rung is `null`, untouched) and unlogged rows, so an open workout also shows the new name.
  - The `moved` map is never applied to sessions or sets.
  - Any failure rolls back everything, including the exercise and the days.
  - In `exercises.js`, no code change beyond Step 2. The ux-designer's wording for the form note and the sheet's past-workouts line goes in with the Step 2 wording (the lead can fold it into Step 2 if option A is known at build time; the builder lists it if so).
- How the owner tests it (**mid-build check**):
  1. Before renaming, note in Exercise History for Test Ladder:
     - the day's state (e.g. "Ready", or "2 of 3 clean sessions");
     - the PR / Level-up pills;
     - the trend line shape.
     Note Progress (Last 4 weeks) PRs and level-ups too.
  2. Rename "Medium" → "Mid" and save.
  3. Exercise History:
     - every old row now says "Mid";
     - the state, pills and trend line are **the same as in point 1**;
     - no new Level-up appears.
  4. Past workouts → open one of those workouts: the sets read "Mid". Progress shows the same counts.
  5. Open Edit set on an old set: the level dropdown shows "Mid". Tap Cancel.
  6. Open workout:
     - Start Day A, log nothing, leave the workout.
     - Rename "Mid" → "Medium".
     - Resume Day A: the target line and pre-filled rows say "Medium", with the chip lit.
  7. Today's Last workout and Past workouts order are unchanged. An old unfinished workout doesn't show "Resume".
  8. Rename back ("Medium") and everything is as in point 1.
  9. `engine-test.html`, reload twice, Run all scenarios: 17 / 17 passed.

### Final step — Docs and backlog
- `docs/requirements.md`: in the exercises section (the "ordered rung ladder" paragraph), add that renaming a level carries it into every day (and past workouts, if option A). Also add that removing a level a day targets asks first and moves those days to the nearest easier level, else the easiest.
- `docs/user-flows.md` Flow 9, item 5 ("**Exercises tab:**"): add the rename and remove behaviour, the confirm sheet, Cancel and the failure notice.
- `docs/data-model.md`:
  - Exercise section: a new bullet after "**Mode change re-targets the days:**" describing the level rename/remove rule and the helper.
  - WorkoutItem section: `targetRung` follows a rename or removal.
  - Under option A, the Session and Set sections note that a rename rewrites `targetsSnapshot.targetRung` and `rung` without bumping `modifiedAt`. Under option B, note that old names stay as logged.
  - The Glossary "Rung" line: levels are stored by name.
- `docs/architecture.md`: the `db.js` line in the file list gets the new helper.
- `docs/progression-engine.md`: only under option A, a sentence in the section that covers the ladder (wherever the rung order is described) saying a renamed level keeps its history. Under option B, state that sets on a name no longer in the ladder rank below the easiest level. Either way the rules don't change.
- `docs/backlog.md`: remove "Renaming or removing a ladder level leaves a day's target on the old level". Add any accepted out-of-scope items (Questions 5 and 6).
- `CLAUDE.md`: a decisions-log entry with the Gate 1 answers.

## Test data needed
On http://localhost:8000 (the starter list is there; no programs):
1. Welcome → Build my own → create "Program 1" (goal 3).
2. Exercises → New exercise:
   - "Test Ladder", Bodyweight ladder, levels "Easy", "Medium", "Hard".
   - "Test Hold", Skill-hold, levels "Tuck", "Straddle", "Full".
3. Program → add "Day A":
   - add Test Ladder with target Medium, 3 sets × 5 reps;
   - add Test Hold with target Straddle, 3 × 20 s, rest 90.
4. Program → create "Program 2", add "Day B" with Test Ladder target Hard. Then Other programs → Make active on Program 1.
5. For the Step 3 check (option A), Test Ladder needs history:
   - Start Day A three times. Each time log all 3 Test Ladder sets on Medium × 5 (or more), skip Test Hold's sets (or log them), then Finish workout.
   - Also log one earlier workout on "Easy" first, so there is a PR/Level-up pill to compare.
   - Exercise History for Test Ladder should then show Day A as Ready.
   - Note that starting Day A creates set rows for Test Hold too. That doesn't matter here, because nothing locks level edits.

## Docs the next agents should read
- `docs/data-model.md` (Exercise, WorkoutItem, Session, Set)
- `docs/user-flows.md` Flow 9 (item 5)
- `docs/requirements.md` (exercises section)
- `docs/architecture.md` (file list, rules)
- `docs/progression-engine.md` (only to confirm nothing in the rules changes)
- `features/mode-change-targets/plan.md` (the sister fix, the pattern reused)
- ux-designer: `docs/design-spec.md` for sheet patterns

## Risks
- **Chained renames:** renaming A → B and B → C in one save, or swapping names, must map each old value once through the map. It must never replace one name after another.
- **Half-written change:** the exercise, the days (and, under A, sessions and sets) are written in one Dexie transaction. A failure leaves everything as it was.
- **Reviving old workouts (option A):** set `modifiedAt` drives the 12 h open rule and the newest-first order. It must not be bumped. Use `db.sets.update(id, { rung })` and `db.sessions.update(id, { targetsSnapshot })` without touching `modifiedAt`.
- **Set count untouched:** no set row is added or removed, so `buildChunks` counting is safe.
- **Removed levels keep their old names in history (both options):**
  - they rank below the easiest level, so a false PR/Level-up can appear on the next workout;
  - the trend line dips;
  - Edit set's dropdown shows the first level and Save changes rewrites the set to it.
  This is today's behaviour, and it is quieter than the day bug. See Question 5.
- **Open workout with a removed level:** its snapshot and pre-filled rows keep the removed name. Log set saves it unless a chip is tapped. This is rare, because you'd have to leave the workout to edit the exercise. Accept, see Question 5.
- **Reordering:** see Question 6. Nothing is written. Past sets are re-ranked by the new order, because that is what the order means.
- **Ladder presets** are copies and are not changed.
- **`changeExerciseMode` is unaffected:** a mode change still resets every entry to the first level, and it only runs when there are no set rows.

## Questions / blockers
1. **How the form tells a rename from a remove + add.** — Recommendation: each box remembers the name it opened with (`{ name, from }` in the form state only), with the kept / renamed / removed rule under "How the form tells…". It's the simplest rule that reads the way you typed it. A preset load counts as a fresh ladder. Nothing is stored. — Safe default: yes.
2. **Where a day on a removed level moves to, and does it ask first.** — Recommendation: the **nearest easier level that remains** (by the old order), else the easiest level of the new ladder, as the draft says. Stepping down is the safe side for progress. Show a confirm sheet **only when a removed level is some day's target**, because it changes your plan without an obvious cue. Cancel keeps the form as typed. — Safe default: yes.
3. **Does a rename need a sheet?** — Recommendation: no. You typed the new name, so what happens to the days is obvious, and criterion 1 doesn't ask for one. — Safe default: yes.
4. **Criterion 4 (key decision): past sets and open workouts logged on a renamed level.** Today an old name counts as "below the easiest level" everywhere (see "What a level name that no longer exists does today"):
   - the day's clean streak restarts at 0 and plateau/regression go quiet;
   - the next workout gets a false PR and gold Level-up (summary, Exercise History, Past workouts, Progress counts);
   - the trend line drops;
   - Edit set silently turns the set into the easiest level on Save;
   - an open workout keeps the old name.
   - **A. Rename also rewrites history:** `set.rung` on this exercise's sets, and `targetRung` in session snapshots, old → new name, without bumping `modifiedAt`, in the same transaction (the library-conversion pattern). **This writes to sets and sessions.** Nothing is deleted and no number changes. What's lost is only the old spelling of the name in past workouts. It is fully reversible by renaming back, as long as the new name isn't already another level (see 4a). Everything above behaves as if the level had always had the new name.
   - **B. Leave history alone:** old names show as logged. Writes only days, with all the effects listed above. It's what happens today.
   - **C. Block renaming/removing a level once it has logged sets:** no history problem, but it defeats the purpose of the story for the levels you actually use.
   - Recommendation: **A for renames**, B for removals (a removed level has no honest new name, so history keeps it). A rename is a correction of a label, and A is the only option where the engine, PRs and Edit set keep working. Needs your explicit yes, because it writes to workout data. — Safe default: **no** (data change; wait for the owner).
   - 4a. **Renaming a level to a name the ladder already has** (two boxes with the same name) would merge two levels, and under A that merge couldn't be undone. Today the form saves duplicates silently. — Recommendation: refuse the save with a notice saying two levels have the same name, and keep the form as typed (ux-designer writes it). — Safe default: yes.
5. **Removed levels in history and open workouts** (the Risks above: false PR/Level-up, the Edit set dropdown showing the first level, an open workout logging a removed name). — Recommendation: out of scope. It's existing behaviour, quiet, and rare. The builder adds a backlog Bug: "Edit set rewrites a set on a removed level to the easiest level". It's the only one that changes data without asking. — Safe default: yes.
6. **Reordering levels.** The form has **no reorder control**: the order changes only by typing names over each other or by loading a preset. A new order changes what "harder" means for every past set, and the engine, PRs and Level-up pills follow the new order, because they are worked out each time, never stored. — Recommendation: nothing extra. It saves as today (criterion 3), with no sheet and nothing written beyond the exercise. The new order is the meaning you chose. Criterion 3's word "Reordering" refers to these two ways. — Safe default: yes.
7. **Criterion 1 names Today's "Up next" line**, but the "Up next · rested longest" card (`home.js`) and the workout's "Up next · {name}" line show no level at all (also noted in the mode-change plan). — Recommendation: reword criterion 1 to "the day row, the day preview, the day editor's level picker and a new workout (target line and level chips)". — Safe default: yes.
8. **Code and docs: the form note "Editing this won't change any past logged sets."** It is true today, but under option A it becomes false for renames. — Recommendation: under A, the ux-designer rewords it to say a renamed level is renamed in past workouts too, and nothing else about past sets changes. Under B it stays. — Safe default: yes (follows the Question 4 answer).
