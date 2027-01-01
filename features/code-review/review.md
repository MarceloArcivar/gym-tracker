# Code review: duplication and speed (2026-12-31)

Read-only review of every app file by the lead, before /build-feature. This is the record of what was found; story.md holds the criteria.

## Findings

### Speed (things that slow down as history grows)
- **S1 · Today screen.** `getLastSessionForWorkout` ([db.js](db.js)) makes one database query per past session of every day. `getInProgressSession` makes one query per session in the program. `getWeekProgress` and `getLastWorkout` ([progress.js](progress.js)) each scan every set in the database, so the scan runs twice. Today opens on every app start and after every workout. **Fix:** read sessions and sets once, then work in memory. Same results.
- **S2 · Start workout.** `getOrCreateSessionForWorkout` ([session.js](session.js)) loads the sets of every past session of that day one at a time. `createSessionAndSets` reads each exercise and its full history one after another. **Fix:** one grouped query (`db.sets.where('sessionId').anyOf(ids)`), with the lookups run side by side.
- **S3 · Log set.** One tap reloads the whole workout from the database 4–5 times (`carryForward`, `loadState`, `renderCurrent` twice, `advanceIfChunkResolved`). Every redraw also re-reads the exercise's whole history for the "Last time" line (`getPreviousExerciseSets`). **Fix:** reuse what was just read within one tap, and keep "Last time" per exercise while the workout is open (it can't change during a workout). The two engine checks around the write stay, so the level-up celebration still fires exactly once. `carryForward` writes the later sets together instead of one by one.
- **S4 · Progress tab (the biggest).** `loadStates` ([progress-screen.js](progress-screen.js)) calls `getProgressionState` for every exercise × day pair, and each call makes 4–5 database reads, although `loadData` has already loaded every session and set. Switching between This week and Last 4 weeks re-reads the whole database, and `countTrainedDays` scans every set again. **Fix:** call `judgeProgression` (from `progression-rules.js`, unchanged) directly with the data already loaded. Its own comment says it gives the same answer when handed "a whole world". Keep the loaded data while switching periods.
- **S5 · Exercise History.** Opening or closing one past-session row ([exercise-history.js](exercise-history.js)) re-reads everything and re-runs the engine for each day, one after another. **Fix:** keep the loaded page data and engine states while you stay on the page. Redraw only when a row is toggled, re-read after an edit or Move-to.
- **S6 · Search boxes.** The Exercises search ([exercises.js](exercises.js)) and the day editor's picker ([workouts.js](workouts.js)) re-read the whole library on every keystroke. **Fix:** read once, filter in memory (as Swap already does).

### Duplication (the same thing written more than once)
- **D1 · Dates:** `todayString` and `dateString` in [util.js](util.js), plus `dateStringDaysAgo` in [body.js](body.js), are three copies of one date formatter. Make it one.
- **D2 · Numbers typed with a comma:** five separate parsers (`readNumber` and the Correct-set sheet in session.js, `num` in set-editor.js, `readNum` in body.js, plan-import-screen.js). Make one `parseNumber` in util.js.
- **D3 · "m:ss" clock:** `formatClock` (session.js), `restText` (util.js) and two copies in quick-timer.js. Make it one.
- **D4 · Workout totals:** `workoutTotals` (session.js summary) and the volume sum in `getLastWorkout` (progress.js) do the same kg × reps sum. Make it one helper in util.js.
- **D5 · PR marking:** Exercise History's `loadHistory` has its own copy of `findPrs` (util.js), with a "keep in step" comment. Use `findPrs`, which removes one keep-in-step pair. Same sort and tie-break, so the PR tags don't change.
- **D6 · Sparkline chart:** drawn twice (body.js, exercise-history.js). Make one helper in ui.js with size options, so each screen keeps its exact look.
- **D7 · Repeated pieces:** the "Past workouts" link card (home.js, progress-screen.js); the file-download code (backup.js, export.js); the hold qualities list `['Clean','Wobbly','Wall touch']` (session.js, set-editor.js); `rungIndex` in session.js, a copy of util's `rungPos`; mode names written in both `modeLabel` (util.js) and `MODE_ICON` (ui.js); `DIAL_CIRCUMFERENCE` twice.
- **D8 · Numbers written as text:** "3 or more logged sets" in progress-screen.js and past-workouts.js should follow `MIN_SETS`, and the "Default (2:00)" rest placeholder in workouts.js should follow `DEFAULT_REST_MS`. The words on screen stay the same.

### Dead code
- **X1:** `getSample` in [seed.js](seed.js) is never called. Remove it.
- CSS: no unused classes. `presets.js` is only a thin wrapper, but removing it means a cache change, so it stays.

### Not worth doing (recommend skipping)
- Sharing the hold dial, rest bar and steppers between the workout screen and the quick timer. Their markup differs (inputs vs. plain numbers, different ids), the comment deliberately keeps them separate, and touching the hold flow is risky for little gain.
- Past workouts reloading every table when you go list → workout → back. Rarely used, and fast enough.

### Bugs found: fixed in this round (owner's choice), as separate steps at the end
Kept in their own steps, so a change on screen can be traced to a bug fix and never to the cleanup.
- **B1 · Bug, day editor drops comma decimals:** typing "22,5" as a target weight in [workouts.js](workouts.js) (`t-weight`) saves **0 kg**, because a phone with a European keyboard types a comma. The workout screen and the edit-set page accept commas.
- **B2 · Same-day order differs between screens:** when two workouts share a date, "newest first" breaks the tie differently in `getLastWorkout`, Past workouts, the engine and the PR marking. This is rare and harmless today. Note only.
- **B3 · Library check shows your personal list to friends:** Settings → Check my library lists the old 10-exercise conversion plan (`CONVERSION_PLAN`, written for your old library) under "In the plan but not on this device". On a friend's phone that shows names they never had. The "Maybe bodyweight too" note also says "tell me if any should be", which is written to a developer.

**Recommended fixes (for Gate 1):**
- B1: the day editor's number fields (and the program's weekly goal) use the new `parseNumber`, so "22,5" saves 22.5 kg.
- B2: one shared "newest first" order for lists, by last activity (`lastActivityAt`), used by Today's Last workout, Past workouts and the summary's "last time on this day". PR marking keeps ordering by when a workout started: it answers a different question ("what came first") and is already the same in both places. The **engine's own order is not touched** (engine off limits). Gate 1 will ask whether that exception is OK.
- B3: hide the "In the plan but not on this device" section, and reword the "Maybe bodyweight too" note for a friend reading it (the ux-designer writes the wording). The conversion itself is unchanged, so it still works on your own phone.

---

