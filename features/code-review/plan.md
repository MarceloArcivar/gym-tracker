# Plan — code-review (duplication and speed cleanup, then bugs B1–B3)

Data model change: no. No Dexie version bump, no migration, nothing removed. The cleanup steps (1–13) write exactly what is written today. S3 groups carry-forward's writes into one transaction, with the same values, and each row still gets `modifiedAt` = the time of the write, as `updateSet` does today. The bug steps (14–17) only change what gets typed into a target or goal (B1: "22,5" saves 22.5) and how screens order and show data (B2, B3). No stored record changes shape.
App code files touched: 21 — util.js, body.js, seed.js, session.js, set-editor.js, quick-timer.js, ui.js, exercise-history.js, home.js, progress-screen.js, backup.js, export.js, progress.js, past-workouts.js, plan-import-screen.js, db.js, exercises.js, workouts.js, programs.js, library-check.js, settings.js (each step touches at most 3)
Other files touched: docs/architecture.md, docs/data-model.md, docs/requirements.md, docs/user-flows.md, docs/design-spec.md (Library check section only if B3 wording is described there), CLAUDE.md, docs/backlog.md. No sw.js change (no new file).
Mid-build check: after Step 11. That step changes how the engine's judging code (`judgeProgression`) gets its data on the Progress tab. If the feed is wrong, Progress shows the wrong groups, and a code read can't fully prove it isn't.
Screen changes: yes. Steps 1–13 change nothing on screen. B1 (comma numbers save correctly), B2 (same-day order) and B3 (Library check wording, one section gone) change what the owner sees.

## What and why (plain language, 3–6 lines)
The app was built one feature at a time, so some small pieces (date text, the "m:ss" clock, reading a typed number, the little trend chart and others) exist in several copies. Some screens also re-read the whole database many times where once is enough. Today, Log set, Progress and Exercise History will get slower as your history grows. This round makes one shared copy of each piece and reads the data once per screen, with nothing on screen changing. Then, as separate steps, it fixes three small bugs: a comma typed in the day editor saves as 0, two workouts on the same date are ordered differently on different screens, and Library check shows your old personal conversion list on a friend's phone.

## Files to change
- `util.js`: new shared helpers and constants. `dateString` becomes the only date formatter (`todayString` calls it). New `parseNumber`, `formatClock`, `workoutTotals`, `QUALITIES`, `DIAL_CIRCUMFERENCE`, `DEFAULT_REST_MS`. `rungPos` is exported. `restText` uses `formatClock`. The `findPrs` comment loses its "keep in step" note.
- `body.js`: uses `dateString`, `parseNumber` and the shared sparkline.
- `seed.js`: `getSample` removed (X1).
- `session.js`: uses the shared helpers (S2, S3, D2–D4, D7, D8). Starting a workout reads past sets in one grouped query. Log set reads less, "Last time" is kept per exercise while the workout is open, and carry-forward writes in one go. B1b: the Correct set steppers accept a comma. B2: the summary's "previous session of this day" follows the shared newest-first rule.
- `set-editor.js`: uses `parseNumber` and `QUALITIES`.
- `quick-timer.js`: uses `formatClock` and `DIAL_CIRCUMFERENCE`.
- `ui.js`: new shared `sparklineSvg`, a shared "Past workouts" link card and a shared file-download helper. `MODE_ICON` labels come from `modeLabel`.
- `exercise-history.js`: shared sparkline (D6). PR and Level-up tags come from `findPrs` (D5). Opening or closing a session row redraws from memory (S5).
- `home.js`: reads sessions and sets once and works in memory (S1). Uses the shared Past workouts card.
- `progress-screen.js`: shared Past workouts card. Feeds `judgeProgression` from the data it already loaded and keeps that data while switching periods (S4). The "3 or more" text follows `MIN_SETS` (D8).
- `backup.js`, `export.js`: use the shared download helper.
- `progress.js`: exports `MIN_SETS`. `getLastWorkout` uses `workoutTotals`. New pure functions that work on data already loaded (S1, S4). B2: one shared "newest first" order for sessions.
- `past-workouts.js`: its texts follow `MIN_SETS` (D8). Its sort uses the shared newest-first order (B2).
- `plan-import-screen.js`: the weight field uses `parseNumber` (D2). B1b: the goal field accepts a comma.
- `db.js`: `getInProgressSession` uses one grouped query, plus pure in-memory versions for Today (S1). `getLastSessionForWorkout` is replaced by a pure version. New `updateSets` helper for writing several sets in one transaction (S3).
- `exercises.js`, `workouts.js`: search filters the library already in memory (S6). The workouts.js rest placeholder follows `DEFAULT_REST_MS` (D8). B1: the workouts.js number fields use `parseNumber`.
- `programs.js`: B1, the new program's weekly goal uses `parseNumber`.
- `library-check.js`, `settings.js`: B3.

## Steps

### Step 1 — One date formatter, the number parser, dead code (D1, D2 part 1, X1)
- Files: `util.js`, `body.js`, `seed.js`
- What to do:
  - `util.js`: `todayString()` becomes `dateString(new Date())` (same output).
  - `util.js`: add `parseNumber(value)`, which trims, swaps the first `,` for `.` (as every copy does today with `.replace(',', '.')`), returns `null` when blank and `null` when not a finite number, and otherwise returns the number.
  - `body.js`: `dateStringDaysAgo` builds the date with `dateString` (keep the function or inline it). The Save handler's `readNum` becomes `parseNumber(document.getElementById(id).value)` (blank → null, as today).
  - `seed.js`: delete `export function getSample(key)`. It is never imported (`onboarding.js` imports only `getSampleList` and `loadSampleProgram`).
- How the owner tests it: on the empty local copy, the welcome screen shows. Load a sample program: it loads as before. Body tab: log today with Bodyweight "80,5". The history row and the trend show 80.5 kg. Tap the 1M / 3M / 6M / 1Y chips: the same entries show as before.

### Step 2 — Shared number parser, hold qualities and rung position in the workout screen and edit page (D2 part 2, D7 part 1)
- Files: `util.js`, `session.js`, `set-editor.js`
- What to do:
  - `util.js`: export `const QUALITIES = ['Clean', 'Wobbly', 'Wall touch']`, and export the existing `rungPos`.
  - `session.js`: remove the local `QUALITIES` and `function rungIndex(exercise, rung)`, and use `QUALITIES` / `rungPos` from util (same formula).
  - `session.js` `readNumber`: use `parseNumber`, keeping today's results exactly. Today `Number('')` is 0, so a blank field gives **0** and something unreadable gives the fallback. So: a number → that number; blank → 0; unreadable → `fallback`.
  - `session.js` Correct set sheet's `es-save` handler: use `parseNumber`. Blank still writes 0 for that field (today `Number('')` = 0 passes `Number.isFinite`), and unreadable still leaves the field out. Don't touch its −/+ handler here (see Question 6).
  - `set-editor.js`: `num` becomes `parseNumber(...) ?? 0` (today blank and unreadable both give 0). Remove the local `QUALITIES` and import it.
- How the owner tests it: start a workout. On a weighted set type "22,5" and tap Log set: the row shows 22.5 kg. On a skill-hold, the rest screen shows the three quality chips. Tap a logged row → Correct set → type "25,5" → Save: it shows 25.5. Exercises → an exercise → a past session → Edit on a set: the Quality list (holds) and Save with "30,5" work as before.

### Step 3 — One "m:ss" clock, dial size, default rest and workout totals (D3, D7 part 2, D8 part 1, D4 part 1)
- Files: `util.js`, `session.js`, `quick-timer.js`
- What to do:
  - `util.js`: add `formatClock(sec)`, the same formula as session.js's `formatClock`. `restText` returns `` `rest ${formatClock(r)}` `` for r > 0 (same text).
  - `util.js`: add `export const DIAL_CIRCUMFERENCE = 414` and `export const DEFAULT_REST_MS = 120000`, both moved out of session.js.
  - `util.js`: move `workoutTotals(sets, exerciseById)` here from session.js, unchanged.
  - `session.js`: remove its own `formatClock`, `DIAL_CIRCUMFERENCE`, `DEFAULT_REST_MS` and `workoutTotals`, and import them.
  - `quick-timer.js`: remove its `DIAL_CIRCUMFERENCE`. The two places that build `${mm}:${ss}` in `renderResting` and its `updateDisplay` use `formatClock` (they keep their own `Math.round` for the remaining seconds).
- How the owner tests it: in a workout, log a set. The rest bar shows "Rest 2:00" and counts down, and −15 / +15 still work. On a hold, the dial fills as before. Finish the workout: the summary's kg total, bodyweight reps and seconds held match what was logged. Quick timer (Today, round timer button): run one hold and one rest, and the rest shows m:ss. Day editor: an item with its own rest still shows "rest 1:30" etc.

### Step 4 — One sparkline, mode names in one place (D6, D7 part 3)
- Files: `ui.js`, `body.js`, `exercise-history.js`
- What to do:
  - `ui.js`: add `sparklineSvg(values, { width, height, pad, endDot })`. It returns `''` for fewer than 2 values, and otherwise draws the same `<svg class="spark" viewBox=... preserveAspectRatio="none" aria-hidden="true">` with the polyline and, only when `endDot`, the `<circle class="spark-end" ... r="4"/>`. Same maths and `toFixed(1)` as both copies.
  - `body.js` calls it with width 280, height 44, pad 4, no dot. `exercise-history.js` calls it with width 300, height 48, pad 5, with the dot. Remove both local `sparklineSvg` functions.
  - `ui.js` `MODE_ICON`: drop the `label` strings. `modeIconHtml` uses `modeLabel(...)` from util for the `title`, keeping today's fallback: an unknown mode shows the Weighted icon **and** the title "Weighted", so pass `MODES.WEIGHTED` to `modeLabel` when the mode isn't in `MODE_ICON`.
- How the owner tests it: Body tab: with 2+ weights in range, the trend line looks as before (no dot). Exercise History of an exercise with 2+ sessions: the trend line has the dot at the end. Long-press or hover a mode icon (computer): the title reads as before.

### Step 5 — Shared "Past workouts" link card (D7 part 4)
- Files: `ui.js`, `home.js`, `progress-screen.js`
- What to do: add `pastWorkoutsCardHtml(id)` to `ui.js`, the markup both files have today ("Past workouts" / "See and fix any workout", chevron), with the button id passed in. `home.js` `pastWorkoutsCardHtml()` and `progress-screen.js` `pastWorkoutsLinkHtml()` use it with their current ids (`h-past-workouts`, `pg-past-workouts`), so their wiring is unchanged.
- How the owner tests it: Today and Progress each show the Past workouts card as before, and tapping it opens Past workouts with the right back label ("Today" / "Progress").

### Step 6 — Shared file download (D7 part 5)
- Files: `ui.js`, `backup.js`, `export.js`
- What to do: add `downloadFile(filename, blob)` to `ui.js`: object URL, temporary `<a download>`, click, remove, then release the URL. `downloadFullBackup` (backup.js) and `downloadCsv` (export.js) use it. Release timing: see Question 9 (recommended: the backup's 10-second delay for both).
- How the owner tests it: Settings → Download a full backup → a `gym-tracker-backup-<date>.json` file downloads. Settings → Export data (CSV) → two `.csv` files download. Open one of each: the content is as before.

### Step 7 — Counting rule text follows MIN_SETS, last-workout volume via the shared totals, plan-import weight (D8 part 2, D4 part 2, D2 part 3)
- Files: `progress.js`, `past-workouts.js`, `plan-import-screen.js`
- What to do:
  - `progress.js`: `export const MIN_SETS`. In `getLastWorkout`, the volume becomes `workoutTotals(sets, byId).kg` (same total: today's sum of `(weight || 0) × (reps || 0)` over weighted sets equals the totals' kg, which skips 0 kg sets that add 0 anyway; see Risks for negative weights).
  - `past-workouts.js`: the texts that say "3" ("Doesn't count · under 3 sets", "3 or more sets were logged", "once 3 sets are logged (or every set, if the day has fewer than 3)") build the number from `MIN_SETS`. Same words on screen.
  - `plan-import-screen.js`: the `[data-set-weight]` handler reads the kg with `parseNumber`. Blank or unreadable is refused with the same notice, as today (`!Number.isFinite(kg) || kg <= 0`, with null also refused).
- How the owner tests it: Today's Last workout card shows the same sets / exercises / kg as before. Past workouts: a workout with 1–2 logged sets shows the "Doesn't count" pill and its note, same words. Program → Import from text: paste a plan with an exercise like "Lateral Raise 3x12 light" and fill its weight with "7,5". It's accepted as 7.5 kg.

### Step 8 — Speed: Today reads once (S1)
- Files: `db.js`, `progress.js`, `home.js`
- What to do:
  - `db.js`: add a pure `findOpenSession(workouts, sessions, setsBySession)` that walks `sessions` **in the order given**, keeps those whose `workoutId` is one of `workouts`, and returns `{ session, workout }` for the first where `isSessionOpen(session, sets)` (the same 12 h rule via `lastActivityAt`), else `null`. `getInProgressSession(programId)` keeps its name, signature and result (programs.js `switchTo` uses it). It does `db.sessions.toArray()` as today, filters to the program, reads their sets with **one** `db.sets.where('sessionId').anyOf(ids)`, groups them and calls `findOpenSession` with the sessions in the same `toArray()` order. Because the order is the same, the same session is returned even when two are open.
  - `db.js`: replace `getLastSessionForWorkout(workoutId)` with a pure `lastSessionForWorkout(workoutId, sessions, setsBySession)`. It takes that workout's sessions in `toArray()` order (primary-key order, the same relative order today's `where('workoutId')` index read gives), sorts them **stably** by date only, newest first, exactly as today's comparator, and returns the first with at least one `done` set. Today only uses `.date`, so a same-date tie can't change what's shown. Remove the async version (home.js is its only caller).
  - `progress.js`: split `loggedSessions()` into a pure `loggedSessionsFrom(sessions, sets)` with today's rule and order. Sessions come in the order their first done set appears in `sets`, orphan sets are ignored like `bulkGet(...).filter(Boolean)`, and the `countsAsWorkout` filter applies. `getWeekProgress(logged, goal)` and `getLastWorkout(logged)` take that list instead of scanning again. `getLastWorkout` keeps its two small reads for the one workout and its exercises. Keep `countTrainedDays(fromDate)` working for Progress as it is (it may call the async read + the pure function) until Step 11.
  - `home.js` `renderTodayScreen`: after the program and days are known, read `db.sessions.toArray()` and `db.sets.toArray()` once, side by side, group sets by session once, and use `findOpenSession`, `loggedSessionsFrom`, `getWeekProgress`, `getLastWorkout` and `lastSessionForWorkout` with that data. No query per session or per day. The hero choice, "Or pick another day" sort, "Last done" text and Resume all stay as they are.
- How the owner tests it: Today shows exactly what the phone (old code, same data) shows: hero day and "Up next · rested longest", the week dots, "N / G days", the streak line, Last workout, each other day's "Last done …". Start a day, log one set, "Leave and resume later": Today shows "Continue where you left off" and Resume. Program tab → Other programs → Make active on the other program while that workout is open: the sheet still says the workout is open.

### Step 9 — Speed: Start workout (S2)
- Files: `session.js`
- What to do:
  - `getOrCreateSessionForWorkout`: keep "sort that day's sessions by `modifiedAt`, newest first, return the first open one". Read all their sets with one `db.sets.where('sessionId').anyOf(ids)` and group them, instead of `getSetsForSession` per session.
  - `createSessionAndSets`: read the snapshot's exercises with one `db.exercises.bulkGet` and the `getPreviousExerciseSets` results side by side (`Promise.all`, one per distinct exercise), then build the rows exactly as today (same `prefillForSlot`, same order, same fields). `createSession` and `createSets` stay as they are and run in the same order. The reads may run before or after `createSession`: the new session has no sets yet, so "previous" can't include it.
- How the owner tests it: start a day you've done before. Each set is pre-filled from last time, never below the target. Log one set, leave, Start the same day again within 12 h: it resumes that workout with the logged set ticked (no new workout in Past workouts).

### Step 10 — Speed: Log set (S3)
- Files: `session.js`, `db.js`
- What to do:
  - `db.js`: add `updateSets(ids, changes)`, which updates every listed set in **one** transaction and gives each one `modifiedAt: now()`, the same as `updateSet` with `touch: true` (one timestamp for the batch is fine). No other change.
  - `session.js` `carryForward(loggedSetId, fields, state)`: take an already-loaded state (load it only when none is given). Find the chunk, the logged set and the later unresolved sets of the same exercise exactly as today, then write them with one `updateSets` call. `completeHold`'s call `if (rung) await carryForward(setId, { rung })` keeps working.
  - `session.js` `handleLogSet`: keep the order **pre-check → write → post-check**. `getProgressionState` before the write and after the writes stay exactly where they are, so the level-up fires once, when crossing into Ready. Read the session state once before writing (for carry-forward), write the logged set, then call carryForward with that state. Read the state **once after the writes**, use it for `chunkDone` and pass it into the first `renderCurrent`. After the `wait(380)` keep a fresh read in `advanceIfChunkResolved` (taps during the pause could write), and let the last `renderCurrent` reuse that fresh read rather than reading again. Rule: a state passed into `renderCurrent` must have been read after the last write. `renderCurrent(state)` and `advanceIfChunkResolved(state)` accept an optional state and read when none is given, so every other caller (skip, unskip, note, swap, correct, finish, level-up buttons) is unchanged and still re-reads.
  - `session.js` "Last time": a module-scoped cache keyed by exercise id, emptied in `renderSessionScreen` (each opening). `lastTimeHtml` and `performSwap` read `getPreviousExerciseSets(id, ctx.sessionId)` through it. `createSessionAndSets` doesn't use it. This is safe: the result only depends on **other** sessions' logged sets (this session is excluded), and nothing can change those while the workout screen is open. It is full-screen with the tab bar hidden. Correct set and every other write on it touch only this session's sets. Exercise History and Past workouts (the only editors of past sets) can't be reached without leaving it, and leaving + coming back calls `renderSessionScreen`, which empties the cache.
- How the owner tests it: log every set of a 3-set exercise. Each row ticks with the pop, the rest bar starts, later sets pick up a changed weight (e.g. 30 → 32.5 kg carries to sets 2–3), and after the last set it slides to the next exercise. Skip a set, then tap it to undo. Swap an exercise: the swapped-in one shows its own "Last time". Tap a logged row → Correct set. On a skill-hold, run the holds: each logs itself, the quality chips work and the next hold starts after rest. Level-up: on the third clean session of the test day (see Test data), the takeover fires once when the last set crosses into Ready, and not again on the next set. Finish: the summary is as before.

### Step 11 — Speed: Progress feeds the engine from loaded data (S4, D8 part 3) — MID-BUILD CHECK
- Files: `progress-screen.js`, `progress.js`
- What to do:
  - `progress-screen.js` `loadData`: also return the full `sets` list (all sets, not only done; the engine counts every row of a session).
  - `progress-screen.js`: keep the loaded data in a module `let` next to `cachedStates`. Both are emptied in `renderProgressScreen` (every opening, including a return with `keepPeriod`), and the period chips re-draw from them without reading again.
  - `progress-screen.js` `loadStates`: replace `getProgressionState(exId, wId)` with `judgeProgression` imported from `progression-rules.js` (**not edited**). Feed it in memory with the same input `getProgressionState` builds today, per Question 4 (recommended): `exercise = exerciseById[exId]`, `workout = workoutById[wId]`, the exercise's sets (from a by-exercise map built by walking `sets` in order), the sessions those sets belong to, and the other sets of those sessions that are on `wId` (from a by-session map). Build the two maps once per opening. Keep the pair list, day order and grouping logic as they are.
  - `progress.js`: `countTrainedDays(logged, fromDate)` becomes pure (same rule: distinct dates of counting sessions from `fromDate` to today). `progress-screen.js` builds `logged` once with `loggedSessionsFrom(sessions, sets)`. Remove the async wrapper.
  - `progress-screen.js`: the "Days trained counts each day with a workout of 3 or more logged sets…" note builds the "3" from `MIN_SETS`. Update the file's header comment (states now come from `judgeProgression` fed with loaded data).
- How the owner tests it (mid-build check): with the same data on both (see Test data), compare the local Progress tab with the phone's (old code). For This week and Last 4 weeks: days trained / goal, sets logged, PRs, level-ups, every exercise's group and reason line, and the muscle bars must be identical. Switch periods a few times: instant, same figures. Tap an exercise → its history → back "Progress": the period is kept. Open `engine-test.html`, reload twice, Run all scenarios: "17 / 17 passed".

### Step 12 — Speed and PR tags: Exercise History (S5, D5)
- Files: `exercise-history.js`, `util.js`
- What to do:
  - `loadHistory`: drop its own PR loop and mark `g.isPR` / `g.isLevelUp` from `findPrs({ [exerciseId]: exercise }, <the same sessions it loaded>, <its done sets>)` (`isPR` = the session has an entry, `isLevelUp` = that entry's `levelUp`). Same sort (date, then `modifiedAt`) and same "beats the best before it" rule, so the tags are identical. Keep the overall **Best** pill's choice exactly as today: the earliest session (in that order) that reached the best set, with that session's "+kg" flag. A short reduce over the ordered groups does this. Keep the groups' oldest-first sort for the trend and list.
  - `renderList`: run the per-day `getProgressionState` calls side by side (`Promise.all`, same results, same order). Keep the loaded page (history + states) in memory for the toggle only. Tapping a `data-toggle-session` row flips `openSessionId` and redraws from that memory (no read, no engine). Everything else re-reads as today: opening the page, Back, Edit exercise, Edit on a set (`renderSetEditor`'s `onDone` re-renders from scratch), Move to (`applyProgression`, then a full re-render).
  - `util.js`: update the `findPrs` comment. Exercise History now uses it, so the "keep the two in step" note goes.
- How the owner tests it: open an exercise with several sessions. The Progression lines, Best pill, session count, PR / Level-up pills, trend and list match the phone. Open and close past sessions: instant. Edit a set (e.g. raise the reps) → Save changes → back on the page, the new value shows and the state line updates. On a Ready line, tap Move to: the target moves and the line updates.

### Step 13 — Speed: search in memory, rest placeholder (S6, D8 part 4)
- Files: `exercises.js`, `workouts.js`
- What to do:
  - `exercises.js` `renderList`: keep the library just read in a module `let`. The `ex-search` input handler redraws from it (same filter: mode chip + name contains, case-insensitive) and restores focus and cursor as today. Every other path (opening the tab, filter chips, after Add common exercises, after Save / Delete) reads again.
  - `workouts.js` `renderPicker`: the `p-search` handler filters the `all` list it already has and redraws the picker directly (not through `renderWorkoutEditor`, which re-reads the day and library), keeping focus and cursor.
  - `workouts.js`: the rest field's placeholder "Default (2:00)" is built from `DEFAULT_REST_MS` with `formatClock` (same text).
- How the owner tests it: Exercises → type "pull" letter by letter: the list narrows on each letter, the cursor stays put, and tapping a result opens its history. Clear the box: the full list returns. Program → a day → Add exercise → type in the search: same. The Rest field still shows "Default (2:00)" when empty.

### Step 14 — Bug B1: comma decimals in the day editor and the new program's goal
- Files: `workouts.js`, `programs.js`
- What to do:
  - `workouts.js` `t-save` handler: read `t-sets`, `t-reps`, `t-weight`, `t-duration` with `parseNumber`, keeping today's fallbacks (`|| 1`, and `|| 0` for weight). `optionalNumber` (rest and top of range) uses `parseNumber`: blank or unreadable → `null`, else `Math.round(n)` when ≥ 0. Watch out: don't let `Math.round(null)` turn an unreadable entry into 0. Whole numbers for sets / reps / seconds: per Question 5.
  - `programs.js` create-program Save: the goal uses `parseNumber(...)`, then the existing 1–7 clamp and `|| 1`. Rounding: per Question 5.
- How the owner tests it: Program → a day → tap a weighted exercise → Weight "22,5" → Save changes. The row reads "… @ 22.5 kg". Rest "90" still works, and Rest blank still means default. Top of range "10" works. Create a program with goal "4": the header says "4× a week goal".

### Step 15 — Bug B1, part 2: other comma spots found during planning (only if Question 6 = yes)
- Files: `session.js`, `plan-import-screen.js`
- What to do: the Correct set sheet's −/+ handler (`stepBtn` branch in `openEditSetSheet`) reads the input with `parseNumber(...) ?? 0` instead of `Number(input.value) || 0`. Today "22,5" then + jumps to one step from 0. The plan-import review's goal field (`pi-goal` change handler) uses `parseNumber` before its existing round + 1–7 clamp.
- How the owner tests it: in a workout, tap a logged weighted row → Correct set → type "22,5" → tap +: it shows 25 (with a 2.5 kg step). Import a plan, type "4,0" in the goal: it shows 4.

### Step 16 — Bug B2: one newest-first order for same-date workouts
- Files: `progress.js`, `past-workouts.js`, `session.js`
- What to do (assuming Question 1 = the recommendation):
  - `progress.js`: add one shared comparator for "newest first": date descending, then **last activity** descending, where last activity = `lastActivityAt(session, all of that session's sets)` (the same value as the 12 h rule).
  - `past-workouts.js`'s `rows.sort` uses it. It already sorts this way, so nothing changes there.
  - `progress.js` `getLastWorkout`: sorts by it instead of "max `modifiedAt` of the done sets". It needs every set of each session, which Today already has from Step 8 (pass the by-session map in).
  - `session.js` `previousSessionOfDay`: uses the same comparator. Its filter "`lastActivityAt(...) < session.modifiedAt`" (started before this one) uses the same all-sets value too (Question 1). Its read can use one grouped query while there (same session list).
  - Not changed: PR marking (`findPrs`, by start time, Question 3), the engine's own order, and "Last time" / pre-fill (`getPreviousExerciseSets`, Question 2).
- How the owner tests it: see Test data, "B2 case". Before this step the Today Last workout card names one workout while Past workouts lists the other first. After it, both name the same workout, and the summary's "vs last time" compares with that one.

### Step 17 — Bug B3: Library check for a friend
- Files: `library-check.js`, `settings.js`
- What to do:
  - `settings.js` `renderCheck`: remove the "In the plan but not on this device" section (heading and card).
  - `library-check.js` `checkLibrary`: stop computing and returning `missing` (Question 7; nothing else reads it).
  - `settings.js`: replace the "Maybe bodyweight too" note. It must say, to a friend: these exercises are set as weighted but every target and logged set is at 0 kg, so they may really be bodyweight moves. They aren't converted by this page, and they can change it themselves when it's right (the mode is locked once an exercise has logged sets, so the honest route may be making a new exercise; the ux-designer decides how much to say). No "tell me". Final wording from the ux-designer.
  - The conversion (`CONVERSION_PLAN`, `convertLibrary`, the Would be converted / Convert / Already correct sections) is unchanged.
- How the owner tests it: Settings → Check my library. No "In the plan but not on this device" section. Add a weighted exercise named e.g. "Test Plank Walk", put it in a day at 0 kg: it shows under "Maybe bodyweight too" with the new note. Make a weighted exercise named "Wide-Grip Pull-up" (one of the names on the conversion list; Exercises → New exercise, Weighted): "Would be converted" still offers it. Don't tap Convert unless you want to (it's reversible only via a backup).

### Final step — Docs and backlog
- `docs/architecture.md`:
  - util.js line: `dateString`/`todayString`, `parseNumber`, `formatClock`, `workoutTotals`, `QUALITIES`, `rungPos`, `DIAL_CIRCUMFERENCE`, `DEFAULT_REST_MS`. `findPrs` no longer "mirrors Exercise History": Exercise History uses it.
  - ui.js line: `sparklineSvg`, `pastWorkoutsCardHtml`, `downloadFile`.
  - progress.js line: pure `loggedSessionsFrom`, `getWeekProgress(logged, goal)`, `getLastWorkout`, `countTrainedDays(logged, from)`, `MIN_SETS` exported, the shared newest-first order.
  - db.js: `findOpenSession`, `lastSessionForWorkout`, `updateSets`.
  - "Progress period memory" paragraph: Progress loads once per opening and feeds `judgeProgression` (progression-rules.js) with the loaded data. Switching periods doesn't read again.
  - Exercise History keeps its page in memory only for opening and closing rows. The workout screen keeps "Last time" per exercise while it's open.
  - Fix "currently `gym-tracker-v13`" to v14 (Question 10).
- `docs/data-model.md`: Key constants table: `DEFAULT_REST_MS` now in `util.js`. Mention the newest-first rule for same-date sessions if a glossary or Session note fits.
- `docs/requirements.md` and `docs/user-flows.md`: B1 (day editor and goal accept "22,5"; whole numbers if Q5), B2 (same-date workouts ordered by last activity on Today, Past workouts and the summary), B3 (Library check sections and the new note). `docs/design-spec.md` only where it describes the Library check sections.
- `CLAUDE.md`: Coding standards helper list (add `dateString`, `parseNumber`, `formatClock`, `workoutTotals`, `findPrs`, and ui's `sparklineSvg`, `downloadFile`), a decision entry for this round (what was shared, Progress feeds `judgeProgression` directly, B1–B3 and the Gate 1 answers), Current focus.
- `docs/backlog.md`: remove "Full code review for duplication and speed".

## Test data needed
The local copy (http://localhost:8000) starts empty. Two options:

**Option A, recommended for the "nothing changed" comparisons (Steps 8, 11, 12):** use your real data. On the phone: Settings → Download a full backup, and get the file to the computer (AirDrop / Files). Locally: on the welcome screen, tap Restore from a backup and pick it. Then compare local (new code) with the phone (live site, old code until we push) screen by screen. **Don't log anything on the phone until the comparison is done**, or the two won't match. Restoring replaces only the local copy's data, and the phone is not touched.

**Option B, made by hand (needed anyway for B1–B3 and the level-up):**
1. Open the local copy (empty): load the sample "PPL + Skill" from the welcome screen (this also tests Step 1's X1).
2. Program → Add a day "Test", with: a weighted exercise (e.g. Bench Press) 1 set × 5 @ 20 kg; Push-up 1 set × 5 @ Standard; a skill-hold (e.g. L-sit Hold) 1 set × 10 s.
3. **Level-up:** start "Test", log every set at target (20 kg × 5; Standard × 5; the hold runs by itself), Finish. Do this 3 times in a row. On the third, the takeover fires once for each exercise that crosses into Ready. Tap "Stay at … for now" so it can be repeated.
4. **Ordinary history:** start Push A, log 3+ sets, change a weight on set 1 (to see carry-forward), Finish. Start Pull A, log 2 sets only, Finish (a "Doesn't count" workout).
5. **B2 case (two workouts on the same date, rules that disagree):** start Push B, log 3 sets, tap ⋯ → "Leave and resume later". From Today → Or pick another day → Legs, log 3 sets, Finish. Back on Today, tap Resume (Push B) → ⋯ → Finish workout (marks the leftovers skipped now). Before Step 16: Today's Last workout says "Legs", but Past workouts lists Push B first for today. After Step 16, both say Push B.
6. **B1:** Program → Test → tap Bench Press → Weight "22,5" → Save changes. Before Step 14 the row reads "@ 0 kg", after it "@ 22.5 kg". Create a program with goal "4". Make the sample active again afterwards from Other programs.
7. **B3:** Exercises → New exercise, Weighted, "Test Plank Walk", put it in "Test" at 0 kg (shows under Maybe bodyweight too). Optional: a weighted exercise named "Wide-Grip Pull-up" (shows under Would be converted).
8. **Progress:** with Option B everything is dated today, so This week and Last 4 weeks look alike. That's fine for "it works", but Option A is the real check for Step 11.

## Docs the next agents should read
- `CLAUDE.md`, `features/code-review/story.md`, `features/code-review/review.md`, this plan
- `docs/architecture.md` (file layout, rules), `docs/data-model.md` (set rows, `modifiedAt`, 12 h rule)
- `docs/progression-engine.md` §2, §3, §5, §5b (Steps 10–12 only; the engine is not changed)
- ux-designer: `docs/design-spec.md` (Library check), `docs/user-flows.md` (Settings → Check my library), for the B3 note

## Risks
- **S4 equivalence (Step 11), conclusion: identical results either way.** I checked `judgeProgression` against what `getProgressionState` passes today: all of the exercise's sets (every day), the sessions they belong to, plus the other exercises' sets of those sessions on this day.
  1. `allSets` = sets filtered by `exerciseId`, so it's the same with all sets.
  2. `sessionById` is a lookup, so extra sessions don't matter, and every session holding one of the exercise's sets is in both.
  3. `relevantSets` / `bySession` are the same.
  4. For each judged session, `sessionSets` = every set with that `sessionId`. Today that is the exercise's sets in it plus "otherSets" of that day's sessions, i.e. every set of that session, the same as with all sets. So `buildChunks(...)[mainIdx]` gets the same rows, sorted by `order`. `order` is unique 0…n-1 within a session (rows are made once at Start and never added or removed), so the input order can't change the chunk.
  5. The only order-sensitive point is the same-date tie when both sessions' latest set `modifiedAt` is also equal (practically never). It falls back to insertion order, which comes from the order of the exercise's sets. Dexie's `where('exerciseId').equals(x)` returns them in primary-key order, and `db.sets.toArray()` filtered by `exerciseId` keeps primary-key order too, so even that tie matches.

  Passing the whole world is therefore safe. The cost is the speed: `givenSets.filter` per judged session over **every** set, for every pair (tens of millions of steps after a year). That is why Question 4 recommends feeding the same subset from in-memory maps, which is trivially identical and fast. If the builder builds the by-exercise list from anything other than `sets` in its loaded order, point 5 could differ in a 1-in-a-million tie; keep the loaded order.
- **Log set (Step 10)** is the riskiest cleanup: the level-up, carry-forward and the slide to the next exercise all happen in that one tap. The pre/post engine calls stay exactly where they are. A state passed into `renderCurrent` must be read after the last write. The re-read after the 380 ms pause stays. Check by hand with the Test data step 3 and step 4 sequences.
- **Carry-forward timestamps:** later sets get one shared `modifiedAt` for the batch instead of a few ms apart. Nothing compares sets inside one session by `modifiedAt` except "latest activity" (max), so nothing visible changes.
- **"Last time" cache:** if the same app were open in a second browser tab and a past set edited there mid-workout, the workout screen would show the old "Last time" until reopened. Single user, single tab, so accepted (the line is display only; the engine still reads fresh).
- **Number parser (D2):** each caller keeps its own blank/unreadable result (stepper: blank → 0; Correct set Save: blank → 0, unreadable → field left out; edit page: both → 0; Body: both → empty; import weight: refused). A builder "simplifying" these into one fallback would change behaviour. The plan spells each out.
- **Workout totals (D4):** the summary's totals skip a negative weight, while today's Last-workout sum would include it. A negative weight can only come from typing "-5" on the edit page. After Step 7 the Last workout card ignores such a set's kg, like the summary already does. This is the only theoretical difference in the cleanup.
- **Modes in `modeIconHtml` (D7):** an unknown mode must keep the "Weighted" title (today's fallback), not show the raw mode string.
- **B2 changes what Today's Last workout and the summary compare against**, but only for two workouts on the same date (rare). The engine, PR marking and "Last time" are untouched (Questions 2–3).
- **Docs vs code:** architecture.md says `CACHE_NAME` is `gym-tracker-v13`, but sw.js is `gym-tracker-v14` (Question 10).

## Questions / blockers
1. **B2, which "newest first" rule for two workouts on the same date?** — Recommendation: date, then **last activity of the whole workout** (`lastActivityAt(session, all its sets)`: the latest of when it started and any set's last change, including sets marked skipped by Finish). It is the 12 h rule's own measure and what Past workouts already uses, so Past workouts doesn't change. **What you might see differ:** only with two workouts on one date. (a) Today's **Last workout** card may name the other workout: today it uses the latest *logged* set, so a workout you finished later (leftovers marked skipped) now counts as the later one. (b) The **workout summary's** "▲/▼ kg vs last time", "Better than last time" and the "First time logging this day" note may compare against the other same-day workout. The "started before this one" check there uses the same measure. — Safe default: yes
2. **B2, include "Last time" and the pre-filled values (`getPreviousExerciseSets`)?** — Recommendation: no, leave them. They pick between two sessions of one *exercise* on the same date using that exercise's own logged sets. Story criterion 12 names only Today, Past workouts and the summary, and changing pre-fill touches how a new workout starts. — Safe default: yes
3. **B2, PR marking keeps "by when the workout started", and the engine keeps its own order (off limits).** OK? — Recommendation: yes. PRs answer "which came first", and both PR places already agree (and will literally share `findPrs` after Step 12). — Safe default: yes
4. **S4, how to feed `judgeProgression`?** — Recommendation: build in memory the same subset `getProgressionState` loads (the exercise's sets, their sessions, the other sets of those sessions on that day) from two maps made once per opening. It's identical by construction and stays fast as history grows. The alternative, handing it every set and session, gives the same answers (see Risks) but makes it scan everything for every exercise × day. — Safe default: yes
5. **B1, whole numbers?** Today even "2.5" (with a dot) is accepted as 2.5 sets. A workout then creates 3 set rows while its plan counts 2, which shifts sets between exercises. — Recommendation: in the day editor, round sets, reps, top of range and seconds to whole numbers (at least 1, as today's fallback), and round the weekly goal to a whole number from 1 to 7 (as plan import already does). Weight keeps decimals. — Safe default: yes
6. **Two more comma spots found during planning, include them in B1 (Step 15)?** (a) Correct set sheet in a workout: type "22,5" then tap + and it jumps to 2.5, because the −/+ buttons don't read commas (Save does). (b) Plan import review's weekly goal: "4,0" is ignored. — Recommendation: yes, fix both in Step 15 (tiny, same bug type). — Safe default: yes
7. **B3, drop `missing` from `checkLibrary` or just hide it?** — Recommendation: drop it. Nothing else reads it, and keeping an unused result is dead code, which this round removes. — Safe default: yes
8. **B3, "Already correct" section:** on a friend's phone it lists starter exercises that happen to be on your old conversion list (Push-up, Hanging Leg Raise) as "Already Bodyweight ladder". — Recommendation: keep it. These are the friend's own exercises and the line is true. The ux-designer may suggest a clearer heading. — Safe default: yes
9. **Download helper, when to release the file link?** The backup releases it after 10 s, while CSV releases it immediately (which some browsers can cut short). — Recommendation: the 10 s delay for both. The files are identical, it's just safer. — Safe default: yes
10. **Docs vs code: `CACHE_NAME`.** architecture.md says `gym-tracker-v13`, sw.js and the CLAUDE.md log say `gym-tracker-v14`. — Recommendation: correct architecture.md to v14 in the final step (sw.js is the running code). — Safe default: yes
