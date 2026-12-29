# QA report — starter-library — round 1

Overall: PASS

## Test data (do this first)
- **An empty phone:** serve the folder (`python3 -m http.server 8000`) and open **a new private window** in Chrome at http://localhost:8000. A private window starts with no data and no offline cache, so the first load already runs the new code. (If you use your normal window instead: Today → gear → Erase all my data → type ERASE → confirm, then reload **twice**.)
- **A sample on a starter phone:** in a fresh private window: Start with a sample → pick one → Looks good. For each of the 4 samples, close the private window and open a new one.
- **A phone with history** (criterion 6, last test): fresh private window → Start with a sample → **3-Day Full Body** → Looks good → Today → Start Full Body A → tap Log set 3 times → Finish workout.
- **Edited or deleted starter exercises** (criterion 6): on that same phone, pick exercises the sample doesn't use (Wall Sit, Arch Hold, Chin-up, Dip, Side Plank, Dragon Flag, Planche, Back Lever, Support Hold, Dead Hang, Nordic Curl, Hip Adduction, Kettlebell Swing, Cable Crunch). The steps are in criterion 6.
- **A pasted plan** (criterion 5): any short plan text, e.g.
  ```
  MONDAY – Test
  Back squat | 3x5 | 60 kg | 120s
  Push-up | 3x10 | BW | 60s
  Zercher squat | 3x8 | 40 kg | 90s
  ```

## Acceptance criteria

### 1. "On a phone with **no exercises and no programs**, opening the app adds the starter list (about 75 exercises) before the welcome screen's choices are used; nothing else is written."
- Code check: PASS. In `router.js` `start()` (lines 108–131), the `programCount === 0` branch awaits `addStarterLibraryIfNewPhone()` inside try/catch **before** `screen-onboarding` is shown and `renderOnboardingScreen` is called, so no welcome button exists until the add has finished. `addStarterLibraryIfNewPhone` (`starter-exercises.js`, last function) runs one `db.transaction('rw', db.exercises, db.programs, …)`. It re-checks both counts inside, returns when either is above 0, and otherwise writes only `db.exercises` through `createExercise` (`db.js:125`, which only does `db.exercises.put`). There is no non-Dexie `await` inside the transaction. **It can't run twice:** `start()` runs once per page load (`db.open().then(start)`, `router.js:133`) and isn't a render. Two tabs opened together are queued by IndexedDB (both are rw on `exercises`), and the second one sees 76 and returns. A failure goes to `console.error` only and the welcome screen still shows (Gate 1 answer 8).
- Owner test: fresh private window at http://localhost:8000. The welcome screen shows as before. Tap **Build my own** → Exercises tab: the header says **76 exercises in your library**. Reload twice: still 76. Programs: none was created by the reload.

### 2. "Every starter exercise has a name, a mode (Weighted / Bodyweight ladder / Skill-hold) and one muscle group from the app's list; weighted ones have a weight step, ladders and holds have at least two levels (rungs)."
- Code check: PASS. `STARTER_EXERCISES` in `starter-exercises.js` has 76 rows: 52 weighted, 12 `LADDER`, 12 `HOLD`. They match the plan's two tables row for row, including the Gate 1 additions (Machine Shoulder Press, Hip Adduction) and the level names "Pike push-up" and "Active hang". Every `muscle` is one of `MUSCLES` (`util.js:3`, including 'Full body' for Kettlebell Swing). Every `increment` is one of `WEIGHT_INCREMENTS` (1 / 1.25 / 2 / 2.5 / 5). The shortest ladders (Arch Hold, Wall Sit) have 2 levels. `createStarter` writes `muscles: [muscle]`, plus `increment` for weighted or a **copy** of `rungs` for the rest. I checked with `normalizeName`: no two starter names are the same once capitals and punctuation are ignored.
- Owner test: Exercises tab. Filter **Weighted**: 52 rows. **Ladder**: 12. **Skill-hold**: 12. A weighted row reads e.g. "Weighted · Chest". Open **Front Lever** → Edit exercise: levels Tuck → Advanced tuck → One-leg → Straddle → Full, muscle Back. Open **Handstand Push-up**: the first level is "Pike push-up". Open **Kettlebell Swing** → Edit: muscle Full body, weight step 2 kg.

### 3. "After 'Build my own', the day editor's exercise picker lists the starter exercises and search works on them."
- Code check: PASS. The picker in `workouts.js` reads the whole library and filters by name (`workouts.js:133`, `name.toLowerCase().includes(search)`). That code is unchanged, and the exercises are there before the welcome screen can be used (criterion 1).
- Owner test: fresh private window → **Build my own** → create "Test", 3 a week → Add a day → open it → **Add exercise**. The list shows the starter exercises. Type "squat": Back Squat, Bulgarian Split Squat, Front Squat, Goblet Squat, Hack Squat and Pistol Squat show. Pick Back Squat, set the targets, Add to day. It appears in the day.

### 4. "'Start with a sample' (each of the 4 samples) on a fresh phone leaves **no duplicate** exercise names in the library (case and punctuation ignored), and each sample's target levels exist on its exercises' ladders."
- Code check: PASS. `loadSampleProgram` (`seed.js:276`) reuses a library exercise on an exact name + mode match. I checked every sample exercise against `STARTER_EXERCISES`:
  - 3-Day Full Body (11), PPL + Skill (21) and Body-part (25): every exercise has exactly a starter name and mode, so all are reused and nothing new is created. Total **76**.
  - Advanced (27): 18 are reused. The other 9 are created: Chest-to-Bar Explosive Pull-up, Band-Assisted Muscle-Up, Slow Negative Muscle-Up, Straight-Bar Dip, Shoulder Taps, Freestanding Handstand Attempt, Tuck/Straddle Planche Lean, Wide-Grip Pull-up and Plank with Shoulder Taps. None of their `normalizeName` forms equals a starter name. Total **85**.
  - No sample lists the same name twice in its `exercises` (the old L-sit hold / L-Sit Hold clash is gone).
  - Target levels against the reused starter ladders: Push-up Standard; Plank Full; Pull-up Band-assisted; Hanging Leg Raise Knee raise and Straight-leg raise; Muscle-up Jumping; Handstand Hold Wall-assisted; L-sit Hold Tuck (PPL) and Full (advanced); Hollow Hold Full. All of them exist. The sample-only ladders keep their own targets, unchanged. The ladders in `seed.js` are also identical to the starter's, so the same holds on a phone without the starter list.
- Owner test: for each sample, in a fresh private window: Start with a sample → that sample → Looks good → Exercises tab.
  - Full Body, PPL + Skill and Body-part show **76**. Advanced shows **85**.
  - Search "hold", "raise", "squat", "handstand", "l-sit", "muscle", "lateral" and "incline": no movement shows twice under two spellings.
  - Open one day with a ladder or hold and tap Start. The target level's chip is selected: Full Body A → Push-up on Standard; Push + Handstand (advanced) → Handstand Hold on Wall-assisted; Upper #2 → L-sit Hold on Full. Leave with "Leave and resume later" or Finish.
  - (You already passed this as the mid-build check. Repeat only if you want to.)

### 5. "'Paste my own plan' on a fresh phone matches plan exercises to starter exercises by name as it does today (the library's mode wins); unmatched names are created as new."
- Code check: PASS. Import matching in `plan-import-screen.js:152–153` (`normalizeName` name-only match) is not in the diff, so it is unchanged. The starter exercises are ordinary library records, so they are matched exactly like any other library exercise. A matched ladder without the "Bodyweight" level asks one level question (`plan-import-screen.js:215`). This is existing behaviour, accepted at Gate 1, and `requirements.md` is reworded to say so.
- Owner test: fresh private window → **Paste my own plan** → paste the test plan from *Test data* → read it.
  - "Back squat" shows as matched to your library (not New).
  - "Push-up" is matched as a Bodyweight ladder, with a question asking which level, because the library ladder has no "Bodyweight" level. Pick Standard.
  - "Zercher squat" shows as **New**.
  - Save. Exercises tab: **77** (76 + Zercher squat). There is only one Back Squat and one Push-up.

### 6. "The Exercises tab offers an 'Add common exercises' action. It first says how many would be added; on confirm it adds only starter names not already in the library, and **never changes or removes** an existing exercise, program, workout or set. When nothing is missing, it says so and adds nothing. Running it twice adds 0 the second time."
- Code check: PASS.
  - The button is in `exercises.js` `renderList()`, right after `#ex-new`: `class="btn btn-soft" id="ex-add-common"`, no icon, always rendered.
  - `handleAddCommon` sets the module `let addingCommon` guard, resets it in an outer `finally`, and returns early on every path.
  - `listMissingStarterExercises()` is inside a try/catch → "Couldn't check your library".
  - An empty list → "Nothing to add".
  - Otherwise `confirmSheet` (not danger). Its title "Add N common exercises?" gives the count, and its message starts with the names: all of them when N ≤ 10, else the first 8 + " and {N−8} more".
  - On confirm, `addMissingStarterExercises()` (try/catch → "Couldn't add the exercises") re-reads the library **inside** one `db.transaction('rw', db.exercises, …)` and creates only the missing entries with `createExercise`. It never calls `updateExercise` or a delete and touches no other table, so programs, workouts, sessions and sets can't change.
  - It returns the number added. The code then runs `renderList()` (search, filter and scroll are kept; no `scrollTo`), then shows "Added N exercises", or "Nothing to add" when the number is 0.
  - A second run finds nothing missing → "Nothing to add".
- Owner test (on the "phone with history" from *Test data*, Exercises tab):
  1. Tap **Add common exercises**: "Nothing to add" / "Your library already has every common exercise. Nothing was changed." Still 76.
  2. Open **Wall Sit** → Edit exercise → Delete exercise → confirm. Do the same for **Arch Hold**. Header: 74.
  3. Open **Chin-up** → Edit exercise → rename it "Chin-up neutral" → Save. Open **Dip** → Edit exercise → add the level "Korean dip" → Save.
  4. Scroll to the bottom and tap **Add common exercises**. The sheet reads "Add 3 common exercises?", and its message starts "Chin-up, Arch Hold, Wall Sit. Exercises you already have are skipped …". The buttons are **Add 3 exercises** / **Cancel**.
  5. Tap Cancel: still 74. Tap the button again: the sheet opens again (the button wasn't stuck). Tap **Add 3 exercises** → "Added 3 exercises", and the list is still at the bottom where you were. Header: 77. Chin-up, Arch Hold and Wall Sit are back. "Chin-up neutral" is unchanged. Dip still ends with "Korean dip".
  6. Tap the button again: "Nothing to add", still 77.
  7. Type "curl" in search and tap the **Weighted** chip, then tap the button: after the notice, the search text and the chip are still the same.
  8. Delete 11 exercises the sample doesn't use (from the list under *Test data*), then tap the button. The message names 8 exercises and then "and 3 more". Confirm: +11.
  9. Today, Past workouts and the Back Squat history still show the workout you logged, exactly as before.

### 7. "Works offline (the new file is in the offline cache; `CACHE_NAME` bumped)."
- Code check: PASS. `sw.js:26` lists `'./starter-exercises.js'`, and `CACHE_NAME` is `'gym-tracker-v11'` (`sw.js:4`). `starter-exercises.js` imports only `db.js`, `util.js` and `plan-import.js`, which are all already in `SHELL_FILES`.
- Owner test: in a normal Chrome window (Firefox private windows have no offline cache) at http://localhost:8000, reload twice. Stop the server (Ctrl+C in its terminal window) and reload. The app opens, and the Exercises tab and Add common exercises still work. Start the server again.

### 8. "No schema change; the progression engine is untouched."
- Code check: PASS. `db.js` isn't in the diff (no `db.version` change), and neither are `progression.js` and `progression-rules.js`. The only new records are ordinary Exercise records of the shape that exists today.
- Owner test: none needed. Optional: open `engine-test.html`, reload twice, tap Run all scenarios → "17 / 17 passed".

### 9. "Docs describe the feature (`requirements.md`, `user-flows.md`, `data-model.md`, `design-spec.md` if the Exercises tab layout changes) and the CLAUDE.md decision log has an entry."
- Code check: PASS. These docs are updated in the diff:
  - `requirements.md`: Exercise library *Add common exercises*, Onboarding *Starter list*, and the reworded Import acceptance.
  - `user-flows.md`: Flow 5 step 1 (also fixes the old "two choices" wording), Flow 7 items 2 and 5, Flow 9 item 5, with the exact wording from the code.
  - `data-model.md`: *Starter list* bullet.
  - `design-spec.md` §6: *Exercise library*.
  - `architecture.md`: file layout, the router line and `CACHE_NAME` v11.
  - `CLAUDE.md`: decision entry plus a Current focus line.
  - `backlog.md`: the four new Ideas and the Restore-from-welcome note.
  
  Every figure and string I compared matches the code: 76 / 52 / 12 / 12, the notice texts and the 8 + "and N more" rule. One small wording note is under Questions.
- Owner test: none (read the CLAUDE.md entry at Gate 2 if you like).

## Rule checks
- UX required changes all done: yes. (1) The button is soft, has its own id, has no icon and sits below New exercise, always shown. (2) The count failure is caught and shows "Couldn't check your library". (3) A returned 0 shows "Nothing to add". (4) The flag is reset in a `finally`. (5) The list redraws before the notice, with no `scrollTo`. Every line of wording matches `ux-review.md` *Wording* exactly, including the Question 1 names sentence.
- CLAUDE.md coding standards: ok.
  - It reuses `createExercise`, `plural`, `confirmSheet`, `noticeSheet` and `normalizeName`.
  - No `alert()` or `confirm()`.
  - It writes straight to Dexie and then re-reads.
  - No Set row is touched.
  - `exercises.js` imports only non-tab modules (`starter-exercises.js`, which imports the pure `plan-import.js`).
  - The UI flag is a module-scoped `let`.
  - No inline script.
  - No non-Dexie `await` inside either transaction. `createExercise` only awaits `db.exercises.put`, the same pattern Dexie supports inside a transaction.
- New files added to SHELL_FILES and CACHE_NAME bumped: ok.
- Docs describe the new code; item removed from backlog: ok. It wasn't a backlog item, so there's nothing to remove. The planned Ideas were added.
- Only planned files were changed: ok. The diff touches exactly the files in the plan. The extra `seed.js` header comment line is logged in `decisions.md` #1.

## Questions / blockers
None blocking. Notes, each with a recommendation:
1. **`architecture.md` router line is slightly loose.** It says "on a phone with 0 programs it first adds the starter list". The code adds it only when there are also 0 exercises. The `starter-exercises.js` line just below states both conditions correctly. Recommendation: optionally change it to "0 programs and 0 exercises" in a later docs touch-up. It's a wording issue, not a failure. Safe default: yes.
2. **A phone with 0 programs but some exercises gets no starter list on reload.** Example: a friend taps Build my own, creates one exercise in the Exercises tab without making a program, then reloads. This follows criterion 1 as written, and the Exercises-tab button covers it. Recommendation: keep as is. Safe default: yes.
3. **A phone with 0 programs whose exercises were all deleted gets all 76 back on the next reload.** This also follows criterion 1 (and the Erase all answer) and is very unlikely in practice. Recommendation: keep as is. Safe default: yes.
4. **Confirm names vs. what is added.** If another tab adds exercises between the confirm and the add, the add re-reads and adds less than the confirm listed. The notice then shows the real number, or "Nothing to add". It's covered by the ux-review and only a corner case. Recommendation: keep. Safe default: yes.
5. **`mockups.html` still shows the old sample names** ("Muscle-up progression", "Handstand hold"). The mockup is the original visual reference and was left as is in earlier features. Recommendation: leave it. Safe default: yes.
