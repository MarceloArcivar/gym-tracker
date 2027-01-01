# UX review — code-review (duplication and speed cleanup, then bugs B1–B3)

Scope reviewed (as asked by the lead): B3 (Step 17), anything visible in B1 (Steps 14–15), and the look-unchanged checks for the shared sparkline (Step 4) and the shared Past workouts card (Step 5). Everything else in the plan is a no-behaviour-change cleanup and was not reviewed for UX beyond confirming it adds no new text or motion.

## Required changes (the builder must do these)
1. Replace the "Maybe bodyweight too" heading and note with the wording below. — Plan step: 17 — Why: story criterion 13. The current note ("Not in the conversion list — tell me if any should be.") is written to a developer. A friend can't "tell" anyone, and has never heard of a "conversion list". The new note also has to be true to what the app can do: an exercise's mode can only be changed in Edit exercise while it has **no** logged sets (`modeLocked` in `exercises.js`). It also says that leaving them as they are is fine, which is true: 0 kg weighted sets already count as bodyweight reps (2026-12-28 Calisthenics decision). The heading loses "too", because on a friend's phone there is usually nothing above it to be "too" with.
2. Rename the "Already correct" section, change its row line, and add a one-line note (wording below). — Plan step: 17 (settings.js `renderCheck`, wording only, same condition, same rows) — Why: story criterion 13 (no line that only makes sense for the owner's old library). On a phone with only the starter list it shows "Already correct · 2" with Push-up and Hanging Leg Raise. A friend reads that as "these 2 are correct", so the other 74 might be wrong. "Correct" only means something against the owner's private conversion list. This keeps plan Question 8's recommendation (keep the section, the lines are true). Only the words change, so the owner still sees his converted exercises listed there.
3. The removed "In the plan but not on this device" section must be removed from the docs' page descriptions too, in the wording given below. — Plan step: Final step (docs) — Why: CLAUDE.md "Docs move with the code". `design-spec.md` (Library check bullet) and `user-flows.md` (Flow 7 step 4) both name it today, and both also name "Already correct" / "Maybe bodyweight too".

## Optional suggestions (the builder ignores these unless the owner says yes)
None. The visible changes are small and the rest is a no-change cleanup. Nothing else on these screens is clearly worth changing in this round.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. Step 10 keeps the tap count, the row pop, the rest bar start and the slide to the next exercise. Fewer reads only make Log set feel quicker. Step 13's search stays letter by letter with the cursor in place.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok. No new components. B3 reuses `.section-label`, `.card`, `.lrow` and `.note` as today.
  - **Step 4, sparkline. Pixel-identical if the builder keeps these:**
    - The same `<svg class="spark" viewBox="0 0 W H" preserveAspectRatio="none" aria-hidden="true">`.
    - The same point maths, with `toFixed(1)` on every x/y and on the dot's cx/cy.
    - The `<circle class="spark-end" … r="4"/>` placed **after** the polyline, so it is drawn on top as today.
    - The exact sizes: Body 280 × 44, pad 4, no dot. Exercise History 300 × 48, pad 5, dot.
    - `''` for fewer than 2 values (each screen's own empty text stays where it is).

    The whitespace/newlines inside Exercise History's current svg string don't affect the drawing, so a single-line output is fine. No CSS change is needed or allowed (`.spark` / `.spark-end` stay in `style.css`).
  - **Step 5, Past workouts card. Identical:** both current functions output the same markup character for character ("card list-card" > `button.lrow.tap` with the id > `.tt` with "Past workouts" / "See and fix any workout" > `.more` chevronRight). Passing the id in keeps `h-past-workouts` / `pg-past-workouts`, so home.js and progress-screen.js wiring and the "Today" / "Progress" back labels are unchanged. Keep `type="button"`.
  - Step 4's `modeIconHtml` title: the plan already keeps the "Weighted" fallback for an unknown mode. ok.
  - Step 13's rest placeholder: `formatClock(120)` must give exactly "2:00", so the text stays "Default (2:00)". ok.
- Empty, error and offline states covered: ok. B3: with nothing to convert the existing "None — nothing in your library needs converting." stays. "Maybe bodyweight" and "Already bodyweight" stay hidden at 0, as today. No new error paths. Backup / convert notices are unchanged. No new files, so offline is unaffected.
- Reduced-motion respected for any animation: ok. No new animation. Step 10 must keep the existing pop / slide / level-up exactly, including their reduced-motion handling.
- Wording is plain and matches existing labels: issue, fixed by Required 1–2. Other Library check lines were checked and are fine for a friend: sub-line, "No muscle group", "Would be converted", its "None —" line, Convert card, done note. B1 (Q5): **no new hint text**. Sets, reps, top of range, seconds, rest and goal already open the number-only keypad (`inputmode="numeric"`), so a decimal is hard to type there. A rounded value simply shows as the whole number in the row after Save ("3 × 8 @ 22.5 kg"), which explains itself. Weight keeps decimals and its `inputmode="decimal"` keypad, which is where the comma comes from.

## Wording
Library check page (`settings.js` `renderCheck`), used exactly:

- **Section heading** (was "Maybe bodyweight too · N"):
  `Maybe bodyweight · N`
- **Note under its rows** (replaces "Weighted, but every target and logged set is 0 kg. Not in the conversion list — tell me if any should be."):
  `Saved as Weighted, but every target and logged set is at 0 kg, so these may be bodyweight moves. Leaving them is fine: 0 kg sets already count as bodyweight reps. To make one a ladder or hold, change its mode in Exercises → Edit exercise, then set its target again on each day. Once an exercise has logged sets its mode is locked, so make a new exercise instead.`
- Row sub-line under each "Maybe bodyweight" exercise: **unchanged** ("{days} · N logged sets · all at 0 kg", or "Not in any day · …").
- **Section heading** (was "Already correct · N"):
  `Already bodyweight · N`
- **Row sub-line** for each exercise there (was "Already {mode}"): just the mode name from `modeLabel`, e.g.
  `Bodyweight ladder` / `Skill-hold`
- **New note** at the end of that card, after the rows (same `.note` as the Maybe card):
  `Already set up as bodyweight exercises, so there's nothing to convert.`
- **Removed:** the "In the plan but not on this device · N" heading and its card. No replacement text.
- Unchanged, kept word for word: the sub-line, "No muscle group · N" and its card, "Would be converted · N", "None — nothing in your library needs converting.", the Convert card and its buttons and notes, the convert confirm sheet, the "Converted …" done note, both notices.

Docs (Final step), used exactly:
- `docs/design-spec.md`, Library check bullet: replace `"Maybe bodyweight too", "Already correct", "In the plan but not on this device".` with
  `"Maybe bodyweight" (note: leaving them is fine, how to change one, and that the mode locks once sets are logged), "Already bodyweight" (mode name per row, note "Already set up as bodyweight exercises, so there's nothing to convert.").`
- `docs/user-flows.md`, Flow 7 step 4: replace `"Maybe bodyweight too" (Weighted, but always 0 kg), "Already correct", and plan exercises missing from this device.` with
  `"Maybe bodyweight" (Weighted, but always 0 kg, with a note on how to change one), and "Already bodyweight" (exercises on the conversion list that are already ladders or holds).`

B1 / B2: no new or changed on-screen text. The day editor's labels and placeholders ("Default (2:00)", "e.g. 10 for 8–10") and the new-program form stay word for word.

## Questions / blockers
1. **Changing an exercise's mode in Edit exercise when it is already in a day.** The new note tells a friend to "set its target again on each day". From the code it looks like the day's item keeps its old weighted fields and has no level (`targetRung`) until it is re-edited, so the day row may read oddly until then. I haven't checked this on screen, and it is existing behaviour, outside this round. — Recommendation: keep the note as written (it is true and tells them what to do), and the lead checks it once on the local copy during the B3 test. If the day row looks broken, the lead adds it to the backlog as a Bug rather than fixing it here. — Safe default: yes
2. **Plan Question 5 (whole numbers in the day editor and goal):** agree with the architect's recommendation, and no hint text is needed (see Checks). — Recommendation: accept Q5 as planned. — Safe default: yes
3. **Plan Question 8 ("Already correct"):** keep the section, as the plan recommends, with the new heading, row line and note in Wording. — Recommendation: accept. The owner still sees his converted exercises, and a friend no longer reads it as a verdict on the rest of the library. — Safe default: yes
