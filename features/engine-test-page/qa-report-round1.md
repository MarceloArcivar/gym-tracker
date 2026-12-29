# QA report — engine-test-page — round 1

Overall: PASS

## Test data (do this first)
- The dev page needs **no** test data. It brings its own made-up workouts, kept in memory.
- For the "real data is untouched" check you need something real on the local copy (http://localhost:8000). If the test data "MB" from the mid-build check is still there, use it. If the local copy is empty, create it as in `plan.md` → "Test data needed" (import the Push / Pull plan, log P1–P3 and Q1, leave Q2 open). The shortest version that is still useful: import the plan, then log one Push workout (Bench press 3 × 40 kg × 5, Overhead press 2 × 20 kg × 5) and finish it.
- Before opening the dev page, write down: Today's "Last workout" line, the Progress tab's groups, Exercises → Bench press's progression lines (Push and Pull), and how many workouts Past workouts lists.

## Acceptance criteria

### 1. "Opening the dev page (e.g. http://localhost:8000/engine-test.html) and tapping one button runs **every** scenario in `progression-engine.md` §7 (currently 1–17) against the **real** engine code, and shows one row per scenario: its number and name, the expected result, the actual result, and PASS or FAIL."
- Code check: PASS
  - One button: `engine-test.html:24` (`#run`, "Run all scenarios"), wired at `engine-test.js:113`. `run()` (`engine-test.js:97-111`) loops over every entry of `SCENARIOS`.
  - The real engine: `engine-test.js:3` imports `judgeProgression` from `progression-rules.js`, the same function `getProgressionState` calls in the app (`progression.js:21`).
  - One row per scenario with number, name, expected (one line per part), actual (one line per part) and PASS/FAIL: `engine-test.js:77-83`. A part that throws is shown as "Error: …" and counted as failed, and the run carries on (`engine-test.js:52-55`, `70-75`).
  - All 17 §7 scenarios are in `engine-test-scenarios.js:149-488` (n = 1…17). I traced each one through `judgeProgression` and checked that its data matches §7 and that it checks what §7 says, not something weaker:
    - 1: three 60×8,8,8 at plan 3×8 @ 60 → Ready, level 60, suggests 62.5 (+increment).
    - 2: (a) S3's second hold not logged → session not resolved, ignored → Holding 2; (b) logged → Ready, suggests Full, celebration fires (previous part not Ready); (c) a fourth clean session → still Ready, no celebration. That is "fires once".
    - 3: two clean → Holding, 2 of 3 at 60.
    - 4: five sessions 60×8,8,6 → never on target, totals equal (so not Regression), 5 ≥ `PLATEAU_SESSIONS` → Plateau.
    - 5: 60×8,7,6 after two clean → lower total and missed → Regression.
    - 6: clean, (skip), clean, clean. The skipped set keeps its values (60×8) and is `skipped: true`, so only the skip rule can drop it. Ready. If the skip counted as a miss it would be Holding 2; if it reset the streak, Holding 2.
    - 7: Pull A sessions 1, 3, 5 and Pull B sessions 2, 4 → Ready on Pull A, Holding 2 of 3 on Pull B. Mixed days would make both Ready.
    - 8: S3 built the way `performSwap` does (`session.js:1165-1187`: same rows, `exerciseId` changed): Bench 60×5 then Dips 20×8, 20×8. Bench: main block has 1 of 3 rows → `countOk` false → S3 ignored → Ready 62.5. Dips: not planned, so own sets, level 20 from its own session, target reps 8 → Holding 1 of 3 at 20. Both sides of §7 ("counts toward B's streak; A's session ignored") are checked.
    - 9: (a) Ready 62.5; (b) plan at 62.5 (the result of accepting) → all 60 kg sessions fall below → Holding 0 at 62.5, no celebration; (c) two at 62.5 → Holding 2 (the 60 kg sessions close the window); (d) third half done → still 2; (e) logged → Ready, suggests 65, celebration fires; (f) one more → Ready, no celebration. That is "doesn't fire again until 3 fresh clean sessions at the new level".
    - 10: (a) S2 at 8,8,6 → Holding 1; (b) the same world with S2 fixed, same set times → Ready 62.5. The engine stores nothing, so a re-run is the "next view".
    - 11: (a) is §7's exact data → Ready. On its own (a) does not exercise the "not a dip" rule, because the last two totals are equal. Part (b) (9,8,8 then 8,8,8) does: the total drops but the latest session hit target → Holding 2, not Regression. Without the `!hits[0]` guard, (b) would turn into Regression and fail. Covered.
    - 12: plan 3 × 8–10 @ 20 (`repsMax: 10`, so `targetRepsFor` gives 10). (a) Ready 22.5; (b) 10,9,10 straight after 10,10,10 → Regression; (c) 10,9,10 as the first session → Holding 0. All three §7 claims.
    - 13: Planche lean check 1 × 10s, Bench 1×8, Planche lean 2 × 20s. `mainItemIndex` picks the 2-set block. Check hold 5s / skipped / 12s, main holds all ≥ 20s → Ready, suggests Deep lean. If every lean hold were judged, S1 would miss and S2 would be ignored. The Bench row in between also checks that rows are counted across exercises (`buildChunks`).
    - 14: 60, 62.5, 60 kg, all 8s → Ready at 60, suggests 62.5. The total drops (1440 < 1500) but on target, so not Regression.
    - 15: 60, 60, 50 kg × 8 after two clean → missed (one set below the level) and lower total → Regression.
    - 16: (a) Straddle, Full, Straddle, all ≥ 20s → Ready, suggests Full; (b) S3 with one Tuck hold → still in the window (one set at Straddle) but not on target → Holding 0. If Tuck counted it would be Ready.
    - 17: S1 and S2 have 57.5 kg snapshots and sets; plan now 60; two clean 60 kg sessions → Holding, 2 of 3 at 60.
  - The checked fields (`engine-test.js:28-34`) are state always, plus level / cleanStreak / suggestion target where listed. Each scenario lists the fields that tell its rule apart. The celebration check (`engine-test.js:47-51`) uses the §8 crossing rule ("previous not Ready, this Ready"), the same rule `session.js` uses before and after a set is logged.
  - Lead evidence (headless run against the real files): 17 / 17 passed.
- Owner test: open http://localhost:8000/engine-test.html and reload it twice. Tap **Run all scenarios**. You should see a table with 17 rows numbered 1 to 17, each showing the scenario's name, what it expects, what the engine actually said, and PASS on a green row. Scenarios 2, 7, 8, 9, 10, 11, 12 and 16 have several lines (a), (b), … in the Expected and Actual columns.

### 2. "A summary line at the top says how many passed out of how many (e.g. "17 / 17 passed"). With today's engine, every scenario passes."
- Code check: PASS. The summary element sits above the table (`engine-test.html:25-26`). Its text is `${passed} / ${SCENARIOS.length} passed` (`engine-test.js:106`). `passed` only counts scenarios where every part passed (`engine-test.js:62`, `100-104`). My trace of all 17 against the moved code gives the expected result every time, which matches the lead's headless run (17 / 17). Tapping again re-runs from scratch. The judge never changes its inputs (it sorts only its own filtered copies, `progression-rules.js:69`, `86`), so the shared worlds give the same result every run.
- Owner test: after the run, the bold line above the table reads **17 / 17 passed**. Tap the button again: same line, same 17 green rows.

### 3. "Running the page **never touches the app's real data**: workouts, sets, programs and exercises in the app are exactly the same before and after."
- Code check: PASS. Everything the page loads, traced to the end:
  - `engine-test.html` loads only `engine-test.js` (`engine-test.html:27`).
  - `engine-test.js` imports `progression-rules.js`, `engine-test-scenarios.js` and `util.js` (`engine-test.js:3-5`).
  - `engine-test-scenarios.js` imports only `util.js` (`engine-test-scenarios.js:4`).
  - `progression-rules.js` imports only `util.js` (`progression-rules.js:4`).
  - `util.js` has no imports at all.
  - None of these files mention `db.js`, `lib/dexie.mjs`, `progression.js`, `Dexie` or `indexedDB`. The only match is the comment at `engine-test.js:2`.
  - All data comes from plain objects built in memory (`engine-test-scenarios.js:217-242`).
  - The page cannot open the app's database, so it cannot change it.
  - The only storage involved is the service worker's file cache (see criterion 5), which holds copies of files, not workout data.
- Owner test: see the checklist at the end, step 5.

### 4. "The app itself behaves exactly as before: no screen, wording or progression result changes. If the engine code has to be reorganised so the page can feed it, its results stay identical."
- Code check: PASS.
  - **The move is word for word.** I compared old `progression.js` (the removed lines in `changes.diff:1004-1194`) with `progression-rules.js:1-178`. These are copied unchanged, comments included:
    - `READY_STREAK`, `PLATEAU_SESSIONS` and their comment
    - `rungIndex`, `sessionPerformance`, `atOrAboveLevel`, `sessionHitsTarget`, `levelOf`, `levelDisplay`, `buildSuggestion`
    - the whole body, from `currentIdx` to the final Holding return: eligibility filter, sort by date then latest `modifiedAt`, skip filter, `plannedLevel`, level, window, targets, the four states in order with the same return objects
  - **The only differences** are the planned mechanical ones:
    1. The input is unpacked as `sets: givenSets` (`progression-rules.js:65`; lead decision 1). The callback's own `let sets = ownSets` (`:61`) therefore no longer clashes with the input name. Without the rename, the main-block lookup would have used the wrong rows.
    2. `allSets = givenSets.filter((s) => s.exerciseId === exerciseId)` (`:69`) replaces the Dexie query by `exerciseId`.
    3. `await Promise.all(… async …)` became a plain `.map(…)` (`:79`, `:101`).
    4. The per-session lookup is `givenSets.filter((s) => s.sessionId === sessionId).sort((a, b) => a.order - b.order)` (`:89`) instead of the Dexie query by `sessionId` plus the same sort.
    5. A new top comment and a one-line comment on `judgeProgression` (`:1-3`, `:64`).
  - **The loader feeds the same data the old code read** (`progression.js:12-22`):
    - Exercise and workout: same `db.*.get` calls.
    - `exerciseSets`: the same `where('exerciseId')` query as the old `allSets`. In the judge, `allSets` filters `[...exerciseSets, ...otherSets]` by exerciseId. `otherSets` has none of this exercise (`progression.js:20`), so the result is exactly `exerciseSets` in Dexie's order. So `bySession` is built in the same order, and the order of sessions in a same-date, same-timestamp tie is unchanged.
    - `sessions`: the same `bulkGet`, passed in unfiltered. `sessions.filter(Boolean)` in the judge is the same line as before.
    - The old code read all sets of a session only for sessions of this day that have this exercise in their snapshot. The new loader reads every set of every session of this day that has a set of this exercise (`progression.js:18-19`, `anyOf`). Any session that reaches the per-session lookup is in `bySession`, so it has this exercise's sets and this day's `workoutId`, so it is in `dayIds`. Its rows in `givenSets` = its rows of this exercise (from `exerciseSets`) + its rows of other exercises (from `otherSets`). That is the full set of rows, with no duplicates because the two parts split by `exerciseId`. Then it is sorted by `order` as before.
    - `order` is unique and increasing within a session (`session.js:86`, `order: order++`), so the different input order before sorting cannot change the result.
  - **Callers are unchanged:**
    - `getProgressionState` keeps its name and signature, and its callers (`session.js:9`, `exercise-history.js:6`, `progress-screen.js:5`) are untouched.
    - `applyProgression` is unchanged (`progression.js:27-36`) and still has `mainItemIndex` imported (`:6`).
    - Nothing in the app imported `READY_STREAK` / `PLATEAU_SESSIONS` from `progression.js` (grep: their only uses are in `progression-rules.js`), so no import broke.
  - **Offline:** `progression-rules.js` is in `SHELL_FILES` (`sw.js:23`) and `CACHE_NAME` is `gym-tracker-v9` (`sw.js:4`), so the app still loads offline.
  - **No screen or wording file was changed** (only `util.js` had a comment changed, `util.js` above `compareSessions`).
  - **Owner's mid-build check after Step 1 passed** (`decisions.md`): takeover once, Ready / 1 of 3 / 2 of 3 / 1 of 3 as predicted, Progress agrees, Move to 42.5 kg works.
- Owner test: see the checklist, step 5 (same results as before the run). Nothing else in the app should look different from before this feature.

### 5. "The page is dev-only: not linked from the app and not added to the offline cache (`SHELL_FILES`), like `plan-import-test.html`."
- Code check: PASS.
  - Not linked: grep for `engine-test` in all `.js`/`.html`/`.json`/`.css` files finds only the dev page's own three files and a comment in `progression-rules.js:3`. Nothing in `index.html`, `router.js` or any screen links to it.
  - Not in `SHELL_FILES` (`sw.js:6-43`): `engine-test.html`, `engine-test.js` and `engine-test-scenarios.js` are absent. `progression-rules.js` is there, correctly, because the app loads it.
  - CSP / no inline script on the new page: `engine-test.html` has no `<script>` block and no `on…=""` attributes. It loads one module file (`:27`) and the button is wired with `addEventListener` (`engine-test.js:113`). Only a `<style>` block, and inline styles are allowed.
  - Note, not a failure: the fetch handler (`sw.js:61-77`) caches every successful GET from the site, not only `SHELL_FILES`. So once the app has registered the service worker, opening `engine-test.html` stores the page and its scripts in the cache at runtime, and the next visit first gets the cached copy. That matters only for "reload twice after an engine change", which `CLAUDE.md`, `BUILD-SPEC.md` §5 and `progression-engine.md` §7 all say. The page is still not pre-cached, so it does not have to work offline, and it doesn't affect the app.
- Owner test: open the app and look around Today, Settings and the Program tab. There is no link to the engine check page anywhere.

### 6. "The docs describe the page and how to use it (BUILD-SPEC "how a change is verified", CLAUDE.md "Build / test / run"), and the item is removed from the backlog."
- Code check: PASS.
  - `docs/BUILD-SPEC.md` §5 "Engine changes" describes the page (address, reload twice, "Run all scenarios", N / N, `?show-fail`, loader not covered). The §4 table row "progression rules" says to add the scenario to `engine-test-scenarios.js`.
  - `CLAUDE.md` "Build / test / run" describes both dev pages, the button wording (it matches `engine-test.html:24`), reload twice and `?show-fail`. The decisions log has the new 2026-12-29 entry.
  - `docs/backlog.md`: the "Engine test page" section is gone. "## Ready" still has other items, so no placeholder line is needed.
  - The descriptions match the code:
    - `architecture.md` file layout (loader / rules / dev files) and `gym-tracker-v9`
    - `data-model.md` constants table now names `progression-rules.js`
    - `progression-engine.md`: top note, Thresholds note, §7 dev page note, §8 heading and entry point
    - §5 swap sentence now says what `performSwap` does (`session.js:1172-1179`)
  - No doc still names `progression.js` as the place for the rules or constants (grep of `/docs`).
  - Two older log entries in `CLAUDE.md` still say "sessionPerformance in progression.js". They were left on purpose as history (lead decision 2).
- Owner test: none needed beyond reading. Optionally open `docs/backlog.md` and confirm "Engine test page" is no longer under Ready.

## Rule checks
- UX required changes all done: n/a (light path approved at Gate 1; no screen in the app changes).
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok.
  - Reuses `MODES` and `escapeHtml` from `util.js`.
  - No `alert` / `confirm`. Errors go to the console and onto the row, which is fine for a dev page.
  - No writes at all, and no set rows touched.
  - No tab imports another tab.
  - No inline script.
- New files added to SHELL_FILES and CACHE_NAME bumped: ok. `progression-rules.js` is added and `CACHE_NAME` → `gym-tracker-v9`. The dev files are deliberately left out (criterion 5).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. `changes.diff` touches exactly the 13 files the plan lists (6 app files, `sw.js`, `CLAUDE.md`, 5 docs). The untracked `features/engine-test-page/` folder is the team's hand-over folder.

## Owner checklist (manual, about 5 minutes)
1. Start the local server and open http://localhost:8000. Note the "before" values from *Test data* above.
2. Open http://localhost:8000/engine-test.html and reload it **twice**. You see a title, a short line saying it's a dev-only page that never changes the app's data, and a **Run all scenarios** button. No table yet.
3. Tap **Run all scenarios**:
   - 17 green rows, numbered 1–17, all **PASS**.
   - **17 / 17 passed** on top.
   - Tap again: same result.
4. Open http://localhost:8000/engine-test.html?show-fail and reload it twice. Tap the button:
   - The same 17 green rows, plus one extra **red** row at the bottom: "Deliberate failure (not counted) …", Expected "Holding (wrong on purpose)", Actual "Ready: 60 kg → 62.5 kg", Result **FAIL**.
   - The top line still reads **17 / 17 passed**.
5. Go back to http://localhost:8000 and reload twice. Today's "Last workout", the Progress groups, Exercises → Bench press's progression lines and the number of workouts in Past workouts are exactly the same as in step 1. No new workout, program or exercise has appeared.
6. Optional (browser developer tools → Application / Storage → IndexedDB): only `gymTracker` is listed; the page created no database.

## Questions / blockers
- **§8 return shape doesn't list `sessionsCount`.** A Ready result has carried `sessionsCount` since before this feature (`progression-rules.js:150`), but `progression-engine.md` §8 "Entry point" doesn't mention it. This was already true before this feature and is wording only (lead decision 3). Recommendation: add `sessionsCount?` to the §8 shape in a later docs-only housekeeping commit. Safe default: yes.
- **The Dexie loader and `applyProgression` aren't run by the page.** This was accepted at Gate 1, is written in BUILD-SPEC §5 and §7, and the owner's mid-build check covered it. Recommendation: if `getProgressionState`'s loader is ever edited, re-run the MB in-app check as well as the page. Safe default: yes.
- **The celebration check models the crossing rule, it doesn't run `session.js`.** Parts 2(b)/(c) and 9(b)/(e)/(f) check the engine's state change from one part to the next. They don't check the takeover screen itself. This is accepted in the plan and is the same rule `session.js` uses. Recommendation: no action. Safe default: yes.
- **Scenario 11(a) on its own doesn't stress the "not a dip" guard** (its last two totals are equal). Part 11(b) does. Recommendation: no action, the scenario as a whole fails if the rule breaks. Safe default: yes.
- **The service worker caches the dev page at runtime** (see criterion 5). It is harmless and documented ("reload twice"). Recommendation: no change. Safe default: yes.
