# QA report — mode-change-targets — round 1

Overall: PASS

## Test data (do this first)
On http://localhost:8000 (the starter list is already there; no programs). Reload twice first so the new code is served.
1. Welcome → **Build my own** → create "Program 1" (any start date, goal 3).
2. Exercises → **New exercise**:
   - "Test Raise", Weighted, Shoulders, Save exercise.
   - "Test Hold", Skill-hold, levels "Tuck", "Full", Save exercise.
   - "Logged Lift", Weighted, any muscle, Save exercise.
3. Program → **Add a day** "Day A" → Add exercise:
   - Test Raise: Sets 3, Reps 10, Top of rep range 12, Weight 8, Rest 90 → Add to day.
   - Test Raise again: Sets 2 (leave the rest) → Add to day.
   - Test Hold → Add to day.
4. Program → Add a day "Day C" → add Logged Lift.
5. Program tab → create "Program 2" (it becomes active) → Add a day "Day B" → Test Raise: Sets 3, Reps 10, Weight 8, Rest 60 → Add to day. Back on Program → Other programs → **Make active** on Program 1 → Switch program. Program 2 is now inactive.
6. Today → Or pick another day → **Day C** → start → log one set of Logged Lift → Finish workout. (Never start Day A or Day B before tests 1–3: starting a day creates set rows for every exercise in it, which locks their mode.)
7. Optional, for the long day list: create "Test Many" (Weighted) and add it to 7 days (Day A, Day C and 5 new days D1–D5 in Program 1).
8. Optional, for the kept-note check: Program → Import a new program from text with a line like "Test Raise 2x10 @ 8kg (check set)". Skip if fiddly; the code keeps `note` (db.js:35, 55).

## Acceptance criteria
### 1. "In Exercises → Edit exercise, when I change the mode of an exercise that is planned in at least one day (of any program) and tap Save, a confirm sheet first tells me which days will get a new target, in plain words. Cancel changes nothing at all."
- Code check: PASS — `handleSave` branches on `existing && formMode !== existing.mode` (exercises.js:408-411) → `saveModeChange` reads `getExerciseUsage` (every workout of every program, db.js:164-171) and programs, opens `confirmSheet` (exercises.js:429-431). `if (!ok) return;` (exercises.js:432) writes nothing and does not redraw, so the form, including the Weight increment select, stays as typed (ux required change 1). `confirmSheet` resolves `false` on Cancel, backdrop, Escape and swipe (ui.js:193-215, onClose). Day list: active program first, then others newest start first with the same tie rule as the Program tab (exercises.js:446-455 vs programs.js:63-65), days by `order` (like `getWorkoutsForProgram`, db.js:96-99); one entry per day because `usedInWorkouts` is a list of workouts; non-active days get "({program})" (exercises.js:456-459). Wording matches ux-review character for character: title (exercises.js:476), day sentence 1 day / N days (469), "that day" / "each of those days" (470), start texts (463-467), fixed sentences (471, 474), conditional cleared sentence only when an entry has `repsMax` or `loadNote` (462, 473), list ≤ 6 "a, b and c", 7+ "first 5 … and N more" (dayListText, 483-486), buttons "Change mode" / "Cancel", not danger (477-478). User text (exercise, day, program names) is escaped by `confirmSheet`/`openSheet` (ui.js:135, 199).
- Owner test: Exercises → Test Raise → Edit exercise → tap **Bodyweight ladder** → type levels "Easy" and "Hard" → Save exercise. Sheet title "Change Test Raise to Bodyweight ladder?", message starting "Test Raise is planned in 2 days: Day A and Day B (Program 2). Changing it from Weighted to Bodyweight ladder gives it a new starting target in each of those days: 5 reps at Easy." and including "Any rep range (like 8–12) or weight label (like "per hand") is cleared." Tap **Cancel**: still on the form, Bodyweight ladder picked, Easy/Hard still there. Tap the chip **Weighted** and check the Weight increment kept what you had; tap Bodyweight ladder again, re-type levels if needed, tap Back. Program → Day A: first row still "3 × 10–12 @ 8 kg · rest 1:30". Optional (test data 7): Edit Test Many → Bodyweight ladder → one level → Save: the sheet says "… in 7 days: Day A, Day C, D1, D2, D3 and 2 more."

### 2. "On confirm, the exercise's mode is saved, and in every day that plans it, each of its entries gets a target in the new mode: the number of sets, rest and any note are kept; the old mode's fields are replaced by the new mode's starting values (the same starting values the day editor uses when the exercise is first added to a day, for that mode)."
- Code check: PASS — `changeExerciseMode` (db.js:40-61): one `rw` transaction over exercises, workouts, sets; saves the exercise; for every workout containing the exercise, every matching entry (so both entries of a day with it twice) is rebuilt from `KEPT_ITEM_FIELDS` = exerciseId, order, sets, restSeconds, note, perSide (db.js:35, 54-55, only those present), plus `repsMax: null, loadNote: null` and `startingTarget` of `{...existing, ...changes}` (db.js:49, 56), so the just-typed first level is used. Other entries copied untouched (db.js:53). Changed days get one fresh `modifiedAt` (db.js:58). Inactive programs included (reads all workouts, db.js:50). `startingTarget` (util.js:162-166) is now the day editor's source too (workouts.js:319), so values match exactly.
- Owner test: repeat criterion 1's steps and tap **Change mode**. You return to where you opened the form. Program → Day A: both Test Raise rows read "3 × 5 @ Easy · rest 1:30" and "2 × 5 @ Easy" (each keeps its own set count, the first keeps its rest). Other programs → Make active on Program 2 → Day B: "3 × 5 @ Easy · rest 1:00". Switch back to Program 1. (If you did test data 8, the imported row still shows "· check set".)

### 3. "Afterwards, every day row, the day preview, Today's "Up next" line and a new workout on that day show a normal target in the new mode. Nowhere reads "undefined", "NaN" or an empty "@"."
- Code check: PASS — all target text goes through `targetText(item, exercise.mode)` (day row workouts.js:117, day preview home.js:92, onboarding preview onboarding.js:171, workout target line session.js:467). With the rebuilt entries: weighted "3 × 8" (weight 0 → no "@", util.js:142-153), ladder "3 × 5 @ {level}", hold "3 × 20s @ {level}"; `repsMax` null → no range (util.js:120); `loadNote` null handled (util.js:129). Today's "Up next" shows no per-exercise target (plan confirms). A new workout copies the fixed entry into `targetsSnapshot` and pre-fills from it (session.js:53-71, 75); `targetRepsFor` now sees 8 or 5 (util.js:113-117). Engine reads the same entries; no change needed. Plan import and CSV export read exercise mode / set rows only, not affected.
- Owner test: Today → Or pick another day → Day A: the preview shows "3 × 5 @ Easy", "2 × 5 @ Easy", "3 × 20s @ Tuck". Start it: Test Raise's line reads "Target 3 × 5 @ Easy", pre-filled Easy × 5. Then do test 3b below **before** this start, or accept that the start locks Day A's exercises. Recommended order: run criterion 6/skill-hold tests first, start Day A last. Nowhere shows "undefined", "NaN" or "@" with nothing after it.
- Extra owner test (skill-hold and back): before starting Day A, Exercises → Test Hold → Edit → **Weighted** → Save → sheet "Change Test Hold to Weighted?" ("… 8 reps, no weight.", no cleared sentence) → Change mode. Day A's row reads "3 × 8". Edit Test Hold → **Skill-hold** → levels "Tuck", "Full" → Save → Change mode. Row reads "3 × 20s @ Tuck".

### 4. "Changing the mode of an exercise that is in no day works exactly as today (no extra sheet)."
- Code check: PASS — `saveModeChange` with `usedInWorkouts.length === 0` calls `updateExercise` then `leaveForm()` with no sheet (exercises.js:434-442). Only difference: a failure now shows the "Couldn't save the exercise" notice (lead decision 1, logged in decisions.md; nothing changes when the save works).
- Owner test: Exercises → a starter exercise you haven't put in a day (e.g. Lateral Raise) → Edit exercise → Bodyweight ladder → type one level → Save exercise. No sheet; it saves and goes back. (Change it back to Weighted the same way if you like.)

### 5. "Saving Edit exercise without changing the mode (name, muscle, step, levels) works exactly as today (no extra sheet, no target touched)."
- Code check: PASS — when `formMode === existing.mode` the original `updateExercise` path runs unchanged (exercises.js:412-417). New exercises also unchanged (415).
- Owner test: Edit Test Raise → change only the muscle (or the name to "Test Raise 2") → Save. No sheet; Day A's rows unchanged. Also: tap another mode chip, then tap the original mode again, Save: no sheet.

### 6. "Past workouts and set rows are never changed or deleted (the mode is only changeable while the exercise has no logged sets, as today). If an unfinished workout holds unlogged rows for this exercise in the old mode, it behaves sensibly (the architect says what "sensibly" is, with a recommendation)."
- Code check: PASS (against Gate 1 answer 3) — the form lock is unchanged (any set row, exercises.js:250-253). `changeExerciseMode` refuses inside the transaction if any set row exists (db.js:42-44), so nothing is written. It writes only `db.exercises` and `db.workouts`; sessions, `targetsSnapshot` and sets are never written, nothing is deleted (db.js:40-61). Swap-back edge case accepted at Gate 1.
- Owner test: Exercises → Logged Lift → Edit exercise: the other mode chips are disabled, with the lock note as before. Past workouts → the Day C workout shows exactly as before.

### 7. "The engine is untouched. No schema change."
- Code check: PASS — the diff touches no `progression*.js`, no `engine-test*` file, and no Dexie `version()` call (changes.diff: only util.js, workouts.js, db.js, exercises.js, docs, CLAUDE.md).
- Owner test: optional: open engine-test.html, reload twice, Run all scenarios → "17 / 17 passed".

### 8. "Docs (`requirements.md`, `user-flows.md`, anything else that describes Edit exercise) describe the new behaviour, and the bug is removed from `docs/backlog.md`."
- Code check: PASS — requirements.md Exercise library acceptance, user-flows.md Flow 9 items 4 and 5, data-model.md (Mode change re-targets the days, Leftover fields, WorkoutItem starting target and mode change), architecture.md (`changeExerciseMode`, `startingTarget`), design-spec.md New/edit exercise; all match the code (kept/cleared fields, one transaction, refusal, wording, day cap). backlog.md: the bug is removed; the ladder-level Bug (answer 5) and the lock-note Housekeeping item (answer 6) added. CLAUDE.md decision entry and helper list updated.
- Owner test: none needed (read the docs if you want).

## Rule checks
- UX required changes all done: yes (1 no redraw on Cancel/failure exercises.js:432, 437-440; 2 day cap, once per day, order exercises.js:446-455, 483-486; 3 "({program})" only outside the active program exercises.js:456-459; 4 read and save both inside the try exercises.js:428-441; 5 not danger, exact wording exercises.js:463-479). Optional notice not built, per answer 9.
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok — `startingTarget` shared, `confirmSheet`/`noticeSheet` used, console detail only, `exercises.js` imports only db/presets/exercise-history/util/ui/starter-exercises (no other main tab), no HTML/index.html change.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a (no new file).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok (design-spec.md was allowed by the plan's "check and update only if it describes this behaviour").

## Questions / blockers
- The sheet's day list and the cleared sentence come from the read just before the sheet; the save re-reads inside the transaction. If another tab edits a day while the sheet is open, the sheet could be slightly out of date, but the save is still correct. Recommendation: accept (one user, rare). Safe default: yes.
- Test order matters: starting Day A or Day B (even without logging) locks Test Raise and Test Hold. Recommendation: run criteria 1, 2, the skill-hold test, 4 and 5 first, start Day A last. Safe default: yes.
- The lock note and `requirements.md` still say "logged sets" while the lock counts any set row; already a backlog Housekeeping item (Gate 1 answer 6). Safe default: yes.
