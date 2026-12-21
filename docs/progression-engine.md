# Progression Engine — Exact Ruleset

> This is the north-star feature. It must be built **exactly** as specified here. Everything below is computed **lazily** from the `sets` log every time it's viewed — **nothing about progression state is ever stored**. No new tables, no new fields. If you think you need to store progression state, stop and re-read this: you don't.

---

## 1. Core concepts

**A "qualifying session" for an exercise** is the unit the streak counts. It is defined per **workout day** (see §3), not globally.

**"Hitting target"** for a session means: **every planned set** of that exercise in that session was completed (`done === true`, `skipped === false`) at or above its target, where "at or above" means:
- **weighted:** logged `weight ≥ target weight` AND logged `reps ≥ target reps`, for every set.
- **bodyweight-progression:** logged `rung` equals the target rung (or higher on the ladder) AND logged `reps ≥ target reps`, for every set.
- **skill-hold:** logged `rung` equals the target rung (or higher) AND logged `duration ≥ target duration`, for every set.

**"Current level"** = the current `weight` (weighted) or `rung` (laddered) the exercise is being worked at. The engine only compares sessions *at the same level*. Changing weight/rung starts a fresh comparison window at the new level.

---

## 2. The four states

Evaluate in this order; the first match wins. All counts are in **qualifying sessions of this exercise on this workout day, at the current level, most recent first.**

1. **Regression** — if the completed performance (the achieved weight×reps for weighted, or reps/duration at rung for laddered) **dropped across the last 2 sessions** at the current level (session N lower than session N-1) **and the most recent session missed target**. → Quiet flag: "Performance dipped — last session was below the one before and missed target." *(A session that is lower than the one before but still on target — e.g. 9, 8, 8 reps then 8, 8, 8 — is not a dip: it hit target.)*

2. **Ready to progress** — if the **last 3 sessions** at the current level were all "hitting target" (per §1). → **Loud celebratory nudge.** Suggest: weighted → add one `increment`; laddered → advance to the next rung on the ladder.

3. **Plateau** — if there have been **5 or more sessions** at the current level and the last 3 were **not** all on target (i.e. stuck, not progressing, not a fresh drop). → Quiet nudge: suggest a deload, a variation, or an easier rung.

4. **Holding** — anything else (fewer than 3 clean sessions in a row, still building up). → **No nudge** mid-workout. The history view may show calm progress ("2 of 3 clean sessions at 60 kg"); this is display only and never interrupts.

> **Thresholds (decided 2026-12-21):** `READY_STREAK = 3`, `PLATEAU_SESSIONS = 5`. Previously 5 and 6 — with each workout day trained once a week that meant ~5 weeks per step, so the level-up almost never fired. They are named constants in `progression.js`.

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
- Rationale: progression must be *earned* on full target volume, but an occasional skip shouldn't punish a genuine streak.

---

## 5. Swapped-in exercise rule (resolved decision)

Mid-session swap re-targets not-yet-logged sets to a different exercise (`Set.exerciseId` differs from the workout's planned exercise). **The swapped-in exercise's sets DO count toward that new exercise's progression streak, on the workout day the swap happened.**

- So if you swap "Dips" in for "Bench" on Push A and complete Dips at target, that counts as a qualifying session for **Dips on Push A**.
- The original (swapped-out) exercise's remaining sets are marked skipped → per §4, that session is ignored for the original exercise (doesn't count, doesn't reset). Correct and intended.
- Practical note for the query: group by `(Set.exerciseId, Session.workoutId)` — this naturally gives swapped-in sets a home on the right day for the right exercise.

---

## 6. Level-up UX (how the states surface)

- **Ready to progress → loud.** The moment the qualifying set is logged that crosses into this state, animate a celebration card over the session screen. It names the specific justification (e.g. "3 clean sessions in a row at Straddle") and the suggested next step (next rung, or +2.5 kg). Weighted lifts use the same beat, slightly quieter in tone. **Fires once** per crossing; does not re-fire until the streak is re-earned at the new level.
- **Plateau / Regression → quiet.** Never interrupt a workout. Show these only on the Exercise History / exercise detail view as a calm, explained note. Never a "you're failing" banner mid-session.
- **Holding → nothing.** Silence is the default.

Every nudge must **explain itself** — name the sessions/streak that justify it. Never a bare "add weight" with no reason.

---

## 7. Test scenarios (use these to verify Phase 3)

Build data that reproduces each, then confirm the state:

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
