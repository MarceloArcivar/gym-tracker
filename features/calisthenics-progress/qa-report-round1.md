# QA report — calisthenics-progress — round 1

Overall: PASS

All 5 criteria pass on a code read. I traced the plan's expected-summaries table through the code and every value matches except one: the Session 3 kg change shows **▼ 342 kg**, not ▼ 343. That comes from rounding code that was already there before this feature and that this feature did not touch, so it is not a failure. It is listed under Questions.

## Test data (do this first)
The local copy (http://localhost:8000) has none of your phone's data. You can tap **Skip** on any rest timer to save time.

0. **Start fresh.** Start the local server and open http://localhost:8000. **Reload the page twice**, because the offline cache shows a change only on the second reload. If the local copy already has old data: Today → gear icon (top right) → **Erase all my data** → confirm → type ERASE. You should land on the welcome screen.
1. **Import the test plan.** Welcome screen → **Paste my own plan** → paste exactly:
   ```
   Mixed
   Back squat | 3x5 | 60 kg | 60s
   Weighted dip | 3x5 | +10 kg | 60s
   Pull-up | 3x5 | Medium band | 60s
   Hollow hold | 2x20s | BW | 30s
   Lateral raise | 2x12 | Light | 30s
   Skills
   Pull-up | 2x5 | Medium band | 60s
   Hollow hold | 2x20s | BW | 30s
   ```
   → **Read my plan**. You get one question ("what weight is 'Light'?"). Answer it with **Fill in at the first session**, then tap **Save as new program**. In Program, the Weighted dip target should read "3 × 5 @ +10 kg".
2. **Give Pull-up a harder rung.** Exercises → **Pull-up** → **Edit exercise** → **Add rung** → type `Light band` in the new box. It must sit **below** Medium band, which makes it the harder rung. → **Save exercise**.
3. **Session 1 (day "Mixed").** Today → start **Mixed**.
   - Back squat: log all 3 sets as filled in (60 kg × 5).
   - Weighted dip: log 3 × 5 at 10.
   - Pull-up: log 3 × 5 at Medium band.
   - Hollow hold: hold time 20s → **Start holds**, and let both holds finish.
   - Lateral raise: weight 0, reps 12, log both sets.
   - The summary appears. Check it (criterion 1 below), then tap **Back to Today**.
4. **Session 2 ("Mixed" again, same day is fine).** Today → **Or pick another day** → Mixed → start.
   - Back squat: 60 × 5, then 60 × 5, then the third set with reps 6.
   - Weighted dip: on set 1 tap Weight **+** once (12.5), reps 5, log. Sets 2 and 3 carry 12.5 × 5, so just log them.
   - Pull-up: set 1, tap **Light band**, reps 3, log. Set 2, tap **Medium band**, reps 5, log. Set 3 carries Medium band × 5, so just log it.
   - Hollow hold: hold time **25s** → Start holds → let both run.
   - Lateral raise: 0 kg × 10, 10.
5. **Session 3 ("Mixed" again).**
   - Back squat: 70 kg × 3 on all three sets.
   - Weighted dip: 12.5 × 5, 5, 4.
   - Pull-up: Light band × 3, then Medium band × 4, then Medium band × 4.
   - Hollow hold: 25s × 2.
   - Lateral raise: 0 kg × 12, 12.
   - **Heads-up:** during Hollow hold a "Ready to progress" screen will probably appear. That is expected: it is the 3rd clean Hollow hold session in a row, and Bodyweight is its only rung. Tap **Continue**. If a Bump / Move up button appears anywhere, do **not** tap it. Tap "Stay at … for now" instead, so the plan's targets stay unchanged.
6. **Session 4 (day "Skills").** Today → Or pick another day → **Skills** → start. Pull-up: Medium band × 5, 5. Hollow hold: 20s × 2.

## Acceptance criteria

### 1. "The workout summary shows weighted volume (kg), bodyweight reps and total hold time as separate figures. Each appears only if that workout had any."
- Code check: PASS
  - `session.js:1258-1272` `workoutTotals` sorts each done set by its own exercise's mode. Weighted sets above 0 kg add weight × reps to kg. Weighted sets at 0 kg add their reps to reps (approved, plan Q1). Ladder sets add reps. Hold sets add `duration` to seconds. Every set counts in exactly one figure.
  - `session.js:1353-1355`: each tile is drawn only when its figure is above 0 (`volume > 0 ?`, `totals.reps > 0 ?`, `totals.seconds > 0 ?`). The ▲/▼ sits inside the kg tile, so it disappears when the kg tile does.
  - `session.js:1340` `calisthenicsTileClass`: reps and hold sit side by side when both show, and a lone one gets `stat stat-wide` (UX Required 1). Labels are "kg total volume", "bodyweight reps" and "seconds held" (UX Required 2).
  - `session.js:1377-1379` `countUp` runs on `c-volume`/`c-reps`/`c-hold`. A tile that isn't drawn is safe because `countUp` returns early on a missing element (`ui.js:24`).
  - Traced against the plan table:
    - Session 1: 900 + 150 = **1,050** kg, no delta (no earlier session). Reps 15 + 24 = **39**. Hold **40**.
    - Session 2: 960 + 187.5 = 1,147.5, shown **1,148**. Delta 97.5, shown **▲ 98 kg vs last time**. Reps 13 + 20 = **33**. Hold **50**.
    - Session 3: 630 + 175 = **805**. Delta −342.5. `Math.round(-342.5)` is −342 in JavaScript, so it shows **▼ 342 kg vs last time**. The plan said 343; this is old rounding code, see Questions. Reps 11 + 24 = **35**. Hold **50**.
    - Session 4: kg 0, so **no kg tile and no "vs last time"**. Reps **10** and hold **40**, side by side.
- Owner test:
  1. Session 1 summary: "15 sets logged", a wide "1,050 kg total volume" tile with no ▲/▼, then "39 bodyweight reps" and "40 seconds held" side by side, and the "First time logging this day…" note. No Personal records card.
  2. Session 2 summary: "1,148 kg total volume ▲ 98 kg vs last time", "33 bodyweight reps", "50 seconds held".
  3. Session 3 summary: "805 kg total volume ▼ 342 kg vs last time", "35 bodyweight reps", "50 seconds held".
  4. Session 4 summary: **no** kg tile at all. Only "10 bodyweight reps" and "40 seconds held", side by side. "First time logging this day…" note.
  5. (Numbers show as 1,148 or 1.148 depending on your phone's language. Either is fine.)

### 2. "Moving up a ladder level (e.g. Medium band → Light band) counts as a PR and is labelled as a level-up."
- Code check: PASS
  - `util.js:185-189` `isLevelUp` returns true only for a ladder or hold exercise, only when the set's rung is on the ladder (`pos >= 0`), and only when that rung is higher than the earlier best's rung. Weighted always returns false.
  - Summary: `session.js:1322-1328`. A PR is still found by `compareSets`, which already ranks a harder rung first. `levelUp` is stored with it, and `session.js:1361` shows one gold pill reading "Level-up" **in place of** "PR" (UX Required 3).
  - Exercise History: `exercise-history.js:82` sets `g.isLevelUp` from `runningBest` **before** it is updated (line 83-86). `exercise-history.js:203` shows "Level-up" in place of "PR".
  - Trace: in Session 2, Pull-up's best is Light band × 3 (rung 1) against the earlier best Medium band × 5 (rung 0). That is a PR and a level-up. Hollow hold 25s against 20s on the same rung is a plain PR. In Session 3, Pull-up Light band × 3 equals the earlier best, so it is not a PR and gets no label.
- Owner test:
  1. Session 2 summary, Personal records card: **Level-up** · Pull-up · Light band × 3. **PR** · Back squat · 60 kg × 6. **PR** · Weighted dip · +12.5 kg × 5. **PR** · Hollow hold · Bodyweight · 25s. Each row has exactly one pill. Lateral raise is not listed.
  2. Session 3 summary: only **PR** · Back squat · 70 kg × 3. No Level-up anywhere.
  3. Session 4 summary: no Personal records card.
  4. Exercises → **Pull-up**: the Session 2 row carries a gold **Level-up** pill. Sessions 1, 3 and 4 have no pill. Best pill: "Best · Light band × 3".
  5. Exercises → **Hollow hold**: the Session 2 row shows **PR**, not Level-up.

### 3. "Added weight ("+10 kg") is shown as "+10 kg" in history and the summary, and is never mixed up with a full barbell weight."
- Code check: PASS
  - `util.js:125-132`: `isAddedLoad` reads `loadNote` "added" from a session's `targetsSnapshot`. `loadText` now uses the same `loadNotes` helper (`util.js:136`), so its output is unchanged.
  - `util.js:224-252`: `plusFor` adds "+" only when `added` is true and weight > 0. It applies in weighted mode only, in both `formatSet` and `formatSetsSummary`, including mixed weights ("+10×5, +12.5×5 kg") and the 0 kg case (no "+").
  - Where the import sets the flag: `plan-import.js:121` puts 'added' in the notes when the load starts with "+". `plan-import-screen.js:190` keeps it. `session.js:74` deep-copies it into each session's `targetsSnapshot`.
  - Summary PR rows: `session.js:1325`. The "Last time" line: `session.js:319`.
  - Exercise History: the group flag at `exercise-history.js:71`, then the Best pill (122, with `bestAdded` from the session that set the best), both trend ends (126), session lines (196), set rows (213) and the Clear set message (282). The edit page label "Added weight (kg)" is at 245 (UX Required 4).
  - Not mixed up: the kg figure counts the added kg only, as before (approved plan Q2). The live stepper, the Correct set sheet and the CSV export stay plain numbers (approved plan Q3).
  - Every caller that leaves out `{ added }` prints the same text as before. A grep finds `formatSet`/`formatSetsSummary` used only in `session.js` and `exercise-history.js`. With no third argument, `added` is `undefined`, so `plusFor` returns '' and the strings are byte-identical to the old code.
- Owner test:
  1. During Session 2, on **Weighted dip**: the line under the name reads "Last time · <date> +10 kg × 5, 5, 5". On Back squat it reads "60 kg × 5, 5, 5" with no "+".
  2. Session 2 summary: Weighted dip PR reads "+12.5 kg × 5".
  3. After Session 3: Exercises → **Weighted dip**. Best pill: "Best · +12.5 kg × 5". Trend ends: "+10 kg × 5" on the left, "+12.5 kg × 5" on the right. Past sessions, newest first: "+12.5 kg × 5, 5, 4", then "+12.5 kg × 5, 5, 5" (PR), then "+10 kg × 5, 5, 5".
  4. Tap a session to open it: each set row reads "+12.5 kg × 5" (or "+10 kg × 5").
  5. Tap one set: the first field is labelled **Added weight (kg)** and holds a plain number (no "+"). Tap **Clear set**: the message starts "+12.5 kg × 5 from <date> will be emptied…". Tap **Cancel**, and do not clear it.
  6. Exercises → **Back squat**: plain "60 kg × …" / "70 kg × 3" everywhere. Opening a set shows **Weight (kg)**. Lateral raise shows "0 kg × 12, 12" with no "+". Pull-up and Hollow hold look exactly as before.

### 4. ""Better than last time" uses the right measure for each mode: kg × reps, reps at the same level, or seconds at the same level."
- Code check: PASS
  - `util.js:195-209` `compareSessions`:
    - Weighted: total weight × reps. When both sessions are all 0 kg, it compares total reps instead (approved plan Q1).
    - Ladders and holds: the hardest rung reached wins first. On the same rung it compares total reps (ladder) or total seconds (hold) over all of that exercise's sets. This is the owner's decision as written.
    - It matches the engine's measure `sessionPerformance` (`progression.js:15-19`), which was not edited.
  - `session.js:1307-1311`: the "improved" loop now uses `compareSessions(ex, thisSets, lastSets) > 0`, and still leaves out any exercise not done in both sessions. PRs still use `bestSet`/`compareSets` (`session.js:1320-1322`).
  - Traced:
    - Session 2 against Session 1: Back squat 960 > 900. Weighted dip 187.5 > 150. Pull-up reached a higher rung (Light). Hollow hold 50 > 40. Lateral raise is all 0 kg, so reps decide, and 20 < 24 means not better. Result: **4 listed, Lateral raise not listed**.
    - Session 3 against Session 2: Back squat 630 < 960. Weighted dip 175 < 187.5. Pull-up is on the same top rung, and 11 < 13. Hollow hold 50 = 50. Lateral raise reps 24 > 20. Result: **only Lateral raise**.
    - Session 4: `previousSessionOfDay` matches on `workoutId` (Skills), finds no earlier Skills session, and shows the first-time note.
- Owner test:
  1. Session 2 summary, "Better than last time": Back squat · Weighted dip · Pull-up · Hollow hold. **No** Lateral raise.
  2. Session 3 summary, "Better than last time": **only** Lateral raise. Back squat is not in it, even though it has a PR row (70 kg × 3 is heavier but less total volume).
  3. Session 4 summary: no "Better than last time" card, just the "First time logging this day…" note.

### 5. "The docs describe the feature, and Story 2 is removed from the backlog."
- Code check: PASS
  - `docs/backlog.md`: the Story 2 section is deleted. The intro now says 3 → 1 and points Story 1 at `compareSessions`/`isLevelUp`/`isAddedLoad`. The Engine test page heading is reworded to "before the next engine change".
  - `docs/requirements.md` "Session summary ✅" and the Exercise history paragraph match the code: what counts where, ▲/▼ on kg only, the per-mode rule, Level-up, "+10 kg" and "Added weight (kg)".
  - `docs/user-flows.md`: Flow 2 "Last time" and item 11, and Flow 4 Exercise history item 2.
  - `docs/design-spec.md`: the pill rule, the "Last time" example, Session complete, Exercise detail and Edit past set (the two extra lines are lead decision #1).
  - `docs/architecture.md`: the util.js line. `docs/data-model.md`: the `loadNote` one-liner.
  - `CLAUDE.md`: "Next: 3 → 1" plus a dated decisions entry covering Q1–Q7 and the "keep the two in step" warning.
  - I found no leftover doc text describing the old kg-only summary (grep for "weightedVolume", "Volume counts", "kg volume").
- Owner test: open `docs/backlog.md` and check that there is no "Story 2 — Calisthenics counts as progress" section.

## Rule checks
- UX required changes all done: yes. (1) Layout and lone-tile-wide: `session.js:1340,1353-1355`. (2) "seconds held", plain seconds: `session.js:1355`. (3) One "Level-up" pill in place of PR: `session.js:1361`, `exercise-history.js:203`. (4) "Added weight (kg)": `exercise-history.js:245`. All wording matches the ux-review's Wording section.
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok. The feature only reads and makes no new writes. New helpers live in `util.js` and reuse `rungPos`/`formatKg`. No `alert(`/`confirm(` calls (grep). `session.js` and `exercise-history.js` import only `util.js`/`ui.js`/`db.js`/`progression.js`, as before. No new script tags or `on…=""` attributes.
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a (no new file).
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok. The diff touches util.js, session.js, exercise-history.js, CLAUDE.md and docs/{architecture, backlog, data-model, design-spec, requirements, user-flows}.md, all listed in the plan (data-model as the optional one-liner). `style.css`, `sw.js`, `progression.js` and `docs/progression-engine.md` are untouched. That makes the engine's §7 scenarios unaffected.

## Questions / blockers
1. **Session 3 shows "▼ 342 kg", not 343.** The plan's table expected 343. The code subtracts the unrounded figures (805 − 1,147.5 = −342.5), and JavaScript's `Math.round(-342.5)` gives −342. So the screen shows 1,148 last time, 805 now and ▼ 342, which is one off from what you'd work out in your head. This rounding line (`session.js:1335-1339`) predates this feature and was not changed by it. Recommendation: leave it as is. It only happens when both totals end in .5 kg, and changing it is outside this story. If it bothers you, a one-line fix (round each total before subtracting) can go in the backlog. Safe default: yes (leave it).
2. **"Ready to progress" screen during Session 3 test data.** Hollow hold reaches 3 clean sessions on "Mixed" in Session 3, so the engine's takeover will probably appear. That is expected engine behaviour, not part of this feature. Recommendation: tap **Continue** / "Stay at … for now" so the test data stays as planned. Safe default: yes.
3. **A rung that was removed or renamed in the ladder.** If older sets carry a rung that is no longer on the ladder, the first set on any listed rung counts as a PR (old behaviour of `compareSets`), and it is now also labelled Level-up (`isLevelUp` ranks the missing rung lowest). This is rare, display only, and consistent with how PRs were already judged. Recommendation: accept. Safe default: yes.
4. **The summary and the engine can still disagree in edge cases.** For example, a higher rung counts as better even with fewer total reps, and the engine judges only the main block. This was accepted at Gate 1 (plan Risks and Q6) and is recorded in CLAUDE.md. Nothing to do. Safe default: yes.
