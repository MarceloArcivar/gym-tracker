# Plan — engine-test-page

Data model change: no. No schema change, no new field, no Dexie version bump, no migration, nothing in the app's database is read, written or rewritten by the new page. The page builds its test workouts and sets **in memory only** (plain JavaScript objects) and never opens IndexedDB.
App code files touched: 6 — `progression-rules.js` (new), `progression.js`, `util.js` (one comment), `engine-test.html` (new, dev page), `engine-test.js` (new, dev page), `engine-test-scenarios.js` (new, dev page). More than 3: **recommend keeping it one feature**, in 3 steps of at most 3 app files each, each step committed on its own. Splitting it into two features would leave a reorganised engine with nothing to check it against.
Other files touched: `sw.js` (Step 1 only: add `./progression-rules.js` to `SHELL_FILES`, `CACHE_NAME` `gym-tracker-v8` → `gym-tracker-v9`; the three dev-page files are **not** added), `docs/backlog.md`, `docs/BUILD-SPEC.md`, `docs/architecture.md`, `docs/progression-engine.md` (where the code lives, how to run the checks; no rule changes), `docs/data-model.md` (constants table), `CLAUDE.md` ("## Build / test / run", decisions log).
Mid-build check: after Step 1 — it reorganises the engine (`progression.js`), the most important code in the app. The owner checks, on fresh local test data, that the app shows the same progression results as the rules predict, the level-up takeover still fires once, and "Move to …" still works, before the test page is built on top of it.
Screen changes: no. Nothing in the app changes. The only new screen is the dev page `engine-test.html`, which the app never links to. **I agree with the light path** (no ux-designer): the dev page's wording is for checking, not for daily use; the builder copies the plain style of `plan-import-test.html` and the lead checks it.

## What and why (plain language, 3–6 lines)
Today the only way to check the progression engine is to log fake workouts by hand. This adds a dev page: open it, tap one button, and it runs all 17 test scenarios from `progression-engine.md` §7 through the engine and shows PASS or FAIL for each, with a "17 / 17 passed" line on top. To make that possible without ever going near your real data, the engine's "judging" part is moved, unchanged, into its own file that only does arithmetic on the workouts it is handed. The app keeps loading your real data exactly as before and hands it to that same judging code; the test page hands it made-up workouts instead.

## The choice: (B) split out a pure judging function — recommended over (A) a separate test database

| | (A) separate test database | (B) pure judging function (recommended) |
|---|---|---|
| Risk to real data (criterion 3) | `db.js` hard-codes `new Dexie('gymTracker')`, and `progression.js` imports that one `db`. ES modules are shared per file, so the page would get the **real** database unless `db.js` is changed to pick its name at run time (e.g. from the page address). The page must then **fill and wipe** tables. If that switch ever goes wrong, the wipe hits the real workouts. A guard ("refuse unless `db.name` is the test name") makes it unlikely, not impossible. And a bug in the switch could make the **app** open an empty database. | The page never imports `db.js` or Dexie and never touches IndexedDB. It is structurally impossible for it to change real data. |
| Risk of changing engine behaviour (criterion 4) | Engine untouched; but `db.js` (used by every screen) changes. | `progression.js` is reorganised. Mitigated: the judging code moves **verbatim**, a mid-build check in the app, then 17 scenarios on the page. |
| How faithfully it tests "the real engine" | Everything, including the Dexie queries. | Everything that decides a result: which sessions are eligible, ordering by date then latest set write, the skipped-set rule, swap handling, the main block (rebuilt from `buildChunks`), the comparison window, the four states. Only the ~8 lines that fetch rows from Dexie are not run by the page; the Step 1 in-app check covers them. |
| Code size | `db.js` name switch + guard; the page writes ~17 worlds into Dexie and clears them between scenarios (slow, async, leftovers if it crashes mid-run). | ~150 lines move to a new file; `getProgressionState` shrinks to a short loader. Page feeds plain objects; fast and leaves nothing behind. |

**Recommendation: B**, in a **new module** `progression-rules.js` with no `db.js` import, so the page can load the engine's judging code without even loading Dexie (see Questions 2 for the smaller "keep it inside `progression.js`" variant).

## Files to change
- `progression-rules.js` (new): the pure engine. `READY_STREAK`, `PLATEAU_SESSIONS`, all the judging helpers, and a new `judgeProgression(data, exerciseId, workoutId)` holding today's logic from `getProgressionState`. Imports only from `util.js`. No Dexie, no DOM.
- `progression.js`: `getProgressionState` becomes a loader that reads Dexie and calls `judgeProgression`. `applyProgression` unchanged.
- `util.js`: the comment above `compareSessions` ("sessionPerformance in progression.js") now points at `progression-rules.js`. No code change.
- `engine-test.html` (new): dev page shell: title, short explanation, run button, summary line, results table. No inline script; loads `engine-test.js` as a module.
- `engine-test.js` (new): the runner. Imports `judgeProgression` from `progression-rules.js` and the scenarios from `engine-test-scenarios.js`, runs each, compares, renders rows and the summary.
- `engine-test-scenarios.js` (new): the 17 scenarios as data (exercises, days, sessions, sets) plus their expected results, with small builder helpers. One place to add a scenario when §7 grows.
- `sw.js`: add `./progression-rules.js` (the app loads it), bump `CACHE_NAME`. The three `engine-test*` files are deliberately **not** added.

## Steps

### Step 1 — Move the judging logic into `progression-rules.js` (mid-build check)
- Files: `progression-rules.js` (new), `progression.js`, `util.js` (+ `sw.js`)
- What to do:
  - **Results must stay identical.** This is a move, not a rewrite: copy the code across as it is, keep every name, comment, comparison and return shape (`{ state, level, justification?, suggestion?, sessionsCount?, cleanStreak?, needed? }`) exactly as now. No "while I'm here" tidying.
  - `progression-rules.js` gets, unchanged:
    - `export const READY_STREAK = 3;` and `export const PLATEAU_SESSIONS = 5;` with their comment ("Thresholds — see progression-engine.md §2 …").
    - `rungIndex`, `sessionPerformance`, `atOrAboveLevel` (with its "Heavier weight or a harder rung …" comment), `sessionHitsTarget`, `levelOf`, `levelDisplay`, `buildSuggestion`.
    - `export function judgeProgression({ exercise, workout, sessions, sets }, exerciseId, workoutId)` (synchronous). Its body is today's `getProgressionState` body from `const currentIdx = mainItemIndex(workout?.exercises, exerciseId);` to the final `// 4. Holding — the default, silent state.` return, with only these mechanical changes:
      - `allSets` = `sets.filter((s) => s.exerciseId === exerciseId)` (keeps the input order).
      - `sessionById` is built from the given `sessions` (`sessions.filter(Boolean)` as now).
      - Inside the per-session block, the line that reads "`(await db.sets.where('sessionId').equals(sessionId).toArray()).sort((a, b) => a.order - b.order)`" becomes `sets.filter((s) => s.sessionId === sessionId).sort((a, b) => a.order - b.order)`; the `await Promise.all(… async …)` around it becomes a plain `.map(…)`.
      - Everything else (the eligibility filter "Only fully-resolved sessions …", the sort "Most recent first" by `date` then max set `modifiedAt`, the skipped-set filter, `plannedLevel`, the level, the comparison window, target reps/duration, the four states in order) stays word for word.
    - **The result must not depend on extra data:** the function must give the same answer whether it is handed only this exercise's sessions and sets (as the app does) or every session and set of a test "world" (as the page does). The filters above already guarantee that; say so in a one-line comment on `judgeProgression`.
    - Imports: `MODES`, `buildChunks`, `mainItemIndex`, `targetRepsFor` from `./util.js`. Nothing else.
    - Top comment: pure judging per `docs/progression-engine.md`; no database, so the dev page `engine-test.html` can feed it; `progression.js` loads the data.
  - `progression.js`:
    - Imports: `db`, `updateWorkout` from `./db.js`; `mainItemIndex` from `./util.js` (still used by `applyProgression`); `judgeProgression` from `./progression-rules.js`. Drop `MODES`, `buildChunks`, `targetRepsFor` if nothing else uses them.
    - `getProgressionState(exerciseId, workoutId)` keeps its name, signature and comment, and becomes the loader:
      1. `exercise = await db.exercises.get(exerciseId)`, `workout = await db.workouts.get(workoutId)` (as now).
      2. `exerciseSets` = `db.sets.where('exerciseId').equals(exerciseId).toArray()` (as now).
      3. `sessions` = `bulkGet` of the distinct `sessionId`s of those sets (as now).
      4. For the sessions whose `workoutId === workoutId`, load **all** their sets (`db.sets.where('sessionId').anyOf(ids)`, skipped when there are none). Today's code loads a session's full sets only when the exercise is in its snapshot; loading them always is a harmless superset, because `judgeProgression` only uses them in that case.
      5. `return judgeProgression({ exercise, workout, sessions, sets: [...exerciseSets, ...<those day sets whose exerciseId is not this exercise>] }, exerciseId, workoutId)`. Putting `exerciseSets` first, in Dexie's order, keeps the session order identical even in a same-date, same-timestamp tie.
    - `applyProgression` unchanged.
    - Header comment: the engine's rules live in `progression-rules.js`; this file loads from Dexie and applies a level-up.
  - `util.js`: in the comment above `export function compareSessions`, "sessionPerformance in progression.js" → "sessionPerformance in progression-rules.js". Nothing else.
  - `sw.js`: add `'./progression-rules.js'` to `SHELL_FILES` next to `'./progression.js'`; `CACHE_NAME` → `'gym-tracker-v9'`.
  - For the lead: review this diff with `git diff --color-moved` so the moved blocks show as moved and only the mechanical changes above stand out.
- How the owner tests it (mid-build check; create test data "MB" below **after** this step is built, so the level-up fires on the new code):
  1. Reload the app twice. No error notice; Today, Progress and Exercises open normally.
  2. While logging MB session P3: when you log Bench press set 3, the level-up takeover appears **once**, offering to bump to 42.5 kg. Tap the "stay at 40 kg" choice. Log nothing else that would show it again.
  3. Exercises → **Bench press**: Push shows **Ready** with a "Move to 42.5 kg" button; Pull shows **Holding, 1 of 3** (the open Pull session Q2 is ignored).
  4. Exercises → **Overhead press**: Push shows **Holding, 2 of 3** (session P2, where it was swapped out after one set, is ignored, not counted and not a reset).
  5. Exercises → **Barbell row**: Push shows **Holding, 1 of 3** (it counts where it was swapped in); Pull shows **Holding, 1 of 3**.
  6. The Progress tab groups agree with 3–5 (Bench press among the ready ones).
  7. Exercises → Bench press → **Move to 42.5 kg**: Push now shows **Holding, 0 of 3** at 42.5 kg. Program → Push: Bench press reads 3 × 5 @ 42.5 kg.

### Step 2 — The dev page, the runner, and scenarios 1–8
- Files: `engine-test.html` (new), `engine-test.js` (new), `engine-test-scenarios.js` (new)
- What to do:
  - `engine-test.html`: same look as `plan-import-test.html` (copy its small `<style>` block and add PASS green / FAIL red row colours). A title, one line saying it is a dev-only page that runs the `progression-engine.md` §7 scenarios through the real judging code with made-up data and never touches the app's data, one run button, a summary element, an output element. **No inline script**: `<script type="module" src="./engine-test.js"></script>`. No link to it from the app. Wording: plain, written by the builder; meaning as described here.
  - `engine-test-scenarios.js`: `export const SCENARIOS = [...]`, one entry per §7 scenario: `{ n, name, parts: [...] }`. Each part: `{ label?, world, exerciseId, workoutId, expect, celebrate? }`.
    - `world` = `{ exercises, workouts, sessions, sets }` as plain objects shaped like the real records (`data-model.md`): exercise `{ id, name, mode, increment | rungs }`; workout `{ id, name, exercises: [WorkoutItem] }`; session `{ id, workoutId, date, targetsSnapshot }`; set `{ id, sessionId, exerciseId, order, weight, reps, rung, duration, done, skipped, modifiedAt }`.
    - Small helpers in the same file (not exported to the app) so the data reads like §7: e.g. `session(id, day, date, snapshotItems, setSpecs)` that numbers `order` 0…n-1 in the given order and sets `modifiedAt` = that date at 10:00 + one minute per set. A set spec is done unless marked skipped or not yet logged. A skipped set keeps its values (like the app). The snapshot is a copy of the day's items **as they were at that session**.
    - `expect` lists only what must match: `state` always; plus `level`, `cleanStreak` (Holding), `suggestionTo` (Ready). Also a short readable "expected" text for the table, e.g. "Ready, suggests 62.5 kg".
    - `celebrate: true | false` on a part means: comparing this part with the part before it, the session screen's takeover would (true) or would not (false) fire, i.e. previous state not Ready and this one Ready. This mirrors how `session.js` asks for the state just before and just after a set is logged.
    - Scenarios 1–8 per the table in "Scenario data" below.
  - `engine-test.js`:
    - Imports `judgeProgression` from `./progression-rules.js`, `SCENARIOS` from `./engine-test-scenarios.js`, `escapeHtml` from `./util.js`. **Must not import `db.js`, `lib/dexie.mjs`, `progression.js`, or use `indexedDB`.**
    - On the button tap, for each scenario, for each part: find the exercise and workout in its `world`, call `judgeProgression({ exercise, workout, sessions: world.sessions, sets: world.sets }, exerciseId, workoutId)`, compare the listed `expect` fields (and `celebrate`, if given) with the result. A part that throws counts as failed and shows the error message; the run carries on with the next scenario.
    - A scenario passes only if every part passes. One row per scenario: number, name, expected (one line per part), actual (one line per part, written from the result, e.g. "Holding, 2 of 3 at 60 kg", "Ready: 60 kg → 62.5 kg", "Plateau at 60 kg", "Regression at 60 kg", plus "celebration fires" / "no celebration" where checked), PASS or FAIL.
    - Summary line at the top: "<passed> / <total> passed", total = number of scenarios in `SCENARIOS`. Tapping the button again re-runs from scratch (same results; nothing is kept between runs).
- How the owner tests it:
  1. With the local server running, open http://localhost:8000/engine-test.html and reload it twice (the offline cache serves the previous copy first).
  2. Tap the run button. Expect 8 rows (scenarios 1–8), all PASS, and the summary "8 / 8 passed".
  3. Tap it again: same result.
  4. Open the app (http://localhost:8000): everything from the Step 1 check looks exactly the same (see "Checking real data is untouched" below).

### Step 3 — Scenarios 9–17 and the "show me a failure" row
- Files: `engine-test-scenarios.js`, `engine-test.js`
- What to do:
  - `engine-test-scenarios.js`: add scenarios 9–17 per the table below.
  - `engine-test.js` (if Questions 4 = yes): when the page address ends in `?show-fail`, add one extra row after the 17, clearly labelled as a deliberate failure (scenario 1's data with a wrong expectation of Holding). It must show FAIL. It is **not** counted in the summary, which still reads "17 / 17 passed". Without `?show-fail` the row isn't there.
- How the owner tests it:
  1. Reload http://localhost:8000/engine-test.html twice, tap the run button. Expect 17 rows, all PASS, and "17 / 17 passed".
  2. Open http://localhost:8000/engine-test.html?show-fail (reload twice), tap the button. Expect the 17 PASS rows plus one extra row marked as a deliberate failure, showing **FAIL** in red, and the summary still "17 / 17 passed". This proves the page can show a failure, without anyone changing the engine.
  3. Check the real data is untouched (below).

### Final step — Docs and backlog
Done in the same commit as Step 3, or as its own docs commit right after. Places by heading or quoted text.
- `docs/backlog.md`: delete the whole "### Engine test page (recommended before the next engine change)" section under "## Ready" (if "## Ready" is then empty, leave a one-line "Nothing ready right now." as the file does elsewhere for empty sections).
- `docs/BUILD-SPEC.md`:
  - "## 5. How to verify a change" → "**Engine changes:**": open `engine-test.html` (dev check page), reload twice, tap run, every scenario must PASS; a new §7 scenario is added to `engine-test-scenarios.js` in the same commit.
  - "## 4. How a change is made now" table, row "progression rules": also add the scenario to `engine-test-scenarios.js`.
- `CLAUDE.md`:
  - "## Build / test / run": replace "The one dev check page is `plan-import-test.html` …" with the two dev check pages (`plan-import-test.html` for the parser, `engine-test.html` for the engine), and "Engine changes are checked against the scenarios in `progression-engine.md` §7" → by running `engine-test.html` (all must pass); reload twice because of the offline cache.
  - Decisions log: a dated entry: engine test page built; option B (judging moved verbatim into `progression-rules.js`, `getProgressionState` in `progression.js` is now a loader, results identical); the page never imports `db.js`/Dexie, works on in-memory data; dev files not in `SHELL_FILES`; `CACHE_NAME` → `gym-tracker-v9`; `compareSessions` now mirrors `sessionPerformance` in `progression-rules.js`; plus the Gate 1 answers.
- `docs/architecture.md` "### File layout":
  - "— core —": `progression.js` line → loads an exercise's sessions and sets from Dexie and calls the rules + `applyProgression()`; new `progression-rules.js` line → the engine's rules (pure: `judgeProgression`, `READY_STREAK`, `PLATEAU_SESSIONS`; no DB, no DOM); `util.js` line "sessionPerformance in progression.js" → `progression-rules.js`.
  - "— dev / reference (not loaded by the app) —": `engine-test.html` + `engine-test.js` + `engine-test-scenarios.js` (dev check page: runs the §7 scenarios through `progression-rules.js` with in-memory data).
  - "## Rules every change must follow" → "**Offline cache:**": "currently `gym-tracker-v8`" → `gym-tracker-v9`.
- `docs/progression-engine.md` (no rule changes):
  - The top note "`progression.js` implements it **exactly** …" → the rules are in `progression-rules.js` (loaded and applied by `progression.js`).
  - "**Thresholds (decided 2026-12-21):**" note: "They are named constants in `progression.js`" → `progression-rules.js`.
  - "## 7. Test scenarios": one line that `engine-test.html` runs every scenario below (data in `engine-test-scenarios.js`), and a new scenario must be added there too.
  - "## 8. How the code applies these rules (`progression.js`)" heading and "**Entry point:**" bullet: `getProgressionState` (in `progression.js`) loads the data and hands it to `judgeProgression` (in `progression-rules.js`), which decides; same return shape.
  - If Questions 1 = fix the doc: the §5 sentence "The original (swapped-out) exercise's remaining sets are marked skipped" → describe what the code does (they are re-targeted to the new exercise, so the original's block has fewer rows than planned and the session is ignored for it, per §5b).
- `docs/data-model.md`: the constants table rows for `READY_STREAK` and `PLATEAU_SESSIONS`: file → `progression-rules.js`.

## Scenario data (what the builder implements, what QA checks)
Conventions: dates are weekly, oldest first (S1 2026-01-05, S2 01-12, S3 01-19, S4 01-26, S5 02-02, S6 02-09, S7 02-16). "60×8,8,8" = three done sets at 60 kg of 8, 8 and 8 reps. Every set is done unless marked "(skip)" (skipped, values kept) or "(not logged)" (not done, not skipped). Each session's snapshot is the day's items as they were then.

Exercises used:
- **Bench press**: weighted, increment 2.5.
- **Dips**: weighted, increment 2.5 (not planned on any day).
- **Weighted pull-up**: weighted, increment 2.5.
- **Incline DB press**: weighted, increment 2.5.
- **Planche**: skill-hold, rungs Tuck, Advanced tuck, Straddle, Full.
- **Planche lean**: skill-hold, rungs Lean, Deep lean.

| # | Day items (live template) | Sessions | Expected |
|---|---|---|---|
| 1 Ready (weighted) | Push A: Bench 3×8 @ 60 | S1–S3: 60×8,8,8 | Ready, level 60, suggests 62.5 |
| 2 Ready (skill), fires once | Skill: Planche 2 × 10s @ Straddle | (a) S1, S2: Straddle 10s, 12s; S3: Straddle 10s, then second hold (not logged) · (b) same, S3's second hold logged 12s · (c) (b) + S4: Straddle 10s, 12s | (a) Holding, 2 of 3 · (b) Ready, suggests Full, **celebration fires** · (c) Ready, **no celebration** |
| 3 Holding | Push A: Bench 3×8 @ 60 | S1, S2: 60×8,8,8 | Holding, 2 of 3, level 60 |
| 4 Plateau | Push A: Bench 3×8 @ 60 | S1–S5: 60×8,8,6 | Plateau, level 60 |
| 5 Regression | Push A: Bench 3×8 @ 60 | S1, S2: 60×8,8,8; S3: 60×8,7,6 | Regression, level 60 |
| 6 Skip ignored | Push A: Bench 3×8 @ 60 | S1: 60×8,8,8; S2: 60×8,8, third set (skip); S3, S4: 60×8,8,8 | Ready, suggests 62.5 |
| 7 Per-day separation | Pull A and Pull B: Weighted pull-up 3×5 @ 10 each | Pull A: S1, S3, S5: 10×5,5,5 · Pull B: S2, S4: 10×5,5,5 | Weighted pull-up on Pull A: Ready, suggests 12.5 · on Pull B: Holding, 2 of 3 (if days were mixed, both would be Ready) |
| 8 Swap counts | Push A: Bench 3×8 @ 60 | S1, S2, S4: Bench 60×8,8,8 · S3: row 1 Bench 60×5, rows 2–3 re-targeted to Dips 20×8, 20×8 (as `performSwap` does: same rows, `exerciseId` changed) | Bench on Push A: Ready, suggests 62.5 (S3 ignored; if it counted it would be Holding 1) · Dips on Push A: Holding, 1 of 3, level 20 (counted where swapped in; if ignored it would be 0) |
| 9 Re-fire guard | Push A: Bench 3×8 @ 60, later @ 62.5 | (a) template @ 60; S1–S3: 60×8,8,8 · (b) same sessions, template @ 62.5 (what accepting the level-up writes) · (c) + S4, S5: 62.5×8,8,8 · (d) + S6: 62.5×8,8, third (not logged) · (e) S6's third set logged 62.5×8 · (f) + S7: 62.5×8,8,8 | (a) Ready, suggests 62.5 · (b) Holding, 0 of 3, level 62.5, **no celebration** · (c) Holding, 2 of 3 · (d) Holding, 2 of 3 · (e) Ready, suggests 65, **celebration fires** · (f) Ready, **no celebration** |
| 10 Edit re-feeds | Push A: Bench 3×8 @ 60 | (a) S1: 60×8,8,8; S2: 60×8,8,6; S3: 60×8,8,8 · (b) same, S2's third set edited to 8 reps (its `modifiedAt` unchanged, as the set editor does) | (a) Holding, 1 of 3 · (b) Ready, suggests 62.5 |
| 11 Beating target isn't a dip | Push A: Bench 3×8 @ 60 | (a) S1: 60×9,8,8; S2, S3: 60×8,8,8 · (b) S1: 60×9,8,8; S2: 60×8,8,8 only | (a) Ready · (b) Holding, 2 of 3 (not Regression) |
| 12 Rep range | Push A: Incline DB press 3 × 8–10 @ 20 (reps 8, repsMax 10) | (a) S1–S3: 20×10,10,10 · (b) S1: 20×10,10,10; S2: 20×10,9,10 · (c) S1: 20×10,9,10 only | (a) Ready, suggests 22.5 · (b) Regression · (c) Holding, 0 of 3 |
| 13 Twice in a day | Skill: Planche lean 1 × 10s @ Lean (check set), Bench 1×8 @ 60, Planche lean 2 × 20s @ Lean. Set rows per session: check hold, Bench, two main holds | Check hold: S1 5s, S2 (skip), S3 12s · Bench 60×8 each · main holds: S1 20s, 22s; S2 20s, 20s; S3 21s, 20s | Planche lean on Skill: Ready, suggests Deep lean (judging every lean hold would miss on S1 and be ignored on S2) |
| 14 Heavier counts | Push A: Bench 3×8 @ 60 | S1: 60×8,8,8; S2: 62.5×8,8,8; S3: 60×8,8,8 | Ready, level 60, suggests 62.5 |
| 15 One lighter set misses | Push A: Bench 3×8 @ 60 | S1, S2: 60×8,8,8; S3: 60×8, 60×8, 50×8 | Regression |
| 16 Harder rung counts | Skill: Planche 2 × 20s @ Straddle | (a) S1: Straddle 20s, 20s; S2: Full 20s, 20s; S3: Straddle 20s, 21s · (b) as (a) but S3: Tuck 20s, Straddle 20s | (a) Ready, suggests Full · (b) Holding, 0 of 3 |
| 17 Old level closes the window | Push A: Bench 3×8 @ 60 (S1, S2 snapshots @ 57.5) | S1, S2: 57.5×8,8,8; S3, S4: 60×8,8,8 | Holding, 2 of 3, level 60 |

I traced each expectation through today's `getProgressionState`; QA should do the same on the moved code.

## Checking real data is untouched (criterion 3)
- **By design:** the page's files and `progression-rules.js` import nothing that opens a database. QA confirms by reading: no `db.js`, `lib/dexie.mjs`, `progression.js` or `indexedDB` in `engine-test.js`, `engine-test-scenarios.js` or `progression-rules.js`.
- **Owner check:** before opening the dev page, open the app on the local copy and note Today's "Last workout", the Progress tab's groups, and Exercises → Bench press's progression lines (from test data MB). Run the dev page (both addresses). Go back to the app, reload twice: all three are exactly the same, and no new workout appears in Past workouts.
- Optional, if you're comfortable with the browser's developer tools: Application (Chrome) or Storage (Safari) → IndexedDB still lists only `gymTracker`; the page created no database.

## Test data needed
The local copy (http://localhost:8000) starts empty. The dev page needs **no** test data: it brings its own. Test data MB is only for the Step 1 mid-build check and the "real data untouched" check. Create it **after Step 1 is built**. Skip rest timers with Skip.
1. **Import:** welcome screen → **Paste my own plan** → paste:
   ```
   Push
   Bench press | 3x5 | 40 kg | 30s
   Overhead press | 2x5 | 20 kg | 30s
   Pull
   Bench press | 2x5 | 40 kg | 30s
   Barbell row | 2x5 | 30 kg | 30s
   ```
   → read the plan → leave any "Pick muscle" as it is → save as a new program.
2. **P1 (Push):** start Push. Log Bench press 3 × (40 kg × 5), Overhead press 2 × (20 kg × 5). Finish the workout.
3. **P2 (Push, with a swap):** start Push again. Log Bench press 3 × (40 × 5). Overhead press: log set 1 (20 × 5), then **Swap exercise** → Barbell row → log its set at 30 kg × 5. Finish.
4. **P3 (Push):** start Push. Log Bench press 3 × (40 × 5); the level-up takeover appears on set 3 → choose to stay at 40 kg. Log Overhead press 2 × (20 × 5). Finish.
5. **Q1 (Pull):** pick another day → Pull → start. Log Bench press 2 × (40 × 5), Barbell row 2 × (30 × 5). Finish.
6. **Q2 (Pull, left open):** pick another day → Pull → start. Log one Bench press set (40 × 5). ⋯ → leave and resume later. (Today will offer Resume for Pull; that's expected.)

## Docs the next agents should read
- `CLAUDE.md`
- `features/engine-test-page/story.md` and this plan
- `docs/progression-engine.md` (all of it: §1–§5b rules, §7 scenarios, §8 implementation notes)
- `docs/architecture.md` ("### File layout", "## Rules every change must follow", "## Offline")
- `docs/data-model.md` (Session, Set, and the constants table)
- `docs/BUILD-SPEC.md` ("## 4. How a change is made now", "## 5. How to verify a change")
- Code: `progression.js`, `util.js` (`buildChunks`, `mainItemIndex`, `targetRepsFor`), `plan-import-test.html` (style to copy), `session.js` `performSwap` (how a swap re-targets rows; scenario 8)

## Risks
- **Step 1 touches the engine.** A slip in the move (a dropped `!`, a changed sort, `await` left on a now-synchronous call, the session-sets filter using the wrong id) changes progression results everywhere. Guards: verbatim move reviewed with `--color-moved`, the mid-build check in the app, then the 17 scenarios in Steps 2–3.
- **The loader isn't run by the page.** The ~8 lines that fetch rows from Dexie in `getProgressionState` are only checked by the Step 1 in-app test, and by reading. If they ever change, re-run the MB check.
- **`applyProgression` isn't run by the page** (it writes to the database). Scenario 9 models its effect (the template's weight goes up). The real button is checked in Step 1, test 7.
- **Offline cache vs the dev page.** `sw.js` serves every GET from the cache first, including pages that aren't in `SHELL_FILES` (it stores any successful response). So after editing the engine, the dev page may run the **previous** `progression-rules.js` on the first reload and show an old PASS. Always reload twice (or use the browser's hard reload) before trusting a result. The BUILD-SPEC and CLAUDE.md lines say so. Harmless to the app.
- **Scenario data can be wrong, too.** If an expectation doesn't match §7, the page would "pass" a wrong engine or "fail" a right one. Each table row above names what would happen if the rule were broken, so QA can see that the scenario actually tests its rule.
- **Not covered:** §8 details without a §7 scenario (same-date ordering by latest set write, the swapped-in target reps from the oldest window session, 0 kg weighted, the top rung with no next rung). See Questions 5.

## Questions / blockers
1. **Code vs docs: what happens to the swapped-out exercise's sets.** `progression-engine.md` §5 says "The original (swapped-out) exercise's remaining sets are marked skipped". In the code (`performSwap` in `session.js`) the not-yet-logged rows are **re-targeted** to the new exercise, not skipped. The original's block then has fewer rows than planned, and the engine ignores that session for it through the planned-set count (§5b, `countOk`). The outcome is the same (ignored, no reset), only the explanation differs. Scenario 8 uses what the code does. — Recommendation: correct the §5 sentence in the final docs step to describe the code. It changes no behaviour, and the doc is meant to describe the code. — Safe default: yes (docs wording only, easy to revert).
2. **Where the judging code goes: a new file `progression-rules.js` (recommended), or stay inside `progression.js` as a new exported `judgeProgression`.** Staying put saves one file and the `sw.js` change. But the dev page would then load `progression.js`, which loads `db.js`, which sets up the real `gymTracker` database object. It wouldn't open or touch it, but only because no test code calls it, not because it can't. — Recommendation: new file, because criterion 3 asks that touching real data be impossible, and a separate file makes it so. Cost: one file, one `SHELL_FILES` line, a `CACHE_NAME` bump, a few doc mentions. — Safe default: yes.
3. **Option B over option A** (see "The choice" above). — Recommendation: B, because A has to wipe tables in the same browser storage as your real data and needs `db.js` (used by every screen) to switch databases. B can't touch your data at all, and the only engine change is a verbatim move that the mid-build check and then the page itself verify. — Safe default: yes (the plan is written for B; A would mean a new plan).
4. **A "show me a failure" row (`?show-fail`)** so you can see the page really shows FAIL without anyone editing the engine or a threshold. — Recommendation: yes. It's a few lines, it's only there with the address ending, and it isn't counted in the summary. Without it, you only ever see green and have to trust that red works. — Safe default: yes.
5. **Only §7's 17 scenarios, no extra checks for §8 details** (same-date ordering, swapped-in target reps, 0 kg weighted, top rung). — Recommendation: keep to §7, as criterion 1 says. If you want any of these checked, add it to §7 first (the rule-change process), then to the scenarios file. That's one row each. — Safe default: yes.
6. **The new page uses its own `.js` files, not an inline `<script>` like `plan-import-test.html`.** The CSP is only set in `index.html`, so inline would work on a dev page, but CLAUDE.md says no inline scripts. — Recommendation: own files for the new page (that's why the count includes `engine-test.js`). Leave `plan-import-test.html` as it is: it works, and changing it is out of scope. — Safe default: yes.
7. **"Against the real engine" (criterion 1)** under option B means the real judging code (`progression-rules.js`, the same code the app runs), fed with made-up data. The short Dexie loader is checked by the Step 1 in-app test, not by the page. — Recommendation: accept this meaning. It covers every rule in §1–§5b and every part of §8 that decides a result. — Safe default: yes.
