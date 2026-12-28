# Decisions — progress-dashboard

Small questions answered by the lead between the gates (safe, reversible defaults). Reviewed by the owner at Gate 2.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|

Gate 1 (2026-12-28): owner accepted all recommendations — plan Q1–Q12 as recommended (tab order Today · Progress · Program · Exercises · Body; Last 4 weeks = this week + 3 full weeks, goal × 4; days trained like Today; all logged sets counted; findPrs with level-ups separate; exercise listing/judging rule; all 7 muscles shown; period resets on tab tap; history opens in Exercises tab with "Progress" back; empty state only when nothing ever logged; no loading step; Holding name kept with Exercise History wording); UX required changes 1–7; UX Q1 Stalled on Progress = quiet extension, record in CLAUDE.md log; Q2 order Progressing → Stalled → Holding; Q3 leave Today pill, add backlog item "Today pill says days"; NO optional UX suggestions. 9 app files as one feature.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|
| 1 | Step 1: the "Since Monday" / "Since ‹date›" line needs `periodStart` from `progress.js`, which arrives in Step 2. | Step 1 shows a placeholder; Step 2 builds the real line (same file, already in Step 2). | Avoids a duplicate date helper; no change to what you'll see at the end. | n/a (ordering only). |
| 2 | Step 4: Holding rows read "2 of 3 clean sessions · Day B" without Exercise History's "at 40 kg". | Kept short, as the UX review worded it. | The row stays one short line; the history page (one tap) shows the level. | Add `at ${level}` to `holdingText` in `progress-screen.js`. |
| 3 | Step 4: days not in the active program (old program days) are listed after the program's days. | Sorted after them by their own order. | The plan only said "then any other days". | Change `orderOf` in `progress-screen.js`. |
| 4 | Step 6: as planned, tapping the **Exercises tab** while a Progress-opened history shows kept that history (back still "Progress"), but the plan's own test expected the library list. | Small follow-up in the same Step 6 files: a tab tap passes `{ fromTab: true }`; `renderExercisesScreen` drops a Progress-opened history back to the library. A history you opened yourself from the library still stays open on a tab tap (unchanged). | Matches the approved test; few lines, no data involved. Side effect: an unsaved Edit exercise form opened from a Progress-opened history is dropped on an Exercises tab tap (nothing saved is lost). | Revert the follow-up commit "step 6 follow-up". |
| 5 | Step 6: Exercise History remembers an open set editor across tab switches, so opening an exercise from Progress could first show an old set editor. | Same follow-up: opening a history from Progress starts on the history list (Exercise History's view state is reset). | Avoids showing a set of a different exercise under "Progress"; no data involved. | Revert the follow-up commit. |
| 6 | Docs step: the note under the tiles says "3 or more logged sets"; the real rule also counts a workout where every planned set was logged when fewer than 3 were planned. | Left as the UX review worded it (requirements.md states the full rule). | Rare edge; Today's docs word it the same short way. | Reword the note in `progress-screen.js`. |
| 7 | Docs step: `docs/open-questions.md` item 11 still reads "plateau/regression quiet, history view only". | Left unchanged (it records a resolved question as it was); the decisions log records the Progress extension. | It's a historical record. | Add a note to item 11. |
