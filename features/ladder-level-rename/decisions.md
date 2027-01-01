# Decisions — ladder-level-rename

Small questions the lead answered between the gates (safe, reversible defaults). The owner reviews these at Gate 2.

## 1. Typing an existing level's name over another level is not a rename (Step 2)
- **Question:** in Easy, Medium, Hard, removing the Hard box and typing "Hard" over Medium counted as "Medium renamed to Hard". With option A (Step 3) past Medium sets would become Hard, merging two levels for good: the merge Gate 1 answer 4a wanted to prevent.
- **Chosen:** a box counts as a rename only when its new name isn't one of the old level names (capitals ignored; changing only the capitals of the box's own name is still a rename). Otherwise the old level counts as removed: its days move to the nearest easier level (with the remove sheet), and past workouts keep their names.
- **Why:** safe, nothing in history is merged; renaming to a truly new name still works.
- **How to reverse:** drop the "new name isn't an old level name" condition in `levelChanges` in `exercises.js`.

## 2. Typing another level's name in different capitals (Step 2)
- **Case:** Easy, Medium, Hard; the Hard box removed and "hard" (lower case) typed over Medium. Both Medium and Hard count as removed and their days move to Easy (the remove sheet lists both); the new level "hard" has no days. Past workouts keep their names.
- **Chosen:** accept as is (rare, nothing merged, the sheet tells you before anything is saved).
- **How to reverse:** treat an old name as kept when a box matches it with capitals ignored, in `levelChanges` in `exercises.js`.

## Gate 2 (2027-01-01)
Owner: checklist passes, all decisions and QA notes accepted. QA note 1 (old removed-level sets can join a later rename to the same name) added to the backlog Bug "Edit set rewrites a set on a removed level to the easiest level".
