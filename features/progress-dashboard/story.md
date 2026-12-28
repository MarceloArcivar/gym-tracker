# Story — progress-dashboard

Source: `docs/backlog.md` → Owner stories → "Story 1 — Progress dashboard" (copied exactly below; the backlog stays the official list until this is built).

## The story (from the backlog)
*As a lifter, I want a progress screen that sums up my training at a glance after a workout, so that I know in 10 seconds whether I'm getting stronger and what to focus on next.*

## Acceptance criteria
Criteria 1–6 are the owner's (copied exactly; criterion 6 was moved here from Story 3, owner confirmed 2026-12-28). Criterion 7 is the standing docs rule (CLAUDE.md "Docs move with the code").

1. A new **Progress** tab opens to "This week" by default, and I can switch to "Last 4 weeks."
2. It shows sessions done against my weekly goal, total sets, and PRs hit in the selected period.
3. It lists my exercises in three groups: **Progressing**, **Holding** and **Stalled**. Stalled means the engine's plateau or regression state. Tapping one opens its history.
4. It shows sets per muscle group for the period as a simple bar list. Exercises without a muscle group appear as "Untagged," so the numbers never quietly hide work.
5. With no sessions yet, it says what will appear after the first workout, never a blank or broken chart.
6. Progress links to the **Past workouts** list (moved here from Story 3, which built the list and its entry from Today; owner confirmed 2026-12-28).
7. The docs describe the feature, and Story 1 is removed from the backlog.

## Notes from the code (from the backlog)
- **Today screen counting:** `progress.js` already counts sessions against the weekly goal (weeks run Monday → Sunday; a session counts with ≥ 3 logged sets). Reuse it so Today and Progress never disagree.
- **Engine works per day:** the engine gives a state **per exercise per workout day**, so one exercise can be Ready on Pull A and Plateau on Pull B.
- **PR logic exists:** `compareSets` / `bestSet` in `util.js`, also used by the session summary.
- **Muscle list:** Chest, Back, Shoulders, Arms, Legs, Core, Full body (`MUSCLES` in `util.js`). An exercise is untagged when `isUntagged(ex)` (also in `util.js`) is true.
- **From the backlog intro:** reuse `compareSessions`, `isLevelUp`, `isAddedLoad`, `isUntagged`, `countsAsWorkout` (`progress.js`), `findPrs` (`util.js`), and open the Past workouts list with `openPastWorkouts('progress')`; its back button reads "Today" today, so Story 1 adds a back label so it reads "Progress".

## Decisions (owner, 2026-12-28)
- **A fifth tab?** The 2026-12-21 decision ("no 5th tab") was about where Settings goes, not a ban. **Decided:** add Progress as the fifth tab, as written. Five tabs still fit a phone screen, and progress deserves one-tap access.
- **Exercise with different states on different days.** **Decided:** show it once. It goes in **Stalled** if any day is stalled, so problems are never hidden. Otherwise it goes in **Progressing** if any day is Ready, or it hit a PR or level-up in the period. Otherwise it goes in **Holding**. Its history already shows each day separately.
- **What "Progressing" means.** **Decided:** Ready on any day, **or** a PR / level-up in the selected period. Ready alone would leave the group nearly empty right after you level up.

## Out of scope
- Changing the progression engine (`progression.js`, `progression-engine.md`): the dashboard only reads its states.
- Charts and analytics beyond these criteria (backlog "Analytics beyond Story 1").
