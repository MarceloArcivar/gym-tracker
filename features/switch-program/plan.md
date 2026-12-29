# Plan — switch-program

Data model change: no — no new field, no Dexie version bump, no migration. Switching only flips `isActive` on two Program records (and bumps their `modifiedAt`) through the existing `setActiveProgram()` in `db.js`. No workout, day, session or set is written, rewritten or removed.
App code files touched: 1 — `programs.js` (if the UX review asks for a style that `style.css` doesn't already have, `style.css` becomes the 2nd; the plan reuses existing classes so it shouldn't)
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/backlog.md`. `sw.js`: no change (no new file; see Risks).
Mid-build check: none — no engine change, no data migration, one small write that already exists and is already used by Create a program.
Screen changes: yes — a new list on the Program tab and a confirmation sheet.

## What and why (plain language, 3–6 lines)
When you create or import a program, the old one is kept but switched off, and today there is no way to switch it back on. This adds a list of your other programs at the bottom of the Program tab. Each one has a "Make active" action that asks you to confirm first. After you confirm, that program becomes the active one, and Today, Progress and the Program tab all use it straight away. Nothing is deleted or changed in your workouts: only which program is "on" changes, and you can switch back the same way.

## Files to change
- `programs.js` — in `renderOverview()`, read all programs, show the inactive ones as a list below the active program's days; each row gets a "Make active" button that opens `confirmSheet` (from `ui.js`), then calls the already imported `setActiveProgram()` and re-renders the overview. Errors show a `noticeSheet`. When the program being left has a workout still open, the confirm message also says so (uses the existing `getInProgressSession()` from `db.js`).

Checked and needing no change:
- `home.js` (Today) calls `getActiveProgram()` on every render and keeps no program in module state (`lastArgs` only holds the router's callbacks). It picks up the switch on the next tab tap.
- `progress-screen.js` calls `getActiveProgram()` inside `loadData()` on every render, and `renderProgressScreen` sets `cachedStates = null` every time it is called. It picks up the switch on the next tab tap.
- `router.js` re-renders a tab on every `showScreen()`; it caches no program.
- `session.js` never reads the active program: `getOrCreateSessionForWorkout` and `createSessionAndSets` work from the workout id, and a session stores its own `programId`. The tab bar is hidden during a live session, so the Program tab can't be reached mid-set.
- `past-workouts.js` and `progress.js` (`loggedSessions`, `getWeekProgress`, `getLastWorkout`) read every session from every program and never filter by active program.
- `db.js` `setActiveProgram(programId)` already does exactly what's needed in one transaction: the chosen one becomes active, every other active one becomes inactive, `modifiedAt` bumped only on records that change.

## Steps

### Step 1 — Show the other programs (no action yet)
- Files: `programs.js`
- What to do:
  - In `renderOverview()`, after `const program = await getActiveProgram();`, also read `db.programs.toArray()` (`db` is already imported) and keep the ones whose `id` differs from the active program's.
  - For each other program, count its days with `getWorkoutsForProgram(p.id)` (already imported) (or one `db.workouts.toArray()` grouped by `programId`; either is fine, the data is tiny).
  - Sort the list by `startedAt` newest first; ties broken by `modifiedAt` newest first (see Question 2).
  - Render, only when the list is not empty, a section label plus a `card list-card` of rows, placed **after** the "Import a new program from text" button (`id="p-import"`) and **before** the "Revise program" soon-card (`class="card soon-card"`). Each row is a non-tappable `div class="lrow"` (not a `button`, because it will hold a button in Step 2) with `span class="tt"`: line `a` = program name (`escapeHtml`), line `b` = start date via `humanDate(p.startedAt)` and the day count via `plural(n, 'day')`. Exact wording and placement: ux-designer.
  - Do not add the list to the "no program yet" branch (`if (!program) {`) unless Question 3 is answered yes.
- How the owner tests it:
  1. With only one program: open the Program tab. Nothing new shows; the screen looks exactly as before.
  2. With two programs (see Test data): open the Program tab. Under the active program's days and the import button there is a new list with one row: the older program's name, its start date and its number of days. The active program is not in that list.
  3. Tap the row: nothing happens yet.

### Step 2 — "Make active" with a confirmation
- Files: `programs.js`
- What to do:
  - Add `confirmSheet` and `noticeSheet` to the existing `import { icon } from './ui.js';`.
  - Add to each row from Step 1 a small button on the right: `button type="button" class="btn btn-soft btn-small"` with `data-make-active="<program id>"`. Wording: ux-designer (placeholder "Make active").
  - On tap: `await confirmSheet({ title, message, confirmLabel, cancelLabel })` (not `danger`: nothing is lost). The message must convey: which program becomes active, that the current one (by name) is kept and can be switched back, and that no workouts are changed. Wording: ux-designer.
  - If confirmed: `try { await setActiveProgram(id); } catch (err) { console.error(err); await noticeSheet({ ... }); }` where the notice says the switch didn't happen and nothing was changed. Then `window.scrollTo(0, 0)` and `renderProgramScreen()` so the newly active program shows at the top with its own days, and the old one appears in the list.
  - If cancelled: do nothing (the sheet closes, the screen stays as it was).
- How the owner tests it:
  1. Program tab → in the other-programs list, tap Make active on program A. A sheet slides up naming A and saying B is kept. Tap Cancel: the sheet closes, B is still the active program.
  2. Tap Make active on A again → confirm. The Program tab now shows A at the top (its name, start date, weekly goal and its days), and B is in the other-programs list.
  3. Tap Today: the header shows A's name, the hero card suggests one of A's days, the "Or pick another day" list shows A's days, and the week pill's goal is A's weekly goal.
  4. Tap Progress: the "days trained / goal" tile uses A's goal; exercises planned in A are listed; exercises only in B but logged recently still appear, with "Not in your current program" if they aren't in A.
  5. Today → Past workouts: every workout from both programs is still listed, unchanged.
  6. Program tab → Make active on B → confirm. Everything is back as at the start (round trip).

### Step 3 — Mention a still-open workout in the confirmation
- Files: `programs.js`
- What to do:
  - Before opening the `confirmSheet` from Step 2, call `getInProgressSession(program.id)` (add it to the existing `db.js` import) for the program that is about to be switched off.
  - If it returns a session, add a sentence to the confirm message saying that the open workout (by day name, `inProgress.workout.name`) is kept and shows in Past workouts, but Today will only offer to resume it after switching back (it closes by itself 12 h after its last logged set). Wording: ux-designer. Do not block the switch (see Question 1).
  - Nothing is written to the open session.
- How the owner tests it:
  1. On the active program, start a day from Today, log 1 set, then tap the session's "Leave and resume later". Today shows "Resume workout".
  2. Program tab → Make active on the other program. The confirm sheet now also mentions the open workout. Confirm.
  3. Today: shows the new program's days with "Start workout" (no Resume). Past workouts: the open workout is there marked "In progress", with its 1 logged set.
  4. Program tab → switch back → Today shows "Resume workout" for that day again; tapping it opens the workout with the set still logged.
  5. Switch with no open workout: the confirm sheet has no extra sentence.

### Final step — Docs and backlog
- `docs/requirements.md` — under "### Program → Workout → Session ✅", add what the other-programs list shows, its order, the confirmation (with the open-workout sentence), and acceptance: switching changes only `isActive`/`modifiedAt`; Today and Progress use the new program on the next tap; a round trip leaves everything as it was.
- `docs/user-flows.md` — "## Flow 9: Building and editing a program", step 1 "**Program tab:** the active program (name, start date, weekly goal), its days, …": add the other-programs list and the Make active → confirm → switch steps (could be a new step 2, renumbering the rest).
- `docs/design-spec.md` — the "*Program:*" bullet under "**Supporting — `programs.js`, …**": add the list (section label, rows with name + start date + day count, small soft button), between the import button and the "Revise program" card.
- `docs/data-model.md` — Program section, the note "There is no screen to re-activate an old program, and no way to delete one": change to say the Program tab can make an old program active again (`setActiveProgram`); deletion still isn't possible.
- `docs/architecture.md` — file layout line for `programs.js` "(overview, create-program form; hosts import + day editor)": mention the other-programs list.
- `docs/backlog.md` — remove "### Switch back to an older program" from Ready.
- The lead adds a CLAUDE.md decisions-log entry with the Gate 1 answers.

## Test data needed
The local copy (http://localhost:8000) starts empty. To test every criterion:
1. Open the app → welcome screen → load any sample program (this is program A). Use a date you can recognise later.
2. Today → Start workout → log at least 3 sets → Finish workout. (Gives A a past workout for Past workouts / Progress.)
3. Program tab → "Import a new program from text" → "Show the format" → Copy example → Paste → Read my plan → answer any questions → Save as new program (this is program B, now active, A becomes inactive). Alternative: Program tab has no "Create a program" button once a program exists, so import is the easy way to make B.
4. Today → Start one of B's days → log at least 3 sets → Finish workout.
5. For Step 3 only: start one more day, log 1 set, tap "Leave and resume later" (an open workout).
6. Optional, for the list order: import a third program (C) so the list has two rows; it should show the newest start date first (note: import always uses today as the start date, so A/B/C may tie on date and then fall back to the most recently changed first).

## Docs the next agents should read
- `CLAUDE.md`
- `features/switch-program/story.md`
- `docs/design-spec.md` (the *Program* bullet) and `mockups.html` (ux-designer only)
- `docs/user-flows.md` Flow 9
- `docs/requirements.md` "Program → Workout → Session"
- `docs/data-model.md` Program section
- `docs/architecture.md` (rules section)

## Risks
- **Weekly streak can jump.** Today's "N weeks in a row at your goal" (`getWeekProgress` in `progress.js`) is worked out over all past weeks using the **current** program's goal. Switching to a program with a different weekly goal recalculates the whole streak with the new goal, so it can go up or down. Nothing is stored or lost; switching back restores it. Same for Progress's "days trained / goal" tile. Worth saying in Gate 2's test checklist so it isn't mistaken for a bug.
- **Open workout hidden from Today.** `getInProgressSession(programId)` only looks at the active program's days, so after a switch Today won't offer Resume for the old program's open workout. Nothing breaks: the workout and its sets are kept, Past workouts shows it "In progress", it auto-closes 12 h after its last activity as usual, and switching back within that time brings Resume back. Starting a day in the new program meanwhile creates a separate session; two open sessions can then exist, one per program, which the code already tolerates (each Today render only looks at one program). Step 3 tells the owner in the confirm sheet.
- **Start dates often tie.** Import always sets `startedAt` to today, so programs imported on the same day share a start date; the tie-break (`modifiedAt` newest first) keeps the order stable but it changes after each switch (switching bumps `modifiedAt`).
- **Offline cache:** no new file, so `SHELL_FILES` and `CACHE_NAME` stay as they are. Changed files are refreshed in the background by the cache-first fetch handler in `sw.js` ("Refreshes the cache in the background on every successful network fetch"), so the change shows on the **second** reload, as with every earlier change that added no file (e.g. Story 2: "no `sw.js` change").
- **Nested buttons:** each row must be a `div`, not a `button`, because it holds the Make active button; otherwise the HTML is invalid and taps behave oddly.

## Questions / blockers
1. **Switching while a workout from the current program is still open** — Recommendation: allow it, but say so in the confirm sheet (Step 3): the workout is kept in Past workouts and Today offers to resume it again after switching back; it still closes by itself after 12 h. Reason: nothing breaks and nothing is lost (checked: `session.js` never reads the active program, and the session keeps its own `programId`), and blocking would trap you if you forgot to tap Finish. Alternative "block until finished" would need a way to finish it from the Program tab, which doesn't exist. If you'd rather not have the extra sentence, drop Step 3. — Safe default: yes
2. **Order of the other-programs list** — Recommendation: newest start date first, ties by most recently changed first. Reason: it's the simplest order that matches "go back to the one I used just before", needs no extra reads, and uses data already on the program. Alternative: order by the date of each program's last logged workout (better "most recently used" but needs a read of every session per program; more code for a list that will rarely have more than a few rows). — Safe default: yes
3. **No active program but older programs exist** — this can't normally happen (create and import always make the new one active; Erase all removes every program), so the plan shows the list only on the normal overview. Recommendation: leave it out. Reason: simplest, and the "no program yet" screen only appears when there truly are none. If you want belt and braces, the same list could also show under "No program yet". — Safe default: yes
4. **What a row shows** — Recommendation: name, start date and number of days (as the draft criterion 1 suggests); no "last workout" date. Reason: enough to tell programs apart without extra reads. The ux-designer writes the exact words. — Safe default: yes
5. **Small doc inconsistency (not blocking):** `docs/data-model.md` glossary says a Program is "Exactly one `isActive` at a time", while the Program entity says "at most one true". The code matches "at most one" (zero when there are no programs). Recommendation: the builder aligns the glossary to "at most one" in the final step. — Safe default: yes
