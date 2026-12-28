# Story — workout-history

Source: `docs/backlog.md` → Owner stories → "Story 3 — Workout history" (copied exactly below; the backlog stays the official list until this is built).

## The story (from the backlog)
*As a lifter, I want a list of all my past workouts, so that I can see what I did on any day and fix mistakes afterwards.*

## Acceptance criteria
Criteria 1–4 are the owner's (copied exactly). Criterion 5 is the standing docs rule (CLAUDE.md "Docs move with the code").

1. A "Past workouts" list (reachable from Today and from Progress) shows one row per session, newest first. Each row has the date, day name, sets logged and a highlight such as "2 PRs."
2. Tapping a row opens that session: every exercise with its sets, including skipped and unfinished ones.
3. I can edit or delete a set from there, and progression recalculates the same way it does when editing from an exercise's history.
4. Sessions that closed automatically or have under 3 logged sets are visibly marked, so I understand why they don't count toward my week.
5. The docs describe the feature, and Story 3 is removed from the backlog.

**Lead note on criterion 1:** the Progress tab does not exist yet (it is Story 1, built next). This feature adds the entry from Today; the link from Progress becomes part of Story 1 (to be added to Story 1's criteria in the backlog). Owner confirmed this on 2026-12-28.

## Notes from the code (from the backlog)
- **Editing a set exists:** in Exercise History, reuse that sheet.
- **"Closed automatically" isn't stored:** it's worked out on reading. A session is auto-closed when it still has unlogged sets **and** 12 h have passed since its last write (`isSessionOpen` in `db.js`). The list can label it without writing anything.
- **Clearing a set exists:** Exercise History's **Clear set** keeps the row (values blanked, marked skipped), so the rest of the session never shifts. Reuse it.
- **Sessions with nothing logged:** a session can exist with zero logged sets (started, then left).

## Decisions (owner, 2026-12-28)
- **Show sessions with zero logged sets?** **Decided:** yes, but marked "Nothing logged", with a way to delete the whole session (with confirmation). Hiding them would make the list disagree with the database. Deleting an empty session loses nothing.
- **"Delete a set" in this screen.** **Decided:** use the same **Clear set** behaviour as Exercise History, so the rest of the session never shifts.

## Out of scope
- The Progress tab itself (Story 1).
- Changing the progression engine (`progression.js`, `progression-engine.md`).
- The known bug "Editing an old set can reopen an abandoned workout" (separate backlog item), unless the plan says so out loud at Gate 1.
