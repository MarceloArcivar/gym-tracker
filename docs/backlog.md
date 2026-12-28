# Backlog — Personal Gym Tracker

Everything that is **wanted but not built yet**. If it isn't in this file, check the other docs: they describe only what the code does today.

**Rules for this file**
- An item moves *out* of here only when it is built. The doc that describes the feature is updated in the same commit, and the item is deleted from this file.
- Nothing here gets built without the owner's explicit "yes" (see `CLAUDE.md`). "Needs a decision" items are blocked until the owner decides.
- Each item says what it is, why we want it, and anything already known about how it should work.
- Each "Needs a decision" item also gives a **recommendation and the reason**, so the owner can accept it or choose differently. Once decided, record the date and the choice on the item.
- Permanent "won't build" boundaries (sync, accounts, social, nutrition, …) are **not** listed here; they live in `requirements.md` → *Won't have*.

Status tags: **⚠ Needs a decision** (owner must choose first) · **Ready** (agreed, can be scheduled) · **Idea** (wanted, details not settled).

---

## ⚠ Needs a decision

None open right now.

---

## Bugs

### Editing an old set can reopen an abandoned workout
- **Where:** Exercise History → tap a set → **Save changes** or **Mark skipped** (`exercise-history.js`, via `updateSet` in `db.js`).
- **What goes wrong:** `updateSet` always sets `modifiedAt` to now. A workout counts as open when it still has an unlogged, unskipped set **and** its latest set change is under 12 h old. So editing a set in an old workout that was never closed with "Finish workout" makes Today offer to **Resume** it for 12 hours.
- **Known so far:** found while planning Clear set (2026-12-28), which avoids it by not bumping `modifiedAt`. The same approach would likely fit here, but it needs its own plan and the owner's yes.

---

## Owner stories (added 2026-12-28)

Written by the owner. The acceptance criteria are the owner's; the **Notes from the code** and the **Decisions** were added after checking the code; every decision was proposed as a recommendation and accepted by the owner on 2026-12-28. Build in this order: **4 → 2 → 3 → 1**. Story 1 needs muscle tags (4) and the per-mode measures (2), and links to the history list (3).

### Story 1 — Progress dashboard
*As a lifter, I want a progress screen that sums up my training at a glance after a workout, so that I know in 10 seconds whether I'm getting stronger and what to focus on next.*

Acceptance criteria
- A new **Progress** tab opens to "This week" by default, and I can switch to "Last 4 weeks."
- It shows sessions done against my weekly goal, total sets, and PRs hit in the selected period.
- It lists my exercises in three groups: **Progressing**, **Holding** and **Stalled**. Stalled means the engine's plateau or regression state. Tapping one opens its history.
- It shows sets per muscle group for the period as a simple bar list. Exercises without a muscle group appear as "Untagged," so the numbers never quietly hide work.
- With no sessions yet, it says what will appear after the first workout, never a blank or broken chart.

Notes from the code
- **Today screen counting:** `progress.js` already counts sessions against the weekly goal (weeks run Monday → Sunday; a session counts with ≥ 3 logged sets). Reuse it so Today and Progress never disagree.
- **Engine works per day:** the engine gives a state **per exercise per workout day**, so one exercise can be Ready on Pull A and Plateau on Pull B.
- **PR logic exists:** `compareSets` / `bestSet` in `util.js`, also used by the session summary.
- **Muscle list:** Chest, Back, Shoulders, Arms, Legs, Core, Full body (`MUSCLES` in `util.js`).

Decisions (owner, 2026-12-28)
- **A fifth tab?** The 2026-12-21 decision ("no 5th tab") was about where Settings goes, not a ban. **Decided:** add Progress as the fifth tab, as written. Five tabs still fit a phone screen, and progress deserves one-tap access.
- **Exercise with different states on different days.** **Decided:** show it once. It goes in **Stalled** if any day is stalled, so problems are never hidden. Otherwise it goes in **Progressing** if any day is Ready, or it hit a PR or level-up in the period. Otherwise it goes in **Holding**. Its history already shows each day separately.
- **What "Progressing" means.** **Decided:** Ready on any day, **or** a PR / level-up in the selected period. Ready alone would leave the group nearly empty right after you level up.

### Story 2 — Calisthenics counts as progress
*As a calisthenics lifter, I want my summary and progress to measure reps, hold time and level-ups, not just kilos, so that a hard skill day doesn't look like nothing happened.*

Acceptance criteria
- The workout summary shows weighted volume (kg), bodyweight reps and total hold time as separate figures. Each appears only if that workout had any.
- Moving up a ladder level (e.g. Medium band → Light band) counts as a PR and is labelled as a level-up.
- Added weight ("+10 kg") is shown as "+10 kg" in history and the summary, and is never mixed up with a full barbell weight.
- "Better than last time" uses the right measure for each mode: kg × reps, reps at the same level, or seconds at the same level.

Notes from the code
- **Summary today:** the summary (`session.js`) shows sets, sets on target, **kg volume only** (with "vs last time"), PRs, and exercises that improved. No reps or hold-time totals.
- **Level-ups already rank as PRs:** `compareSets` ranks a harder rung above any reps or seconds, so a higher rung already counts as a PR. Only the "level-up" label is missing.
- **"+10 kg" is only partly done:** program targets and the session show it (`targetText` in `util.js`), but Exercise History and the summary show plain "10 kg". The "added" flag lives on the **plan entry** (`loadNote`), not on the set, so history has to read it from the session's `targetsSnapshot`.

Decisions (owner, 2026-12-28)
- **"Same level" when you changed level mid-workout.** **Decided:** compare like the engine does. A session counts as better if it reached a higher level, or the same level with more reps or seconds. That way the summary and the nudges never disagree.

### Story 3 — Workout history
*As a lifter, I want a list of all my past workouts, so that I can see what I did on any day and fix mistakes afterwards.*

Acceptance criteria
- A "Past workouts" list (reachable from Today and from Progress) shows one row per session, newest first. Each row has the date, day name, sets logged and a highlight such as "2 PRs."
- Tapping a row opens that session: every exercise with its sets, including skipped and unfinished ones.
- I can edit or delete a set from there, and progression recalculates the same way it does when editing from an exercise's history.
- Sessions that closed automatically or have under 3 logged sets are visibly marked, so I understand why they don't count toward my week.

Notes from the code
- **Editing a set exists:** in Exercise History, reuse that sheet.
- **"Closed automatically" isn't stored:** it's worked out on reading. A session is auto-closed when it still has unlogged sets **and** 12 h have passed since its last write (`isSessionOpen` in `db.js`). The list can label it without writing anything.
- **Clearing a set exists:** Exercise History's **Clear set** keeps the row (values blanked, marked skipped), so the rest of the session never shifts. Reuse it.
- **Sessions with nothing logged:** a session can exist with zero logged sets (started, then left).

Decisions (owner, 2026-12-28)
- **Show sessions with zero logged sets?** **Decided:** yes, but marked "Nothing logged", with a way to delete the whole session (with confirmation). Hiding them would make the list disagree with the database. Deleting an empty session loses nothing.
- **"Delete a set" in this screen.** **Decided:** use the same **Clear set** behaviour as Exercise History, so the rest of the session never shifts.

### Story 4 — Muscle groups for imported exercises
*As a lifter importing my plan, I want each exercise tagged with its muscle group automatically, with a chance to correct it, so that my progress screen can show where my training volume goes.*

Acceptance criteria
- On the import review screen, each new exercise shows a suggested muscle group based on its name (e.g. "Weighted pull-up" → Back, "Back squat" → Legs). Exercises it can't place show "Pick muscle."
- I can change the suggestion in one tap, choosing from the app's existing muscle list.
- Exercises already imported without a muscle group get a one-time prompt to tag them. Their logged history is untouched.
- Untagged exercises still save; they just show as "Untagged" in Story 1.

Notes from the code
- **Imports have no muscle today:** `createProgramFromPlan` in `db.js` saves new exercises with `muscles: []`. Exercises made by hand or from samples have one.
- **Rule-based suggestion:** it can be a word list in `plan-import.js` (pull/row → Back, squat/lunge → Legs, …), offline with no AI, which matches how the importer already works.
- **No data-model change:** `muscles` is already an array on every exercise, so there's no schema change and no Dexie bump.
- **Watch out:** opening an untagged exercise in **Edit exercise** pre-selects the first muscle (Chest), so saving it for any other reason silently tags it Chest. Fix as part of this story (e.g. a "Pick muscle" empty option).

Decisions (owner, 2026-12-28)
- **Where the one-time prompt lives.** **Decided:** a card on Today ("3 exercises have no muscle group — tag them") that opens a quick tagging sheet and disappears once none are left. Also add a line in Settings → Check my library so it can be found later. "One-time" then simply means it stops once everything is tagged, with nothing extra to remember.
- **Tagging the 2nd muscle of a compound lift.** **Decided:** one primary muscle only, as the rest of the app does today (`open-questions.md` #17).

---

## Ready

### Engine test page (recommended before Story 2)
- **What:** a dev check page, like `plan-import-test.html`, that runs every scenario in `progression-engine.md` §7 against the real engine in the browser and shows pass/fail per scenario with one click.
- **Why:** nothing in the app can be tested automatically today. QA only reads code, and the owner tests by hand with fake data. Stories 2 and 1 both lean on the engine, so a wrong change there would be hard to spot. Agreed in the clear-set retro (2026-12-28).
- **Known so far:** `progression.js` reads Dexie directly (`getProgressionState` loads the exercise, workout, sessions and sets itself), so the page needs either a separate test database it fills and wipes, or the judging logic split into a pure function the page can feed. The architect should recommend one. Dev page only: not added to `SHELL_FILES`, like `plan-import-test.html`.

### Switch back to an older program
- Creating or importing a program makes it active and leaves the old one **inactive**, but there is **no screen to make an old program active again**. Its data is kept; it just can't be reached.
- Wanted: a list of the other programs on the Program tab, each with a "Make active" action (`setActiveProgram()` already exists in `db.js`).

### Restore from a backup file
- Settings → Check my library can download a full JSON backup (`{ app: 'gym-tracker', schema: 1, savedAt, data: { <table>: [...] } }`), but there is **no way to load it back**. Today the file is only a safety net.
- Known requirements: show what the file contains and what will be replaced, require an explicit typed confirmation (it overwrites everything on the device), and check `app` / `schema` before loading.

### Copy my plan as text
- Export the active program in the same text format the importer reads (`user-flows.md` Flow 6), copied to the clipboard. This makes import ↔ export a round trip.

### "Convert with AI" prompt helper
- A button that copies a ready-made prompt to the clipboard, so the owner can ask any AI chat to rewrite a messy plan into the import format. The app itself stays offline: no network calls and no API keys.

---

## Idea

### Show "Skipped" on the edit-past-set page
- In Exercise History, the edit page for a skipped set gives no sign that it's skipped, except the "Mark not skipped" button. Idea: subtitle "<date> · Skipped". Suggested by the ux-designer during clear-set (2026-12-28) and kept out of that fix because it changes every skipped set.

### Exercise merge (low priority — decided 2026-12-28)
- **What it is:** cleaning up **duplicates** in the library. Two entries for the same movement (e.g. "Body row" and "Bodyweight row") get joined into one, with all the history; the spare is removed. It was accepted scope (decisions log 2026-07-08) but **never built**. It is **not** a superset (see *Supersets*).
- **Why low priority:** duplicates are rare now, since import matches names regardless of capitals and punctuation. It waits behind supersets and program switching.
- **Known requirements:** move every Set and every WorkoutItem reference from the source to the target, then delete the source. Show what will move and get confirmation first (hard rule: warn before deleting data). **Block** the merge when the two exercises have different modes, because past sets would be unreadable. This is the same reason the mode is locked once sets are logged.

### Supersets
- Two (or more) different exercises done back to back, with rest only after the group. Example: a 10 s hollow body hold, straight into 10 body rows, then rest.
- **Today:** the session screen works through one exercise at a time, and the importer can't read supersets.
- Not yet settled: how a superset is written in a program and in the import text; how the session screen moves between its exercises and when the rest timer starts; whether progression stays per exercise (likely, since each exercise keeps its own sets).
- Probably needs a new optional WorkoutItem field to group entries. Say so before building, because it touches the data model.

### Plan import: further cases
Left out when import was built (2026-12-27):
- updating an existing program in place (today, import always creates a new program)
- weekday scheduling (the weekday in a day line is dropped)
- guessing full rung ladders (an imported ladder gets one rung)
- supersets (see *Supersets* above)

### Program revision + version history
- Edit a program as a new version and keep the old one. The schema already has `Program.version` and `previousVersionId`. The Program tab shows a disabled "Revise program — Coming later" card.

### Level-up history on the exercise
- `user-flows.md` Flow 3 promised "current rung + level-up history … as a small ladder indicator". Exercise History currently shows the ladder only as text ("Tuck → Straddle → Full") and the current state per day.
- Note: level-ups are not stored anywhere. A history would have to be rebuilt from past sets or targets, or the data model would need a change. Say so before building.

### Analytics beyond Story 1
- Overload trends, estimated 1RM charts, etc. Deferred since the original plan. Story 1 (Progress dashboard) covers the first part.

### Remember the sound on/off choice
- The sound toggle resets to "on" on every visit. It could be saved on the device.

---

## Housekeeping

### Finish moving inline styles to `style.css`
- Two `style="…"` attributes remain in `session.js` (the gradual migration agreed on 2026-12-21).

### Fix a wrong code comment in `db.js`
- The comment above `eraseAllData()` says the erase button is in `body.js`; it is in `settings.js`. One-line fix.
