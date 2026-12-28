# Story — calisthenics-progress

Source: `docs/backlog.md` → Owner stories → "Story 2 — Calisthenics counts as progress" (copied exactly below; the backlog stays the official list until this is built).

## The story (from the backlog)
*As a calisthenics lifter, I want my summary and progress to measure reps, hold time and level-ups, not just kilos, so that a hard skill day doesn't look like nothing happened.*

## Acceptance criteria
Criteria 1–4 are the owner's (copied exactly). Criterion 5 is the standing docs rule (CLAUDE.md "Docs move with the code").

1. The workout summary shows weighted volume (kg), bodyweight reps and total hold time as separate figures. Each appears only if that workout had any.
2. Moving up a ladder level (e.g. Medium band → Light band) counts as a PR and is labelled as a level-up.
3. Added weight ("+10 kg") is shown as "+10 kg" in history and the summary, and is never mixed up with a full barbell weight.
4. "Better than last time" uses the right measure for each mode: kg × reps, reps at the same level, or seconds at the same level.
5. The docs describe the feature, and Story 2 is removed from the backlog.

## Notes from the code (from the backlog)
- **Summary today:** the summary (`session.js`) shows sets, sets on target, **kg volume only** (with "vs last time"), PRs, and exercises that improved. No reps or hold-time totals.
- **Level-ups already rank as PRs:** `compareSets` ranks a harder rung above any reps or seconds, so a higher rung already counts as a PR. Only the "level-up" label is missing.
- **"+10 kg" is only partly done:** program targets and the session show it (`targetText` in `util.js`), but Exercise History and the summary show plain "10 kg". The "added" flag lives on the **plan entry** (`loadNote`), not on the set, so history has to read it from the session's `targetsSnapshot`.

## Decisions (owner, 2026-12-28)
- **"Same level" when you changed level mid-workout.** **Decided:** compare like the engine does. A session counts as better if it reached a higher level, or the same level with more reps or seconds. That way the summary and the nudges never disagree.

## Out of scope
- The Progress screen itself (Story 1).
- Changing how the progression engine judges sessions (`progression-engine.md`), unless the plan says so out loud at Gate 1.
