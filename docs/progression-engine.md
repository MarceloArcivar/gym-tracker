# Progression Engine — Exact Ruleset

> This is the north-star feature. `progression-rules.js` implements it **exactly** as specified here (`progression.js` loads the data for it from the database and applies a level-up) — any change to the rules is made here first, then in the code, in the same commit, with a test scenario in §7. Everything below is computed **lazily** from the `sets` log every time it's viewed — **nothing about progression state is ever stored**. No new tables, no new fields. If you think you need to store progression state, stop and re-read this: you don't.

---

## 1. Core concepts

**A "qualifying session" for an exercise** is the unit the streak counts. It is defined per **workout day** (see §3), not globally.

**"Hitting target"** for a session means: **every planned set** of that exercise in that session was completed (`done === true`, `skipped === false`) at or above its target, where "at or above" means:
- **weighted:** logged `weight ≥ target weight` AND logged `reps ≥ target reps`, for every set.
- **bodyweight-progression:** logged `rung` equals the target rung (or higher on the ladder) AND logged `reps ≥ target reps`, for every set.
- **skill-hold:** logged `rung` equals the target rung (or higher) AND logged `duration ≥ target duration`, for every set.

**Rep ranges (decided 2026-12-27):** when a target is a range (e.g. 8–10, stored as `reps`/`targetReps` = 8 and `repsMax` = 10), "target reps" above means the **top** of the range. A session is on target only if every set reaches 10; 3 such sessions → Ready (add weight / next rung). Reps inside the range are honest work but not "on target". The same meaning is used by the session screen's "sets at target" count and summary.

**Heavier or harder counts (decided 2026-12-28):** "at or above" is checked on **every** set. A set done heavier than planned, or at a harder rung, counts as at the level. One set below the level (lighter weight, easier rung) means the session missed target. A rung that isn't on the exercise's ladder can't be ranked, so only an exact match counts. Rungs are stored by name: renaming a level in Edit exercise also renames it in the days and in past sessions and sets, so a renamed level keeps its history; sets logged on a level that was removed keep the removed name, which is no longer in the ladder, so they rank below the easiest level. The rules themselves are the same.

**"Current level"** = the planned `weight` (weighted) or `targetRung` (laddered) for this exercise on this day. When the exercise isn't planned on the day (swapped in), it's the first set's weight or rung from its most recent session there. The engine only compares sessions **that reached the current level**: the comparison window is the run of most-recent sessions in which at least one set was at or above it. The first older session done **entirely below** the level (from before a level-up) closes the window, so raising the weight or rung starts a fresh window.

---

## 2. The four states

Evaluate in this order; the first match wins. All counts are in **qualifying sessions of this exercise on this workout day, at the current level, most recent first.**

1. **Regression** — if the completed performance (the achieved weight×reps for weighted, or reps/duration at rung for laddered) **dropped across the last 2 sessions** at the current level (session N lower than session N-1) **and the most recent session missed target**. → Quiet flag on Exercise History: "**Performance dipped · <day>.** Last session was below the one before and missed target." *(A session that is lower than the one before but still on target — e.g. 9, 8, 8 reps then 8, 8, 8 — is not a dip: it hit target.)*

2. **Ready to progress** — if the **last 3 sessions** at the current level were all "hitting target" (per §1). → **Loud celebratory nudge.** Suggest: weighted → add one `increment`; laddered → advance to the next rung on the ladder.

3. **Plateau** — if there have been **5 or more sessions** at the current level and the last 3 were **not** all on target (i.e. stuck, not progressing, not a fresh drop). → Quiet nudge: suggest a deload, a variation, or an easier level (the on-screen text says "level", never "rung").

4. **Holding** — anything else (fewer than 3 clean sessions in a row, still building up). → **No nudge** mid-workout. The history view may show calm progress ("2 of 3 clean sessions at 60 kg"); this is display only and never interrupts.

> **Thresholds (decided 2026-12-21):** `READY_STREAK = 3`, `PLATEAU_SESSIONS = 5`. Previously 5 and 6 — with each workout day trained once a week that meant ~5 weeks per step, so the level-up almost never fired. They are named constants in `progression-rules.js`.

> Weighted and laddered use the **same** four states. The only difference is what "progress" looks like in the suggestion: +increment kg vs. next rung.

---

## 3. Streak counting rule — PER WORKOUT DAY (resolved decision)

The same exercise can appear in two different workout days (e.g. "Weighted Pull-up" in both "Pull A" and "Pull B"). **Streaks are counted separately per workout day.**

- To evaluate the engine for an exercise **as shown on a given day**, only count sessions that came from **that day's** workouts.
- A session's day is found via `Session.workoutId → Workout`. Group an exercise's sessions by their workout day, and run §2 within each group independently.
- Consequence: the same exercise can be "ready to progress" on Pull A while still "holding" on Pull B. That is correct and intended.

---

## 4. Skipped-set rule (resolved decision)

A session in which **any planned set of the exercise was skipped** (`skipped === true`) is **not a qualifying session**: it does **not** count toward the streak. It also does **not reset** the streak to zero — it is simply **ignored**, as if that session didn't happen for this exercise.

- Example: sessions with results ✅ (skip) ✅ ✅ → the skipped one drops out, leaving ✅ ✅ ✅ = 3 qualifying → **ready to progress.**
- "Finish workout" marks unlogged sets as skipped, and a session left unfinished for 12 hours is treated as finished — either way that session is ignored for any exercise whose sets weren't all done (same rule).
- Clear set in Exercise History produces a skipped set, so the same rule applies.
- Rationale: progression must be *earned* on full target volume, but an occasional skip shouldn't punish a genuine streak.

---

## 5. Swapped-in exercise rule (resolved decision)

Mid-session swap re-targets not-yet-logged sets to a different exercise (`Set.exerciseId` differs from the workout's planned exercise). **The swapped-in exercise's sets DO count toward that new exercise's progression streak, on the workout day the swap happened.**

- So if you swap "Dips" in for "Bench" on Push A and complete Dips at target, that counts as a qualifying session for **Dips on Push A**.
- The original (swapped-out) exercise's not-yet-logged rows are **re-targeted** to the new exercise (same rows, `exerciseId` changed), not marked skipped. The original's block then has fewer rows than were planned, so that session is ignored for the original exercise (§5b: the planned-set count no longer matches): it doesn't count and doesn't reset, the same outcome as a skip (§4). Correct and intended.
- Practical note for the query: group by `(Set.exerciseId, Session.workoutId)` — this naturally gives swapped-in sets a home on the right day for the right exercise.

---

## 5b. Same exercise twice in one day (decided 2026-12-27)

A workout day may list the same exercise more than once (e.g. "Planche lean 1 × 10s (check set)" and later "Planche lean 2 × 20s"). The engine judges only the **main block**: the entry with the **most sets** (on a tie, the later one). Its target is the target; its sets are the ones checked.

- The other blocks are logged and kept in history like warm-ups — they never build or break the streak, and accepting a level-up moves only the main block.
- A session's main block is taken from that session's `targetsSnapshot`; its sets are found by rebuilding the session's per-item blocks in set order. If some of the main block's sets were swapped to another exercise, the session is partial for this exercise and ignored (§5).
- Without this rule the planned-set count would never match and every session of that day would be silently ignored.

---

## 6. Level-up UX (how the states surface)

- **Ready to progress → loud.** The moment the qualifying set is logged that crosses into this state, animate a celebration card over the session screen. It names the specific justification (e.g. "3 clean sessions in a row at Straddle") and the suggested next step (next rung, or +2.5 kg). Weighted lifts use the same beat, slightly quieter in tone. **Fires once** per crossing; does not re-fire until the streak is re-earned at the new level.
- **Plateau / Regression → quiet.** Never interrupt a workout. Show these only on the Exercise History / exercise detail view as a calm, explained note. Never a "you're failing" banner mid-session.
- **Holding → nothing.** Silence is the default.

Every nudge must **explain itself** — name the sessions/streak that justify it. Never a bare "add weight" with no reason.

---

## 7. Test scenarios (verify every engine change against all of these)

Build data that reproduces each, then confirm the state:

**Dev check page:** `engine-test.html` runs every scenario below through the engine's judging code (`progression-rules.js`) with made-up data in memory, and shows PASS or FAIL for each plus "N / N passed". Their data and expected results are in `engine-test-scenarios.js`: a new scenario here must be added there too, in the same commit. After an engine change, reload the page **twice** before trusting a result: the offline cache serves the previous engine code on the first reload. `engine-test.html?show-fail` adds one deliberate FAIL row (not counted) to show the page can fail. The page doesn't run the Dexie loader in `progression.js` or `applyProgression`.

1. **Ready (weighted):** 3 sessions of an exercise on one day, all sets at ≥ target weight×reps, same weight → **Ready to progress**, suggests +increment.
2. **Ready (skill):** 3 sessions at rung "Straddle", all holds ≥ target duration → **Ready to progress**, suggests next rung. Celebration fires once.
3. **Holding:** 2 clean sessions only → **no nudge** (history shows "2 of 3").
4. **Plateau:** 5 sessions at the same weight, target never fully hit → **Plateau** nudge.
5. **Regression:** last session's achieved performance below the prior one *and* last session missed target → **Regression** flag.
6. **Skip ignored:** ✅ (skip) ✅ ✅ → **Ready** (skip dropped out, 3 remain).
7. **Per-day separation:** same exercise ready on Pull A, holding on Pull B → both states coexist.
8. **Swap counts:** swap Exercise B in for A on a day, complete B at target → counts toward **B's** streak on that day; A's session ignored.
9. **Re-fire guard:** after a level-up, the celebration does not fire again until 3 fresh clean sessions at the new level.
10. **Edit re-feeds:** edit a past set so a session flips from miss→hit; the state recomputes (e.g. Holding → Ready) on next view.
11. **Beating target isn't a dip:** sessions 9,8,8 then 8,8,8 then 8,8,8 reps (target 8) → **Ready**, not Regression.
12. **Rep range:** target 3 × 8–10 @ 20 kg; sessions 10,10,10 ×3 → **Ready**. A 10,9,10 session is not on target. Straight after a 10,10,10 session it is **Regression** (less total work *and* missed target, §2 rule 1). As the first session at the level, it is Holding.
13. **Twice in a day:** Planche lean 1 × 10s then 2 × 20s on one day; 3 sessions with both 20s holds done → **Ready**, whatever the check set did.
14. **Heavier counts:** target 3 × 8 @ 60 kg; sessions at 60, then 62.5, then 60 kg, all sets 8 reps → **Ready** (the 62.5 kg session counts).
15. **One lighter set misses:** after two clean 60 kg sessions, a session of 60, 60, 50 kg × 8 → not on target (here **Regression**: less total work and missed).
16. **Harder rung counts:** hold target 2 × 20s @ Straddle; sessions Straddle, Full, Straddle, all ≥ 20s → **Ready**. One Tuck hold in a session → not on target.
17. **Old level closes the window:** two clean sessions at 57.5 kg, then the plan goes to 60 kg and two clean 60 kg sessions → **Holding, 2 of 3** (the 57.5 kg sessions don't count).

---

## 8. How the code applies these rules (`progression-rules.js`, `progression.js`)

Details the rules above leave open, recorded so the code and this doc stay in step.

- **Entry point:** `getProgressionState(exerciseId, workoutId)` (in `progression.js`) loads the exercise, the day's workout, the sessions that have sets of this exercise and the sets it needs from the database, and hands them to `judgeProgression` (in `progression-rules.js`), which decides. The Progress tab calls `judgeProgression` directly with data it already loaded, building the same input. It returns `{ state: 'ready'|'holding'|'plateau'|'regression', level, justification?, suggestion?, cleanStreak?, needed? }`. `applyProgression(exerciseId, workoutId, suggestion)` writes the new weight or rung into that day's **Workout template** (main block only, §5b). It is the only thing the engine ever writes.
- **Which sessions are looked at:** every session of this workout day that has sets of this exercise. A session is only eligible once **all** of its main-block sets for this exercise are done or skipped. A workout left open is ignored until it's resolved. One abandoned without "Finish workout" keeps its unlogged sets forever, so it is ignored for that exercise, which is the same outcome as §4.
- **Order:** most recent first, by session `date`, then by the latest set write on the same date.
- **Performance for Regression (§2 rule 1):** the session total. Weighted = sum of weight × reps over the sets; bodyweight ladder = total reps; skill-hold = total seconds.
- **Level and target when the exercise isn't planned on that day** (swapped in): the level is the first set's weight or rung in its most recent session there. Target reps (or seconds) = the lowest reps (or seconds) in the oldest session of the window.
- **Weighted at 0 kg** (e.g. an imported "Light" filled in later): any weight counts as at the level.
- **Hold quality** ('Clean' / 'Wobbly' / 'Wall touch') is recorded but **not** judged by the engine.
- **Top rung:** when Ready at the last rung of the ladder, the suggestion has no next rung. The takeover shows "Continue" and nothing is applied.

### When the celebration fires (§6)
- `session.js` asks for the state **just before and just after** writing each logged set. The takeover shows only when it goes from not-Ready to **Ready**. Nothing is stored, so "fires once" comes from that crossing: logging more sets while already Ready doesn't fire again.
- The takeover offers **"Bump to X kg" / "Move up to <rung>"** (calls `applyProgression`) or **"Stay at … for now"** (writes nothing).
- **Exercise History** shows the state for every day the exercise is planned on or has history. A Ready day has a **"Move to …"** button that does the same as the takeover's apply.
- Accepting moves the template to the new level. Earlier sessions fall below it and close the window (§1), so the streak starts again at 0 of 3.
