# Story — switch-program

Source: `docs/backlog.md` → Ready → "Switch back to an older program" (copied exactly below).

## The backlog item
### Switch back to an older program
- Creating or importing a program makes it active and leaves the old one **inactive**, but there is **no screen to make an old program active again**. Its data is kept; it just can't be reached.
- Wanted: a list of the other programs on the Program tab, each with a "Make active" action (`setActiveProgram()` already exists in `db.js`).

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-29)
The backlog item has no numbered criteria; these are the lead's recommended draft, written from it.

1. When there is at least one inactive program, the Program tab's overview shows a list of the **other programs** below the active program's days. Each row shows the program's name and enough to tell programs apart (e.g. start date and number of days). When there are no other programs, the list does not appear at all.
2. Each row has a **"Make active"** action. Tapping it asks for confirmation first (`confirmSheet`), saying which program becomes active and that the current one is kept.
3. On confirm, the chosen program becomes the only active program (`setActiveProgram()`), and the Program tab re-renders showing it as the active program with its own days; the previously active program now appears in the "other programs" list.
4. After switching, **Today** and **Progress** use the newly active program (its days, its weekly goal), with no reload needed.
5. **No data is changed or lost** by switching: every program, day, session and set is kept exactly as before. Only the `isActive` flag (and that program's `modifiedAt`) changes. Past workouts still lists every session from every program.
6. Switching back again works the same way (round trip A → B → A leaves everything as it was, apart from which one is active).
7. The docs describe the new list (`requirements.md`, `user-flows.md`, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`.

## Out of scope
- Renaming or deleting old programs.
- Program revision / version history (separate backlog idea).
- Changing how create or import pick the active program.

## Gate 1 answers (2026-12-29, all recommendations accepted)
1. Switching while a workout from the current program is open is allowed; the confirm sheet adds the open-workout sentence (plan Step 3).
2. List order: newest start date first, ties by most recently changed.
3. Row shows name, start date and number of days (no last-workout date). Identical rows are accepted; "Rename a program" can go to the backlog later.
4. Streak / goal figures are recalculated with the new program's goal on switching: accepted as is; covered in the Gate 2 checklist.
5. `data-model.md` glossary: "exactly one" → "at most one" in the docs step.
UX optional suggestions (aria-label, streak sentence): not taken.
