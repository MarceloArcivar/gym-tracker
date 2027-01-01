# Story — edit-set-removed-level

## From the backlog (copied exactly, `docs/backlog.md` → Bugs)

### Edit set rewrites a set on a removed level to the easiest level (found 2027-01-01)
- When a level is removed from a bodyweight ladder or skill-hold in Edit exercise, past sets logged on it keep the removed name (decided in the ladder-level rename fix). On the shared edit page (Exercise History or Past workouts → tap a set), the level dropdown has no choice for that name, so the browser shows the first level, and **Save changes silently rewrites the set to the easiest level**, even when only the reps were corrected. It is the only effect of a removed level that changes data without asking. Related, quieter effects of a removed level in history, left as they are: those sets rank below the easiest level, so the next workout can get a false PR and gold Level-up, and Exercise History's trend line dips. An open workout that still targets a removed level logs it unless a level chip is tapped. And if another level is later renamed to a removed level's name, those old sets join the renamed level in history (rare, two separate edits; QA round 1 note 1, accepted). Left out of the ladder-level rename fix (Gate 1 answer 6).

## Story

As the owner (or a friend), when I correct a past set that was logged on a level the ladder no longer has, I want the edit page to show the level it was really logged on and keep it unless I pick another one, so fixing the reps or seconds never quietly changes the level.

## Acceptance criteria (approved at Gate 1, 2027-01-01)

1. On the shared edit page (Exercise History or Past workouts → tap a set) of a bodyweight-ladder or skill-hold set whose level is no longer in the ladder, the level dropdown shows that set's own level name as the selected choice, marked plainly as no longer in the ladder (ux-designer writes the words), followed by the ladder's current levels.
2. Saving changes without touching the level keeps the set's level exactly as logged. Only the fields I changed are different.
3. I can still pick one of the ladder's current levels instead; saving then stores that level.
4. Sets whose level is in the ladder work exactly as today (the dropdown shows only the ladder's levels, nothing new).
5. "Mark skipped", "Mark not skipped" and "Clear set" work as today. No set row is added or deleted; the set's `modifiedAt` follows today's edit rule (`touch: false`).
6. The other removed-level effects listed in the backlog (false PR / Level-up, trend dip, open workout, rename-to-removed-name) are out of scope and stay in the backlog (architect says where they go).
7. Engine untouched, no schema change.
8. Docs (`requirements.md`, `user-flows.md`, anything describing the edit page) describe the new behaviour; the bug is removed from `docs/backlog.md`.

## Gate 1 answers (2027-01-01, all recommendations accepted)
1. Cleared set (rung null): as today (first level shows; Save logs it there).
2. Skipped and not-yet-logged sets on a removed level: same rule as logged sets (shown, marked, kept).
3. Skill-hold Quality: no change.
4. Weighted edit page: no change.
5. The other removed-level effects move to a new backlog Idea "Sets on a removed level in history" (text as quoted in plan.md).
6. No page note; the dropdown label only.
7. The same label for any level not in the ladder (restored backup, capitals-only difference).
UX: label "{level} (removed)" (value stays the bare name). 1 app file, no mid-build check.
