# UX review — muscle-groups

## Required changes (the builder must do these)
1. **Import review row: the muscle sits inside the existing tag, after "New".** — Plan step: 2 — Why: the plan leaves the placement to the ux-designer. Reusing the `pi-tag` span adds no new line, needs no new CSS and keeps the row at its current height. For a new row the tag reads `New · Back`, or `New · Pick muscle` when the muscle is `null`. Matched rows stay exactly as they are (`Matches your library`, plus the mode note when there is one). A "Pick muscle" row must **not** get the `pi-row-q` gold bar and must not appear in the question count: it is not a question and never blocks Save (criterion 4).
2. **Import exercise sheet: a "Muscle" field directly below Mode, built like the Mode field.** — Plan step: 2 — Why: this matches the existing mode field (same `.field` / `span.fl` / `.chips` / `.field-hint` pattern), so it needs no new CSS. Chips are in `MUSCLES` order. The current muscle (chosen or suggested) is `on`, and none is `on` when it's `null`. The hint under the chips (exact text in Wording):
   - new exercise, muscle set: the "applies to every line" hint
   - new exercise, muscle `null`: the "not sure? leave it" hint
   - library match: chips `disabled`, with the matched exercise's muscle `on` if it has one, and the "keeps its own muscle" hint
3. **Tagging sheet: reuse existing classes, keep the list on screen after the last tap, and always have a Done button.** — Plan step: 4 — Why: the plan says that once nothing is untagged, the body changes to an "all done" line. If the whole list were replaced, the owner could not fix a mis-tap on the last exercise in the sheet (the plan itself says a mis-tap should be fixable in the same sheet). And with no button, the only ways to close are backdrop tap or swipe. Every other sheet in the app has a visible button. Layout, top to bottom:
   - a `p.sheet-note` with the instruction line (Wording)
   - one block per exercise: `div.check-item` > `div.check-head` (`modeIconHtml(ex.mode)` + `div.check-name` with the name), then a `.chips` row of the 7 muscles, the current one `on`
   - when nothing in the list is untagged any more: a `div.check-done` (`icon('check')` + text from Wording), placed **just above** the Done button so the rows above it don't move
   - `button.btn` "Done" (closes the sheet), always shown
   These are existing classes (`check-item`, `check-head`, `check-name`, `check-done` from Library check, `sheet-note`, `chips`), so no new CSS. **No suggestion hint on the chips:** nothing is `on` until the owner taps. That's the simplest choice, and nothing in the list looks "already done" when it isn't. When the body re-renders after a tap, keep the sheet's scroll position: save `sheet.body.scrollTop` before replacing the HTML and restore it after. Otherwise tagging the 6th exercise would jump the list back to the top.
4. **Today card: a single tappable list row in a `card list-card`, placed after the Last workout card and before "Or pick another day".** — Plan step: 4 — Why: it reuses the "Or pick another day" row pattern (`button.lrow.tap` with `.tt .a / .b` and a `.more` chevron), so no new CSS, and the whole row is the tap target (≥ 44 px). It goes below the hero, week strip and last workout because starting a workout is Today's main job, and the card is housekeeping. Neutral colours only, no gold or clay: it's neither an achievement nor a warning (design-spec §2 colour rules). The `.card + .card` rule spaces it correctly whether or not the Last workout card is shown. Exact text in Wording, with "has"/"have" following the count.
5. **Library check: the muscle section goes first, and the page's preview sentence must stay true.** — Plan step: 5 — Why: Library check can run long with conversion cards, and the muscle line should be found without scrolling (criterion 6, "so it can be found later"). The section follows the page's existing pattern: `section-label` "No muscle group · N", then a `card` with a `btn btn-soft` and a `.note`, or a `.note` "None — …" when N is 0, exactly like "Would be converted · 0". The current sub-line says "This is a preview only — nothing has been changed." Once the owner tags something from this page, that's no longer true. Change that one sentence (Wording). Also update the note under **Check my library** on the main Settings view (Wording).
6. **Exact error notice for a failed tag.** — Plan step: 4 — Why: it follows the existing pattern ("Couldn't skip that set" / "Nothing was changed. Please try again."). Text in Wording.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. In the import sheet, tapping the muscle chip that's already on turns it off and goes back to "Pick muscle" (writes `null`). — Why: it's the only way to undo a wrong guess when you don't know the right muscle. Without it you can only swap one muscle for another. It's rare, so it's left out by default.
2. For a library match in the import sheet, show one line of text (e.g. `Muscle: Legs (from your library)`) instead of 7 greyed-out chips. — Why: 7 disabled chips at 40 % opacity are visual noise and hard to read. Mirroring the mode field is fine too, and that's what the plan does.
3. Show the muscle in Exercise detail's mode line (e.g. "Weighted · Legs"). — Why: today you only see a ladder exercise's muscle by opening Edit exercise. This belongs with Story 1 more than here.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. The live session is untouched. Import: one tap on the row to open the sheet, then one tap on a chip, the same as changing the mode. Tagging sheet: one tap per exercise, saved straight away.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok with Required 1–5. Every piece reuses existing classes (`pi-tag`, `.chips`/`.chip.on`, `check-item`/`check-head`/`check-done`, `lrow tap` in `list-card`, `section-label` + `card` + `btn-soft` + `note`), so `style.css` shouldn't need touching. Errors use `noticeSheet`. No new accent, no gold or clay.
- Empty, error and offline states covered: ok with Required 3, 5 and 6. With 0 untagged there's no Today card, and Library check shows "None — …" with no button. If the tagging sheet ever opens on an empty list, it shows the done line and the Done button. A failed write shows a notice. The new file is in `SHELL_FILES` and the cache is bumped (Step 4).
- Reduced-motion respected for any animation: ok. Nothing new animates. Chips toggle with no animation, and the sheets use the existing component.
- Wording is plain and matches existing labels: ok with the Wording below. "Pick muscle" (the story's own words) is used the same way everywhere: import row, Edit exercise.

## Wording
**Import review (Step 2)**
- New row tag, muscle known: `New · <Muscle>`, e.g. `New · Back`
- New row tag, no muscle: `New · Pick muscle`
- Matched row tag: unchanged
- Sheet field label: `Muscle`
- Chip labels: the `MUSCLES` strings exactly: `Chest` `Back` `Shoulders` `Arms` `Legs` `Core` `Full body`
- Hint, new exercise with a muscle on: `Main muscle worked. Applies to every line with this name.`
- Hint, new exercise with none on: `Not sure? Leave it. The exercise still saves, and you can tag it later.`
- Hint, library match: `"<library name>" is already in your library, so it keeps its own muscle. Change it in Exercises → Edit exercise.`

**Edit exercise (Step 3)**
- Empty first option in Primary muscle: `Pick muscle`
- Label stays `Primary muscle`

**Exercises list row (Step 3, if plan Question 6 = yes)**
- Weighted, untagged: `Weighted` (no dot, nothing after it)
- Weighted, tagged: unchanged, e.g. `Weighted · Back`

**Today card (Step 4)**
- Line 1 (`.a`): `1 exercise has no muscle group` / `<n> exercises have no muscle group`
  (build it as `${plural(n, 'exercise')} ${n === 1 ? 'has' : 'have'} no muscle group`)
- Line 2 (`.b`): `Tap to tag them` (n > 1) / `Tap to tag it` (n = 1)
- Hidden when n = 0

**Tagging sheet (Step 4)**
- Title: `Tag muscle groups`
- Top note (`sheet-note`): `Tap the main muscle for each exercise. Each tap is saved straight away. Logged sets aren't changed.`
- Each row: mode icon + exercise name, then the 7 chips (labels as above)
- When nothing in the list is untagged (`check-done`): `All tagged. Every exercise here has a muscle group now.`
- Button (always): `Done`
- Error notice: title `Couldn't tag that exercise`, message `Nothing was changed. Please try again.`

**Settings → Library check (Step 5)**
- Section label: `No muscle group · <n>` (also shown with 0)
- n > 0: button (`btn btn-soft`) `Tag muscle groups`, then note: `Sets each exercise's main muscle. Logged sets aren't changed.`
- n = 0: note in a card, no button: `None — every exercise has a muscle group.`
- Page sub-line: replace ` This is a preview only — nothing has been changed.` with ` Nothing changes until you tap a button.` (still hidden after a conversion, as today)

**Settings main view (Step 5)**
- Note under **Check my library** (replaces the current note): `Finds exercises with no muscle group, and bodyweight exercises saved as "Weighted". Opening it changes nothing.`

## Questions / blockers
None block the build. All six required changes fit inside Steps 2–5, use existing classes, and need no new step, file or data change. My UX view on the plan's own questions:
1. Plan Q2 (one tap = a chip in the sheet). — Recommendation: yes. 7 chips on every review row would double the page's length on a phone. — Safe default: yes
2. Plan Q4 (new exercises start on "Pick muscle"). — Recommendation: yes. A silent "Chest" is wrong data that looks right, while "Pick muscle" is honest and the Today card catches it. The cost is one extra select tap when you make an exercise by hand, never mid-workout. — Safe default: yes
3. Plan Q6 (show just "Weighted"). — Recommendation: yes. A trailing " · " looks broken. — Safe default: yes
