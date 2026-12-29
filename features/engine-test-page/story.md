# Story — engine-test-page

Source: `docs/backlog.md` → Ready → "Engine test page (recommended before the next engine change)" (copied exactly below).

## The backlog item
- **What:** a dev check page, like `plan-import-test.html`, that runs every scenario in `progression-engine.md` §7 against the real engine in the browser and shows pass/fail per scenario with one click.
- **Why:** nothing in the app can be tested automatically today. QA only reads code, and the owner tests by hand with fake data. A wrong change to the engine would be hard to spot, so build this before any story that edits `progression.js` or `progression-engine.md`. Agreed in the clear-set retro (2026-12-28); not built before Story 2 because that story left the engine untouched (2026-12-28).
- **Known so far:** `progression.js` reads Dexie directly (`getProgressionState` loads the exercise, workout, sessions and sets itself), so the page needs either a separate test database it fills and wipes, or the judging logic split into a pure function the page can feed. The architect should recommend one. Dev page only: not added to `SHELL_FILES`, like `plan-import-test.html`.

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-29)
The backlog item has no numbered criteria; these are the lead's recommended draft, written from it.

1. Opening the dev page (e.g. http://localhost:8000/engine-test.html) and tapping one button runs **every** scenario in `progression-engine.md` §7 (currently 1–17) against the **real** engine code, and shows one row per scenario: its number and name, the expected result, the actual result, and PASS or FAIL.
2. A summary line at the top says how many passed out of how many (e.g. "17 / 17 passed"). With today's engine, every scenario passes.
3. Running the page **never touches the app's real data**: workouts, sets, programs and exercises in the app are exactly the same before and after.
4. The app itself behaves exactly as before: no screen, wording or progression result changes. If the engine code has to be reorganised so the page can feed it, its results stay identical.
5. The page is dev-only: not linked from the app and not added to the offline cache (`SHELL_FILES`), like `plan-import-test.html`.
6. The docs describe the page and how to use it (BUILD-SPEC "how a change is verified", CLAUDE.md "Build / test / run"), and the item is removed from the backlog.

## Out of scope
- Changing what the engine decides (`progression-engine.md` rules stay as they are).
- Tests for anything other than the engine.
