# UX review — workout-history (Past workouts)

Read: CLAUDE.md, story.md, plan.md, docs/design-spec.md (§1–§6), home.js, exercise-history.js, settings.js, ui.js (`confirmSheet`, `noticeSheet`), style.css (`lrow`, `pill*`, `hist-*`, `chips`, `btn-text`, `ex-delete`, `warn-note`, `note`, `empty-state`, `section-label`), and the confirm wording in workouts.js, exercises.js, body.js and session.js.

The plan is sound and reuses the right parts. Most items below fill in the layout and wording the plan left to the UX review. Every item fits inside an existing plan step. **No new CSS is needed** if the builder follows these items, so `style.css` stays untouched.

## Required changes (the builder must do these)

1. **Save changes and Mark skipped / not skipped get error handling (answer to plan Question 8 = yes).** Wrap both writes in try/catch. On failure: `console.error(err)`, show a `noticeSheet` with the wording below, stay on the edit page and don't call `onDone()`. — Plan step: 1 — Why: architecture.md ("Wrap writes the user triggers in try/catch and show a noticeSheet") and the design-spec Notice sheet rule. Clear set already does this.

2. **List row layout: markers go on their own line that can wrap. They don't go into the grey sub-line, and they don't sit on the right.** Each row is a `button.lrow.tap` (with `data-open-session` from Step 5) inside one `card list-card`, with the chevron (`span.more`) on the right like "Or pick another day". Inside `.tt`:
   - `.a` = `humanDate(date) · <day name>`, e.g. "Sun 20 Dec · Lower"
   - `.b` = sets logged, e.g. "6 of 9 sets logged"
   - then, only when the row has at least one pill: a `<span class="chips">` holding the pills in this order: gold PR pills, then "In progress", then "Closed automatically", then "Doesn't count · under 3 sets" or "Nothing logged".
   — Plan step: 3 (`.a`/`.b`) and 4 (pills) — Why: `.lrow .tt .b` is one line with an ellipsis. On a 360px phone "1 of 5 sets logged · Doesn't count · under 3 sets · Closed automatically" would be cut off, which hides exactly the markers criterion 4 asks for. Gold pills on the right would squeeze the date and day name. `.chips` already wraps (flex, gap 8px), so no CSS is needed.

3. **Marker pill styles (no new colours).** "In progress" = plain `pill` (forest-soft, the same signal as "current"). "Closed automatically", "Doesn't count · under 3 sets" and "Nothing logged" = `pill pill-line` (neutral outline). PR highlight = `pill pill-gold`. No clay anywhere on this screen except the delete button: these markers are facts, not warnings. — Plan step: 4 — Why: design-spec §2 (gold = earned only, clay = caution or destructive only) and §4 (Pill: `pill-gold` for PR / Level-up, `pill-line` for neutral tags).

4. **PR highlight: each PR exercise shows as either a PR or a level-up, never both (answers plan Question 6).** Count the PRs from `findPrs` that are not level-ups and the ones that are, then show up to two gold pills: "1 PR" / "2 PRs", and "Level-up" / "2 level-ups". Show neither when the count is 0. Example: a workout with Back squat PR, Dip PR and Pull-up level-up shows "2 PRs" and "Level-up". — Plan step: 4 — Why: this matches the decisions log ("one gold Level-up pill replaces PR (summary and Exercise History)"). One combined "3 PRs" would hide the level-up, which the app treats as its biggest moment.

5. **Rules for showing markers, as in the plan, plus one more:** "In progress" is shown alone, never next to "Doesn't count" or "Closed automatically". "Nothing logged" replaces every other marker. A workout that closed automatically **and** has 3 or more logged sets shows only "Closed automatically", and its reason line says it still counts (see Wording). Neither the pill nor the reason may say an auto-closed workout doesn't count unless `countsAsWorkout` is false. — Plan step: 4 (pills), 5 (reason lines) — Why: Today's week strip counts these workouts (plan Question 2). The list must not contradict the dots.

6. **Session detail layout.** Top to bottom:
   - `back-btn` "Past workouts"
   - `h-title` = day name
   - `h-sub` = "Sun 20 Dec · 6 of 9 sets logged"
   - the same `.chips` pill row as the list row (if any pills)
   - one `div.note` per marker reason (wording below)
   - then one block per planned exercise: a `section-label` with the exercise name as the heading, then one `card list-card` holding that block's `hist-set` buttons (number badge `.sn` counting 1…n inside the block, value `.hs-val`, and "Edit" `.hs-edit`)
   - the extra-rows block, if any, uses the heading "Other sets".
   — Plan step: 5 — Why: it reuses `section-label`, `card list-card` and `hist-set` exactly as Exercise History does. The tap targets are already ≥ 44px (`hist-set` min-height `var(--tap)`).

7. **Set row states in the detail view.**
   - Logged: `formatSet(…, { added })`, plus ` · “note”` if there is a note (the same as Exercise History).
   - Skipped (cleared sets too): `class="hist-set skipped"`, text "Skipped", plus the note if any.
   - Not logged (not done, not skipped): also `class="hist-set skipped"` (italic, grey), text **"Not logged"**, **without** the pre-filled values.
   - Swapped-in set: the set's own exercise name, a colon, then its state, e.g. "Ring row: 60 kg × 8", "Ring row: Skipped", "Ring row: Not logged".
   - Every row keeps "Edit" on the right.
   — Plan step: 5 — Why: showing pre-filled numbers on a set that was never done would make it look logged. That's a real misreading risk on a screen whose whole point is fixing mistakes.

8. **PR / Level-up pill on the exercise heading in the detail view (yes to the plan's optional item).** After the exercise name in that block's `section-label`, add a gold `pill pill-gold` reading "PR", or "Level-up" for a level-up (never both). — Plan step: 5 — Why: without it, "2 PRs" on the list row can't be traced to anything once you open the workout. The data is already in `findPrs`.

9. **An exercise that is no longer in the library.** If a block's planned exercise (or a swapped-in set's exercise) can't be found, the heading reads "Removed exercise". Its rows show their state ("Not logged", "Skipped") but are plain, non-tappable `div.hist-set` with no "Edit". — Plan step: 5 — Why: `renderSetEditor` calls `onDone()` straight away when the exercise is missing, so a tappable row would look broken: you tap and nothing happens.

10. **Edit page for a set that was never logged.** In `set-editor.js`, when the set is not done and not skipped, the `warn-note` shows the unlogged-set text below instead of "Editing this may change the progression note for this exercise.". Keep the title "Edit set", the fields and the pills as they are. — Plan step: 5 — Why: Save changes logs the set as done with whatever is in the boxes. Without a note, the pre-filled numbers look like what you did.

11. **Clear set: a third message for a set that was never logged,** exactly as worded below. — Plan step: 5 — Why: the current text ("This skipped set…") would be false.

12. **Delete button: clay text button at the bottom of the detail view,** `button.btn-text.ex-delete` (the same style as "Delete this day" and "Delete exercise"), shown only when 0 sets are logged. It opens `confirmSheet({ danger: true })` with the wording below. On success go back to the list. On failure show the notice below and stay on the detail view. — Plan step: 6 — Why: design-spec §4 (destructive = clay, Confirm sheet says what will be lost) and the existing delete pattern.

13. **Today entry row:** a `card list-card` with one `button.lrow.tap` and a chevron, placed right after the Last workout card (before the "no muscle group" card) on the main Today screen. Put the same card after the `empty-state` on the "No active program" and "no days yet" screens. It is always shown. When there are no workouts, the list's own empty state explains why. — Plan step: 3 — Why: it uses the same pattern as the untagged card (design-spec §6 Today) and is one tap away. It sits below the hero and week strip, so nothing moves on the path to Start workout.

## Optional suggestions (the builder ignores these unless the owner says yes)

1. A small `style.css` rule giving the row's pill line a 4px top margin (the `.tt` gap is 2px, so the pills sit close to "6 of 9 sets logged"). — Why: a touch more breathing room. It works fine without it.
2. Month headings in the list ("December 2026", as `section-label`s) once there are many rows. — Why: easier to scroll a year of workouts. Not needed for a first version.
3. The fallback name for a workout whose day was deleted could be "Deleted day" instead of "Workout". — Why: clearer. But "Workout" matches `getLastWorkout`, so only change both together.
4. The existing Clear set messages say "from Today" with a capital T, because `humanDate` returns "Today". Lower-casing "Today"/"Yesterday" inside sentences (as `lastDoneText` in home.js does) would read better. — Why: polish only. It affects messages that already exist.
5. The edit page's button could read "Log set" instead of "Save changes" for a set that was never logged. — Why: says what will happen. But it would break "matches existing labels", so the plan's choice is fine.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The session screen is untouched. The Today row sits below the hero and week strip.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, once items 2–4, 6–8 and 12 are followed. Only existing classes are used. Gold only for PRs and level-ups, clay only for delete.
- Empty, error and offline states covered: ok, once items 1 and 12 are followed. Empty list wording is below. Everything is local, so offline behaves the same (the new files go into `SHELL_FILES`, per the plan).
- Reduced-motion respected for any animation: ok. The only motion is the existing `replayAnimation(section, 'fade-in')` and press feedback, which the global reduced-motion rule already covers.
- Wording is plain and matches existing labels: ok. It reuses "Skipped", "Edit", "Save changes", "Mark skipped", "Clear set", "Cancel", "Nothing was changed. Please try again.", and "Edit set".

## Wording
Use exactly. `‹…›` = filled in by code. `plural()` from util.js handles 1 vs many.

**Today entry row** (home.js)
- Line 1 (`.a`): `Past workouts`
- Line 2 (`.b`): `See and fix any workout`

**Past workouts list** (past-workouts.js)
- Back button: `Today`
- Title (`h-title`): `Past workouts`
- Sub-line (`h-sub`), only when there is at least 1 workout: `‹plural(n, 'workout')› · tap one to see and fix its sets` → e.g. "12 workouts · tap one to see and fix its sets"
- Empty state (`empty-state`, no sub-line): `No workouts yet. Start one from Today and it will show up here.`
- Row `.a`: `‹humanDate(date)› · ‹day name›` → "Sun 20 Dec · Lower", "Today · Upper"
- Row `.b`: `‹done› of ‹plural(planned, 'set')› logged` → "6 of 9 sets logged", "0 of 3 sets logged", "1 of 1 set logged"
- Day-name fallback when the day no longer exists: `Workout`
- Pills:
  - `1 PR` / `‹n› PRs` (gold)
  - `Level-up` / `‹n› level-ups` (gold)
  - `In progress` (plain pill)
  - `Closed automatically` (outline)
  - `Doesn't count · under 3 sets` (outline)
  - `Nothing logged` (outline)

**Workout detail** (past-workouts.js)
- Back button: `Past workouts`
- Title: `‹day name›`
- Sub-line: `‹humanDate(date)› · ‹done› of ‹plural(planned, 'set')› logged` → "Sun 20 Dec · 6 of 9 sets logged"
- Reason lines (`div.note`, one per marker shown, in this order):
  - In progress: `This workout is still open. It closes when you tap Finish workout, or by itself after 12 hours without a logged set.`
  - Closed automatically, and it counts: `It was left with sets not logged, so it closed by itself after 12 hours. It still counts toward your week: 3 or more sets were logged.`
  - Closed automatically, and it doesn't count: `It was left with sets not logged, so it closed by itself after 12 hours.` (the next line explains the count)
  - Doesn't count: `A workout counts toward your week once 3 sets are logged (or every set, if the day has fewer than 3).`
  - Nothing logged: `No set was logged in this workout. It doesn't count toward your week, and you can delete it below.`
- Exercise heading: `‹exercise name›`, plus gold pill `PR` or `Level-up` when it applies
- Missing exercise heading: `Removed exercise`
- Extra-rows heading: `Other sets`
- Set row values: logged = `formatSet(…)` (+ ` · “‹note›”`); `Skipped`; `Not logged`; swapped-in = `‹exercise name›: ‹value / Skipped / Not logged›`
- Set row action: `Edit`
- Edit page back button (from here): `‹day name›`

**Delete button and confirm** (only when 0 sets are logged)
- Button: `Delete this workout`
- Confirm title: `Delete this workout?`
- Confirm message, built from four parts joined by a space:
  1. `Nothing was logged, so no progress is lost.`
  2. With no notes: `This workout and its ‹plural(n, 'planned set')› are removed for good.` With notes on any of its sets: `This workout, its ‹plural(n, 'planned set')› and ‹plural(k, 'note')› are removed for good.`
  3. If the day still exists: `Your ‹day name› day stays in your program.` (left out when the day was deleted)
  4. `This can't be undone.`
  → e.g. "Nothing was logged, so no progress is lost. This workout and its 3 planned sets are removed for good. Your Short day stays in your program. This can't be undone."
- Confirm button: `Delete workout` (danger)
- Cancel button: `Cancel`
- Failure notice: title `Couldn't delete this workout`, message `Nothing was changed. Please try again.`

**Edit set page** (set-editor.js)
- `warn-note` on a set that was never logged (not done, not skipped): `This set wasn't logged. To log it, type what you did and tap Save changes; this may change the progression note. To leave it out, tap Mark skipped.`
- (Unchanged: "Editing this may change the progression note for this exercise." for logged and skipped sets; the cleared-set note.)
- Save changes failure notice: title `Couldn't save that set`, message `Nothing was changed. Please try again.`
- Mark skipped / Mark not skipped failure notice: title `Couldn't update that set`, message `Nothing was changed. Please try again.`
- Clear set confirm, third message (set never logged): `This set from ‹when› was never logged. It will be emptied and kept as a skipped set.` followed, only if the set has a note, by ` Its note is removed for good.` (Title "Clear this set?", button "Clear set", Cancel, danger: unchanged. "This can't be undone." is left out on purpose: nothing real is lost, and the set can still be logged later through Save changes.)

**design-spec.md §6 (for the final step), suggested text**
- Today: "**Past workouts** card: one tappable list row after Last workout (also on the no-program and no-days screens), "Past workouts" / "See and fix any workout", chevron. Opens the Past workouts view."
- History & body: "*Past workouts* (full-screen, back → whoever opened it): title, "N workouts · tap one to see and fix its sets", one card of rows, newest first: "Sun 20 Dec · Lower" / "6 of 9 sets logged", then a wrapping pill line: gold "2 PRs" / "Level-up", forest-soft "In progress", outline "Closed automatically", "Doesn't count · under 3 sets", "Nothing logged". Empty: "No workouts yet…". *Workout detail:* back "Past workouts", day name, date · sets logged, the same pills with a one-line reason each, then per exercise a section label (gold PR / Level-up pill when set) and a card of `hist-set` rows (value, "Skipped", or "Not logged"; swapped sets name their exercise), tap to edit with the shared edit page. "Delete this workout" (clay text) only when nothing was logged."

## Questions / blockers
1. **PR highlight split into "PRs" and "level-ups" (Required 4) instead of the plan's single count that includes level-ups.** — Recommendation: split. It matches the summary and Exercise History rule that a level-up replaces the PR pill, and a level-up is the app's headline moment, so it shouldn't disappear into a number. `findPrs` already returns `levelUp`, so the code is just as simple. — Safe default: yes
2. **Back button label when Story 1 opens the list from Progress.** This review hard-codes "Today" because the plan's `renderPastWorkoutsScreen(onBack)` takes no label. — Recommendation: leave it as "Today" now. Story 1 adds a back label next to `openPastWorkouts('progress')` so the button reads "Progress". Nothing in this feature needs to change. — Safe default: yes
3. **"Not logged" rows hide their pre-filled values (Required 7).** — Recommendation: hide them. Grey italic "Not logged" can't be mistaken for work you did. The values are still in the edit page's boxes, and the unlogged-set note there (Required 10) explains them. — Safe default: yes
