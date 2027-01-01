# Decisions — convert-with-ai

Small questions the lead answered with a safe, reversible default between the gates. The owner reviews them at Gate 2.

1. **Step 1: the by-hand sheet's fixed texts now pass through `escapeHtml`, and its ids are `cbh-text` / `cbh-done`** (were `p-copy-text` / `p-copy-done`, used nowhere else). Looks identical on screen. — Reverse: edit `copyByHandSheet` in `ui.js`.
2. **Step 2: the 4 extra dev-check lines were picked by the builder** (`Wall shift | 3x8/side | BW`, `Dumbbell row | 3x10/arm | 30 kg | 90s`, `Wrist curl | 3x15/hand | 8 kg | 60s`, `Cable fly | 3x12 | 15 kg | -`), because the plan's `Plate pinch` line is a timed target (a hold), so it couldn't test rest `-` on a weighted line. — Reverse: edit `plan-prompt-test.js`.
3. **Step 2: the distance example inside the rule sentence** (`Farmer carry (40 metres) | 3x1 | 24 kg per hand`) is not read by the dev check. — Chose: leave it out (keeps the checked counts as planned). — Reverse: add it as a 5th extra line in `plan-prompt-test.js`.
4. **Step 2: dev page extras**: `plan-prompt-test.js` reuses `MODES`, `escapeHtml`, `modeLabel` from `util.js` (no database), a `#prompt-box { height: 480px; }` rule in the dev page's own style block, and the prompt's character count is shown. Dev only. — Reverse: edit the dev files.
5. **Step 3: the pasted-instructions check uses the prompt's own first 50 characters** (`AI_PROMPT.slice(0, 50)`) instead of a hand-typed phrase, so it can't drift from the prompt. — Reverse: put back a fixed phrase in `plan-import-screen.js`.
6. **Step 3: the pasted-instructions check also fires when the box holds the instructions plus a plan** (e.g. a whole chat pasted), since it looks for the phrase anywhere. The notice tells the person to paste only the chat's answer. — Reverse: check only the start of the text (`startsWith`).
7. **Docs step: the empty backlog Ready section reads "None ready right now."** (the file's usual style). — Reverse: edit `docs/backlog.md`.
8. **Docs step: CLAUDE.md's "Next:" line** now says the backlog has no Ready items and the owner picks from Bugs, Housekeeping and Ideas. — Reverse: put back "the backlog's Ready items; the owner picks."
9. **Fix round 1 (QA question 3): the AI example's Lat pulldown note "(slow negatives)" became "(slow lowering)"**, so the example doesn't contradict the rule that "negatives" is a level. — Reverse: put back the old note in `AI_PROMPT_EXAMPLE` and `plan-prompt-test.js`.
