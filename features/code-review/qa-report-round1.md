# QA report — code-review — round 1

Overall: PASS

All 14 acceptance criteria pass on a code read. One rule check has an issue: `docs/progression-engine.md` was edited, and the plan didn't list it. It is a one-sentence docs fix, and it's raised under Questions / blockers for the lead. Steps 1–13 (the cleanup) change nothing on screen, apart from lead decisions 1 and 2.

## Test data (do this first)
The local copy (http://localhost:8000) starts empty. Serve the folder, open it, and reload **twice** after any update (the offline cache serves the old code on the first reload). Do the owner tests below in order, because some use what an earlier one made.

**Option A, real data (the best check for criteria 1, 4 and 5, the "nothing changed" ones):**
1. On the phone (live site, still the old code until you push): Settings → Download a full backup. Move the file to the computer (AirDrop / Files).
2. Local copy, welcome screen: tap **Restore from a backup**, pick the file, then **Restore this backup** → type RESTORE → Replace everything. The app reloads on your data.
3. **Don't log anything on the phone** until you've finished comparing, or the two won't match.

**Option B, made by hand (needed anyway for B1–B3, the level-up and the mode-change check):**
*Correction to the plan:* the "4-Day Push / Pull / Legs + Skill" sample has the days **Pull A, Push A, Legs, Skill & Accessories**. There is no "Push B", so the steps below use Push A instead.
1. Empty local copy → welcome screen → **Start with a sample** → "4-Day Push / Pull / Legs + Skill". This also checks X1.
2. Program → **Add a day** "Test" → Add exercise: **Bench Press** 1 set × 5 @ 20 kg; **Push-up** 1 set × 5 @ Standard; **L-sit Hold** 1 set × 10 s @ Tuck.
3. **Level-up:** Today → Or pick another day → Test → Start workout. Log every set at target (20 kg × 5; Standard × 5; for the hold tap Start holds and let it run), then Finish. Do this **3 times**. On the third workout the takeover should fire once for each exercise that reaches Ready. Tap "Stay at … for now".
4. **Ordinary history:** start **Pull A**. On set 1 of Weighted Pull-up change +10 to 12.5 with +, then Log set. Sets 2–4 should now show 12.5. Log 3 sets in total, then ⋯ → Finish workout. Start **Skill & Accessories**, log 2 sets only, then Finish. This one "doesn't count".
5. **B2 case (two workouts on one date):** start **Push A**, tap "Exercise 1 of 6" → Bench Press, log 3 sets, then ⋯ → **Leave and resume later**. Today → Or pick another day → **Legs** → Start, log 3 sets, then Finish. Back on Today, tap **Resume workout** (Push A) → ⋯ → Finish workout → Finish workout. This marks the leftover sets skipped now, so Push A has the later activity.
6. **B3:** Exercises → New exercise "Test Plank Walk", Weighted, Core → Save. Program → Test → Add exercise → Test Plank Walk, weight 0 → Add to day. Optionally, also make a Weighted exercise named "Wide-Grip Pull-up", not in any day.
7. **Mode-change check (the ux-review's open question):** Exercises → New exercise "Mode Test", Weighted → Save. Program → Test → Add exercise → Mode Test, 3 × 8 @ 20 kg → Add to day. Don't log it.
8. **Second program** (for the switch check in criterion 1): Program → Create a program "Spare", goal 3. Then Other programs → Make active on the sample, so the sample is active again.

## Acceptance criteria

### 1. "S1 Today: shows exactly what it showed before (hero day and its "Up next / Continue" line, Resume when a workout is open, week dots, "N / G days", streak, Last workout card, the other days' "Last done" lines, the untagged card). It reads all sessions and all sets at most once per opening, with no query per session."
- Code check: PASS. `home.js:146-160` reads `db.sessions.toArray()` and `db.sets.toArray()` once, side by side, and groups them once (`groupSetsBySession`, `db.js:205`). The results are worked out in memory:
  - `findOpenSession` (`db.js:193`) walks sessions in the same `toArray()` order the old `getInProgressSession` used, so the same session is found.
  - `lastSessionForWorkout` (`db.js:172`) filters that order and uses the old date-only sort. The sort is stable and the old index read came back in the same primary-key order.
  - `loggedSessionsFrom` (`progress.js:30-44`) keeps the old order: first done set in primary-key order, missing sessions dropped. `getWeekProgress(logged, goal)` (`progress.js:46`) has the same body.
  - `getLastWorkout` (`progress.js:90`) now uses `.map(...).sort` on a copy, so it no longer sorts the shared list in place. Its only other reads are one workout and that workout's exercises.
  - `getInProgressSession` (`db.js:211`, still used by `programs.js:125`) now does one grouped `anyOf` query and returns the same result.
  - The two intended differences are lead decision 2 (a negative kg is ignored) and B2 (criterion 12).
- Owner test:
  1. Option A: compare the local Today screen with the phone's, line by line: hero day name, "Up next · rested longest" with "N exercises · Last done …", week dots, "N / G days", the "weeks in a row" line, Last workout (name, date, sets, exercises, kg), each "Or pick another day" row's "Last done …", and the "N exercises have no muscle group" card if any. They must be identical.
  2. Option B: start Legs, log 1 set, ⋯ → Leave and resume later. Today shows "Continue where you left off", Legs and **Resume workout**.
  3. Program → Other programs → Make active on "Spare": the sheet says "Your Legs workout is still open…". Tap Cancel.
  4. Today → Resume workout → ⋯ → Finish workout.

### 2. "S2 Start workout: starting or resuming a day works as before: the same session is resumed under the same 12 h rule, and a new session gets the same pre-filled values. There is no query per past session."
- Code check: PASS.
  - `session.js:108-117` keeps the `modifiedAt` newest-first sort and the `isSessionOpen` check. The sets now come from one `where('sessionId').anyOf(ids)` read.
  - `session.js:73-105` reads the exercises with one `bulkGet` and `getPreviousExerciseSets` once per distinct exercise, side by side, then builds the rows with the same `prefillForSlot`, the same `order` and the same fields.
  - `rungIndex` → `rungPos` uses the same formula (`util.js:196`).
- Owner test: start Test. Bench Press is pre-filled at 20 kg × 5 (last time, never below the target), and Push-up at Standard × 5. Log the Bench Press set, ⋯ → Leave and resume later, then Start Test again from Today. It resumes with that set ticked. Past workouts shows **one** "In progress" Test workout, not two. Go back, Resume, ⋯ → Finish workout.

### 3. "S3 Log set: logging, skipping, unskipping, swapping, correcting a set, carry-forward, the rest timer, the hold flow, the level-up takeover (fires exactly once, when crossing into Ready) and the summary all behave as before. One Log set tap reads the workout's sets from Dexie far fewer times than today, and "Last time" is read once per exercise per workout opening. After every write, what's shown comes from a re-read."
- Code check: PASS.
  - `handleLogSet` (`session.js:1140-1182`) keeps the order: engine check before the write, the write (`updateSet` + `carryForward`), then the engine check after it. The level-up condition is unchanged, so it still fires once.
  - Every state passed into `renderCurrent` or `advanceIfChunkResolved` is read after the last write: `latest` at 1162, the re-read after the 380 ms pause at 1169, and the re-read after the slide at 1170 (lead decision 4).
  - `carryForward` (`session.js:1131-1138`) uses the state read just before the logged set's own write. That is safe because chunks come from counting rows, the logged row is excluded by `s.order > logged.order`, and no other row changed. It writes the same values with `updateSets` (`db.js:271-277`): one transaction, each row gets `modifiedAt`, and no row is added or removed.
  - Skip, unskip, swap, correct, finish and the level-up buttons all call `renderCurrent()` with no state, so they still re-read.
  - `lastTimeCache` (`session.js:44`) is emptied in `renderSessionScreen` (`session.js:162`) and used only by `lastTimeHtml` and `performSwap` (`session.js:371-382`, `1239`). `getPreviousExerciseSets` excludes this session (`db.js:238`), so writes on this screen can't make the cache wrong.
  - Reads of the session's sets per Log set tap: 3 before → 2 now (an ordinary set), and 5 before → 3–4 now (the last set of an exercise, with decision 4's extra read). The expensive "Last time" history read per redraw is gone. See Questions 3.
  - The summary (`renderCompletion`) uses the shared `workoutTotals` (`util.js:178`), with a body identical to the old local copy.
- Owner test: start Pull A.
  1. On Weighted Pull-up set 1, change the weight with + and tap Log set. The row ticks with the pop, the rest bar shows the day's rest (or "Rest 2:00") and counts down, −15 / +15 work, and sets 2–4 show the new weight.
  2. Log the rest. After the last set it pauses briefly on the ticked rows, then slides to Muscle-up.
  3. Tap Skip set on a set, then tap "Skipped · Tap to undo".
  4. ⋯ → Swap exercise → any other exercise: the swapped-in one shows its own "Last time" or "First time logging this one".
  5. Tap a logged row → Correct set → change reps → Save. The row updates.
  6. Finish: the summary shows sets logged, on target, kg total and "vs last time" as before.
  7. Holds: start Push A. Handstand Hold → Start holds. Each hold logs itself, the quality chips (Clean / Wobbly / Wall touch) show on the rest screen, and the next hold starts after the rest. Finish.
  8. The level-up was checked in Test data step 3: on the third Test workout the takeover showed once per exercise after its set, and not again on the next set.

### 4. "S4 Progress: the figures, the groups (Progressing / Stalled / Holding, with their reason lines) and the muscle bars are identical to before for both periods. The engine states come from `judgeProgression` fed with the already-loaded data (no `getProgressionState` call per pair). Switching periods doesn't re-read the database. `engine-test.html` still passes every scenario."
- Code check: PASS.
  - `progress-screen.js:63-73` `engineInput` builds exactly what `getProgressionState` builds (`progression.js:12-21`):
    - the exercise's sets in primary-key order (same as the `where('exerciseId')` index read);
    - one session per distinct session id, with a missing one as `undefined` (like `bulkGet`);
    - that day's other sets, ordered by sorted session id and then primary key (same as `anyOf`).
  - `judgeProgression` doesn't change its input (`progression-rules.js:45-167`), so sharing the maps across pairs is safe.
  - `loadStates` (`progress-screen.js:96`) has no `getProgressionState`. `progression-rules.js` is not in the diff.
  - `cachedData` and `cachedStates` are emptied on every `renderProgressScreen` (`progress-screen.js:19-25`). The period chips call `render()` only (`progress-screen.js:313`), which reuses `cachedData` (`progress-screen.js:108`).
  - `countTrainedDays(logged, from)` (`progress.js:77`) uses the same rule.
  - The owner's mid-build check passed (story.md).
- Owner test: Option A. Compare the local Progress tab with the phone's for **This week** and **Last 4 weeks**: days trained / goal, sets logged, PRs, level-ups, every row's group and reason line, and the muscle bars with their numbers. Switch chips several times: it's instant and the figures stay the same. Tap a row → its history → back "Progress": same period. Then open http://localhost:8000/engine-test.html, reload twice, tap **Run all scenarios**: "17 / 17 passed".

### 5. "S5 Exercise History: states, Best pill, PR and Level-up tags, trend and session list are identical. Opening or closing a session row doesn't re-read the database or re-run the engine. After an edit or Move-to, the page re-reads."
- Code check: PASS.
  - The toggle calls `drawList(page)` (`exercise-history.js:143-148`), so there is no read and no engine run.
  - The per-day `getProgressionState` calls run side by side with the same order and the same filter (`exercise-history.js:81-83`).
  - Move-to (`exercise-history.js:133-142`) and Edit on a set (`exercise-history.js:149-155`, with `onDone` at line 25) go through `renderExerciseHistoryScreen` → `renderList` → a fresh `loadHistory`.
  - Best pill and tags: see criterion 8.
- Owner test:
  1. Option A: Exercises → an exercise with several sessions. The Progression lines, "Best · …" pill, "N sessions", PR / Level-up pills, trend ends, dates and list must match the phone. Open and close several sessions: instant.
  2. Open one session, tap a set → Edit → raise the reps → Save changes. Back on the page the new value shows and the state line updates.
  3. Option B: Exercises → Bench Press. It shows "Ready to progress · Test" with a **Move to 22.5 kg** button. Tap it: the line changes to "Building · Test. 0 of 3 clean sessions at 22.5 kg".

### 6. "S6 Search: the Exercises search and the day editor's picker filter in memory, letter by letter, with the cursor kept in place. Results are the same as before."
- Code check: PASS.
  - `exercises.js:60-103`: `renderList` reads into `library`, and the `ex-search` handler calls `drawList()` (no read), then restores focus and cursor. The filter chips still call `renderList()`, which reads.
  - `workouts.js:131-161`: `drawPicker` filters the `all` list it already has, with the same filter as before.
- Owner test: Exercises → type "pull" one letter at a time. The list narrows on each letter and the cursor stays at the end. Move the cursor into the middle and type: it stays there. Tap a result: its history opens. Clear the box: the full list returns. Program → Test → Add exercise → type "bench": same behaviour. Tap Cancel on the target form.

### 7. "D1–D4, D7, D8 shared helpers: one date formatter, one comma-aware number parser, one m:ss clock, one workout-totals helper, one qualities list, one rung-position helper (outside the engine file), mode names in one place, one dial-size constant, one download helper. The "3 sets" and "2:00" texts follow their constants. Every screen shows the same words and numbers as before."
- Code check: PASS.
  - Date formatter: `dateString` (`util.js:67`) is the only one left; `todayString` calls it (`util.js:27`), and so does `body.js:36-40`.
  - Number parser: `parseNumber` (`util.js:31-36`). Each caller keeps its old blank / unreadable result:
    - `session.js:552-557` stepper: blank → 0, unreadable → fallback;
    - `session.js:693` Correct set Save: blank → 0, unreadable → the field is left out;
    - `set-editor.js:96`: → 0 (lead decision 1 covers "Infinity");
    - `body.js:155`: → empty;
    - `plan-import-screen.js:398-399`: refused.
  - Clock: `formatClock` (`util.js:170`) is used in `restText`, `session.js:715,748`, `quick-timer.js:216,230` and `workouts.js:213`.
  - The rest: `workoutTotals` (`util.js:178`), `QUALITIES` (`util.js:194`), `rungPos` (`util.js:196`; the engine keeps its own, untouched), `DIAL_CIRCUMFERENCE` / `DEFAULT_REST_MS` (`util.js:174-176`), `downloadFile` (`ui.js:111`, used by `backup.js:14` and `export.js:21`; CSV is now released after 10 s too, Gate 1 answer 9).
  - `modeIconHtml` (`ui.js:75`) takes its title from `modeLabel`, with the Weighted fallback kept.
  - `MIN_SETS` texts: `past-workouts.js` pills and reasons, and `progress-screen.js` note. No hard-coded "3 sets", "3 or more", "under 3" or "2:00" is left in the app code (searched).
  - Grep found no leftover copies (`padStart(2`, `replace(',', '.')`, `createObjectURL`, `% 60`). The only hits are `plan-import.js`, which parses pasted text and wasn't in scope.
- Owner test:
  - Body → Log today → Bodyweight "80,5" → Save. The row and trend show 80.5 kg.
  - In a workout, type "22,5" in the weight and Log set: 22.5 kg.
  - Past workouts → a workout → a set → Edit → "30,5" → Save changes: 30.5.
  - A hold's rest screen shows Clean / Wobbly / Wall touch, and the hold dial fills.
  - Quick timer (round button on Today): run one hold and one rest. The rest shows m:ss.
  - Program → Test → L-sit Hold: the empty Rest field shows "Default (2:00)". Set rest 90 and Save: the row reads "rest 1:30".
  - Past workouts → the Skill & Accessories workout: "Doesn't count · under 3 sets", and its note says 3.
  - Progress note: "…a workout of 3 or more logged sets…".
  - Settings → Download a full backup → a `gym-tracker-backup-<date>.json` downloads. Export data (CSV) → two `.csv` files download, with the same content as before.
  - On a computer, hover a mode icon: "Weighted" / "Bodyweight ladder" / "Skill-hold".

### 8. "D5: Exercise History marks PRs and level-ups with `findPrs`, and its own copy is removed. Same tags as before."
- Code check: PASS.
  - `exercise-history.js:64-69` uses `findPrs({ [exerciseId]: exercise }, sessions, done sets)`, and the old loop is gone.
  - `findPrs` (`util.js:246-267`) sorts the same `sessions` list by the same keys (date, then session `modifiedAt`, stable). It skips sessions without done sets, exactly as the old loop did when `g.best` was null. Its rule is "beats the best before it", with `isLevelUp` against the previous best, the same as before.
  - The Best pill keeps the earliest session that reached the overall best (`exercise-history.js:72`), which is the same result as the old strict `> 0` update.
  - The keep-in-step comment on `findPrs` has been updated (`util.js:245`).
- Owner test: after the Move-to in criterion 5, start Test and log Bench Press at 22.5 × 5, then Finish. Bench Press's history shows a gold "PR" on that session and "Best · 22.5 kg × 5". The earlier 20 kg sessions show no PR (the first is never a PR, and an equal result isn't one). Option A: on a ladder where you reached a harder rung, that session shows "Level-up", as on the phone.

### 9. "D6: one sparkline helper. The Body trend and the Exercise History trend look exactly as before (size, line, end dot only where it was)."
- Code check: PASS.
  - `ui.js:83` has `sparklineSvg` with the same maths and `toFixed(1)` on every value. The `spark-end` circle comes after the polyline, and `''` is returned for fewer than 2 values.
  - `body.js:87` uses 280×44, pad 4, no dot. `exercise-history.js:118` uses 300×48, pad 5, with the dot. Both local copies are removed.
- Owner test: Body with 2+ bodyweights in the range (log one more, with yesterday's date, if needed): the line looks as before, with no dot. Exercise History of Bench Press (2+ sessions): the line has the dot at its end.

### 10. "X1: `getSample` is removed from `seed.js`. Nothing else uses it, and loading a sample still works."
- Code check: PASS. It is removed (diff `seed.js`), and a search of the repo finds no other use of it.
- Owner test: Test data B step 1. The sample loads and Today shows its days.

### 11. "B1: in the day editor, a target weight typed with a comma ("22,5") saves as 22.5 kg. The other number fields there (sets, reps, top of range, seconds, rest) and the new program's weekly goal accept a comma the same way."
- Code check: PASS.
  - `workouts.js:227-246` reads weight with `parseNumber(...) || 0`, keeping decimals. Sets, reps and seconds go through `wholeNumber` (`workouts.js:271-274`: rounded, at least 1, blank or unreadable → 1). Rest and top of range go through `optionalNumber` (`workouts.js:276-281`: blank or unreadable → null, never `Math.round(null)` → 0; rounded; negative → null). `rangeTop` still needs top > bottom.
  - `programs.js:183`: the goal is parsed, rounded and clamped to 1–7, and blank → 1.
  - Step 15: Correct set −/+ (`session.js:673`) and the plan-import goal (`plan-import-screen.js:377`) are fixed too.
- Owner test:
  - Program → Test → Bench Press → Weight "22,5" → Save changes. The row reads "1 × 5 @ 22.5 kg". On the old code (phone) the same entry saves "@ 0 kg".
  - Tap it again: Sets "2,0" → saves as 2. Top of range "8,0" (with reps 5) → "2 × 5–8 @ 22.5 kg". Rest "90" → "rest 1:30". Clear the Rest field → the rest text disappears, which means the default.
  - L-sit Hold → Duration "12,4" → "12s".
  - Program → Create a program, goal "4" → the header says "4× a week goal". Create another with goal "4,6" → 5.
  - In a workout, tap a logged weighted row → Correct set → type "22,5" → +. It shows 25 with a 2.5 kg step.
  - Program → Import from text → paste any plan → on the review, set the goal to "4,0" → it shows 4 (no need to Save).
  - Make the sample active again afterwards (Program → Other programs → Make active).

### 12. "B2: when two workouts share a date, Today's Last workout, Past workouts and the summary's "last time on this day" all order them by the same rule. The engine's order is unchanged."
- Code check: PASS.
  - One comparator, `compareNewestFirst` (`progress.js:85-88`): date, then `lastActivity`.
  - It gets the same value everywhere: `lastActivityAt(session, all of its sets)` in `getLastWorkout` (`progress.js:92-94`, with Today passing `setsBySession` at `home.js:155`, decision 6), in Past workouts (`past-workouts.js:58`, `66`) and in `previousSessionOfDay` (`session.js:1313-1326`), whose "started before this one" filter uses the same value (Gate 1 answer 1).
  - Left alone, as decided: `progression-rules.js` (not in the diff), `findPrs` and `getPreviousExerciseSets`.
- Owner test: right after Test data B step 5 (before logging anything else), Today's **Last workout** card names **Push A** (today), and Past workouts lists **Push A** first and Legs second for today. On the old code (the phone, same steps) the card would say Legs. Summary: any second Test workout's "vs last time" compares with the previous Test workout, as before.

### 13. "B3: Settings → Check my library no longer shows the old conversion list's names under "In the plan but not on this device". The "Maybe bodyweight too" note reads naturally for a friend (wording from the ux-designer). The conversion itself still works where it applies."
- Code check: PASS.
  - The section is gone (`settings.js:192-198`), and `checkLibrary` no longer returns `missing` (`library-check.js:56`). Nothing reads `.missing`.
  - The headings "Maybe bodyweight · N" and "Already bodyweight · N", the Maybe note, the mode-only row line (`settings.js:159-161`) and the new Already note all match the ux-review's wording character for character.
  - The conversion (`CONVERSION_PLAN`, `toConvert`, the Convert card) is unchanged.
- Owner test: Settings → Check my library.
  - There is no "In the plan but not on this device".
  - "Maybe bodyweight" lists Test Plank Walk ("Test · 0 logged sets · all at 0 kg") with the new note. Mode Test (20 kg) is not listed.
  - "Already bodyweight · 2" lists Push-up and Hanging Leg Raise, each with just "Bodyweight ladder", and the note "Already set up as bodyweight exercises, so there's nothing to convert."
  - If you made "Wide-Grip Pull-up": "Would be converted · 1" with its ladder, and the Convert card. Don't tap Convert unless you want to.

### 14. "`architecture.md` (helper list, how Progress feeds the engine), `requirements.md` and `user-flows.md` (B1–B3), CLAUDE.md (coding-standards helper list, a decision entry, Current focus) describe the code. The backlog item is removed from `docs/backlog.md`."
- Code check: PASS.
  - `architecture.md`: util / ui / db / progress / progression-rules lines, the Progress period memory paragraph, "data kept in memory for reading only", and `CACHE_NAME` v14 (matches `sw.js`).
  - `data-model.md`: the `DEFAULT_REST_MS` location and the newest-first note.
  - `requirements.md` and `user-flows.md`: B1 (typed numbers, the Correct set −/+, the import goal), B2 (Today, Past workouts, summary) and B3. Flow 7 step 4 and the `design-spec.md` Library check bullet use the ux-review's exact text.
  - CLAUDE.md: helper list, Current focus, decision entry.
  - Backlog: the item is removed, and the new mode-change Bug is added (Gate 1 answer 11).
  - Searching docs for stale names (`getLastSessionForWorkout`, `getSample`, "Maybe bodyweight too", "Already correct", "In the plan but not on this device", v13) finds nothing stale.
- Owner test: none needed. Optionally, read the new CLAUDE.md decision entry.

### UX open check (ux-review Question 1, now a backlog Bug): changing a day-planned exercise's mode
- Code check: n/a. This is existing behaviour and out of scope. `docs/backlog.md` now records it as a Bug.
- Owner test: after Test data B step 7, open Exercises → Mode Test → Edit exercise → change the mode to **Bodyweight ladder** (allowed, because it has no logged sets) → Save. Open Program → Test. From the code (`targetText` reads `targetReps` / `targetRung`, which the item doesn't have), expect the Mode Test row to read "3 × undefined @ undefined". Report what you actually see so the backlog Bug can be confirmed or corrected. Then tap the row, pick a rung and reps, and Save: the row reads normally.

## Rule checks
- UX required changes all done: yes. All three: the Maybe wording, the Already wording and note, and the design-spec / user-flows text.
- CLAUDE.md coding standards: ok.
  - Helpers are reused, and the new ones live in `util.js` / `ui.js`.
  - No `alert` / `confirm` was added.
  - Writes still go straight to Dexie, and every screen re-reads after a write. The in-memory copies (Progress `cachedData`, Exercise History `page`, `lastTimeCache`, the search lists) are read-only and emptied on each opening.
  - No Set row is deleted (`updateSets` only updates).
  - No main tab imports another: `session.js` → `progress.js` and `progress-screen.js` → `progression-rules.js` are helper modules, not tabs.
  - No inline scripts or `on…=""` attributes were added.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a. No new file, and `sw.js` and `index.html` are unchanged.
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: issue, docs only.
  - (a) `docs/progression-engine.md` §8 "Entry point" gained one sentence ("The Progress tab calls `judgeProgression` directly…"). The plan's docs list doesn't name this file. The sentence is accurate. See Questions 1.
  - (b) Step 16 touched 4 files (with `home.js`), which the owner approved as decision 6.
  - Every app file changed is one of the plan's 21, and `progression-rules.js` is untouched.

## Questions / blockers
1. **`docs/progression-engine.md` was edited outside the plan's file list.** It is one added sentence in §8, with no rule change, and it keeps the doc true now that Progress no longer goes through `getProgressionState`. Recommendation: keep it, and log it in `decisions.md`. "Docs move with the code" needs it, and reverting it would leave the engine doc describing only one entry point. Safe default: yes.
2. **Plan test-data names:** the plan's Test data refers to "Push B", which the PPL + Skill sample doesn't have (its days are Pull A, Push A, Legs, Skill & Accessories). Recommendation: use the corrected steps above (Push A for the B2 case), and put them in the Gate 2 checklist. Safe default: yes.
3. **Criterion 3, "far fewer" reads:** per Log set tap, reads of the session's sets went 3 → 2 (an ordinary set) and 5 → 3–4 (the last set of an exercise, with decision 4's safety re-read). The big saving is elsewhere: the whole-history "Last time" read on every redraw is gone, and carry-forward writes in one transaction. The two engine checks stay, as the plan requires. Recommendation: accept as meeting the criterion's intent. It follows the approved plan plus decision 4. Safe default: yes.
4. **Accepted risks, noted only:** "Last time" could go stale if a past set were edited in a second browser tab mid-workout (plan Risks). Progress keeps its data if midnight passes while it stays open (decision 5). Carry-forward rows share one `modifiedAt` (plan Risks, nothing compares them). Recommendation: no action. Safe default: yes.
