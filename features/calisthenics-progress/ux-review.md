# UX review — calisthenics-progress

## Required changes (the builder must do these)
1. **Summary stat grid layout: kg stays a wide tile, reps and hold share a row, and a tile left on its own goes wide.** — Plan step: 2 — Why: the plan leaves the layout to the ux-designer. The grid is 2 columns. The kg tile carries the "▲ 98 kg vs last time" delta, which needs the full width on a phone, so it keeps `stat stat-wide` exactly as today. Order, top to bottom:
   - Row 1 (always): `sets logged` | `of N on target` (unchanged)
   - Row 2 (only when kg > 0): the kg tile, `stat stat-wide`, delta inline after the label, as today
   - Row 3: the bodyweight reps tile and the hold tile side by side (`stat`), reps first
   - If only **one** of reps / hold shows, that tile gets `stat stat-wide`, so no half-empty row is left behind
   Possible results: 2 tiles (nothing extra), 2 + kg, 2 + reps|hold, 2 + kg + reps|hold, 2 + one wide reps-or-hold tile, 2 + kg + one wide tile. All use existing classes, so **`style.css` is not touched**. New ids `c-reps` and `c-hold`, each counted up with `countUp` like `c-volume`; a hidden tile is simply not rendered (no `countUp` on a missing id is fine, `countUp` returns early on `null`).
2. **Hold time is written as a plain number of seconds with the label "seconds held".** — Plan step: 2 — Why: every stat tile is a bare number plus a word label ("1,148" / "kg total volume"), and `countUp` can only count a plain number. A clock form like "0:50" or "3:20" would not count up and would look like the rest timer. Seconds also match how holds are written everywhere else in the app ("25s"). Example: `50` over `seconds held`; 230 s shows `230` over `seconds held`. Number formatted with `toLocaleString()` like the kg figure.
3. **A level-up PR shows one gold pill reading "Level-up" in place of "PR", never both.** — Plan step: 4 — Why: two pills on a `pr-row` squeeze the exercise name (it truncates with an ellipsis) on a phone, and in Exercise History the date line truncates the same way. The row already sits inside the gold "Personal records" card, so it is still clearly a PR. Same `pill pill-gold` class (gold is right here: a level-up is a personal best and earned, design-spec §2). The value text is unchanged (e.g. `Light band × 3`). Exercise History uses the same rule: `Level-up` pill in place of the `PR` pill on that session row. No new animation: the row pops in like every PR row.
4. **History edit page: the weight label reads "Added weight (kg)" on an added-weight set.** — Plan step: 1 — Why: criterion 3 says added weight is "never mixed up with a full barbell weight", and the edit page is part of Exercise History. A field labelled "Weight (kg)" holding "12.5" for a weighted dip reads as a 12.5 kg total. `renderEditSet` already works out `isAddedLoad(session?.targetsSnapshot, exerciseId)` in this step for the Clear set message, so it is one condition on one label in a file the step already edits. The field value stays the plain number (no "+" in an input box). Every other set keeps "Weight (kg)".

## Optional suggestions (the builder ignores these unless the owner says yes)
1. On the hold tile, when the total is 60 s or more, add the minutes after the label, e.g. `seconds held · 3 min 50 s`. — Why: easier to read at a glance on a long skill day. Left out by default: totals on a normal day are a few minutes at most, and it adds a second format.
2. The live session's weight stepper label could read "Added weight" on a "+10 kg" exercise. — Why: same reason as Required 4, but the target line right above it already says "+10 kg", and the session screen is the most-used screen, so it's better left alone unless the owner finds it confusing (plan Q3).
3. Today's "Last workout" card could later show reps or hold time on a skill day (today it just leaves out the kg). — Why: fits Story 1 better; not part of this story.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The live logging controls are untouched. The only session-screen change is text in the "Last time" line.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok with Required 1 and 3. Existing `stat` / `stat-wide` / `pill pill-gold` classes only, no new CSS. Gold only on PR / level-up (earned). The ▲ stays forest, the ▼ stays `--clay-text`. The builder updates design-spec's "**Session complete:**" line to the layout above (plan final step).
- Empty, error and offline states covered: ok. Each extra tile is hidden at 0, so a pure skill day shows no "0 kg". A day with only 0 kg sets (if Q1 = no) shows just the first two tiles, which is honest. No new writes, so no new error notice. No new file, so no cache change.
- Reduced-motion respected for any animation: ok. The new tiles use `countUp`, which already shows the final number at once under reduced motion. The Level-up pill uses the existing PR row pop.
- Wording is plain and matches existing labels: ok with the Wording below. "+10 kg" matches the target line's existing `targetText` form.

## Wording
**Session summary stat grid (Step 2)**
- Sets tile: unchanged, `<n>` / `sets logged`
- On target tile: unchanged, `<n>` / `of <n> on target`
- Kg tile: number unchanged (rounded, `toLocaleString()`), label unchanged `kg total volume`, then the delta exactly as today:
  - `▲ <n> kg vs last time` / `▼ <n> kg vs last time` / `Same as last time`
  - no delta when there's no previous session of this day
- Reps tile: `<n>` / `bodyweight reps`
- Hold tile: `<n>` / `seconds held`
- No ▲/▼ on the reps or hold tiles.

**Personal records card (Steps 2 and 4)**
- Eyebrow unchanged: `Personal records`
- Plain PR row: pill `PR`, name, value
- Level-up PR row: pill `Level-up` (instead of `PR`), name, value, e.g. `Level-up` · `Pull-up` · `Light band × 3`
- Added weight value: `+12.5 kg × 5`

**"+10 kg" text (Steps 1 and 2)** — "+" only in weighted mode, only on an added-weight exercise, only before a kg value above 0:
- Single set: `+10 kg × 5`
- Repeated sets, same weight: `+10 kg × 5, 5, 5`
- Mixed weights: `+10×5, +12.5×5 kg`
- A 0 kg set among them keeps no "+": `0×5, +10×5 kg`; all at 0: `0 kg × 5, 5`
- Best pill: `Best · +12.5 kg × 5`
- "Last time" line: `Last time · <date>` then `+10 kg × 5, 5, 5`
- Clear set confirm message: unchanged sentence, with the "+" form of the set, e.g. `+10 kg × 5 from Sun 20 Dec will be emptied and kept as a skipped set. Its values and note are removed for good. This can't be undone.`
- CSV export: unchanged (plain numbers).

**Exercise History (Steps 1 and 4)**
- Session row tag on a level-up session: `Level-up` (gold pill, instead of `PR`)
- Edit set, weight field label: `Added weight (kg)` on an added-weight set; `Weight (kg)` otherwise

**"Better than last time" (Step 3)**
- Eyebrow unchanged: `Better than last time`. List unchanged: exercise names joined with ` · `.
- First-time note unchanged: `First time logging this day — next time you'll see how it compares.`
- No wording change needed: the label already says what the new rule measures; only the judging changes.

## Questions / blockers
None block the build. All four required changes fit inside Steps 1, 2 and 4, use existing classes, and need no new step, file or data change. My UX view on the plan's questions:
1. Plan Q3 (where "+10 kg" shows). — Recommendation: yes as listed, **plus** the "Added weight (kg)" label on the history edit page (Required 4). The live stepper stays as is because its target line already says "+10 kg" and the session screen should not change for this. The CSV stays plain numbers so a spreadsheet can add them up. — Safe default: yes
2. Plan Q4 (▲/▼ only on kg). — Recommendation: yes. A day's total reps mixes easy and hard rungs, so a ▼ after a level-up day would look like a bad day when it was a good one. The "Better than last time" list is the fair comparison. — Safe default: yes
3. Plan Q7 (level-up = a logged set on a harder rung than ever before, shown on the summary PR row and the history tag). — Recommendation: yes, shown as one gold `Level-up` pill in place of `PR` (Required 3). Coming back to a rung you'd reached before is not new, so no label is right. — Safe default: yes
4. Plan Q1 and the reps label. — Recommendation: if Q1 = yes, keep the label `bodyweight reps` even though it then includes 0 kg "Weighted" sets. Those are almost always bodyweight moves saved as Weighted (or a "Light" not filled in yet), and it's the owner's own word from criterion 1. If the owner finds it misleading, the fallback label is `reps without weight`. — Safe default: yes
