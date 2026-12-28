# QA report — muscle-groups — round 1

Overall: PASS

All 7 acceptance criteria pass on a code read. No rule or architecture failures. The lead's decisions 1–5 (`decisions.md`) are treated as approved behaviour, and the code matches each of them.

## Test data (do this first)
The local copy (http://localhost:8000) starts empty. The code is finished, so you make untagged exercises with the finished app by leaving some import rows on "Pick muscle".

1. In Terminal, in the app folder: `python3 -m http.server 8000`. Open http://localhost:8000 and **reload twice** (the offline cache shows a change only on the second reload). If you used this local copy before and it has data: gear → Erase all my data, then reload twice.
2. Welcome screen → **Paste my own plan** → paste exactly this:
   ```
   DAY 1 – Test
   Chin-up | 3x8 | BW | 90s
   Pullover | 3x10 | 20 kg | 60s
   Bench press | 3x5 | 60 kg | 2 min
   Overhead press | 3x5 | 40 kg | 2 min
   DB press | 3x8 | 20 kg | 90s
   Leg press | 3x10 | 100 kg | 90s
   Hanging leg raise | 3x8 | BW | 60s
   Chest-to-wall handstand | 3x30s | BW | 60s
   Face pull | 2x15 | 10 kg | 60s
   Lying leg curl | 2x10 | 36 kg | 90s
   Wall weight shifts | 3x8/side | BW | 60s
   Back squat | 4x5 | 50 kg | 2 min
   ```
   → **Read my plan**. Do criteria 1, 2 and 4 below on this screen **before** you save. Leave **Pullover**, **DB press** and **Wall weight shifts** on "Pick muscle", then tap **Save as new program**.
3. **Log a workout with an untagged exercise:** Today → **Start workout** → log two sets of **Pullover** (and one of Chin-up if you like) the normal way → ⋯ → **Finish workout** → back to Today. This is the history that must stay untouched (criterion 3).
4. Note Pullover's history now: Exercises → **Pullover** → write down its sets (dates, weights, reps) and the progression line. Go back to Today.

You now have 3 untagged exercises (Pullover, DB press, Wall weight shifts). One of them has logged history.

## Acceptance criteria

### 1. "On the import review screen, each new exercise shows a suggested muscle group based on its name (e.g. "Weighted pull-up" → Back, "Back squat" → Legs). Exercises it can't place show "Pick muscle.""
- Code check: PASS. `plan-import.js:654-691`: `MUSCLE_RULES` follows the plan's table in order, `hasPhrase` matches whole words with an optional `s`/`es` on the last word, and `suggestMuscle` returns a `MUSCLES` value or `null`. `plan-import-screen.js:503-506` `muscleFor()` uses the owner's choice if there is one, otherwise the suggestion. `resolve()` (`:516`) sets `muscle = match ? null : muscleFor(it.name)`. The row tag at `:363` reads `` `New · ${escapeHtml(r.muscle ?? 'Pick muscle')}` ``, and matched rows are unchanged. The gold bar (`pi-row-q`, `:358`) depends only on `r.questions`, so "Pick muscle" is not counted as a question.
  - I traced the plan's expected list through the rules: Chin-up → Back, Pullover → none, DB press → none, Overhead press → Shoulders, Leg press → Legs, Hanging leg raise → Core, Chest-to-wall handstand → Shoulders, Face pull → Shoulders, Lying leg curl → Legs, Wall weight shifts → none, Weighted pull-up → Back, Back squat → Legs, Single-leg calf raise → Legs (not Core: "leg" and "raise" aren't next to each other), Freestanding kick-ups → Shoulders, Body rows → Back. All match.
- Owner test: on the review screen from Test data step 2, each row's small tag should read: Chin-up "New · Back", Pullover "New · Pick muscle", Bench press "New · Chest", Overhead press "New · Shoulders", DB press "New · Pick muscle", Leg press "New · Legs", Hanging leg raise "New · Core", Chest-to-wall handstand "New · Shoulders", Face pull "New · Shoulders", Lying leg curl "New · Legs", Wall weight shifts "New · Pick muscle", Back squat "New · Legs". The "Pick muscle" rows have no gold bar on the left, and the top shows no question for them. Optional: open http://localhost:8000/plan-import-test.html. It has a new Muscle column, the summary line shows the same numbers as before, and "Wall weight shifts" shows "—".

### 2. "I can change the suggestion in one tap, choosing from the app's existing muscle list."
- Code check: PASS. Per Gate 1 Q2, "one tap" means a chip in the row's sheet. `plan-import-screen.js:456-464` adds a "Muscle" field below Mode with one chip per `MUSCLES` entry. The current muscle is `on`, and none is `on` when it's null. `:478-484`: a tap writes `draft.muscleByName[key]`, highlights only that chip and switches the hint (decision 2). `save()` passes `muscle: r.muscle` (`:525`), and `db.js:64` saves `muscles: ex.muscle ? [ex.muscle] : []`. A library match gets disabled chips showing its own muscle and the UX hint (`:439`, `:459-462`). Renaming carries a chosen muscle to the new name (`:493`).
- Owner test (same review screen, before saving):
  1. Tap the **Bench press** row. The sheet shows "Muscle" with Chest · Back · Shoulders · Arms · Legs · Core · Full body. Chest is highlighted, and the hint says "Main muscle worked. Applies to every line with this name."
  2. Tap **Shoulders**. It highlights straight away and Chest turns off. Tap **Done**. The row now reads "New · Shoulders".
  3. Open Bench press again, tap **Chest**, then Done, to put it back.
  4. Tap **Pullover**. No chip is highlighted, and the hint says "Not sure? Leave it. The exercise still saves, and you can tag it later." Close it without tapping a chip (it must stay on "Pick muscle" for the test data).

### 3. "Exercises already imported without a muscle group get a one-time prompt to tag them. Their logged history is untouched."
- Code check: PASS. `home.js:143-148` reads `getUntaggedExercises()` with the other data, and `:173` shows the card only when the count is above 0. `muscle-tagging.js:15-17` filters with `isUntagged` (`util.js:7-9`). The only write is `updateExercise(id, { muscles: [m] })` (`muscle-tagging.js:48`), which is `db.exercises.update(...)` (`db.js:131-133`). No session, set or workout row is written, so set `modifiedAt` and the 12 h open-session rule can't change. The exercise's own `modifiedAt` is bumped, but nothing reads it.
- Owner test:
  1. Today, after Test data. A card between "Last workout" and "Or pick another day" reads "3 exercises have no muscle group" / "Tap to tag them".
  2. Tap it. A sheet "Tag muscle groups" lists DB press, Pullover and Wall weight shifts (A→Z), each with 7 chips and none highlighted.
  3. Tap **Back** on Pullover. It highlights.
  4. Tap Done. The card now says "2 exercises have no muscle group".
  5. Exercises → **Pullover**: the sets and progression line are exactly as you wrote them down in Test data step 4. Edit exercise shows Primary muscle **Back**.
  6. Today's hero says "Start workout", not "Resume workout" (the finished workout did not reopen).

### 4. "Untagged exercises still save; they just show as "Untagged" in Story 1."
- Code check: PASS. `collectQuestions()` is unchanged, so `save()` (`plan-import-screen.js:509`) isn't blocked by a missing muscle. `db.js:64` saves `[]` for those exercises. `exercises.js:318` saves `muscles: muscle ? [muscle] : []`, so the form never blocks either. The "Untagged" label itself belongs to Story 1 (out of scope). `isUntagged` is ready for it.
- Owner test: in Test data step 2, with three rows left on "Pick muscle", **Save as new program** is tappable and saves, and you land on Today. Exercises tab: Pullover and DB press show just "Weighted" (no trailing dot). Bench press shows "Weighted · Chest".

### 5. "Opening an untagged exercise in **Edit exercise** no longer pre-selects Chest: it shows an empty "Pick muscle" choice, so saving it for another reason doesn't silently tag it."
- Code check: PASS. `exercises.js:171` has `const pickMuscle = !existing || isUntagged(existing);`. `:191` adds `<option value="" selected>Pick muscle</option>`, and no other option is selected for an untagged exercise. `:318` keeps `[]` when it's saved with the empty value. Tagged exercises get no placeholder. New exercises also start on "Pick muscle" (Gate 1 Q4).
- Owner test:
  1. Exercises → **Wall weight shifts** → **Edit exercise**. Primary muscle shows "Pick muscle", not Chest.
  2. Add " 2" to the name → **Save exercise** → Edit exercise again. It still shows "Pick muscle". Remove the " 2" and save.
  3. Open **Bench press** → Edit exercise. It shows Chest, and "Pick muscle" is not in the list.
  4. Exercises → **New exercise**. Primary muscle starts on "Pick muscle". Make one called "Test thing" and save it without picking. Today's card count goes up by one.

### 6. "The one-time prompt is a card on Today ("3 exercises have no muscle group — tag them") that opens a quick tagging sheet and disappears once none are left. Settings → Check my library also has a line for it, so it can be found later."
- Code check: PASS.
  - Card: `home.js:71-81` uses the UX wording with has/have and it/them. It sits after Last workout and before "Or pick another day" (`:172-174`). It isn't shown on the no-program / no-days screens (`:122-141`). Closing the sheet re-renders Today (`:190-192`, `justFinished: false` per decision 4), so the count drops or the card goes.
  - Sheet: `muscle-tagging.js:19-37` follows UX Required 3: sheet note, `check-item` rows, `check-done` just above the Done button when nothing is left untagged, and Done always shown. The rows stay in the list, and the scroll position is kept (`:44-49`). Errors use `noticeSheet` (`:51-53`).
  - Settings: `settings.js:103-112` has sub-line "Nothing changes until you tap a button.", then the "No muscle group · N" section first (under the convert banner, decision 5), with **Tag muscle groups** + note, or "None — every exercise has a muscle group." (`:135-140`). The button opens the same sheet, and `onClose` re-renders the page (`:143-145`). The main Settings note is updated (`:39`).
- Owner test:
  1. Today → gear → **Check my library**. The first section reads "No muscle group · 3" (DB press, Wall weight shifts, Test thing) with a **Tag muscle groups** button.
  2. Tap it: the same sheet as on Today. Tag DB press **Chest**. Tag Wall weight shifts **Core**, then tap **Shoulders** on it (a mis-tap fix: Shoulders stays on). Tag Test thing **Arms**.
  3. After the last one, a green "All tagged. Every exercise here has a muscle group now." line appears above Done, and the rows are still visible.
  4. Tap Done. The section now reads "No muscle group · 0" / "None — every exercise has a muscle group." with no button. The rest of Library check looks as before.
  5. Back → Settings: the note under Check my library reads "Finds exercises with no muscle group, and bodyweight exercises saved as "Weighted". Opening it changes nothing."
  6. Back to Today: the card is gone.
  7. Offline: stop the server (Ctrl-C), reload twice. The app still opens. (To see the card offline, restart the server first, make one untagged exercise via New exercise, then stop it again and reload twice.)

### 7. "One primary muscle per exercise, from the existing list (Chest, Back, Shoulders, Arms, Legs, Core, Full body). The docs describe the feature, and Story 4 is removed from the backlog."
- Code check: PASS. Every write is one muscle: `[ex.muscle]` in `db.js:64`, `[muscle]` in `exercises.js:318`, `[chip.dataset.muscle]` in `muscle-tagging.js:48`. The only choices come from `MUSCLES`, and `suggestMuscle` checks `MUSCLES.includes` (`plan-import.js:690`). Docs: data-model, requirements, user-flows, design-spec, architecture (file layout, `isUntagged`, cache v5) and CLAUDE.md (Next + decisions log) all describe the code as built. The Story 4 section is deleted from `docs/backlog.md`. The intro order is now 2 → 3 → 1. Story 1's Muscle list note mentions `isUntagged`. Two Housekeeping items were added (library-check comment, decision 3's form glitch).
- Owner test: in any tagging sheet or import sheet you can pick only one muscle at a time, and the seven names are exactly the list above. Optional: open `docs/backlog.md`. There is no "Story 4" heading.

## Rule checks
- UX required changes all done: yes. R1 is the `New · <Muscle>` tag with no gold bar. R2 is the Muscle field with its 3 hints. R3 is the sheet layout, Done always shown, no suggestion hint and scroll kept. R4 is the `card list-card` row in the right place with neutral classes. R5 is the section first, the new sub-line and the new main note. R6 is the error notice wording. All wording matches ux-review.md.
- CLAUDE.md coding standards: ok. Helpers are reused (`openSheet`, `noticeSheet`, `modeIconHtml`, `icon`, `plural`, `escapeHtml`, `updateExercise`). There is no `alert()`/`confirm()` (grep: only ui.js comments). Every tag tap writes straight to Dexie and then re-reads (`muscle-tagging.js:45,55`). The import draft is the approved in-memory exception. No Set row is touched. Main tabs don't import each other: `muscle-tagging.js` imports only `db.js`, `util.js` and `ui.js`, and both `home.js` and `settings.js` import it. No inline scripts were added to the app. `plan-import-test.html` is the existing dev page with its own module script and isn't loaded by the app.
- New files added to SHELL_FILES and CACHE_NAME bumped: ok. `sw.js:4` is `gym-tracker-v5`, and `sw.js:29` has `'./muscle-tagging.js'`.
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. All 17 files are in the plan's lists, and `style.css` was not needed. All classes used exist: `check-item`, `check-head`, `check-name`, `check-done`, `sheet-note`, `list-card`.

## Questions / blockers
No blockers. Notes only:
1. **The Today card counts every untagged exercise in the library**, not just the active program's, so an old inactive program's or a hand-made one counts too. Recommendation: keep it. It matches "exercises already imported without a muscle group" and Story 1 needs every exercise tagged. Safe default: yes.
2. **Once tagged, an exercise can't go back to "untagged".** Edit exercise has no "Pick muscle" choice for a tagged exercise (UX design), and the import sheet has no un-pick (UX optional 1, not accepted). Recommendation: accept. A wrong muscle is fixed by picking the right one. Safe default: yes.
3. **A failed tag write closes the tagging sheet** (the notice sheet replaces it). Today or Library check still re-renders, so nothing is lost. This is the accepted risk in plan.md. Recommendation: accept. Safe default: yes.
4. **Re-tapping the muscle that's already on** in the tagging sheet writes again (same value, new exercise `modifiedAt`). Nothing reads exercise `modifiedAt`, so this is harmless. Recommendation: leave it. Safe default: yes.
5. **Small doc wording:** `docs/data-model.md` says tagging from "Edit exercise writes only the exercise's `muscles`". Edit exercise saves the whole form (name, mode etc.), still only on the exercise. It's not wrong in the way that matters (no session or set writes). Recommendation: leave it, or reword in a later docs pass. Safe default: yes.
