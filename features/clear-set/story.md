# Story — clear-set

Source: `docs/backlog.md` → Bugs → "Deleting a past set scrambles that workout" (copied exactly below; the backlog stays the official list until this is built).

## The bug (from the backlog)
- **Where:** Exercise History → tap a set → **Delete set** (`exercise-history.js`).
- **What goes wrong:** a session's sets are grouped into exercises by **counting** them in order against the session's plan (`buildChunks` in `util.js`). Deleting a set removes a row, so every later set in that session slides into the wrong exercise. The session then drops out of progression for that exercise **and every exercise after it**, and any screen that shows the whole session groups its sets wrongly.
- **Decided:** never remove the row. Turn **Delete set** into **Clear set**: the row stays, its values are blanked, and it's marked skipped. Only that one exercise is affected, exactly as with any skipped set (`progression-engine.md` §4). Fix this **before** Story 3 (Workout history), which adds more ways to delete a set.

## Acceptance criteria (accepted by the owner, 2026-12-28)
1. In Exercise History, tapping a past set shows a **Clear set** button where **Delete set** used to be.
2. Tapping Clear set first asks for confirmation, explaining the set will be emptied and kept as a skipped row.
3. After clearing, the row is still in that workout and shows **Skipped**; its weight, reps, hold time, rung and comment are empty.
4. Every other exercise in that workout looks and counts exactly as before.
5. The cleared set doesn't count toward progression and doesn't reset a streak (like any skipped set).
6. Nothing left in the app can remove a set row.
7. The docs describe Clear set, and the bug is removed from the backlog.

## Out of scope
- Undoing a clear (values are gone by design).
