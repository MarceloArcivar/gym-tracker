# Story — ladder-level-rename

## From the backlog (copied exactly, `docs/backlog.md` → Bugs)

### Renaming or removing a ladder level leaves a day's target on the old level (found 2027-01-01)
- In Exercises → Edit exercise, renaming or removing a level of a bodyweight ladder or skill-hold while the exercise is in a day leaves that day's target rung (`targetRung`) on a level the ladder no longer has. The day row and the day preview still show the old level's name (no "undefined"); the day editor's level picker then shows the first level, and a new workout on that day is pre-filled with the old name. Found while fixing the mode-change bug and left out of it (Gate 1 answer 5).

## Story

As the owner (or a friend using the app), when I rename or remove a level of a bodyweight ladder or skill-hold that is planned in one or more days, I want every day that targets that level to follow the change, so the day, the day editor and a new workout all show a level the ladder really has.

## Acceptance criteria (approved at Gate 1, 2027-01-01)

1. **Rename:** in Exercises → Edit exercise, when I rename a level (type a new name in its box) and tap Save, every day entry (any program) whose target is that level now targets the new name. The day row, the day preview, the day editor's level picker and a new workout on that day (target line and level chips) all show the new name.
2. **Remove:** when I remove a level that a day entry targets and tap Save, the app first tells me in plain words which days target it and which level they will move to (the architect proposes which: recommended the nearest easier level that remains, else the easiest). Cancel changes nothing. On confirm, those entries target that level, and every screen in criterion 1 shows it.
3. Reordering, adding levels, or renaming/removing a level **no day targets** saves exactly as today (no extra sheet). Entries targeting other levels are untouched; sets, reps/seconds, rest, note and rep range of every entry are kept.
4. Past workouts and set rows are **never deleted**. What happens to past sets (and an open workout's snapshot) logged on a renamed or removed level is decided at Gate 1 (the architect explains what the engine, Exercise History and Progress do with a set whose level no longer exists, and recommends).
5. The engine judging code (`progression-rules.js`) is untouched. No schema change. `engine-test.html` still passes 17 / 17.
6. Docs (`requirements.md`, `user-flows.md`, anything else that describes Edit exercise) describe the new behaviour, and the bug is removed from `docs/backlog.md`.

## Gate 1 answers (2027-01-01, all recommendations accepted)
1. Rename vs remove: each level box remembers the name it opened with (`{ name, from }`, form state only); kept / renamed / removed rule as in plan.md.
2. A day on a removed level moves to the nearest easier remaining level (old order), else the easiest of the new ladder. Confirm sheet only when a removed level is some day's target; Cancel keeps the form as typed.
3. No sheet for a rename.
4. **Option A:** a rename also rewrites `set.rung` and session `targetsSnapshot` `targetRung` for that exercise, old name to new, without bumping `modifiedAt`, in the same transaction (owner: "rename past workouts too"). Removed levels stay as logged in history. Mid-build check after Step 3.
   4a. Two levels with the same name (trimmed, case ignored): refuse the save with a notice, form kept as typed.
5. The duplicate check also applies to a new exercise and a mode change to a ladder or skill-hold.
6. Removed levels in history (false PR/Level-up, Edit set rewriting to the easiest level): out of scope; backlog Bug "Edit set rewrites a set on a removed level to the easiest level".
7. Reordering: nothing extra.
8. Criterion 1 reworded (no "Up next").
9. UX optional suggestion 1 (option B warning): not applicable (A chosen).
UX required changes 1–7 accepted as written, option A wording.
