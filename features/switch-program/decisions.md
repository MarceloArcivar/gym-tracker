# Decisions — switch-program

Small questions decided by the lead between the gates (safe, reversible defaults). The owner reviews these at Gate 2.

## 1. No error handling around the open-workout check (Step 3)
- **Question (builder):** if `getInProgressSession` fails (a database read error, very unlikely), nothing catches it, so tapping "Make active" would do nothing: no sheet, no change.
- **Chose:** leave it as built.
- **Why:** it can't damage data (the check only reads), and tapping again retries. The plan didn't ask for it.
- **How to reverse:** wrap the check in `switchTo` (programs.js) in try/catch so a failure just leaves the sentence out. A two-line change.

## 2. Builder extras in the docs step (accepted by the lead)
- **data-model.md:** dropped the "(see `backlog.md`)" pointer after "no way to delete a program", since no backlog item covers deleting. **Reverse:** re-add the pointer (or add a delete-program backlog item).
- **requirements.md:** the acceptance text also states two behaviours the plan only listed as risks (streak/goal recalculated with the new goal; an open workout's Resume returns after switching back). Both describe the code as built and were accepted at Gate 1 (Q1, Q4). **Reverse:** delete those two sentences.
- **programs.js header comment** not updated to mention the list (file not listed for the docs step). **Reverse / fix:** one-line comment change, can go into Housekeeping.

