# Decisions — engine-test-page

Small questions answered by the lead between the gates (safe, reversible defaults). Reviewed by the owner at Gate 2.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|

Gate 1 (2026-12-29): owner approved the draft criteria 1–6 and accepted all recommendations — light path; option B (pure judgeProgression in new progression-rules.js, getProgressionState becomes a loader); ?show-fail row; only the 17 §7 scenarios; dev page loads its own .js files (no inline script); "real engine" = same judging code fed made-up data, loader covered by the Step 1 mid-build check; fix the §5 swapped-out sentence in progression-engine.md in the docs step; docs note "reload twice". 6 app files as one feature, 3 steps. Mid-build check after Step 1.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|
| 1 | Step 1: the plan's literal text would have reused the name `sets` inside a block that already has its own `sets`, feeding the wrong rows to the main-block check. | The input is unpacked as `sets: givenSets` inside `judgeProgression`; callers still pass `sets`. | Following the text literally would have changed engine results; the rename keeps them identical. | Rename the inner `sets` variables instead (bigger change). |

Mid-build check after Step 1 (2026-12-29): owner tested in the app — everything matched (takeover once, Bench press Ready on Push / 1 of 3 on Pull, Overhead press 2 of 3, Barbell row 1 of 3 both days, Progress agrees, Move to 42.5 kg works).
| 2 | Docs step: older CLAUDE.md log entries still say "sessionPerformance in progression.js". | Left as written (historical records); the new 2026-12-29 entry records the move. | Past log entries describe what was true then. | Edit those two entries. |
| 3 | Docs step: found an existing code-vs-docs mismatch — a Ready result also carries `sessionsCount`, which the §8 return shape in progression-engine.md never listed. | Not fixed here (the plan said "same return shape"); raised with the owner at Gate 2. | Pre-existing, wording only, no behaviour involved. | n/a |
