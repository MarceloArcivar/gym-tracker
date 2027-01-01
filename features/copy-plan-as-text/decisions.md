# Decisions — copy-plan-as-text

Small questions the lead answered with a safe, reversible default between the gates. The owner reviews them at Gate 2.

1. **Step 2: a weight label is written alone only when it would read back as a label.** Otherwise (a label starting with a number, or containing "band" / "bw") it is written "0 kg <label>", so it can't be misread as a ladder. On normal data this is the same as Gate 1 answer 5. — Chose: keep (builder's guard). — Reverse: drop the `parseLoad(others).kind === 'unknown'` condition in `textLoad` (`plan-import.js`).
2. **Step 2: a small local `textSeconds` in `plan-import.js`** writes "Ns" / "N min", like the non-exported `durationText` in `util.js`. — Chose: keep it local (it's the writer's text format, not on-screen text; `util.js` wasn't in the step). — Reverse: export `durationText` from `util.js` and reuse it.
3. **Step 2: the library is passed as a plain object `{ id: exercise }`** (like `workoutTotals`), not a Map; Step 3 builds it with `Object.fromEntries`. — Reverse: change the lookup in `planToText` to `.get()`.
4. **Step 2: a day with a blank name is written as "Day N"**, and an item whose exercise is missing from the library is left out with a console error. — Reverse: edit `planToText`.
5. **Docs step: CLAUDE.md "Build / test / run" now mentions the round-trip check** on `plan-import-test.html` (outside the step's listed sections; lead made the one-line edit). — Reverse: remove the added clause.
