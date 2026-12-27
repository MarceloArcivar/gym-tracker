# Requirements — Personal Gym Tracker (clean rebuild)

Prioritized MoSCoW. This is a **fresh build** from these docs; "status" markers describe the *target*, not old code. Build order and checkpoints live in `BUILD-SPEC.md`; the exact engine rules live in `progression-engine.md`.

Legend: 🎯 build this · ⛔ explicitly out of scope this build

---

## Must have

### Exercise library, 3 modes 🎯
Add/edit/delete exercises with a mode (weighted / bodyweight-progression / skill-hold), a primary muscle, and mode-appropriate settings (weight increment, or an ordered rung ladder).
**Acceptance:** create one exercise per mode; edit any field without corrupting past sessions that reference it; **deletion blocked** if the exercise is used in a workout or has logged sets.

### Program → Workout → Session structure 🎯
A Program holds named Workouts (days) built from library exercises with targets. Starting a Workout spins up a dated Session that **snapshots** the targets.
**Acceptance:** build a program with multiple named days, any mix of modes; starting a day creates a session whose snapshot doesn't change if the template is edited later.

### Live, offline logging session 🎯
One exercise at a time, big tap targets, log each set in its mode's shape (weight+reps / rung+reps / rung+duration+quality), mark done, auto-advance.
**Acceptance:** log a full session across all three modes offline; every write lands in IndexedDB immediately so closing mid-workout loses nothing.

### Pre-fill / "never a blank set" 🎯
Every set pre-fills from the most recent time that exact exercise was logged **anywhere** (not just this workout), including rung + number. No history → fall back to the workout's target.

### Progression engine (nudges) 🎯 — **top priority**
Rule-based, computed lazily from the set log, per `progression-engine.md`. Four states (Ready to progress / Holding / Plateau / Regression), counted **per workout day**, with the **skipped-set** rule (ignored, doesn't reset) and **swapped-in** rule (counts for the new exercise on that day). Each nudge explains itself.
**Acceptance:** matches `progression-engine.md` §7 test scenarios exactly, using only the sets table (no schema change, no stored state); recomputes correctly after a past set is edited; a laddered "ready to progress" reads as a rung level-up.

### Level-up UX 🎯
"Ready to progress" fires a **loud, one-time celebratory** moment over the session screen, naming the justification and the suggested next weight/rung. Plateau/Regression are **quiet**, shown only on the exercise/history view, never mid-workout. See `progression-engine.md` §6.

### Editable past sets 🎯
From Exercise History (or a session-detail view), edit any field of any past set; the change is visible immediately **and feeds the progression engine**.

### Offline-first, phone-resident storage 🎯
IndexedDB via Dexie; every record has a UUID and `modifiedAt`. No server, no account, no sync.
**Acceptance:** works with no network; closing/reopening preserves everything. Fresh-offline-load handled in Phase 5 (service worker).

---

## Should have

### Body measurement logging 🎯
Bodyweight + 5 measurements (arms/chest/waist/belly/legs), one entry per calendar date, trend sparkline, editable history.

### Weekly streak / consistency widget 🎯
Home screen shows sessions done this week vs. the program's weekly goal. A session counts (here and as "Last workout") once it has **≥ 3 logged sets**, or all its sets if it planned fewer. Progression and history still use every logged set.

### Mid-session exercise substitution 🎯
Swap an exercise for another from the library, this-session-only; already-logged sets keep their original exercise; the template is untouched. Swapped-in sets count toward the new exercise's progression per `progression-engine.md` §5.

### Program revision + version history ⛔ (deferred)
Schema carries `version`/`previousVersionId`; the "Revise" UI stays a disabled "coming later" stub. Not built this phase.

### Analytics beyond the weekly streak ⛔ (deferred)
Overload trends, weekly volume, estimated 1RM, etc. — not this build.

---

## Could have (build — carried over as accepted scope)

- **Onboarding wizard + 3 sample programs** 🎯 — first-run flow: "build your own" or "load a sample," fully editable after.
- **Passive rest timer** 🎯 — ~90s countdown pill after a weighted set, dismissible, ephemeral.
- **Skill-hold stopwatch** 🎯 — live circular dial writing straight to the set's `duration`.
- **Exercise merge** 🎯 — merge one exercise's history into another, removing the source.
- **Ladder presets library** 🎯 — named, reusable rung ladders.

- **Import a plan from text** 🎯 (added 2026-12-27) — paste a plan in the Notes format (see `user-flows.md` Flow 6), review every line, save as a new active program. Rule-based, offline. Acceptance: pasting the owner's real 4-day plan reads 31 lines with no question and 3 needing a decision (combo split, two "Light" weights); after answering them and saving, Today shows "Muscle-up + Pull"; Weighted pull-up shows "4 × 5 @ +10 kg" with a 2:30 rest; an exercise already in the library (e.g. Back squat) is reused and keeps its history; no existing program, session or set is changed. Out of scope for now: updating a program in place, weekday scheduling, guessing full rung ladders, supersets. Later: "Copy my plan as text" (export in the same format) and a "Convert with AI" prompt helper (copied to the clipboard, the app stays offline).

## Won't have (this version — binding scope boundaries)

- CSV export — **deferred to a later phase** (set-record shape stays export-friendly so it's an add, not a rebuild).
- No social/sharing/multi-user. No demo-video library. No AI form-check or wearable sync.
- No auto-generated programming (the engine nudges; it never writes the program).
- No general goals system. No nutrition tracking.
- No server/backend/server-side DB — the phone is the only source of truth.
- No sync conflict-resolution (UUIDs/`modifiedAt` keep it *possible* later; not built now).

---

## Non-functional requirements

1. **Survives being closed mid-workout.** Every set write commits to IndexedDB immediately; only the rest timer and stopwatch are ephemeral by design. 🎯
2. **Works offline.** IndexedDB needs no network. Fresh-offline-load (service worker + hosted URL) is **Phase 5** — included but isolated and droppable. 🎯
3. **Logging friction target (adopted):** logging one weighted set takes **no more than two taps** from the logging screen. Treat as a real acceptance criterion for the session screen; verify it during Phase 2.
4. **Loud dependencies:** every cross-module dependency is an explicit `import`; the app loads with **no console errors**.
