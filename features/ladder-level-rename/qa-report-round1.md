# QA report — ladder-level-rename — round 1

Overall: PASS

Code read: `changes.diff` (3e95773 → HEAD), `exercises.js` (form, `handleSave`, `firstDuplicateLevel`, `levelChanges`, `saveLevelChange`, `levelRemoveConfirm`, `orderedDayLabels`, `modeChangeConfirm`, `dayListText`), `db.js` (`changeExerciseLevels`, `changeExerciseMode`, `updateExercise`, `getExerciseUsage`), `ui.js` (`confirmSheet`, `noticeSheet`, `openSheet` escaping), `workouts.js` (level picker), `session.js` (start/snapshot, `prefillForSlot`, `hitsTarget`, swap), `set-editor.js`, `progression-rules.js` (reads only), and every changed doc.

## Test data (do this first)
On http://localhost:8000 (reload twice so the new code is used). The starter list is there, with no programs.
1. Welcome → **Build my own** → create "Program 1" (goal 3).
2. Exercises → **New exercise**: "Test Ladder", Bodyweight ladder, levels "Easy", "Medium", "Hard" → Save exercise.
3. Exercises → **New exercise**: "Test Hold", Skill-hold, levels "Tuck", "Straddle", "Full" → Save exercise.
4. Program → add a day "Day A". Add Test Ladder with target Medium, 3 sets × 5 reps. Add Test Hold with target Straddle, 3 × 20 s, rest 90. Add a note "test note" to the Test Hold entry if the day editor lets you.
5. Program → create "Program 2" (it becomes active) → add "Day B" with Test Ladder target Hard. Then Program → Other programs → **Make active** on Program 1 → Switch program.
6. History for Test Ladder (needed for tests 6–8):
   - Today → start Day A. Tap the **Easy** chip and log all 3 Test Ladder sets on Easy × 5. Skip or log Test Hold. **Finish workout**.
   - Start Day A three more times. Each time log all 3 Test Ladder sets on Medium × 5, then Finish workout.
   - Exercises → Test Ladder: Day A shows Ready, and the PR / Level-up pills show on the history rows. Write down what you see (state, pills, trend line shape) and the Progress tab's Last 4 weeks PRs and level-ups.

## Acceptance criteria

### 1. "Rename: in Exercises → Edit exercise, when I rename a level (type a new name in its box) and tap Save, every day entry (any program) whose target is that level now targets the new name. The day row, the day preview, the day editor's level picker and a new workout on that day (target line and level chips) all show the new name."
- Code check: PASS
  - Each box keeps its opening name: `exercises.js:226` (`{ name: r, from: r }`), Add rung `:371` and preset load `:379` give `from: null`, typing sets only `.name` `:361`.
  - Rename detection: `levelChanges` `exercises.js:471-500` (kept if the name is still in some box; renamed if its own box has a non-blank name that isn't another old level, capitals-only change allowed, `:480`).
  - No sheet for a rename: `saveLevelChange` `:511` opens the sheet only when `targeted.length > 0` (removed levels only), then calls `changeExerciseLevels` `:515`.
  - Every day of every program: `db.js:174-184` walks `db.workouts.toArray()` (all programs), rewrites only this exercise's entries whose `targetRung` is in `renamed`.
  - Screens read the stored `targetRung`: day editor picker selects `r === targetDraft.targetRung` (`workouts.js:196`, `:203`); new workout copies `workout.exercises` into the snapshot (`session.js:75`) and pre-fills from the day target or last time (`session.js:63-65`); last time's sets are also renamed (criterion 4), so the chip lights.
- Owner test:
  1. Exercises → Test Ladder → Edit exercise. The note under the levels reads "Renaming a level also renames it in your days and past workouts. Nothing else about past sets changes."
  2. Type over "Medium" so it reads "Mid" → Save exercise. No sheet appears; you go back.
  3. Program → Day A: the Test Ladder row reads "3 × 5 @ Mid". Tap the row: the Target rung picker shows "Mid".
  4. Today → Or pick another day → Day A: the preview says "Mid". Start it: the target line says Mid and the Mid chip is lit on the sets. Leave without logging (or finish).
  5. Exercises → Test Ladder → Edit: type "Hard" → "Top" → Save. Switch to Program 2 (Other programs → Make active): Day B reads "@ Top". Switch back to Program 1.

### 2. "Remove: when I remove a level that a day entry targets and tap Save, the app first tells me in plain words which days target it and which level they will move to (...nearest easier level that remains, else the easiest). Cancel changes nothing. On confirm, those entries target that level, and every screen in criterion 1 shows it."
- Code check: PASS
  - Fallback: `exercises.js:485-497` walks down the saved ladder from the removed level; the first kept (old name) or renamed (new name) level wins, else `newRungs[0]` and the level is marked `easiest`.
  - Sheet only when a removed level is a day's target: `:505-514`; days come from `getExerciseUsage` (all programs, `db.js:208-215`).
  - Wording (`levelRemoveConfirm`, `:524-544`) matches ux-review exactly: one sentence per targeted removed level in the saved ladder's order; "targets … so it moves to" / "target … so they move to"; ", the easiest level left." when the fallback came from the easiest (required change 3); the stays sentence; the "To rename a level instead…" sentence only when a `from: null` box with a new name exists (`:498`, required change 4); the Program-tab sentence; "Past workouts still show removed levels as they were logged." and "Renamed levels get their new name in past workouts too." only when something is renamed. Title "Remove {level} from {exercise}?" / "Remove {N} levels from {exercise}?" with N = every removed level (`:539`); buttons "Remove level" / "Remove levels" and "Cancel"; no `danger` (required change 1).
  - Day order, "(program)" label and 6-day cap reuse the mode-change code (`orderedDayLabels` `:546-561`, `dayListText` `:588-591`); a day planning the exercise twice is listed once (filter on workouts, `:508`).
  - Cancel: `confirmSheet` resolves false on Cancel, backdrop or swipe (`ui.js:204`); `saveLevelChange` returns with no redraw and no write (`:513`).
  - Confirm: the `moved` map rewrites the days (`db.js:178`).
- Owner test:
  1. Exercises → Test Hold → Edit → tap × on "Straddle" → Save exercise. A sheet (green button, not red) titled "Remove Straddle from Test Hold?" says "Day A targets Straddle, so it moves to Tuck. The number of sets, the reps or seconds, any rep range, the rest time and any note stay as they are. You can change a day's level afterwards by tapping the day in the Program tab. Past workouts still show removed levels as they were logged." Buttons: Remove level / Cancel.
  2. Tap **Cancel**: the form still shows Tuck and Full only (as typed). Tap Exercises/back (don't save) → Program → Day A still says Straddle.
  3. Repeat step 1 and tap **Remove level**. Day A's Test Hold row reads "3 × 20s @ Tuck" (sets, seconds, rest 90 and the note unchanged). The day editor picker shows Tuck; a new Day A workout shows Tuck.
  4. Easiest removed: Edit Test Hold, Add rung "Straddle" back (now Tuck, Full, Straddle is fine), Save. In Day A set Test Hold's target to Tuck. Edit Test Hold, × on "Tuck" → Save: the sheet says "Day A targets Tuck, so it moves to Full, the easiest level left." (Full is now the first level.) Cancel.
  5. Rename pointer: Edit Test Hold, × on "Tuck", tap Add rung and type "Tuck2" → Save: the sheet also says "To rename a level instead, keep its box and type the new name over the old one." Cancel.

### 3. "Reordering, adding levels, or renaming/removing a level no day targets saves exactly as today (no extra sheet). Entries targeting other levels are untouched; sets, reps/seconds, rest, note and rep range of every entry are kept."
- Code check: PASS
  - No rename and no removal → falls through to `updateExercise` as before (`exercises.js:422-434`).
  - Swapping names by typing = both names still in boxes = kept (`:477`), so nothing but the exercise is written.
  - Removed level no day targets → no sheet, `changeExerciseLevels` runs; its `moved` entries match no day (same condition as `targeted`), so only the exercise is written.
  - Entry fields kept: `{ ...item, targetRung: next }` only; unmatched entries returned as they are; only changed days written (`db.js:176-183`).
  - Note: the duplicate-name refusal (Gate 1 answer 5) now also stops a save that used to go through; accepted at Gate 1.
- Owner test:
  1. Edit Test Ladder → Add rung "Extra" → Save: no sheet. Day A still targets its level.
  2. Edit Test Ladder → × on "Extra" (no day targets it) → Save: no sheet.
  3. Edit Test Ladder → type "Easy" into the second box and the second box's name into the first (a swap) → Save: no sheet; each day stays on the level it named (the order of the two levels is swapped). Swap them back.

### 4. "Past workouts and set rows are never deleted. What happens to past sets (and an open workout's snapshot) logged on a renamed or removed level is decided at Gate 1." (Gate 1: option A for renames, removed levels left as logged.)
- Code check: PASS
  - Renames only: `if (renamed.size === 0) return;` `db.js:185`; sessions `:188-198` and sets `:199-203` use the `renamed` map only, never `moved`.
  - No `modifiedAt` on sessions (`db.sessions.update(s.id, { targetsSnapshot })` `:197`) or sets (`db.sets.update(set.id, { rung: next })` `:202`). No Dexie hook adds one (none in the code).
  - A cleared set (`rung: null`) is skipped by `renamed.has(null)`; logged, skipped and unlogged rows of this exercise (including swapped-in rows, which carry this `exerciseId`) are renamed, so an open workout shows the new name.
  - No delete, no add anywhere in the helper; only `update`s.
- Owner test (same as the mid-build check, which already passed; repeat quickly):
  1. After test 1's rename "Medium" → "Mid": Exercises → Test Ladder: old rows read "Mid"; state, PR / Level-up pills and trend line match what you wrote down; no new Level-up.
  2. Past workouts → open a Day A workout: sets read "Mid". Tap a set: the Edit set level dropdown shows "Mid". Cancel.
  3. Progress → Last 4 weeks: PRs and level-ups as before.
  4. Today's Last workout and the Past workouts order are unchanged, and no old workout offers Resume.
  5. Open workout: start Day A, log nothing, leave. Rename "Mid" → "Medium". Resume Day A: target line and pre-filled rows say "Medium" with the chip lit.
  6. Removed level stays: remove "Medium" from Test Ladder (sheet → Remove level): Exercise History still shows the old sets as "Medium".

### 5. "The engine judging code (progression-rules.js) is untouched. No schema change. engine-test.html still passes 17 / 17."
- Code check: PASS — `progression-rules.js` is not in the diff; no `db.version(...)` change; the owner's mid-build check reported 17 / 17.
- Owner test: open `http://localhost:8000/engine-test.html`, reload twice, tap Run all scenarios: "17 / 17 passed".

### 6. "Docs (requirements.md, user-flows.md, anything else that describes Edit exercise) describe the new behaviour, and the bug is removed from docs/backlog.md."
- Code check: PASS — `docs/requirements.md:13-14` (Levels paragraph and Acceptance), `docs/user-flows.md:166` (Flow 9 item 5), `docs/data-model.md` (Glossary Rung, Exercise bullet, WorkoutItem, Session, Set), `docs/architecture.md` (`db.js` line), `docs/progression-engine.md` (Heavier or harder counts paragraph), backlog bug removed and the Gate 1 answer 6 bug "Edit set rewrites a set on a removed level to the easiest level" added, CLAUDE.md decision entry. The docs' wording matches the code (the kept / renamed / removed rule, decision 1 and 2, the sheet texts, the note, the duplicate notice).
- Owner test: none (read-only).

## Gate 1 answer checks
- Answer 1 (`{ name, from }`, form state only, reset per opening): ok, `exercises.js:226`, `:231`, `:371`, `:379`.
- Answer 2 (nearest easier remaining, else easiest; sheet only when targeted; Cancel keeps form): ok, see criterion 2.
- Answer 3 (no sheet for a rename): ok, `exercises.js:511`.
- Answer 4 (option A, no `modifiedAt` bump, same transaction): ok. One transaction over `exercises`, `workouts`, `sessions`, `sets` (`db.js:168`); any throw inside rolls all back, and `saveLevelChange` shows `SAVE_FAILED` and keeps the form (`exercises.js:516-520`). Mode guard throws before any write (`db.js:171`).
- Answer 4a / 5 (duplicate names refused on new, edit and mode change): ok. `firstDuplicateLevel` (`exercises.js:462-466`, trimmed via `data.rungs`, capitals ignored) runs at `:408` before the mode-change branch (`:418`) and before `createExercise`, for every ladder or skill-hold save. Returns with no `renderForm()` / `leaveForm()`. Notice title and message word for word; `{level}` = first box's trimmed name.
- Swap can't chain: ok. One lookup per entry (`db.js:178`, `:191-192`, `:200-201`); and a rename target is never an old level name (decision 1), so the map has no chains anyway.
- `moved` never applied to history: ok, `db.js:185`.
- No row added or deleted: ok (only `update` calls), so `buildChunks` counting is safe.
- Decision 1 merge guard: ok, `exercises.js:480` (`!oldKeys.has(key) || key === old.toLowerCase()`). Decision 2 behaviour follows from the same line (case-insensitive `oldKeys`, case-sensitive "kept").
- UX required change 6 (failure notice unchanged): ok, `SAVE_FAILED` `exercises.js:437-440`. Change 7 (form note): ok, `exercises.js:277-279`.

## Rule checks
- UX required changes all done: yes (1–7).
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok. `confirmSheet` / `noticeSheet` used; titles and messages escaped by `ui.js:134-135`, `:199`, `:224`; the mode-change day-label code factored into `orderedDayLabels` rather than copied; no new imports beyond `changeExerciseLevels` from `db.js`.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a (no new file).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok (`exercises.js`, `db.js` and the docs the plan lists, plus CLAUDE.md).

## Questions / blockers
1. **Renaming to a name that old removed-level sets still carry merges them in history.** Example: remove "Straddle" (its past sets keep "Straddle"), later rename "Tuck" → "Straddle". The rename check only compares against the ladder's current names, so the old removed Straddle sets now rank as the new Straddle level, next to the renamed Tuck sets. Rare and needs two separate edits. Recommendation: accept for now, add a line to the new backlog bug about removed levels. Safe default: yes.
2. **An existing ladder that already holds two same-named levels (e.g. made before this change) can't be saved for any reason** (even a muscle change) until one level is renamed. The notice says what to do. This is what Gate 1 answer 5 asked for. Recommendation: accept. Safe default: yes.
3. **Circular retyping reads as a remove, not a rename** (decision 1): in Easy, Medium, Hard, typing "Medium" over Easy, "Hard" over Medium and "Top" over Hard keeps Medium and Hard (reorder) and removes Easy; a day on Easy moves to "Medium, the easiest level left." The sheet warns before anything is saved. Recommendation: accept (it never merges history). Safe default: yes.
