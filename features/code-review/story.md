# Story — code-review

Source: `docs/backlog.md` → Idea → "Full code review for duplication and speed" (copied exactly below). The review itself was done by the lead, read-only, before this flow started. Its findings are in `features/code-review/review.md`, and the owner approved the scope on 2026-12-31.

## The backlog item
### Full code review for duplication and speed (owner request, added 2026-12-31)
- The app was built feature on feature, so the same values or logic may now live in several places. The architect reviews the whole codebase and lists repeated values and logic, dead code and anything slow, each with a recommendation. The owner approves the cleanups one by one. **No behaviour change**: the app looks and works exactly the same, only simpler and faster.

## Owner decisions already made (2026-12-31, before Gate 1)
- Scope: **all** speed fixes (S1–S6), **all** duplication cleanups (D1–D8) and the dead code (X1). The two items under "Not worth doing" in review.md are skipped.
- The three bugs the review found (B1–B3) are **fixed in this round**, as separate steps after the cleanup. Reason: if anything on screen changes, it can be traced to a bug fix and never to the cleanup.
- Built with `/build-feature`, full path, because B3 changes Settings wording.
- Mid-build check after the Progress step (S4), because it changes how the engine's judging code is fed.

## Hard boundaries
- `progression-rules.js` is **not edited** (engine judging code). `compareSessions` ↔ `sessionPerformance` stay a keep-in-step pair.
- No schema change, no data written differently, no new files (so `sw.js` stays as it is).
- Every CLAUDE.md coding standard still holds (write straight to Dexie and re-read after writes, never delete a Set row, main tabs never import each other, and so on). Keeping data in memory is only allowed for **reading**. After any write the screen re-reads from Dexie.

## Acceptance criteria (DRAFT — needs owner approval at Gate 1)
Cleanup, no behaviour change:
1. **S1 Today:** shows exactly what it showed before (hero day and its "Up next / Continue" line, Resume when a workout is open, week dots, "N / G days", streak, Last workout card, the other days' "Last done" lines, the untagged card). It reads all sessions and all sets at most once per opening, with no query per session.
2. **S2 Start workout:** starting or resuming a day works as before: the same session is resumed under the same 12 h rule, and a new session gets the same pre-filled values. There is no query per past session.
3. **S3 Log set:** logging, skipping, unskipping, swapping, correcting a set, carry-forward, the rest timer, the hold flow, the level-up takeover (fires exactly once, when crossing into Ready) and the summary all behave as before. One Log set tap reads the workout's sets from Dexie far fewer times than today, and "Last time" is read once per exercise per workout opening. After every write, what's shown comes from a re-read.
4. **S4 Progress:** the figures, the groups (Progressing / Stalled / Holding, with their reason lines) and the muscle bars are identical to before for both periods. The engine states come from `judgeProgression` fed with the already-loaded data (no `getProgressionState` call per pair). Switching periods doesn't re-read the database. `engine-test.html` still passes every scenario.
5. **S5 Exercise History:** states, Best pill, PR and Level-up tags, trend and session list are identical. Opening or closing a session row doesn't re-read the database or re-run the engine. After an edit or Move-to, the page re-reads.
6. **S6 Search:** the Exercises search and the day editor's picker filter in memory, letter by letter, with the cursor kept in place. Results are the same as before.
7. **D1–D4, D7, D8 shared helpers:** one date formatter, one comma-aware number parser, one m:ss clock, one workout-totals helper, one qualities list, one rung-position helper (outside the engine file), mode names in one place, one dial-size constant, one download helper. The "3 sets" and "2:00" texts follow their constants. Every screen shows the same words and numbers as before.
8. **D5:** Exercise History marks PRs and level-ups with `findPrs`, and its own copy is removed. Same tags as before.
9. **D6:** one sparkline helper. The Body trend and the Exercise History trend look exactly as before (size, line, end dot only where it was).
10. **X1:** `getSample` is removed from `seed.js`. Nothing else uses it, and loading a sample still works.

Bug fixes (behaviour changes on purpose):
11. **B1:** in the day editor, a target weight typed with a comma ("22,5") saves as 22.5 kg. The other number fields there (sets, reps, top of range, seconds, rest) and the new program's weekly goal accept a comma the same way.
12. **B2:** when two workouts share a date, Today's Last workout, Past workouts and the summary's "last time on this day" all order them by the same rule. The engine's order is unchanged.
13. **B3:** Settings → Check my library no longer shows the old conversion list's names under "In the plan but not on this device". The "Maybe bodyweight too" note reads naturally for a friend (wording from the ux-designer). The conversion itself still works where it applies.

Docs:
14. `architecture.md` (helper list, how Progress feeds the engine), `requirements.md` and `user-flows.md` (B1–B3), CLAUDE.md (coding-standards helper list, a decision entry, Current focus) describe the code. The backlog item is removed from `docs/backlog.md`.

## Out of scope
- Sharing the hold dial, rest bar or steppers between the workout screen and the quick timer.
- Past workouts reloading on list ↔ detail.
- Removing `presets.js`.
- Any engine rule change.

## Gate 1 answers (2026-12-31, all recommendations accepted)
Path: full. Data: no change. App files: 21 in 17 steps (≤ 3 each) + final docs step, kept as one feature. Mid-build check after Step 11 (Progress). Criteria above approved as drafted.
UX: all 3 required changes in ux-review.md ("Maybe bodyweight · N" + new note; "Already bodyweight · N", mode-only rows + new note; design-spec.md and user-flows.md Flow 7 text). No optional suggestions.
Plan questions:
1. B2 order = date, then `lastActivityAt(session, all its sets)`: yes.
2. "Last time" / pre-fill (`getPreviousExerciseSets`) left out of B2: yes.
3. PR marking and the engine keep their own order: yes.
4. S4 feeds `judgeProgression` the same subset as today, from in-memory maps: yes.
5. B1 rounds sets, reps, top of range, seconds (min 1) and the goal (1–7); weight keeps decimals; no hint text: yes.
6. Step 15 fixes the Correct-set sheet −/+ comma bug and the plan-import goal comma: yes.
7. B3 drops `missing` from `checkLibrary`: yes.
8. Keep the "Already bodyweight" section with the new wording: yes.
9. Download helper releases the link after 10 s for both: yes.
10. architecture.md `CACHE_NAME` corrected to v14: yes.
11. New backlog Bug (final step): changing an exercise's mode while it's in a day leaves that day's target in the old mode (e.g. "3 × undefined @ undefined"). Not fixed this round: yes.
- 2026-12-31: Owner's mid-build check after Step 11 passed (Progress identical on phone vs local, engine-test 17/17).
