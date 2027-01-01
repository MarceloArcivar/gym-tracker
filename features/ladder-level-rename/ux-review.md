# UX review — ladder-level-rename

Read: `CLAUDE.md`, `story.md`, `plan.md`, `docs/design-spec.md` (Confirm sheet, Notice sheet, New/edit exercise), `mockups.html`, `docs/user-flows.md` Flow 9 item 5, `exercises.js` (`renderForm`, `ladderFieldsHtml`, `wireLadderEditor`, `handleSave`, `SAVE_FAILED`, `saveModeChange`, `modeChangeConfirm`, `dayListText`), `ui.js` (`confirmSheet`, `noticeSheet`), `features/mode-change-targets/ux-review.md`.

Notes on the current look that affect the wording:
- `confirmSheet` shows `message` as **one escaped paragraph**. So each "moves to" line is its own sentence inside that paragraph, joined by single spaces (exactly like `modeChangeConfirm`). There are no bullets or line breaks.
- The form says "rung" ("Rung ladder (easiest → hardest)", "Add rung", "Rung name"). The sheets say **"level"**, as the mode-change sheet, the backlog and the first-workout hint do. That is the plainer word for a friend. The form labels are not changed this round.
- The sister sheet's structure is kept on purpose: day sentence(s) first, then "what stays", then how to adjust, then past workouts last.

## Required changes (the builder must do these)
1. **The remove sheet is a plain (not danger) `confirmSheet` with the exact wording below.** Call it without `danger: true`, with `title`, `message`, `confirmLabel` and `cancelLabel` built word for word from the Wording section. Conditional sentences appear only under their condition. — Plan step: 2 — Why: design-spec Confirm sheet (clay only for destructive; no workout data is deleted); the architect left the wording to UX.
2. **One "moves to" sentence per removed level that some day targets, in the saved ladder's order (easiest first).** Removed levels that no day targets get no sentence. Inside each sentence the days use `modeChangeConfirm`'s order (active program first in Program-tab order, then other programs newest start date first, each in day order), the "{day} ({program})" label for a day outside the active program, and `dayListText`'s cap (all up to 6, otherwise the first 5 and "and N more"). A day that plans the exercise twice on the same removed level is listed once in that sentence. — Plan step: 2 — Why: plan Step 2 ("each gets its own moves to line", "same list cap"); consistency with the sister sheet so the two read alike.
3. **Say when the fallback is the easiest level because nothing easier is left.** When a removed level has no easier level that is kept or renamed (the fallback comes from `data.rungs[0]`), its sentence ends ", the easiest level left." instead of ".". — Plan step: 2 — Why: otherwise "Tuck moves to Straddle" reads like a step up by mistake (Straddle used to be harder). The plain reason prevents a real misunderstanding.
4. **Point to rename when a level was removed and a new one added in the same save.** When the save both removes a targeted level and adds a new level (a non-blank box with `from: null` whose name isn't one of the saved names), add the sentence "To rename a level instead, keep its box and type the new name over the old one." — Plan step: 2 — Why: the form can only tell a rename by the box (plan "How the form tells…"). Deleting a box and adding a new one is the natural way to "rename" for someone who doesn't know that, and it moves days down a level (and, under option A, loses the history link). The sheet is the only moment the person can catch it, and Cancel keeps the form as typed so they can fix it.
5. **Duplicate level names: notice, then keep the form as typed.** Before any read or sheet, if two boxes have the same name, show the notice below and return **without** `renderForm()` or `leaveForm()` (same as Cancel in `saveModeChange`, so the Weight increment pick and all typed boxes survive). Nothing is written. — Plan step: 2 — Why: plan Question 4a; `CLAUDE.md` (no `alert()`, use `noticeSheet`).
6. **Failure uses the existing `SAVE_FAILED` notice, unchanged.** Any failure of the extra reads or of the new `db.js` helper shows `SAVE_FAILED` (detail to `console.error` only) and keeps the form, no redraw. Its message ("The exercise and its days are exactly as they were.") stays true under option A too, because the whole change rolls back. — Plan step: 2 — Why: `CLAUDE.md` error rule; one failure notice for Edit exercise.
7. **Under option A only: the form note changes for a ladder or skill-hold.** Show the option A note (Wording) when `existing` and `formMode` is a ladder or skill-hold and equals `existing.mode`. Otherwise (weighted, a new exercise, or a mode change in progress) keep "Editing this won't change any past logged sets." — Plan step: 2 (or 3, wherever the lead folds the option A wording) — Why: plan Question 8; the old note becomes false for renames under A, but stays true for a weighted exercise and for a mode change (which never rewrites past sets).

## Optional suggestions (the builder ignores these unless the owner says yes)
1. **Under option B, warn on the form.** For an existing ladder or skill-hold, replace the note with "Renaming or removing a level doesn't change past logged sets. They keep the old name, so the next workout may show a new level-up." — Why: under B a rename quietly causes a false gold Level-up and resets the clean streak. Saying so up front is honest. If the owner picks B, this is the only place they'd learn about it before it happens.
2. **Backlog Housekeeping: a silent Save.** Today Save exercise does nothing, with no message, when the name is blank or every level box is empty (`handleSave` returns). Suggest a later notice, e.g. "Add at least one level" ("A ladder needs at least one level. Nothing was saved."). — Why: removing every level is now more likely to be tried in this feature. It's existing behaviour and out of scope, so it goes to the backlog rather than into this plan.
3. **No success notice after the sheet.** Going back to the list or history as today is enough, as with the mode change. — Why: an extra OK tap adds friction for no information. The day rows show the result. (Noted only so no one adds one.)

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. This is an edit in the Exercises tab, never mid-workout. It adds one tap only when a removed level is some day's target. A rename adds nothing (plan Question 3).
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok, with required changes 1, 5 and 6 (standard `confirmSheet` without danger, standard `noticeSheet`, no new CSS, no new component).
- Empty, error and offline states covered: ok, with required changes 5 and 6. Everything is local, so offline behaves the same. "Empty" = no day targets a removed level: no sheet (criterion 3).
- Reduced-motion respected for any animation: ok. No new motion, only the usual sheet slide.
- Wording is plain and matches existing labels: ok, with the wording below. It reuses the sister sheet's sentences ("The number of sets … stay as they are.", "… by tapping the day in the Program tab.", "Past workouts aren't changed."), "Cancel", "Save exercise", and the `SAVE_FAILED` notice word for word.

## Wording
Exact text. `{…}` are filled in as described; everything else is literal. Straight apostrophes and quotes, as in the existing code.

### Remove sheet (Edit exercise → Save exercise, same mode, only when a removed level is at least one day's target)
- **Title:**
  - one level removed in this save: `Remove {level} from {exercise}?`
  - two or more removed: `Remove {N} levels from {exercise}?`
  - `{level}` = the removed level's saved name. `{N}` counts **every** level removed in this save, whether or not a day targets it. `{exercise}` = the name as typed in the form.
- **Message** (one paragraph, sentences joined by single spaces, in this order):
  1. One sentence per targeted removed level (required change 2):
     - one day: `{day} targets {level}, so it moves to {fallback}.`
     - several days: `{day list} target {level}, so they move to {fallback}.`
     - when nothing easier is left (required change 3), the final `.` becomes `, the easiest level left.`
     - `{fallback}` = the level it moves to, under its **new** name (so a renamed level shows as renamed).
  2. `The number of sets, the reps or seconds, any rep range, the rest time and any note stay as they are.`
  3. Only under required change 4: `To rename a level instead, keep its box and type the new name over the old one.`
  4. `You can change a day's level afterwards by tapping the day in the Program tab.`
  5. Past workouts, by the owner's answer to plan Question 4:
     - **Option A:** `Past workouts still show removed levels as they were logged.` Then, only when this save also renames a level: `Renamed levels get their new name in past workouts too.`
     - **Option B:** `Past workouts aren't changed.`
- `{day}` = the day name; a day not in the active program: `{day name} ({program name})`.
- `{day list}` = `dayListText` as it is: 2 days `{a} and {b}`; 3–6 days `{a}, {b}, … and {last}`; 7+ the first 5, then ` and {N - 5} more`.
- **Confirm button:** one level removed `Remove level`; two or more `Remove levels`
- **Cancel button:** `Cancel`
- Not danger (primary forest button, soft Cancel). Cancel, a backdrop tap, Escape or a swipe down keeps the form as typed; nothing is saved.

Examples of the full message:
- One level, one day, option B: "Day A targets Straddle, so it moves to Tuck. The number of sets, the reps or seconds, any rep range, the rest time and any note stay as they are. You can change a day's level afterwards by tapping the day in the Program tab. Past workouts aren't changed."
  (Title "Remove Straddle from Test Hold?", button "Remove level".)
- Easiest removed, option A: "Day A targets Tuck, so it moves to Straddle, the easiest level left. The number of sets, … stay as they are. You can change a day's level afterwards by tapping the day in the Program tab. Past workouts still show removed levels as they were logged."
- Two removed, one renamed, a new box added, option A: "Day A and Day B (Program 2) target Medium, so they move to Easy. Push A targets Hard, so it moves to Easy. The number of sets, … stay as they are. To rename a level instead, keep its box and type the new name over the old one. You can change a day's level afterwards by tapping the day in the Program tab. Past workouts still show removed levels as they were logged. Renamed levels get their new name in past workouts too."
  (Title "Remove 2 levels from Test Ladder?", button "Remove levels".)

### Duplicate names notice (plan Question 4a; before any sheet, nothing saved, form kept)
- **Title:** `Two levels have the same name`
- **Message:** `{level} is in the ladder more than once. Give each level its own name, then tap Save exercise again. Nothing was saved.`
- `{level}` = the first duplicated name, as typed in its first box (trimmed).
- Button: `OK` (built into `noticeSheet`).

### Failure notice (unchanged, reused)
- **Title:** `Couldn't save the exercise`
- **Message:** `Nothing was changed. The exercise and its days are exactly as they were. Please try again.`

### Edit exercise form note (shown under the ladder / weight fields, existing exercise only)
- **Option A**, ladder or skill-hold with its saved mode (required change 7): `Renaming a level also renames it in your days and past workouts. Nothing else about past sets changes.`
- **Option A**, weighted, or while a mode change is being made: unchanged, `Editing this won't change any past logged sets.`
- **Option B**, every mode: unchanged, `Editing this won't change any past logged sets.` (or optional suggestion 1 if the owner says yes).

### Unchanged
- A rename alone, adding levels, a reorder by typing, or removing a level no day targets: no sheet, no new text (criterion 3; plan Question 3).
- The mode-change sheet, the lock note, "Rung ladder (easiest → hardest)", "Add rung", "Rung name", the preset fields, "Save exercise", "Cancel" and "Delete exercise" are not changed.

## Questions / blockers
1. **Plan Question 4 (option A or B)** — what the sheet's last sentence and the form note say depends on it. — Recommendation: **A for renames, B for removals**, as the architect says. From the screen side, B's false gold "Level-up" after a simple spelling fix is the most confusing thing a friend could see, and it shows on the summary, Exercise History, Past workouts and Progress. — Safe default: **no** (it writes to workout data; the owner decides at Gate 1).
2. **What counts as "the same name" for the duplicate check.** — Recommendation: compare names trimmed and ignoring capitals, so "Tuck" and "tuck " count as the same. Two levels that differ only in capitals would look identical on a chip and in Exercise History. Renaming one box from "tuck" to "Tuck" is still allowed, because that's one box, not two. — Safe default: yes.
3. **Should the duplicate check also cover a new exercise and a mode change to a ladder or skill-hold?** The plan's Question 4a only covers edits. — Recommendation: yes, the same check for every ladder or skill-hold save, at the same spot in `handleSave` (Step 2, no new step). A ladder with two identical levels is broken for the level chips and the engine whichever way it was made. This is a small change to criterion 3's "saves exactly as today", so the owner should see it. — Safe default: yes (it only refuses a save that would store a broken ladder; nothing is written).
4. **Optional suggestion 1 (the B-only form warning)** only matters if the owner picks B. — Recommendation: if B, yes. It's the only warning before a false Level-up. — Safe default: no (it's wording the owner hasn't seen; leaving the note as is changes nothing).
