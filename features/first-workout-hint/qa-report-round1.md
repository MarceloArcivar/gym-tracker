# QA report — first-workout-hint — round 1

Overall: PASS

## Test data (do this first)
The local copy (http://localhost:8000) has none of your phone's data. Erasing it below erases **the local copy only**.
1. Open http://localhost:8000 and reload **twice** (the offline cache serves the old code on the first reload).
2. If the local copy has any data: Today → gear (top right) → **Erase all my data** → type **ERASE** → confirm. The app reloads to the welcome screen. (A computer shows no Add to Home Screen step.)
3. Welcome screen → **Start with a sample** → **4-Day Push / Pull / Legs + Skill** → **Looks good — start training**.
   - In this sample, Pull A starts with Weighted Pull-up (weighted), then Muscle-up (bodyweight ladder). Push A starts with Handstand Hold (skill-hold), then Bench Press.
4. To repeat a "new phone" test later: do steps 2–3 again.
5. "A phone with history" = this same copy after you log one set (test B below makes it).

## Acceptance criteria

### 1. "When a workout is opened (started or resumed) on a phone that has never logged a set (no set with `done === true` in any session, any program), a short hint shows on the workout screen before or above the first exercise."
- Code check: PASS. `hasAnyLoggedSet()` in `db.js:249-252` filters the whole `sets` table on `s.done === true` and stops at the first match, so every session of every program counts. It writes nothing. Start and Resume both go through `startWorkout` → `renderSessionScreen` (`router.js:64-68`). That is the only place `renderSessionScreen` is called. The check runs in `session.js:159-166`, before `renderCurrent()`. The card is the first thing in `bodyHtml`, above the exercise name: `session.js:410` (exercise view) and `session.js:857` (hold setup).
- Owner test: after the test data, Today → start **Pull A** (via Up next, or "Or pick another day" → Pull A → start). At the top of the middle area, above "Weighted Pull-up", you see a light beige card with "First workout tips" on the left and **Got it** on the right. Log set is pinned at the bottom as usual.

### 2. "The hint explains, in a few short lines, with no jargon: how to log a set (values come pre-filled, optional − / +, then Log set; holds log themselves after Start holds), levels (for ladders and holds: the level you're on, and harder levels count as more), and what the progression nudge means (after 3 clean sessions the app suggests going up; it never changes anything by itself without the owner's tap)."
- Code check: PASS. The wording is in `session.js:221-233` and matches ux-review.md *Wording* word for word, including the true minus sign (U+2212) in "− or +". Line 1A is on the exercise view, line 1B ("Log a hold: … tap Start holds. Each hold counts down and logs itself.") on the hold setup screen (`screen === 'holdSetup'`). Lines 2 (Rungs) and 3 (Moving up) are the same on both.
  - "Levels … harder count as more": the Rungs line says "levels, from easiest to hardest". The approved UX review left "a harder rung than planned counts too" out on purpose (optional 2, not accepted), and Gate 1 accepted this wording. So I don't count it as a miss.
- Owner test: on Pull A's first exercise, read the three lines: "**Log a set:** it's already filled in. Change it with − or + if needed, then tap Log set." / "**Rungs:** some bodyweight moves and holds have levels, from easiest to hardest. Pick the rung you actually did." / "**Moving up:** hit every target 3 times in a row on this day of your plan, and the app suggests a step up. Nothing changes unless you say yes."

### 3. "The hint has one clear dismiss ("Got it"). Dismissing it hides it for the rest of this visit (until the page reloads); it does not block logging, the rest timer or Finish workout while it is shown."
- Code check: PASS.
  - The single button is `#s-hint-ok` (`session.js:228`). Its click handler (`session.js:241-248`) sets `firstWorkoutHintDismissed = true` and removes `#s-hint` from the page. It does **not** call `renderCurrent`, so steppers, rest bar, hold setup draft and focus stay as they are.
  - A typed value is kept: the stepper input saves on `change` (`session.js:554`). Tapping Got it blurs the input, so the change event saves the value to Dexie first, and nothing redraws the input afterwards.
  - The visit flag is declared at `session.js:41`. Nothing ever sets it back to false (`renderSessionScreen` and `leaveSessionScreen`, `session.js:143-181`, don't touch it), and `firstWorkoutHintHtml` returns `''` once it is set (`session.js:220`). Only a reload resets the module.
  - Nothing is blocked: the card is plain inline content in `#s-body`. No sheet, no overlay. Log set and the rest bar are in the footer (`frameHtml`, `session.js:205`), and ⋯ (Finish / Leave) is in the header.
  - Tap size: `.sess-hint-ok { min-height: 48px; }` (`style.css:435`). It comes after `.btn-text` (`style.css:194-198`, 44 px) with the same specificity, so 48 px wins.
- Owner test: see tests B, C, D and F below.

### 4. "In the workout where the first set is logged, the hint stays until Got it or until the workout is left; from then on (the next workout opened, or after a reload) it never shows again on this phone, without any extra data being stored. After Erase all or a restore of a backup with no logged sets, it may show again (accepted)."
- Code check: PASS. `showFirstWorkoutHint` is set only in `renderSessionScreen` (`session.js:159-166`). Logging a set (`handleLogSet`, `session.js:1122-1161`; `completeHold`, `session.js:1011-1044`) redraws through `renderCurrent`, which never re-queries. So the card stays for the rest of that workout. The next opening, or the first opening after a reload, runs the check again, finds the logged set and sets the flag to false. Nothing is stored.
- Owner test: see test E below.

### 5. "Nothing is written to the phone by the hint itself: no new table, field, `localStorage` or `sessionStorage`. No schema change."
- Code check: PASS. `hasAnyLoggedSet` only reads (`db.js:249-252`). The hint code (`session.js:40-41, 159-166, 217-248`) only touches two module `let`s and the page. There is no `localStorage` or `sessionStorage` anywhere in the app's `.js` files (searched). The Dexie schema (`db.js:7-15`) is unchanged.
- Owner test: none needed. Optional: browser DevTools → Application → Local Storage / Session Storage for localhost:8000 stay empty.

### 6. "The hint never shows on a phone that already has logged sets (the owner's phone after this update, or a restored backup with history), and never during the level-up celebration or a hold countdown."
- Code check: PASS.
  - Phone with logged sets: `hasAnyLoggedSet()` returns true, so `showFirstWorkoutHint` stays false (`session.js:162`).
  - Hold countdown, holding and rest: drawn by `renderHoldCountdown`, `renderHoldHolding` and `renderHoldRestPhase` through `holdFrame` (`session.js:800-803, 927-1079`). None of them calls `firstWorkoutHintHtml`.
  - Level-up: `renderLevelUp` replaces the whole section with the takeover (`session.js:1259`).
  - Summary: `renderCompletion` also replaces the whole section (`session.js:1391`).
  - `firstWorkoutHintHtml` is called from only two places: `renderExercise` and `renderHoldSetup` (searched).
  - The level-up also can't fire while the card shows: it needs 3 earlier clean sessions, which means logged sets, which turns the card off.
- Owner test: see tests D and G below.

### 7. "The wording matches what the app really does (the engine rules in `progression-engine.md`: 3 clean sessions → ready; plateau/regression are quiet and never shown during logging), and reduced-motion is respected if it animates."
- Code check: PASS.
  - "3 times in a row": `READY_STREAK = 3` (`progression-rules.js:7`), engine §2 item 2.
  - "On this day of your plan": streaks are counted per workout day (engine §3).
  - "Nothing changes unless you say yes": `applyProgression` runs only on the Bump to / Move up to tap (`session.js:1280-1285`). "Stay at …" / Continue only redraws.
  - "Already filled in": `prefillForSlot` (`session.js:54-72`).
  - "Each hold counts down and logs itself": `renderHoldHolding` calls `completeHold`, which writes `done: true` (`session.js:1001-1004, 1018`).
  - Plateau and regression aren't mentioned.
  - Motion: no animation of its own (`style.css:433-439` has none). The existing `slide-in-*` on `#s-body` is covered by the global reduced-motion rule (`style.css:755-765`).
- Owner test: read the lines in test A. Nothing should fade or slide in on its own.

### 8. "The docs describe the feature (`requirements.md`, `user-flows.md`, `design-spec.md`, `architecture.md` as needed), CLAUDE.md gets the decision entry and Current focus (all three first-time guide features built), and the item is removed from `docs/backlog.md`."
- Code check: PASS. Everything below is in changes.diff, and the docs describe the code as built:
  - `requirements.md`: new First-workout hint bullet.
  - `user-flows.md` Flow 2: new paragraph.
  - `design-spec.md` §6 Logging: the middle order plus a card description. The approved "2 / 4 days" pill fix (Gate 1 #7) is also in.
  - `architecture.md`: the session.js line and State management point 2.
  - `data-model.md` *Not stored anywhere*: the hint added.
  - `backlog.md`: the Idea item removed.
  - `CLAUDE.md`: Current focus updated, and a dated decision entry that notes the hand-written "3" must change if `READY_STREAK` does.
- Owner test: read the new CLAUDE.md entry (last line of the decisions list).

## Owner test checklist (after the Test data steps)
A. **Shows, wording right:** start **Pull A**. The "First workout tips" card is above "Weighted Pull-up", with Got it on the right of the title row and the three lines from criterion 2.
B. **Blocks nothing, stays after a log:** with the card showing, tap **Log set**. Set 1 gets a tick, the rest bar appears above Log set, and **the card is still there**. Tap ⋯: the Workout sheet (Finish workout / Leave and resume later) opens; close it.
C. **Every exercise:** tap "Exercise 1 of 6 ▾" → **Muscle-up**. The card is there too, with the same three lines (the first one is "Log a set"). The Rung chips are below.
D. **Got it keeps a typed number:** go back to Weighted Pull-up. Tap the Weight number, type **12.5**, then (without tapping anywhere else) tap **Got it**. The card disappears at once. Weight still shows 12.5, the current row shows 12.5 kg, the rest bar (if still running) keeps counting, and nothing slides or redraws. Change exercise: no card. Tap Log set: it logs 12.5 kg.
E. **Gone for good after the first set:** ⋯ → **Leave and resume later**. Start Pull A again (Resume): **no card**. Reload the page twice, start any day: **no card**.
F. **Got it lasts the visit:** redo the Test data steps (Erase all + sample). Start Pull A, tap **Got it** before logging anything. ⋯ → Leave and resume later, then start **Push A**: no card. Reload twice and start Push A: the card is back (expected, still nothing logged).
G. **Hold screens:** on that fresh copy (nothing logged, Got it not tapped since the reload), start **Push A**. On the Handstand Hold setup screen the card's first line reads "**Log a hold:** set the hold time once and tap Start holds. Each hold counts down and logs itself." Tap **Start holds**. The "get ready…" countdown, the hold dial and the rest screen ("How did that hold feel?") show **no card**. Let the holds run, or tap Skip this set on each countdown. When Bench Press shows, the card is back (first line "Log a set").
H. **Your kind of phone:** with any logged set on the copy (after E or G), no workout ever shows the card, including after reloads.
I. **Reduced motion (optional):** on a Mac, System Settings → Accessibility → Display → Reduce motion on. Repeat A and D: the card appears and disappears with no animation.

## Rule checks
- UX required changes all done: yes.
  1. Hold setup first line: `session.js:221-223`.
  2. Neutral `.sess-hint` card on `--surface-sub`, no border, shadow, gold, clay, `.nudge` or `.check-done`: `style.css:433`.
  3. Got it ≥ 48 px: `style.css:435`.
  4. Got it in the top row: `session.js:226-229`.
  5. No animation.
  - The markup and CSS match the UX review exactly. No optional suggestion was built: no focus move, no extra "harder rung" or "tap a ticked set" text.
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok.
  - Reuses `icon` from `ui.js`. No `alert` / `confirm`. The hint writes nothing, and an error goes to the console only (as planned). No set rows touched. No new imports beyond `db.js`. No inline script and no `style="…"`.
  - Both new comments explain a non-obvious why (decisions.md #1).
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a. No new file. `sw.js` is unchanged (`CACHE_NAME` stays `gym-tracker-v14`), which matches the plan.
- Docs describe the new code; item removed from backlog: ok (see criterion 8).
- Only planned files were changed: ok.
  - The diff touches exactly `db.js`, `session.js`, `style.css` plus the six docs and `CLAUDE.md` the plan lists.
  - The design-spec pill fix was approved at Gate 1 (#7).
  - The extra doc clauses (decisions.md #2) describe what the code does.

## Questions / blockers
1. **Clearing every logged set brings the hint back.** "Mark as not done" in the Correct set sheet (`session.js:683-686`) or Clear set in Exercise History / Past workouts on the only logged sets makes the phone count as "never logged" again, so the next workout shows the card. The plan's Risks and the CLAUDE.md entry already accept this.
   - Recommendation: accept as is.
   - Safe default: yes.
2. **No CACHE_NAME bump, but two changed files depend on each other.** The new `session.js` imports `hasAnyLoggedSet` from the new `db.js`. The cache is refreshed in the background per file. Both files load on every page load, so both refresh together and the second reload has both. Only if one of the two background fetches failed (e.g. the connection dropped mid-refresh) could a reload pair a new `session.js` with an old `db.js`. That shows as a loud import error, and the next reload fixes it. This is the same as earlier features that changed several files without a new one.
   - Recommendation: accept, no `sw.js` change (as planned). Bumping `CACHE_NAME` would also be harmless if you want belt and braces.
   - Safe default: yes.
3. **Brief extra wait on opening a workout.** The check adds one read before the first draw. It stops at the first logged set, so on a phone with history it is near-instant. On a new phone it walks only one workout's rows. No visible cost expected.
   - Recommendation: none needed.
   - Safe default: yes.
