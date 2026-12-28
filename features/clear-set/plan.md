# Plan — clear-set

Data model change: no. There is no new field, no Dexie version bump and no migration. Existing records are not rewritten. Only the one set the owner chooses to clear is changed: its values and note are erased for good (that's the point of the feature), and the row itself stays.
App code files touched: 2 — `db.js`, `exercise-history.js`
Other files touched: `docs/backlog.md`, `docs/user-flows.md`, `docs/requirements.md`, `docs/design-spec.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/progression-engine.md` (one line in §4), `CLAUDE.md` (coding-standards line, Current focus, decisions log). `sw.js` is not touched: no new file, so no `SHELL_FILES` change and no `CACHE_NAME` bump. `mockups.html` is left unchanged (owner decision).

## What and why (plain language, 3–6 lines)
Today, "Delete set" in Exercise History removes the set row from the database. The app works out which set belongs to which exercise by counting rows in order, so removing one row shifts every later set in that workout into the wrong exercise. We replace it with **Clear set**. The row stays where it is, its values and note are erased, and it's marked Skipped. A skipped set is already handled correctly everywhere: it doesn't count toward progression and doesn't reset a streak. A cleared set no longer offers "Mark not skipped", because that would only produce an empty row. Finally, we remove the database helper that deleted set rows.

## Decided (owner, 2026-12-28)
1. **`modifiedAt` is not bumped by Clear set.** This is so an old, abandoned workout doesn't count as "open" again for 12 hours (same trade-off as the library conversion). "Save changes" and "Mark skipped" in Exercise History already bump it today. That is out of scope here; the lead has logged it in `docs/backlog.md` as the bug "Editing an old set can reopen an abandoned workout".
2. **Hide "Mark not skipped" on a cleared set** in Exercise History (Step 2). The live session's "Tap to undo" is left alone.
3. **`quality` is blanked to `null`** as well.
4. **"Erase everything" (`eraseAllData` in `db.js`) is outside criterion 6** and stays. It wipes whole workouts along with their sets, so nothing can be scrambled, and it's behind a typed ERASE confirmation.
5. **`mockups.html` stays unchanged.** It's the original visual reference.
6. The `db.js` comment above `eraseAllData()` says "see body.js", but the erase button is in `settings.js`. Out of scope; the lead has logged it under Housekeeping in `docs/backlog.md`.

## What "clear" writes (exact fields)
One `db.sets.update(id, …)` per set, the same for every mode, so leftover fields from another mode are blanked too:

| Field | Value after clear | Why |
|---|---|---|
| `weight` | `null` | weighted value |
| `reps` | `null` | weighted and ladder value |
| `rung` | `null` | ladder and skill-hold value |
| `duration` | `null` | skill-hold "hold time" |
| `quality` | `null` | skill-hold value |
| `comment` | `''` | the note. The Set shape says `comment` is a string |
| `done` | `false` | Needed so the cleared set doesn't count as a logged set on Today ("≥ 3 logged sets"), in the best set and PR figures, or in the "last time" pre-fill (`getPreviousExerciseSets` reads only `done` sets) |
| `skipped` | `true` | The engine's §4 rule: the session is ignored for this exercise (doesn't count, doesn't reset) |
| `modifiedAt` | **not changed** | Decided 1. So `clearSet` writes with `db.sets.update` directly, **not** through `updateSet()`, which always sets `modifiedAt: now()` |

`null` rather than removing the field: the CSV export already prints null or missing values as empty cells (`?? ''`), and the history list shows a skipped row as "Skipped" without reading the values.

### What counts as "cleared" (for Step 2)
A set is **cleared** when `skipped === true` **and** `weight == null && reps == null && rung == null && duration == null`. Using `== null` catches both `null` and a missing field.

Why this can never match an ordinary skipped set: every set row is created pre-filled at Start (`prefillForSlot` in `session.js`), with a numeric `weight` and `reps` for weighted sets (defaults 0 and 8), and a `reps` (default 5) for ladder sets. Skill-hold sets always get a `duration` (default 20). "Finish workout" (`finishSession` in `db.js`), skipping during a workout, and "Mark skipped" only change `skipped`/`modifiedAt` and keep those values. A swap re-fills values too. So a normal skipped set always has at least `reps` or `duration`. A weight of 0 is not `null`, so it doesn't count as cleared. The only thing that produces all four empty is `clearSet`. `quality` and `comment` are deliberately not part of the test: an ordinary set can have an empty note, and weighted/ladder sets never have a quality.

## Files to change
- `db.js`: add `export async function clearSet(id)` in the "Sets" section, writing the fields in the table above. In Step 3, remove `deleteSet(id)`, the only code that removes a single set row.
- `exercise-history.js`:
  - Rename "Delete set" → "Clear set" and change the confirm text.
  - Call `clearSet` inside try/catch with a `noticeSheet` on failure.
  - Add a small module-level `isClearedSet(set)` (rule above) and use it to hide "Mark not skipped" on cleared sets.
  - Update the imports: `deleteSet` → `clearSet`, and add `noticeSheet` from `ui.js`.

## Steps

### Step 1 — Clear set replaces Delete set
- Files: `db.js`, `exercise-history.js`
- What to do:
  - `db.js`: add `clearSet(id)` next to `updateSet`. It runs `db.sets.update(id, { weight: null, reps: null, rung: null, duration: null, quality: null, comment: '', done: false, skipped: true })`, with no `modifiedAt`. Leave `deleteSet` in place for now.
  - `exercise-history.js`:
    - Import `clearSet` instead of `deleteSet`, and add `noticeSheet` to the `ui.js` import.
    - In `renderEditSet`, change the button to `<button type="button" class="pill pill-line pill-btn danger" id="es-clear">Clear set</button>`, in the same spot.
    - On tap, call `confirmSheet({ title: 'Clear this set?', message: \`${formatSet(exercise, set)} from ${humanDate(session?.date)} will be emptied: its values and note are removed for good. The row stays in that workout, marked Skipped, so the rest of the workout isn't changed. This can't be undone.\`, confirmLabel: 'Clear set', danger: true })`. If confirmed, `try { await clearSet(set.id) } catch (err) { console.error(err); noticeSheet(...) saying the set was not cleared and nothing changed; return; }`. Then set `view = 'list'`, `editingSetId = null`, and re-render. Keep `openSessionId` so that workout stays open in the list.
    - "Mark skipped / Mark not skipped" and "Save changes" are unchanged in this step.
- How the owner tests it (the builder fills in the exact `noticeSheet` wording, and the ux-designer may adjust the copy):
  1. Serve the folder, open the app, reload twice so the new code is loaded.
  2. Pick a past workout with at least two exercises. **Before** changing anything, go to Exercises, open the **second** exercise of that workout, tap that workout's date, and note its sets and its Progression line. Then go back.
  3. Open the **first** exercise of that workout (the case that used to scramble everything after it). Note its Progression line (e.g. "2 of 3 clean sessions"). Tap the workout's date, then tap one of its logged sets.
  4. Expect: the buttons read **Mark skipped** and **Clear set**. There's no "Delete set". *(criterion 1)*
  5. Tap **Clear set**. Expect a confirm sheet titled "Clear this set?" saying the set will be emptied and kept as a skipped row. Tap Cancel: nothing changes. Tap Clear set again, then confirm. *(criterion 2)*
  6. Expect: you're back on the list with that workout still open. The row is still there, at the same position, and reads **Skipped** with no values and no note. *(criterion 3)*
  7. That exercise's Progression line: the workout is now ignored for this exercise. The clean count may drop by one if that workout was clean, but it doesn't go back to 0 because of this. *(criterion 5)*
  8. Go back and open the **second** exercise again. Its sets for that workout and its Progression line are exactly as noted in step 2. *(criterion 4)*
  9. Optional: Settings → Export data. In the sets file, the cleared row is still there with empty weight/reps/rung/duration/quality/comment, `done` false and `skipped` true.
  10. Today: no "Resume" appears for that old workout.
  11. Repeat steps 3–6 once for a ladder exercise and once for a skill-hold exercise, if you have history for them.

### Step 2 — Hide "Mark not skipped" on a cleared set
- Files: `exercise-history.js`
- What to do:
  - Add a module-level function `isClearedSet(set)` returning `set.skipped && set.weight == null && set.reps == null && set.rung == null && set.duration == null`.
  - In `renderEditSet`, render the `es-toggle-skip` button only when `!isClearedSet(set)`, and attach its click listener only if the button exists. Nothing else changes: "Clear set" and "Save changes" stay. Saving with real values is how a cleared set gets logged again.
  - Don't touch `session.js` ("Tap to undo" in a live session stays as it is).
- How the owner tests it:
  1. Reload twice. Exercises → the exercise from Step 1 → open the workout → tap the cleared row (reads "Skipped").
  2. Expect: the edit page shows **Clear set** only. There's no "Mark not skipped". The number fields show 0, the note is empty and the first rung is pre-selected (ladder/hold).
  3. Tap Back. Now find an **ordinary** skipped set that still has values: either one marked skipped by "Finish workout" (start a workout, log one set, tap Finish workout, then open that exercise's history), or tap a logged set in an old workout and tap **Mark skipped**.
  4. Tap that ordinary skipped row. Expect: **Mark not skipped** is still shown. Tap it: the set goes back to how it was.
  5. Optional: open the cleared set again, type real values, tap **Save changes**. Expect: the row now shows those values as a logged set.

### Step 3 — Remove the delete-a-set helper
- Files: `db.js`
- What to do: delete the `deleteSet(id)` function. Search the whole repo for `deleteSet`: there must be no matches left in any `.js` or `.html` file. `eraseAllData()` stays (Decided 4).
- How the owner tests it: reload the app twice and open Exercises → any exercise → a workout → a set. The page opens normally and there are no red errors in the browser console. Clear set still works as in Step 1. *(criterion 6)*

### Final step — Docs and backlog
Done in the same commit as the last code step, or as its own docs commit right after. Places are given by heading or quoted text, not line numbers.
- `docs/backlog.md`:
  - Under **Bugs**, remove **only** the item "### Deleting a past set scrambles that workout" (its Where / What goes wrong / Decided bullets).
  - **Keep** the new bug "Editing an old set can reopen an abandoned workout" and the Housekeeping item about the `db.js` comment.
  - In Story 3 (Workout history), the decision bullet starting "**"Delete a set" in this screen.**" says "the same **Clear set** behaviour as the bug fix above". Reword it to point at the built behaviour (e.g. "the same **Clear set** behaviour as Exercise History"), because "above" will no longer exist.
  - Don't change Story 3's criterion "I can edit or delete a set from there…".
- `docs/user-flows.md`, Exercise history step "**Editable:**": replace "or **Delete set** (confirm sheet)" and the bug note "*(Delete set currently scrambles…)*" with "or **Clear set** (confirm sheet): the row stays, its values and note are erased, and it's marked skipped. A cleared set offers no 'Mark not skipped'; saving it with values logs it again."
- `docs/requirements.md`, "### Exercise history + editable past sets": "or delete it" → "or clear it (values and note erased, row kept as skipped)".
- `docs/design-spec.md`, the "*Edit past set:*" bullet:
  - "Delete set" pill → "Clear set" pill (danger outline).
  - "Delete asks in a confirm sheet" → "Clear asks in a confirm sheet".
  - Add: "Mark not skipped" is hidden on a cleared set.
  - Remove the note "*(Delete set is a known bug…)*".
- `docs/data-model.md`, Set entity → "How set rows behave":
  - In the "**Rows are never added or removed during a workout.**" bullet, remove "*(Exercise History's "Delete set" currently does this…)*".
  - In the "**States:**" bullet, add the **cleared** state: `skipped:true, done:false`, weight/reps/rung/duration/quality `null`, `comment ''`, written only by Clear set in Exercise History, with `modifiedAt` not bumped.
  - Add how "cleared" is recognised (skipped and weight/reps/rung/duration all empty), and that Exercise History hides "Mark not skipped" for it.
- `docs/architecture.md`, "## Rules every change must follow" → "**Never delete a Set row from a session.**": remove "*(Known violation: … )*" and add "Exercise History's Clear set does exactly this."
- `docs/progression-engine.md`, "## 4. Skipped-set rule": add one bullet: "Clear set in Exercise History produces a skipped set, so the same rule applies." This doesn't change any engine rule and needs no §7 scenario.
- `CLAUDE.md`:
  - Coding standards → "**Never delete a Set row from a session.**": replace "(The existing "Delete set" in Exercise History breaks this rule…)" with "(Exercise History's 'Clear set' does exactly this.)"
  - "## Current focus" → "**Next:**": drop "starting with the Delete-set bug".
  - Decisions log: add "2026-12-28 — **Clear set built** (replaces Delete set): blanks weight/reps/rung/duration/quality/comment, done false, skipped true, row kept; `modifiedAt` not bumped so old sessions don't revive; 'Mark not skipped' hidden on a cleared set; `deleteSet` removed; Erase everything is the only thing that removes set rows."

## Docs the next agents should read
- `CLAUDE.md`
- `features/clear-set/story.md`
- `docs/data-model.md` (Set entity, "How set rows behave")
- `docs/progression-engine.md` §4
- `docs/design-spec.md` ("*Edit past set:*") for the ux-designer
- `docs/user-flows.md` (Exercise history, "**Editable:**")

## Risks
- **Live session "Tap to undo" on a cleared set** (left alone by decision). If the cleared set belongs to a session still open today, tapping the Skipped row in that session turns it into an unlogged row with empty values. It would show e.g. "0 kg × null reps" or a blank rung. This is rare, and the owner accepted it.
- **A workout may stop counting on Today.** Because `done` becomes false, clearing a logged set can drop a workout below 3 logged sets, so it disappears from the week strip / "Last workout". This is expected.
- **Same exercise twice in a day.** If the cleared set is in a non-main block (e.g. a check set), progression for that exercise is unchanged, because the engine judges only the main block (§5b).
- **The edit page on a cleared set** shows 0 for the numbers and the first rung pre-selected. "Save changes" re-logs it as done with those values. That's intended as the way back.
- **"Clear set" stays visible on an already-cleared set.** Clearing again changes nothing. The ux-designer may choose to hide it too.
- `CLAUDE.md` and `docs/BUILD-SPEC.md` have uncommitted changes in the working tree. The builder should not sweep those into the feature commits by accident.

## Questions / blockers
- None.
