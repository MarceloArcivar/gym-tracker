# Story — first-workout-hint

Source: `docs/backlog.md` → Idea → "First-workout "how to use it" hint" (copied exactly below). Feature 3 of the first-time guide.

## The backlog item
### First-workout "how to use it" hint (added 2026-12-29)
- A one-time short explanation the first time a workout is opened: logging a set, levels, and what the progression nudge means.
- **Feature 3 of the first-time guide** (noted 2026-12-31): the short app tour the owner chose for the guide. **Next up:** Features 1 (Home Screen install) and 2 (Restore from the welcome screen) are built (2026-12-31).

## Lead's note (found while setting up)
"One-time" needs the app to remember that the hint was seen. The app stores nothing outside Dexie (no `localStorage`), and a new Dexie flag would be a data-model change. The lead's recommended draft below avoids storing anything: the hint is tied to **"this phone has never logged a set"**, which the app can already read. Once the first set is logged, the hint never shows again. The architect should confirm this or say what a stored flag would cost.

## Acceptance criteria (draft approved by the owner at Gate 1, 2026-12-31, with criteria 2 and 4 reworded per Gate 1 answers 1 and 2)
The backlog item has no numbered criteria; these are the lead's recommended draft.

1. When a workout is opened (started or resumed) on a phone that has **never logged a set** (no set with `done === true` in any session, any program), a short hint shows on the workout screen before or above the first exercise.
2. The hint explains, in a few short lines, with no jargon: **how to log a set** (values come pre-filled, optional − / +, then Log set; holds log themselves after Start holds), **levels** (for ladders and holds: the level you're on, and harder levels count as more), and **what the progression nudge means** (after 3 clean sessions the app suggests going up; it never changes anything by itself without the owner's tap).
3. The hint has one clear dismiss ("Got it"). Dismissing it hides it for the rest of this visit (until the page reloads); it does not block logging, the rest timer or Finish workout while it is shown.
4. In the workout where the first set is logged, the hint stays until Got it or until the workout is left; from then on (the next workout opened, or after a reload) it never shows again on this phone, without any extra data being stored. After **Erase all** or a restore of a backup with no logged sets, it may show again (accepted).
5. Nothing is written to the phone by the hint itself: no new table, field, `localStorage` or `sessionStorage`. No schema change.
6. The hint never shows on a phone that already has logged sets (the owner's phone after this update, or a restored backup with history), and never during the level-up celebration or a hold countdown.
7. The wording matches what the app really does (the engine rules in `progression-engine.md`: 3 clean sessions → ready; plateau/regression are quiet and never shown during logging), and reduced-motion is respected if it animates.
8. The docs describe the feature (`requirements.md`, `user-flows.md`, `design-spec.md`, `architecture.md` as needed), CLAUDE.md gets the decision entry and Current focus (all three first-time guide features built), and the item is removed from `docs/backlog.md`.

## Out of scope
- A multi-screen tour of every tab.
- Hints anywhere other than the workout screen.
- Any stored "seen" flag (unless the owner picks it at Gate 1).

## Gate 1 answers (2026-12-31, all recommendations accepted)
Path: full. Data: no change (read-only check `hasAnyLoggedSet()`; Got it = module `let`). App files: 3 (`db.js`, `session.js`, `style.css`); no `sw.js` change; no mid-build check.
UX: all 5 required changes (hold-setup first line, neutral `.sess-hint` card, Got it ≥ 48 px, Got it in the top row, no animation) and the exact wording in ux-review.md. No optional suggestions.
1. Criterion 2 reworded to the real logging taps: yes.
2. Hint stays until Got it or leaving the workout, then never again: yes (criterion 4 reworded).
3. Inline card (exercise view + hold setup only), not a sheet: yes.
4. "Rung" with "levels" as the gloss: yes.
5. No plateau/regression; "on this day of your plan" included: yes.
6. Got it hides it for the whole visit until a reload: yes.
7. Fix design-spec's "2 / 4 sessions" → "days" in the final step: yes.
8. Rep-range top-of-range detail left out: yes.
9. Same three lines on every exercise (line 1 differs on hold setup): yes.
10. "This day of your plan", not the day's name: yes.
