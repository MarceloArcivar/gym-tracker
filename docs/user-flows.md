# User Flows — Personal Gym Tracker (rebuild)

Plain-language, step-by-step. These describe the app **to be built**. Where a flow depends on the progression engine, it is now in scope (not "target state").

---

## Flow 1: Starting a session from the split

1. Open the app → lands on **Today**.
2. Today shows the active Program's name, a hero card for the suggested Workout (whichever day was done longest ago, or never), and a weekly streak strip.
3. Tap **"Start workout"** on the hero card, or pick a different day from "Or pick another."
4. The app creates a Session, snapshots that Workout's current targets into it, and generates one Set row per planned set — **pre-filled** from the last time each exercise was logged anywhere (or the workout's target if never logged).
5. Screen switches to the live logging view, exercise 1 of N.

*No confirmation step — one tap starts the session.*

---

## Flow 2: Logging sets mid-workout

One exercise at a time, shown as a small table of its sets, the first not-yet-done set highlighted "current."

**Friction target: logging one weighted set is ≤ 2 taps from this screen. Verify during build.**

1. **Weighted:** current set's weight/reps are editable inline (pre-filled). Tap **"Log set ✓"** → marks done, starts the ~90s rest pill (dismissible), auto-advances.
2. **Bodyweight-progression:** a roomier panel shows rung chips + a +/− reps stepper. Pick/adjust, then **"Log set ✓."**
3. **Skill-hold:** panel shows rung chips, a circular stopwatch ("Start hold" → "Stop" writes elapsed seconds to `duration`), and quality chips (Clean / Wobbly / Wall touch). **"Log set ✓."**
4. Any set can be **"Skip this set"** — recorded as skipped (not deleted), values blanked; tapping again undoes the skip. *(Skips affect progression per `progression-engine.md` §4.)*
5. A free-text note is available per current set.
6. **Swap for another** opens a search-and-pick over the library; picking a replacement re-targets every *not-yet-logged* set in that exercise to the new one (already-logged sets keep their original). Template untouched. *(Swapped-in sets count toward the new exercise's progression per §5.)*
7. When every set is done or skipped, auto-advance to the next exercise (header "Exercise i/N" updates).
8. **If logging a set crosses an exercise into "Ready to progress"** → a **celebratory card animates in** over the session screen (see Flow 3). It fires once.
9. After the last exercise: "Session complete 🎉" + a button back to Today.

---

## Flow 3: The skill (and lift) level-up moment

This is the emotional heart of the app. Built, not deferred.

1. Every time a set is logged, the engine silently re-evaluates that exercise **for the current workout day** (per `progression-engine.md`).
2. **Ready to progress (loud):** the qualifying set that completes 3 clean sessions in a row at the current level triggers a **celebration card** over the session screen — e.g. *"You've earned it. 3 clean sessions at Straddle. Ready for Full?"* (skill) or *"Ready to add 2.5 kg."* (weighted, same beat, quieter tone). It names the exact justification and the suggested next rung/weight. **Fires once**; won't re-fire until re-earned at the new level.
3. **Plateau (quiet):** 5+ sessions stuck at a level → a calm, explained note on the Exercise History / detail view suggesting a deload, variation, or easier rung. **Never** a mid-workout interrupt.
4. **Regression (quiet):** performance dropped across the last 2 sessions and the last one missed target → a gentle flag on the history view.
5. **Holding:** nothing shown — silence is the default.
6. The current rung + level-up history is visible on the exercise as a small ladder indicator, not buried in the raw set log.

---

## Flow 4: Reviewing history and measurements

**Exercise history:**
1. From the Exercise Library, tap the "…" menu on an exercise → "View history."
2. Shows: best set ever (PR) for that mode, a top-set trend sparkline, and a reverse-chronological list of past sessions (each tagged "PR" if it was a personal best at the time), plus the current progression state/nudge for that exercise.
3. **Editable:** from here (or a session-detail view) edit any field of any past set. The change shows immediately **and re-feeds the progression engine** (a corrected set can flip a nudge).

**Body measurements:**
1. **Body** tab: a range toggle (1M/3M/6M/1Y) filters a bodyweight trend card (sparkline + "▲ up 1.2 kg over 3 weeks") and a measurements card (latest per body part, with a delta vs. the previous entry).
2. **"+ Log today's measurements"** opens a form — bodyweight + any subset of the 5 measurements, one entry per calendar date (re-opening on an already-logged day edits that entry).
3. "Past entries" lists every logged date with edit/delete per row.

---

## Flow 5: First-run onboarding

1. On first launch with zero programs, show a welcome screen instead of Today: **"Build my own program"** or **"Start with a sample."**
2. **Sample path:** pick from 3 pre-built programs (4-Day Push/Pull/Legs + Skill, 3-Day Full Body, 5-Day Body-part Split) → the whole program (exercises, ladders, workouts, targets) loads at once → a review screen lists every day/exercise with "tap to edit," plus "Looks good — start training" or "Edit before starting."
3. **Build-your-own path:** jumps straight into the Programs screen with the create-program form open.
