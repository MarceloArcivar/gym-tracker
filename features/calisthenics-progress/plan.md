# Plan — calisthenics-progress

Data model change: no. No new field, no Dexie version bump, no migration, and nothing is rewritten. Every new figure is worked out when the screen is shown, from data that already exists. The "+10 kg" flag can be read from the session's `targetsSnapshot`, as the backlog note says. `createSessionAndSets` in `session.js` deep-copies `workout.exercises` into `targetsSnapshot` (`JSON.parse(JSON.stringify(workout.exercises))`), so every WorkoutItem field, `loadNote` included, is in each session. The day editor keeps it (`loadNote: kept.loadNote ?? null` in `workouts.js`). Older sessions and hand-made or sample items have no `loadNote`, so they show plain kg, as they do today. There are no writes at all: this feature only reads.
App code files touched: 3 (4 if the ux-designer's summary layout needs new CSS): `util.js`, `session.js`, `exercise-history.js` (+ `style.css` only if needed)
Other files touched: `docs/backlog.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/architecture.md`, `CLAUDE.md` (Current focus + decisions log). **No `sw.js` change**: no new file, so `SHELL_FILES` and `CACHE_NAME` stay as they are.
Mid-build check: none. The progression engine is **untouched**: `progression.js` and `docs/progression-engine.md` are not edited, and the engine's judging (Ready / Holding / Plateau / Regression, the level-up takeover) is unchanged. Criterion 4 changes only the summary's "Better than last time" list. A new pure helper in `util.js` copies the engine's measure (see Step 3). There is no data migration.
Screen changes: yes. The session summary (new figures, new "better than" rule, a level-up label on PRs, "+10 kg"), the session's "Last time" line, and Exercise History ("+10 kg", a level-up label on the PR tag).

## What and why (plain language, 3–6 lines)
Today the end-of-workout summary only adds up kilos, so a skill day looks like nothing happened. The summary will show up to three figures: kilos lifted, bodyweight reps and total hold time. Each one shows only if you did that kind of work. Reaching a harder rung than ever before already counts as a PR. Now it will also be labelled as a level-up. Added weight (a weighted pull-up or dip) will show as "+10 kg" in the summary and in Exercise History, never as a plain "10 kg". "Better than last time" will compare each exercise the way the engine does: kg × reps for weighted lifts, and for ladders and holds a higher rung first, then more reps or seconds. The engine itself doesn't change.

## Answers to the lead's questions (verified in the code)
- **Engine change?** No. Criterion 4 and the owner's decision are about the summary's "Better than last time". The engine's measure (`sessionPerformance` in `progression.js`: weighted = sum of weight × reps, ladder = total reps, hold = total seconds) is copied in a new `util.js` helper. `progression.js` is not edited, so no mid-build check is needed. The helper is a small duplicate on purpose (see Questions 6).
- **Where "vs last time" and "improved" live today:** both are in `renderCompletion` in `session.js`. "vs last time" is the kg delta only: `const volume = weightedVolume(doneSets, exerciseById);` and `if (prevVolume > 0 || volume > 0) volumeDelta = volume - prevVolume;`, against `previousSessionOfDay(session)` (the latest earlier session of the same day with done sets). "Improved" is judged on **one best set** per exercise:
  ```
  const thisTime = bestSet(ex, doneSets.filter((s) => s.exerciseId === ex.id));
  const lastTime = bestSet(ex, prev.sets.filter((s) => s.exerciseId === ex.id));
  if (thisTime && lastTime && compareSets(ex, thisTime, lastTime) > 0) improved.push(ex.name);
  ```
  `compareSets` ranks weighted sets by **weight, then reps** and ladder/hold sets by **rung, then reps/seconds**.
- **Is criterion 4 partly met?** Partly, for ladders and holds only: a higher rung already wins because `compareSets` compares rungs first. But "same level, more reps/seconds" is judged on the single best set, not on the session's total as the engine does. Weighted is **not** met: it uses the heaviest set (weight, then reps), not kg × reps. So 60 × 8, 8, 8 after 60 × 8, 5, 5 counts as "not better" today.
- **"Bodyweight reps":** the reps of done sets whose exercise mode is **bodyweight-progression**. They are read by mode, so a ladder set that still carries an old `weight` (left over from a library conversion) counts its reps, and that weight is never added to the kg figure. Weighted sets logged at **0 kg** (an imported "Light" left as "Fill in at the first session", or a bodyweight move saved as Weighted) add nothing to the kg figure today. Recommendation: count their reps in the reps figure (Questions 1). Added-weight sets (e.g. "+10 kg") stay **weighted**: their kg × reps goes into the kg figure (added kg only, per CLAUDE.md 2026-12-27), and their reps are **not** also counted as bodyweight reps (Questions 2).
- **New file?** No. No `sw.js` change.
- **Engine test page first?** Not needed for this story, because the engine isn't touched (Questions 5).

## Files to change
- `util.js`: add `isAddedLoad(items, exerciseId)` (true when any item for that exercise in a session's `targetsSnapshot` has `added` in its `loadNote`). Reuse the same `loadNote` splitting that `loadText` does, and have `loadText` use the shared bit so the two can't drift. Give `formatSet` and `formatSetsSummary` an optional third argument `{ added }` that puts a "+" before the kg (only when the weight is > 0; weighted mode only). Add `compareSessions(exercise, setsA, setsB)` (criterion 4) and `isLevelUp(exercise, set, previousBest)` (criterion 2).
- `session.js`: the summary in `renderCompletion` (separate figures, new "better than" rule, "+" and level-up on PRs) and the "Last time" line in `lastTimeHtml`.
- `exercise-history.js`: "+" on added-weight sets everywhere a set is written as text, and the level-up label on the history PR tag.
- `style.css`: only if the ux-designer's layout for up to five summary figures needs a new rule (today: `.stat-grid` is 2 columns, `.stat-wide` spans both).

## Steps

### Step 1 — "+10 kg" in Exercise History
- Files: `util.js`, `exercise-history.js`
- What to do:
  - `util.js`:
    - Pull the `loadNote` splitting out of `loadText` ("`const notes = (item.loadNote || '').split(',')…`") into a small private helper. Add `export function isAddedLoad(items, exerciseId)`, which returns true if any entry in `items` with that `exerciseId` has the `added` note. `loadText` keeps returning exactly what it does now.
    - `formatSet(exercise, set, { added } = {})` and `formatSetsSummary(exercise, sets, { added } = {})`: in weighted mode only, when `added` is true, put "+" in front of each kg value that is > 0 (e.g. "+10 kg × 5", "+10 kg × 5, 5, 5", mixed weights "+10×5, +12.5×5 kg"). Ladder and hold output doesn't change. With no third argument, every existing caller gets the same text as today.
  - `exercise-history.js`:
    - In `loadHistory`, give each group `g.added = isAddedLoad(g.session.targetsSnapshot, exerciseId)`. Keep the added flag of the running best next to `runningBest` (e.g. return `bestAdded`), so the Best pill knows it.
    - Pass `{ added }` to every set-as-text call: the Best pill ("`Best · ${escapeHtml(formatSet(exercise, best))}`"), both trend ends ("`trend-ends`"), the session line in `sessionGroupHtml` ("`formatSetsSummary(exercise, g.done)`"), each opened set row ("`formatSet(exercise, s)`"), and the Clear set confirm message ("`${formatSet(exercise, set)} from ${when}`", using `isAddedLoad(session?.targetsSnapshot, exerciseId)` in `renderEditSet`).
    - The edit page's "Weight (kg)" label is left as is unless the ux-review requires a change for added weight (Questions 3).
- How the owner tests it (test data: Import + Sessions 1 and 2 below):
  1. Reload the page twice. Exercises → **Weighted dip**.
  2. Expect: the Best pill shows "+12.5 kg × 5". The trend ends show "+10 kg × 5" → "+12.5 kg × 5". The past sessions show "+12.5 kg × 5, 5, 5" and "+10 kg × 5, 5, 5". Tap a session: each set reads "+… kg × 5". *(criterion 3)*
  3. Tap one set → **Clear set**: the confirm message names the set with the "+". Tap **Cancel** (don't clear it).
  4. Exercises → **Back squat**: plain "60 kg × …" everywhere, with no "+". Pull-up and Hollow hold look exactly as before.

### Step 2 — Summary figures (kg, bodyweight reps, hold time) and "+10 kg" in the session
- Files: `session.js` (+ `style.css` only if needed)
- What to do:
  - Replace `weightedVolume(sets, exerciseById)` with a totals helper in `session.js`, e.g. `workoutTotals(sets, exerciseById)` → `{ kg, reps, seconds }`, over done sets, read by the set's own exercise mode (so swapped-in sets count under their real mode):
    - `kg` = sum of weight × reps over weighted sets (added weight counts its added kg, the same as today).
    - `reps` = sum of reps over bodyweight-progression sets, **plus** weighted sets logged at 0 kg if Questions 1 = yes.
    - `seconds` = sum of `duration` over skill-hold sets.
  - In `renderCompletion`'s `stat-grid`, keep "sets logged" and "on target", then show the kg figure only when `kg > 0`, the reps figure only when `reps > 0`, and the hold figure only when `seconds > 0`. *(criterion 1)* The kg figure keeps its ▲/▼ "vs last time" delta, worked out as today but from `kg`. The ▲/▼ is shown only while the kg figure is shown. The reps and hold figures get no delta (Questions 4). Each shown figure counts up with `countUp` the way `c-volume` does today. How hold time is written (seconds or minutes:seconds), the labels and the layout are for the ux-designer.
  - Personal records: in the `prs.push({ name: ex.name, text: formatSet(ex, thisTime) })` line, pass `{ added: isAddedLoad(items, ex.id) }`. *(criterion 3)*
  - `lastTimeHtml`: pass `{ added: isAddedLoad(previous.session.targetsSnapshot, exercise.id) }` to `formatSetsSummary`, so "Last time · …" reads "+10 kg × 5, 5, 5". The live set rows and weight steppers are left as they are (Questions 3).
  - Import `isAddedLoad` from `util.js`.
- How the owner tests it:
  1. Reload twice. Do Session 2 below. During it, on **Weighted dip**, the "Last time" line shows "+10 kg × 5, 5, 5". On Back squat it shows "60 kg × 5, 5, 5". *(criterion 3)*
  2. On the Session 2 summary, expect: the kg figure 1,148 with "▲ 98 kg vs last time", the reps figure 33, the hold figure 50 seconds (in whatever format the ux-designer chose). The PR row for Weighted dip reads "+12.5 kg × 5". *(criteria 1, 3)*
  3. Do Session 4 (day "Skills", no weighted exercise). Expect: **no** kg figure and no "vs last time" kg line. Only the reps (10) and hold (40 s) figures. *(criterion 1)*
  4. Session 1's expected numbers, if you redo it on a fresh copy: kg 1,050, reps 39, hold 40 s, the "first time logging this day" note, no PRs.

### Step 3 — "Better than last time" uses the right measure per mode
- Files: `util.js`, `session.js`
- What to do:
  - `util.js`: add `export function compareSessions(exercise, setsA, setsB)`. It returns > 0 when A is better than B. The sets are one exercise's done sets in one session. This mirrors the engine's session measure (`sessionPerformance` in `progression.js`, §8 "Performance for Regression") without importing or editing it:
    - **weighted:** sum of weight × reps, A minus B. If both sums are 0 (all sets at 0 kg), compare total reps instead (Questions 1).
    - **bodyweight-progression / skill-hold:** the session's **level** = the hardest rung among its sets (position on `exercise.rungs`; a rung not on the ladder ranks lowest, as in `compareSets`). A higher level wins. On the same level, compare the total reps (ladder) or total seconds (hold) over **all** the exercise's done sets in that session, the same total the engine uses. *(owner decision: "a higher level, or the same level with more reps or seconds")*
    - Equal → 0 (not better).
  - `session.js`, `renderCompletion`: replace the `bestSet` / `compareSets` pair inside `for (const ex of exerciseList)` (the "improved" loop) with `compareSessions(ex, thisSets, lastSets) > 0`, where `thisSets` = this session's done sets of `ex` and `lastSets` = `prev.sets` of `ex`. An exercise not done in both sessions is still left out, as today. *(criterion 4)* PRs keep using `bestSet` / `compareSets` (a PR is a best single set ever).
- How the owner tests it:
  1. Session 2 summary: "Better than last time" lists Back squat (960 vs 900 kg × reps), Weighted dip (187.5 vs 150), Pull-up (reached Light band, a higher level) and Hollow hold (50 vs 40 s). It does **not** list Lateral raise (20 vs 24 reps at 0 kg). *(criterion 4)*
  2. Session 3 summary: "Better than last time" lists **only** Lateral raise (24 vs 20 reps). Back squat is **not** in it (70 × 3, 3, 3 = 630 < 960), even though it appears as a PR (heaviest set ever). Pull-up is not in it (same top level Light band, 11 reps vs 13). Hollow hold is not in it (50 vs 50). Weighted dip is not in it (12.5 × 14 < 12.5 × 15).

### Step 4 — Level-up label on PRs
- Files: `util.js`, `session.js`, `exercise-history.js`
- What to do:
  - `util.js`: add `export function isLevelUp(exercise, set, previousBest)`. It is true only for a ladder or hold exercise when `set.rung` sits **higher** on `exercise.rungs` than `previousBest.rung`, meaning a harder rung than ever logged before. A rung missing from the ladder is never a level-up. Weighted always returns false.
  - `session.js`, the "Personal records" block: when a PR is found (`compareSets(ex, thisTime, allTime) > 0`), also store `levelUp: isLevelUp(ex, thisTime, allTime)`. A level-up PR row gets a level-up label instead of, or next to, the plain "PR" pill. The ux-designer gives the wording and look (gold stays reserved for PR/earned, per design-spec). *(criterion 2)*
  - `exercise-history.js`, `loadHistory`: next to `g.isPR`, set `g.isLevelUp = g.isPR && isLevelUp(exercise, g.best, runningBest)` (using `runningBest` **before** it's updated). In `sessionGroupHtml`, a level-up session gets the level-up label in place of, or next to, the "PR" pill (same wording as the summary).
  - This is about **logged sets** reaching a harder rung. It does not change the engine's "Ready to progress" takeover or "Move up to …", which stay as they are.
- How the owner tests it:
  1. Session 2 summary: under Personal records, Pull-up "Light band × 3" carries the level-up label. Hollow hold "Bodyweight · 25s" is a plain PR (same rung, more seconds). Back squat "60 kg × 6" and Weighted dip "+12.5 kg × 5" are plain PRs. *(criterion 2)*
  2. Exercises → **Pull-up**: the Session 2 row carries the level-up label. The rows for Sessions 1, 3 and 4 have no tag (Session 3 reached Light band again, which is not higher).
  3. Session 3 summary: no level-up label anywhere. Back squat "70 kg × 3" is a plain PR.

### Final step — Docs and backlog
Done in the same commit as Step 4, or as its own docs commit right after. Places are given by heading or quoted text.
- `docs/backlog.md`:
  - Delete the whole "### Story 2 — Calisthenics counts as progress" section (story, criteria, notes, decisions).
  - In the "## Owner stories" intro ("Build the rest in this order: **2 → 3 → 1**. Story 1 needs the per-mode measures (2)…"): say Story 2 is built, the remaining order is 3 → 1, and Story 1 can reuse `compareSessions`, `isLevelUp` and `isAddedLoad` from `util.js`.
  - "### Engine test page (recommended before Story 2)": reword the heading and "Why" so they no longer point at Story 2 (per Questions 5, e.g. "recommended before the next engine change").
- `docs/requirements.md`, "### Session summary ✅": the separate kg / bodyweight reps / hold time figures, each shown only when there was some; what counts in each (by mode; 0 kg weighted reps per Questions 1; added kg in the kg figure); the ▲/▼ only on kg; "Better than last time" per mode (kg × reps; a higher rung, then total reps/seconds); the level-up label; "+10 kg" on PRs. The Exercise history paragraph ("Per exercise: progression state…"): "+10 kg" on added-weight sets, and the level-up label next to PR.
- `docs/user-flows.md`: Flow 2 item 11 ("After the last exercise (or Finish): a summary — …"), the same summary changes, plus "Last time" showing "+10 kg" (in the screen description "the exercise name, "Last time · <date>  60 kg × 8, 8, 7"…"). Flow 4 → **Exercise history** item 2: "+10 kg" and the level-up tag.
- `docs/design-spec.md`, "**Session complete:**" line: the stat grid's figures as built (per the ux-review), and the level-up label on PR rows. Also the Exercise History description, if it mentions the PR tag.
- `docs/architecture.md`, file layout `util.js` line: add `isAddedLoad`, `compareSessions` and `isLevelUp` to the listed helpers.
- `docs/data-model.md`: no schema change. The builder may add an optional one-liner under the WorkoutItem `loadNote` comment: the summary and Exercise History read "added" from each session's `targetsSnapshot`. No other change.
- `docs/progression-engine.md`: no change (engine untouched).
- `CLAUDE.md`: "## Current focus" → "**Next:**" becomes owner stories 3 → 1. Decisions log: a dated entry. Story 2 built; summary figures by mode, each shown only when present; "better than last time" = kg × reps / higher rung then total reps or seconds (mirrors the engine's measure, engine untouched; keep the two in step); level-up = a PR at a harder rung than ever, labelled in the summary and history; "+10 kg" read from `targetsSnapshot`, no data change. Add the Gate 1 answers to Questions 1–7.

## Test data needed
The local copy (http://localhost:8000) starts empty. Rest timers can be cut short with **Skip** each time.
1. **Import:** open the app → welcome screen → **Paste my own plan** → paste:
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
   → **Read my plan**. Answer the one question ("what weight is 'Light'?") with **Fill in at the first session**, then **Save as new program**. You get two days, "Mixed" and "Skills". The exercises are a weighted lift (Back squat), an added-weight lift (Weighted dip, shown "+10 kg" in the target), a band ladder (Pull-up, one rung "Medium band"), a hold (Hollow hold, rung "Bodyweight") and a 0 kg weighted lift (Lateral raise).
2. **Give Pull-up a harder rung:** Exercises → **Pull-up** → **Edit exercise** → **Add rung** → type "Light band" in the new box (it must come **after** Medium band, so it's the harder one) → **Save exercise**.
3. **Session 1 (day "Mixed"):** Today → start **Mixed**. Back squat: log 3 sets as pre-filled (60 kg × 5). Weighted dip: log 3 × 5 at the pre-filled 10. Pull-up: log 3 × 5 at Medium band. Hollow hold: Hold time 20s → **Start holds**, and let both holds run. Lateral raise: weight 0, reps 12 → log both. The summary appears. Tap **Back to Today**.
4. **Session 2 ("Mixed" again; doing it the same day is fine):** Today → **Or pick another day** → Mixed → start.
   - Back squat: 60 × 5, 5, then the third set with reps 6.
   - Weighted dip: on set 1 tap Weight **+** once (12.5), reps 5 → log. Sets 2 and 3 carry 12.5 → log both.
   - Pull-up: set 1, tap **Light band**, reps 3 → log. Set 2, tap **Medium band**, reps 5 → log. Set 3 (carries Medium band × 5) → log.
   - Hollow hold: Hold time **25s** → Start holds → both run.
   - Lateral raise: 0 kg × 10, 10.
5. **Session 3 ("Mixed" again), for the "not better" cases:** Back squat: type 70 kg, reps 3, all three sets. Weighted dip: 12.5 × 5, 5, 4. Pull-up: Light band × 3, then Medium band × 4, 4. Hollow hold: 25s × 2. Lateral raise: 0 kg × 12, 12.
6. **Session 4 (day "Skills", no weighted exercise):** Pull-up Medium band × 5, 5. Hollow hold 20s × 2.

Expected summaries (assuming Questions 1 = yes; if no, the reps figures are 15 / 13 / 11 / 10):
| Session | kg figure | reps figure | hold | Better than last time | PRs |
|---|---|---|---|---|---|
| 1 | 1,050 (no delta) | 39 | 40 s | "first time" note | none |
| 2 | 1,148, ▲ 98 kg | 33 | 50 s | Back squat, Weighted dip, Pull-up, Hollow hold | Back squat 60 × 6 · Weighted dip +12.5 × 5 · Pull-up Light band × 3 (**level-up**) · Hollow hold 25s |
| 3 | 805 (630 + 175), ▼ 343 kg | 35 | 50 s | Lateral raise only | Back squat 70 × 3 |
| 4 | not shown | 10 | 40 s | "first time" note (first "Skills" session) | none |

## Docs the next agents should read
- `CLAUDE.md`
- `features/calisthenics-progress/story.md` and this plan
- `docs/progression-engine.md` §1 and §8 (only so `compareSessions` mirrors the engine's measure; the engine is not edited)
- `docs/requirements.md` ("### Session summary ✅", the Exercise history paragraph)
- `docs/user-flows.md` (Flow 2 item 11, Flow 4 "**Exercise history:**")
- `docs/design-spec.md` ("**Session complete:**", §5 gold usage) and `mockups.html` for the ux-designer
- `docs/data-model.md` (WorkoutItem `loadNote`, Session `targetsSnapshot`)
- `docs/architecture.md` ("## Rules every change must follow")

## Risks
- **The summary and the engine can still differ in two edge cases.** (a) The owner's rule says a higher rung is always better. So "Light band × 2, Medium × 5, 5" after "Medium × 5, 5, 5" shows as better, while the engine may quietly call that session a dip (fewer total reps, and it missed target). (b) The summary compares with the previous session of the day, including ones the engine ignores (a skipped set, a partial swap), and it counts every block, while the engine judges only the main block. Regression is quiet and history-only, so the two never clash on the same screen. See Questions 6.
- **"Added" is decided per exercise per session**, from that session's plan. A swapped-in added-weight exercise (not in that day's plan) shows plain kg for that session. Old sessions with no `loadNote` show plain kg. Both are rare and display only.
- **The hold-time figure adds up every logged hold**, including a check-set block ("1 × 10s check set"). Per-side holds are added as logged (one set = its seconds), never doubled.
- **The kg figure is hidden when it's 0**, so a pure calisthenics day loses the kg stat instead of showing "0". That is what criterion 1 asks for.
- **`formatSet` / `formatSetsSummary` get a new optional argument.** Every existing caller that doesn't pass it must print the same text as today (Step 1 test 4 checks this).
- **The measure is duplicated:** `compareSessions` in `util.js` copies `sessionPerformance` in `progression.js`. If the engine's measure changes later, both must change. The final step's docs and the decisions log say so.

## Questions / blockers
1. **Weighted sets at 0 kg: count their reps in the bodyweight reps figure, and compare them by reps in "Better than last time"?** — Recommendation: yes. A 0 kg weighted set has no load. It's either a bodyweight move saved as Weighted (the library check's "Maybe bodyweight too") or an imported "Light" not yet filled in. Today those reps disappear from the summary completely, which is the problem this story fixes. If no: they show nowhere (the kg figure stays hidden at 0), and they can never count as "better". — Safe default: yes
2. **Added-weight sets ("+10 kg"): count only in the kg figure (added kg × reps), not also in bodyweight reps?** — Recommendation: yes, kg only. It follows the 2026-12-27 decision and keeps every set in exactly one figure, so nothing is counted twice. — Safe default: yes
3. **Where "+10 kg" shows:** the summary's PR rows, all of Exercise History, and the session's "Last time" line. The live set rows, the weight stepper, the Correct set sheet and the history edit page's "Weight (kg)" label are left as is (on the session screen the target line already says "+10 kg"). The CSV export keeps raw numbers. — Recommendation: yes, as listed. Criterion 3 names history and the summary, and "Last time" is a history line built by the same helper. The ux-designer can still require a label change on the edit pages. A spreadsheet works better with a plain number in the CSV. — Safe default: yes
4. **No ▲/▼ "vs last time" on the reps and hold figures, only on kg.** — Recommendation: yes. A day's total reps mixes different rungs (5 hard reps can beat 10 easy ones), so a raw ▲/▼ would contradict criterion 4. The per-exercise "Better than last time" list already gives the fair comparison. — Safe default: yes
5. **Build the Engine test page before this story?** — Recommendation: no, not first. This plan doesn't touch `progression.js` or the engine doc, so the page would protect nothing here. Keep it in Ready, reword it as "before the next engine change", and build it before any story that edits the engine. Story 1 only reads engine states. — Safe default: yes
6. **How "compare like the engine does" is applied:** a higher rung always counts as better, even with fewer total reps. On the same top rung, compare total reps or seconds over all the exercise's sets that session (every block, like today's summary). Weighted = kg × reps only: a heavier set with less total volume is not "better" (it shows as a PR instead). — Recommendation: yes. This is the owner's decision applied as written. Total reps (not only the reps done at the top rung) is the engine's own measure, so the two agree in the normal case. The edge cases where they can still differ are under Risks. Alternatives: count only the reps at the top rung (this can say "better" when the engine says "dipped"), or let a heavier top weight count as better for weighted (this goes against criterion 4's "kg × reps"). — Safe default: yes
7. **A "level-up" means a logged set on a harder rung than any you've logged before for that exercise. It is labelled on the summary's PR row and on the Exercise History PR tag.** It is not the engine's "Move up to …" template change, which already has its own takeover. Coming back to a rung you had reached before doesn't count. — Recommendation: yes. Criterion 2 says it "counts as a PR", and a PR means best ever. Labelling history too costs one line in a file this feature already touches. — Safe default: yes

No code/doc disagreements found. The docs describe the summary and history as the code does today (requirements' "Volume counts weighted sets only. For added weight ("+10 kg") it counts the added kg." matches `weightedVolume`).
