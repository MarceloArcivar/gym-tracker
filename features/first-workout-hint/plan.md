# Plan — first-workout-hint

Data model change: no. No Dexie bump, no new table or field, no migration, nothing written or rewritten. The hint reads one thing: "does any set on this phone have `done === true`?". "Got it" is remembered in a module `let` in `session.js` for this visit only. No `localStorage` / `sessionStorage`.
App code files touched: 3. `db.js` (one small read helper), `session.js` (the hint card, the check, Got it), `style.css` (the card's look).
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/backlog.md`, `CLAUDE.md`. `sw.js` is **not** changed: no new file, so `SHELL_FILES` stays the same, and the rule only asks for a `CACHE_NAME` bump when that list changes (changed files still arrive on the second reload).
Mid-build check: none. The engine isn't touched and no stored data changes.
Screen changes: yes. A short hint card on the workout screen, only on a phone that has never logged a set.

## What and why (plain language, 3–6 lines)
A friend who opens their very first workout gets a short card at the top of the workout screen. It explains how to log a set, what the levels (rungs) on calisthenics exercises mean, and what the "ready to progress" moment is. It has one "Got it" button. The app doesn't save that the hint was seen. It shows only while the phone has never logged a set, which the app can already check. After the first logged set, it never comes back (unless the phone is erased). Your own phone already has logged sets, so you'll never see it there.

## Settled points (the four the lead asked about)

**(a) The "never logged a set" check: how, where, how often.**
- How: a new read-only helper in `db.js`, e.g. `hasAnyLoggedSet()`, that returns true as soon as it finds one set with `done === true` (Dexie: filter the `sets` table on `done === true` and take the first match). `done` can't be indexed (IndexedDB doesn't index booleans, the same reason `isActive` is scanned in `getActiveProgram`), so it walks the table, but it **stops at the first logged set**. On a phone with history that's almost always one of the first few records. On a new phone the table is empty or holds only one workout's unlogged rows. Either way it's cheap.
- Where and how often: **once, when the workout screen opens**, inside `renderSessionScreen` in `session.js` (both Start and Resume go through it, via `startWorkout` in `router.js`, so `router.js` needn't change). The answer goes into a module `let` for this workout. `renderCurrent` runs after every set, skip and stepper sheet, and it must not re-query. That keeps logging as fast as today, and it also gives (b).
- If the check fails (a database error), treat it as "has logged sets": no hint, `console.error` only, no notice. The hint must never get in the way of a workout.

**(b) Hide on the first logged set, or keep it until Got it / the end of the workout?** Recommendation: **keep it until Got it or until the person leaves the workout screen.** The first set gets logged within seconds, often before the card is read. Its other two points, levels and the progression nudge, matter for the rest of the workout, and rest periods are when there's time to read. Because the check runs once when the workout opens, the next workout opened (or a reload) finds the logged set and the hint is gone for good. This needs no extra code, and switching to "vanish on first log" later is one line in `handleLogSet` / `completeHold`. See Question 2: criterion 4's wording should match whichever is chosen.

**(c) Where it sits.** Recommendation: **an inline card at the very top of the scrolling middle (`#s-body`), above the exercise name**, not a bottom sheet. A sheet covers the screen and has to be closed before logging, which goes against criterion 3 ("does not block logging, the rest timer or Finish workout"). The inline card blocks nothing: the Log set button and the rest bar are pinned in the footer and the ⋯ menu is in the header, and neither moves. It shows on:
- the normal exercise view (`renderExercise`: weighted and bodyweight ladder, including the "All sets logged" state), and
- the skill-hold **setup** screen (`renderHoldSetup`).

It never shows on the hold countdown, holding or rest phases (`renderHoldCountdown`, `renderHoldHolding`, `renderHoldRestPhase`, all through `holdFrame`), the level-up takeover (`renderLevelUp` replaces the whole section), the session summary (`renderCompletion`) or the quick timer (a different module). Until Got it, it shows on every exercise of that workout (moving to the next exercise redraws the body, and the card comes back with it). Got it removes the card straight from the page, with no full redraw, so a number typed into a stepper but not yet confirmed isn't thrown away. It then sets the visit-level `let`, so no later workout in this visit shows it either (until a reload).

Motion: recommendation **none** (a plain appear and disappear). The logging screen is meant to stay calm, the level-up must stay the only bold moment, and reduced-motion then holds by itself. If the ux-designer wants an entrance, it must be the existing `.fade-in`, which the global reduced-motion rule already covers.

**Facts the card must convey** (wording by the ux-designer; checked against `session.js` and `progression-engine.md`):
1. **Logging a set:** each set is **already filled in** (from last time, or from the target). If it's right, tap **Log set** at the bottom: one tap. To change it, use − / + (or type the number) first. Ladders: pick the rung chip, set reps, Log set. Holds: set up once and tap **Start holds**; each hold counts down and **logs itself**. A logged set can be corrected by tapping its row. *(This differs from the draft criterion 2's "tap the row / stepper": tapping a row does not log it. See Question 1.)*
2. **Levels:** ladder and hold exercises have steps from easier to harder. The screen calls them **"Rung"** (the chip label) and the level-up says "next rung". You pick the rung you actually did. A harder rung than planned still counts as on target. Use the screen's word: Question 4.
3. **The progression nudge:** when an exercise has had **3 clean sessions in a row on the same workout day** (every set of it at or above target; for a rep range, the top of the range), logging the set that completes it brings up a "Ready to progress" screen suggesting the next weight (+ the exercise's increment) or the next rung. **Nothing changes unless you tap to accept.** "Stay at … for now" keeps the plan as it is, and the move can still be accepted later from the exercise's history.
4. Keep it short. Leave out plateau and regression: they are quiet, history-only, and never shown during logging, so the hint shouldn't introduce them. No "you're failing" tone. Skipped sets don't need explaining here.

**(d) Is a stored flag needed?** **No.** "Has this phone ever logged a set?" is already in the data, so the draft's "no stored flag" approach works and meets criterion 5. A stored flag would cost either a new Dexie table or field (a schema bump, plus `BACKUP_TABLES`, the restore check's "all 7 tables", erase and the docs) or `localStorage` (which breaks the architecture rule "no `localStorage` / `sessionStorage`" and isn't in the backup). The only behaviour the flag-free version gives up: after Erase all, a restore of a backup with no logged sets, or clearing every logged set by hand, the hint may show again. Criterion 4 already accepts that.

## Files to change
- `db.js`: add a small exported read helper, e.g. `hasAnyLoggedSet()` → `true` when any set has `done === true`, stopping at the first match. Put it in the `// ---------- Sets ----------` section, next to `getSetsForSession`. It writes nothing.
- `session.js`:
  - Import the helper from `./db.js`.
  - Two module-scoped `let`s under `// ---- module-scoped UI state`: one for "the hint shows in this workout" (set in `renderSessionScreen`) and one for "Got it was tapped this visit" (**never** reset in `renderSessionScreen` or `leaveSessionScreen`, only by a page reload).
  - In `renderSessionScreen`, before `await renderCurrent();`: when Got it hasn't been tapped this visit, run the check once (try/catch, see (a)) and store the result.
  - A small `firstWorkoutHintHtml()` that returns the card's markup (or `''`), and a wiring function for its Got it button (remove the card element, set the visit `let`).
  - Put the card first in `bodyHtml` in `renderExercise` (before `${await headerInfoHtml(...)}`) and in `renderHoldSetup` (same place). Wire Got it after `wireFrame()` in both. `holdFrame`, `renderLevelUp` and `renderCompletion` are not changed.
- `style.css`: a style for the hint card in the session area (next to `.sess-last` / `.sess-target` under the session rules), reusing the tokens and the `.card` look. The Got it button keeps a ≥ 48 px tap target (logging screen floor). Fixed styling only, no `style="…"`.

## Steps

### Step 1 — The hint card on the workout screen
- Files: `db.js`, `session.js`, `style.css`.
- What to do: everything in *Files to change*, using the ux-designer's wording and layout from `ux-review.md`. Any write on the workout screen still goes straight to Dexie as today. The hint itself writes nothing.
- How the owner tests it (reload http://localhost:8000 **twice** first; see *Test data needed* for the starting state):
  1. **Shows on a new phone, ladder/weighted:** Today → pick **Pull A** → Start workout. At the top of the workout screen, above the exercise name, a short hint card with Got it. The Log set button and the rest bar at the bottom are where they always are.
  2. **Doesn't block anything:** with the card showing, tap **Log set**. The set is ticked, the rest bar starts, and the card is **still there** (expected: it stays until Got it or until you leave). Tap ⋯ → the Workout menu opens as usual; close it.
  3. **Next exercise:** use "Exercise 1 of N" to jump to another exercise. The card is on that one too.
  4. **Got it:** tap Got it. The card disappears straight away, nothing else on the screen moves or resets, and it doesn't come back when you change exercise.
  5. **Gone after the first set:** ⋯ → Leave and resume later. Start any day again: **no card**. Reload the page twice and start a workout: **no card**.
  6. **Hold screens:** Erase all on the local copy and load the sample again (see *Test data needed*). Start **Push A**, where the first exercise is Handstand Hold. The card shows on the hold **setup** screen. Tap Start holds: the "get ready" countdown, the hold dial and the rest screen show **no card**. Tap "Skip this set" through the holds (or let them run). When the next exercise shows, the card is back (Got it wasn't tapped).
  7. **Got it lasts the visit:** on that fresh copy, before logging anything, tap Got it, then ⋯ → Leave and resume later, and start another day. No card. Reload twice and start a workout: the card shows again (expected, still nothing logged).
  8. **Your kind of phone:** with any logged set on the copy (after test 5), no workout ever shows the card.

### Final step — Docs and backlog
- Files: docs only, plus `CLAUDE.md`.
- What to do:
  - `docs/requirements.md` *Live, offline logging session ✅*: add a bullet for the first-workout hint (when it shows, what it covers, Got it for the visit, never stored).
  - `docs/user-flows.md` *Flow 2: Logging sets mid-workout*: add the hint (where it sits, on which screens it shows and never shows, Got it, and that the first logged set ends it from the next workout opened).
  - `docs/design-spec.md` *Logging (Flow 2) — session.js*: add the card to the "Middle, top to bottom" order and describe its look and motion as built.
  - `docs/architecture.md`: the `session.js` line in the file layout gets "first-workout hint". Under *State management* point 2, add that "Got it" is a module `let` in `session.js` (next to the sound toggle and `continuedInBrowser` sentence).
  - `docs/data-model.md` *Not stored anywhere*: add "whether the first-workout hint was seen".
  - `docs/backlog.md`: remove the *First-workout "how to use it" hint* Idea item.
  - `CLAUDE.md`: a dated decision entry (Gate 1 answers, the no-flag choice, the visit `let`, the once-per-opening check, where it shows and never shows, no schema change, engine untouched, no `sw.js` change). Update *Current focus*: all three first-time guide features are built.
- How the owner tests it: nothing new to tap. Read the CLAUDE.md entry.

## Test data needed
- **A phone that has never logged a set:** on http://localhost:8000, Today → gear → **Erase all my data** (type ERASE). This erases **the local copy only**, not your phone. If the local copy is already empty, skip this. The app reloads to the welcome screen (a computer shows no Add to Home Screen step).
- Then **Start with a sample → 4-Day Push / Pull / Legs + Skill → Looks good — start training.** This sample has a bodyweight ladder (Muscle-up, second on Pull A), a skill-hold first on Push A (Handstand Hold) and weighted lifts, so every screen type can be checked.
- **A phone with history:** log one set in any workout (test 5 above makes this).
- To repeat the "new phone" tests, Erase all and load the sample again.
- The level-up can't be reached while the hint shows: the hint needs zero logged sets when the workout opens, and Ready needs 3 earlier clean sessions. So there's nothing to set up for that, and QA confirms it in the code.

## Docs the next agents should read
- `docs/user-flows.md` Flow 2 and Flow 3, `docs/design-spec.md` §4 *Card*, *Quiet nudge*, §5 and §5a (motion), §6 *Logging (Flow 2) — session.js*, §7 quality floor; `docs/progression-engine.md` §1, §2, §6 and §8 *When the celebration fires* (so the wording is right); `docs/architecture.md` *State management*; `mockups.html` (logging screen) for the ux-designer.
- Code: `session.js` (`renderSessionScreen`, `renderExercise`, `renderHoldSetup`, `holdFrame`, `handleLogSet`, `renderLevelUp`), `db.js` (*Sets* section), `style.css` (session rules, `.card`, `.note`, `.check-done`).

## Risks
- **Screen space on a 360 px phone:** the card pushes the set rows and steppers down, so on a long exercise the steppers may need a scroll. Log set is pinned, so one-tap logging still works. The ux-designer should keep the card to a few short lines.
- **A redraw on Got it would lose a number typed but not yet confirmed**, so the plan removes the card from the page directly instead of calling `renderCurrent`.
- **The check walks the sets table** because `done` can't be indexed. It stops at the first logged set and runs once per workout opening, never per set. No noticeable cost.
- **"Mark as not done" or Clear set on the only logged sets** makes the phone count as never logged again, so the hint could come back. That's rare and harmless, and the same class of case criterion 4 already accepts for Erase all.
- **Wording drift:** if the engine's numbers (`READY_STREAK = 3`) ever change, the hint's text must change too. The decision entry should say so. Recommendation: write the number into the text, don't import the constant into the card (simpler). The builder can import `READY_STREAK` from `progression-rules.js` if the ux-designer wants it tied.

## Questions / blockers
1. Draft criterion 2 says logging is "tap the row / stepper". In the code, tapping a row doesn't log a set (tapping a **logged** row corrects it). Logging = the values are already filled in, optionally − / +, then **Log set** (1 tap, ≤ 2 with an adjustment). Holds log themselves after **Start holds**. — Recommendation: reword criterion 2 to "how to log a set (values are pre-filled; adjust with − / + if needed, then tap Log set, 1–2 taps; holds log themselves after Start holds)". — Safe default: yes
2. When should the hint go away in the workout where the first set is logged? Draft criterion 4 ("as soon as the first set is logged … never shows again") can be read either way. — Recommendation: it **stays until Got it or until the workout screen is left**, and is gone from the next workout opened or after a reload (see (b)). Reword criterion 4 to "once a set has been logged, the hint doesn't show on any workout opened after that, including after a reload". — Safe default: yes (switching to "vanish on first log" is one line)
3. Inline card or a sheet on open? — Recommendation: **inline card at the top of the workout screen's middle**, on the exercise view and the hold setup screen only; never on the hold countdown/hold/rest, the level-up or the summary (see (c)). A sheet would block logging, which criterion 3 rules out. — Safe default: yes
4. Which word for "levels"? The screen's chip label is "Rung" and the level-up says "next rung"; the backlog says "levels". — Recommendation: use the screen's word "rung" (with "level" as a plain-language gloss if the ux-designer wants), so the hint matches what's on screen. — Safe default: yes
5. Should the hint mention plateau/regression or the per-day streak? — Recommendation: **no plateau/regression** (they're quiet and history-only; criterion 7). **Yes**, say "on the same workout day" in a few words, because the engine counts streaks per day and someone training an exercise on two days would otherwise wonder. — Safe default: yes
6. "Got it" lasts for the visit across workouts: dismissing in one workout also hides it in the next workout opened before a reload (the draft says "for the rest of this visit"). — Recommendation: yes, as drafted. — Safe default: yes
7. Code and docs disagree (found while reading, not part of this feature): `docs/design-spec.md` *Today (Flow 1)* says the week-strip pill reads "2 / 4 sessions", but `home.js` shows "N / G days" (the 2026-12-29 housekeeping decision). — Recommendation: fix that one phrase in `design-spec.md` in this feature's Final step, since the file is being edited anyway. That would make it a fourth doc change in the Final step. — Safe default: yes
