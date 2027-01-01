# UX review — mode-change-targets

Read: `CLAUDE.md`, `story.md`, `plan.md`, `docs/design-spec.md` (Confirm sheet, Notice sheet, New/edit exercise, Day editor), `mockups.html` (New / edit exercise frame), `exercises.js` (`renderForm`, `handleSave`, `handleDelete`, the Add common exercises confirm), `ui.js` (`openSheet`, `confirmSheet`, `noticeSheet`), `workouts.js` (`itemRowHtml`), `util.js` (`targetText`, `loadText`, `modeLabel`, `plural`), `programs.js` (`switchTo`, the closest existing non-danger confirm).

Notes on the current look that affect the wording:
- `confirmSheet` shows `message` as **one escaped paragraph** (`<p class="sheet-msg">`). No line breaks, bullets or bold survive. So the day list has to be written inline in the sentence, and it has to stay short.
- A weighted entry at 0 kg reads "3 × 8" on the day row (no "@ 0 kg"), so the sheet must not promise "@ 0 kg". It says "8 reps, no weight" instead.
- The `sets` count is kept per entry, so the sheet describes only the reps / seconds and the level, never "3 ×".

## Required changes (the builder must do these)
1. **Cancel leaves the form exactly as it is.** When the confirm sheet resolves `false` (Cancel button, backdrop tap, Escape or swipe down), `handleSave` just returns. It must not call `renderForm()`, `leaveForm()` or `openForm()`. A redraw would reset the Weight increment select to the saved value (`weightedFieldsHtml` reads `existing.increment`, not a module `let`) and lose what was picked. Name, muscle, mode and levels are already kept in module `let`s, so doing nothing keeps everything. — Plan step: 2 — Why: plan Question 4 (stay on the form with typed values kept); `CLAUDE.md` "Every write goes straight to Dexie", so nothing may be half-saved on Cancel.
2. **The day list is capped.** List every day when there are 6 or fewer. When there are more than 6, list the first 5 and then "and N more" (N = the rest). A day that plans the exercise twice is listed once. Order: the active program's days first, in the order the Program tab shows them, then other programs' days (newest start date first, like Other programs), each in its own day order. — Plan step: 2 — Why: `confirmSheet` is one paragraph. With 6+ days across programs, an uncapped list pushes the buttons off a phone screen and buries what matters (the mode and the target reset). This follows the Add common exercises confirm, which also caps its name list.
3. **Program names only where needed, written per day in brackets.** A day in the active program shows only its name ("Day A"). A day in any other program shows "{day} ({program})", e.g. "Day B (Program 2)". This also covers two listed days that share a name in different programs. — Plan step: 2 — Why: plan Step 2 says to show the program when a day isn't in the active program or two days share a name. One rule per day is simpler to read than grouped lists joined by semicolons.
4. **Any failure in the mode-change branch shows the failure notice and keeps the form.** That includes the read of days/programs before the sheet opens as well as the save. After the notice the form stays open with the typed values (no redraw, same as Cancel). Detail goes to `console.error` only. — Plan step: 2 — Why: today `handleSave` has no error handling. If the extra read fails, Save would silently do nothing. `CLAUDE.md`: errors use `noticeSheet`, detail to console only.
5. **The confirm is not danger and uses the exact wording below.** Call `confirmSheet` without `danger: true`, with the title, message, `confirmLabel` and `cancelLabel` from the Wording section, built word for word. The rep-range sentence appears only under its condition. — Plan step: 2 — Why: design-spec Confirm sheet (clay only for destructive; nothing is deleted here); the architect left the wording to UX.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. If the `db.js` guard refuses because a set row appeared meanwhile (e.g. a workout was started in another tab), show a separate notice: title "Can't change the mode now", message "{Exercise} now has sets in a workout, so its mode is locked. Nothing was changed." Then redraw the form so the chips show as locked. — Why: "Please try again" would just fail again. This case is very rare, so the general notice is acceptable.
2. After a confirmed change, no success notice. Going back to the list (or history) as today is enough. The change is visible in the day rows. — Why: an extra OK tap adds friction for no information. (This is what the plan already does; noted so no one adds one.)

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. This is a settings-type edit, never mid-workout. It adds one tap, only when the mode actually changes on a planned exercise.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, with required changes 2, 3 and 5 (standard `confirmSheet`, not danger; standard `noticeSheet` for failure; no new CSS).
- Empty, error and offline states covered: ok, with required change 4. Everything is local, so offline behaves the same. "Empty" = the exercise is in no day: no sheet, same as today (criterion 4).
- Reduced-motion respected for any animation: ok. No new motion, only the usual sheet slide.
- Wording is plain and matches existing labels: ok, with the wording below. It uses the on-screen mode names from `modeLabel` ("Weighted", "Bodyweight ladder", "Skill-hold"), "Cancel", "Program tab", "Past workouts", and the day editor's "Top of rep range" idea in plain words.

## Wording
Exact text. `{…}` are filled in as described; everything else is literal. Straight apostrophes and quotes as in the existing code; "×" and "–" are not used in this sheet except inside the example "8–12".

### Confirm sheet (Edit exercise → Save exercise, only when the mode changed and at least one day plans the exercise)
- **Title:** `Change {exercise} to {new mode}?`
  - `{exercise}` = the name as typed in the form (the name being saved).
  - `{new mode}` / `{old mode}` = `modeLabel(...)`: `Weighted`, `Bodyweight ladder` or `Skill-hold`.
- **Message** (one paragraph, the sentences joined by single spaces):
  1. Day sentence:
     - One day: `{exercise} is planned in {day}.`
     - Several days: `{exercise} is planned in {N} days: {day list}.`
  2. `Changing it from {old mode} to {new mode} gives it a new starting target in {that day | each of those days}: {start}.` Use "that day" for one day and "each of those days" for several.
  3. `The number of sets, the rest time and any note stay as they are.`
  4. Only when at least one rewritten entry has a top of rep range (`repsMax`) or a weight label (`loadNote`): `Any rep range (like 8–12) or weight label (like "per hand") is cleared.`
  5. `You can adjust it afterwards by tapping the day in the Program tab.`
  6. `Past workouts aren't changed.`
- `{start}` by the new mode (level = the first level of the ladder being saved, as typed):
  - Weighted: `8 reps, no weight`
  - Bodyweight ladder: `5 reps at {first level}`
  - Skill-hold: `20-second holds at {first level}`
- `{day}` = the day name; for a day not in the active program, `{day name} ({program name})`.
- `{day list}` (see required changes 2 and 3):
  - 2 days: `{a} and {b}`
  - 3–6 days: `{a}, {b}, … and {last}` (commas, then "and" before the last; no comma before "and")
  - 7+ days: the first 5 joined with commas, then ` and {N - 5} more`, e.g. `Push A, Pull A, Legs A, Push B, Pull B and 3 more`
  - `{N}` in the day sentence is always the full count of days (e.g. "8 days"), even when the list is cut.
- **Confirm button:** `Change mode`
- **Cancel button:** `Cancel`
- Not danger (primary forest button, soft Cancel).

Examples of the full message:
- One day, weighted → ladder, with a range: "Test Raise is planned in Day A. Changing it from Weighted to Bodyweight ladder gives it a new starting target in that day: 5 reps at Easy. The number of sets, the rest time and any note stay as they are. Any rep range (like 8–12) or weight label (like "per hand") is cleared. You can adjust it afterwards by tapping the day in the Program tab. Past workouts aren't changed."
- Two days across programs, hold → weighted, no range: "Test Hold is planned in 2 days: Day A and Day B (Program 2). Changing it from Skill-hold to Weighted gives it a new starting target in each of those days: 8 reps, no weight. The number of sets, the rest time and any note stay as they are. You can adjust it afterwards by tapping the day in the Program tab. Past workouts aren't changed."
- Eight days: "Pull-up is planned in 8 days: Push A, Pull A, Legs A, Push B, Pull B and 3 more. Changing it from Weighted to Bodyweight ladder …"

### Failure notice (reading the days failed, or the save failed and was rolled back)
- **Title:** `Couldn't save the exercise`
- **Message:** `Nothing was changed. The exercise and its days are exactly as they were. Please try again.`
- Button: `OK` (built into `noticeSheet`).

### Unchanged
- The lock note, the "Editing this won't change any past logged sets." note, "Save exercise", "Cancel" and "Delete exercise" on the form are not changed this round (see Question 3).
- No sheet and no new text when the mode is unchanged, or when the exercise is in no day.

## Questions / blockers
1. **Cap on the day list: all up to 6, otherwise the first 5 and "and N more".** — Recommendation: yes. It keeps the sheet to one phone screen with the buttons visible, the full count is still stated, and it matches the Add common exercises list. Showing every day would only matter if you need to check each one, and the Program tab shows the result straight after. — Safe default: yes.
2. **The "rep range or weight label is cleared" sentence only when an entry actually has one.** — Recommendation: yes, conditional. Saying "cleared" when there's nothing to clear is confusing, and most entries built in the day editor have neither. The check is a simple look at the entries being rewritten, inside Step 2. — Safe default: yes.
3. **Plan Question 6: the lock note says "logged sets" but counts every set row (skipped and not yet logged too).** — Recommendation: not in this round (it isn't broken, just imprecise). Add a backlog Housekeeping item: change the note to "Mode is locked because this exercise has been in a workout." (no count, true for logged, skipped and unlogged rows alike), and align `requirements.md` and `user-flows.md` Flow 9 item 5 to "locked once the exercise has been in a workout". Today "has 9 logged sets" on an exercise you never actually logged is misleading, and a friend might think data is missing. — Safe default: yes (leaving it changes nothing that works today).
4. **Plan Question 4 (Cancel).** — Recommendation: agree. Stay on the form with the new mode and everything typed still there, nothing saved. Required change 1 makes sure this really holds, including the Weight increment choice. — Safe default: yes.
