# Plan — workout-history

Data model change: no schema change. No new field, no Dexie version bump, no migration, nothing is rewritten. Every marker ("closed automatically", "under 3 sets", "Nothing logged", "In progress") and the PR highlight are worked out on reading, from data that already exists. **Two write changes, both need Gate 1:** (1) a new `deleteEmptySession` in `db.js` **deletes** a whole session and all its set rows, but only when none of its sets is logged (owner-approved in the story; the helper refuses otherwise). (2) If Questions 1 = yes, editing a past set (from Exercise History or from Past workouts) no longer bumps the set's `modifiedAt`, which fixes the known "Editing an old set can reopen an abandoned workout" bug.
App code files touched: 9 (10 if the ux-designer's layout needs new CSS) — `set-editor.js` (new), `past-workouts.js` (new), `exercise-history.js`, `index.html`, `db.js`, `router.js`, `home.js`, `progress.js`, `util.js` (+ `style.css` only if needed). More than 3: **recommend keeping it one feature** (as with muscle groups), split into steps of ≤ 3 app files each, each step committed on its own.
Other files touched: `sw.js` (add `./set-editor.js` in Step 1 → `CACHE_NAME` `gym-tracker-v6`; add `./past-workouts.js` in Step 3 → `gym-tracker-v7`), `docs/backlog.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/design-spec.md`, `CLAUDE.md` (Current focus, a coding-standards line, decisions log).
Mid-build check: none. The progression engine is untouched (`progression.js` and `docs/progression-engine.md` are not edited); there is no migration. The only deletion (Step 6) is guarded in `db.js` itself, and deleting a session with no logged set changes nothing the engine, the week strip or "Last workout" reads (all three only use logged sets; the engine ignores sessions with skipped or unlogged sets).
Screen changes: yes. A new "Past workouts" entry on Today, a new Past workouts list, a session detail view, and the edit-set page reached from it (the same page Exercise History uses, which looks the same as today).

## What and why (plain language, 3–6 lines)
Today you can only see past workouts one exercise at a time (Exercises → an exercise). This adds a "Past workouts" list, opened from Today, with one row per workout: date, day name, how many sets you logged, and a highlight like "2 PRs". Rows are marked when the workout closed by itself, has fewer than 3 logged sets (so it doesn't count toward your week), or has nothing logged. Tap a row to see every exercise and set, including skipped and unlogged ones, and fix any set with the same edit page and Clear set you already know from Exercise History. A workout with nothing logged can be deleted after a confirmation. The link from the Progress tab comes with Story 1.

## Answers to the lead's points (checked in the code)
- **Where it lives / navigation:** a **full-screen view owned by `router.js`**, like Settings: its own hidden `<section id="screen-past-workouts">` in `index.html` and its own module `past-workouts.js` exporting `renderPastWorkoutsScreen(onBack)`. Today gets an `onPastWorkouts` callback from `router.js` (the same way it gets `onSettings`), so `home.js` never imports the new module. Story 1's Progress tab will get the same callback and the back button will return to whoever opened it (`openPastWorkouts(backTo)`). A sub-view nested in Today was considered; it would force Progress either to import Today's code or to host a second copy. See Questions 3.
- **Reusing the edit-set page:** it's a page, not a sheet (`renderEditSet` in `exercise-history.js`). It is moved **as is** into a new shared module `set-editor.js` (`renderSetEditor({ section, setId, backLabel, onDone })`) that renders into whichever section the caller gives it. Exercise History and Past workouts both call it. Clear set (`clearSet` in `db.js`) and Mark skipped / not skipped come along unchanged. No parallel copy.
- **Deleting an empty session:** new `deleteEmptySession(sessionId)` in `db.js`, one transaction over `db.sessions` + `db.sets`: read the session's sets; if **any** is `done`, throw and delete nothing; otherwise delete all its set rows (unlogged, skipped or cleared) and then the session. Deleting every row of a session can't shift anything (the "never delete a Set row" rule protects the counting *inside* a session), but the docs say today that only "Erase all my data" removes set rows, so the docs and CLAUDE.md get an explicit exception in the final step. The button only appears on the detail view of a session with zero logged sets.
- **The `modifiedAt` bug:** `updateSet` always writes `modifiedAt: now()`. This screen shows exactly the sessions that trigger it (closed automatically, with unlogged sets) and invites you to fix them, so Today would offer "Resume" on an old workout for 12 h after almost every fix here. Recommended fix (Step 2): `updateSet(id, changes, { touch = true } = {})`; the shared set editor passes `{ touch: false }`, the same rule `clearSet` already follows. The live session (Correct set sheet, logging) keeps bumping. See Questions 1.
- **"2 PRs":** a PR here means **a best at the time**, exactly as Exercise History tags its past sessions (oldest first by date, then by `session.modifiedAt`; the first time an exercise is logged is never a PR; a PR on a harder rung than ever is a level-up). The session summary uses the same idea at the moment you finish (it compares with every other session, which at that moment are all earlier). Using the summary's code literally on old sessions would wrongly drop old PRs once you beat them later. New pure helper `findPrs` in `util.js` (reusable by Story 1's "PRs hit in the period").
- **Markers consistent with Today:** the "counts toward my week" rule is moved out of `loggedSessions` in `progress.js` into an exported `countsAsWorkout(session, doneCount)`, which both the week strip and the list call, so they can't disagree. "Closed automatically" and "In progress" use `isSessionOpen` from `db.js`, as Today's Resume does.
- **Code vs story disagreement:** criterion 4 reads as if a workout that closed automatically doesn't count toward the week. In the code (`loggedSessions` in `progress.js`) it **does** count if it has ≥ 3 logged sets; only the 3-set rule decides. See Questions 2. Not picked by me.
- **Performance:** the list reads `db.sessions`, `db.sets`, `db.workouts` and `db.exercises` once each (`toArray()`), groups sets by session in memory, and works out PRs in one pass. No per-row database queries, no paging. A year of training is a few hundred sessions and under ~10,000 sets, which is fine on a phone (Today's `progress.js` already scans every logged set). The detail view reads one session's sets. If it ever feels slow, "show the last 3 months, then Show more" is an easy later change.

## Files to change
- `set-editor.js` (new): the edit-past-set page, moved from `exercise-history.js`, rendering into a given section; later a third Clear set message for an unlogged set, and `{ touch: false }` on its writes.
- `exercise-history.js`: uses `renderSetEditor` instead of its own `renderEditSet`.
- `index.html`: one new hidden section `screen-past-workouts`.
- `db.js`: `updateSet` gets an optional `{ touch }` (Questions 1); new `deleteEmptySession`.
- `past-workouts.js` (new): the list, the session detail view, hosting the set editor, delete.
- `router.js`: `openPastWorkouts(backTo)`, `'past-workouts'` in `FULL_SCREENS`, the `onPastWorkouts` callback for Today.
- `home.js`: the "Past workouts" entry row.
- `progress.js`: export `countsAsWorkout`; `loggedSessions` uses it.
- `util.js`: new `findPrs`.
- `style.css`: only if the ux-review needs a rule that existing classes (`card list-card`, `lrow tap`, `pill`, `hist-group`, `hist-set`, `section-label`) can't cover.

## Steps

### Step 1 — Move the edit-set page into a shared `set-editor.js` (nothing changes on screen)
- Files: `set-editor.js` (new), `exercise-history.js`, `index.html` (+ `sw.js`)
- What to do:
  - `set-editor.js`: `export async function renderSetEditor({ section, setId, backLabel, onDone })`. Move into it, unchanged in markup, ids (`es-…`) and wording: `QUALITIES`, `isClearedSet`, and the body of `renderEditSet` from `exercise-history.js`. Read the set, then the exercise from **`set.exerciseId`**, then the session. If the set or exercise is missing, call `onDone()` and stop. The back button shows `backLabel`, defaulting to the exercise's name (so Exercise History looks exactly as today). Every place that now does "`view = 'list'; editingSetId = null; rerender();`" (or `view = 'list'; rerender();`) calls `onDone()` instead. Imports: `db`, `updateSet`, `clearSet` from `db.js`; `MODES`, `escapeHtml`, `humanDate`, `formatSet`, `isAddedLoad` from `util.js`; `icon`, `confirmSheet`, `noticeSheet` from `ui.js`.
  - If Questions 8 = yes: wrap the Save changes and Mark skipped / not skipped writes in try/catch with a `noticeSheet` (detail to `console.error`), like Clear set already does. Wording from the ux-review.
  - `exercise-history.js`: delete `renderEditSet`, `QUALITIES` and `isClearedSet`. In `renderExerciseHistoryScreen`, the `view === 'edit-set'` branch calls `renderSetEditor({ section: section(), setId: editingSetId, onDone: () => { view = 'list'; editingSetId = null; renderExerciseHistoryScreen(exerciseId, onBack, onEdit); } })`. `openSessionId` is left as it is, so the session stays open after an edit (today's behaviour). Remove imports that are no longer used (`updateSet`, `clearSet`, `confirmSheet`, `noticeSheet`, and any `util.js` name only the editor used).
  - `index.html`: add `<section id="screen-past-workouts" class="screen" data-screen="past-workouts" hidden></section>` after the `screen-settings` section. Nothing uses it yet.
  - `sw.js`: add `'./set-editor.js'` to `SHELL_FILES`; `CACHE_NAME` → `'gym-tracker-v6'`.
- How the owner tests it (test data: Import + the two-days-ago sessions + T1 below):
  1. Reload twice. Exercises → **Back squat** → tap today's session → tap set 1. Expect the same "Edit set" page as before, back button "Back squat".
  2. Change reps to 6 → **Save changes**. You're back on Back squat with the session still open, set 1 reads "62.5 kg × 6". Put it back to 5.
  3. Tap set 2 → **Mark skipped** → it reads "Skipped". Tap it → **Mark not skipped** → it reads "62.5 kg × 5" again.
  4. Tap set 3 → **Clear set** → **Cancel** (nothing changes). Exercises → **Weighted dip** → a set's Clear set message still shows "+12.5 kg × 5".
  5. Start any workout and tap a logged set: the session's own Correct set sheet works as before.

### Step 2 — Editing a past set no longer reopens an old workout (only if Questions 1 = yes)
- Files: `db.js`, `set-editor.js`
- What to do:
  - `db.js`: `export async function updateSet(id, changes, { touch = true } = {})`: add `modifiedAt: now()` only when `touch` is true. Every existing caller (all in `session.js`) passes nothing, so live logging behaves exactly as today.
  - `set-editor.js`: the two `updateSet` calls (Mark skipped / not skipped, and Save changes) pass `{ touch: false }`, with a short comment (same reason as the one above `clearSet`: an edit to an old session must not make it look active for 12 h).
- How the owner tests it (before creating T2):
  1. Today: the hero says **Start workout**, not Resume (T1 was finished; the two-days-ago sessions closed by themselves).
  2. Exercises → **Back squat** → the session from two days ago → set 1 → reps 6 → **Save changes**.
  3. Go to Today. Expect: still **Start workout** (before this step it said "Resume workout" for "Lower"). Put the rep back to 5 the same way.
  4. Start any workout, log one set, ⋯ → **Leave and resume later**: Today says **Resume workout** as before. Resume it → ⋯ → **Finish workout**.

### Step 3 — The Past workouts list, reachable from Today
- Files: `past-workouts.js` (new), `router.js`, `home.js` (+ `sw.js`)
- What to do:
  - `past-workouts.js`: module `let`s `view` (`'list' | 'session' | 'edit-set'`), `openSessionId`, `editingSetId`. `export async function renderPastWorkoutsScreen(onBack)` resets them and renders the list. The list loads everything once (see Performance above): `db.sessions.toArray()`, `db.sets.toArray()` grouped by `sessionId`, `db.workouts.toArray()`. One row per session (every session, in every program, including sessions whose day was deleted: name falls back to "Workout" like `getLastWorkout` does; see Questions 9). Sorted newest first: by `date`, then by `lastActivityAt(session, sets)` (from `db.js`), latest first. Each row: `humanDate(date)`, the day name, and the number of logged (`done`) sets out of the planned rows (exact wording and layout from the ux-review; placeholder "Sun 20 Dec · Lower — 6 of 9 sets"). Use the existing `card list-card` / `lrow tap` / chevron pattern. Back button returns via `onBack()`. An empty state when there are no sessions (wording from the ux-review). Rows are not tappable yet (Step 5).
  - `router.js`: import `renderPastWorkoutsScreen`. Add `'past-workouts'` to `FULL_SCREENS`. New `openPastWorkouts(backTo = 'today')` modelled on `openSettings`: hide every tab section and every other full-screen section, show `screen-past-workouts`, `replayAnimation(section, 'fade-in')`, `currentTab = null`, then `renderPastWorkoutsScreen(() => showScreen(backTo))`. In `RENDERERS.today`, pass `onPastWorkouts: () => openPastWorkouts('today')`. The tab bar stays visible (as with Settings); tapping a tab leaves the list because `showScreen` already hides every `FULL_SCREENS` section.
  - `home.js`: take `onPastWorkouts` from `args`. Add one entry row (a `card list-card` with one `lrow tap` and a chevron, like the untagged card) per Questions 4: proposed right after the Last workout card on the main Today screen, and also on the "No active program" and "no days yet" screens. Wire it in `wireCommon`. Text from the ux-review (placeholder "Past workouts · See and fix any workout").
  - `sw.js`: add `'./past-workouts.js'` to `SHELL_FILES`; `CACHE_NAME` → `'gym-tracker-v7'`.
- How the owner tests it:
  1. Reload twice. Today → the Past workouts row (below Last workout). Expect a list, newest first: Today · Lower (9 of 9), then three rows dated two days ago, in this order: Short (0 of 3), Upper (1 of 5), Lower (6 of 9).
  2. Tap the back button → Today. Open the list again → tap the **Body** tab → Body shows, the list is gone.

### Step 4 — Markers and the PR highlight
- Files: `progress.js`, `util.js`, `past-workouts.js`
- What to do:
  - `progress.js`: `export function countsAsWorkout(session, doneCount)`, holding the existing rule from the `.filter((session) => { const planned = …` in `loggedSessions` (≥ `MIN_SETS` done sets, or all of them if fewer were planned). `loggedSessions` calls it; behaviour unchanged.
  - `util.js`: `export function findPrs(exerciseById, sessions, doneSets)` → `{ [sessionId]: [{ exerciseId, levelUp }] }`. Pure. Sort sessions oldest first by `date`, then `session.modifiedAt` (the same order as the `groups.sort(…)` in `loadHistory` in `exercise-history.js`). Per exercise, keep a running best: for each session that logged that exercise, `best = bestSet(exercise, thatSessionsDoneSets)`; it is a PR when a running best already exists and `compareSets(exercise, best, runningBest) > 0`, with `levelUp = isLevelUp(exercise, best, runningBest)` (running best taken **before** it's updated); then update the running best. Skip sets whose exercise is missing. Comment: mirrors Exercise History's PR tag; keep the two in step.
  - `past-workouts.js`, per row:
    - `doneCount`; `open = isSessionOpen(session, sets)`; `autoClosed = sets.some(not done and not skipped) && !open`; `counts = countsAsWorkout(session, doneCount)`; PRs from `findPrs` (fed the already-loaded sessions, done sets and exercises).
    - Markers (wording and look from the ux-review; neutral colours, gold only for the PR highlight per design-spec):
      - **In progress** when `open`. While open, no "doesn't count" marker (it may still reach 3). (Questions 5)
      - **Nothing logged** when `doneCount === 0` and not open. It replaces the other markers (Questions 7).
      - **Doesn't count: under 3 logged sets** when `!counts`, `doneCount > 0` and not open.
      - **Closed automatically** when `autoClosed` and `doneCount > 0`. Shown together with the under-3 marker when both apply. What it says about the week depends on Questions 2.
    - Highlight: the number of PRs (level-ups included), e.g. placeholder "2 PRs"; whether a level-up is named separately is for the ux-review (Questions 6).
- How the owner tests it (create T2 first, see Test data):
  1. Reload. Today → Past workouts. Expect:
     - Today · Upper (T2), 1 logged: **In progress** only.
     - Today · Lower (T1): **2 PRs**, no marker.
     - Two days ago · Short: **Nothing logged** only.
     - Two days ago · Upper: **under 3** and **closed automatically**.
     - Two days ago · Lower: **closed automatically** only (it has 6 logged sets).
  2. Back to Today: the week strip has a filled dot for two days ago (Lower counted) and today (T1). The list's "doesn't count" markers are exactly on the two sessions that don't fill a dot.
  3. The T1 summary you saw when finishing listed the same two PRs (Back squat, Weighted dip).

### Step 5 — Session detail and editing sets from it
- Files: `past-workouts.js`, `set-editor.js` (+ `style.css` only if needed)
- What to do:
  - `past-workouts.js`: rows become tappable (`data-open-session`) → `view = 'session'`. The detail view: a back button to the list; the day name and date; the row's markers, each with a one-line reason so you understand why it doesn't count (wording from the ux-review); then one block per planned exercise from `buildChunks(session.targetsSnapshot, sets)`, titled with the planned exercise's name. Each set row (reuse the `hist-set` pattern: number, value, "Edit") shows:
    - logged: `formatSet(exercise, set, { added: isAddedLoad(session.targetsSnapshot, set.exerciseId) })`, plus the note if any;
    - skipped (cleared sets too, as in Exercise History): a "Skipped" state;
    - unlogged (not done, not skipped): a "Not logged" state with its pre-filled values or not (ux-review decides);
    - a swapped-in set (its `exerciseId` differs from the block's planned one) names its own exercise.
    - Any rows beyond the planned count (shouldn't happen) go in a last block, so no set is ever hidden.
    - Optional, ux-review decides: a PR / Level-up pill on the block of an exercise that set a PR in this session (`findPrs` already has it).
  - Tapping a set → `view = 'edit-set'`, `editingSetId` → `renderSetEditor({ section, setId, backLabel: <day name>, onDone: () => { view = 'session'; editingSetId = null; rerender } })`. Progression recalculates the same way as from Exercise History: nothing extra to call, the engine re-reads on every view.
  - The list re-reads every time you go back to it, so a marker that changed after an edit (e.g. a third set logged) updates. Back to Today re-renders Today (`showScreen`), so the week strip updates too.
  - `set-editor.js`: Clear set's confirm today has two messages ("`set.done ? … : 'This skipped set from …'`"). Add a third for an unlogged set (not done, not skipped), reachable only from Past workouts. Wording from the ux-review. Mark skipped and Save changes already work on an unlogged set (Save logs it).
- How the owner tests it:
  1. Past workouts → two days ago · **Lower**. Expect: Back squat 3 sets "60 kg × 5", Weighted dip 3 sets "+10 kg × 5", Pull-up 3 sets marked not logged; the "closed automatically" reason.
  2. Tap Pull-up set 1 → the edit page (back button "Lower") → **Save changes**. Back on the detail: Pull-up set 1 reads "Medium band × 5". Back to the list: still "closed automatically", now 7 of 9. Today still says **Start workout**... unless T2 is open, in which case it says Resume for **Upper**, not Lower.
  3. Exercises → **Back squat**: note the Progression line ("Building · N of 3 clean sessions at 60 kg"). Past workouts → Today · Lower → Back squat set 1 → reps **3** → Save. Exercises → Back squat: the count is lower (that session missed target now). Put it back to 5: the count is back.
  4. Past workouts → Today · Lower → Pull-up set 3 → **Clear set** → confirm. It reads "Skipped"; Back squat and Weighted dip are unchanged and nothing moved. The row in the list still says 2 PRs.
  5. Past workouts → two days ago · Upper → tap an unlogged Hollow hold set → **Clear set**: the message speaks about a set that wasn't logged (not "skipped") → **Cancel**.

### Step 6 — Delete a workout with nothing logged
- Files: `db.js`, `past-workouts.js`
- What to do:
  - `db.js`: `export async function deleteEmptySession(sessionId)`: in `db.transaction('rw', db.sessions, db.sets, …)`, read the session's sets; if any `done`, throw an Error and delete nothing; else `db.sets.bulkDelete(ids)` then `db.sessions.delete(sessionId)`. Comment: the only delete of set rows besides Erase all; safe because no set is logged and the whole session goes, so nothing shifts.
  - `past-workouts.js`: on the detail view of a session with **zero logged sets** only, a danger-style button (clay text or ghost, per the ux-review). It opens `confirmSheet({ danger: true, … })` conveying: nothing was logged in this workout; the workout and its N planned sets will be removed; how many notes are lost, if any skipped set has one; it can't be undone. On yes: `deleteEmptySession` in try/catch, a `noticeSheet` on failure ("nothing was changed"), then back to the list.
- How the owner tests it:
  1. Past workouts → two days ago · **Upper** (1 logged) and Today · **Lower**: no delete button.
  2. Two days ago · **Short** → the delete button → **Cancel**: still there. Again → confirm: back on the list, Short is gone, every other row is unchanged.
  3. Today: the week strip and Last workout are unchanged.

### Final step — Docs and backlog
Done in the same commit as Step 6, or as its own docs commit right after. Places by heading or quoted text.
- `docs/backlog.md`:
  - Delete the whole "### Story 3 — Workout history" section.
  - "## Owner stories" intro ("Build the rest in this order: **3 → 1**. Story 1 links to the history list (3)…"): Story 3 is built; only Story 1 is left; Story 1 can reuse `countsAsWorkout` (`progress.js`), `findPrs` (`util.js`) and open the list with the router's `openPastWorkouts('progress')`.
  - "### Story 1 — Progress dashboard" → Acceptance criteria: add a line that Progress links to the Past workouts list (moved from Story 3's criterion 1, per the lead note in `story.md`; confirm at Gate 1).
  - If Questions 1 = yes: delete "### Editing an old set can reopen an abandoned workout" under "## Bugs" (and write "None open right now." if it was the only bug).
- `docs/requirements.md`: a new "### Past workouts ✅" section (after "### Exercise history + editable past sets ✅"): the list, rows, markers and their rules, PR highlight = best at the time, detail with every set state, editing via the shared edit page and Clear set, delete only with nothing logged; an **Acceptance** line. "### Today screen ✅": the entry row. "### Exercise history + editable past sets ✅": if Questions 1 = yes, editing a past set doesn't make an old workout resumable.
- `docs/user-flows.md`: Flow 1 item 2 (Today's contents): the Past workouts entry. Flow 4: a new "**Past workouts:**" part with numbered steps (open from Today, list, markers, detail, edit, Clear set, delete empty). Flow 4 "**Exercise history:**" item 3: the edit page is shared with Past workouts.
- `docs/data-model.md`: Session: deleting a session is possible only with zero logged sets (`deleteEmptySession`), removing it and all its set rows. Set → "How set rows behave": replace "Only "Erase all my data" in Settings removes set rows, together with their whole sessions." with the two cases. If Questions 1 = yes: editing a past set (Exercise History, Past workouts) does not bump `modifiedAt`, like Clear set.
- `docs/architecture.md`: file layout (`index.html` "8 hidden <section>s"; `router.js` opens past workouts; new `past-workouts.js` and `set-editor.js` lines; `progress.js` exports `countsAsWorkout`; `util.js` line adds `findPrs`). "### Screens and navigation": four full-screen views including `past-workouts`, opened from Today (and later Progress). "## Rules every change must follow": the "Never delete a Set row" bullet gets the empty-session exception. `CACHE_NAME` "currently `gym-tracker-v7`".
- `docs/design-spec.md` §6: Today's entry row; a "*Past workouts*" and "*Workout detail*" entry under "**History & body (Flow 4)**" per the ux-review; the "*Edit past set:*" line notes it's shared.
- `docs/progression-engine.md`: no change.
- `CLAUDE.md`: "## Current focus" → **Next:** Story 1. "## Coding standards": the "Never delete a Set row" bullet gets the empty-session exception; the "Main tabs never import each other" bullet lists Past workouts among router-owned full-screen views. Decisions log: a dated entry with the Gate 1 answers.

## Test data needed
The local copy (http://localhost:8000) starts empty. "Closed automatically" needs 12 h without activity, so a few sessions are made with the Mac's clock set back. Skip rest timers with **Skip**.
1. **Import:** welcome screen → **Paste my own plan** → paste:
   ```
   Lower
   Back squat | 3x5 | 60 kg | 30s
   Weighted dip | 3x5 | +10 kg | 30s
   Pull-up | 3x5 | Medium band | 30s
   Upper
   Bench press | 3x5 | 40 kg | 30s
   Hollow hold | 2x10s | BW | 30s
   Short
   Back squat | 2x5 | 60 kg | 30s
   Hollow hold | 1x10s | BW | 30s
   ```
   → **Read my plan** → answer any question → **Save as new program**. Three days: Lower (9 sets), Upper (5), Short (3).
2. **Set the clock back two days:** Mac System Settings → General → Date & Time → turn off "Set time and date automatically" → set the date to **two days ago** (any time). Reload the app.
3. **Session Y1 (Lower, closes itself, counts):** Today → Start **Lower**. Log Back squat 3 × (60 kg × 5) and Weighted dip 3 × (10 × 5). Don't touch Pull-up. ⋯ → **Leave and resume later**.
4. **Session Y2 (Upper, under 3 sets):** Today → Or pick another day → **Upper** → Start. Log one Bench press set. ⋯ → Leave and resume later.
5. **Session Y3 (Short, nothing logged):** Or pick another day → **Short** → Start → ⋯ → Leave and resume later at once.
6. **Clock back:** turn "Set time and date automatically" on again. Reload twice. Today should say **Start workout** (the three sessions are now over 12 h old).
7. **Session T1 (Lower, finished, 2 PRs):** Start **Lower**. Back squat: tap Weight **+** once (62.5) → log 3 sets. Weighted dip: Weight **+** once (12.5) → log 3. Pull-up: Medium band × 5, log 3. The summary shows 2 PRs (Back squat, Weighted dip; Pull-up is its first time). **Back to Today**.
8. **Session T2 (Upper, in progress)** — create it only when testing Step 4, after Step 2's test: Or pick another day → **Upper** → Start → log one Bench press set → ⋯ → Leave and resume later.

## Docs the next agents should read
- `CLAUDE.md`
- `features/workout-history/story.md` and this plan
- `docs/architecture.md` ("### Screens and navigation", "## Rules every change must follow")
- `docs/data-model.md` (Session, Set → "How set rows behave")
- `docs/requirements.md` ("### Exercise history + editable past sets ✅", "### Today screen ✅", "### Weekly streak ✅")
- `docs/user-flows.md` (Flow 1 item 2, Flow 4 "**Exercise history:**")
- `docs/design-spec.md` §4, §6 ("**Today (Flow 1)**", "**History & body (Flow 4)**", "*Settings*") and `mockups.html` for the ux-designer

## Risks
- **Step 1 is a move of working code.** A missed `rerender` → `onDone` swap or a dropped import breaks the edit page in Exercise History. Step 1's test walks every button on that page.
- **Without the Step 2 fix** (if Questions 1 = no), nearly every fix in Past workouts on an auto-closed session makes Today offer "Resume" on that old day for 12 h, and fixing a set can make an old session sort as "Last workout" or as "last time" on the same date.
- **With the Step 2 fix**, `modifiedAt` no longer records the latest edit of a past set. That's the trade-off already accepted for Clear set; it only matters for a future sync, which isn't built. Also: un-skipping a set in a session finished less than 12 h ago makes it resumable (it has an unlogged set again and recent activity). That's correct behaviour, but may surprise.
- **Editing an unlogged set of an auto-closed session can make that session count for the engine.** The engine only judges an exercise's sets once they are all logged or skipped. Logging or skipping the leftovers from Past workouts completes it (a skip removes it from the streak, logging can add to it). This is the "recalculates the same way" the story asks for, but it can change a progression note on an old day.
- **PR highlight vs summary:** the list uses "best at the time". If you later edit an older session to a higher value, a newer session's PR can disappear from the list, while its summary (shown once, at finish) had it. Same as Exercise History today.
- **Deleting:** the guard sits in `db.js`, not only in the screen, so a stale screen can't delete a session that has a logged set. Notes on skipped sets in an empty session are lost; the confirm says so.
- **"Two sessions on one day count once"** for the week. Two counted sessions on one day both show without a marker; the list doesn't try to explain the dot count. Fine unless the owner wants that marked.
- **Clock-change test data:** changing the Mac's clock can briefly upset other apps; turn the automatic time back on straight after step 5 of the test data.

## Questions / blockers
1. **Fix "Editing an old set can reopen an abandoned workout" in this feature (Step 2)?** The story keeps it out of scope unless the plan says so at Gate 1. This screen shows exactly the sessions that trigger it and invites fixing them, so the bug would hit almost every edit here. Fix: editing a past set (from Exercise History or Past workouts) no longer updates the set's last-changed time, the same rule Clear set already follows; live logging is unchanged. 2 files, its own step, removes the bug from the backlog. — Recommendation: yes, because otherwise Today offers "Resume" on an old workout for 12 h after each fix, which is confusing and was already judged a bug. If no: Step 2 is dropped, the bug stays in the backlog, and Risks applies. — Safe default: no (needs the owner's yes, since the story put it out of scope).
2. **Code vs story: does a workout that closed automatically count toward the week?** In the code it counts if it has ≥ 3 logged sets (only the 3-set rule decides). Criterion 4 reads as if auto-closed ones don't count. — Recommendation: keep the code's rule (you did the work; changing it would change the week strip and streaks on the phone's existing data), and make the "closed automatically" marker say it closed on its own, not that it doesn't count. Only the under-3 marker says "doesn't count". If you want auto-closed sessions not to count, that's a change to `progress.js` and the docs, Today's numbers will drop for past weeks, and it should be its own decision. — Safe default: yes
3. **Past workouts as a full-screen view owned by `router.js` (like Settings), not a sub-view inside Today.** — Recommendation: yes. It will be opened from two tabs (Today now, Progress in Story 1); a router-owned view lets both open it with a callback without breaking "main tabs never import each other", and back returns to whoever opened it. Cost: one new section in `index.html` and a few lines in `router.js`. — Safe default: yes
4. **Where the entry sits on Today:** one tappable row right after the Last workout card, same look as the untagged-muscles card; also shown on the "no active program" and "no days yet" screens so old workouts stay reachable. — Recommendation: yes; it sits next to the card it extends, and it's one tap. The ux-designer may move it or make the Last workout card itself the entry instead. — Safe default: yes
5. **Show today's still-open workout in the list?** — Recommendation: yes, marked "In progress", editable like any other (Exercise History already allows that), and without a "doesn't count" marker while it's open, because it may still reach 3 sets. Hiding it would make the list disagree with the database, which the owner rejected for empty sessions. — Safe default: yes
6. **What "2 PRs" counts:** PRs as they were at the time (exactly like Exercise History's PR tag), level-ups included in the count. The first time you ever log an exercise is not a PR (same as the summary and history). — Recommendation: yes; it means an old session's highlight doesn't vanish just because you beat it later, and the list agrees with Exercise History. The ux-designer decides whether a level-up gets its own word in the highlight. — Safe default: yes
7. **Delete details:** the delete button is only on the detail view of a workout with zero logged sets; it removes the workout and all its set rows (unlogged, skipped or cleared); "Nothing logged" replaces the other markers on such a row; any notes on its skipped sets are named in the confirm. — Recommendation: yes. One place keeps the list calm and makes deleting deliberate; removing every row of the session can't shift anything, and the engine, week strip and Last workout never read a session without logged sets. This is the second thing (after Erase all) that removes set rows; CLAUDE.md and the docs get that exception written down. — Safe default: yes
8. **Code vs docs: the edit-set page's Save changes and Mark skipped writes have no error handling**, while `architecture.md` ("Wrap writes the user triggers in try/catch and show a noticeSheet…") requires it. Clear set already does it. — Recommendation: add it while moving the page in Step 1 (the ux-designer writes the notice wording). It only changes what you see if a save fails. — Safe default: yes
9. **List every session from every program**, including old inactive programs and days you've deleted (shown with a fallback name). — Recommendation: yes, it's what "all my past workouts" means, and the week strip already counts sessions from every program, so the list and Today agree. — Safe default: yes
10. **Story 1's criteria get "Progress links to Past workouts"** (the lead note in `story.md`). — Recommendation: yes, as the lead proposed; this plan builds the entry from Today and gives Story 1 the router call. — Safe default: yes
