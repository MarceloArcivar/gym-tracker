# QA report — workout-history — round 1

Overall: PASS

Code read only: the full diff `features/workout-history/changes.diff`, plus `past-workouts.js`, `set-editor.js`, `exercise-history.js`, `router.js`, `home.js`, `progress.js` and the helpers they call in `db.js`, `util.js` and `ui.js`. The app was not run. Two notes for the owner's test are under Questions / blockers, most importantly the Monday/Tuesday week-strip note (today, 2026-12-28, is a Monday).

## Test data (do this first)
The local copy (http://localhost:8000) starts empty. Use the plan's test data. Making a workout close by itself needs 12 h with no activity, so three workouts are made with the Mac's clock set back. Skip any rest timer with **Skip**.

1. **Import a plan.** On the welcome screen tap **Paste my own plan**, paste the text below, tap **Read my plan**, answer any question, then tap **Save as new program**.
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
   You get three days: Lower (9 sets), Upper (5) and Short (3).
2. **Set the clock back two days.** Mac System Settings → General → Date & Time → turn off "Set time and date automatically" → set the date to two days ago. Reload the app.
3. **Workout Y1 (Lower: closes by itself but still counts).** Start **Lower**. Log Back squat 3 × (60 kg × 5) and Weighted dip 3 × (10 × 5). Don't touch Pull-up. Then ⋯ → **Leave and resume later**.
4. **Workout Y2 (Upper: under 3 sets).** **Or pick another day** → **Upper** → Start. Log 1 Bench press set. Then ⋯ → **Leave and resume later**.
5. **Workout Y3 (Short: nothing logged).** **Or pick another day** → **Short** → Start. Right away tap ⋯ → **Leave and resume later**.
6. **Put the clock back.** Turn "Set time and date automatically" on again. Reload twice. Today should say **Start workout**.
7. **Workout T1 (Lower: finished, 2 PRs).** Start **Lower**. Back squat: tap Weight **+** once (62.5) and log 3 sets. Weighted dip: Weight **+** once (12.5) and log 3. Pull-up: Medium band × 5, log 3. The summary shows 2 PRs (Back squat and Weighted dip). Tap **Back to Today**.
8. **Workout T2 (Upper: in progress).** Do this only when you reach the test for criterion 4. **Or pick another day** → **Upper** → Start → log 1 Bench press set → ⋯ → **Leave and resume later**.

## Acceptance criteria

### 1. "A "Past workouts" list (reachable from Today and from Progress) shows one row per session, newest first. Each row has the date, day name, sets logged and a highlight such as "2 PRs.""
(Judged on the Today entry. The owner moved "reachable from Progress" into Story 1.)
- Code check: PASS
  - **Today entry:** `home.js` `pastWorkoutsCardHtml()`. It is placed on the main Today screen after Last workout (`home.js:187`) and on the "no active program" (`home.js:138`) and "no days yet" (`home.js:150`) screens. It is wired in `wireCommon` (`home.js:131`), so all three screens get it.
  - **Navigation:** `router.js:27` passes `onPastWorkouts` to Today. `openPastWorkouts(backTo)` is at `router.js:74-82`. `'past-workouts'` was added to `FULL_SCREENS` (`router.js:20`), so tapping any tab leaves the list.
  - **One row per session:** `past-workouts.js` `loadData` (lines 30-68) reads every session from every program, with no filter. A deleted day falls back to "Workout" (line 52).
  - **Newest first:** by `date`, then by latest activity (lines 64-66).
  - **Row contents:** "‹humanDate› · ‹day›", "N of M sets logged", and gold "N PRs" / "Level-up" pills (`rowHtml` line 85, `pillsHtml` lines 70-83).
  - **PRs:** `findPrs` (`util.js:219` onward) works the same way as Exercise History's PR tag in `loadHistory` (`exercise-history.js:76-87`): same order, same running best, the first log is never a PR, and a level-up is checked against the best before it. I compared them line by line and they match.
  - **Story 1 carries the Progress link:** `docs/backlog.md` → Story 1 → Acceptance criteria gets the new line "Progress links to the **Past workouts** list (moved here from Story 3 …)". The router call `openPastWorkouts('progress')` is noted in the Owner stories intro.
- Owner test:
  1. Reload twice. On Today, below the Last workout card, you see a row "Past workouts / See and fix any workout" with a chevron.
  2. Tap it. You see the title "Past workouts" and "4 workouts · tap one to see and fix its sets". The rows, top to bottom:
     - "Today · Lower", "9 of 9 sets logged", gold **2 PRs**
     - "‹weekday, date two days ago› · Short", "0 of 3 sets logged"
     - "… · Upper", "1 of 5 sets logged"
     - "… · Lower", "6 of 9 sets logged"
  3. Tap the back button "Today": you are back on Today. Open the list again and tap the **Body** tab: Body shows and the list is gone.
  4. Program tab: make a new program, or delete all days of this one, so Today shows "No active program yet…" or "This program has no days yet…". The Past workouts row is still there and opens the list. Undo the change afterwards. This step is optional.

### 2. "Tapping a row opens that session: every exercise with its sets, including skipped and unfinished ones."
- Code check: PASS
  - **Rows open the workout:** each row carries `data-open-session` (`past-workouts.js:87`) and is wired at lines 107-113.
  - **Detail view:** `renderSession` (lines 167-212) builds one block per planned item from `buildChunks(targetsSnapshot, sets sorted by order)`. That is the same counting the engine uses, so no set lands under the wrong exercise. Any rows beyond the plan go under "Other sets" (lines 175-176 and 194), so no row is ever hidden.
  - **Set states:** `setStateText` (lines 133-137) shows logged values, "Skipped" (cleared sets too) or "Not logged". "Not logged" hides the pre-filled values, as UX Q3 asked.
  - **Swapped-in sets:** a set whose exercise differs from the planned one shows "Name: value" (line 143).
  - **Missing exercise:** shows "Removed exercise" and the row can't be tapped (lines 147-149).
  - **Pills and reasons:** the detail repeats the row's pills plus one reason line each (`reasonsHtml` lines 116-131). The wording matches the UX review exactly.
  - **PR pill on the heading:** on the main block only (lines 180-184).
- Owner test:
  1. Past workouts → the two-days-ago **Lower**. You see:
     - title "Lower" and "‹date› · 6 of 9 sets logged"
     - the pill "Closed automatically" and the note "It was left with sets not logged, so it closed by itself after 12 hours. It still counts toward your week: 3 or more sets were logged."
     - **Back squat**: 3 rows "60 kg × 5"
     - **Weighted dip**: 3 rows "+10 kg × 5"
     - **Pull-up**: 3 rows "Not logged" in grey italics, with no numbers
     - every row has "Edit" on the right
  2. Back ("Past workouts") → **Today · Lower**. Back squat has a gold **PR** pill on its heading, and so does Weighted dip. Pull-up has none.

### 3. "I can edit or delete a set from there, and progression recalculates the same way it does when editing from an exercise's history."
- Code check: PASS
  - **Same edit page:** the edit page was moved as it was into `set-editor.js` (`renderSetEditor`, line 13). Exercise History (`exercise-history.js:20-30`) and Past workouts (`past-workouts.js:245-253`) both use this one page, so the Save, Mark skipped / not skipped and Clear set code is identical from both places.
  - **"Delete" = Clear set:** it calls `clearSet` (owner decision), so the row stays and nothing shifts.
  - **Recalculation:** there is no stored progression. The engine re-reads on every view, so an edit from either place has the same effect.
  - **Unlogged sets:** a set that was never logged gets the UX note (`set-editor.js:55-59`) and its own Clear set message (line 82).
  - **Resume bug fixed:** both edit writes pass `{ touch: false }` (`set-editor.js:67` and `:109`), and `db.js:253-254` honours it. Every `session.js` caller still bumps `modifiedAt`, because the default is `touch = true`.
  - **Error handling:** Save and Mark skipped now catch errors and show a `noticeSheet` with the UX wording, without leaving the page (lines 65-73 and 107-115).
  - **Back from the edit page:** the back button reads the day name. Returning re-reads the detail view, and going back to the list re-reads the list, so markers update.
- Owner test:
  1. Exercises → **Back squat**. Write down the Progression line ("Building · N of 3 clean sessions at …").
  2. Past workouts → **Today · Lower** → Back squat set 1. The "Edit set" page opens and its back button reads **Lower**. Change Reps to **3** → **Save changes**. You are back on the workout and set 1 reads "62.5 kg × 3".
  3. Exercises → **Back squat**: the clean-sessions count has dropped. Go back and set the reps to **5** again: the count returns to what you wrote down.
  4. Past workouts → two days ago · **Lower** → Pull-up set 1. The note says "This set wasn't logged. To log it, type what you did and tap Save changes…". Tap **Save changes**. The row now reads "Medium band × 5". Back to the list: this row says "7 of 9 sets logged" and still "Closed automatically". Go to Today: it still says **Start workout** (no Resume for Lower). This is the bug fix.
  5. Past workouts → **Today · Lower** → Pull-up set 3 → **Clear set** → **Clear set**. The row reads "Skipped". Back squat and Weighted dip are unchanged, and the list row still says **2 PRs**.
  6. Past workouts → two days ago · **Upper** → a Hollow hold "Not logged" row → **Clear set**. The message reads "This set from ‹date› was never logged. It will be emptied and kept as a skipped set." Tap **Cancel**.
  7. Exercises → **Back squat** → open a session → tap a set: the same Edit set page opens, with the back button reading **Back squat**. Mark skipped, then Mark not skipped, works as before.

### 4. "Sessions that closed automatically or have under 3 logged sets are visibly marked, so I understand why they don't count toward my week."
- Code check: PASS
  - **Which pill shows** (`past-workouts.js:70-83`):
    - **In progress**: shown alone while the workout is open.
    - **Nothing logged**: when 0 sets are logged; it replaces the other pills.
    - **Closed automatically**: when the workout is not open and still has unlogged, unskipped sets.
    - **Doesn't count · under 3 sets**: when `countsAsWorkout` is false.
  - **Same rule as the week strip:** `countsAsWorkout` is now the single rule in `progress.js:23-26`, and `loggedSessions` uses it (`progress.js:34`), so the list and the week strip can't disagree.
  - **Pill styles:** the outline style (`pill-line`) for the markers, gold only for PRs, and the plain pill for In progress, as UX item 3 says.
  - **Reason lines:** each comes with one line of explanation. Following the Gate 1 answer to plan Q2, an auto-closed workout with 3 or more sets says it **still counts**.
- Owner test (create T2 first, test data step 8):
  1. Reload. Past workouts:
     - **Today · Upper** (T2): only **In progress**
     - **Today · Lower**: **2 PRs**, no marker (one fewer logged set if you did criterion 3 step 5, which is still 8 of 9 and counts)
     - two days ago · **Short**: only **Nothing logged**
     - two days ago · **Upper**: **Closed automatically** and **Doesn't count · under 3 sets**
     - two days ago · **Lower**: only **Closed automatically**
  2. Open two days ago · **Upper**: two reason lines. The first says it closed by itself after 12 hours, without saying it still counts. The second says "A workout counts toward your week once 3 sets are logged (or every set, if the day has fewer than 3)."
  3. Go to Today. Today's dot is filled.
     - If today is **Wednesday to Sunday**, the dot for two days ago is filled too (Y1 counts).
     - If today is **Monday or Tuesday**, "two days ago" is last week, so its dot isn't in this week's strip. That is expected, not a bug.
  4. Optional: Resume T2 → log 2 more Bench press sets → ⋯ → **Finish workout**. In the list, Today · Upper now shows no "In progress" and no "Doesn't count".

### 5. "The docs describe the feature, and Story 3 is removed from the backlog."
- Code check: PASS
  - **`docs/backlog.md`:** the Story 3 section is deleted, and so is the "Editing an old set can reopen an abandoned workout" bug ("None open right now."). The Owner stories intro now says only Story 1 is left, and Story 1's criteria gain the Progress link.
  - **`docs/requirements.md`:** a new "Past workouts ✅" section with an Acceptance line. The Today and Exercise-history sections are updated.
  - **`docs/user-flows.md`:** Flow 1 item 2 and the new Flow 4 "Past workouts" steps.
  - **`docs/data-model.md`:** deleting a session, the two cases where set rows are removed, `touch: false`, and `isClearedSet` now living in `set-editor.js`.
  - **`docs/architecture.md`:** file layout, 8 sections, the navigation section, the rules exception, `gym-tracker-v7`.
  - **`docs/design-spec.md`:** §6 Today row, Past workouts, Workout detail, and the shared edit page.
  - **`CLAUDE.md`:** Current focus, both coding-standard bullets, and a decisions log entry.
  - **Stale text:** I searched the docs for leftovers (`renderEditSet`, the old "Only Erase all" sentence, old cache versions, "seven sections") and found none.
- Owner test: none needed (docs only). Optional: open `docs/backlog.md` and confirm there is no "Story 3" heading and that Story 1 has the Past workouts line.

## Rule checks
- **UX required changes all done:** yes. I checked items 1-13 one by one:
  - 1: error notices on the edit page
  - 2: row layout with the wrapping `.chips` line
  - 3: pill styles
  - 4: PR / level-up split
  - 5: rules for showing markers
  - 6: detail layout
  - 7: set states, with values hidden on "Not logged"
  - 8: heading PR pill
  - 9: "Removed exercise", not tappable
  - 10: unlogged warn-note
  - 11: third Clear set message
  - 12: "Delete this workout" (`btn-text ex-delete`, danger confirm, the four-part message, the failure notice)
  - 13: Today row on all three screens

  All the wording matches the UX review exactly. No `style.css` change was needed or made.
- **CLAUDE.md coding standards** (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok.
  - No `alert()` or `confirm()` anywhere. `confirmSheet` and `noticeSheet` are used, with details going to `console.error`.
  - Every write goes straight to Dexie (`updateSet`, `clearSet`, `deleteEmptySession`) and the screen then re-reads.
  - The only removal of set rows is the approved `deleteEmptySession` (`db.js:267-274`). It runs in one transaction and refuses if any set is `done`, so the guard sits in `db.js`, not only on screen.
  - `past-workouts.js` imports only `db.js`, `progress.js` (a helper, not a tab), `util.js`, `ui.js` and `set-editor.js`. `home.js` doesn't import the new module and gets a router callback instead.
  - `index.html` adds only an empty `<section>` and no script.
  - Reused helpers: `buildChunks`, `mainItemIndex`, `plural`, `humanDate`, `formatSet`, `isAddedLoad`, `lastActivityAt`, `isSessionOpen`. The new `findPrs` lives in `util.js`.
- **New files added to SHELL_FILES and CACHE_NAME bumped:** ok. `./set-editor.js` and `./past-workouts.js` are in `SHELL_FILES` (`sw.js:20-21`), and `CACHE_NAME` is `gym-tracker-v7` (`sw.js:4`).
- **Docs describe the new code; item removed from backlog:** ok (see criterion 5).
- **Only planned files were changed:** ok. All 17 changed files are listed in the plan. `progression.js` and `docs/progression-engine.md` are untouched, as planned.

## Questions / blockers
No blockers. Notes, not failures:

1. **Week-strip check on a Monday or Tuesday.** The plan's Step 4 test expects a filled dot for "two days ago". Today, 2026-12-28, is a Monday, so two days ago is last week's Saturday and won't show in this week's strip. The code is right; only the test expectation depends on the weekday. Recommendation: use the wording in criterion 4 step 3 above. If you want to see that dot this week, test on a Wednesday or later. Safe default: yes.
2. **Today tab stays highlighted while Past workouts is open.** `openPastWorkouts` hides the tab sections but doesn't clear the tab bar's highlight. Settings behaves the same way today (`openSettings`, `router.js:65-72`). Recommendation: leave it; the two views behave alike, and Story 1 may revisit it when Progress opens the list. Safe default: yes.
3. **Logged decision 3: "Delete this workout" also shows on an In-progress workout with 0 logged sets.** I confirmed it is safe: `deleteEmptySession` refuses if any set is logged, and after the delete Today simply stops offering Resume for it. Recommendation: keep it as built. Safe default: yes.
4. **Logging leftover sets on an old workout can change a progression note** (plan Risks). For example, logging all three Pull-up sets of the two-days-ago Lower makes that workout count for the engine on Pull-up. This is the "recalculates the same way" the story asks for. Recommendation: accept it. Safe default: yes.
5. **"Best at the time" PRs can move.** If you edit an older workout to a higher value, a newer workout's PR pill can disappear from the list, while the summary you saw when finishing it had the PR. Exercise History behaves the same way, and the two are written to stay in step (comment in `findPrs`). Recommendation: accept it. Safe default: yes.
6. **Pull-up in T1 shows no PR even after you log Y1's Pull-up set in criterion 3 step 4.** That is correct: the same value (Medium band × 5) is not better than before. If you type a higher value there, T1's Pull-up won't get a PR either, because it's no longer better. Mentioned so the test isn't misread. Safe default: yes.
