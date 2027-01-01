# Story — copy-plan-as-text

Source: `docs/backlog.md` → Ready → "Copy my plan as text" (copied exactly below).

## The backlog item
### Copy my plan as text
- Export the active program in the same text format the importer reads (`user-flows.md` Flow 6), copied to the clipboard. This makes import ↔ export a round trip.

## Acceptance criteria (draft approved by the owner at Gate 1, 2027-01-01)
The backlog item has no numbered criteria; these are the lead's recommended draft, written from it.

1. The Program tab's overview (when there is an active program) has a **"Copy my plan as text"** action near "Import a new program from text". It is not shown on the "No program yet" screen.
2. Tapping it copies the **active program** to the clipboard as text in the importer's format (Flow 6): one line per day, `Day N – <day name>`, then one line per exercise `name | sets x target | load | rest`, days in their order, exercises in their order. A short confirmation says it was copied.
3. Every planned detail the importer can read is written out: sets, reps or seconds, rep range top ("3x8-10"), per side ("/side"), the weight in kg, added weight ("+10 kg"), bodyweight ("BW"), a weight label (e.g. "Light"), rest time (or "-" for no rest timer) and an exercise's note ("(…)").
4. **Round trip:** pasting the copied text into "Import a new program from text" and reading it gives the same days and the same exercises with the same targets (apart from the differences listed in plan.md), and every exercise **matches the library** (no new exercises, no duplicate). Anything the importer asks (e.g. which level of a ladder) has the originally planned answer as an obvious choice.
5. If the browser refuses the clipboard, a notice says so and offers the text another way (e.g. shown in a box to select and copy by hand). Nothing fails silently.
6. **Writes nothing:** no program, day, exercise, workout or set changes. Works offline.
7. The docs describe the action (`requirements.md`, `user-flows.md`, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`.

## Out of scope
- Copying an inactive program (only the active one).
- Exporting workout history (CSV export already exists in Settings).
- The "Convert with AI" prompt helper (separate backlog item).
- Changing the importer's format or parser, apart from reading a level after "BW" (`BW – <level>`, Gate 1 answer 1).

## Gate 1 answers (2027-01-01, all recommendations accepted)
1. Yes: the importer learns `BW – <level>` (also `BW: <level>`); plan Step 1 is built.
2. Program name and weekly goal are not written; the success notice says so.
3. Empty days are left out.
4. A skill-hold with per side is written without `/side` (accepted loss).
5. A weight still to fill in (0 kg + label) is written as the label alone.
6. The action shows even when the program has no exercises; tapping it shows "Nothing to copy".
7. Criterion 2 reworded to `Day N – <day name>`; criterion 4 allows the differences listed in plan.md.
8. The clipboard fallback is tested via the computer's network address; no dev switch.
UX: all required changes; optional 1 (tip under "Show the format") yes; optional 2 and 3 no.
