# Plan — muscle-groups

Data model change: no. There is no new field, no Dexie version bump and no migration. `Exercise.muscles` is already a `string[]` on every exercise: `[]` from Import from text (`createProgramFromPlan` in `db.js`), and `[muscle]` from the exercise form (`handleSave` in `exercises.js`) and from samples (`loadSampleProgram` in `seed.js`). Code only ever reads the first entry (`ex.muscles?.[0]` in `exercises.js`, in two places), and nothing else in the app reads `muscles`. No existing data is rewritten in bulk. The only writes are: new imported exercises get `muscles: [<chosen>]` instead of `[]`, and tagging an exercise (Today card / Library check / Edit exercise) sets that one exercise's `muscles` to `[<muscle>]` through the existing `updateExercise`, which also bumps the **exercise's** `modifiedAt`. Nothing in the app reads an exercise's `modifiedAt` (only session and set `modifiedAt` drive "open session", "last time" and ordering), and no session or set row is touched. So logged history and the 12 h rule are unaffected (criterion 3).
App code files touched: 8 (9 if the ux-designer's layout needs new CSS) — `plan-import.js`, `plan-import-screen.js`, `db.js`, `util.js`, `exercises.js`, `muscle-tagging.js` (**new**), `home.js`, `settings.js` (+ `style.css` only if needed)
Other files touched: `sw.js` (add `./muscle-tagging.js` to `SHELL_FILES`, bump `CACHE_NAME` `gym-tracker-v4` → `gym-tracker-v5`), `plan-import-test.html` (dev page: a muscle column), `docs/backlog.md`, `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/data-model.md`, `docs/architecture.md`, `CLAUDE.md` (Current focus + decisions log)
Mid-build check: none. No engine change, no data migration. Every write is one field on one exercise, made by an explicit tap.
Screen changes: yes. Import review, the exercise sheet in import review, Edit exercise, a new card + sheet on Today, and a new line in Settings → Check my library.

**On the file count (over 3):** recommendation below (Questions 1). Keep it as one feature, because every step touches at most 3 app files and gets its own commit and test.

## What and why (plain language, 3–6 lines)
Imported exercises are saved with no muscle group today, so a future Progress screen couldn't say where your sets go. We add a small offline word list that guesses the muscle from the exercise's name ("Back squat" → Legs). The import review then shows the guess for each new exercise, or "Pick muscle" when it can't tell, and you can change it before saving. Exercises already saved without a muscle get a card on Today that opens a quick tagging sheet. The card goes away once everything is tagged, and the same sheet can be reached from Settings → Check my library. Edit exercise stops quietly pre-selecting Chest for an untagged exercise. Tagging only changes the exercise's muscle and never touches logged sets.

## Files to change
- `plan-import.js`: add `export function suggestMuscle(name)`. It is pure and returns one of `MUSCLES` or `null` (rules below). It also imports `MUSCLES` from `util.js` so it can only return valid values.
- `plan-import-screen.js`: draft keeps a per-exercise muscle choice. `resolve()` returns the muscle for new exercises. Review rows show it (or "Pick muscle"). The exercise sheet (`openEntrySheet`) gets a row of muscle chips. `save()` passes the muscle into `newExercises`.
- `db.js`: in `createProgramFromPlan`, save `muscles: ex.muscle ? [ex.muscle] : []` and update the shape comment above it.
- `util.js`: add `export function isUntagged(ex)` next to `MUSCLES`. It returns true when `ex.muscles?.[0]` is not one of `MUSCLES`, which covers `[]`, a missing field, or a stray value. Story 1 will reuse it for "Untagged".
- `exercises.js`: the "Primary muscle" select gets an empty "Pick muscle" choice for untagged exercises (and new ones, see Questions 4). Saving with it keeps `muscles: []`.
- `muscle-tagging.js` (**new**, shared, no screen of its own): `getUntaggedExercises()` and `openMuscleTaggingSheet({ onClose })`. It is used by both Today and Settings, so it can't live in either (main screens never import each other), and `ui.js` has no database access.
- `home.js`: the Today card (count of untagged exercises), which opens the sheet. Today re-renders when the sheet closes.
- `settings.js`: a line in the Library check view with the untagged count, opening the same sheet. The Library card note on the main Settings view mentions muscle groups.
- `sw.js`: `./muscle-tagging.js` in `SHELL_FILES`, `CACHE_NAME` → `gym-tracker-v5`.
- `plan-import-test.html`: a "Muscle" column showing `suggestMuscle(name)` for every parsed line.

## The suggestion word list (for Step 1)
**Matching rules:**
- The name is lower-cased, and every character that isn't a letter or digit becomes a space ("Pull-up" → "pull up", "Chest-to-wall handstand" → "chest to wall handstand", "L-sit" → "l sit").
- A keyword matches only as **whole words**, with an optional plural `s`/`es` on its last word ("rows", "dips", "kick ups", "presses").
- Rules are checked **in the order below; the first match wins**. That ordering is how ambiguity is handled: specific phrases and skills come before generic words, and bare body-part words come last.
- "Pull-up" vs "pullover": "pull up" / "pullup" are separate whole words, so "pullover" never matches them. "Pullover" is deliberately left unmapped.

| # | Muscle | Keywords (in this order inside the rule group) | Why this position |
|---|---|---|---|
| 1 | Full body | burpee, thruster, clean, snatch, swing, turkish get up, farmer carry, farmer walk | Rare words; nothing else should win |
| 2 | Back | muscle up, front lever, back lever | Skills, before "chest"/"bar"/"leg" words |
| 3 | Shoulders | handstand, kick up, pike, planche | Before "chest" ("Chest-to-wall handstand") and "push up" ("Pike push-up", "Pseudo-planche push-up") |
| 4 | Core | l sit, v sit, hollow, plank, dragon flag, ab wheel, rollout, crunch, sit up, leg raise, knee raise, toes to bar, dead bug, pallof, russian twist, wood chop | "leg raise" before Legs' "leg" |
| 5 | Legs | leg press, leg curl, leg extension, nordic, calf, squat, lunge, pistol, step up, hip thrust, glute bridge, deadlift, rdl, good morning, pull through, box jump | Before Shoulders' "press", Arms' "curl", Back's "back" ("Back squat") and "pull" |
| 6 | Back | back extension, hyperextension | Before Arms' "extension" |
| 7 | Shoulders | overhead press, ohp, military press, shoulder press, push press, arnold, lateral raise, side raise, front raise, rear delt, reverse fly, face pull, upright row, shrug | Before Back's "row", Chest's "fly"/"press" |
| 8 | Arms | curl, tricep, triceps, skull crusher, pushdown, push down, kickback, hammer, wrist | After "leg curl"/"nordic" |
| 9 | Back | pull up, pullup, chin up, chinup, pulldown, pull down, lat, row | "Chest-to-bar pull-up" → Back because this comes before Chest's "chest" |
| 10 | Chest | bench, push up, pushup, press up, dip, fly, flye, pec, chest press, incline, decline, floor press | "Incline DB press" → Chest |
| 11 | fallback | chest → Chest · back → Back · shoulder → Shoulders · arm, bicep, forearm → Arms · leg, glute, hamstring, quad → Legs · ab, abs, core, oblique → Core | Only when nothing more specific matched ("Shoulder taps" → Shoulders) |
| — | none ("Pick muscle") | everything else, including bare **press**, **raise**, **extension**, **pullover**, **hold** | Genuinely ambiguous: better to ask than guess |

**Judgement calls the owner may want to see (each is one tap to correct per exercise):** dip → Chest (not Arms), muscle-up → Back, deadlift/RDL → Legs, shrug → Shoulders, any planche push-up → Shoulders, bare "press" → none.

**Expected on the owner's real plan (the text already in `plan-import-test.html`):** Low-bar muscle-up transitions / Strict muscle-up attempts / Band-assisted muscle-up → Back · Straight-bar dip → Chest · Weighted pull-up → Back · Tuck front lever hold → Back · Body rows (after split) → Back · EZ-bar curl → Arms · Hanging leg raise → Core · Chest-to-wall handstand → Shoulders · Wall weight shifts → none · Freestanding kick-ups → Shoulders · Planche lean, Tuck planche → Shoulders · Weighted dip → Chest · Incline DB press → Chest · Hollow hold → Core · Assisted pistol squat, Back squat, Romanian deadlift, Bulgarian split squat, Lying leg curl, Single-leg calf raise → Legs · L-sit → Core · Handstand practice → Shoulders · Tuck front lever raise → Back · Pike push-up → Shoulders · Wide/neutral-grip pull-up → Back · Pseudo-planche push-up → Shoulders · Face pull → Shoulders · DB lateral raise → Shoulders.

The combo line "Tuck front lever hold + body rows" shows as one name before it's split. Its suggestion on the test page comes from the whole name (→ Back). After "Split into 2" each part is suggested on its own.

## Steps

### Step 1 — Word list that suggests a muscle (dev page only)
- Files: `plan-import.js`, `plan-import-test.html`
- What to do:
  - `plan-import.js`: add `MUSCLES` to the `util.js` import. Add a module-level ordered rule list (the table above) and `export function suggestMuscle(name)` applying the matching rules. Return an exact `MUSCLES` string or `null`. Don't change `parsePlan` or any parse result: muscle is **not** a question and must not change the "need a decision" counts.
  - `plan-import-test.html`: import `suggestMuscle`. Add a "Muscle" header to the table (after "Mode") and a cell in `itemCells(it)` showing `suggestMuscle(it.name) ?? '—'`. Widen the `colspan` of the unreadable row by one. Leave `MY_PLAN` unchanged.
- How the owner tests it:
  1. Serve the folder and open `http://localhost:8000/plan-import-test.html`.
  2. Expect: the summary line is exactly as before (same ok / need a decision / unreadable numbers). A new Muscle column matches the "Expected on the owner's real plan" list above. "Wall weight shifts" shows "—".
  3. Replace the text with the test lines under *Test data needed* → "Import 2", tap **Read again**, and check each line against the expected muscle listed there.
  4. Open the app at `http://localhost:8000`: nothing looks different, and the console shows no red errors.

### Step 2 — Import review suggests a muscle and lets you change it
- Files: `plan-import-screen.js`, `db.js` (+ `style.css` only if the ux-designer's layout needs a new rule)
- What to do:
  - `plan-import-screen.js`:
    - Import `suggestMuscle` from `plan-import.js` and `MUSCLES` from `util.js`.
    - In `readPlan`, add `muscleByName: {}` to `draft` next to `modeByName`. Meaning per `normalizeName` key: missing = use the suggestion; a `MUSCLES` string = chosen; `null` = deliberately left untagged.
    - Add a small `muscleFor(name)` that returns `draft.muscleByName[key]` if the key is present (`key in`), otherwise `suggestMuscle(name)`. One exercise has one muscle across all days, like mode.
    - In `resolve()`, add `muscle` to the returned object: `match ? null : muscleFor(it.name)`. Library matches are never changed by import (existing rule), so they get no muscle here.
    - In `entryHtml`, for a **new** (unmatched) row, show the muscle, or a "Pick muscle" placeholder when it is `null`, in or next to the existing `pi-tag` ("New"). The ux-designer sets wording and placement. Matched rows are unchanged.
    - In `openEntrySheet`, add a "Muscle" field below the Mode field: a `.chips` row (id `pi-muscles`) with one chip per `MUSCLES` entry, using a `data-muscle` attribute (not `data-mode`, which the mode chips use). The current muscle has `on`. A tap sets `draft.muscleByName[normalizeName(entry.item.name)]` and toggles `on` immediately, like the mode chips. For a library match, the chips are disabled with a hint that the library exercise keeps its own muscle (mirrors the mode hint). If the ux-designer wants a way back to "Pick muscle", it writes `null`.
    - In the `#pi-edone` rename handler, carry a chosen muscle to the new name the same way `oldMode` is carried. If nothing was chosen, the suggestion is recomputed for the new name.
    - In `save()`, add `muscle: r.muscle` to the object put into `newByKey`.
    - Don't add a muscle question to `collectQuestions()`: "Pick muscle" never blocks Save (criterion 4).
  - `db.js`, `createProgramFromPlan`: change `muscles: []` to `muscles: ex.muscle ? [ex.muscle] : []`. Update the comment `newExercises: [{ key, name, mode, rungs }]` to include `muscle`.
- How the owner tests it (test data "Import 1" must already be saved, see below):
  1. Reload twice. Program tab → **Import a new program from text** → paste "Import 2" → **Read my plan**.
  2. Expect: each **New** row shows its muscle (or "Pick muscle") as listed under "Import 2". The question count at the top is the same as it would be without this feature (here: none). Rows that say "Matches your library" (e.g. Back squat) show no muscle change. *(criterion 1)*
  3. Tap "Pullover" → the sheet shows a Muscle row with Chest, Back, Shoulders, Arms, Legs, Core, Full body, none selected. Tap **Back**: it highlights at once. Tap Done. The row now shows Back. *(criterion 2)*
  4. Tap "Bench press" → tap **Shoulders** → Done → the row shows Shoulders. Open it again and tap **Chest** to put it back.
  5. Leave "Wall weight shifts" on "Pick muscle". Tap **Save as new program**: it saves (nothing blocks it). *(criterion 4)*
  6. Exercises tab: weighted exercises show their muscle in the list's sub-line (e.g. "Weighted · Back" for Pullover). Open a ladder one (e.g. Chin-up) → Edit exercise → Primary muscle shows Back.

### Step 3 — Edit exercise doesn't silently tag Chest
- Files: `util.js`, `exercises.js`
- What to do:
  - `util.js`: under `MUSCLES`, add `export function isUntagged(ex) { return !MUSCLES.includes(ex?.muscles?.[0]); }`.
  - `exercises.js`:
    - Import `isUntagged`.
    - In `renderForm`, when the exercise is untagged (`existing && isUntagged(existing)`, and for a new exercise, see Questions 4), put a first `<option value="">` with the "Pick muscle" placeholder in `#f-muscle`, selected. No other option is selected. Tagged exercises render exactly as today.
    - In `handleSave`, use `muscles: muscle ? [muscle] : []`, so saving with the placeholder keeps it untagged. Saving never blocks because of the muscle.
    - In `exerciseRowHtml`, if Questions 6 is accepted, show just "Weighted" (no dangling " · ") when the exercise is untagged.
- How the owner tests it:
  1. Reload twice. Exercises → **Wall weight shifts** (left on "Pick muscle" in Step 2) → Edit exercise.
  2. Expect: Primary muscle shows the "Pick muscle" placeholder, not Chest. *(criterion 5)*
  3. Change only the name (add " 2"), tap Save exercise, then open Edit exercise again: still "Pick muscle". Rename it back.
  4. Now pick **Shoulders** and save. Reopen: Shoulders is selected and there's no placeholder.
  5. Open a tagged exercise (e.g. Pullover): it shows Back, no placeholder. Saving it keeps Back.
  6. If Questions 4 = yes: **New exercise** starts on "Pick muscle". Saving one that way makes it untagged (it will show in Step 4's card).

### Step 4 — Today card + quick tagging sheet
- Files: `muscle-tagging.js` (new), `home.js`, `sw.js` (+ `style.css` only if needed). App files: 2–3.
- What to do:
  - `muscle-tagging.js` (new). Imports: `db`, `updateExercise` from `db.js`; `MUSCLES`, `isUntagged`, `escapeHtml` from `util.js`; `openSheet`, `noticeSheet`, `modeIconHtml` from `ui.js`; `suggestMuscle` from `plan-import.js`.
    - `export async function getUntaggedExercises()`: `(await db.exercises.orderBy('name').toArray()).filter(isUntagged)`.
    - `export async function openMuscleTaggingSheet({ onClose })`:
      - Take the ids untagged **at the moment it opens**, then `openSheet({ title, bodyHtml, onClose })`.
      - The body lists those exercises (mode icon + name + a `.chips` row of the 7 muscles), re-read from Dexie on every render. A row that already has a muscle shows it `on`, so a mis-tap can be fixed in the same sheet. `suggestMuscle(name)` may be shown as a soft hint on the suggested chip; nothing is written until a tap (the ux-designer decides the look, or drops the hint).
      - A chip tap: `try { await updateExercise(id, { muscles: [m] }) } catch (err) { console.error(err); noticeSheet(...) saying that exercise wasn't tagged and nothing changed; return; }`, then re-read and re-render the sheet body and re-wire it.
      - When none of the listed exercises are untagged any more, the body shows a short "all done" line and a close button. Wording is for the ux-designer.
      - Only `db.exercises` is written: no session, set or workout writes.
  - `home.js`:
    - Import `getUntaggedExercises`, `openMuscleTaggingSheet`.
    - Keep the last `renderTodayScreen` arguments in a module-scoped `let` so the screen can re-render itself.
    - In the main layout (program with days), fetch the untagged count with the other reads (the existing `Promise.all`). When it is > 0, render a card (count + action; wording from the ux-designer; placement below the hero, suggested above "Or pick another day"). When it is 0, render nothing. The card tap opens `openMuscleTaggingSheet({ onClose: () => renderTodayScreen(lastArgs) })`, so the card updates or disappears when the sheet closes. The empty-state layouts (no program / no days) don't show the card. *(criterion 6)*
  - `sw.js`: add `'./muscle-tagging.js'` to `SHELL_FILES` (next to `./settings.js`). Change `CACHE_NAME` to `'gym-tracker-v5'`.
- How the owner tests it (test data "Import 1" + "Log a workout" done before Step 2, so those exercises are still untagged):
  1. Reload **twice**. Today shows a card saying how many exercises have no muscle group (e.g. 7 from Import 1, plus any left untagged later). *(criterion 3, 6)*
  2. Note one exercise's history first: Exercises → **Weighted pull-up** → its sets and Progression line. Go back to Today.
  3. Tap the card → a sheet lists only the untagged exercises, each with the 7 muscle chips. Tap **Back** on Weighted pull-up: it highlights. Tap **Arms** on EZ-bar curl, then **Chest** by mistake and **Arms** again: the last tap wins.
  4. Close the sheet (swipe down or tap outside): the card's count dropped by the number you tagged.
  5. Exercises → Weighted pull-up: the sets and Progression line are exactly as in step 2, and Edit exercise shows Back. *(criterion 3: history untouched)* Today shows no "Resume" for that old workout.
  6. Open the card again and tag the rest. Expect the "all done" state. Close: the card is gone from Today. *(criterion 6)*
  7. Offline check: with the app loaded, stop the server (Ctrl-C), reload twice: the app still opens and the card/sheet still work (if anything is untagged).

### Step 5 — Settings → Check my library line
- Files: `settings.js`
- What to do:
  - Import `getUntaggedExercises`, `openMuscleTaggingSheet` from `muscle-tagging.js`.
  - In `renderCheck`, read the untagged list too. Add a section (always shown, so it can be found later) with the count and a button that opens `openMuscleTaggingSheet({ onClose: () => renderCheck(onBack) })`. When the count is 0, it says everything has a muscle and has no button. Place it first or last; the ux-designer decides. Don't touch `library-check.js` or the conversion flow. Tagging needs no backup step (it only sets a muscle).
  - On the main Settings view, the note under **Check my library** should also mention muscle groups (wording from the ux-designer).
- How the owner tests it:
  1. Make one exercise untagged again: Exercises → New exercise (or re-import a line it can't place, e.g. "Wall weight shifts 2 | 3x8 | BW | 60s") left on "Pick muscle".
  2. Today → gear → **Check my library** → expect the muscle line with count 1 and a button. Tap it → the same sheet as on Today → tag it → close. The line now says everything is tagged. *(criterion 6)*
  3. Back to Today: no card.
  4. The rest of Library check (convert preview, backup, etc.) looks and works as before.

### Final step — Docs and backlog
Done in the same commit as Step 5, or as its own docs commit right after. Places are given by heading or quoted text.
- `docs/backlog.md`:
  - Delete the whole section "### Story 4 — Muscle groups for imported exercises" (story, criteria, notes, decisions).
  - In the "## Owner stories" intro, "Build in this order: **4 → 2 → 3 → 1**. Story 1 needs muscle tags (4)…": say Story 4 is built, the remaining order is 2 → 3 → 1, and Story 1 can read tags with `isUntagged` in `util.js`.
  - In Story 1's "Notes from the code" → "**Muscle list:**" bullet, add that untagged = `isUntagged(ex)`.
  - Under Housekeeping, add: the `library-check.js` header comment says "Nothing in this file writes to the database", but `convertLibrary` writes (lead to confirm, see Questions 7).
- `docs/data-model.md`, Exercise entity:
  - Change the `muscles` comment to: one primary muscle from MUSCLES, or `[]` = untagged (an import with no muscle picked, or saved on "Pick muscle").
  - Replace "The exercise form always saves exactly one." with: saves the picked muscle, or keeps `[]` when left on "Pick muscle"; untagged = `isUntagged()` in `util.js`.
  - Add: Import from text suggests a muscle from the name (`suggestMuscle` in `plan-import.js`) for new exercises only; library matches keep theirs.
- `docs/requirements.md`:
  - "### Exercise library" paragraph ("one primary muscle"): add the "Pick muscle" / untagged behaviour.
  - "### Import a plan from text ✅": add the muscle suggestion and the change-in-sheet behaviour.
  - "### Today screen ✅": add the untagged card.
  - "### Settings ✅" → "**Check my library:**": add the muscle line.
- `docs/user-flows.md`:
  - Flow 1 step 2 ("Today shows the date…"): the untagged card.
  - Flow 6 "**Review screen**" items 2 and 4: suggested muscle / "Pick muscle" on new rows; the Muscle chips in the sheet; never blocks Save.
  - Flow 7 item 2 "**Check my library**": the muscle line.
  - The Exercises tab item ("**New exercise:** name, mode…, primary muscle"): the "Pick muscle" placeholder.
- `docs/design-spec.md`:
  - "**Today (Flow 1) — `home.js`**": the card and tagging sheet.
  - "*Check your plan:*": the muscle tag on rows and the Muscle chips in the sheet.
  - "*New/edit exercise:*": the placeholder.
  - "*Settings*" and "*Library check*": the new line.
- `docs/architecture.md`:
  - File layout: add `muscle-tagging.js` under "data helpers without a screen" (shared sheet: untagged list + quick tagging, used by Today and Settings). Add `isUntagged` to the `util.js` line.
  - "**Offline cache:**" rule: "currently `gym-tracker-v4`" → `gym-tracker-v5`.
- `CLAUDE.md`:
  - "## Current focus" → "**Next:**": owner stories 2 → 3 → 1.
  - Decisions log: add a 2026-12-28 (or build-date) entry: muscle groups built; rule-based `suggestMuscle` word list (first match wins, ambiguous names → none); one primary muscle; import never retags library matches; Today card + Library check line open a shared tagging sheet; Edit exercise shows "Pick muscle" for untagged; tagging writes only the exercise (no session/set writes); CACHE_NAME v5. Add any Gate 1 answers.
- `docs/open-questions.md` #17 already says "Reconfirmed for Story 4". No change.

## Test data needed
The local copy (http://localhost:8000) starts empty. **Do "Import 1" and "Log a workout" before Step 2 is built** (right after Step 1, or before Step 1), so those exercises are saved untagged, just like the phone's existing imports.
1. **Import 1 (makes untagged exercises):** open the app → welcome screen → **Paste my own plan** → open "Show the format" → **Copy example** → paste it → **Read my plan** → answer nothing (the example has no questions) → **Save as new program**. You now have 7 exercises with no muscle group: Weighted pull-up, EZ-bar curl, Band-assisted muscle-up, Tuck front lever hold, Back squat, Bulgarian split squat, Single-leg calf raise.
2. **Log a workout:** Today → **Start workout** (Pull) → log two sets of Weighted pull-up → ⋯ → **Finish workout** → Back to Today. This is the history that must stay untouched (criterion 3).
3. **Import 2 (for Step 1's dev page and Step 2):** Program tab → **Import a new program from text** → paste:
   ```
   DAY 1 – Test
   Chin-up | 3x8 | BW | 90s
   Pullover | 3x10 | 20 kg | 60s
   Bench press | 3x5 | 60 kg | 2 min
   Overhead press | 3x5 | 40 kg | 2 min
   DB press | 3x8 | 20 kg | 90s
   Leg press | 3x10 | 100 kg | 90s
   Hanging leg raise | 3x8 | BW | 60s
   Chest-to-wall handstand | 3x30s | BW | 60s
   Face pull | 2x15 | 10 kg | 60s
   Lying leg curl | 2x10 | 36 kg | 90s
   Wall weight shifts | 3x8/side | BW | 60s
   Back squat | 4x5 | 50 kg | 2 min
   ```
   Expected muscles: Chin-up Back · Pullover Pick muscle · Bench press Chest · Overhead press Shoulders · DB press Pick muscle · Leg press Legs · Hanging leg raise Core · Chest-to-wall handstand Shoulders · Face pull Shoulders · Lying leg curl Legs · Wall weight shifts Pick muscle · Back squat "Matches your library" (no suggestion: it's an existing, still-untagged exercise, so it stays in the Today card).
4. Optional: Exercises → **New exercise** to make a hand-made one (tagged, or untagged via "Pick muscle" if Questions 4 = yes).

## Docs the next agents should read
- `CLAUDE.md`
- `features/muscle-groups/story.md` and this plan
- `docs/data-model.md` (Exercise entity)
- `docs/user-flows.md` (Flow 1, Flow 6 "**Review screen**", Flow 7, Exercises tab)
- `docs/design-spec.md` ("**Today (Flow 1)**", "*Check your plan:*", "*New/edit exercise:*", "*Settings*", "*Library check*") and `mockups.html` for the ux-designer
- `docs/architecture.md` ("## Rules every change must follow", file layout)

## Risks
- **Word list will sometimes be wrong** (e.g. dip, muscle-up, planche push-up). Mitigation: it's a suggestion shown before save, one tap to change, and Edit exercise / the tagging sheet fix it later.
- **A notice sheet closes the tagging sheet.** `openSheet` closes any open sheet, so if a tagging write fails, the error notice replaces the tagging sheet. Its `onClose` still re-renders Today/Library check, so nothing is lost; the owner just reopens it. Rare.
- **Rename in the import sheet:** with no chosen muscle, renaming re-suggests from the new name (intended). With a chosen one, it carries over. A builder slip here could drop a choice; Step 2 test 3–4 covers it.
- **Library matches that are untagged** (e.g. Back squat from an earlier import) stay untagged after a new import, because import never changes existing exercises. They show up in the Today card instead (Questions 5).
- **`updateExercise` bumps the exercise's `modifiedAt`.** Nothing reads it today. If a future feature sorted by exercise `modifiedAt`, tagging would count as an edit, which is correct.
- **Cache:** the new file needs `sw.js` updated, or the app fails offline. And the change shows only on the second reload. Step 4 test 7 checks offline.
- **Today gets slightly busier.** The card is only there while something is untagged.

## Questions / blockers
1. **Over the 3-file guideline (8–9 app files): split into two features?** — Recommendation: keep one feature. Every step touches at most 3 app files and is committed and tested on its own, and splitting would add a second pair of gates for one story. If you'd rather split: Part A = Steps 1–3 (import suggestion + Edit exercise fix, criteria 1, 2, 4, 5), Part B = Steps 4–5 (Today card + Settings line, criteria 3, 6). — Safe default: yes
2. **"Change in one tap" = one tap on a muscle chip inside the exercise sheet** you already open by tapping a row (the same way the mode is changed today). — Recommendation: yes. It reuses the existing sheet and matches "change its mode (one tap)" in Flow 6. Real one-tap-from-the-list would need 7 chips on every row, which is cluttered on a phone. — Safe default: yes
3. **Accept the word list as drafted** (table above; judgement calls: dip → Chest, muscle-up → Back, deadlift → Legs, shrug → Shoulders, planche push-up → Shoulders; bare "press", "pullover", "raise", "extension" → "Pick muscle"). — Recommendation: yes. When unsure it asks instead of guessing, and every suggestion is one tap to change. — Safe default: yes
4. **Brand-new exercises in the form: start on "Pick muscle" too?** Today they pre-select Chest. — Recommendation: yes, start on "Pick muscle". It's the same silent-Chest problem, and an untagged one simply shows in the Today card. The alternative keeps Chest for new exercises and only fixes untagged ones (strictly criterion 5). — Safe default: yes
5. **Import never tags an existing (matched) library exercise, even if it's untagged.** — Recommendation: yes, keep "existing exercises are never changed" (a 2026-12-27 decision). The Today card covers them. — Safe default: yes
6. **Small fix while in `exercises.js`:** an untagged weighted exercise's list row shows "Weighted · " with nothing after the dot. Show just "Weighted"? — Recommendation: yes, a one-line change in a file already touched. "Untagged" as a word stays for Story 1. — Safe default: yes
7. **Code-comment mismatch (not fixed here):** the `library-check.js` header says "Nothing in this file writes to the database", but `convertLibrary()` in the same file writes. — Recommendation: log it under Housekeeping in the backlog (final step). Don't fix it in this feature, because `library-check.js` isn't otherwise touched. — Safe default: yes
