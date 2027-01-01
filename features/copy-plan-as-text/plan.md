# Plan — Copy my plan as text

Data model change: no. Nothing is written. No Dexie bump, no migration, no data rewritten or lost. The feature only reads the active program, its days and the library.
App code files touched: 3 — `plan-import.js`, `plan-import-screen.js`, `programs.js` (plus 2 dev-check files that the app never loads: `plan-import-test.html` and a new `plan-export-test.js`)
Other files touched: `docs/requirements.md`, `docs/user-flows.md`, `docs/design-spec.md`, `docs/architecture.md`, `docs/backlog.md`, `CLAUDE.md`. `sw.js` is unchanged because no file the app loads is new (`CACHE_NAME` stays `gym-tracker-v14`).
Mid-build check: after Step 2. Step 1 changes the import parser, which the owner uses for real plans, and Step 2 is the first point where the writer and the reader can be checked against each other on the dev page, before any button exists.
Screen changes: yes. There is a new action on the Program tab, with its confirmation and a fallback sheet, and one more line in the import screen's "Show the format" list (only if Question 1 is yes).

## What and why (plain language)
The Program tab gets a "Copy my plan as text" action. It writes the active program out in the same text format that "Import a new program from text" reads, and puts that text on the clipboard. The owner can keep it in Notes, send it to a friend, or paste it back in to get the same plan.
The writer is one pure function next to the reader in `plan-import.js`. It has no database and no screen, so the dev page can feed its output straight into the parser and show line by line that nothing changed.
One thing can't come back today: an exercise's **level** (ladder rung) other than "Bodyweight" or a band level. The importer has no way to read it yet, so Question 1 proposes one small addition to the format: `BW – Tuck`.
Program name and weekly goal are not part of the format. They are typed on the import review screen as they are today (Question 2).

## Files to change
- `plan-import.js`: (Step 1, if Q1 is yes) the load column also reads `BW – <level>`. (Step 2) new pure export `planToText(days, exerciseById)`, which writes the importer's format. It lives next to `parsePlan` so the reader and the writer of the format sit in one file and can't drift apart unnoticed. It is also an existing file, so there is no `SHELL_FILES` / `CACHE_NAME` change.
- `plan-import-screen.js`: (Step 1, if Q1 is yes) the "Show the format" list's **Load** bullet mentions the `BW – level` form. This is the only on-screen text the owner reads about the format. The ux-designer writes the words.
- `programs.js`: (Step 3) the action on the overview, the text built during `renderOverview`, the clipboard write from the tap, the success notice and the fallback sheet.
- `plan-import-test.html` + new `plan-export-test.js` (dev only, not in `SHELL_FILES`): (Step 2) a "Round trip" section that writes a made-up program with `planToText`, reads it back with `parsePlan`, and shows PASS/FAIL per exercise line. The new code goes in its own `.js` file loaded with `<script type="module" src="…">`. The page's existing inline script is left as is, as decided in the 2026-12-29 entry.

## Exactly what is written, and what comes back

The rules below are for `planToText`. "Comes back" means what `parsePlan` plus the import review (`resolve` in `plan-import-screen.js`) produce when the text is pasted back on the **same phone**. Every exercise is then a library match by `normalizeName`, so the library's mode, muscle, weight step and ladder always carry over.

**Layout**
- Days come in `order` (`getWorkoutsForProgram` already sorts them). Exercises come in the day's array order, the order the day editor and the session use.
- Each day is one day line, then one line per exercise, then a blank line between days. Blank lines are ignored by the parser.
- **Day line = `Day N – <day name>`**, where N counts only the days that are written (1, 2, 3…). `dayName()` removes one leading weekday **or** "Day N" and the dash after it, so the rest comes back exactly. The prefix also protects names that start with a weekday or "Day N", which the parser would otherwise cut:

| Day name | Written | Read back |
|---|---|---|
| `Push A` | `Day 1 – Push A` | `Push A` ✔ |
| `Monday Pull` | `Day 2 – Monday Pull` | `Monday Pull` ✔ (without the prefix it would read `Pull`) |
| `Day 3` | `Day 3 – Day 3` | `Day 3` ✔ |
| `Legs \| core` | `Day 4 – Legs / core` | `Legs / core`: a `\|` would turn the line into an exercise line, so it is written as `/` (cosmetic) |

- **Empty day** (no exercises): left out of the text (Q3). The importer would drop it anyway ("it will be left out").
- **An exercise line** is `<name>[ (<note>)] | <sets>x<target> | <load> | <rest>`. The rest part is left out when the item uses the default rest.

**Name**
- The name is written as the library has it, with `(`, `)`, `|`, `×`, `✕` and `✖` replaced by a space. `normalizeName` keeps only a–z and 0–9, so the key is unchanged and the library match still finds the same exercise, and the review shows the library's own name. Written as is, these characters would break the round trip: brackets become a note, `|` splits the line, and `×` becomes the letter "x", which changes the key.

| Library name | Written | Read back |
|---|---|---|
| `Row (cable)` | `Row cable \| …` | matches `Row (cable)` ✔ |
| `Curl \| hammer` | `Curl hammer \| …` | matches ✔ |

- A name can never look like a day line, because every exercise line contains `|`.

**Target column (`sets x target`)**

| Item | Written | Read back |
|---|---|---|
| weighted reps 5 | `4x5` | sets 4, reps 5 ✔ |
| range (reps 8, repsMax 10) | `3x8-10` | repsMax 10 ✔ (the day editor keeps a top only when it is above the bottom, so a range is always written as a range) |
| perSide `leg` (weighted or ladder) | `2x8/leg`, `3x8-12/side` | perSide ✔ |
| ladder targetReps 5 | `3x5` | targetReps 5 ✔ |
| skill-hold 40 s / 300 s | `3x40s` / `1x5 min` (whole minutes as "N min", like `targetText`) | targetDuration ✔ |
| skill-hold **with perSide** | `3x20s` (no `/side`) | perSide **lost** ✘ (Q4). The parser can't read `20s/side`. This only happens when a per-side rep line was imported onto a library hold. |

**Note**: written in brackets after the name: `Planche lean (check set) | 1x10s | BW`. A note with several parts, e.g. `check set, attempts`, is written as one bracket and comes back identical. Inside a note, `(`, `)` and `|` become spaces. The characters `× – — −`, non-breaking spaces and double spaces become `x`, `-` and single spaces, because the parser's `cleanLine` does the same. That is cosmetic, for example a "Keep as one" note `+ 3 × 10 @ Bodyweight`.

**Load column, weighted** (`loadNote` split on commas; "added" is kept separate from the other notes, as `loadText` in `util.js` does)

| Item | Written | Read back |
|---|---|---|
| 60 kg | `60 kg` | weight 60 ✔ |
| 22.5 kg | `22.5 kg` (the plain number, not `formatKg`, which rounds to 2 decimals) | 22.5 ✔ |
| 0 kg (or missing), no note | `0 kg` | weight 0, no question ✔ |
| added 10 kg | `+10 kg` | weight 10, loadNote `added` ✔ |
| 16 kg per hand | `16 kg per hand` | loadNote `per hand` ✔ |
| added + per hand | `+10 kg per hand` | loadNote `added, per hand` ✔ (other notes joined with `, `) |
| 0 kg with a label still to fill in, e.g. `Light` | `Light` (Q5) | the importer asks "what weight is "Light"?", and **Fill in at the first session** gives weight 0 + `Light` ✔ |
| 20 kg with an old label, e.g. `Light` | `20 kg Light` | weight 20, loadNote `light`: lower case only ✘ (the parser lowercases what follows the kg; cosmetic) |
| negative weight, e.g. −5 | `-5 kg` | read as an unknown label, so the importer asks for the weight ✘ (rare; risk) |

**Load column, bodyweight ladder and skill-hold** (assumes Q1 = yes)

| Item | Written | Read back |
|---|---|---|
| level `Bodyweight` | `BW` | `Bodyweight` ✔ |
| any other level, e.g. `Tuck`, `Negatives`, `Medium band` | `BW – Tuck` | level written exactly as stored (not capitalised), found in the library's ladder, no question ✔ |

If **Q1 = no**, the writer uses today's format. A level containing "band" is written alone (`Medium band`) and comes back when its first letter is already a capital. Every other level is written `BW`. On return, the importer either asks "which level?" with no level pre-picked, or **silently picks "Bodyweight"** when the ladder has one. For example, the starter Pull-up and Dip ladders both have a "Bodyweight" level, so a Pull-up planned at "Negatives" would come back at "Bodyweight" with no question. Criterion 4 can't be met as drafted then.

**Rest column**

| Item | Written | Read back |
|---|---|---|
| `restSeconds` null (default) | nothing (the line ends after the load) | null ✔ |
| 0 (no rest timer) | `-` | 0 ✔ |
| 90 / 120 | `90s` / `2 min` (whole minutes as "N min") | 90 / 120 ✔ |

**Not carried by the format**
- Program name, weekly goal and start date. The review starts on "My plan" and a goal equal to the number of days, and Save uses today's date (Q2).
- Muscle, weight step and the full ladder. They come from the library match on the same phone. On **another** phone (a friend's), a name not in their library becomes a new exercise with a suggested muscle and a one-level ladder, exactly like any import.
- The same exercise twice in a day (check set + work sets) is written twice, in order, and comes back twice in order ✔.
- An item whose exercise isn't in the library (only possible after restoring a damaged backup) is left out, with a `console.error`.

## Steps

### Step 1 — The importer reads a level after "BW" (only if Q1 is yes)
- Files: `plan-import.js`, `plan-import-screen.js`
- What to do:
  - In `parseLoad`, just after the check that reads a plain `BW` / `bodyweight` and **before** the `band` check, accept `BW` or `bodyweight` followed by `-`, `:` or `·` and a level name. Return kind `'bw'` with `rung` = the rest as written: trimmed, not capitalised, and not lowercased.
  - In `buildItem`, the skill-hold and ladder branches use `load.rung` for both the `'band'` and `'bw'` kinds, and `DEFAULT_RUNG` when there is none. Replace the two `load.kind === 'band' ? load.rung : DEFAULT_RUNG` expressions.
  - A plain `BW` and every other load must read exactly as before.
  - In `plan-import-screen.js`, the "Show the format" list's **Load** bullet gains the `BW – Tuck` example. The wording comes from the ux-designer.
- How the owner tests it:
  1. Open `http://localhost:8000/plan-import-test.html` and reload it twice. Before the change, write down the summary line at the top ("N ok · N need a decision · N unreadable"). After the change it must be identical.
  2. At the end of the text box add `Front lever | 3x8s | BW – Tuck | 90s` and `Pull-up | 3x5 | BW: Negatives`, then tap **Read again**. You should see "Skill-hold · 3 × 8s @ Tuck" and "Bodyweight ladder · 3 × 5 @ Negatives".
  3. In the app, open Program → Import a new program from text → Show the format. The Load line shows the new example.

### Step 2 — The writer, and the round trip on the dev page
- Files: `plan-import.js`, `plan-import-test.html`, new `plan-export-test.js`
- What to do:
  - Add `export function planToText(days, exerciseById)` to `plan-import.js`. `days` is the program's workouts in order, and `exerciseById` is a map of the library. It returns `{ text, dayCount, exerciseCount }`, with `text` = `''` when no day has an exercise. It follows every rule in *Exactly what is written* above and reads each item by **its exercise's mode**. A missing field falls back to `startingTarget(exercise)` from `util.js`, so a broken item still writes a readable line. It imports only from `util.js`: no database, no DOM.
  - In `plan-export-test.js`, build a made-up library and program in memory that covers every row of the tables above: each mode, 0 kg, decimal, added, per hand, a label to fill in, a range, per side, rest default / `-` / seconds / minutes, a note, a two-part note, names with `( ) |`, day names `Monday Pull`, `Day 3` and one with `|`, an empty day, and the same exercise twice in a day. Write it with `planToText`, show the text in a `<pre>`, read it back with `parsePlan`, and compare each line with the original item field by field: name key, sets, reps / targetReps / targetDuration, repsMax, perSide, weight, loadNote, targetRung, restSeconds, note. Show PASS/FAIL per line and "N / N lines round-trip". The known gaps are shown as "expected difference", not FAIL: the lowercase label and the hold with per side. The label to fill in is a PASS when it reads as a weight question with that label. It never imports `db.js` or Dexie.
  - In `plan-import-test.html`, add a "Round trip" heading, an empty results container and `<script type="module" src="plan-export-test.js"></script>`. Nothing else on the page changes.
- How the owner tests it: open `http://localhost:8000/plan-import-test.html` and reload twice. Under "Round trip" you see the generated text: day lines start "Day 1 – …", there is no empty day, and the brackets are gone from the names. Below it, one row per exercise, all PASS or "expected difference", and "N / N lines round-trip". The summary at the top of the page is unchanged from Step 1.
- **Mid-build check here** (the owner runs the two checks above before Step 3).

### Step 3 — The action on the Program tab
- Files: `programs.js`
- What to do:
  - In `renderOverview`, on the active-program path only (never in the `if (!program)` "No program yet" branch), also read the library once (`db.exercises.toArray()`). Build `planToText(workouts, exerciseById)` **during the render** and keep the result in the handler's closure.
  - Add the action directly below the "Import a new program from text" button. Its look and label come from the ux-designer. Update the file's header comment.
  - **Clipboard rule:** on the tap, call `navigator.clipboard.writeText(text)` **first, with no `await` before it**. iPhone Safari only allows a clipboard write straight from the tap, and a database read before it would lose that. This is why the text is built during the render. The overview is redrawn on every Program tab tap, after the day editor and after a switch, so the text is always current.
  - If `text` is empty (no day has an exercise), show a `noticeSheet` that there is nothing to copy (Q6). Nothing is copied.
  - Success → `noticeSheet` confirming the copy. It may say what isn't carried (program name, weekly goal) and how to paste it back; the ux-designer writes the words.
  - If `navigator.clipboard` or `writeText` is missing, if calling it throws, or if the promise rejects: `console.error` the detail and open an `openSheet` fallback. It says the browser didn't allow copying and shows the full text in a `<textarea class="pi-text" readonly>`, which reuses the paste box style (no `style.css` change). The text is selected when the sheet opens (`select()` + `setSelectionRange(0, length)`) so a long-press → Copy works, and a Done button closes it. This never uses `alert()` and never fails silently.
  - Nothing is written anywhere: no Dexie write, no `localStorage`.
- How the owner tests it (on the test data below):
  1. Program tab: the new action shows under "Import a new program from text". Tap it and a notice confirms the copy.
  2. Open Notes (or any text box) and paste. You see the days as "Day 1 – …", one line per exercise, with no empty day.
  3. Program → Import a new program from text → **Paste** → **Read my plan**. The review header reads "… from your library · 0 new". Every row is tagged "Matches your library". Each day name and each row's target text matches the day editor's rows (weight, range, /leg, +10 kg, per hand, level, rest, note). The only question is the "Light" weight, and "Fill in at the first session" restores it. Tap **Edit text** → **Program** without saving (or save, then make the old program active again from Other programs).
  4. Fallback: open the app from the computer's network address instead of localhost (e.g. `http://192.168.x.x:8000`; find it in System Settings → Wi-Fi → Details). The browser treats that as not secure and offers no clipboard. Tap the action: the fallback sheet shows the whole text, already selected.
  5. Make a program whose days are all empty (create a program, add a day) and tap the action. The "nothing to copy" notice shows and nothing else happens.
  6. The "No program yet" screen (e.g. on a fresh localhost before any program) does not show the action.

### Final step — Docs and backlog
- `docs/requirements.md`: under *Program → Workout → Session*, add **Copy my plan as text**: what it copies, what is and isn't carried, clipboard fallback, writes nothing. Under *Import a plan from text*, mention the `BW – level` load form (if Q1 is yes).
- `docs/user-flows.md`: Flow 9 item 1 gains the action, its notice, the fallback sheet and the nothing-to-copy notice. Flow 6's format block and its Load bullet gain `BW – Tuck` (if Q1), plus a line that "Copy my plan as text" writes this format, with day lines as "Day N – name".
- `docs/design-spec.md`: the *Supporting — programs.js* "Program:" line gains the action in its place, and the fallback sheet. The *Import from text* paste-screen line is updated only if its format list is described there.
- `docs/architecture.md`: the `plan-import.js` line becomes "pure text ↔ plan: parser, writer (`planToText`), suggestMuscle word list (no DB, no DOM)". The `programs.js` line adds "copy the plan as text". The `plan-import-test.html` dev line adds the round-trip check and `plan-export-test.js`.
- `docs/backlog.md`: delete *Ready → Copy my plan as text*.
- `CLAUDE.md`: a decision entry dated on the build day (the Gate 1 answers, the `BW – level` format addition, "Day N –" day lines, what isn't carried, no schema change, no `sw.js` change, and that `planToText` and `parsePlan` must be kept in step, checked on `plan-import-test.html`). Add `planToText` to the helpers list only if the lead wants it there.

## Test data needed
On `http://localhost:8000` (it has none of the phone's data):
1. Start from an empty local copy: a private window, or Settings → Erase all my data on localhost only. The starter list is added, and the welcome screen shows.
2. Welcome → **Paste my own plan** → paste this and tap Read my plan:
   ```
   MONDAY – Pull
   Weighted pull-up | 4x5 | +10 kg | 150s
   EZ-bar curl | 3x8-10 | 20 kg | 75s
   Band-assisted muscle-up | 2x2 | Medium band | 150s
   Tuck front lever hold | 4x8s | BW | 80s
   Face pull | 2x15 | Light | 60s
   THURSDAY – Legs
   Back squat | 4x5 | 50 kg | 2 min
   Bulgarian split squat | 2x8/leg | 16 kg per hand | 90s
   Single-leg calf raise | 3x15/leg | BW | -
   Planche lean (check set) | 1x10s | BW
   Freestanding kick-ups | 1x10 attempts | BW | 40s
   ```
   Answer the questions: for Face pull choose **Fill in at the first session**, and pick any level where asked. Save.
3. Exercises → **New exercise** "Row (cable)", Weighted, Back.
4. Program → day "Pull" → Add exercise "Row (cable)": 3 sets, 8 reps, **22.5** kg, top of range 10, rest left blank. Add exercise **Pull-up** (starter ladder): level **Negatives**, 3 × 5, rest **0**. Add **Back Squat** a second time at the end of this day (the same exercise twice in a day).
5. Rename the second day to **Monday Legs** (starts with a weekday). **Add a day** and leave it empty.

## Docs the next agents should read
- `CLAUDE.md`, `features/copy-plan-as-text/story.md`, this plan
- `docs/user-flows.md` Flow 6 and Flow 9
- `docs/design-spec.md` (Program line, Import from text, sheets) and `mockups.html` (ux-designer)
- Code: `plan-import.js`, `plan-import-screen.js` (`renderPaste`, `resolve`), `programs.js`, `util.js` (`targetText`, `loadText`, `startingTarget`), `ui.js` (`openSheet`, `noticeSheet`)

## Risks
- **Clipboard on iPhone:** any `await` before `writeText` in the tap handler can make Safari refuse the write. The builder must keep the text prebuilt and call `writeText` first. The fallback sheet covers any refusal.
- **Parser change (Step 1):** a regression would change how every pasted plan reads. The dev page's unchanged summary line is the guard. An old text with "BW – something" used to ask for a weight and will now read as a level; that is intended.
- **Duplicate library names:** if two library exercises share a `normalizeName` key (e.g. "Pull-up" and "Pullup" made by hand), the importer matches both to the first one it finds. This is existing import behaviour, not made worse here.
- **Cosmetic differences** (shown as "expected difference" on the dev page): a label after a known weight comes back lowercase; `× – —` and double spaces are normalised; `|` in a day name becomes `/`; brackets inside a note become spaces.
- **The writer and the reader can drift** if either is changed later. They sit in one file, and the dev page's round trip is the check. The CLAUDE.md entry says to keep them in step.
- A level name containing `|`, `×` or `–` won't be found after the round trip. Then the importer asks which level, which is safe and not silent.

## Questions / blockers
1. **Let the importer read a level: `BW – Tuck`.** Today only "Bodyweight" and band levels can come back. Other levels make the importer ask with no level pre-picked, or silently pick "Bodyweight" (the starter Pull-up and Dip ladders both have one). The story lists "changing the importer's format or parser" as out of scope. — Recommendation: yes. Add the one backward-compatible form `BW – <level>` (also `BW: <level>`; Step 1), so every level comes back exactly with no question, and a friend's import gets a real level name. Plain `BW` and every existing text read as before. Drop "changing the parser" from *Out of scope*. If no: skip Step 1 and reword criterion 4 to "levels other than Bodyweight or a band level aren't carried: the importer asks, or uses Bodyweight". — Safe default: no (it changes the import format, which the story excludes).
2. **Program name and weekly goal aren't written** (the format has no place for them; a first line without `|` would become an empty day). — Recommendation: leave them out. The review screen already has both fields; it starts on "My plan" and a goal equal to the number of days. The success notice can mention it (ux-designer). — Safe default: yes.
3. **Empty days are left out of the text.** — Recommendation: leave them out. The importer drops empty days anyway, and writing them would only show "it will be left out" on the review. — Safe default: yes.
4. **A skill-hold with "per side"** (only possible when a per-side rep line was imported onto a library hold) can't be written in a readable way: the parser can't read `20s/side`. — Recommendation: write the hold without `/side` and accept that it's lost on the round trip (rare; shown as an expected difference on the dev page). Don't also change `parseTarget`. — Safe default: yes.
5. **A weight label still to fill in (0 kg + "Light")** — Recommendation: write the label alone (`Light`). The importer then asks for the weight, and "Fill in at the first session" restores it exactly, so the reminder that the weight is unknown survives. The other option is `0 kg Light`, which reads back with no question but as lowercase "light", and the reminder is lost. — Safe default: yes.
6. **An active program with no exercises at all** — Recommendation: the action is still shown (criterion 1 says "when there is an active program"); tapping it shows a "nothing to copy" notice and copies nothing. — Safe default: yes.
7. **Criterion 2 wording:** day lines are written as `Day N – <name>`, not the bare name, so names that start with a weekday or "Day N" come back whole. — Recommendation: reword criterion 2 to "one line per day, `Day N – <day name>`". — Safe default: yes.
8. **Criterion 4 wording:** "the same targets" should allow the listed cosmetic differences (lowercase label after a known weight, `×`/`–` normalised, `|` in a day name), plus the lost per side on a hold (Q4) and the program name and goal (Q2). — Recommendation: add "apart from the differences listed in the plan" to criterion 4. — Safe default: yes.
9. **Testing the clipboard fallback** needs a browser that refuses. — Recommendation: open the local copy from the computer's network address (http, not secure, so no clipboard), as in Step 3 test 4. Add no dev switch to the app. — Safe default: yes.
