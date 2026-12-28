# QA report — clear-set — round 1

Overall: PASS

## Acceptance criteria

### 1. "In Exercise History, tapping a past set shows a **Clear set** button where **Delete set** used to be."
- Code check: PASS. `exercise-history.js:252-255` renders `Mark skipped / Mark not skipped` plus `<button ... class="pill pill-line pill-btn danger" id="es-clear">Clear set</button>` in the same `.card-actions` row. The text "Delete set" no longer appears in any `.js` or `.html` file except `mockups.html:548`, which the owner decided to leave alone. On an already-cleared set the whole row is left out on purpose (UX Required 3, `exercise-history.js:251`).
- Owner test: Exercises, then an exercise with history. Tap a past workout's date, then tap a logged set. The buttons read **Mark skipped** and **Clear set**. There is no "Delete set".

### 2. "Tapping Clear set first asks for confirmation, explaining the set will be emptied and kept as a skipped row."
- Code check: PASS. `exercise-history.js:268-278`: `confirmSheet` with the title "Clear this set?", `confirmLabel: 'Clear set'` and `danger: true`. Nothing is written unless `ok` is true (`if (!ok) return;`).
  - For a logged set the message is "<set> from <date> will be emptied and kept as a skipped set. Its values and note are removed for good. This can't be undone."
  - For a skipped set it is "This skipped set from <date> will be emptied. …". `formatSet` is only called for logged sets, so the message never shows "null".
  - The text matches UX Required 1 word for word. If saving fails, the app shows `noticeSheet` "Couldn't clear that set" / "Nothing was changed. Please try again." and stays on the edit page (`:279-285`, UX Required 2).
- Owner test:
  1. On the edit page of a logged set, tap **Clear set**. A sheet titled "Clear this set?" names the set and date and says it will be "emptied and kept as a skipped set". The confirm button is red.
  2. Tap **Cancel**. Nothing changes, and you are still on the edit page.
  3. Open a set that is already **Skipped** but not cleared, for example after tapping **Mark skipped**. Tap Clear set. The message starts "This skipped set from …" and doesn't show any values.

### 3. "After clearing, the row is still in that workout and shows **Skipped**; its weight, reps, hold time, rung and comment are empty."
- Code check: PASS.
  - `db.js:258-263` `clearSet` runs a single `db.sets.update` that sets weight, reps, rung, duration and quality to `null`, comment to `''`, `done: false` and `skipped: true`. `modifiedAt` is not bumped (owner decision). Nothing is deleted, so the row keeps its `order` and `sessionId`.
  - After a clear, `exercise-history.js:286-288` goes back to the list and keeps `openSessionId`, so the workout stays expanded.
  - The list row shows "Skipped" when `s.skipped` (`:205`). `s.comment` is `''`, so no note is appended.
  - The edit page of a cleared set shows 0 in the number fields and the first rung selected, with the note "This set was cleared. To log it again, type what you did and tap Save changes." (`:256-258`, UX Required 4). That is the accepted design. The stored values are empty.
- Owner test:
  1. Confirm the clear. You return to the list with the same workout still open.
  2. The row is in the same position and reads **Skipped**, with no values and no note.
  3. Tap that row. The page shows the fields, the Note (empty), the line "This set was cleared. To log it again, type what you did and tap Save changes." and **Save changes**. There are no Mark not skipped / Clear set pills.
  4. Optional: Settings → Export data. In the sets CSV, that row has empty weight, reps, rung, duration, quality and comment, with done `false` and skipped `true`. `export.js:53-60` prints null values as empty cells.

### 4. "Every other exercise in that workout looks and counts exactly as before."
- Code check: PASS.
  - The row is never removed, so `buildChunks` (`util.js:86-93`) still slices every block at the same positions. Every reader that counts rows sees the same grouping:
    - the engine (`progression.js:76-79`)
    - the session screen and summary (`session.js:1272`)
    - carry-forward (`session.js:1065-1071`)
  - Other exercises' Exercise History, best/PR, trend, "last time" and pre-fill only read their own sets (`exerciseId` index), and those are not touched.
  - The only effect on the workout as a whole is on Today. `progress.js:24` counts only `done` sets, so a workout can drop below 3 logged sets and leave the week strip / "Last workout". The plan lists this as an expected risk. It is a workout-level count, not another exercise's figures.
- Owner test:
  1. **Before** clearing anything, open the **second** exercise of a workout that has at least two exercises. Note that workout's sets and the Progression line.
  2. Clear a set in the **first** exercise of that workout.
  3. Reopen the second exercise. Its sets for that date and its Progression line are exactly as you noted.
  4. If that workout is still the most recent one for the second exercise, start that day again. The second exercise's "Last time" line and pre-filled values are unchanged.

### 5. "The cleared set doesn't count toward progression and doesn't reset a streak (like any skipped set)."
- Code check: PASS.
  - **Engine.** `progression.js:85` sets `anySkipped` when a main-block set is skipped. `:102` then removes that session from the series, so it neither counts nor resets. This matches `progression-engine.md` §4 and its new bullet at line 58. The session still counts as resolved (`:86`), so it doesn't stay "in progress". For a swapped-in exercise (`mainIdx === -1`), `sets = ownSets` includes the cleared row, with the same result.
  - **Scenario 6 (§7) walk-through.** Sessions ✅ (cleared) ✅ ✅: the cleared one drops out, 3 clean sessions remain, so the state is **Ready**. Same result as a plain skip.
  - **Cleared set outside the main block** (a check-set block): it falls outside the main-block chunk, so it has no effect. Matches §5b and the plan's Risks.
  - **Session ordering.** `modifiedAt` is not bumped, so the order of sessions on the same date (`:93-98`) is unchanged.
  - **PR, best set and trend.** These read only `done` sets: `exercise-history.js:69,76` and `session.js:1249,1295,1305`. With `done: false`, a cleared set is excluded.
  - **"Last time" and pre-fill.** `getPreviousExerciseSets` skips sets that aren't `done` (`db.js:229`). Pre-fill falls back to the remaining logged sets of that session. If none are left, it falls back to the session before.
  - **Resume.** `isSessionOpen` (`db.js:190-192`) treats a skipped row as resolved and uses `modifiedAt`, which is not bumped. An old workout therefore doesn't come back as "Resume".
- Owner test:
  1. Before clearing, note the exercise's Progression line, for example "Building · 2 of 3 clean sessions at 60 kg".
  2. Clear one set from a **clean** workout of that exercise. The count drops by at most one, for example to 1 of 3. It does not go to 0 just because of this.
  3. Clear one set from a workout that **missed** target. If that workout was breaking the streak, the count can go **up**, because the miss is now ignored.
  4. On Today, no "Resume" appears for that old workout.
  5. In the history list, the "Best" pill and PR tags never show the cleared values.

### 6. "Nothing left in the app can remove a set row."
- Code check: PASS.
  - A repo-wide search of `*.js` / `*.html` finds no `deleteSet`. The only `db.sets` writes are:
    - `bulkPut` of new rows (`db.js:250`)
    - `update` calls (`db.js:217,254,259`, `library-check.js:112`)
    - `db.sets.clear()` inside `eraseAllData` (`db.js:311`), which the owner placed outside this criterion
  - There is no `db.sets.delete` / `bulkDelete` / `where(...).delete()` anywhere.
  - `deleteWorkout` (`db.js:119-121`) removes only the workout record.
- Owner test: reload twice. Open Exercises, then any exercise, a workout, and a set. The page opens normally and the browser console shows no red errors. Clear set still works.

### 7. "The docs describe Clear set, and the bug is removed from the backlog."
- Code check: PASS. Each item below was checked against the code.

| File | What it now says |
|---|---|
| `docs/backlog.md` | The "Deleting a past set scrambles that workout" item is gone. The new bug "Editing an old set can reopen an abandoned workout" is kept (`:24-27`). Story 3 now points to the built Clear set (`:85,90`), and its "edit or delete a set" criterion is unchanged (`:79`). Housekeeping still has the `body.js` comment item (`:175`). |
| `docs/user-flows.md:62` | Describes Clear set, the cleared-set page and its note. |
| `docs/requirements.md:50-51` | "or clear it (values and note erased, row kept as skipped)", plus an acceptance line. |
| `docs/design-spec.md:167` | The Clear set danger pill, the confirm sheet, the "Couldn't clear that set" notice, and the cleared-set page with no pill row and its note. |
| `docs/data-model.md:138-140` | The known-violation note is removed. "Cleared" is listed as a state with its exact fields, `modifiedAt` not bumped, how it is recognised (`isClearedSet`), and what Exercise History hides. |
| `docs/architecture.md:99` | "Exercise History's Clear set does exactly this." |
| `docs/progression-engine.md:58` | §4 bullet added. No engine rule changed. |
| `CLAUDE.md` | `:83` Coding standards line updated. `:98` "Next" no longer mentions the Delete-set bug. `:126` decision recorded. |

- Owner test: none needed in the app. Optionally, search `docs/` for "Delete set". It should only appear in the older 2026-12-28 owner-stories decision line in `CLAUDE.md:124`, which is history.

## Rule checks
- UX required changes all done: yes.
  - R1: two confirm messages, `exercise-history.js:272-274`.
  - R2: exact notice wording, `:283`.
  - R3: pill row left out on a cleared set and listeners attached with `?.`, `:251-255, 263, 268`.
  - R4: cleared-set note, `:256-258`.
- CLAUDE.md coding standards: ok.
  - `confirmSheet` / `noticeSheet` from `ui.js` are used, with no `alert` / `confirm`, and the error detail goes only to `console.error`.
  - `clearSet` writes straight to Dexie, then the screen re-renders by re-reading.
  - No Set row is deleted.
  - The only imports are from `db.js`, `progression.js`, `util.js` and `ui.js`, so no tab imports another.
  - No inline scripts.
  - `isClearedSet` is a small module-level helper in this screen; there was no existing helper it should have reused.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a. No new file was added.
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok, based on reading the listed files. I can't run `git diff` (read-only), so I checked the content of each listed file against the plan.
  - The changed app code (`db.js`, `exercise-history.js`) matches the plan plus the UX changes.
  - `library-check.js`, `session.js`, `export.js`, `progress.js`, `progression.js` and `sw.js` show no clear-set changes.
  - The extra doc edits fall within what the owner accepted.

## Questions / blockers
- None blocking. Two notes for the owner, neither a failure:
  1. **Known, accepted risk (plan → Risks).** If a cleared set belongs to a workout that is still open, tapping its "Skipped" row in the live session ("Tap to undo", `session.js:1126-1129`) turns it back into an unlogged row with empty values. The row would then show "null" for reps (`session.js:409/412`, `${set.reps}`). A cleared set itself always shows "Skipped" everywhere: history list, session screen, summary and CSV. This only happens after that undo tap.
  2. **Rare edge, new observation.** Settings → Check my library → convert adds a `rung` to every set of an exercise being converted that lacks one (`library-check.js:108-112`), including a cleared set. It can only happen if a set of a still-weighted exercise from the conversion list was cleared **before** the conversion ran.
     - Afterwards that set no longer counts as "cleared" (`isClearedSet` needs `rung == null`), so "Mark not skipped" and "Clear set" show again on it.
     - It stays skipped, so progression is unaffected. It only matters if "Mark not skipped" is then tapped.
     - My recommendation: leave it. The conversion is a one-time action that has most likely already been run on your library. If you want it closed anyway, the fix is a one-line backlog item: skip sets where `skipped` is true and `reps` is empty during conversion.
