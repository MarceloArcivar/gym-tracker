# User Flows — Personal Gym Tracker (rebuild)

Plain-language, step-by-step. These describe the app **to be built**. Where a flow depends on the progression engine, it is now in scope (not "target state").

---

## Flow 1: Starting a session from the split

1. Open the app → lands on **Today**.
2. Today shows the active Program's name, a hero card for the suggested Workout (whichever day was done longest ago, or never), and a weekly streak strip.
3. Tap **"Start workout"** on the hero card, or pick a different day from "Or pick another day" — that opens a preview sheet (each exercise with its target, e.g. "3 × 8 @ 30 kg") with **Start workout** / Cancel; nothing is created until Start.
4. The app creates a Session, snapshots that Workout's current targets into it, and generates one Set row per planned set — **pre-filled** from the same set number the last time that exercise was logged (by session date), never below the day's current target weight/rung; the workout's target if never logged.
   - If this day already has an open session (unfinished and touched in the last 12 hours) it is resumed instead. An unfinished session older than that counts as finished, and a fresh session dated today is created.
5. Screen switches to the live logging view, exercise 1 of N.
   - Logging a set copies its values to the later unlogged sets of that same exercise block: weight + reps (weighted), rung + reps (ladder), rung only (hold — seconds stay at target). Corrections to a logged set don't carry forward.

*The hero card's button starts in one tap; other days go through the preview.*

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
7. When every set of an exercise is done or skipped, auto-advance to the next unfinished exercise. The header "Exercise i of N" opens a list of all exercises (done / in progress / not started) — tap any to jump there, e.g. to correct a set or to do exercises out of order. Tapping a logged set opens it to correct or un-log.
8a. **Finish workout** (⋯ menu, available any time): any sets not yet logged are marked skipped (never deleted) after a confirmation, then the summary shows. **Leave and resume later** keeps the session open.
8. **If logging a set crosses an exercise into "Ready to progress"** → a **celebratory card animates in** over the session screen (see Flow 3). It fires once.
9. After the last exercise (or Finish): a summary — sets, sets on target, volume vs last time on this day ("Same as last time" when equal), personal records, exercises that improved — and a button back to Today, where this week's dot fills in.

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
1. From the Exercise Library, tap an exercise's row → its detail/history.
2. Shows: best set ever (PR) for that mode, a top-set trend sparkline (first and latest value labelled above it, dates below), and a reverse-chronological list of past sessions (each tagged "PR" if it was a personal best at the time), plus the current progression state/nudge for that exercise.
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
4. **Paste-my-own-plan path:** opens the import flow (Flow 6); Save lands on Today.

---

## Flow 6: Import a plan from text (added 2026-12-27)

Entry points: **Program tab → "Import a new program from text"** (or "Import from text" when there's no program), and **onboarding → "Paste my own plan."** Rule-based and offline — no AI, no network.

**Format** (one line each; spacing, capitals, `x`/`×`, `–`/`-` don't matter):
```
MONDAY – Muscle-up + Pull                      ← day: any line without "|"; a leading weekday / "Day N" is dropped
Weighted pull-up | 4x5 | +10 kg | 150s         ← name | sets x target | load | rest (load and rest optional)
```
- Target: `4x5` · `3x8-10` (range) · `3x40s` / `1x5 min` (hold → skill-hold) · `3x8/side|leg|arm|hand` · `1x10 attempts` · `3x8s + 10` (two exercises in one line).
- Load: `50 kg` · `+10 kg` (added) · `20 kg per hand` · `BW` · `Medium band` · any other word (e.g. `Light`) = weight unknown.
- Rest: `90s` · `2 min` · `1:30` · `-` (no rest timer). `(…)` in a name is kept as a note.
- Mode rule: duration → skill-hold; else a kg number → weighted; else BW / band → bodyweight ladder (one rung: "Bodyweight" or the band); else weighted with the weight to be decided.

**Paste screen:** big text box, **Paste** (clipboard; a notice explains long-press if the browser blocks it), **Clear**, a collapsible **"Show the format"** with an example and **Copy example**, then **"Read my plan."**

**Review screen — nothing is saved yet:**
1. Program name (default "My plan") and per-week goal (default = number of days).
2. Each day (name editable) lists its exercises as they'll be logged, e.g. "Weighted · 4 × 5 @ +10 kg · rest 2:30", tagged **"Matches your library"** (case/punctuation-insensitive name match — history carries over) or **"New"**. The same name on several days becomes one exercise.
3. **Decisions pinned at the top**, Save blocked until all are answered:
   - Combo line → "Split into 2" / "Keep as one".
   - Unknown weight ("what weight is 'Light'?") → type kg, or "Fill in at the first session" (saved as 0 kg, label kept).
   - A matched library ladder lacks the imported level → pick one of its rungs (asked once per exercise).
   - Unreadable line (shown in red with the original text) → **Edit line** (re-read) or **Skip line**.
4. Tap an exercise → sheet to rename it, change its mode (one tap; applies to every line of that name; locked for a library match, which keeps its mode), or leave it out.
5. **Save as new program** → creates any new exercises, the program and its days in one transaction; the previously active program is kept, just inactive; existing exercises are never changed. Lands on **Today** with the first day suggested.

**Logging an imported plan:** each exercise's rest bar uses its own rest time (`-` = no rest bar); ranges show "8–10"; per side / per hand / added / notes show in the target line.
