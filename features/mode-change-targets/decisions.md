# Decisions — mode-change-targets

Small questions the lead answered between the gates, with a safe, reversible default. The owner reviews them at Gate 2.

| # | Question | Chosen | Why | How to reverse |
|---|---|---|---|---|
| 1 | Step 2: when the mode changes on an exercise that's in no day, the save (unchanged otherwise) now also shows the "Couldn't save the exercise" notice if it fails. Before, a failure there showed nothing. | Keep | ux-review required change 4 asks for a notice on any failure in the mode-change path; nothing changes when the save works. | In `saveModeChange` (`exercises.js`), move the `updateExercise` call outside the `try`. |
| 2 | QA: the sheet's day list comes from a read just before it opens; an edit in another browser tab while it's open could make the text slightly out of date. The save itself re-reads inside its transaction, so the data is always right. | Accept | Only the wording could lag, never the data; a second tab mid-edit is very unlikely. | Re-read the days inside `saveModeChange` after the sheet closes and re-ask if they differ. |
