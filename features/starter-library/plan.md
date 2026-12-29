# Plan — starter-library

> Updated after Gate 1 (2026-12-29): the owner accepted every recommendation. Added Machine Shoulder Press and Hip Adduction (76 exercises). Renamed two levels. The confirm now lists the names it will add. The ux-review required changes are in Step 3, and two more backlog Ideas are in the final step.

Data model change: no — no Dexie version bump, no migration, no new field. The app only **adds** new Exercise records of the shape that exists today (`name`, `mode`, `muscles: [one muscle]`, and `increment` for weighted or `rungs` for ladders/holds). That happens automatically only on a phone with 0 exercises **and** 0 programs, or when the owner taps the new Exercises-tab action (which adds only names that are missing). No existing exercise, program, day, workout or set is ever changed or removed. The `seed.js` tidy (Step 1) changes only what a sample creates the **next** time it is loaded; programs already loaded on any phone are untouched.
App code files touched: 4 — `starter-exercises.js` (new), `router.js`, `exercises.js`, `seed.js`
Other files touched: `sw.js` (add the new file to `SHELL_FILES`, `CACHE_NAME` → `gym-tracker-v11`), `docs/architecture.md`, `docs/data-model.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `CLAUDE.md` (decision log), `docs/backlog.md`
Mid-build check: after Step 2 — the "no duplicates when loading a sample" and "every sample target level exists on its ladder" checks (criterion 4) are the riskiest part and depend on Step 1 and Step 2 together. Catching a naming slip before the Exercises-tab button is built is cheaper than after. Engine untouched, no migration.
Screen changes: yes — the Exercises tab gets an "Add common exercises" action, and a new phone's library is no longer empty.

## What and why (plain language, 3–6 lines)
Today a new phone starts with an empty exercise library, so a friend has to type every exercise before building a plan. We add a fixed list of 76 common exercises (52 gym lifts, 24 calisthenics with ready-made levels), each with a muscle group. The first time the app opens on an empty phone, the list is added before the welcome buttons can be used. Phones that already have exercises (the owner's) get an "Add common exercises" action in the Exercises tab. It shows which names it will add, adds only the missing ones, and never touches anything that's already there. To stop the samples from creating near-duplicates next to the starter list, the four samples are tidied first so each movement has one spelling and one ladder.

## Files to change
- `seed.js` — rename the sample exercises that spell one movement in more than one way, and align their ladders, so that every sample exercise that is also in the starter list has **exactly** the starter's name, mode and rungs (the full list is under *Sample tidy* below). Logic (`loadSampleProgram`, exact name + mode reuse) is unchanged.
- `starter-exercises.js` (new) — the starter list as data, plus the loaders: one for the automatic first-open case and one for the Exercises-tab action, plus a helper that lists the missing entries. Imports `db` and `createExercise` from `db.js`, `MODES` from `util.js`, `normalizeName` from `plan-import.js` (pure file, already used for the same match by the import review).
- `router.js` — in `start()`, on the welcome path (0 programs), await the first-open loader **before** `renderOnboardingScreen` is called.
- `exercises.js` — the "Add common exercises" action in the library list view: list missing → confirm (with the names) → add → re-render → result.
- `sw.js` — `'./starter-exercises.js'` in `SHELL_FILES`; `CACHE_NAME` `'gym-tracker-v10'` → `'gym-tracker-v11'`.

### Why the automatic load lives in `router.js`, not `onboarding.js`
- `start()` in `router.js` runs **once per page load**, and it already makes the "which first screen" decision with `db.programs.count()`. `renderOnboardingScreen` re-runs on every onboarding step change (Back from the sample picker, Back from import), so the check would repeat there.
- The router can `await` the loader before the welcome screen is drawn. `renderOnboardingScreen` isn't awaited and draws the buttons straight away, so a quick "Build my own" tap could reach the picker before the exercises exist.
- `onboarding.js` stays a pure screen module; no new import there.

### Starter list — approved at Gate 1 (with two rows added)
`*` = also in a sample: the name, mode and ladder must be exactly as written here (Step 1 makes `seed.js` match). Weighted rows give the weight step (one of `WEIGHT_INCREMENTS` 1 / 1.25 / 2 / 2.5 / 5 kg). Ladders/holds give the levels easiest → hardest. `STARTER_EXERCISES` keeps the order of these two tables. That's also the order of the names in the confirm.

**Gym, weighted (52)**

| Name | Mode | Muscle | Step |
|---|---|---|---|
| Bench Press * | Weighted | Chest | 2.5 |
| Incline Bench Press | Weighted | Chest | 2.5 |
| Dumbbell Bench Press | Weighted | Chest | 2 |
| Incline Dumbbell Press * | Weighted | Chest | 2 |
| Machine Chest Press * | Weighted | Chest | 2.5 |
| Cable Fly * | Weighted | Chest | 1.25 |
| Pec Deck | Weighted | Chest | 2.5 |
| Weighted Dip * | Weighted | Chest | 2.5 |
| Barbell Row * | Weighted | Back | 2.5 |
| Dumbbell Row | Weighted | Back | 2 |
| T-Bar Row | Weighted | Back | 2.5 |
| Seated Cable Row * | Weighted | Back | 2.5 |
| Lat Pulldown * | Weighted | Back | 2.5 |
| Straight-Arm Pulldown | Weighted | Back | 1.25 |
| Weighted Pull-up * | Weighted | Back | 2.5 |
| Face Pull * | Weighted | Back | 1.25 |
| Overhead Press * | Weighted | Shoulders | 2.5 |
| Dumbbell Shoulder Press | Weighted | Shoulders | 2 |
| Machine Shoulder Press | Weighted | Shoulders | 2.5 |
| Arnold Press * | Weighted | Shoulders | 2 |
| Lateral Raise * | Weighted | Shoulders | 1 |
| Rear Delt Fly * | Weighted | Shoulders | 1 |
| Upright Row | Weighted | Shoulders | 1.25 |
| Shrug * | Weighted | Shoulders | 2.5 |
| Barbell Curl * | Weighted | Arms | 1.25 |
| Dumbbell Curl | Weighted | Arms | 1 |
| Hammer Curl * | Weighted | Arms | 1 |
| Incline Dumbbell Curl * | Weighted | Arms | 1 |
| Preacher Curl | Weighted | Arms | 1.25 |
| Cable Curl | Weighted | Arms | 1.25 |
| Triceps Pushdown * | Weighted | Arms | 1.25 |
| Overhead Triceps Extension * | Weighted | Arms | 1.25 |
| Skull Crusher | Weighted | Arms | 1.25 |
| Close-Grip Bench Press | Weighted | Arms | 2.5 |
| Back Squat * | Weighted | Legs | 2.5 |
| Front Squat | Weighted | Legs | 2.5 |
| Goblet Squat | Weighted | Legs | 2 |
| Hack Squat | Weighted | Legs | 5 |
| Leg Press * | Weighted | Legs | 5 |
| Deadlift | Weighted | Legs | 2.5 |
| Romanian Deadlift * | Weighted | Legs | 2.5 |
| Hip Thrust | Weighted | Legs | 2.5 |
| Bulgarian Split Squat * | Weighted | Legs | 2.5 |
| Walking Lunge | Weighted | Legs | 2 |
| Leg Extension * | Weighted | Legs | 2.5 |
| Leg Curl * | Weighted | Legs | 2.5 |
| Hip Abduction | Weighted | Legs | 2.5 |
| Hip Adduction | Weighted | Legs | 2.5 |
| Calf Raise * | Weighted | Legs | 2.5 |
| Seated Calf Raise | Weighted | Legs | 2.5 |
| Cable Crunch | Weighted | Core | 2.5 |
| Kettlebell Swing | Weighted | Full body | 2 |

Notes: Deadlift → Legs follows the import word list (deadlift/RDL → Legs) and Shrug → Shoulders follows the sample and the word list. Kettlebell Swing uses 2 kg because kettlebells usually jump 4 kg and 4 isn't a weight step; the owner can edit it.

**Calisthenics (24)**

| Name | Mode | Muscle | Levels |
|---|---|---|---|
| Push-up * | Bodyweight ladder | Chest | Incline → Knee → Standard → Diamond → Archer → Pseudo-planche |
| Dip | Bodyweight ladder | Chest | Bench dip → Band-assisted → Bodyweight → Ring dip |
| Pull-up * | Bodyweight ladder | Back | Negatives → Band-assisted → Bodyweight |
| Chin-up | Bodyweight ladder | Back | Negatives → Band-assisted → Bodyweight |
| Inverted Row | Bodyweight ladder | Back | High bar → Low bar → Feet elevated → Archer |
| Muscle-up * | Bodyweight ladder | Back | Jumping → Band-assisted → Kipping → Strict |
| Handstand Push-up | Bodyweight ladder | Shoulders | Pike push-up → Elevated pike → Wall negative → Wall → Freestanding |
| Pistol Squat | Bodyweight ladder | Legs | Bodyweight squat → Box pistol → Assisted pistol → Pistol |
| Nordic Curl | Bodyweight ladder | Legs | Partial negatives → Full negatives → Full |
| Hanging Leg Raise * | Bodyweight ladder | Core | Knee raise → Bent-leg raise → Straight-leg raise → Toes-to-bar |
| Ab Wheel Rollout | Bodyweight ladder | Core | Knees, partial → Knees, full → Standing |
| Dragon Flag | Bodyweight ladder | Core | Negatives → Tuck → Full |
| Plank * | Skill-hold | Core | Knees → Full → Long-lever |
| Side Plank | Skill-hold | Core | Knees → Full → Leg raised |
| Hollow Hold * | Skill-hold | Core | Tuck → One-leg → Full |
| L-sit Hold * | Skill-hold | Core | Tuck → One-leg → Full |
| Arch Hold | Skill-hold | Back | Arms by sides → Arms overhead |
| Dead Hang | Skill-hold | Back | Two-arm → Active hang → One-arm |
| Front Lever | Skill-hold | Back | Tuck → Advanced tuck → One-leg → Straddle → Full |
| Back Lever | Skill-hold | Back | Tuck → Advanced tuck → Straddle → Full |
| Handstand Hold * | Skill-hold | Shoulders | Wall-assisted → Freestanding attempt → Freestanding |
| Planche | Skill-hold | Shoulders | Lean → Tuck → Advanced tuck → Straddle → Full |
| Support Hold | Skill-hold | Arms | Parallel bars → Rings → Rings turned out |
| Wall Sit | Skill-hold | Legs | Two-leg → Single-leg |

Checked: no two names in the list are equal once capitals and punctuation are ignored (`normalizeName`), and none equals a sample-only name. The two new rows are new to the samples too: no sample has a Machine Shoulder Press or Hip Adduction, so `seed.js` gets nothing extra. Where two movements are close (Dip / Weighted Dip, Pull-up / Weighted Pull-up, Calf Raise / Seated Calf Raise, Hip Abduction / Hip Adduction, Dumbbell / Machine Shoulder Press), they really are different exercises in the gym. Push-up keeps the sample's ladder (the `PUSH_UP_RUNGS` constant). Pull-up keeps the sample's ladder, which ends at Bodyweight; Weighted Pull-up covers the step after that.

**Level renames (Gate 1):** Handstand Push-up "Pike" → "Pike push-up"; Dead Hang "Active" → "Active hang". Neither exercise is in any sample (checked against all four in `seed.js`), so `seed.js` doesn't change for these.

### Sample tidy (`seed.js`) — every sample exercise checked (approved at Gate 1)

**Renames (one spelling per movement):**

| Sample(s) | Today | Becomes | Ladder / target change |
|---|---|---|---|
| 3-Day Full Body, 4-Day PPL + Skill, 5-Day Body-part | `Squat` | `Back Squat` | none (weighted). Matches the advanced sample, and is clearer next to Front / Goblet / Hack Squat |
| 4-Day Pull/Push/Legs/Upper | `Incline DB Press` | `Incline Dumbbell Press` | none (weighted) |
| 4-Day Pull/Push/Legs/Upper | `DB Lateral Raise` | `Lateral Raise` | none (weighted) |
| 3-Day Full Body, 4-Day PPL + Skill | `Hanging Knee Raise` (Knee raise → Leg raise → Toes-to-bar) | `Hanging Leg Raise` | ladder becomes Knee raise → Bent-leg raise → Straight-leg raise → Toes-to-bar. Their target `Knee raise` still exists |
| 4-Day PPL + Skill | `Muscle-up progression` | `Muscle-up` | none (same 4 levels, target `Jumping`) |
| 4-Day PPL + Skill | `Handstand hold` | `Handstand Hold` | capitals only (same ladder, target `Wall-assisted`) |
| 4-Day Pull/Push/Legs/Upper | `Wall Handstand Hold` (ladder `Hold`) | `Handstand Hold` | ladder becomes Wall-assisted → Freestanding attempt → Freestanding; target `Hold` → `Wall-assisted` (still 4 × 40 s) |
| 4-Day PPL + Skill | `L-sit hold` | `L-sit Hold` | capitals only (same ladder, target `Tuck`) |
| 4-Day Pull/Push/Legs/Upper | `L-Sit Hold` (ladder `Hold`) | `L-sit Hold` | ladder becomes Tuck → One-leg → Full; target `Hold` → **`Full`** (Gate 1) |
| 4-Day Pull/Push/Legs/Upper | `Hollow Hold` (ladder `Hold`) | `Hollow Hold` (name kept) | ladder becomes Tuck → One-leg → Full; target `Hold` → **`Full`** (Gate 1) |

Why the L-sit change is required, not optional: `L-sit hold` and `L-Sit Hold` are the same name to `normalizeName` but different to `loadSampleProgram` (exact match). On a starter phone, loading the advanced sample would create a second "L-Sit Hold" next to the starter's, which breaks criterion 4.

**Unchanged and reused from the starter list** (same name, mode, ladder): Bench Press, Barbell Row, Romanian Deadlift, Overhead Press, Lat Pulldown, Leg Press, Push-up, Pull-up, Plank, Weighted Pull-up, Face Pull, Barbell Curl, Triceps Pushdown, Leg Curl, Calf Raise, Machine Chest Press, Cable Fly, Seated Cable Row, Arnold Press, Rear Delt Fly, Shrug, Hammer Curl, Overhead Triceps Extension, Incline Dumbbell Curl, Weighted Dip, Bulgarian Split Squat, Leg Extension.

**Sample-only, left exactly as they are** (the advanced sample still creates them; none clashes with a starter name): Chest-to-Bar Explosive Pull-up, Band-Assisted Muscle-Up, Slow Negative Muscle-Up, Straight-Bar Dip, Shoulder Taps, Freestanding Handstand Attempt, Tuck/Straddle Planche Lean, Wide-Grip Pull-up, Plank with Shoulder Taps (9).

**Target-level check after the tidy:** every ladder/hold target in every sample exists on the starter ladder it will reuse. Push-up `Standard`; Plank `Full`; Pull-up `Band-assisted`; Hanging Leg Raise `Knee raise` and `Straight-leg raise`; Muscle-up `Jumping`; Handstand Hold `Wall-assisted`; L-sit Hold `Tuck` and `Full`; Hollow Hold `Full`.

**Expected library size after loading each sample on a starter phone:** 3-Day Full Body, PPL + Skill and Body-part all reuse only starter exercises, giving **76**. The advanced sample reuses 18 and creates the 9 sample-only ones, giving **85**.

## Steps

### Step 1 — Tidy the samples
- Files: `seed.js`
- What to do: apply the *Sample tidy* table exactly: the exercise names in each sample's `exercises` list **and** the matching `exercise:` names in its `workouts` items, the ladders, and the advanced sample's three `targetRung: 'Hold'` changes for Handstand Hold, L-sit Hold and Hollow Hold. The `Plank with Shoulder Taps` 'Hold' target stays. Nothing else in the file changes. Leave the file header comment and `loadSampleProgram` as they are.
- How the owner tests it (local copy, http://localhost:8000; there's no starter list yet):
  1. Make the local copy empty (see *Test data needed*), reload twice. The welcome screen shows.
  2. Start with a sample → **4-Day Pull / Push / Legs / Upper**. On the review screen: Push + Handstand shows "Handstand Hold" (target Wall-assisted, 40 s) and "Incline Dumbbell Press"; Legs shows "Back Squat"; Upper #2 shows "L-sit Hold" (Full) and "Lateral Raise"; Push + Handstand shows "Hollow Hold" (Full); Pull + Muscle-up shows "Hanging Leg Raise" (Straight-leg raise).
  3. Looks good → Exercises tab: the header says **27 exercises**. Open Hollow Hold: its ladder reads Tuck → One-leg → Full.
  4. Make the copy empty again, load **3-Day Full Body**: the review shows "Back Squat" and "Hanging Leg Raise" (Knee raise). Exercises tab: 11 exercises.

### Step 2 — Starter list and automatic first-open load
- Files: `starter-exercises.js` (new), `router.js`, plus `sw.js`
- What to do:
  - `starter-exercises.js`: a top comment in the style of `seed.js` saying what the file is and that starred names must stay identical to `seed.js` (name, mode, rungs; "keep the two in step", the pattern already used for `compareSessions`). Then:
    - `STARTER_EXERCISES`: the 76 rows above, in table order, as `{ name, mode, muscle, increment }` / `{ name, mode, muscle, rungs }`, using `MODES` from `util.js`.
    - A pure helper that, given the library's exercises, returns the starter entries (in `STARTER_EXERCISES` order) whose `normalizeName(name)` matches no library name. Name only, mode ignored, same as import.
    - `listMissingStarterExercises()`: reads `db.exercises` and returns the missing starter entries (or their names) in list order. The count is its length. This replaces a count-only helper, so the confirm can list the names (Gate 1, ux-review Question 1).
    - `addMissingStarterExercises()`: inside **one** `db.transaction('rw', db.exercises, …)`, reads the library again, works out what's missing (same pure helper), creates each with `createExercise` (`muscles: [muscle]`, plus `increment` or a **copy** of `rungs`), and returns the number added. Re-reading inside the transaction means two calls at once (two taps, two browser tabs) can't create the same name twice, because IndexedDB runs write transactions on the same table one after another.
    - `addStarterLibraryIfNewPhone()`: inside one `db.transaction('rw', db.exercises, db.programs, …)`, only when **both** counts are 0, adds the whole list the same way. Returns the number added (0 otherwise).
    - It never calls `updateExercise` or deletes anything.
  - `router.js` → `start()`: in the `if (programCount === 0)` branch, before `document.getElementById('screen-onboarding').hidden = false` and `renderOnboardingScreen(…)`, `await addStarterLibraryIfNewPhone()` inside try/catch. On failure: `console.error` and carry on to the welcome screen (Gate 1, Q7). No notice, no other change to `start()`. `start()` runs once per page load and isn't a render, so a re-render can't run it twice.
  - `sw.js`: add `'./starter-exercises.js'` to `SHELL_FILES` (next to `'./seed.js'`); `CACHE_NAME` → `'gym-tracker-v11'`.
  - Docs in the same commit: `architecture.md` (file layout: new line under "data helpers without a screen"; `router.js` line mentions the first-open starter list; `CACHE_NAME` now `gym-tracker-v11` under *Rules every change must follow*), `data-model.md` (Exercise section, a new bullet next to **Name matching**: what the starter list is (76), when it is added, that it only adds records and matches by `normalizeName`), `requirements.md` → *Onboarding + 4 sample programs* (a new phone starts with the 76-exercise starter list; samples reuse it), `user-flows.md` → Flow 5 (the list is added before the welcome screen; also fix step 1, which still says two choices while 1a lists three) and Flow 7 item 5 (after Erase all, the welcome screen's phone has the starter list again).
- How the owner tests it:
  1. Make the local copy empty, reload **twice** (the new file arrives on the second load). The welcome screen shows as before.
  2. **Build my own** → the create-program form opens. Create "Test", 3 a week → Add a day → open it → **Add exercise**: the picker lists the starter exercises; type "squat": Back Squat, Bulgarian Split Squat, Front Squat, Goblet Squat, Hack Squat, Pistol Squat show.
  3. Exercises tab: the header says **76 exercises**. Filter **Ladder**: 12. **Skill-hold**: 12. **Weighted**: 52. Open Front Lever: Tuck → Advanced tuck → One-leg → Straddle → Full. Open Handstand Push-up: its first level reads "Pike push-up". A weighted row reads e.g. "Weighted · Chest".
  4. Reload the page twice more: still 76 (no second copy, because there is now a program).
  5. Offline: stop the local server (Ctrl+C in its terminal window) and reload. The app still opens. Start the server again.

**Mid-build check (owner, after Step 2):** for each of the 4 samples, make the copy empty, reload twice, Start with a sample → that sample → Looks good → Exercises tab:
- 3-Day Full Body, PPL + Skill, Body-part: the header says **76**. Advanced: **85**.
- Search "hold", "raise", "squat", "handstand", "l-sit", "muscle", "lateral", "incline": no movement appears twice under two spellings.
- Open each sample's first day with a ladder or hold and tap Start: the target level's chip is selected (e.g. Full Body A: Push-up on Standard; Push + Handstand: Handstand Hold on Wall-assisted; Upper #2: L-sit Hold on Full). Then use "Leave and resume later" or Finish so nothing odd is left open.

### Step 3 — "Add common exercises" in the Exercises tab
- Files: `exercises.js`
- What to do (the builder also reads `features/starter-library/ux-review.md`; its **Required changes 1–5** and its **Wording** section, including the Question 1 names sentence, are part of this step):
  - In `renderList()`, add the action directly **below** the "New exercise" button (`id="ex-new"`), shown always (also when the search finds nothing and when nothing is missing). Style, id, no icon, no helper line: as in ux-review Required change 1. No new CSS.
  - On tap (ignore taps while a run is in progress, using a module-scoped `let` flag that is reset in a `finally`, per ux-review Required change 4):
    1. `listMissingStarterExercises()`, **inside** the try/catch. If it fails: `console.error` and the "count failed" notice (ux-review Required change 2).
    2. If the list is empty: the "Nothing to add" `noticeSheet`. Stop.
    3. Else `confirmSheet` (not danger) with N = the list's length. Its message starts with the names to be added, in list order, joined with ", ": all of them when N ≤ 10, otherwise the first 8 + " and {N − 8} more". Then the ux-review message text. Title and button labels are from ux-review *Wording*.
    4. On confirm: `addMissingStarterExercises()` in try/catch. On failure: `console.error` and the "add failed" notice (it's one transaction, so it's all or nothing). On success: `renderList()` first (keeps search, filter and scroll position; no `window.scrollTo`, per Required change 5), then the success notice with the number **returned** by the add. If that number is 0, show the "Nothing to add" notice instead (Required change 3).
  - Import from `starter-exercises.js`; `noticeSheet` added to the existing `ui.js` import; `plural` is already imported from `util.js`. No other tab is imported.
  - Docs in the same commit: `requirements.md` → *Exercise library, 3 modes* (the action and its acceptance: the confirm names what will be added, adds only missing names, never changes or removes anything, a second run adds 0), `user-flows.md` → Flow 9 item 5, `design-spec.md` → §6 *Supporting* → "*Exercise library:*" bullet (ux-review's suggested text, plus that the confirm lists the names).
- How the owner tests it:
  1. On a fresh starter phone (76 exercises): Exercises tab → tap the new action: the "Nothing to add" notice. Still 76.
  2. Delete two unused starter exercises: open **Wall Sit** → Edit exercise → Delete exercise → confirm; same for **Arch Hold**. Header: 74.
  3. Open **Chin-up** → Edit exercise → rename it "Chin-up neutral" → Save. Open **Dip** → Edit exercise → add a level "Korean dip" → Save.
  4. Tap the new action: the confirm says **3** will be added and names them: "Chin-up, Arch Hold, Wall Sit". Cancel: still 74, nothing changed. Tap again (the button still works after Cancel) → confirm → a notice says 3 were added, and the list hasn't jumped to the top. Header: 77. "Chin-up", "Wall Sit" and "Arch Hold" are back. "Chin-up neutral" is still there, unchanged. Dip still ends with "Korean dip".
  5. Tap the action again: "Nothing to add", still 77.
  6. Long-list check: delete 11 unused starter exercises (any that aren't in a day), then tap the action. The confirm names 8 and ends "and 3 more". Cancel, or confirm to get them back.
  7. With a sample loaded and one workout logged (see *Test data needed*): tap the action. Today, Past workouts and the logged exercise's history are exactly as before.

### Final step — Docs and backlog
- `CLAUDE.md` → *Decisions made*: one entry for the starter library. Include:
  - 76 exercises (52 weighted, 24 calisthenics), when they're added, the name-only match, and that it only ever adds.
  - The sample tidy: the renames and the advanced sample's new targets (L-sit Hold and Hollow Hold → Full, Handstand Hold → Wall-assisted).
  - The level names "Pike push-up" and "Active hang", and that the confirm lists the names.
  - The router placement, `CACHE_NAME` v11, no schema change, engine untouched, and the Gate 1 answers (all recommendations accepted).
  - Note that the 2026-12-28 entry "Samples vs. import matching stays as is … duplicates can't happen in practice" still holds: the matching rules weren't changed; the sample names were aligned instead, because the starter list made a duplicate possible (L-sit).
- `requirements.md` → *Import a plan from text* acceptance: reword it so the "no question" count assumes a library that doesn't already have those ladders. On a starter phone, matched ladders without the imported "Bodyweight" level ask once per exercise (Gate 1, Q4).
- `user-flows.md` → Flow 7 item 2: a phone that has only the starter list counts as "has data", so restore asks for a phone backup first (Gate 1, Q5).
- `docs/backlog.md` → *Idea*, add four items and update one:
  - **Keep the phone's data on iPhone**: ask the browser for persistent storage (`navigator.storage.persist()`). Safari can clear a website's stored data after 7 days without a visit unless it's been added to the Home Screen. Matters for friends, whose only copy is on the phone.
  - **First-workout "how to use it" hint**: a one-time short explanation the first time a workout is opened (logging a set, levels, what the progression nudge means).
  - **Search also matches level names**: the Exercises search, the day-editor picker and Swap match exercise names only. A search for "pike", "diamond", "archer", "ring dip", "toes-to-bar" or "tuck planche" finds nothing although the level exists inside a ladder, so a friend may create a near-duplicate. From ux-review, optional 1.
  - **New exercise pre-filled from the search text**: when a search finds nothing, "New exercise" starts with the search text as the name. From ux-review, optional 2.
  - In the existing **Restore from the welcome screen** item: note it's friend-relevant (a new phone is where a friend restores), and that a fresh phone now has the starter list, so restore asks for a phone backup first (Gate 1, Q5).
- This feature isn't a backlog item, so there's nothing to remove.

## Test data needed
- **Empty local copy** (localhost only, never on the phone): open http://localhost:8000. If it shows Today, tap the gear → **Erase all my data** → type ERASE → confirm. From the welcome screen, Settings is reached by Build my own → Today tab → gear. Before Step 2 this gives an empty welcome screen. From Step 2 on, the reload after Erase **is** the first-open test, because the starter list is added straight away.
- **Each sample on a fresh starter phone** (Step 1 checks, mid-build check): empty the copy, reload twice, Start with a sample → pick one → Looks good. Repeat for each of the 4 samples.
- **A phone with history** (Step 3, test 7): on a starter phone load **3-Day Full Body**, Start Full Body A, log 3 sets (Log set three times), Finish workout.
- **Edited / deleted starter exercises** (Step 3): as written in Step 3 tests 2, 3 and 6. Exercises in a day can't be deleted, so on a phone with a sample loaded pick ones the sample doesn't use (e.g. Wall Sit, Arch Hold, Side Plank, Dragon Flag, Planche, Back Lever, Support Hold, Dead Hang, Nordic Curl, Hip Adduction, Kettlebell Swing, Cable Crunch).
- Optional, closest to the owner's real phone: download a full backup on the phone, copy the file to the computer, then on localhost Settings → Restore from a backup → that file. Then tap the Exercises-tab action: the confirm now lists the names, so near-duplicates are visible before confirming (Gate 1, Q8). This is only the local copy, so the phone is unaffected.

## Docs the next agents should read
- `CLAUDE.md`, `features/starter-library/story.md`, this plan, `features/starter-library/ux-review.md` (Step 3), `features/starter-library/decisions.md`
- `docs/architecture.md` (file layout, *Rules every change must follow*, *Offline*)
- `docs/data-model.md` → *Exercise (`db.exercises`)*
- `docs/requirements.md` → *Exercise library, 3 modes*, *Onboarding + 4 sample programs*, *Import a plan from text*
- `docs/user-flows.md` → Flow 5, Flow 6, Flow 7, Flow 9
- `docs/design-spec.md` → §6 *Supporting* (Step 3), *Onboarding (Flow 5)*
- Not needed: `docs/progression-engine.md` (engine untouched)

## Risks
- **Starter and samples drifting apart later.** If someone edits a sample's exercise name or ladder without editing the starter (or the reverse), loading that sample creates a near-duplicate, or a target level is missing from the reused ladder. Mitigation: the "keep in step" comment in both files, and the 76 / 85 count check in the test list.
- **Plan import on a starter phone asks more level questions.** Import gives a "BW" exercise the level "Bodyweight". When the name matches a starter ladder without that level (Push-up, Plank, Hollow Hold, L-sit Hold, Hanging Leg Raise, Handstand Hold…), the review now asks once per exercise which level to use. Before, these were created new and nothing was asked. This is today's rule for any library match, not new code (accepted, Gate 1 Q4).
- **Library mode wins on import.** A plan line like "Pull-up | 4x5 | +10 kg" now matches the starter's Pull-up ladder and is logged as a ladder ("logged as Bodyweight ladder, like your library"), so the +10 kg is not kept. Writing "Weighted pull-up" matches the weighted entry. This is existing behaviour, but more likely now. Worth a line in the friend instructions.
- **Restore on a fresh phone** now needs "Back up this phone first", because 76 exercises count as data (accepted, Gate 1 Q5).
- **Owner's phone near-duplicates** from the button (accepted, Gate 1 Q8). The confirm's name list makes them visible before confirming.
- **`createExercise` inside a Dexie transaction**: it only calls `db.exercises.put`, so it's safe inside `db.transaction`. The builder must not add any non-Dexie `await` (e.g. `wait()`, `fetch`) inside the transaction, or Dexie closes it early.
- **Second-load cache**: testers who reload only once won't see the new file. Every test step says "reload twice".

## Questions / blockers
All answered at Gate 1 (2026-12-29): the owner accepted every recommendation.
1. Sample tidy: yes, as in the *Sample tidy* table.
2. Advanced sample targets: L-sit Hold and Hollow Hold → **Full**; Handstand Hold → **Wall-assisted**.
3. Starter list: accepted, plus Machine Shoulder Press and Hip Adduction (76 total), and the level renames "Pike push-up" and "Active hang".
4. More level questions on import on a starter phone: accepted; `requirements.md` import acceptance reworded (final step).
5. Restore on a fresh phone asks for a phone backup first: accepted; noted in the backlog idea (final step).
6. The starter list comes back after Erase all: yes.
7. A first-open load failure is silent (console only): yes.
8. Near-duplicates on the owner's phone: accepted; the confirm now lists the names (ux-review Question 1, accepted).
9. Placement below "New exercise", always shown: yes (ux-review Required change 1).
10. `user-flows.md` Flow 5 step 1 wording: the builder fixes it in Step 2.

None open.
