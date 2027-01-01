# QA report — Copy my plan as text — round 1

Overall: PASS

Checked by reading the code only: `changes.diff` (505400c..HEAD), `plan-import.js`, `plan-import-screen.js` (`resolve`, `libraryMatch`, `renderPaste`), `programs.js`, `plan-export-test.js`, `plan-import-test.html`, `ui.js` (`openSheet`, `noticeSheet`), `util.js` (`startingTarget`, `newId`), `db.js`, `sw.js`, `style.css`, `starter-exercises.js`, and the changed docs. The engine is not involved.

## Test data (do this first)
The local copy (http://localhost:8000) has none of the phone's data.
1. Start the server and open **a new private window** at `http://localhost:8000` (empty storage; the 76 starter exercises are added and the welcome screen shows).
2. Welcome → **Paste my own plan** → paste exactly this, then tap **Read my plan**:
   ```
   Pull
   Weighted Pull-up | 4x5 | +10 kg | 150s
   Seated Cable Row | 3x8-10 | 22.5 kg | 90s
   Pull-up | 3x5 | BW – Negatives | -
   Front Lever | 4x8s | BW – Tuck | 80s
   Face Pull (warm-up) | 2x15 | Light | 60s

   Legs
   Back Squat | 4x5 | 60 kg | 2 min
   Bulgarian Split Squat | 2x8/leg | 16 kg per hand | 90s
   Romanian Deadlift | 3x8 | 50 kg
   ```
   This covers: kg (Back Squat), +10 kg (Weighted Pull-up), a rep range and a decimal (Seated Cable Row), per leg + per hand (Bulgarian Split Squat), rest "-" (Pull-up), a note (Face Pull "warm-up"), a ladder at a non-Bodyweight level (Pull-up at Negatives), a skill-hold at a level (Front Lever at Tuck), a weight still to fill in ("Light") and the default rest (Romanian Deadlift).
3. Expect the review header "2 days · 8 exercises from your library · 0 new" and exactly **one** question (Face Pull: what weight is "Light"?). Tap **Fill in at the first session**. Type the program name **Test plan**. Tap **Save as new program**.
4. Program tab → tap the day **Pull** → rename it to **Monday Pull** (a name starting with a weekday) → back to Program.
5. Program tab → **Add a day** → leave it empty → back to Program (the empty day).

## Acceptance criteria
### 1. "The Program tab's overview (when there is an active program) has a **"Copy my plan as text"** action near "Import a new program from text". It is not shown on the "No program yet" screen."
- Code check: PASS — `programs.js:94-95` draws `btn btn-soft` "Copy my plan as text" (no icon) plus the `.note` line directly after `#p-import` and before Other programs. The `if (!program)` branch (`programs.js:48-61`) returns early with only Create / Import, so the button is never drawn there.
- Owner test: Program tab → directly under "Import a new program from text" there is a soft "Copy my plan as text" button without an icon, with the grey line "Copies your days and exercises as text, to keep in Notes, send to a friend, or paste back in with Import." (For "No program yet", see criterion 6's last step.)

### 2. "Tapping it copies the **active program** to the clipboard as text in the importer's format (Flow 6): one line per day, `Day N – <day name>`, then one line per exercise `name | sets x target | load | rest`, days in their order, exercises in their order. A short confirmation says it was copied."
- Code check: PASS — `planToText` (`plan-import.js`, "Writing a program as text"): days from `getWorkoutsForProgram` (sorted by `order`, `db.js:96-99`), items in array order, `Day ${n} – ${name}` with N counting only written days, `parts.join(' | ')`, blank line between days. Called with the active program's workouts (`programs.js:63,73`). Success → `noticeSheet` "Plan copied" with `plural()` counts (`programs.js:178-182`).
- Owner test: tap **Copy my plan as text** → a sheet "Plan copied": "2 days and 8 exercises are on your clipboard. … The program name and weekly goal aren't included, so you type those there." → OK. Open Notes (or TextEdit) and paste. You should see exactly:
  ```
  Day 1 – Monday Pull
  Weighted Pull-up | 4x5 | +10 kg | 150s
  Seated Cable Row | 3x8-10 | 22.5 kg | 90s
  Pull-up | 3x5 | BW – Negatives | -
  Front Lever | 4x8s | BW – Tuck | 80s
  Face Pull (warm-up) | 2x15 | Light | 60s

  Day 2 – Legs
  Back Squat | 4x5 | 60 kg | 2 min
  Bulgarian Split Squat | 2x8/leg | 16 kg per hand | 90s
  Romanian Deadlift | 3x8 | 50 kg
  ```
  No "Day 3" (the empty day is left out).

### 3. "Every planned detail the importer can read is written out: sets, reps or seconds, rep range top ("3x8-10"), per side ("/side"), the weight in kg, added weight ("+10 kg"), bodyweight ("BW"), a weight label (e.g. "Light"), rest time (or "-" for no rest timer) and an exercise's note ("(…)")."
- Code check: PASS — `textTarget` (sets, reps / seconds, `-repsMax` only when above the base, `/perSide` for side/leg/arm/hand; holds write no `/side`, Gate 1 answer 4), `textSeconds` ("Ns" / "N min"), `textLoad` (plain number + " kg", "+" for `added`, other labels after the kg, label alone for 0 kg + label that reads back as a label — Gate 1 answer 5 and decision 1; ladders/holds "BW" or "BW – <level>"), `textRest` (nothing for default, "-" for 0), note in brackets via `textNote`. Every data point in the test text above exercises one of these.
- Owner test: in the pasted text from criterion 2, check each detail: `4x8s` (seconds), `3x8-10` (range), `2x8/leg`, `22.5 kg`, `+10 kg`, `16 kg per hand`, `BW – Negatives` / `BW – Tuck` (levels), `Light` (label), `-` (no rest), `(warm-up)` (note), no rest part on Romanian Deadlift (default rest).

### 4. "**Round trip:** pasting the copied text into "Import a new program from text" and reading it gives the same days and the same exercises with the same targets (apart from the differences listed in plan.md), and every exercise **matches the library** (no new exercises, no duplicate). Anything the importer asks (e.g. which level of a ladder) has the originally planned answer as an obvious choice."
- Code check: PASS. Traced each written form through `parsePlan` and `resolve` (`plan-import-screen.js:171-226`):
  - Day line `Day 1 - Monday Pull` (after `cleanLine`): `dayName` removes "Day 1" via `DAY_N`, then the dash → "Monday Pull" whole.
  - Names are the library's own names with `( ) | × ✕ ✖` turned into spaces; `normalizeName` keeps only a–z/0–9, so `libraryMatch` finds the same exercise → "Matches your library", library mode wins (same mode as written, so no "logged as …" note).
  - Levels: `BW – Negatives` → new `parseLoad` level branch (`plan-import.js:118-119`) → `kind 'bw'`, `rung` exactly as written → `buildItem` `load.rung || DEFAULT_RUNG` → `resolve`: the level is in the library ladder, so no rung question. A band level is also written `BW – Medium band` and read by the level branch (it runs before the band check). Plain `BW` → "Bodyweight".
  - "Light" → `parseLoad` 'unknown' → weight question; **Fill in at the first session** (`weightAnswer 'skip'`) → weight 0 + loadNote "Light", exactly as planned.
  - `+10 kg per hand` → weight 10, loadNote "added, per hand"; `-` → rest 0; `3x8-10/leg` → repsMax + perSide; `1x5 min` → 300 s.
  - Known, accepted differences (plan.md): label after a real weight comes back lower case, hold per side lost, `– — ×` and double spaces normalised, `|` in a day/level name → `/`, brackets in a note → spaces, program name and goal not carried.
- Owner test: Program → **Import a new program from text** → paste the copied text into the box (Paste, or long-press → Paste) → **Read my plan**. You should see: header "2 days · 8 exercises from your library · 0 new"; day names "Monday Pull" and "Legs"; every row tagged "Matches your library"; Pull-up "3 × 5 @ Negatives" with no level question; Front Lever "4 × 8s @ Tuck" with no question; Weighted Pull-up shows +10 kg; Bulgarian Split Squat shows per leg and per hand; Face Pull shows the note "warm-up". The **only** question is Face Pull "what weight is "Light"?"; tap **Fill in at the first session** and it disappears. Compare each row with the same row in the day editor. Then tap **Program** (back) without saving.

### 5. "If the browser refuses the clipboard, a notice says so and offers the text another way (e.g. shown in a box to select and copy by hand). Nothing fails silently."
- Code check: PASS — `programs.js:170-187`: `navigator.clipboard.writeText` is the first call in the tap handler (the handler and `copyPlan` are synchronous, text prebuilt during render at `programs.js:69-76`). A missing `navigator.clipboard` throws a TypeError inside the `try` → `copyByHand`; a rejected promise → `console.error` + `copyByHand`. `copyByHand` (`programs.js:190-212`) opens the "Copy it by hand" sheet with the escaped text in `.field` > `textarea.pi-text` readonly, rows 10, selects it after 320 ms, and Done closes it.
- Owner test (see Questions 1: the network address has its own empty storage and can't create data, so bring the data over with a backup):
  1. On `http://localhost:8000` (the test data window): Today → gear → Settings → **Download a full backup**.
  2. Find the computer's address (System Settings → Wi-Fi → Details → IP address) and open `http://<that address>:8000` in a normal window. The welcome screen shows (with no starter list there; that's expected on this address).
  3. Welcome → **Restore from a backup** → pick the downloaded file → follow the review → type **RESTORE** → the app reloads with Test plan.
  4. Program → **Copy my plan as text**. You should see the sheet **"Copy it by hand"** with the message "Your browser didn't let the app copy. …", a box labelled "Your plan" holding the whole text from criterion 2 (usually already selected), the note "Nothing was changed. The program name and weekly goal aren't in the text." and **Done**. Cmd+C copies it; Done closes the sheet.
  - On the real phone later (live site): scrolling inside the box should not drag the sheet closed.

### 6. "**Writes nothing:** no program, day, exercise, workout or set changes. Works offline."
- Code check: PASS — the copy path (`renderOverview` reads + `copyPlan` + `copyByHand`) only reads (`getWorkoutsForProgram`, `db.programs.toArray`, `db.workouts.toArray`, `db.exercises.toArray`); no Dexie write, no `localStorage`/`sessionStorage`. `planToText` is pure (imports only `util.js`). Offline: no new file the app loads; `plan-import.js` and `programs.js` are already in `SHELL_FILES` (`sw.js:40`), and nothing is fetched. The Step 1 parser change reads every previously valid load the same way: plain BW, band, kg, unknown and none branches are unchanged; `load.rung || DEFAULT_RUNG` gives the same result as the old expression for every old kind. The only change is for loads that start with "BW"/"bodyweight" + `- : ·` + text (they used to ask for a weight; now they read as a level), which the plan accepts as intended. The dev page's sample text has no such load, so its summary line must be unchanged.
- Owner test:
  1. After the copy in criterion 2, tap the Monday Pull day: it is unchanged. Today shows the same program.
  2. "Nothing to copy" and "No program yet" (do these **last**, they erase the local test data): Settings → **Erase all my data** (localhost only) → Welcome → **Build my own** → name "Empty", Create program → Program tab → **Add a day** → back. Tap **Copy my plan as text**: a sheet "Nothing to copy" / "Empty has no exercises yet. Add exercises to a day first, then try again." appears; nothing else happens.
  3. For "No program yet": this screen appears only with zero programs and is normally covered by the welcome screen. It's confirmed by the code read (`programs.js:48-61`); no extra test needed.
  4. Dev page: open `http://localhost:8000/plan-import-test.html`, reload it twice. The summary line at the top is the same as before this feature (the owner's mid-build check already compared it). Under **Round trip** every row is PASS or "expected difference" and the line reads "N / N lines round-trip · days 3 / 3", with "planToText counts: 3 days, … · PASS".

### 7. "The docs describe the action (`requirements.md`, `user-flows.md`, `design-spec.md` if the layout is described there) and the item is removed from `docs/backlog.md`."
- Code check: PASS — `requirements.md` (new "Copy my plan as text" paragraph + the `BW – Tuck` sentence under Import), `user-flows.md` (Flow 6 Load/Mode rule/new bullet/paste screen; Flow 9 item 1 with all four sheets), `design-spec.md` (Import paste line; Program line with button, note and fallback sheet), `architecture.md` (`programs.js`, `plan-import.js`, dev files), `backlog.md` (Ready item deleted). The wording in the docs matches the strings in `programs.js` and `plan-import-screen.js`, and the described behaviour (band levels as `BW – …`, label-alone rule with the "0 kg <label>" guard, empty days left out, missing exercise left out with console only) matches `planToText`.
- Owner test: none needed (read `docs/backlog.md` → Ready: "Copy my plan as text" is gone).

## Rule checks
- UX required changes all done: yes — 1 (soft, no icon, below Import, `.note`), 2 (`noticeSheet` "Plan copied" with `plural`), 3 (`.sheet-msg`, `.field` + label `for="p-copy-text"` + `textarea.pi-text` readonly rows 10 spellcheck false, `escapeHtml`, `.sheet-note`, primary Done), 4 (`touchstart` `stopPropagation`, passive, on the box; the sheet's handler `ui.js:163` then never sets `startY`, so touchmove/touchend do nothing), 5 (focus + select + setSelectionRange after 320 ms; wording says "tap and hold … Select All"), 6 (`try/catch` around `planToText`, "Couldn't copy your plan" notice on tap), 7 ("Nothing to copy" wording), 8 (Load bullet exact HTML), 9 n/a (Q1 = yes). Optional 1 (the tip) done as approved; optional 2 and 3 not done, as decided.
- CLAUDE.md coding standards (helpers reused, no alert/confirm, writes straight to Dexie, no Set row deleted, no cross-tab imports, no inline scripts): ok — `noticeSheet`/`openSheet`/`plural`/`escapeHtml`/`startingTarget` reused; local `textSeconds` logged as decision 2; no alert/confirm; no writes; `programs.js` imports `plan-import.js` (not a tab); the new dev script loads via `src` (the dev page's old inline script was left as decided 2026-12-29).
- New files added to SHELL_FILES and CACHE_NAME bumped: n/a — the only new file is dev-only `plan-export-test.js`, correctly not in `SHELL_FILES`; `CACHE_NAME` stays `gym-tracker-v14`.
- Docs describe the new code; item removed from backlog: ok.
- Only planned files were changed: ok — every file is in the plan; the extra CLAUDE.md "Build / test / run" clause is logged as lead decision 5.

## Questions / blockers
1. **The planned clipboard-fallback test can't create data on the network address.** `newId()` uses `crypto.randomUUID()` (`util.js:19-21`), which browsers only offer on a secure address (https or localhost). On `http://192.168.x.x:8000` the starter list, Build my own and import would all fail, so plan Step 3 test 4 as written can't be done there. Recommendation: use the backup → Restore from a backup route in criterion 5's owner test (restore writes the saved ids and never calls `newId`). Nothing in the app needs to change: on the live site (https) `randomUUID` works. Safe default: yes.
2. **A 0 kg weight with any label, not only an unknown weight, is written as the label alone** (e.g. 0 kg + "per hand" after editing the weight to 0 in the day editor → `per hand`). On re-import that asks "what weight is "per hand"?" and **Fill in at the first session** restores it exactly. This follows Gate 1 answer 5 and decision 1. Recommendation: accept as is. Safe default: yes.
3. **A negative weight** (`-5 kg`) reads back as an unknown label and asks for the weight (plan Risks). Recommendation: accept (rare, and it asks rather than changing silently). Safe default: yes.
4. **Small cosmetic losses in names:** day names lose leading `- : · . , /` characters after the "Day N –" prefix (`dayName` strips them), and `–`/`—` inside a day or exercise name become `-`. The exercise still matches the library (`normalizeName` ignores punctuation). Recommendation: accept. Safe default: yes.
5. **A planned level that no longer exists in the library ladder** (the separate backlog Bug about renaming/removing a level while in a day) comes back as a "Which level?" question whose planned answer isn't in the list. Not caused by this feature, and it asks rather than picking silently. Recommendation: leave it to that backlog Bug. Safe default: yes.
