# Story — mode-change-targets

## From the backlog (copied exactly, `docs/backlog.md` → Bugs)

### Changing an exercise's mode leaves its day targets in the old mode (found 2027-01-01)
- Changing an exercise's mode in Exercises → Edit exercise (possible only while it has no logged sets) while it's in a day leaves that day's target in the old mode's fields, so the day row can read e.g. "3 × undefined @ undefined" until the target is edited again. Found in the code review round (Gate 1 answer 11) and not fixed that round.

## Story

As the owner (or a friend using the app), when I change an exercise's mode while it is already planned in one or more days, I want every day that plans it to get a target that fits the new mode, so no screen ever shows "undefined" and a workout on that day works straight away.

## Acceptance criteria (approved at Gate 1, 2027-01-01)

1. In Exercises → Edit exercise, when I change the mode of an exercise that is planned in at least one day (of any program) and tap Save, a confirm sheet first tells me which days will get a new target, in plain words. Cancel changes nothing at all.
2. On confirm, the exercise's mode is saved, and in every day that plans it, each of its entries gets a target in the new mode: the number of sets, rest and any note are kept; the old mode's fields are replaced by the new mode's starting values (the same starting values the day editor uses when the exercise is first added to a day, for that mode).
3. Afterwards, every day row, the day preview, Today's "Up next" line and a new workout on that day show a normal target in the new mode. Nowhere reads "undefined", "NaN" or an empty "@".
4. Changing the mode of an exercise that is in no day works exactly as today (no extra sheet).
5. Saving Edit exercise without changing the mode (name, muscle, step, levels) works exactly as today (no extra sheet, no target touched).
6. Past workouts and set rows are never changed or deleted (the mode is only changeable while the exercise has no logged sets, as today). If an unfinished workout holds unlogged rows for this exercise in the old mode, it behaves sensibly (the architect says what "sensibly" is, with a recommendation).
7. The engine is untouched. No schema change.
8. Docs (`requirements.md`, `user-flows.md`, anything else that describes Edit exercise) describe the new behaviour, and the bug is removed from `docs/backlog.md`.

## Gate 1 answers (2027-01-01, all recommendations accepted)
1. Fields: keep `sets`, `restSeconds`, `note`, `perSide`, `order`; clear `repsMax` and `loadNote`; write the new mode's starting values (shared helper, same as the day editor's Add exercise).
2. All days of all programs, inactive ones included.
3. Criterion 6: keep the lock (any set row); never change sessions, snapshots or sets; `db.js` guard refuses the change if any set row exists; the swap-back edge case is accepted.
4. Cancel (or any dismiss) stays on Edit exercise with everything typed kept, nothing saved (ux-review required change 1).
5. Renaming/removing a ladder level while in a day: out of scope; a backlog Bug entry in the final step.
6. Lock note vs docs: keep the code's rule; add a backlog Housekeeping item (note "Mode is locked because this exercise has been in a workout." + align `requirements.md` and `user-flows.md` Flow 9 item 5) in the final step.
7. Day list: all up to 6, else the first 5 and "and N more".
8. The "rep range or weight label is cleared" sentence only when an entry has one.
9. ux-review optional (separate "Can't change the mode now" notice): no.
4 app files in one feature (two steps of 2): accepted. No mid-build check.
