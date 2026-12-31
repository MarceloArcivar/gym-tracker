# Decisions — first-workout-hint

Small questions the lead answered between the gates, with how to reverse each. Reviewed by the owner at Gate 2.

## 1. Two short code comments kept (Step 1, beyond the plan)
- **Chose:** keep the comments on `firstWorkoutHintDismissed` (never reset on entering/leaving a workout) and `wireFirstWorkoutHint` (removes the card in place so a typed stepper value isn't lost).
- **Why:** both explain a non-obvious why, which CLAUDE.md allows.
- **Reverse:** delete the two comment lines in `session.js`.

## 2. Extra docs clauses kept (final step, beyond the plan)
- **Chose:** keep the `architecture.md` clause that whether the hint shows is read from the data each opening (`hasAnyLoggedSet`), never stored; keep "clearing every logged set" among the CLAUDE.md cases where the hint can return (true: Clear set sets `done` false).
- **Why:** both describe what the code does.
- **Reverse:** trim those clauses (docs only).

## 3. QA round 1 notes (no change)
- **Chose:** (1) clearing every logged set brings the hint back: accepted (plan Risks). (2) No `CACHE_NAME` bump although the new `session.js` needs the new `db.js`: kept as planned; a half-finished background refresh shows a loud import error that the next reload fixes, as with earlier multi-file changes. (3) One quick read when a workout opens: no visible cost.
- **Why:** none affects data; (2) matches the CLAUDE.md offline-cache rule (bump for new files).
- **Reverse:** (2) bump `CACHE_NAME` to `gym-tracker-v15` in `sw.js`.
