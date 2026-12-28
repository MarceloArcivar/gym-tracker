# UX review — clear-set

## Required changes (the builder must do these)
1. **Shorter confirm message, and no values shown for a set that wasn't logged.** — Plan step: 1 — Why: the plan's message is four sentences. Every other confirm sheet in the app is one or two short sentences ending in "This can't be undone." (`body.js`, `exercises.js`, `workouts.js`). It also calls `formatSet(exercise, set)` on any set. On a skipped set that shows pre-filled values that were never lifted, and on an already-cleared set it prints "null" (`formatSet` puts `set.reps` / `set.rung` / `set.duration` straight into the text). Use:
   - title: `Clear this set?` (as planned)
   - message when `set.done`: `` `${formatSet(exercise, set)} from ${humanDate(session?.date)} will be emptied and kept as a skipped set. Its values and note are removed for good. This can't be undone.` ``
   - message when not done: `` `This skipped set from ${humanDate(session?.date)} will be emptied. Its values and note are removed for good. This can't be undone.` ``
   - confirmLabel: `Clear set`, `danger: true`, cancel stays the default "Cancel".
   This still covers criterion 2 ("emptied" and "kept as a skipped set").
2. **Exact failure wording.** — Plan step: 1 — Why: the plan leaves the copy to the builder. It should follow the existing error-sheet pattern (`"Couldn't skip that set"` / `'Nothing was changed. Please try again.'` in `session.js` and `settings.js`). Use `noticeSheet({ title: "Couldn't clear that set", message: 'Nothing was changed. Please try again.' })`. Stay on the edit page (the plan's `return` already does this).
3. **Hide "Clear set" on a cleared set too, and leave out the whole action row when it would be empty.** — Plan step: 2 — Why: on a cleared set, "Clear set" does nothing and only invites a pointless second confirm. With "Mark not skipped" hidden as well, the `.card-actions` row would be empty. An empty flex row with `margin-top: 4px` leaves an odd gap between Note and the warning note. When `isClearedSet(set)` is true, don't render the `card-actions` div at all, and only attach the `es-clear` / `es-toggle-skip` listeners if those buttons exist. On a cleared set the page reads: fields, Note, warning note, Save changes. That's balanced and needs no new layout. (The plan's Risks section leaves this to the ux-designer.)
4. **Explain the page on a cleared set.** — Plan step: 2 — Why: this is a real usability problem. A cleared set opens with 0 in every number field, the first rung selected and (for holds) Quality "Clean". There is nothing on the page saying why. One tap on "Save changes" logs a done 0 kg × 0 (or first-rung × 0) set. Under "heavier or harder counts" that is a miss at the level, so it can break that day's streak. When `isClearedSet(set)` is true, replace the `.warn-note` text with: `This set was cleared. To log it again, type what you did and tap Save changes.` That's the same element and class, just one string chosen by a condition. Nothing else on the page changes.

## Optional suggestions (the builder ignores these unless the owner says yes)
1. On a cleared set, show the number fields empty (with "0" as a placeholder) instead of a filled-in 0. That makes it more obvious that there's nothing there yet. Saving empty fields would still store 0 (the current `num()` behaviour), so this is only a visual hint. — Why: an empty box reads as "not logged", while a 0 reads as "you did 0".
2. Change the edit-page subtitle for any skipped set to "<date> · Skipped" (e.g. "Thu 3 Dec · Skipped"). — Why: today nothing on the edit page tells you that the set you opened is skipped, apart from the button label, and that label goes away on a cleared set.
3. Leave the list row as plain **Skipped** for a cleared set (no separate "Cleared" label). — Why: to the engine and the owner, a cleared set behaves exactly like a skipped one. A second label would add a word without adding meaning. The session summary "· 1 skipped" and "All sets skipped" then stay correct as they are.

## Checks
- Friction (≤ 2 taps to log a weighted set; nothing slower mid-workout): ok. This is a history-only screen, and the live session is untouched.
- Matches design-spec (colours, type, spacing, components like openSheet / confirmSheet / noticeSheet): ok. It keeps the existing `pill pill-line pill-btn danger` (clay outline), `confirmSheet` with `danger: true` (clay button) and `noticeSheet`. The empty action row is handled by Required 3.
- Empty, error and offline states covered: ok with Required 2 (failure sheet) and Required 4 (cleared-set state). No new file, so offline caching isn't affected.
- Reduced-motion respected for any animation: ok. No new animation. The sheets use the existing component.
- Wording is plain and matches existing labels: issue, fixed by Required 1 and 2. "Clear set" / "Skipped" match today's labels.

## Questions / blockers
- None. All four required changes fit inside Steps 1 and 2 and only touch `exercise-history.js`. They need no new step, no new file and no data change. The Final step's doc text for `design-spec.md` / `user-flows.md` should mention that a cleared set shows no "Clear set" or "Mark not skipped", only Save changes, plus the cleared-set note.
