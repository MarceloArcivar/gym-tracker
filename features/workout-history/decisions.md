# Decisions — workout-history

Small questions answered by the lead between the gates (safe, reversible defaults). Reviewed by the owner at Gate 2.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|

Gate 1 (2026-12-28): owner accepted all recommendations — plan Q1–Q10 as recommended (fix Resume bug in Step 2 via updateSet touch:false; keep counting rule; full-screen view via router; Today row always shown; In progress shown; PR = best at the time; delete only with 0 logged; all programs listed; Error handling in Step 1; Story 1 gets Progress link); UX required changes 1–13; UX Q1 split PRs/level-ups, Q2 back label "Today", Q3 hide values on Not logged rows; no optional UX suggestions. Data: deleteEmptySession approved (only with zero logged sets). 9 app files kept as one feature.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|
| 1 | Step 5: a logged set whose exercise was removed from the library has no wording in the UX review. | Shows "Logged" (row not tappable). | Practically unreachable: deleting an exercise is refused while any set uses it. | Change the `'Logged'` text in `setStateText` in `past-workouts.js`. |
| 2 | Step 5: a PR on a swapped-in exercise that isn't planned that day counts in the list's "N PRs" pill but gets no heading pill in the detail (it has no block of its own). | Kept as built. | Rare; the UX review only covers planned blocks; the set row still names the exercise. | Add a pill on the swapped set row in `setRowHtml`. |
| 3 | Step 6: "Delete this workout" also shows on a still-open ("In progress") workout with 0 logged sets (e.g. just started and left). | Kept as built (shown whenever 0 sets are logged, as the plan and UX review say). | Safe: nothing is logged; deleting simply stops Today offering Resume for it. | Change the condition to `row.done === 0 && !row.open` in `renderSession` in `past-workouts.js`. |
