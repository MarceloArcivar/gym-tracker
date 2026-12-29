# Decisions — starter-library

Small questions the lead answered between the gates, with how to reverse each. Reviewed by the owner at Gate 2.

## 1. "Keep in step" note in seed.js's header (Step 2 builder question 1)
- **Chose:** add one comment line to `seed.js`'s header in the final docs step: names shared with `starter-exercises.js` must stay identical (name, mode, rungs).
- **Why:** the plan's Risks wanted the note in both files; Step 1 had said to leave the header alone. Comment only, no behaviour change.
- **Reverse:** delete that one comment line.

## 2. Restore of a backup with 0 programs and 0 exercises (Step 2 builder question 2)
- **Chose:** say in `user-flows.md` Flow 7 item 2 (final step) that the reload after such a restore also adds the starter list, like any empty phone.
- **Why:** it's what the code does (the first-open rule); the doc should say so. No code change.
- **Reverse:** remove the half sentence.

## 3. QA round 1 notes 2–5 (no change)
- **Chose:** keep as is. (2) A phone with 0 programs but some exercises gets no automatic list (the button covers it). (3) A phone with 0 programs whose exercises were all deleted gets the 76 back on reload. (4) If another tab adds exercises between confirm and add, fewer are added; the notice shows the real number. (5) `mockups.html` keeps the old sample names (original visual reference, never updated).
- **Why:** all follow criterion 1 or are very unlikely; no data at risk. Note 1 (architecture.md wording) was fixed.
- **Reverse:** each would be a small follow-up change if ever wanted.
